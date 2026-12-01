// Alizeon V0.7 foundation. Stripe sandbox only. No entitlement or finance mutations.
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
    return json(200,{received:true});
  } catch {
    return json(503,{error:"processing_unavailable"});
  }
});