'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.resolve(__dirname,'../business-common.js'),'utf8');
let calls=[],timers=new Map(),seq=0,mode='ok';
const mockFetch=async(url,options)=>{
 calls.push({url,options});
 if(mode==='ok')return {ok:true,json:async()=>({mode:'test',fixture:true})};
 if(mode==='live')return {ok:true,json:async()=>({mode:'live'})};
 if(mode==='error')return {ok:false,json:async()=>({error:'Erreur fictive'})};
 if(mode==='json')return {ok:true,json:async()=>{throw Error('not JSON')}};
 if(mode==='timeout')return new Promise((resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});});
 throw Error('network offline');
};
const root={};new Function('globalThis','fetch','AbortController','setTimeout','clearTimeout',source)(root,mockFetch,AbortController,(fn,ms)=>{const n=++seq;timers.set(n,{fn,ms});return n},id=>timers.delete(id));
const post=root.AB.postTestBilling,body={action:'overview'};
(async()=>{
 assert.deepEqual(await post('stripe-test-company','fake-token',body),{mode:'test',fixture:true});assert.equal(calls[0].options.method,'POST');assert.equal(calls[0].options.headers.authorization,'Bearer fake-token');assert.equal(timers.size,0);console.log('OK billing test response');
 mode='live';await assert.rejects(post('stripe-test-studio','fake-token',body),/Facturation test indisponible/);console.log('OK billing live response rejected');
 mode='error';await assert.rejects(post('stripe-test-company','fake-token',body),/Erreur fictive/);console.log('OK billing server error');
 mode='json';await assert.rejects(post('stripe-test-company','fake-token',body),/illisible/);console.log('OK billing invalid JSON');
 mode='network';await assert.rejects(post('stripe-test-company','fake-token',body),/network offline/);console.log('OK billing network failure');
 mode='timeout';const pending=post('stripe-test-studio','fake-token',body);assert.equal(timers.size,1);const t=[...timers.values()][0];assert.equal(t.ms,90000);t.fn();await assert.rejects(pending,/Délai/);assert.equal(timers.size,0);assert.ok(calls.at(-1).options.signal.aborted);console.log('OK billing timeout abort and cleanup');
 const n=calls.length;await assert.rejects(post('stripe-live','fake-token',body),/invalide/);await assert.rejects(post('stripe-test-company','',body),/invalide/);assert.equal(calls.length,n);console.log('OK billing invalid endpoint and missing token rejected');
 console.log('7 billing transport scenario groups passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
