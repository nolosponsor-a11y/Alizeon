import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://alizeon.pages.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Accès refusé."},403);
 try{
 const raw=await req.text();if(raw.length>2500)return reply({error:"Demande trop longue."},400);
 const b=JSON.parse(raw);
 if(b.consent!==true||b.website||typeof b.request_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(b.request_id)||!["name","sector","email","plan","project"].every(k=>typeof b[k]==="string"))return reply({error:"Vérifiez les données fictives."},400);
 const server=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await server.rpc("alizeon_receive_test_lead",{p_request_id:b.request_id,p_name:b.name,p_sector:b.sector,p_email:b.email,p_plan:b.plan,p_project:b.project});
 if(error){if(error.message==="test_rate_limit")return reply({error:"Limite des tests atteinte. Réessayez plus tard."},429);if(error.message==="invalid_test_lead")return reply({error:"Utilisez des données fictives et une adresse @example.com."},400);console.error("lead insert unavailable",error.code);return reply({error:"Demande non confirmée. Réessayez."},503);}
 return reply({ok:true,reference:data});
 }catch{return reply({error:"Demande non confirmée."},400);}
});