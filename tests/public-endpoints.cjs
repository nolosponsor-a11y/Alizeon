'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const origin='https://alizeon.pages.dev';
function fixture(slug){
 const source=fs.readFileSync(path.resolve(__dirname,'../supabase/functions',slug,'index.ts'),'utf8').replace(/^import[^\n]*\n/m,'');
 let handler,calls=[],response={data:'fixture-reference',error:null};
 const client=()=>({rpc:async(name,args)=>{calls.push({name,args});return response;}});
 new Function('Deno','createClient',stripTypeScriptTypes(source))({env:{get:()=> 'fixture'},serve:fn=>handler=fn},client);
 return {calls,fail:error=>response={data:null,error},run:(body,{method='POST',site=origin,raw}={})=>handler(new Request('https://fixture.invalid',{method,headers:{origin:site},...(method==='POST'?{body:raw??JSON.stringify(body)}:{})}))};
}
(async()=>{
 const b=fixture('business-inquiry'),l=fixture('alizeon-test-lead');
 const inquiry={slug:'fixture-a',name:'Fictional visitor',email:'visitor@example.invalid',kind:'other',message:'Fictional request',consent:true};
 const lead={request_id:'20000000-0000-4000-8000-000000000001',name:'Fictional company',sector:'Automobile',email:'lead@example.com',plan:'Pro',project:'Fictional project',consent:true};
 for(const [f,x] of [[b,inquiry],[l,lead]]){
  assert.equal((await f.run(x,{method:'OPTIONS'})).status,204);
  assert.equal((await f.run(x,{site:'https://elsewhere.invalid'})).status,403);
  assert.equal((await f.run(x,{method:'GET'})).status,403);
  assert.equal((await f.run({...x,website:'trap'})).status,400);
  assert.equal((await f.run({...x,consent:false})).status,400);
  assert.equal((await f.run(x,{raw:'x'.repeat(9000)})).status,400);
  assert.equal(f.calls.length,0);
 }
 assert.equal((await b.run({...inquiry,kind:'invalid'})).status,400);
 assert.equal((await b.run({...inquiry,slug:'bad/slug'})).status,400);
 assert.equal((await l.run({...lead,request_id:'invalid'})).status,400);
 assert.equal((await l.run({...lead,name:123})).status,400);
 assert.equal((await b.run(inquiry)).status,200);assert.equal(b.calls[0].name,'business_receive_inquiry');
 assert.equal((await l.run(lead)).status,200);assert.equal(l.calls[0].name,'alizeon_receive_test_lead');
 b.fail({message:'limit'});assert.equal((await b.run(inquiry)).status,400);
 l.fail({message:'test_rate_limit'});assert.equal((await l.run(lead)).status,429);
 l.fail({message:'invalid_test_lead'});assert.equal((await l.run(lead)).status,400);
 console.log('OK public endpoint method, origin, consent, honeypot, length, schema, RPC and limit handling (mock transport)');
})().catch(e=>{console.error(e);process.exitCode=1;});
