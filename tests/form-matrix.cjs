'use strict';
const assert=require('node:assert/strict');
require('../business-model.js');require('../studio-live-model.js');
const B=globalThis.ABModel,S=globalThis.AlizeonLiveModel;
const company_id='20000000-0000-4000-8000-000000000001',date='2026-12-02';
let count=0;
const studio=[
 ['prospects',{name:'Prospect fictif',sector:'Automobile',status:'À contacter',email:'test@example.com',next_followup:date},{email:'invalid'}],
 ['clients',{name:'Client fictif',sector:'Beauté',status:'Actif'},{name:''}],
 ['sites',{company_id,name:'Site fictif',status:'À valider',due:date,url:'https://example.com'},{url:'http://example.com'}],
 ['subscriptions',{company_id,plan:'Pro',status:'Actif',next_due:date},{plan:'Inconnu'}],
 ['finance',{company_id,label:'Écriture fictive',kind:'Recette',entry_date:date,amount:'29.90'},{amount:'-1'}],
 ['planning',{company_id,label:'Rendez-vous',status:'À faire',day:date,time_of_day:'14:30'},{time_of_day:'25:00'}],
 ['support',{company_id,label:'Assistance',status:'Ouvert',priority:'Normale'},{priority:'Inconnue'}],
 ['documents',{company_id,label:'Devis fictif',kind:'Devis',status:'Brouillon',document_date:date,amount:'0'},{document_date:'2026-02-30'}],
 ['settings',{name:'Studio fictif',client_goal:10,notes:'Test'},{client_goal:0}]
];
for(const [key,valid,invalid] of studio){assert.ok(Object.keys(S.payload(key,valid)).length);assert.throws(()=>S.payload(key,{...valid,...invalid}));count+=2;}
const business=[
 ['catalog',{name:'Prestation',price:'12.50',duration:'60',active:'yes'},{price:'-2'}],
 ['contacts',{name:'Contact',email:'test@example.com'},{email:'invalid'}],
 ['tasks',{label:'Tâche',due:date,status:'todo'},{due:'2026-02-30'}],
 ['resources',{name:'Matériel',kind:'Matériel',quantity:'2',status:'available'},{quantity:'-1'}],
 ['requests',{label:'Réservation',kind:'booking',status:'confirmed',starts_at:date+'T09:00',ends_at:date+'T10:00',amount:'25'},{ends_at:date+'T08:00'}],
 ['ledger',{kind:'receipt',entry_date:date,amount:'15'},{amount:'0'}],
 ['site',{headline:'Entreprise',description:'Fictif',theme:'forest',contact_email:'test@example.com'},{theme:'invalid'}]
];
for(const [key,valid,invalid] of business){assert.ok(Object.keys(B.payload(key,valid)).length);assert.throws(()=>B.payload(key,{...valid,...invalid}));count+=2;}
for(const sector of S.sectors){for(const key of ['contacts','requests','resources']){
 const base=key==='contacts'?{name:'Contact'}:key==='requests'?{label:'Demande',kind:'other',status:'pending'}:B.vehicle(sector)?{name:'Véhicule',km:'100',status:'available'}:{name:'Ressource',kind:'Matériel',quantity:'1',status:'available'};
 const fields=key==='resources'?B.resourceFields(sector):B.sectorFields(sector,key);
 for(const [field,,type] of fields)base[field]=type==='date'?date:type==='number'?'2':'Test';
 const p=B.payload(key,base,{details:{legacy:'keep'}},sector,'Premium');
 assert.equal(p.details.legacy,'keep');for(const [field,,type] of fields)assert.equal(p.details[field],type==='number'?2:base[field]);count++;
}}
for(const plan of ['Essentiel','Pro','Premium'])for(const role of ['owner','manager','staff'])for(const tab of Object.keys(B.labels)){
 const entries=B.loadPlan(plan,role,tab);
 for(const entry of entries){if(['publicSite','changes'].includes(entry.key))continue;assert.ok(B.allowed(plan,entry.key));if(role==='staff')assert.notEqual(entry.key,'ledger');}
 assert.equal(B.canWrite(role),role!=='staff');assert.deepEqual(B.loadPlan(plan,role,tab,true),[]);count++;
}
assert.throws(()=>B.payload('requests',{status:'confirmed'},{kind:'other',details:{source:'public_site'}},'Autre','Essentiel'));
assert.throws(()=>B.payload('requests',{status:'review'},{kind:'booking',details:{}},'Autre','Essentiel'));
assert.equal(B.payload('requests',{status:'review'},{kind:'other',details:{source:'public_site',message:'Test'}},'Autre','Essentiel').details.message,'Test');
console.log('OK '+(count+3)+' groupes de validations de formulaires, secteurs et matrice des droits frontend');
