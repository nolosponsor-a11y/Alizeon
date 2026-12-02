'use strict';
// Exact versioned company billing handler, fictional transport only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync(path.resolve(__dirname,'../supabase/functions/stripe-test-company/index.ts'),'utf8').replace(/^import[^\n]*\n/m,''));
const origin='https://alizeon.pages.dev',cid='20000000-0000-4000-8000-000000000001',uid='10000000-0000-4000-8000-000000000001',request_id='30000000-0000-4000-8000-000000000001',checkout='cs_test_fixture',subscription='sub_fixture',customer='cus_fixture',config='bpc_1UhtgsAQIXYFYxdM9lY8yZVo';
const prices={Essentiel:['price_1UhXmdAQIXYFYxdMJ7yO8z48','price_1UhXmlAQIXYFYxdM0aqMD7Yj',2990],Pro:['price_1UhXmnAQIXYFYxdMVoBMP87R','price_1UhXmpAQIXYFYxdMmP6R5CHZ',4990],Premium:['price_1UhXmsAQIXYFYxdM71UQxPQR','price_1UhXmuAQIXYFYxdMPJQSVfOH',7990]};
function fixture(opts={}){
 const x={admin:true,role:'owner',plan:'Pro',companyStatus:'active',key:'sk_test_fixture',account:'acct_1MbDnOAQIXYFYxdM',linked:false,sessionStatus:'open',paid:false,subStatus:null,period:Math.floor(Date.now()/1000)+86400,wrongPrice:false,wrongAssociation:false,liveSession:false,writeFail:false,portalBad:false,extraSub:false,...opts};
 const meta={company_id:cid,purpose:'company_test',project:'alizeon',plan:x.plan};
 const calls=[],writes=[],syncs=[];
 let handler;
 const sub=()=>x.subStatus?{id:subscription,status:x.subStatus,livemode:false,customer,metadata:meta,cancel_at_period_end:false,items:{data:[{quantity:1,current_period_end:x.period,price:{id:prices[x.plan][0],unit_amount:x.wrongPrice?1:prices[x.plan][2],currency:'eur',recurring:{interval:'month',interval_count:1}}}]}}:null;
 const session=()=>({id:checkout,status:x.sessionStatus,livemode:x.liveSession,payment_status:x.paid?'paid':'unpaid',customer,url:'https://checkout.stripe.com/c/pay/'+checkout,metadata:x.wrongAssociation?{...meta,company_id:'wrong'}:meta,subscription:sub(),amount_total:12990});
 const client=(url,key)=>({auth:{getUser:async()=>({data:{user:{id:uid,email_confirmed_at:'2026-01-01'}},error:null})},from(table){
  let operation='read',payload;
  const q={select(){return q},eq(){return q},order(){return q},limit(){return q},insert(v){operation='insert';payload=v;return q},update(v){operation='update';payload=v;return q},maybeSingle(){return Promise.resolve(result())},then(resolve,reject){return Promise.resolve(result()).then(resolve,reject)}};
  function result(){
   if(operation!=='read'){writes.push({table,operation,payload});return x.writeFail?{error:{message:'conflict'}}:{data:{checkout_id:checkout},error:null};}
   const data={studio_admins:x.admin?{user_id:uid}:null,companies:{id:cid,status:x.companyStatus,business_plan:x.plan,stripe_test_managed:true},company_members:{role:x.role},alizeon_stripe_test_company_billing:x.linked?{checkout_id:checkout,plan:x.plan}:null,alizeon_stripe_test_billing_history:[]};
   if(!Object.hasOwn(data,table))throw Error('Unknown fixture table '+table);
   return {data:data[table],error:null};
  }
  return q;
 },rpc:async(name,args)=>{syncs.push({name,args});return {error:null}}});
 const fetch=async(url,o={})=>{
  const u=new URL(url),p=u.pathname.replace('/v1/',''),body=o.body?Object.fromEntries(o.body):null;
  assert.equal(u.origin,'https://api.stripe.com');calls.push({p,body,key:o.headers?.['Idempotency-Key']});
  if(p==='account')return Response.json({id:x.account});
  if(p==='checkout/sessions/'+checkout)return Response.json(session());
  if(p==='checkout/sessions'&&body)return Response.json({...session(),status:'open',subscription:null});
  if(p==='invoices')return Response.json({data:[],has_more:false});
  if(p==='subscriptions/'+subscription&&body)return Response.json({...sub(),cancel_at_period_end:body.cancel_at_period_end==='true'});
  if(p==='billing_portal/configurations/'+config)return Response.json({id:config,livemode:false,active:true,metadata:{project:'alizeon',purpose:'company_test'},login_page:{enabled:false},features:{payment_method_update:{enabled:true},invoice_history:{enabled:true},customer_update:{enabled:false},subscription_cancel:{enabled:x.portalBad},subscription_update:{enabled:false}}});
  if(p==='subscriptions')return Response.json({data:x.extraSub?[sub(),{id:'sub_other',livemode:false}]:[sub()],has_more:false});
  if(p==='billing_portal/sessions')return Response.json({livemode:false,configuration:config,customer,url:'https://billing.stripe.com/p/session/fixture'});
  throw Error('Unknown mock route '+p);
 };
 const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'anon-fixture',SUPABASE_SERVICE_ROLE_KEY:'service-fixture',ALIZEON_STRIPE_TEST_SECRET_KEY:x.key};
 new Function('Deno','createClient','fetch',source)({env:{get:k=>env[k]},serve:fn=>handler=fn},client,fetch);
 return {calls,writes,syncs,run:async(action,options={})=>{
  const res=await handler(new Request('https://fixture.invalid',{method:'POST',headers:{origin,authorization:options.auth===false?'':'Bearer fixture'},body:JSON.stringify({company_id:cid,action,request_id,...options.body})}));
  return {status:res.status,data:await res.json()};
 }};
}
(async()=>{
 let f=fixture();assert.equal((await f.run('checkout',{auth:false})).status,401);assert.equal(f.calls.length,0);console.log('OK checkout rejects missing identity');
 f=fixture({admin:false});assert.equal((await f.run('checkout')).status,403);assert.equal(f.calls.length,0);console.log('OK checkout creation reserved for admin');
 f=fixture({admin:false,role:'manager'});assert.equal((await f.run('overview')).status,403);console.log('OK owner-only billing access');
 f=fixture({key:'sk_live_fixture'});assert.equal((await f.run('checkout')).status,503);assert.equal(f.calls.length,0);console.log('OK live key rejected before transport');
 f=fixture({account:'acct_wrong'});assert.equal((await f.run('checkout')).status,403);assert.equal(f.writes.length,0);console.log('OK incorrect account rejected');
 for(const plan of Object.keys(prices)){
  f=fixture({plan});const r=await f.run('checkout');assert.equal(r.status,200);assert.equal(r.data.mode,'test');const c=f.calls.find(x=>x.p==='checkout/sessions');assert.equal(c.body['line_items[0][price]'],prices[plan][0]);assert.equal(c.body['line_items[1][price]'],prices[plan][1]);assert.equal(c.body['metadata[company_id]'],cid);assert.equal(c.body['automatic_tax[enabled]'],'false');assert.equal(c.key,'alizeon-company-'+cid+'-first-'+plan);assert.equal(f.writes.length,1);assert.equal(f.syncs[0].args.p_paid,false);
 }
 console.log('OK all three checkout price pairs, stable idempotency key and pending access');
 f=fixture({linked:true});assert.equal((await f.run('checkout')).status,200);assert.ok(!f.calls.some(x=>x.p==='checkout/sessions'));assert.equal(f.writes.length,0);console.log('OK existing open checkout reused');
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active'});assert.equal((await f.run('checkout')).status,409);assert.ok(!f.calls.some(x=>x.p==='checkout/sessions'));console.log('OK active subscription prevents duplicate checkout');
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'canceled'});assert.equal((await f.run('checkout')).status,200);assert.ok(!('line_items[1][price]' in f.calls.find(x=>x.p==='checkout/sessions').body));console.log('OK returning paid company not charged setup again');
 f=fixture({writeFail:true});assert.equal((await f.run('checkout')).status,409);assert.equal(f.syncs.length,0);console.log('OK failed checkout link does not grant entitlement');
 for(const opts of [{wrongAssociation:true},{liveSession:true}]){f=fixture({linked:true,...opts});assert.equal((await f.run('overview')).status,502);assert.equal(f.syncs.length,0);}
 console.log('OK wrong association and live session rejected');
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active'});assert.equal((await f.run('overview')).data.test_access,true);
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active',wrongPrice:true});assert.equal((await f.run('overview')).data.test_access,false);assert.equal(f.syncs[0].args.p_paid,false);
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'past_due'});assert.equal((await f.run('overview')).data.test_access,false);
 console.log('OK entitlement exact price, active period and unpaid state');
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active'});assert.equal((await f.run('cancel')).data.subscription.cancel_at_period_end,true);assert.equal((await f.run('resume')).data.subscription.cancel_at_period_end,false);assert.ok(f.calls.some(x=>x.key==='alizeon-company-'+cid+'-cancel-'+request_id));console.log('OK cancel/resume test and stable request key');
 f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active'});assert.equal((await f.run('portal')).data.portal_url,'https://billing.stripe.com/p/session/fixture');
 for(const opts of [{portalBad:true},{extraSub:true}]){f=fixture({linked:true,sessionStatus:'complete',paid:true,subStatus:'active',...opts});assert.equal((await f.run('portal')).status,409);assert.ok(!f.calls.some(x=>x.p==='billing_portal/sessions'));}
 console.log('OK portal configuration and single-subscription isolation');
 console.log('14 company billing scenario groups passed (mock transport)');
})().catch(e=>{console.error(e);process.exitCode=1;});
