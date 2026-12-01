'use strict';
const fs=require('node:fs');const path=require('node:path');
function runModels(sources){
 const checks=[];function check(name,condition){if(!condition)throw Error('ÉCHEC : '+name);checks.push(name)}
 function rejected(name,fn){let failed=false;try{fn()}catch{failed=true}check(name,failed)}
 function get(file,key){const root={};new Function('globalThis',sources[file])(root);return root[key]}
 const b=get('business-model.js','ABModel'),d=get('demo-model.js','AlizeonDemo'),s=get('studio-live-model.js','AlizeonLiveModel');
 const keys=Object.keys(b.labels);
 for(const [lo,hi] of [['Essentiel','Pro'],['Pro','Premium']])check('Droits cumulés '+lo+' → '+hi,keys.filter(k=>b.allowed(lo,k)).every(k=>b.allowed(hi,k)));
 check('Premium seul : ressources',!b.allowed('Pro','resources')&&b.allowed('Premium','resources'));
 check('Employé sans écriture',!b.canWrite('staff')&&b.canWrite('owner'));
 rejected('Date impossible',()=>b.date('2026-02-30'));
 rejected('Montant négatif',()=>b.cents('-1'));
 check('Centimes exacts',b.cents('79.90')===7990);
 check('Fuseau Réunion',b.time('2026-12-01T10:00')==='2026-12-01T06:00:00.000Z');
 for(const kind of ['booking','rental']){
 rejected('Confirmation sans dates : '+kind,()=>b.payload('requests',{label:'Test',kind,status:'confirmed'}));
 rejected('Dates inversées : '+kind,()=>b.payload('requests',{label:'Test',kind,status:'confirmed',starts_at:'2026-12-01T11:00',ends_at:'2026-12-01T10:00'}));
 check('Confirmation valide : '+kind,b.payload('requests',{label:'Test',kind,status:'confirmed',starts_at:'2026-12-01T10:00',ends_at:'2026-12-01T11:00'}).status==='confirmed');
 }
 rejected('Essentiel refuse une demande avancée',()=>b.payload('requests',{status:'completed'},{kind:'booking'},'Automobile','Essentiel'));
 check('Montants Studio',s.amount('29.90')===2990&&s.amount('79.90')===7990);
 for(const mode of ['auto','beauty','artisan','restaurant','rental','sport']){
 const x=d.create(mode,new Date('2026-12-01T10:00:00Z'),false);
 const p=mode==='artisan'?{work:x.catalog[0].id,area:25,town:'Saint-Paul',deadline:'Dans le mois'}:mode==='rental'?{vehicle:x.fleet.find(v=>v.status==='Disponible').id,start:x.min,end:d.shift(x.min,1)}:{date:x.min,start:d.slots(x,'lunch')[0],service:x.catalog[0].id,party:2,meal:'lunch'};
 const r=d.add(x,mode==='artisan'?'quote':mode==='rental'?'rental':'booking',p,'later');
 check('Demande fictive '+mode,r.ok&&d.stats(x).pending===1&&d.stats(x).paid===0);
 check('Données exemples '+mode,d.create(mode,new Date('2026-12-01T10:00:00Z'),true).requests.length===8);
 }
 const pages=['home','catalog','reserve'].map(name=>({dataset:{v8Page:name},hidden:false}));
 const nav=['home','catalog','reserve'].map(name=>({dataset:{v8Nav:name},attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}));
 let click;const main={querySelectorAll:s=>s.includes('page]')?pages:nav,addEventListener:(event,fn)=>{if(event==='click')click=fn},scrollIntoView:()=>{}};
 const doc={getElementById:id=>id==='main'?main:{addEventListener:()=>{}}};
 new Function('document',sources['demo-v8.js'])(doc);
 check('Démo : page initiale',!pages[0].hidden&&pages[1].hidden&&pages[2].hidden);
 click({target:{closest:()=>({dataset:{v8Nav:'catalog'},matches:()=>true})}});
 check('Démo : navigation catalogue',pages[0].hidden&&!pages[1].hidden&&pages[2].hidden);
 click({target:{closest:()=>({dataset:{},disabled:false,matches:()=>false})}});
 check('Démo : sélection → réservation',pages[0].hidden&&pages[1].hidden&&!pages[2].hidden);
 return checks;
}
const root=path.resolve(__dirname,'..');const sources=Object.fromEntries(["business-model.js","demo-model.js","studio-live-model.js","demo-v8.js"].map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')]));
const checks=runModels(sources);for(const line of checks)console.log('OK '+line);console.log(checks.length+' tests réussis');
