import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://alizeon.pages.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const plans={
 Essentiel:{monthly:"price_1UhXmdAQIXYFYxdMJ7yO8z48",setup:"price_1UhXmlAQIXYFYxdM0aqMD7Yj",amount:2990},
 Pro:{monthly:"price_1UhXmnAQIXYFYxdMVoBMP87R",setup:"price_1UhXmpAQIXYFYxdMmP6R5CHZ",amount:4990},
 Premium:{monthly:"price_1UhXmsAQIXYFYxdM71UQxPQR",setup:"price_1UhXmuAQIXYFYxdMPJQSVfOH",amount:7990}
};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const validURL=(s:any)=>typeof s==="string"&&new URL(s).origin==="https://checkout.stripe.com"&&s.includes("cs_test_");
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Accès refusé."},403);
 try{
 const h=req.headers.get("authorization")||"";
 if(!h.startsWith("Bearer "))return reply({error:"Connexion requise."},401);
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const caller=createClient(url,key,{global:{headers:{Authorization:h}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await caller.auth.getUser(h.slice(7));
 if(authError||!user||!user.email_confirmed_at||user.is_anonymous)return reply({error:"Connexion requise."},401);
 const raw=await req.text();if(raw.length>1500)return reply({error:"Requête trop longue."},400);
 const b=JSON.parse(raw);
 if(!uuid.test(b.company_id)||!["overview","checkout","cancel","resume","portal"].includes(b.action))return reply({error:"Requête invalide."},400);
 const [ar,cr]=await Promise.all([caller.from("studio_admins").select("user_id").eq("user_id",user.id).maybeSingle(),caller.from("companies").select("id,status,business_plan,stripe_test_managed").eq("id",b.company_id).maybeSingle()]);
 const admin=!ar.error&&ar.data?.user_id===user.id,c=cr.data;
 if(cr.error||!c||c.status==="archived")return reply({error:"Entreprise inaccessible."},403);
 if(!admin){
 const m=await caller.from("company_members").select("role").eq("company_id",c.id).eq("user_id",user.id).maybeSingle();
 if(c.status!=="active"||m.error||m.data?.role!=="owner")return reply({error:"Dirigeant requis."},403);
 }
 if(b.action==="checkout"&&(!admin||c.status!=="active"))return reply({error:"La création du paiement est réservée à Alizéon pour une entreprise active."},403);
 const stripeKey=Deno.env.get("ALIZEON_STRIPE_TEST_SECRET_KEY")||"";
 if(!/^(sk_test_|rk_test_)/.test(stripeKey))return reply({error:"Clé Stripe test indisponible."},503);
 async function stripe(path:string,params?:URLSearchParams,idem?:string){
 const headers:Record<string,string>={Authorization:"Bearer "+stripeKey,"Stripe-Version":"2026-09-30.endive"};
 if(params)headers["Content-Type"]="application/x-www-form-urlencoded";
 if(idem)headers["Idempotency-Key"]=idem;
 const r=await fetch("https://api.stripe.com/v1/"+path,{method:params?"POST":"GET",headers,body:params,signal:AbortSignal.timeout(15000)});
 const j=await r.json();if(!r.ok||j.livemode===true){console.error("billing stripe API",r.status);throw Error("stripe");}return j;
 }
 if((await stripe("account")).id!=="acct_1MbDnOAQIXYFYxdM")return reply({error:"Compte Stripe incorrect."},403);
 const server=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const link=await server.from("alizeon_stripe_test_company_billing").select("checkout_id,plan").eq("company_id",c.id).maybeSingle();
 if(link.error)throw Error("db");
 let session:any=null,sub:any=null,invoices:any[]=[];let moreInvoices=false;let paidBefore=false;
 const old=link.data;let observedAt=new Date().toISOString();
 const statusOf=(s:any,v:any)=>["active","trialing","past_due","unpaid","canceled","incomplete","incomplete_expired","paused"].includes(v?.status)?v.status:s?.status==="expired"?"expired":"pending";
 const periodOf=(v:any)=>v?.items?.data?.[0]?.current_period_end??v?.current_period_end??null;
function exactMonthlyPrice(v:any,plan:string){const prices:Record<string,[string,number]>={Essentiel:["price_1UhXmdAQIXYFYxdMJ7yO8z48",2990],Pro:["price_1UhXmnAQIXYFYxdMVoBMP87R",4990],Premium:["price_1UhXmsAQIXYFYxdM71UQxPQR",7990]};const expected=prices[plan],items=v?.items?.data,i=items?.[0],price=i?.price;return !!expected&&Array.isArray(items)&&items.length===1&&v?.items?.has_more!==true&&i.quantity===1&&price?.id===expected[0]&&price?.unit_amount===expected[1]&&price?.currency==="eur"&&price?.recurring?.interval==="month"&&price?.recurring?.interval_count===1;}
 const isPaid=(s:any,v:any,plan:string)=>s?.payment_status==="paid"&&exactMonthlyPrice(v,plan);
 async function sync(id:string,plan:string,s:any,v:any){const period=periodOf(v),status=statusOf(s,v),paid=isPaid(s,v,plan);const rr=await server.rpc("alizeon_sync_test_entitlement",{p_company:c.id,p_checkout:id,p_plan:plan,p_status:status,p_paid:paid,p_period_end:Number.isSafeInteger(period)?new Date(period*1000).toISOString():null,p_observed:observedAt});if(rr.error)throw Error("db");}
 const eligible=(s:any,v:any)=>statusOf(s,v)==="active"&&isPaid(s,v,old?.plan??c.business_plan)&&Number(periodOf(v))*1000>Date.now();
 if(old){
 session=await stripe("checkout/sessions/"+old.checkout_id+"?expand%5B%5D=subscription&expand%5B%5D=invoice");
 if(session.livemode!==false||session.id!==old.checkout_id||session.metadata?.company_id!==c.id||session.metadata?.purpose!=="company_test"||session.metadata?.plan!==old.plan)throw Error("association");
 sub=session.subscription;
 if(sub&&(typeof sub!=="object"||sub.livemode!==false||sub.metadata?.company_id!==c.id||sub.metadata?.purpose!=="company_test"||sub.metadata?.plan!==old.plan))throw Error("association");
 }
 if(old)await sync(old.checkout_id,old.plan,session,sub);
 if(sub){const list=await stripe("invoices?subscription="+encodeURIComponent(sub.id)+"&limit=100");if(!Array.isArray(list.data)||list.data.some((i:any)=>i.livemode!==false))throw Error("mode");invoices=list.data.map((i:any)=>({id:i.id,number:i.number,status:i.status,amount_paid:i.amount_paid,amount_due:i.amount_due,amount_remaining:i.amount_remaining,currency:i.currency,created:i.created}));moreInvoices=list.has_more===true;}
 const history=await server.from("alizeon_stripe_test_billing_history").select("checkout_id,plan").eq("company_id",c.id).order("archived_at",{ascending:false}).limit(21);
 if(history.error)throw Error("db");if(history.data.length>20)moreInvoices=true;
 const previous=await Promise.all(history.data.slice(0,20).map(async (h:any)=>{const prev=await stripe("checkout/sessions/"+h.checkout_id+"?expand%5B%5D=subscription");if(prev.livemode!==false||prev.id!==h.checkout_id||prev.metadata?.company_id!==c.id||prev.metadata?.purpose!=="company_test"||prev.metadata?.plan!==h.plan)throw Error("association");const p=prev.subscription;if(p&&(p.livemode!==false||p.metadata?.company_id!==c.id||p.metadata?.purpose!=="company_test"||p.metadata?.plan!==h.plan))throw Error("association");const list=p?await stripe("invoices?subscription="+encodeURIComponent(p.id)+"&limit=100"):{data:[],has_more:false};if(!Array.isArray(list.data)||list.data.some((i:any)=>i.livemode!==false))throw Error("mode");return {paid:prev.payment_status==="paid",list};}));
 paidBefore=session?.payment_status==="paid"||previous.some(h=>h.paid);
 for(const h of previous){moreInvoices=moreInvoices||h.list.has_more===true;invoices.push(...h.list.data.map((i:any)=>({id:i.id,number:i.number,status:i.status,amount_paid:i.amount_paid,amount_due:i.amount_due,amount_remaining:i.amount_remaining,currency:i.currency,created:i.created})));}
 invoices=Array.from(new Map(invoices.map(i=>[i.id,i])).values()).sort((a,b)=>b.created-a.created);if(invoices.length>100)moreInvoices=true;invoices=invoices.slice(0,100);
 const pack=()=>({mode:"test",can_portal:!!(sub&&session?.payment_status==="paid"&&exactMonthlyPrice(sub,old?.plan??c.business_plan)&&["active","past_due","unpaid"].includes(sub.status)),plan:old?.plan??c.business_plan,access_managed:c.stripe_test_managed===true,test_access:eligible(session,sub),business_plan:c.stripe_test_managed&&eligible(session,sub)?old?.plan:c.business_plan,linked:!!old,setup_due:!paidBefore,checkout_total:session?.amount_total??null,checkout_status:session?.status??null,payment_status:session?.payment_status??null,checkout_url:session?.status==="open"&&validURL(session.url)?session.url:null,subscription:sub?{status:sub.status,cancel_at_period_end:sub.cancel_at_period_end===true,period_end:sub.items?.data?.[0]?.current_period_end??sub.current_period_end??null}:null,invoice:session?.invoice&&typeof session.invoice==="object"?{status:session.invoice.status,amount_paid:session.invoice.amount_paid,currency:session.invoice.currency}:null,invoices,more_invoices:moreInvoices,can_create:admin&&c.status==="active"&&(!old||session?.status==="expired"||sub?.status==="canceled"||sub?.status==="incomplete_expired")});
 if(b.action==="overview")return reply(pack());
 if(b.action==="portal"){
  if(!old||!sub||session?.payment_status!=="paid"||!exactMonthlyPrice(sub,old.plan)||!["active","past_due","unpaid"].includes(sub.status))return reply({error:"Portail disponible après un paiement de test confirmé."},409);
  const customer=session.customer;
  if(typeof customer!=="string"||!/^cus_[A-Za-z0-9_]{1,150}$/.test(customer)||sub.customer!==customer)return reply({error:"Association client Stripe non vérifiable."},409);
  const configuration="bpc_1UhtgsAQIXYFYxdM9lY8yZVo";
  const [config,subs,customerInvoices]=await Promise.all([stripe("billing_portal/configurations/"+configuration),stripe("subscriptions?status=all&limit=100&customer="+encodeURIComponent(customer)),stripe("invoices?limit=100&customer="+encodeURIComponent(customer))]);
  if(config.livemode!==false||config.id!==configuration||config.active!==true||config.metadata?.project!=="alizeon"||config.metadata?.purpose!=="company_test"||config.login_page?.enabled!==false||config.features?.payment_method_update?.enabled!==true||config.features?.invoice_history?.enabled!==true||config.features?.customer_update?.enabled!==false||config.features?.subscription_cancel?.enabled!==false||config.features?.subscription_update?.enabled!==false||config.features?.subscription_pause?.enabled===true)return reply({error:"Configuration du portail test non conforme."},409);
  if(!Array.isArray(subs.data)||subs.has_more||subs.data.length!==1||subs.data[0]?.id!==sub.id||subs.data[0]?.livemode!==false||!Array.isArray(customerInvoices.data)||customerInvoices.has_more||customerInvoices.data.some((i:any)=>i.livemode!==false||(i.parent?.subscription_details?.subscription??i.subscription)!==sub.id))return reply({error:"Le client Stripe comporte un historique non isolé. Contactez Alizéon."},409);
  const return_url=origin+"/company-billing.html?company="+encodeURIComponent(c.id)+"&space="+(admin&&b.space==="admin"?"admin":"business");
  const portal=await stripe("billing_portal/sessions",new URLSearchParams({configuration,customer,return_url,locale:"fr"}));
  if(portal.livemode!==false||portal.customer!==customer||portal.configuration!==configuration||typeof portal.url!=="string"||new URL(portal.url).origin!=="https://billing.stripe.com"||!(new URL(portal.url).pathname==="/p/session"||new URL(portal.url).pathname.startsWith("/p/session/")))throw Error("mode");
  return reply({mode:"test",portal_url:portal.url});
 }
 if(b.action==="checkout"){
 if(old&&session?.status==="open"){
 if(old.plan!==c.business_plan)return reply({error:"Le lien en cours utilise une autre formule. Attendez son expiration avant d'en créer un nouveau."},409);
 return reply(pack());
 }
 if(old&&session?.status!=="expired"&&!["canceled","incomplete_expired"].includes(sub?.status))return reply({error:"Un abonnement ou paiement existe déjà. Aucun doublon créé."},409);
 const plan=c.business_plan as keyof typeof plans,p=plans[plan];if(!p)throw Error("plan");
 const params=new URLSearchParams({mode:"subscription","line_items[0][price]":p.monthly,"line_items[0][quantity]":"1","line_items[1][price]":p.setup,"line_items[1][quantity]":"1","automatic_tax[enabled]":"false","payment_method_types[0]":"card",success_url:origin+"/stripe-test-result.html?result=success",cancel_url:origin+"/stripe-test-result.html?result=cancel","metadata[company_id]":c.id,"metadata[project]":"alizeon","metadata[purpose]":"company_test","metadata[plan]":plan,"subscription_data[metadata][company_id]":c.id,"subscription_data[metadata][project]":"alizeon","subscription_data[metadata][purpose]":"company_test","subscription_data[metadata][plan]":plan});
 // Same company + generation + plan yields same Checkout on concurrent retries.
 if(paidBefore){params.delete("line_items[1][price]");params.delete("line_items[1][quantity]");}
 if(history.data.length>20&&!paidBefore)return reply({error:"Historique volumineux : vérifiez les frais de création dans Stripe avant de renouveler."},409);
 observedAt=new Date().toISOString();
 const s=await stripe("checkout/sessions",params,"alizeon-company-"+c.id+"-"+(old?.checkout_id??"first")+"-"+plan);
 if(s.livemode!==false||!s.id?.startsWith("cs_test_")||!validURL(s.url))throw Error("mode");
 const values={checkout_id:s.id,plan,updated_at:new Date().toISOString()};
 const w=old?await server.from("alizeon_stripe_test_company_billing").update(values).eq("company_id",c.id).eq("checkout_id",old.checkout_id).select("checkout_id").maybeSingle():await server.from("alizeon_stripe_test_company_billing").insert({...values,company_id:c.id}).select("checkout_id").maybeSingle();
 if(w.error||w.data?.checkout_id!==s.id)return reply({error:"Le lien a changé ou n'a pas été enregistré. Actualisez avant de réessayer."},409);
 await sync(s.id,plan,s,null);
 return reply({mode:"test",plan,access_managed:c.stripe_test_managed===true,test_access:false,business_plan:c.business_plan,linked:true,setup_due:!paidBefore,checkout_total:s.amount_total??null,checkout_status:s.status,payment_status:s.payment_status,checkout_url:s.url,subscription:null,invoice:null,invoices,more_invoices:moreInvoices,can_create:false});
 }
 if(!old||!sub||!["active","trialing","past_due"].includes(sub.status)||!uuid.test(b.request_id)||!/^sub_[A-Za-z0-9]{1,120}$/.test(sub.id))return reply({error:"Abonnement test non éligible."},400);
 observedAt=new Date().toISOString();
 const updated=await stripe("subscriptions/"+sub.id,new URLSearchParams({cancel_at_period_end:b.action==="cancel"?"true":"false"}),"alizeon-company-"+c.id+"-"+b.action+"-"+b.request_id);
 if(updated.livemode!==false)throw Error("mode");
 sub=updated;await sync(old.checkout_id,old.plan,session,sub);return reply(pack());
 }catch(e){console.error("company billing failure",e instanceof Error&&["stripe","association","db","mode","plan"].includes(e.message)?e.message:"request");return reply({error:"Facturation de test indisponible. Actualisez ou contactez Alizéon."},502);}
});