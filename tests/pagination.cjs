'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');

async function runPagination(source,A,log){
 const root={};new Function('globalThis',source)(root);
 const all=root.AB.all;
 const make=(rows,errorAt=-1,invalidAt=-1)=>{
  const calls=[];
  const sb={from(table){
   const filters=[],orders=[],greater=[];let columns='*';
   return {select(c){columns=c;return this},eq(k,v){filters.push([k,v]);return this},gt(k,v){greater.push([k,v]);return this},order(k){orders.push(k);return this},async range(start,end){
    const page=calls.length*300;calls.push({table,start,end,columns,filters:[...filters],orders:[...orders],greater:[...greater]});
    if(page===errorAt)return {error:new Error('Réseau indisponible')};
    if(page===invalidAt)return {data:null};
    const sorted=rows.filter(row=>filters.every(([k,v])=>row[k]===v)&&greater.every(([k,v])=>row[k]>v)).slice().sort((a,b)=>{
     for(const k of orders){const c=String(a[k]).localeCompare(String(b[k]));if(c)return c}
     return 0
    });
    return {data:sorted.slice(start,end+1)};
   }};
  }};
  return {sb,calls};
 };
 let n=0;const ok=s=>{n++;log('OK '+s)};
 const list=Array.from({length:601},(_,i)=>({id:String(i).padStart(4,'0'),company_id:i%2?'a':'b'})).reverse();
 let mock=make(list);let out=await all(mock.sb,'business_contacts');
 A.equal(out.length,601);A.equal(out[0].id,'0000');A.equal(out[600].id,'0600');A.deepEqual(mock.calls.map(x=>x.start),[0,0,0]);A.deepEqual(mock.calls.map(x=>x.greater),[[],[['id','0299']],[['id','0599']]]);ok('Pagination : 601 lignes sans omission');
 mock=make(list);out=await all(mock.sb,'business_contacts','id','a');A.equal(out.length,300);A.ok(out.every(x=>x.company_id==='a'));A.deepEqual(mock.calls.map(x=>x.start),[0,0]);ok('Pagination : filtre entreprise et multiple exact');
 mock=make([]);A.equal((await all(mock.sb,'business_contacts')).length,0);A.equal(mock.calls.length,1);ok('Pagination : liste vide');
 const members=Array.from({length:601},(_,i)=>({user_id:'u1',company_id:String(i).padStart(4,'0')})).reverse();
 mock=make(members);out=await all(mock.sb,'company_members','user_id');A.deepEqual(mock.calls[0].orders,['user_id','company_id']);A.equal(out[300].company_id,'0300');A.equal(out.length,601);A.deepEqual(mock.calls.map(x=>x.start),[0,300,600]);ok('Pagination : ordre composite des collaborateurs');
 mock=make(list,300);await A.rejects(all(mock.sb,'business_contacts'),/Réseau indisponible/);ok('Pagination : échec réseau non masqué');
 mock=make(list,-1,300);await A.rejects(all(mock.sb,'business_contacts'),/Réponse de la base invalide/);ok('Pagination : réponse invalide non masquée');
 mock=make(list);await all(mock.sb,'business_contacts','id','a','id,company_id');A.ok(mock.calls.every(x=>x.columns==='id,company_id'));ok('Pagination : projection des colonnes conservée');
 mock=make(list);await all(mock.sb,'business_contacts','id',null,'company_id');A.deepEqual(mock.calls.map(x=>x.start),[0,300,600]);ok('Pagination : repli offset si clé non projetée');
 mock=make(members);out=await all(mock.sb,'studio_clients','company_id');A.equal(out.length,601);A.deepEqual(mock.calls.map(x=>x.start),[0,0,0]);ok('Pagination : clé primaire company_id');
 const duplicate={from(){return {select(){return this},order(){return this},range:async()=>({data:[{id:'a'},{id:'a'}]})}}};await A.rejects(all(duplicate,'business_contacts'),/Pagination incohérente/);ok('Pagination : doublon dans une page refusé');
 const backwards={from(){return {select(){return this},order(){return this},range:async()=>({data:[{id:'b'},{id:'a'}]})}}};await A.rejects(all(backwards,'business_contacts'),/Pagination incohérente/);ok('Pagination : ordre incohérent refusé');
 mock=make([{id:1}]);out=await all(mock.sb,'studio_settings');A.deepEqual(out,[{id:1}]);ok('Pagination : paramètres Studio numériques');
 return n;
}
if(require.main===module)runPagination(fs.readFileSync(path.resolve(__dirname,'..','business-common.js'),'utf8'),assert,console.log).then(n=>console.log(n+' tests pagination réussis')).catch(e=>{console.error(e);process.exitCode=1});
module.exports={runPagination};
