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
 const initial={details:{loyalty_stamps:9,private_note:'Conservée'}};const earned=b.loyalty(initial,'stamp');check('Fidélité : dixième tampon sans perte de données',earned.loyalty_stamps===10&&earned.private_note==='Conservée');const used=b.loyalty({details:earned},'reward');check('Fidélité : récompense et reste',used.loyalty_stamps===0&&used.loyalty_rewards===1);rejected('Fidélité : pas de récompense anticipée',()=>b.loyalty(initial,'reward'));rejected('Fidélité : solde invalide refusé',()=>b.loyalty({details:{loyalty_stamps:-1}},'stamp'));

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
function runNew(sources){
 const checks=[];function check(name,condition){if(!condition)throw Error('ÉCHEC : '+name);checks.push(name)}
 function rejected(name,fn){let failed=false;try{fn()}catch{failed=true}check(name,failed)}
 function get(file,key){const root={};new Function('globalThis',sources[file])(root);return root[key]}
 const T=get('workspace-tools.js','AlizeonTools'),B=get('business-model.js','ABModel');
 const day='2026-12-01',events=T.alerts({tasks:[{id:'a',label:'À faire',due:'2026-12-02',status:'todo'},{id:'b',label:'Terminé',due:'2026-12-01',status:'done'},{id:'c',label:'Plus tard',due:'2026-12-10',status:'todo'},{id:'d',label:'En retard',due:'2026-11-30',status:'doing'}],requests:[{id:'r',label:'Rendez-vous',status:'confirmed',starts_at:'2026-12-01T22:00:00Z'}]},'business','c1',day);
 check('Notifications : échéances et exclusions',events.length===3&&events.some(x=>x.key==='business:c1:task:a:2026-12-02')&&!events.some(x=>x.key.includes(':b:')||x.key.includes(':c:')));
 check('Notifications : priorité',events[0].urgent&&events[0].key.includes(':d:'));
 check('Notifications : heure Réunion',events.some(x=>x.key.includes('appointment:r')&&x.when==='2026-12-02'));
 check('Notifications : espace distinct',T.alerts({tasks:[{id:'a',due:day,status:'todo'}]},'business','c2',day)[0].key.startsWith('business:c2:'));
 const studio=T.alerts({prospects:[{id:'p',name:'Test',status:'À contacter',next_followup:day}],support:[{id:'s',status:'Ouvert',priority:'Haute'}]},'studio','',day);check('Notifications Studio',studio.length===3&&studio[0].urgent);
 for(const sector of ['Automobile','Beauté','Artisanat','Restauration','Location automobile','Sport & coaching']){const fields=B.sectorFields(sector,'requests'),x={label:'Test',kind:'booking',status:'pending'},old={details:{source:'public_site',message:'Conservé'}};for(const [k,l,t] of fields)x[k]=t==='number'?'2':t==='date'?day:'Exemple';const y=B.payload('requests',x,old,sector,'Premium');check('Champs métier '+sector,fields.length>0&&y.details.message==='Conservé'&&fields.every(([k,l,t])=>y.details[k]===(t==='number'?2:t==='date'?day:'Exemple')))}
 rejected('Couverts invalides',()=>B.payload('requests',{label:'Test',kind:'booking',status:'pending',party:'0'}, {},'Restauration','Premium'));
 check('Contact enrichi sans perte',B.payload('contacts',{name:'Test',vehicle_plate:'AB-123-CD'},{details:{prior:'ok'}},'Automobile').details.prior==='ok');
 const pdf=T.draftPDF({kind:'Devis',label:'Essai (é)',company:'Test',date:'01/12/2026',status:'Brouillon',amount:'29,90 €',notes:'Long '.repeat(400)});
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);check('PDF : structure et index',pdf.startsWith('%PDF-1.4')&&pdf.slice(xref,xref+4)==='xref'&&pdf.includes('/Count 2'));
 check('PDF : offsets cohérents',pdf.slice(xref).split('\n').slice(3).filter(l=>/^\d{10} 00000 n/.test(l)).every((l,i)=>pdf.slice(Number(l.slice(0,10))).startsWith((i+1)+' 0 obj')));
 check('Image JPEG bornée',T.validImage('data:image/jpeg;base64,/9j/2Q==',40000)&&!T.validImage('data:image/svg+xml;base64,AAAA',40000)&&!T.validImage('data:image/jpeg;base64,'+'A'.repeat(40001),40000));
 const tables=Object.fromEntries(['companies','company_members','studio_admins','studio_settings','studio_prospects','studio_clients','studio_sites','studio_subscriptions','studio_finance','studio_planning','studio_support','studio_documents','business_catalog','business_contacts','business_ledger','business_public_sites','business_requests','business_resources','business_site_change_requests','business_site_settings','business_site_revisions','business_tasks','alizeon_audit_log'].map(k=>[k,[]]));tables.companies=[{id:'c1'}];tables.studio_settings=[{id:1}];tables.business_contacts=[{id:'a',company_id:'c1'}];tables.business_requests=[{id:'r',company_id:'c1',contact_id:'a'}];const sample={format:'alizeon-data-export-v2',exported_at:'2026-12-01T10:00:00Z',tables};
 check('Sauvegarde : références valides',T.inspectSnapshot(sample).errors.length===0);
 tables.business_requests[0].contact_id='absent';check('Sauvegarde : référence orpheline détectée',T.inspectSnapshot(sample).errors.length>0);tables.business_requests[0].contact_id='a';
 rejected('Sauvegarde : format étranger refusé',()=>T.inspectSnapshot({...sample,format:'other'}));

 const cr={id:'a',created_at:day+'T08:00:00Z'};
 const fullStudio={prospects:[{...cr,name:'Prospect',status:'À contacter',next_followup:day,email:'fictif@example.invalid',notes:'Privé'}],sites:[{...cr,name:'Site',status:'En création',due:day,notes:'Privé'}],subscriptions:[{...cr,status:'Actif',plan:'Pro',next_due:day,notes:'Privé'}],planning:[{...cr,label:'Planning',status:'À faire',day,notes:'Privé'}],support:[{...cr,label:'Support',status:'Ouvert',priority:'Haute',notes:'Privé'}],changes:[{...cr,company_id:'c1',status:'pending',message:'Exemple',response:'Non nécessaire'}],companies:[{...cr,name:'Société',stripe_test_managed:true,stripe_test_status:'past_due',stripe_test_synced_at:day+'T08:00:00Z',stripe_test_paid:false}]};
 const fullBusiness={requests:[{...cr,label:'Demande',status:'pending',details:{message:'Privé'}},{...cr,id:'b',label:'Rendez-vous',status:'confirmed',starts_at:day+'T12:00:00Z'}],tasks:[{...cr,label:'Tâche',status:'todo',due:day,notes:'Privé'}],changes:[{...cr,status:'resolved',response:'Exemple',message:'Non nécessaire'}],resources:[{...cr,name:'Ressource',details:{maintenance:day,expiry:day,insurance:day}}]};
 for(const [mode,fixture] of [['studio',fullStudio],['business',fullBusiness]]){
  const projected={};
  for(const {key,columns} of T.alertSources(mode)){projected[key]=fixture[key].map(row=>Object.fromEntries(columns.split(',').filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));}
  const allAlerts=T.alerts(fixture,mode,'c1',day),limited=T.alerts(projected,mode,'c1',day);
  check('Notifications : projection identique '+mode,allAlerts.length>0&&JSON.stringify(allAlerts)===JSON.stringify(limited));
  check('Notifications : notes et e-mails non téléchargés '+mode,Object.values(projected).flat().every(x=>!Object.hasOwn(x,'email')&&!Object.hasOwn(x,'notes')));
 }
 const copy=()=>JSON.parse(JSON.stringify(sample));
 const v4=copy();v4.format='alizeon-data-export-v4';v4.tables.business_custom_records=[];v4.tables.business_loyalty_events=[{id:'e1',company_id:'c1',contact_id:'a',kind:'stamp',stamps_after:1,rewards_after:0}];
 check('Sauvegarde v4 : historique et client cohérents',T.inspectSnapshot(v4).errors.length===0);
 const absentHistory=structuredClone(v4);delete absentHistory.tables.business_loyalty_events;check('Sauvegarde v4 : historique manquant refusé',T.inspectSnapshot(absentHistory).errors.length>0);
 const foreignHistory=structuredClone(v4);foreignHistory.tables.business_loyalty_events[0].contact_id='introuvable';check('Sauvegarde v4 : événement orphelin refusé',T.inspectSnapshot(foreignHistory).errors.length>0);
 const missing=copy();delete missing.tables.business_requests[0].company_id;check('Sauvegarde : entreprise obligatoire absente refusée',T.inspectSnapshot(missing).errors.length>0);
 const nullCompany=copy();nullCompany.tables.business_contacts[0].company_id=null;check('Sauvegarde : entreprise obligatoire nulle refusée',T.inspectSnapshot(nullCompany).errors.length>0);
 const numeric=copy();numeric.tables.business_requests[0].id=123;check('Sauvegarde : identifiant numérique refusé',T.inspectSnapshot(numeric).errors.length>0);
 const empty=copy();empty.tables.companies[0].id=' ';check('Sauvegarde : identifiant vide refusé',T.inspectSnapshot(empty).errors.length>0);
 const member=copy();member.tables.company_members=[{company_id:'c1',user_id:123}];check('Sauvegarde : identifiant membre invalide refusé',T.inspectSnapshot(member).errors.length>0);
 const prospect=copy();prospect.tables.studio_prospects=[{id:'p1',company_id:null}];check('Sauvegarde : prospect sans entreprise accepté',T.inspectSnapshot(prospect).errors.length===0);
 const settings=copy();settings.tables.studio_settings=[{id:1}];check('Sauvegarde : identifiant numérique des paramètres accepté',T.inspectSnapshot(settings).errors.length===0);
 settings.tables.studio_settings[0].id=2;check('Sauvegarde : identifiant de paramètres hors schéma refusé',T.inspectSnapshot(settings).errors.length>0);
 settings.tables.studio_settings[0].id=1;settings.tables.studio_settings.push({id:1});check('Sauvegarde : doublon des paramètres refusé',T.inspectSnapshot(settings).errors.length>0);
 const noSettings=copy();noSettings.tables.studio_settings=[];check('Sauvegarde : paramètres Studio obligatoires',T.inspectSnapshot(noSettings).errors.length>0);
 rejected('Sauvegarde : export incomplet bloqué',()=>T.requireSnapshot(noSettings));
 check('Sauvegarde : export cohérent autorisé',T.requireSnapshot(sample).errors.length===0);
 const revision=copy();revision.tables.studio_settings[0].row_version=0;revision.tables.business_requests[0].row_version=7;check('Sauvegarde : révisions valides acceptées',T.inspectSnapshot(revision).errors.length===0);
 for(const value of [-1,1.5,null,'3',Number.MAX_SAFE_INTEGER+1]){revision.tables.studio_settings[0].row_version=value;check('Sauvegarde : révision invalide refusée '+String(value),T.inspectSnapshot(revision).errors.length>0);}
 delete revision.tables.studio_settings[0].row_version;delete revision.tables.business_requests[0].row_version;check('Sauvegarde : ancien export sans révision accepté',T.inspectSnapshot(revision).errors.length===0);
 return {checks,sample};
}
const root=path.resolve(__dirname,'..');const sources=Object.fromEntries(["business-model.js","demo-model.js","studio-live-model.js","demo-v8.js","workspace-tools.js"].map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')]));
const first=runModels(sources),next=runNew(sources);const checks=[...first,...next.checks];for(const line of checks)console.log('OK '+line);
(async()=>{const r={};new Function('globalThis','crypto',sources['workspace-tools.js'])(r,require('node:crypto').webcrypto);const T=r.AlizeonTools,password='Test-local-2026-Only';const bytes=await T.encryptSnapshot(next.sample,password);const restored=await T.decryptSnapshot(bytes,password);if(JSON.stringify(restored)!==JSON.stringify(next.sample))throw Error('ÉCHEC chiffrement');let refused=false;try{await T.decryptSnapshot(bytes,'Mot-de-passe-invalide')}catch{refused=true}if(!refused)throw Error('ÉCHEC mot de passe');bytes[bytes.length-1]^=1;refused=false;try{await T.decryptSnapshot(bytes,password)}catch{refused=true}if(!refused)throw Error('ÉCHEC intégrité');console.log('OK sauvegarde chiffrée, mot de passe erroné et altération refusés');console.log((checks.length+3)+' tests réussis');})().catch(e=>{console.error(e);process.exitCode=1});
