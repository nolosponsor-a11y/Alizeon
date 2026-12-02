'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root={};new Function('globalThis',fs.readFileSync(path.resolve(__dirname,'../business-common.js'),'utf8'))(root);
const update=root.AB.updateVersioned;
(async()=>{
 let calls=[];const q={eq(k,v){calls.push([k,v]);return this},select(k){calls.push(['select',k]);return this},maybeSingle:async()=>({data:{id:'fixture'},status:200})};
 assert.deepEqual(await update(q,{row_version:0}),{id:'fixture'});assert.deepEqual(calls,[['row_version',0],['select','id']]);console.log('OK revision filter');
 calls=[];await assert.rejects(update(q,{}),/Version de fiche indisponible/);assert.equal(calls.length,0);console.log('OK missing revision refused');
 q.maybeSingle=async()=>({data:null,status:200});await assert.rejects(update(q,{row_version:1}),/Fiche modifiée/);console.log('OK stale or inaccessible record refused');
 q.maybeSingle=async()=>({status:0,error:{message:'network'}});await assert.rejects(update(q,{row_version:1}),e=>e.uncertainWrite===true);console.log('OK uncertain transport preserved');
 console.log('4 row-version scenario groups passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
