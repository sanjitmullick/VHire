import { useEffect, useState } from "react";
import { LiveKitRoom, VideoConference, RoomAudioRenderer, ControlBar } from "@livekit/components-react";
import "@livekit/components-styles";
import { supabase } from "./lib/supabase";

type RoomCredentials = { server_url: string; room_name: string; participant_token: string };

export function InterviewRoom({ interviewId }: { interviewId: string }) {
  const [credentials, setCredentials] = useState<RoomCredentials | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function connect() {
      if (!supabase) { setError("VHire is not connected to Supabase."); setLoading(false); return; }
      const { data, error: invokeError } = await supabase.functions.invoke("livekit-room-token", {
        body: { interview_id: interviewId },
      });
      if (cancelled) return;
      if (invokeError || data?.error) {
        setError(data?.error ?? invokeError?.message ?? "Could not connect to the interview room.");
      } else if (!data?.server_url || !data?.participant_token) {
        setError("The interview room did not return valid connection details.");
      } else {
        setCredentials({ server_url: data.server_url, room_name: data.room_name, participant_token: data.participant_token });
      }
      setLoading(false);
    }
    void connect();
    return () => { cancelled = true; };
  }, [interviewId]);

  if (loading) return <div className="panel"><p>Preparing your secure interview room…</p></div>;
  if (error) return <div className="panel"><h3>Unable to join interview</h3><p className="feedback">{error}</p><p className="small">If this continues, the VHire administrator should verify the LiveKit secrets in Supabase.</p></div>;
  if (!credentials) return null;

  return <section className="panel wide">
    <div className="job-top"><div><h2>Live interview</h2><p className="small">Room: {credentials.room_name}</p></div><span className="pill">Recording off</span></div>
    <p className="small">Use the controls to enable your microphone or camera. VHire does not record this session.</p>
    <LiveKitRoom
      serverUrl={credentials.server_url}
      token={credentials.participant_token}
      connect={true}
      video={true}
      audio={true}
      onDisconnected={() => setCredentials(null)}
      data-lk-theme="default"
      style={{ minHeight: "480px", background: "#111827", borderRadius: "14px", overflow: "hidden" }}
    >
      <VideoConference />
      <RoomAudioRenderer />
      <ControlBar controls={{ microphone: true, camera: true, screenShare: false, leave: true }} />
    </LiveKitRoom>
  </section>;
}
