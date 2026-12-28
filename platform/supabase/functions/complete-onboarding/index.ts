import { createClient } from "npm:@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const slugify=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,63);
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const url=Deno.env.get("SUPABASE_URL");let key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const keys=Deno.env.get("SUPABASE_SECRET_KEYS");if(keys){try{key=JSON.parse(keys).default??key}catch{/* legacy fallback */}}
 if(!url||!key)return reply({error:"Server configuration is incomplete."},500);
 const authHeader=req.headers.get("Authorization")??"";const token=authHeader.startsWith("Bearer ")?authHeader.slice(7):"";
 if(!token)return reply({error:"Sign in to complete account setup."},401);
 const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:auth,error:authError}=await admin.auth.getUser(token);
 if(authError||!auth.user)return reply({error:"Your session is invalid or expired. Sign in again."},401);
 let body:{account_type?:string;display_name?:string;organization_name?:string};try{body=await req.json()}catch{return reply({error:"Invalid request body."},400)}
 const type=body.account_type;const name=String(body.display_name??"").trim();const org=String(body.organization_name??"").trim();
 if(type!=="candidate"&&type!=="recruiter")return reply({error:"Choose candidate or recruiter."},400);
 if(!name||name.length>120)return reply({error:"Enter a valid name (max 120 characters)."},400);
 if(type==="recruiter"&&(org.length<2||org.length>160))return reply({error:"Enter an organisation name (2–160 characters)."},400);
 const uid=auth.user.id;
 const {data:existing,error:lookupError}=await admin.from("user_profiles").select("user_id,account_type,display_name").eq("user_id",uid).maybeSingle();
 if(lookupError)return reply({error:"Could not check your account setup."},500);
 if(existing){const {data:members}=await admin.from("tenant_memberships").select("tenant_id,role,status,tenants(name,slug)").eq("user_id",uid).eq("status","active");return reply({profile:existing,memberships:members??[],already_completed:true})}
 const {data:profile,error:profileError}=await admin.from("user_profiles").insert({user_id:uid,account_type:type,display_name:name}).select("user_id,account_type,display_name").single();
 if(profileError)return reply({error:"Could not create your profile. Please try again."},500);
 if(type==="candidate")return reply({profile,memberships:[]});
 const base=slugify(org);if(base.length<3){await admin.from("user_profiles").delete().eq("user_id",uid);return reply({error:"Please choose a longer organisation name."},400)}
 let tenant:{id:string;name:string;slug:string}|null=null;
 for(let i=0;i<4;i++){const slug=i===0?base:`${base}-${crypto.randomUUID().slice(0,5)}`;const {data,error}=await admin.from("tenants").insert({name:org,slug}).select("id,name,slug").single();if(!error&&data){tenant=data;break}if(error?.code!=="23505")break}
 if(!tenant){await admin.from("user_profiles").delete().eq("user_id",uid);return reply({error:"Could not create that workspace. Try another organisation name."},409)}
 const {error:memberError}=await admin.from("tenant_memberships").insert({tenant_id:tenant.id,user_id:uid,role:"owner",status:"active"});
 if(memberError){await admin.from("tenants").delete().eq("id",tenant.id);await admin.from("user_profiles").delete().eq("user_id",uid);return reply({error:"Workspace creation failed. No partial workspace was kept."},500)}
 await admin.from("audit_events").insert({tenant_id:tenant.id,actor_user_id:uid,event_type:"workspace.created",subject_type:"tenant",subject_id:tenant.id,metadata:{source:"self_service_onboarding"}});
 return reply({profile,memberships:[{tenant_id:tenant.id,role:"owner",status:"active",tenants:{name:tenant.name,slug:tenant.slug}}]});
});