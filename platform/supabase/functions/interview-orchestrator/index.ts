import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const AI_ENDPOINT = "https://llm-chat-app-template.sanjitmullick75.workers.dev/api/chat";
async function askInterviewAI(instruction: string): Promise<string | null> {
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": "https://sanjitmullick.github.io" },
      body: JSON.stringify({ messages: [{ role: "user", content: instruction }] }),
    });
    if (!response.ok) return null;
    const stream = await response.text();
    const pieces: string[] = [];
    for (const line of stream.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const item = JSON.parse(payload);
        if (typeof item.response === "string") pieces.push(item.response);
        else if (typeof item.text === "string") pieces.push(item.text);
        else if (typeof item.delta?.content === "string") pieces.push(item.delta.content);
      } catch { /* ignore non-JSON SSE lines */ }
    }
    return pieces.join("").trim() || null;
  } catch { return null; }
}
function parseModelJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  try { return JSON.parse(cleaned) as T; } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try { return JSON.parse(match[0]) as T; } catch { return null; }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeys) { try { serviceKey = JSON.parse(secretKeys).default ?? serviceKey; } catch { /* fallback */ } }
  if (!url || !serviceKey) return json({ error: "Server configuration is incomplete." }, 500);
  const header = req.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return json({ error: "Sign in first." }, 401);
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Your session is invalid or expired." }, 401);
  let body: { action?: string; application_id?: string; interview_id?: string; question_id?: string; answer_text?: string; scheduled_at?: string; recording_enabled?: boolean };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const userId = auth.user.id;

  if (body.action === "schedule") {
    if (!body.application_id) return json({ error: "application_id is required." }, 400);
    const { data: application, error: appError } = await admin.from("applications")
      .select("id,tenant_id,job_id,candidate_user_id,jobs(title,required_skills,description)")
      .eq("id", body.application_id).maybeSingle();
    if (appError || !application) return json({ error: "Application not found." }, 404);
    const { data: membership } = await admin.from("tenant_memberships").select("role")
      .eq("tenant_id", application.tenant_id).eq("user_id", userId).eq("status", "active")
      .in("role", ["owner","admin","recruiter"]).maybeSingle();
    const candidateSelfSchedule = application.candidate_user_id === userId;
    if (!membership && !candidateSelfSchedule) return json({ error: "Only the applicant or an authorised recruiter can create this interview." }, 403);
    let scheduledAt: string | null = null;
    if (body.scheduled_at) {
      const parsed = new Date(body.scheduled_at);
      if (!Number.isFinite(parsed.getTime()) || parsed.getTime() < Date.now() - 60000) return json({ error: "Choose a valid future interview time." }, 400);
      scheduledAt = parsed.toISOString();
    }
    // A candidate can start their own role interview immediately after applying.
    // Reuse an existing active interview rather than creating duplicates.
    const { data: existingInterview } = await admin.from("interviews").select("*")
      .eq("application_id", application.id).in("status", ["scheduled", "in_progress", "completed"])
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (existingInterview) return json({ interview: existingInterview, reused: true, message: "An interview already exists for this application." });
    const recordingEnabled = body.recording_enabled === true;
    let consentId: string | null = null;
    if (recordingEnabled) {
      const { data: consent } = await admin.from("candidate_consents").select("id")
        .eq("tenant_id", application.tenant_id).eq("candidate_user_id", application.candidate_user_id)
        .eq("purpose", "interview_recording").eq("status", "granted")
        .or("expires_at.is.null,expires_at.gt."+new Date().toISOString())
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!consent) return json({ error: "Recording requires the candidate's separate, active recording consent. Schedule without recording or obtain consent first." }, 403);
      consentId = consent.id;
    }
    const { data: interview, error } = await admin.from("interviews").insert({
      tenant_id: application.tenant_id, job_id: application.job_id, application_id: application.id,
      candidate_user_id: application.candidate_user_id, interview_mode: "live_ai", status: "scheduled",
      scheduled_at: scheduledAt, consent_record_id: consentId, recording_enabled: recordingEnabled,
      provider_name: "unconfigured",
    }).select("*").single();
    if (error) return json({ error: "Could not schedule the interview." }, 500);
    const job = application.jobs as unknown as { title?: string; required_skills?: string[]; description?: string } | null;
    const skills = (job?.required_skills ?? []).filter((s: string) => typeof s === "string" && s.trim()).slice(0, 4);
    const aiPlan = parseModelJson<{questions?: {competency:string;question_text:string}[]}>(await askInterviewAI(
      "Create an interview question plan as strict JSON only. Return an object with a questions array; each item must have competency and question_text string fields. Role: "+(job?.title ?? "Unspecified role")+". Job description: "+(job?.description ?? "Not supplied")+". Required skills: "+skills.join(", ")+". Create 3 concise behavioural questions, each tied to a distinct job-related competency. Ask for a real example, the candidate's personal actions and outcome. Do not ask about protected or personal characteristics. No scoring, no hiring decision."
    ));
    const prompts = (aiPlan?.questions ?? []).filter(q => q && typeof q.competency === "string" && typeof q.question_text === "string").slice(0, 4);
    if (!prompts.length) {
      const fallbackSkills = skills.length ? skills : ["Role experience"];
      prompts.push(...fallbackSkills.map((skill: string) => ({ competency: skill, question_text: "Tell me about a specific situation where you used "+skill+". What was the context, what did you personally do, and what was the outcome?" })));
    }
    const { error: questionError } = await admin.from("interview_questions").insert(prompts.map((p: {competency:string;question_text:string}, i: number) => ({
      interview_id: interview.id, sequence: i + 1, competency: p.competency, question_text: p.question_text, question_type: "primary", is_follow_up: false,
    })));
    if (questionError) { await admin.from("interviews").delete().eq("id", interview.id); return json({ error: "Interview was not created because its question plan could not be saved." }, 500); }
    return json({ interview, questions: prompts, video_status: "room_created_on_join", message: "Interview scheduled. The secure LiveKit room is provisioned when an authorised participant joins." }, 201);
  }

  if (!body.interview_id) return json({ error: "interview_id is required." }, 400);
  const { data: interview, error: interviewError } = await admin.from("interviews").select("*").eq("id", body.interview_id).maybeSingle();
  if (interviewError || !interview) return json({ error: "Interview not found." }, 404);
  const isCandidate = interview.candidate_user_id === userId;
  const { data: membership } = await admin.from("tenant_memberships").select("role")
    .eq("tenant_id", interview.tenant_id).eq("user_id", userId).eq("status", "active")
    .in("role", ["owner","admin","recruiter"]).maybeSingle();
  const isRecruiter = !!membership;

  if (body.action === "review") {
    if (!isRecruiter) return json({ error: "Only an authorised recruiter can review this interview." }, 403);
    const { data: questions, error: reviewError } = await admin.from("interview_questions")
      .select("id,sequence,question_text,competency,question_type,answer_text,answered_at")
      .eq("interview_id", interview.id).order("sequence");
    if (reviewError) return json({ error: "Could not load the interview report." }, 500);
    return json({
      interview: { id: interview.id, status: interview.status, scheduled_at: interview.scheduled_at, completed_at: interview.completed_at, recording_enabled: interview.recording_enabled === true, evidence_summary: interview.evidence_summary ?? null },
      questions: questions ?? [],
      recording: { available: false, message: "Video recording is not enabled for this interview. Only written answers are available for review." }
    });
  }

  if (body.action === "start") {
    if (!isCandidate) return json({ error: "Only the invited candidate can start this interview." }, 403);
    // A candidate may reload or revisit an interview after it has started.
    // Treat start as an idempotent resume in that case instead of returning 409.
    if (interview.status !== "scheduled" && interview.status !== "in_progress") {
      return json({ error: "This interview is no longer available to start." }, 409);
    }
    let activeInterview = interview;
    if (interview.status === "scheduled") {
      const { data: updated, error } = await admin.from("interviews").update({ status: "in_progress", started_at: new Date().toISOString() })
        .eq("id", interview.id).eq("status", "scheduled").select("*").maybeSingle();
      if (error) return json({ error: "Could not start this interview." }, 409);
      if (updated) activeInterview = updated;
      else {
        const { data: latest } = await admin.from("interviews").select("*").eq("id", interview.id).maybeSingle();
        if (!latest || latest.status !== "in_progress") return json({ error: "Could not start this interview. Refresh and try again." }, 409);
        activeInterview = latest;
      }
    }
    const { data: questions, error: questionError } = await admin.from("interview_questions").select("id,sequence,question_text,competency,question_type")
      .eq("interview_id", interview.id).is("answer_text", null).order("sequence");
    if (questionError) return json({ error: "Could not load the remaining interview questions." }, 500);
    return json({ interview: activeInterview, questions: questions ?? [], video_status: "room_created_on_join", resumed: interview.status === "in_progress", message: "The interview is in progress. You can continue from your next unanswered question." });
  }

  if (body.action === "answer") {
    if (!isCandidate) return json({ error: "Only the invited candidate can submit answers." }, 403);
    if (interview.status !== "in_progress") return json({ error: "This interview is not in progress." }, 409);
    if (!body.question_id || typeof body.answer_text !== "string" || body.answer_text.trim().length < 10 || body.answer_text.length > 12000) {
      return json({ error: "Provide an answer between 10 and 12,000 characters." }, 400);
    }
    const { data: question } = await admin.from("interview_questions").select("*").eq("id", body.question_id).eq("interview_id", interview.id).maybeSingle();
    if (!question || question.answer_text) return json({ error: "Question not found or already answered." }, 404);
    const answer = body.answer_text.trim();
    const { error } = await admin.from("interview_questions").update({ answer_text: answer, answered_at: new Date().toISOString() }).eq("id", question.id).is("answer_text", null);
    if (error) return json({ error: "Could not save your answer." }, 500);
    let followUp = null;
    const alreadyFollowed = question.is_follow_up || question.question_type === "follow_up";
    if (!alreadyFollowed) {
      const model = parseModelJson<{follow_up?: string | null}>(await askInterviewAI(
        "You are a structured, fair job interview interviewer. Based only on the answer below, decide whether one concise follow-up is needed to clarify the candidate's personal contribution, reasoning, evidence or outcome. If the answer already covers these clearly, return an object with follow_up set to null. Otherwise return an object with follow_up set to one neutral, specific follow-up question. Do not infer ability from writing style, accent, emotion or identity. Do not ask about protected or personal characteristics. Competency: "+String(question.competency ?? "Role experience")+". Original question: "+String(question.question_text ?? "")+". Candidate answer: "+answer.slice(0, 7000)+". Return strict JSON only."
      ));
      // If the AI service is unavailable or returns malformed output, use a neutral
      // evidence-clarification prompt rather than silently skipping the adaptive step.
      const followUpText = model
        ? model.follow_up?.trim()
        : "Could you describe the specific actions you personally took and the outcome you observed?";
      if (followUpText && followUpText.length <= 500) {
        const { data: last } = await admin.from("interview_questions").select("sequence").eq("interview_id", interview.id).order("sequence", { ascending: false }).limit(1).maybeSingle();
        const { data: inserted } = await admin.from("interview_questions").insert({
          interview_id: interview.id, sequence: (last?.sequence ?? question.sequence) + 1,
          question_text: followUpText, follow_up_to: question.id, competency: question.competency,
          question_type: "follow_up", is_follow_up: true,
        }).select("id,sequence,question_text,competency,question_type").single();
        followUp = inserted ?? null;
      }
    }
    const { data: next } = await admin.from("interview_questions").select("id,sequence,question_text,competency,question_type")
      .eq("interview_id", interview.id).is("answer_text", null).order("sequence").limit(1).maybeSingle();
    return json({ saved: true, follow_up: followUp, next_question: next ?? null, adaptation: "llm_adaptive_follow_up_with_safe_fallback" });
  }

  if (body.action === "complete") {
    if (!isCandidate && !isRecruiter) return json({ error: "You are not authorised to complete this interview." }, 403);
    if (interview.status !== "in_progress") return json({ error: "This interview is not in progress." }, 409);
    const { data: questions } = await admin.from("interview_questions").select("id,competency,answer_text,question_type").eq("interview_id", interview.id);
    const answered = (questions ?? []).filter((q: any) => !!q.answer_text);
    const summary = {
      answered_questions: answered.length,
      total_questions: (questions ?? []).length,
      competencies_covered: [...new Set(answered.map((q: any) => q.competency).filter(Boolean))],
      evidence_status: "candidate_responses_not_independently_verified",
      decision_status: "human_review_required",
    };
    const { data: updated, error } = await admin.from("interviews").update({
      status: "completed", completed_at: new Date().toISOString(), evidence_summary: summary,
    }).eq("id", interview.id).eq("status", "in_progress").select("*").maybeSingle();
    if (error || !updated) return json({ error: "Could not complete this interview." }, 409);
    return json({ interview: updated, evidence_summary: summary });
  }
  return json({ error: "Unsupported action. Use schedule, start, answer or complete." }, 400);
});
