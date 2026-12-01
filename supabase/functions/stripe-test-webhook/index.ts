// Alizeon test-only journal and optional entitlement reconciliation. Never live.
const allowed = new Map([
  ["checkout.session.completed","cs_test_"],
  ["checkout.session.async_payment_succeeded","cs_test_"],
  ["checkout.session.async_payment_failed","cs_test_"],
  ["invoice.paid","in_"], ["invoice.payment_failed","in_"],
  ["customer.subscription.created","sub_"], ["customer.subscription.updated","sub_"],
  ["customer.subscription.deleted","sub_"]
]);
const encoder = new TextEncoder();
const json = (status: number, body: object) => new Response(JSON.stringify(body), {
  status, headers: {"content-type":"application/json","cache-control":"no-store"}
});
async function readBounded(req: Request): Promise<Uint8Array> {
  const max = 1024 * 1024;
  if (Number(req.headers.get("content-length") || 0) > max) throw new Error("size");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("body");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > max) { await reader.cancel(); throw new Error("size"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.length; }
  return bytes;
}
async function verified(raw: Uint8Array, header: string, secret: string): Promise<boolean> {
  if (header.length > 4096) return false;
  const parts = header.split(",").map(x=>x.trim());
  const ts = parts.filter(x=>x.startsWith("t="));
  if (ts.length !== 1 || !/^t=[0-9]{1,12}$/.test(ts[0])) return false;
  const stamp = ts[0].slice(2);
  if (Math.abs(Date.now()/1000 - Number(stamp)) > 300) return false;
  const signatures = parts.filter(x=>/^v1=[a-fA-F0-9]{64}$/.test(x)).slice(0,8);
  if (!signatures.length) return false;
  const prefix = encoder.encode(stamp + ".");
  const data = new Uint8Array(prefix.length + raw.length);
  data.set(prefix); data.set(raw,prefix.length);
  const key = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  for (const s of signatures) {
    const sig = Uint8Array.from(s.slice(3).match(/../g)!,x=>parseInt(x,16));
    if (await crypto.subtle.verify("HMAC",key,sig,data)) return true;
  }
  return false;
}
async function reconcile(event:any,base:string,key:string){
 const object=event.data?.object;let metadata=object?.metadata||{},subId:string|null=null;
 if(event.type.startsWith("customer.subscription."))subId=object.id;
 if(event.type.startsWith("invoice.")){
  const details=object?.parent?.subscription_details;
  metadata=details?.metadata||metadata;
  const rawId=details?.subscription??object?.subscription;
  subId=typeof rawId==="string"?rawId:typeof rawId?.id==="string"?rawId.id:null;
 }
 if(event.type.startsWith("checkout.session.")&&metadata?.purpose!=="company_test")return;
 if(event.type.startsWith("customer.subscription.")&&metadata?.purpose!=="company_test")return;
 if(event.type.startsWith("invoice.")&&!subId&&metadata?.purpose!=="company_test")return;
 const stripeKey=Deno.env.get("ALIZEON_STRIPE_TEST_SECRET_KEY")||"";
 if(!/^(sk_test_|rk_test_)/.test(stripeKey))throw Error("test_key");
 const observed=new Date().toISOString();
 async function stripe(path:string){const r=await fetch("https://api.stripe.com/v1/"+path,{headers:{Authorization:"Bearer "+stripeKey,"Stripe-Version":"2026-09-30.endive"},signal:AbortSignal.timeout(12000)});const d=await r.json();if(!r.ok||d.livemode===true)throw Error("stripe");return d;}
 if((await stripe("account")).id!=="acct_1MbDnOAQIXYFYxdM")throw Error("stripe_account");
 if(event.type.startsWith("invoice.")&&metadata?.purpose!=="company_test"){
  if(!subId||!/^sub_[A-Za-z0-9_]{1,180}$/.test(subId))return;
  const v=await stripe("subscriptions/"+encodeURIComponent(subId));if(v.livemode!==false)throw Error("mode");metadata=v.metadata||{};
 }
 if(metadata?.purpose!=="company_test"||metadata?.project!=="alizeon")return;
 const cid=metadata.company_id;
 if(typeof cid!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(cid))throw Error("association");
 const headers={apikey:key,authorization:"Bearer "+key,"content-type":"application/json"};
 const linkResponse=await fetch(base+"/rest/v1/alizeon_stripe_test_company_billing?select=checkout_id,plan&company_id=eq."+encodeURIComponent(cid),{headers,signal:AbortSignal.timeout(10000)});
 if(!linkResponse.ok)throw Error("association");
 const links=await linkResponse.json();const link=links?.[0];if(!link)throw Error("association_pending");
 if(event.type.startsWith("checkout.session.")&&link.checkout_id!==object.id)return;
 if(!/^cs_test_[A-Za-z0-9_]{1,180}$/.test(link.checkout_id)||!["Essentiel","Pro","Premium"].includes(link.plan))throw Error("association");
 const session=await stripe("checkout/sessions/"+encodeURIComponent(link.checkout_id)+"?expand%5B%5D=subscription");
 if(session.livemode!==false||session.id!==link.checkout_id||session.metadata?.company_id!==cid||session.metadata?.purpose!=="company_test"||session.metadata?.plan!==link.plan)throw Error("association");
 const sub=session.subscription;
 if(sub&&(typeof sub!=="object"||sub.livemode!==false||sub.metadata?.company_id!==cid||sub.metadata?.purpose!=="company_test"||sub.metadata?.plan!==link.plan))throw Error("association");
 if(subId&&sub?.id!==subId)return;
 const status=["active","trialing","past_due","unpaid","canceled","incomplete","incomplete_expired","paused"].includes(sub?.status)?sub.status:session.status==="expired"?"expired":"pending";
function exactMonthlyPrice(v:any,plan:string){const prices:Record<string,[string,number]>={Essentiel:["price_1UhXmdAQIXYFYxdMJ7yO8z48",2990],Pro:["price_1UhXmnAQIXYFYxdMVoBMP87R",4990],Premium:["price_1UhXmsAQIXYFYxdM71UQxPQR",7990]};const expected=prices[plan],items=v?.items?.data,i=items?.[0],price=i?.price;return !!expected&&Array.isArray(items)&&items.length===1&&v?.items?.has_more!==true&&i.quantity===1&&price?.id===expected[0]&&price?.unit_amount===expected[1]&&price?.currency==="eur"&&price?.recurring?.interval==="month"&&price?.recurring?.interval_count===1;}
 const end=sub?.items?.data?.[0]?.current_period_end??sub?.current_period_end??null;
 const result=await fetch(base+"/rest/v1/rpc/alizeon_sync_test_entitlement",{method:"POST",headers,body:JSON.stringify({p_company:cid,p_checkout:link.checkout_id,p_plan:link.plan,p_status:status,p_paid:session.payment_status==="paid"&&exactMonthlyPrice(sub,link.plan),p_period_end:Number.isSafeInteger(end)?new Date(end*1000).toISOString():null,p_observed:observed}),signal:AbortSignal.timeout(10000)});
 if(!result.ok)throw Error("entitlement");
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405,{error:"method_not_allowed"});
  const signature = req.headers.get("stripe-signature");
  if (!signature) return json(400,{error:"missing_signature"});
  const secret = Deno.env.get("ALIZEON_STRIPE_TEST_WEBHOOK_SECRET") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret.startsWith("whsec_") || !supabaseUrl || !serviceKey) return json(503,{error:"not_configured"});
  try {
    const raw = await readBounded(req);
    if (!await verified(raw,signature,secret)) return json(400,{error:"invalid_signature"});
    const event = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));
    if (event.livemode !== false) return json(400,{error:"test_only"});
    const prefix = allowed.get(event.type);
    if (!prefix) return json(200,{received:true,ignored:true});
    const objectId = event.data?.object?.id;
    if (typeof event.id !== "string" || !/^evt_[A-Za-z0-9_]{1,180}$/.test(event.id) ||
        typeof objectId !== "string" || !objectId.startsWith(prefix) ||
        !/^(cs_test_|in_|sub_)[A-Za-z0-9_]{1,180}$/.test(objectId) ||
        !Number.isSafeInteger(event.created) || event.created <= 0 ||
        event.created > Math.floor(Date.now()/1000)+300 ||
        (event.api_version != null && (typeof event.api_version !== "string" || event.api_version.length > 80))) {
      return json(400,{error:"invalid_event"});
    }
    const result = await fetch(supabaseUrl + "/rest/v1/alizeon_stripe_test_events?on_conflict=event_id",{
      method:"POST",headers:{apikey:serviceKey,authorization:"Bearer "+serviceKey,
        "content-type":"application/json",prefer:"resolution=ignore-duplicates,return=minimal"},
      body:JSON.stringify({event_id:event.id,event_type:event.type,stripe_object_id:objectId,
        stripe_created_at:new Date(event.created*1000).toISOString(),api_version:event.api_version??null,livemode:false})
    });
    if (!result.ok) { console.error("stripe test journal insert failed",result.status); return json(503,{error:"journal_unavailable"}); }
    await reconcile(event,supabaseUrl,serviceKey);
    return json(200,{received:true});
  } catch {
    return json(503,{error:"processing_unavailable"});
  }
});