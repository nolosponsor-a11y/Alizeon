import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://alizeon.pages.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Accès refusé."},403);
 try{
  const header=req.headers.get("authorization")||"";
  if(!header.startsWith("Bearer "))return reply({error:"Connexion requise."},401);
  const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const caller=createClient(url,key,{global:{headers:{Authorization:header}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:authError}=await caller.auth.getUser(header.slice(7));
  if(authError||!user||!user.email_confirmed_at||user.is_anonymous)return reply({error:"Connexion requise."},401);
  const admin=await caller.from("studio_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(admin.error||!admin.data)return reply({error:"Administrateur requis."},403);
  const raw=await req.text();if(raw.length>2000)return reply({error:"Requête trop longue."},400);
  const {company_id,email,role}=JSON.parse(raw);
  if(typeof email!=="string"||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["owner","manager","staff"].includes(role)||typeof company_id!=="string"||!/^[a-f0-9-]{36}$/i.test(company_id))return reply({error:"Informations invalides."},400);
  const company=await caller.from("companies").select("id,status,business_plan").eq("id",company_id).maybeSingle();
  if(company.error||!company.data||company.data.status==="archived")return reply({error:"Entreprise introuvable ou archivée."},400);
  if(role!=="owner"&&company.data.business_plan!=="Premium")return reply({error:"Collaborateurs réservés à Premium."},400);
  const server=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const invitation=await server.auth.admin.inviteUserByEmail(email.trim().toLowerCase(),{redirectTo:origin+"/business.html?activation=1"});
  if(invitation.error||!invitation.data.user)return reply({error:"Invitation impossible : vérifiez la configuration e-mail, les quotas ou utilisez un compte existant."},400);
  const uid=invitation.data.user.id;
  const membership=await caller.from("company_members").insert({company_id,user_id:uid,role});
  if(membership.error)return reply({error:"Invitation envoyée mais rattachement non confirmé. Rattachez cet utilisateur par son UID dans Studio.",user_id:uid},409);
  return reply({ok:true,user_id:uid});
 }catch{return reply({error:"Impossible de traiter l'invitation."},500);}
});