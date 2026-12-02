'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.resolve(__dirname,'../business-common.js'),'utf8');
function fixture({activation=false}={}){
 const elements=new Map(),events={},A={id:'a',email:'a@example.invalid',email_confirmed_at:'2026-01-01'},B={...A,id:'b',email:'b@example.invalid'};let current=A,failAuth=false,failLoad=false,rendered=0,cleared=0,updated=0,loads=0,loadHook=null;
 function el(id){if(!elements.has(id)){const e={hidden:id==='work-view'||id==='activation-form',value:'',textContent:'',open:false,classList:{toggle(){}},addEventListener(k,f){events[id+':'+k]=f},querySelector(){return {disabled:false}},querySelectorAll(){return []},replaceChildren(){this.textContent=''},close(){this.open=false}};elements.set(id,e)}return elements.get(id);}
 const sb={auth:{getUser:async()=>failAuth?{error:Error('offline')}:{data:{user:current}},getSession:async()=>({data:{session:{user:current}}}),onAuthStateChange(fn){events.auth=fn},signOut:async()=>({error:null}),updateUser:async()=>{updated++;return {data:{user:current}}}}};
 const root={};new Function('globalThis','document','location',source)(root,{getElementById:el},{search:'',replace(){}});
 const shell=root.AB.createShell(sb,async(u,valid)=>{loads++;if(loadHook)await loadHook();if(failLoad)throw Error('load failed');if(valid())el('work-content').textContent=u.id},()=>rendered++,()=>cleared++,activation);
 return {el,events,shell,A,B,setUser:u=>current=u,failAuth:()=>failAuth=true,failLoad:()=>failLoad=true,onLoad:f=>loadHook=f,stats:()=>({rendered,cleared,updated,loads})};
}
(async()=>{
 let f=fixture();await f.shell.init();assert.equal(f.shell.active(),true);assert.equal(f.el('work-content').textContent,'a');console.log('OK session initial load');
 f.setUser(f.B);let writes=0;await f.shell.run(async()=>writes++);assert.equal(writes,0);assert.equal(f.shell.active(),false);assert.equal(f.el('work-content').textContent,'');console.log('OK account changed before mutation');
 f=fixture();await f.shell.init();f.events.auth('SIGNED_IN',{user:f.B});assert.equal(f.shell.active(),false);assert.equal(f.el('work-view').hidden,true);console.log('OK auth event clears previous workspace');
 f=fixture();f.onLoad(async()=>f.events.auth('SIGNED_IN',{user:f.B}));await f.shell.init();assert.equal(f.shell.active(),false);assert.equal(f.stats().rendered,0);console.log('OK account changed during initial load');
 f=fixture();await f.shell.init();f.failAuth();await f.shell.run(async()=>{throw Error('must not run')});assert.equal(f.shell.active(),false);console.log('OK failed identity verification locks workspace');
 f=fixture();await f.shell.init();f.failLoad();await f.events['work-refresh:click']();assert.match(f.el('auth-status').textContent,/^Actualisation impossible/);console.log('OK refresh failure not reported as save');
 f=fixture();await f.shell.init();f.failLoad();await f.shell.run(async()=>{});assert.match(f.el('auth-status').textContent,/Enregistrement effectué/);console.log('OK committed mutation reload failure warns against duplicate');
 f=fixture();await f.shell.init();await f.shell.run(async()=>f.events.auth('SIGNED_OUT',null));assert.equal(f.shell.active(),false);assert.equal(f.stats().loads,1);console.log('OK sign-out during mutation prevents reload');
 f=fixture({activation:true});await f.shell.init();assert.equal(f.el('activation-form').hidden,false);f.setUser(f.B);f.el('activation-password').value=f.el('activation-confirm').value='fixture-password-only';await f.events['activation-form:submit']({preventDefault(){}});assert.equal(f.stats().updated,0);assert.equal(f.el('activation-form').hidden,true);console.log('OK activation cannot update a replacement account');
 f=fixture();await f.shell.init();await f.shell.run(async()=>{const e=Error('uncertain');e.uncertainWrite=true;throw e;});assert.equal(f.shell.active(),false);assert.match(f.el('auth-status').textContent,/Résultat de l’écriture non confirmé/);console.log('OK uncertain write requires verification before retry');
 f=fixture();await f.shell.init();await f.shell.run(async(u,valid)=>{assert.equal(valid(),true);f.events.auth('SIGNED_OUT',null);assert.equal(valid(),false);});assert.equal(f.shell.active(),false);console.log('OK mutation validity guard after sign-out');
 console.log('11 workspace session scenario groups passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
