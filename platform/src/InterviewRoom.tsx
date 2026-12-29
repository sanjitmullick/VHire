import { useEffect, useRef, useState } from "react";
import { LiveKitRoom, VideoConference, RoomAudioRenderer, ControlBar } from "@livekit/components-react";
import "@livekit/components-styles";
import { supabase } from "./lib/supabase";

type RoomCredentials = { server_url: string; room_name: string; participant_token: string };
type Question = { id: string; sequence: number; question_text: string; competency: string; question_type?: string };

async function functionErrorMessage(error: any, fallback: string): Promise<string> {
  try {
    const response = error?.context;
    if (response && typeof response.clone === "function") {
      const body = await response.clone().json();
      if (typeof body?.error === "string") return body.error;
      if (typeof body?.message === "string") return body.message;
    }
  } catch { /* keep the safe fallback below */ }
  return error?.message || fallback;
}

export function InterviewRoom({ interviewId, mode = "candidate", autoStart = false }: { interviewId: string; mode?: "candidate" | "recruiter"; autoStart?: boolean }) {
  const [credentials, setCredentials] = useState<RoomCredentials | null>(null);
  const [error, setError] = useState("");
  const [videoError, setVideoError] = useState("");
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceState, setVoiceState] = useState("Voice answers are optional. You can type instead.");
  const recognition = useRef<any>(null);\n  const autoStarted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function connect() {
      if (!supabase) { setError("VHire is not connected to Supabase."); setLoading(false); return; }
      const { data, error: invokeError } = await supabase.functions.invoke("livekit-room-token", { body: { interview_id: interviewId } });
      if (cancelled) return;
      if (invokeError || data?.error) setVideoError(data?.error ?? await functionErrorMessage(invokeError, "Could not connect to the interview room."));
      else if (!data?.server_url || !data?.participant_token) setVideoError("The interview room did not return valid connection details.");
      else setCredentials({ server_url: data.server_url, room_name: data.room_name, participant_token: data.participant_token });
      setLoading(false);
    }
    void connect();
    return () => { cancelled = true; recognition.current?.stop?.(); window.speechSynthesis?.cancel?.(); };
  }, [interviewId]);

  useEffect(() => {
    if (mode !== "candidate" || !started || !questions.length || completed) return;
    const current = questions[0];
    if (!current) return;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(current.question_text);
      utterance.rate = 0.96;
      window.speechSynthesis.speak(utterance);
    }
  }, [mode, started, questions, completed]);

  async function startInterview() {
    if (!supabase) return;
    setBusy(true); setError("");
    const { data, error: callError } = await supabase.functions.invoke("interview-orchestrator", { body: { action: "start", interview_id: interviewId } });
    setBusy(false);
    if (callError || data?.error) { setError(data?.error ?? await functionErrorMessage(callError, "Could not start interview.")); return; }
    setQuestions(data.questions ?? []);
    setStarted(true);
  }

  useEffect(() => {\n    if (autoStart && mode === "candidate" && !autoStarted.current) {\n      autoStarted.current = true;\n      void startInterview();\n    }\n  }, [autoStart, mode, interviewId]);\n\n  function startVoiceInput() {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setVoiceState("Speech recognition is not available in this browser. Please type your answer."); return; }
    const instance = new SpeechRecognition();
    recognition.current = instance;
    instance.lang = "en-IN";
    // Commit only final recognition results. Appending interim results caused
    // the same spoken words to appear repeatedly as the browser revised them.
    instance.continuous = true;
    instance.interimResults = false;
    instance.onresult = (event: any) => {
      const transcript = Array.from(event.results as any[])
        .slice(event.resultIndex)
        .filter((result: any) => result.isFinal)
        .map((result: any) => String(result[0]?.transcript ?? "").trim())
        .filter(Boolean)
        .join(" ");
      if (transcript) setAnswer(previous => previous ? previous + " " + transcript : transcript);
    };
    instance.onerror = () => setVoiceState("Voice input stopped. You can continue by typing.");
    instance.onend = () => setVoiceState("Voice input stopped.");
    instance.start();
    setVoiceState("Listening… speak clearly, then tap Stop voice input.");
  }

  function stopVoiceInput() { recognition.current?.stop?.(); setVoiceState("Voice input stopped."); }

  async function submitAnswer() {
    const current = questions[0];
    if (!supabase || !current || answer.trim().length < 10) return;
    recognition.current?.stop?.();
    setBusy(true); setError("");
    const { data, error: callError } = await supabase.functions.invoke("interview-orchestrator", {
      body: { action: "answer", interview_id: interviewId, question_id: current.id, answer_text: answer.trim() },
    });
    setBusy(false);
    if (callError || data?.error) { setError(data?.error ?? await functionErrorMessage(callError, "Could not save answer.")); return; }
    const next = data.next_question as Question | null;
    setAnswer("");
    if (next) setQuestions([next]);
    else setQuestions([]);
  }

  async function finishInterview() {
    if (!supabase) return;
    setBusy(true);
    const { data, error: callError } = await supabase.functions.invoke("interview-orchestrator", { body: { action: "complete", interview_id: interviewId } });
    setBusy(false);
    if (callError || data?.error) { setError(data?.error ?? await functionErrorMessage(callError, "Could not complete interview.")); return; }
    recognition.current?.stop?.();
    setCompleted(true); window.speechSynthesis?.cancel?.();
  }

  if (loading) return <div className="panel"><p>Preparing your secure interview room…</p></div>;
  if (mode === "recruiter" && videoError && !credentials) return <div className="panel"><h3>Unable to join live video interview</h3><p className="feedback">{videoError}</p><p className="small">The AI question workflow is separate. The administrator needs to verify the LiveKit settings for recruiter-led video sessions.</p></div>;

  return <section className="panel wide">
    <div className="job-top"><div><h2>{mode === "recruiter" ? "Live recruiter interview" : "Live AI interview"}</h2><p className="small">Room: {credentials?.room_name ?? "AI interview"}</p></div><span className="pill">Recording off</span></div>
    <p className="small">{mode === "recruiter" ? "You are joining as the recruiter. The candidate can join this same live room. Recording is off." : "Your interview is not recorded. VHire reads AI-generated questions aloud where supported. You can answer by voice or text, and the AI may ask adaptive follow-ups."}</p>
    {mode === "candidate" && !started && !completed && <div className="panel"><h3>Ready to begin?</h3><p className="small">Allow microphone access if you want to use voice answers. You can always type your responses.</p><button disabled={busy} onClick={() => void startInterview()}>{busy ? "Starting…" : "Start AI interview"}</button></div>}
    {mode === "candidate" && started && !completed && <div className="panel">
      <div className="job-top"><h3>Question {questions[0]?.sequence ?? "complete"}</h3><span className="pill">{questions[0]?.competency ?? "Interview"}</span></div>
      {questions.length ? <>
        <h3>{questions[0].question_text}</h3>
        <label>Your answer<textarea rows={6} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Describe the situation, what you personally did, and the outcome." /></label>
        <div className="job-top"><button type="button" className="secondary" onClick={startVoiceInput}>Start voice input</button><button type="button" className="secondary" onClick={stopVoiceInput}>Stop voice input</button></div>
        <p className="small">{voiceState}</p>
        <button disabled={busy || answer.trim().length < 10} onClick={() => void submitAnswer()}>{busy ? "Saving…" : "Submit answer"}</button>
      </> : <><p>All planned questions have been answered.</p><button disabled={busy} onClick={() => void finishInterview()}>{busy ? "Finishing…" : "Complete interview"}</button></>}
    </div>}
    {mode === "candidate" && completed && <div className="panel"><h3>Interview completed</h3><p>Your responses have been saved as candidate-provided evidence. A human reviewer must make any hiring decision.</p></div>}
    {error && <p className="feedback">{error}</p>}
    {credentials ? <div className="panel"><h3>Live video room</h3><LiveKitRoom serverUrl={credentials.server_url} token={credentials.participant_token} connect={true} video={true} audio={true} data-lk-theme="default" style={{ minHeight: "420px", background: "#111827", borderRadius: "14px", overflow: "hidden" }}><VideoConference /><RoomAudioRenderer /><ControlBar controls={{ microphone: true, camera: true, screenShare: false, leave: true }} /></LiveKitRoom></div> : <div className="panel"><h3>Video unavailable</h3><p className="small">{videoError || "The video room could not be prepared."} The AI interview can still continue using spoken questions and typed or voice answers.</p></div>}
  </section>;
}
