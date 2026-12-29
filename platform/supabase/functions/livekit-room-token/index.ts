import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { AccessToken, RoomServiceClient } from "npm:livekit-server-sdk@2.13.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeys) { try { serviceKey = JSON.parse(secretKeys).default ?? serviceKey; } catch { /* fallback */ } }
  if (!supabaseUrl || !serviceKey) return json({ error: "Server configuration is incomplete." }, 500);

  // Accept the exact mixed-case labels used in the first dashboard setup too.
  // Supabase secret names are case-sensitive, so these aliases avoid a needless setup loop.
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitKey = Deno.env.get("LIVEKIT_API_KEY") ?? Deno.env.get("LiveKit_API_KEY") ?? Deno.env.get("Livekit_API_KEY");
  const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET") ?? Deno.env.get("LiveKit_API_SECRET") ?? Deno.env.get("Livekit_API_Secret") ?? Deno.env.get("Livekit_API_SECRET");
  if (!livekitUrl || !livekitKey || !livekitSecret) {
    return json({ error: "LiveKit credentials are not configured in Supabase Edge Function secrets." }, 503);
  }
  if (!/^wss:\/\//i.test(livekitUrl)) return json({ error: "LIVEKIT_URL must be a secure wss:// URL." }, 500);

  const header = req.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return json({ error: "Sign in first." }, 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Your session is invalid or expired." }, 401);

  let body: { interview_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (!body.interview_id) return json({ error: "interview_id is required." }, 400);

  const { data: interview, error } = await admin.from("interviews").select("id,tenant_id,candidate_user_id,status,provider_name,provider_room_id,provider_join_url")
    .eq("id", body.interview_id).maybeSingle();
  if (error || !interview) return json({ error: "Interview not found." }, 404);
  if (!["scheduled", "in_progress"].includes(interview.status)) return json({ error: "This interview is not open for joining." }, 409);

  const userId = auth.user.id;
  const isCandidate = interview.candidate_user_id === userId;
  const { data: membership } = await admin.from("tenant_memberships").select("role")
    .eq("tenant_id", interview.tenant_id).eq("user_id", userId).eq("status", "active")
    .in("role", ["owner", "admin", "recruiter"]).maybeSingle();
  const isRecruiter = !!membership;
  if (!isCandidate && !isRecruiter) return json({ error: "You are not authorised to join this interview." }, 403);

  const roomName = "vhire-interview-" + interview.id;
  const roomService = new RoomServiceClient(livekitUrl, livekitKey, livekitSecret);
  try {
    if (!interview.provider_room_id) {
      try {
        await roomService.createRoom({ name: roomName, emptyTimeout: 15 * 60, maxParticipants: 3 });
      } catch (createError) {
        // A retry or simultaneous join may have created the room already.
        const existingRooms = await roomService.listRooms([roomName]);
        if (!existingRooms.some((room) => room.name === roomName)) throw createError;
      }
      const { error: updateError } = await admin.from("interviews").update({
        provider_name: "livekit", provider_room_id: roomName, provider_join_url: livekitUrl,
      }).eq("id", interview.id).is("provider_room_id", null);
      if (updateError) return json({ error: "Room created but interview room metadata could not be saved." }, 500);
    }

    const participantRole = isCandidate ? "candidate" : "recruiter";
    const participantName = String(auth.user.user_metadata?.display_name ?? auth.user.email ?? participantRole).slice(0, 80);
    const access = new AccessToken(livekitKey, livekitSecret, {
      identity: userId,
      name: participantName,
      metadata: JSON.stringify({ interview_id: interview.id, role: participantRole }),
      ttl: "15m",
    });
    access.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true, canPublishData: true });
    const participantToken = await access.toJwt();
    return json({
      server_url: livekitUrl,
      room_name: roomName,
      participant_token: participantToken,
      participant_role: participantRole,
      token_expires_in_seconds: 900,
      recording_enabled: false,
      message: "LiveKit room token issued. Recording is disabled; no media is recorded by this endpoint.",
    });
  } catch (_error) {
    return json({ error: "Unable to create or join the LiveKit room. Check the server-side LiveKit credentials and project status." }, 502);
  }
});
