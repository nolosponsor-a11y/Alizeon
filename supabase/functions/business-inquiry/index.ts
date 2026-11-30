import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://alizeon.pages.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Accès refusé."},403);
 try{
 const raw=await req.text();if(raw.length>8000)return reply({error:"Requête trop longue."},400);
 const x=JSON.parse(raw);
 if(x.consent!==true||x.website||typeof x.slug!=="string"||x.slug.length>100||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.slug)||typeof x.name!=="string"||typeof x.email!=="string"||typeof x.message!=="string"||!["other","quote","booking","rental"].includes(x.kind))return reply({error:"Veuillez vérifier votre demande."},400);
 const server=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const r=await server.rpc("business_receive_inquiry",{p_slug:x.slug,p_name:x.name,p_email:x.email,p_message:x.message,p_kind:x.kind});
 if(r.error)return reply({error:"Demande non enregistrée. Vérifiez les informations, ou contactez directement l'entreprise."},400);
 return reply({ok:true});
 }catch{return reply({error:"Demande non enregistrée."},500);}
});