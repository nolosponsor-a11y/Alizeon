'use strict';
// Run the exact versioned webhook code with synthetic signed events and mocked transport.
// No network, Stripe credentials, or real Supabase records.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const {createHmac,webcrypto}=require('node:crypto');
const source=stripTypeScriptTypes(fs.readFileSync(path.resolve(__dirname,'../supabase/functions/stripe-test-webhook/index.ts'),'utf8'));
const env={ALIZEON_STRIPE_TEST_WEBHOOK_SECRET:'whsec_ci_fixture',SUPABASE_URL:'https://supabase.invalid',SUPABASE_SERVICE_ROLE_KEY:'ci-fake-service-key',ALIZEON_STRIPE_TEST_SECRET_KEY:'sk_test_ci_fixture'};
let handler,calls=[],journalStatus=201,rpcStatus=204,accountId='acct_1MbDnOAQIXYFYxdM',priceAmount=4990;
const cid='20000000-0000-4000-8000-000000000001',checkout='cs_test_ci_fixture',subId='sub_ci_fixture';
const meta={project:'alizeon',purpose:'company_test',company_id:cid,plan:'Pro'};
const fakeFetch=async(url,options={})=>{
 calls.push({url,method:options.method,body:options.body?JSON.parse(options.body):null});
 if(url.includes('alizeon_stripe_test_events?'))return new Response(null,{status:journalStatus});
 if(url.includes('stripe.com/v1/account'))return Response.json({id:accountId});
 if(url.includes('alizeon_stripe_test_company_billing?'))return Response.json([{checkout_id:checkout,plan:'Pro'}]);
 if(url.includes('checkout/sessions/'))return Response.json({id:checkout,livemode:false,metadata:meta,status:'complete',payment_status:'paid',subscription:{id:subId,livemode:false,metadata:meta,status:'active',items:{data:[{quantity:1,current_period_end:Math.floor(Date.now()/1000)+86400,price:{id:'price_1UhXmnAQIXYFYxdMVoBMP87R',unit_amount:priceAmount,currency:'eur',recurring:{interval:'month',interval_count:1}}}]}}});
 if(url.includes('/rpc/alizeon_sync_test_entitlement'))return new Response(null,{status:rpcStatus});
 throw Error('Unexpected mocked route '+url);
};
new Function('Deno','fetch','crypto',source)({env:{get:k=>env[k]},serve:fn=>handler=fn},fakeFetch,webcrypto);
const now=()=>Math.floor(Date.now()/1000);
const event=(overrides={})=>({id:'evt_ci_fixture',type:'checkout.session.completed',created:now(),livemode:false,data:{object:{id:checkout,metadata:meta}},...overrides});
function request(e,{stamp=now(),signature=null,raw=null,method='POST',missing=false}={}){
 const body=raw??JSON.stringify(e),sig=createHmac('sha256',env.ALIZEON_STRIPE_TEST_WEBHOOK_SECRET).update(stamp+'.'+body).digest('hex');
 return new Request('https://webhook.invalid',{method,headers:missing?{}:{'stripe-signature':signature??('t='+stamp+',v1='+sig)},...(method==='GET'?{}:{body})});
}
async function run(e,options){calls=[];return handler(request(e,options));}
const ok=(name)=>console.log('OK '+name);
(async()=>{
 assert.equal((await run(event(),{method:'GET'})).status,405);assert.equal(calls.length,0);ok('webhook: POST only');
 assert.equal((await run(event(),{missing:true})).status,400);assert.equal(calls.length,0);ok('webhook: missing signature');
 assert.equal((await run(event(),{signature:'t='+now()+',v1='+'0'.repeat(64)})).status,400);assert.equal(calls.length,0);ok('webhook: invalid signature');
 assert.equal((await run(event(),{stamp:now()-601})).status,400);assert.equal(calls.length,0);ok('webhook: expired signature');
 assert.equal((await run(event({livemode:true}))).status,400);assert.equal(calls.length,0);ok('webhook: live event rejected');
 assert.equal((await run(event({type:'unknown.event'}))).status,200);assert.equal(calls.length,0);ok('webhook: unsupported event ignored');
 assert.equal((await run(event({id:'invalid'}))).status,400);assert.equal(calls.length,0);ok('webhook: invalid ID');
 assert.equal((await run(event({created:now()+601}))).status,400);assert.equal(calls.length,0);ok('webhook: future event rejected');
 assert.equal((await run(event({data:{object:{id:checkout,metadata:{purpose:'unrelated'}}}}))).status,200);assert.equal(calls.length,1);ok('webhook: unrelated checkout journal only');
 journalStatus=503;assert.equal((await run(event())).status,503);assert.equal(calls.length,1);journalStatus=201;ok('webhook: journal error retryable');
 assert.equal((await run(event())).status,200);let rpc=calls.find(x=>x.url.includes('/rpc/'));assert.equal(rpc.body.p_paid,true);assert.equal(rpc.body.p_company,cid);assert.equal(rpc.body.p_plan,'Pro');ok('webhook: signed fixture reconciles exact price');
 priceAmount=1;assert.equal((await run(event())).status,200);rpc=calls.find(x=>x.url.includes('/rpc/'));assert.equal(rpc.body.p_paid,false);priceAmount=4990;ok('webhook: incorrect price never grants paid flag');
 accountId='acct_wrong';assert.equal((await run(event())).status,503);assert.ok(!calls.some(x=>x.url.includes('/rpc/')));accountId='acct_1MbDnOAQIXYFYxdM';ok('webhook: wrong Stripe account');
 rpcStatus=503;assert.equal((await run(event())).status,503);rpcStatus=204;assert.equal((await run(event())).status,200);ok('webhook: reconciliation failure and retry');
 assert.equal((await run(event(),{raw:'x'.repeat(1048577)})).status,503);assert.equal(calls.length,0);ok('webhook: oversized payload rejected');
 console.log('15 webhook scenario groups passed (mock transport)');
})().catch(e=>{console.error(e);process.exitCode=1;});
