import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Membership = { tenant_id: string; role: string; status: string; tenants?: { name: string } | null };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [memberships, setMemberships] = useState<Membership[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user.id) { setMemberships([]); return; }
    let alive = true;
    supabase.from("tenant_memberships")
      .select("tenant_id, role, status, tenants(name)")
      .eq("user_id", session.user.id)
      .eq("status", "active")
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setMessage("Could not load workspace memberships. Check the database migration and RLS policies.");
        else setMemberships((data ?? []) as unknown as Membership[]);
      });
    return () => { alive = false; };
  }, [session?.user.id]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup") setMessage("Account created. Check your email if confirmation is enabled, then sign in.");
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    setMessage(error?.message ?? "Signed out.");
  }

  if (!isSupabaseConfigured) return <main className="page"><section className="panel welcome">
    <div className="brand"><span className="brand-mark">V</span><span>VHire</span></div>
    <p className="eyebrow">PRODUCTION PLATFORM · PHASE 1</p>
    <h1>Your recruitment workspace starts here.</h1>
    <p className="muted">The secure application shell is ready. Connect a Supabase development project to enable authentication. The existing public prototype remains separate and unchanged.</p>
    <div className="notice"><strong>Configuration required</strong><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your local environment. Never add a service-role key to frontend variables.</p></div>
    <p className="small">No candidate data is stored in this shell.</p>
  </section></main>;

  return <main className="page"><header className="topbar"><div className="brand"><span className="brand-mark">V</span><span>VHire</span></div><span className="pill">Secure platform preview</span></header>
    {!session ? <section className="panel auth">
      <p className="eyebrow">WELCOME TO VHIRE</p><h1>{mode === "signin" ? "Sign in to your workspace" : "Create your VHire account"}</h1>
      <p className="muted">Use your work email to continue.</p>
      <form onSubmit={submit}>
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} required /></label>
        <button disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      <button className="link-button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }}>{mode === "signin" ? "New to VHire? Create an account" : "Already registered? Sign in"}</button>
      {message && <p className="feedback" role="status">{message}</p>}
    </section> : <section className="panel dashboard">
      <p className="eyebrow">YOUR WORKSPACE</p><h1>Welcome back.</h1><p className="muted">{session.user.email}</p>
      {memberships.length ? <div className="workspace-list">{memberships.map(m => <article className="workspace" key={m.tenant_id}><div><strong>{m.tenants?.name ?? "VHire workspace"}</strong><p className="small">{m.role.replace("_", " ")} · Active membership</p></div><span className="pill">Connected</span></article>)}</div> : <div className="notice"><strong>No workspace assigned yet</strong><p>Your account is authenticated, but an organisation owner must provision your tenant membership before you can access candidate or recruiter data.</p></div>}
      <button className="secondary" onClick={signOut}>Sign out</button>
      {message && <p className="feedback" role="status">{message}</p>}
    </section>}
    <footer>VHire · Candidate privacy and human-led hiring decisions come first.</footer>
  </main>;
}