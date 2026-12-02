'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.resolve(__dirname,'../business-admin.js'),'utf8');
const {overviewRows,companyDetails,overviewList}=new Function(source.slice(source.indexOf('async function overviewRows'),source.indexOf('async function load(u,valid)'))+'\nreturn {overviewRows,companyDetails,overviewList};')();
(async()=>{
 const calls=[],A={all:async(sb,table,col,cid,columns)=>{calls.push({table,col,cid,columns});return []},result:r=>r.data};
 const sb={from(table){let columns,cid;return {select(v){columns=v;return this},eq(k,v){cid=v;return this},order(){return this},limit(){return this},then(fn){calls.push({table,cid,columns});return Promise.resolve(fn({data:[]}))}}}};
 await overviewRows(A,sb);assert.equal(calls.length,5);const summary=calls.find(x=>x.table==='business_site_change_requests');assert.equal(summary.columns,'id,company_id,status');assert.ok(!calls.some(x=>x.table==='business_site_settings'));console.log('OK admin overview excludes draft and private request content');
 calls.length=0;assert.deepEqual(await companyDetails(A,sb,null),[[],[],[],[],[]]);assert.equal(calls.length,0);console.log('OK no details loaded without selected company');
 await companyDetails(A,sb,'c2');assert.equal(calls.length,5);assert.ok(calls.every(x=>x.cid==='c2'));assert.match(calls.find(x=>x.table==='business_site_change_requests').columns,/message,response/);console.log('OK company details scoped to selection');
 const companies=Array.from({length:101},(_,i)=>({id:'c'+i,name:'Entreprise '+i,sector:'Beauté',business_plan:i===100?'Premium':'Pro',status:'active'}));
 const members=[{company_id:'c100'},{company_id:'c100'},{company_id:'c0'}],changes=[{company_id:'c100',status:'pending'},{company_id:'c100',status:'resolved'}];
 let result=overviewList(companies,members,changes,'',40);assert.equal(result.rows.length,40);assert.equal(result.total,101);result=overviewList(companies,members,changes,'',120);assert.equal(result.rows.length,101);console.log('OK admin display incremental rows');
 result=overviewList(companies,members,changes,'PREMIUM',40);assert.equal(result.total,1);assert.equal(result.rows[0].company.id,'c100');assert.equal(result.rows[0].members,2);assert.equal(result.rows[0].pending,1);console.log('OK admin full-list search and counts beyond first page');
 assert.equal(overviewList(companies,members,changes,'inconnu',40).total,0);console.log('OK admin empty search');
 console.log('6 admin overview scenario groups passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
