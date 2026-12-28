import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const purposes = new Set([
  "profile_processing",
  "talent_passport_sharing",
  "direct_client_submission",
  "interview_recording",
  "interview_transcription",
]);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeys) {
    try { serviceKey = JSON.parse(secretKeys).default ?? serviceKey; } catch { /* legacy fallback */ }
  }
  if (!url || !serviceKey) return json({ error: "Server configuration is incomplete." }, 500);

  const header = req.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return json({ error: "Sign in first." }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Your session is invalid or expired." }, 401);

  let body: {
    action?: string;
    tenant_id?: string;
    purpose?: string;
    recipient_name?: string;
    recipient_reference?: string;
    notice_version?: string;
    expires_at?: string | null;
    consent_id?: string;
  };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }

  const candidateId = auth.user.id;
  if (body.action === "withdraw") {
    if (!body.consent_id) return json({ error: "A consent_id is required." }, 400);
    const { data, error } = await admin.from("candidate_consents")
      .update({ status: "withdrawn", withdrawn_at: new Date().toISOString() })
      .eq("id", body.consent_id)
      .eq("candidate_user_id", candidateId)
      .eq("status", "granted")
      .select("id,status,withdrawn_at")
      .maybeSingle();
    if (error) return json({ error: "Could not withdraw consent. Please try again." }, 500);
    if (!data) return json({ error: "No active consent was found for your account." }, 404);
    return json({ consent: data });
  }

  if (body.action !== "grant") return json({ error: "Choose grant or withdraw." }, 400);
  if (!body.tenant_id || !body.purpose || !purposes.has(body.purpose) || !body.notice_version) {
    return json({ error: "Tenant, valid purpose and notice version are required." }, 400);
  }
  if (body.notice_version.length > 40) return json({ error: "Invalid notice version." }, 400);
  const recipientName = body.recipient_name?.trim() || null;
  const recipientReference = body.recipient_reference?.trim() || null;
  if (body.purpose === "direct_client_submission" && !recipientName) {
    return json({ error: "Name the client receiving your profile before granting submission consent." }, 400);
  }
  if (recipientName && recipientName.length > 160) return json({ error: "Recipient name is too long." }, 400);
  if (recipientReference && recipientReference.length > 160) return json({ error: "Recipient reference is too long." }, 400);

  const { data: tenant, error: tenantError } = await admin.from("tenants")
    .select("id").eq("id", body.tenant_id).maybeSingle();
  if (tenantError || !tenant) return json({ error: "Workspace not found." }, 404);
  const { data: application, error: applicationError } = await admin.from("applications")
    .select("id").eq("tenant_id", body.tenant_id).eq("candidate_user_id", candidateId).limit(1).maybeSingle();
  if (applicationError) return json({ error: "Could not verify your application to this workspace." }, 500);
  if (!application && body.purpose !== "profile_processing") return json({ error: "You can share with a workspace only after applying to one of its roles." }, 403);

  let expiresAt: string | null = null;
  if (body.expires_at) {
    const parsed = new Date(body.expires_at);
    if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      return json({ error: "Expiry must be a valid future date." }, 400);
    }
    expiresAt = parsed.toISOString();
  }

  const { data: consent, error } = await admin.from("candidate_consents").insert({
    tenant_id: body.tenant_id,
    candidate_user_id: candidateId,
    purpose: body.purpose,
    recipient_name: recipientName,
    recipient_reference: recipientReference,
    status: "granted",
    notice_version: body.notice_version,
    granted_at: new Date().toISOString(),
    expires_at: expiresAt,
  }).select("id,tenant_id,purpose,recipient_name,recipient_reference,status,notice_version,granted_at,expires_at").single();

  if (error) return json({ error: "Could not record your consent. Please try again." }, 500);
  return json({ consent });
});
