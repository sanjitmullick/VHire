import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Membership = { tenant_id: string; role: string; status: string; tenants?: { name: string; slug?: string } | null };
type Profile = { user_id: string; account_type: "candidate" | "recruiter"; display_name: string };

export default function App() {
  const [session,setSession]=useState<Session|null>(null);
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [displayName,setDisplayName]=useState(""); const [organizationName,setOrganizationName]=useState("");
  const [accountType,setAccountType]=useState<"candidate"|"recruiter">("recruiter");
  const [mode,setMode]=useState<"signin"|"signup">("signin");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  const [profile,setProfile]=useState<Profile|null>(null); const [memberships,setMemberships]=useState<Membership[]>([]);
  const [needsSetup,setNeedsSetup]=useState(false);

  useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>listener.subscription.unsubscribe(); },[]);

  useEffect(()=>{ if(!supabase||!session?.user.id){setProfile(null);setMemberships([]);setNeedsSetup(false);return;}
    let alive=true;
    (async()=>{ const [{data:p,error:pe},{data:m,error:me}]=await Promise.all([
      supabase!.from("user_profiles").select("user_id,account_type,display_name").eq("user_id",session.user.id).maybeSingle(),
      supabase!.from("tenant_memberships").select("tenant_id,role,status,tenants(name,slug)").eq("user_id",session.user.id).eq("status","active")
    ]);
    if(!alive)return;
    if(pe||me){setMessage("We couldn't load your account. Refresh and try again.");return;}
    setProfile(p as Profile|null);setMemberships((m??[]) as unknown as Membership[]);setNeedsSetup(!p);
    if(!p){const meta=session.user.user_metadata??{};if(meta.display_name)setDisplayName(String(meta.display_name));
      if(meta.account_type==="candidate"||meta.account_type==="recruiter")setAccountType(meta.account_type);
      if(meta.organization_name)setOrganizationName(String(meta.organization_name));}
    })(); return()=>{alive=false;}; },[session?.user.id]);

  async function submitAuth(event:FormEvent){event.preventDefault();if(!supabase)return;setBusy(true);setMessage("");
    const result=mode==="signin"?await supabase.auth.signInWithPassword({email,password}):
      await supabase.auth.signUp({email,password,options:{data:{display_name:displayName.trim(),account_type:accountType,organization_name:organizationName.trim()}}});
    setBusy(false);if(result.error)setMessage(result.error.message);
    else if(mode==="signup"&&!result.data.session)setMessage("Account created. Confirm your email, then sign in to finish setup.");
    else if(mode==="signup")setMessage("Account created. Complete your VHire setup below.");
  }

  async function completeSetup(event:FormEvent){event.preventDefault();if(!supabase||!session)return;setBusy(true);setMessage("");
    const {data,error}=await supabase.functions.invoke("complete-onboarding",{body:{account_type:accountType,display_name:displayName.trim(),organization_name:organizationName.trim()}});
    setBusy(false);if(error){let detail=error.message;try{const payload=await error.context?.json();if(payload?.error)detail=payload.error;}catch{/* use SDK message */}setMessage(detail);return;}
    setProfile(data.profile as Profile);setMemberships((data.memberships??[]) as Membership[]);setNeedsSetup(false);
    setMessage(accountType==="recruiter"?"Your organisation workspace is ready.":"Your candidate account is ready.");
  }
  async function signOut(){if(!supabase)return;const {error}=await supabase.auth.signOut();setMessage(error?.message??"Signed out.");}

  if(!isSupabaseConfigured)return <main className="page"><section className="panel welcome"><div className="brand"><span className="brand-mark">V</span><span>VHire</span></div><p className="eyebrow">PRODUCTION PLATFORM · PHASE 1</p><h1>Your recruitment workspace starts here.</h1><p className="muted">The backend is connected. Add the project URL and publishable key to the hosting environment to enable sign-in.</p><div className="notice"><strong>Frontend configuration required</strong><p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the deployment environment. Only use the publishable key in the browser. Never expose a secret/service-role key.</p></div></section></main>;

  return <main className="page"><header className="topbar"><div className="brand"><span className="brand-mark">V</span><span>VHire</span></div><span className="pill">Secure platform preview</span></header>
  {!session?<section className="panel auth"><p className="eyebrow">WELCOME TO VHIRE</p><h1>{mode==="signin"?"Sign in to your workspace":"Create your VHire account"}</h1><p className="muted">One account for candidates and recruitment teams.</p>
    <div className="role-switch"><button type="button" className={accountType==="candidate"?"role-option selected":"role-option"} onClick={()=>setAccountType("candidate")}>I'm a candidate</button><button type="button" className={accountType==="recruiter"?"role-option selected":"role-option"} onClick={()=>setAccountType("recruiter")}>I'm a recruiter</button></div>
    <form onSubmit={submitAuth}>{mode==="signup"&&<><label>Full name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} autoComplete="name" maxLength={120} required/></label>{accountType==="recruiter"&&<label>Organisation name<input value={organizationName} onChange={e=>setOrganizationName(e.target.value)} autoComplete="organization" maxLength={160} required/></label>}</>}
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} autoComplete={mode==="signin"?"current-password":"new-password"} required/></label><button disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"}</button></form>
    <button className="link-button" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setMessage("");}}>{mode==="signin"?"New to VHire? Create an account":"Already registered? Sign in"}</button>{message&&<p className="feedback" role="status">{message}</p>}
  </section>:needsSetup?<section className="panel auth"><p className="eyebrow">COMPLETE YOUR PROFILE</p><h1>Let's set up your VHire account.</h1><p className="muted">Choose how you'll use VHire.</p>
    <div className="role-switch"><button type="button" className={accountType==="candidate"?"role-option selected":"role-option"} onClick={()=>setAccountType("candidate")}>Candidate</button><button type="button" className={accountType==="recruiter"?"role-option selected":"role-option"} onClick={()=>setAccountType("recruiter")}>Recruiter</button></div>
    <form onSubmit={completeSetup}><label>Full name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={120} required/></label>{accountType==="recruiter"&&<label>Organisation name<input value={organizationName} onChange={e=>setOrganizationName(e.target.value)} maxLength={160} required/></label>}<button disabled={busy}>{busy?"Setting up…":"Complete account setup"}</button></form>{message&&<p className="feedback" role="status">{message}</p>}<button className="secondary" onClick={signOut}>Sign out</button>
  </section>:<section className="panel dashboard"><p className="eyebrow">{profile?.account_type==="candidate"?"CANDIDATE ACCOUNT":"RECRUITER WORKSPACE"}</p><h1>Welcome, {profile?.display_name?.split(" ")[0]??"to VHire"}.</h1><p className="muted">{session.user.email}</p>
    {profile?.account_type==="recruiter"?<><div className="notice"><strong>Your organisation workspace</strong><p>{memberships.map(m=>m.tenants?.name).filter(Boolean).join(", ")||"Workspace ready."}</p></div><p className="small">Your access: {memberships.map(m=>m.role.replace("_"," ")).join(", ")||"No active role"}</p></>:<div className="notice"><strong>Your candidate account is ready</strong><p>Your account is set up. Candidate profile, CV upload and job applications are the next modules.</p></div>}
    <button className="secondary" onClick={signOut}>Sign out</button>{message&&<p className="feedback" role="status">{message}</p>}
  </section>}<footer>VHire · Candidate privacy and human-led hiring decisions come first.</footer></main>;
}