import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://alizeon.pages.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const plans={
 Essentiel:{monthly:"price_1UhXmdAQIXYFYxdMJ7yO8z48",setup:"price_1UhXmlAQIXYFYxdM0aqMD7Yj",amount:2990},
 Pro:{monthly:"price_1UhXmnAQIXYFYxdMVoBMP87R",setup:"price_1UhXmpAQIXYFYxdMmP6R5CHZ",amount:4990},
 Premium:{monthly:"price_1UhXmsAQIXYFYxdM71UQxPQR",setup:"price_1UhXmuAQIXYFYxdMPJQSVfOH",amount:7990}
};
const planOf=(s:any)=>Object.entries(plans).find(([,p])=>s.items?.data?.length===1&&s.items.data[0].price?.id===p.monthly&&s.items.data[0].price?.unit_amount===p.amount&&s.items.data[0].price?.currency==="eur"&&s.items.data[0].price?.recurring?.interval==="month"&&s.items.data[0].price?.recurring?.interval_count===1&&s.items.data[0].quantity===1)?.[0]??null;
const subscription=(s:any)=>({id:s.id,plan:planOf(s),status:s.status,cancel_at_period_end:s.cancel_at_period_end===true,period_end:s.items?.data?.[0]?.current_period_end??s.current_period_end??null,created:s.created,customer:typeof s.customer==="string"?s.customer:null});
const invoice=(i:any)=>({id:i.id,number:i.number,status:i.status,amount_paid:i.amount_paid,amount_due:i.amount_due,amount_remaining:i.amount_remaining,currency:i.currency,created:i.created,customer:typeof i.customer==="string"?i.customer:null});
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
  if(admin.error||admin.data?.user_id!==user.id)return reply({error:"Administrateur requis."},403);
  const raw=await req.text();if(raw.length>2000)return reply({error:"Requête trop longue."},400);
  const body=JSON.parse(raw);
  if(!["overview","checkout","cancel","resume"].includes(body.action))return reply({error:"Action inconnue."},400);
  const stripeKey=Deno.env.get("ALIZEON_STRIPE_TEST_SECRET_KEY")||"";
  if(!/^(sk_test_|rk_test_)/.test(stripeKey))return reply({error:"Clé Stripe de test absente ou invalide."},503);
  async function stripe(path:string,params?:URLSearchParams,idem?:string){
   const h:Record<string,string>={Authorization:"Bearer "+stripeKey,"Stripe-Version":"2026-09-30.endive"};
   if(params)h["Content-Type"]="application/x-www-form-urlencoded";
   if(idem)h["Idempotency-Key"]=idem;
   const r=await fetch("https://api.stripe.com/v1/"+path,{method:params?"POST":"GET",headers:h,body:params,signal:AbortSignal.timeout(15000)});
   const j=await r.json();
   if(!r.ok){console.error("Stripe test API status",r.status);throw Error("stripe_api");}
   if(j.livemode===true||j.data?.some?.((x:any)=>x.livemode!==false))throw Error("mode");
   return j;
  }
  const account=await stripe("account");
  if(account.id!=="acct_1MbDnOAQIXYFYxdM")return reply({error:"La clé ne correspond pas au compte Alizéon."},403);
  if(body.action==="overview"){
   const server=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
   const [subs,invoices,events]=await Promise.all([stripe("subscriptions?status=all&limit=100"),stripe("invoices?limit=100"),server.from("alizeon_stripe_test_events").select("event_id,event_type,stripe_object_id,received_at").order("received_at",{ascending:false}).limit(30)]);
   if(events.error)throw Error("journal");
   return reply({mode:"test",subscriptions:subs.data.map(subscription),invoices:invoices.data.map(invoice),events:events.data,more_subscriptions:subs.has_more,more_invoices:invoices.has_more});
  }
  if(typeof body.request_id!=="string"||!/^[a-f0-9-]{36}$/i.test(body.request_id))return reply({error:"Identifiant de requête invalide."},400);
  const idem="alizeon-studio-"+user.id+"-"+body.action+"-"+body.request_id;
  if(body.action==="checkout"){
   if(typeof body.plan!=="string"||!Object.hasOwn(plans,body.plan))return reply({error:"Formule inconnue."},400);
   const p=plans[body.plan as keyof typeof plans];
   const params=new URLSearchParams({mode:"subscription","line_items[0][price]":p.monthly,"line_items[0][quantity]":"1","line_items[1][price]":p.setup,"line_items[1][quantity]":"1","automatic_tax[enabled]":"false","allowed_payment_method_types[0]":"card",success_url:origin+"/stripe-test-result.html?result=success",cancel_url:origin+"/stripe-test-result.html?result=cancel","metadata[project]":"alizeon","metadata[purpose]":"studio_test","metadata[plan]":body.plan,"subscription_data[metadata][project]":"alizeon","subscription_data[metadata][purpose]":"studio_test","subscription_data[metadata][plan]":body.plan});
   const s=await stripe("checkout/sessions",params,idem);
   if(s.livemode!==false||!s.id?.startsWith("cs_test_")||typeof s.url!=="string"||new URL(s.url).origin!=="https://checkout.stripe.com")throw Error("mode");
   return reply({mode:"test",url:s.url,id:s.id});
  }
  if(typeof body.id!=="string"||!/^sub_[A-Za-z0-9]{1,120}$/.test(body.id))return reply({error:"Abonnement invalide."},400);
  const s=await stripe("subscriptions/"+body.id);
  if(s.livemode!==false||!planOf(s)||!["active","trialing","past_due"].includes(s.status))return reply({error:"Abonnement Alizéon de test non éligible."},400);
  const updated=await stripe("subscriptions/"+body.id,new URLSearchParams({cancel_at_period_end:body.action==="cancel"?"true":"false"}),idem);
  if(updated.livemode!==false)throw Error("mode");
  return reply({mode:"test",subscription:subscription(updated)});
 }catch(e){console.error("stripe studio request failed",e instanceof Error&&["stripe_api","mode","journal"].includes(e.message)?e.message:"request");return reply({error:"Opération Stripe test impossible. Vérifiez la configuration ou actualisez."},502);}
});