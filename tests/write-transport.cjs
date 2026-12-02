'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root={};new Function('globalThis',fs.readFileSync(path.resolve(__dirname,'../business-common.js'),'utf8'))(root);
const write=root.AB.writeResult;
(async()=>{
 assert.deepEqual(await write(async()=>({status:201,data:{id:'fixture'}})),{id:'fixture'});console.log('OK confirmed write');
 const reject={code:'23514',message:'invalid'};
 await assert.rejects(write(async()=>({status:400,error:reject})),e=>e===reject&&!e.uncertainWrite);console.log('OK known validation error remains editable');
 for(const status of [0,500,502,504])await assert.rejects(write(async()=>({status,error:{message:'failure'}})),e=>e.uncertainWrite===true);console.log('OK uncertain response statuses');
 await assert.rejects(write(async()=>{throw new TypeError('network')}),e=>e.uncertainWrite===true);console.log('OK rejected transport');
 await assert.rejects(write(async()=>null),e=>e.uncertainWrite===true);console.log('OK missing response uncertain');
 console.log('5 write transport scenario groups passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
