'use strict';
// Browser-only fixture. All reads, writes and identities are fictitious and in memory.
(function(){
 const c1='20000000-0000-4000-8000-000000000001',c2='20000000-0000-4000-8000-000000000002',uid='10000000-0000-4000-8000-000000000001';
 const site=location.pathname.startsWith('/sites/')||location.pathname.endsWith('entreprise.html'),params=new URLSearchParams(location.search),admin=location.pathname.endsWith('business-admin.html')||location.pathname.endsWith('studio-prive.html')||location.pathname.endsWith('studio-stripe.html')||location.pathname.endsWith('backup.html')||site&&params.has('preview'),user={id:uid,email:'fixture@example.invalid',email_confirmed_at:'2026-01-01'};
 const row=(id,company_id,x)=>({id,company_id,row_version:0,created_at:'2026-12-01T10:00:00Z',...x});
 const rows={
 business_loyalty_events:[],
 companies:[{id:c1,row_version:0,name:'Entreprise fictive Alpha',slug:'fixture-alpha',status:'active',sector:'Automobile',business_plan:'Premium',loyalty_reward_label:'',stripe_test_managed:false},{id:c2,row_version:0,name:'Entreprise fictive Beta',slug:'fixture-beta',status:'active',sector:'Beauté',business_plan:'Essentiel',loyalty_reward_label:'',stripe_test_managed:false}],
 company_members:[{company_id:c1,user_id:uid,row_version:0,role:'owner'},{company_id:c2,user_id:uid,row_version:0,role:'owner'}],
 studio_admins:admin?[{user_id:uid}]:[],
 studio_clients:[{company_id:c1,row_version:0,status:'Actif',contact:'Contact Alpha'},{company_id:c2,row_version:0,status:'Actif'}],
 studio_settings:[{id:1,row_version:0,name:'Studio fictif',client_goal:10,notes:'Note des paramètres'}],
 studio_prospects:[{id:'sp1',row_version:0,name:'Prospect fictif',status:'Contacté',sector:'Automobile',created_at:'2026-12-01',notes:'Note prospect privée'}],
 studio_sites:[row('ss1',c1,{name:'Site Alpha',status:'En création',due:'2026-12-05'})],
 studio_subscriptions:[row('sub1',c1,{status:'Actif',plan:'Premium',next_due:'2026-12-15'})],
 studio_finance:[row('sf1',c1,{kind:'Recette',label:'Paiement fictif',amount_cents:7990,entry_date:'2026-12-01',subscription_id:'sub1',period:'2026-11-15'})],
 studio_planning:[row('pl1',c1,{label:'Suivi fictif',status:'À faire',day:'2026-12-04'})],
 studio_support:[row('su1',c1,{label:'Assistance fictive',status:'Ouvert',priority:'Normale'})],
 studio_documents:[row('doc1',c1,{kind:'Devis',label:'Brouillon fictif',status:'Brouillon',document_date:'2026-12-01',amount_cents:13000,notes:'Note document privée'})],
 business_catalog:[row('a1',c1,{name:'Prestation Alpha',active:true,price_cents:2000}),row('a2',c2,{name:'Prestation Beta',active:true,price_cents:1000})],
 business_contacts:[row('ct1',c1,{name:'Contact Alpha',email:'contact@example.invalid',details:{}})],
 business_resources:[row('r1',c1,{name:'Ressource Alpha',kind:'equipment',status:'available',quantity:1,details:{}})],
 business_requests:[row('q1',c1,{label:'Demande Alpha',kind:'booking',status:'pending',contact_id:'ct1',catalog_id:'a1',resource_id:'r1',amount_cents:2000,starts_at:'2026-12-03T08:00:00Z',ends_at:'2026-12-03T09:00:00Z',details:{notes:'Note privée Alpha'}}),row('q2',c2,{label:'Message Beta',kind:'other',status:'pending',details:{source:'public_site',message:'Message fictif'}})],
 business_tasks:[row('t1',c1,{label:'Tâche Alpha',status:'todo',due:'2026-12-05'})],
 business_ledger:[row('l1',c1,{kind:'receipt',amount_cents:2000,entry_date:'2026-12-01',request_id:'q1'})],
 business_public_sites:[{company_id:c1,row_version:0,published:false},{company_id:c2,row_version:0,published:false}],
 business_site_change_requests:[row('ch1',c1,{message:'Modification Alpha',response:'Réponse fictive',status:'resolved'}),row('ch2',c2,{message:'Modification Beta',status:'pending'})],
 business_site_revisions:[],alizeon_audit_log:[],business_site_settings:[],alizeon_notification_reads:[],business_custom_records:[]
 };
 if(params.has('custom')){rows.companies[0].business_config={title:'Salon sur mesure',intro:'Bienvenue au salon',theme:'beauty',labels:{requests:'Mes rendez-vous'},hidden:['resources'],order:['requests','home'],modules:[{key:'colorations',title:'Historique des colorations',description:'Fiches sur mesure',fields:[{key:'client',label:'Client',type:'text',required:true},{key:'teinte',label:'Teinte',type:'text'},{key:'date',label:'Date',type:'date'}]}]};rows.companies[1].business_config={title:'Atelier indépendant',labels:{ledger:'Comptabilité'},order:['ledger','home'],modules:[{key:'private',title:'Extension interdite',fields:[{key:'note',label:'Note',type:'text'}]}]};}
 if(site){const layout=params.get('layout')||'classic',cfg={layout,theme:'forest',eyebrow:'SITE FICTIF',cta_label:'Contact',about_text:'Présentation fictive',hours_text:'Du lundi au vendredi',practical_text:'Coordonnées fictives'};rows.business_public_sites=[{company_id:c1,slug:'fixture-alpha',title:'Entreprise fictive Alpha',description:'Site de démonstration',published:true,inquiries_enabled:!params.has('basic'),services:[{name:'Prestation fictive',price_cents:2000,duration_minutes:30}],...cfg}];rows.business_site_settings=[{company_id:c1,headline:'Brouillon fictif',description:'Aperçu de test',configuration:cfg}];if(params.has('custom')){rows.business_public_sites.push({company_id:c2,slug:'fixture-beta',title:'Atelier indépendant',published:true,inquiries_enabled:false,services:[],custom_site:{title:'Atelier indépendant',html:'<article class="atelier"><h1>Atelier fictif</h1><p>Une autre identité</p></article>',css:'.atelier{background:#15232d;color:#fff;padding:3rem}',height:{desktop:700,mobile:850}}});rows.business_public_sites[0].custom_site={title:'Salon sur mesure',html:'<main class="salon"><h1>Salon fictif</h1><p>Une création unique</p></main>',css:'.salon{background:#f9eee5;color:#33251f;padding:2rem}'};rows.business_site_settings[0].custom_site={title:'Brouillon personnalisé',html:'<section><h1>Brouillon fictif</h1></section>',css:'section{background:#dbe5dc;color:#213c31}'};}}
 const calls=[];
 globalThis.__fixtureCalls=calls;globalThis.__fixtureRows=rows;globalThis.__fixtureWriteFailure=null;globalThis.__fixtureUser=params.has('audit-locked')?null:user;sessionStorage.clear();
 function query(table){
  if(!Object.hasOwn(rows,table))throw Error('Unknown fixture table '+table);
  let columns='*',filters=[],order=[],bounds=null,single=false,operation='read',payload=null;
  const q={select(c){columns=c;return q},eq(k,v){filters.push([k,'eq',v]);return q},in(k,v){filters.push([k,'in',v]);return q},gt(k,v){filters.push([k,'gt',v]);return q},order(k,o={}){order.push([k,o.ascending!==false]);return q},range(a,b){bounds=[a,b];return q},limit(n){bounds=[0,n-1];return q},maybeSingle(){single=true;return q},single(){single=true;return q},insert(v){operation='insert';payload=v;return q},update(v){operation='update';payload=v;return q},upsert(v){operation='upsert';payload=v;return q},then(resolve,reject){
   try{
    calls.push({table,columns,filters:structuredClone(filters),operation});
    let result=rows[table].filter(r=>filters.every(([k,op,v])=>op==='eq'?r[k]===v:op==='in'?v.includes(r[k]):r[k]>v)).slice();
    if(operation!=='read'){
     if(!['business_tasks','business_catalog','business_contacts','business_resources','business_requests','business_ledger','studio_prospects','studio_sites','studio_subscriptions','studio_finance','studio_planning','studio_support','studio_documents','business_site_change_requests','studio_settings','alizeon_notification_reads','companies','business_site_settings','business_custom_records'].includes(table))throw Error('Unsupported fictional write '+table);
     if(operation==='upsert'){for(const item of payload)if(!rows[table].some(r=>r.user_id===item.user_id&&r.event_key===item.event_key))rows[table].push({...item});result=[];}
     else if(operation==='insert'){const item=row(crypto.randomUUID(),payload.company_id||null,payload);rows[table].push(item);result=[item];}
     else{for(const r of result){Object.assign(r,payload);if(Number.isInteger(r.row_version))r.row_version++;}}
     if(globalThis.__fixtureWriteFailure==='after-commit'){globalThis.__fixtureWriteFailure=null;return Promise.resolve({status:0,error:{message:'fictional network loss'},data:null}).then(resolve,reject);}
    }
    result.sort((a,b)=>{for(const [k,asc] of order){const c=String(a[k]).localeCompare(String(b[k]));if(c)return asc?c:-c}return 0});
    if(bounds)result=result.slice(bounds[0],bounds[1]+1);
    result=result.map(r=>columns==='*'?{...r}:Object.fromEntries(columns.split(',').map(k=>[k,r[k]??null])));
    return Promise.resolve({data:single?result[0]||null:result,error:null,status:operation==='insert'?201:200}).then(resolve,reject);
   }catch(e){return Promise.reject(e).then(resolve,reject)}
  }};return q;
 }
 const auth={getUser:async()=>({data:{user:globalThis.__fixtureUser}}),getSession:async()=>{if(globalThis.__fixturePauseSession){globalThis.__fixturePauseSession=false;await new Promise(r=>globalThis.__fixtureResumeSession=r);}return {data:{session:{user:globalThis.__fixtureUser,access_token:'fictional-token'}}};},onAuthStateChange(fn){globalThis.__fixtureAuth=fn;return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({error:null})};
 async function rpc(name,args){
  if(name==='business_loyalty_card_link')return {data:args.p_revoke?null:'a'.repeat(64),error:null};
  if(name==='business_loyalty_card_read')return {data:args.p_token==='a'.repeat(64)?{company:'Entreprise fictive Alpha',slug:'fixture-alpha',stamps:7,rewards:1,reward:'Lavage offert'}:null,error:null};
  if(name==='business_loyalty_correct'){
   const event=rows.business_loyalty_events.find(x=>x.id===args.p_event);const contact=rows.business_contacts.find(x=>x.id===args.p_contact);if(!event||!contact)return {error:{message:'Opération inconnue'}};
   contact.details.loyalty_stamps+=event.kind==='stamp'?-1:10;contact.details.loyalty_rewards+=event.kind==='reward'?-1:0;
   rows.business_loyalty_events.push({id:crypto.randomUUID(),company_id:args.p_company,contact_id:contact.id,kind:'correction',stamps_after:contact.details.loyalty_stamps,rewards_after:contact.details.loyalty_rewards,correction_reason:args.p_reason,reverses_event_id:event.id,created_at:new Date().toISOString()});return {data:null,error:null};
  }

  if(name==='business_loyalty_set_reward'){
   const company=rows.companies.find(c=>c.id===args.p_company&&c.status==='active'&&['Pro','Premium'].includes(c.business_plan));
   const label=String(args.p_label||'').trim();if(!company||!label||label.length>160)return {data:null,error:{message:'Récompense invalide'}};
   company.loyalty_reward_label=label;company.row_version++;calls.push({operation:'rpc',name,args:structuredClone(args)});return {data:label,error:null};
  }
  if(name==='business_loyalty_apply'){
   const company=rows.companies.find(c=>c.id===args.p_company&&c.status==='active'&&['Pro','Premium'].includes(c.business_plan));
   const contact=rows.business_contacts.find(c=>c.id===args.p_contact&&c.company_id===company?.id);
   if(!company||!contact||!['stamp','reward'].includes(args.p_kind))return {data:null,error:{message:'Fidélité non autorisée'}};
   const before=contact.details||{},stamps=before.loyalty_stamps||0,rewards=before.loyalty_rewards||0;
   if(args.p_kind==='reward'&&(stamps<10||!company.loyalty_reward_label))return {data:null,error:{message:'Récompense indisponible'}};
   contact.details={...before,loyalty_stamps:args.p_kind==='stamp'?stamps+1:stamps-10,loyalty_rewards:args.p_kind==='reward'?rewards+1:rewards};contact.row_version++;
   calls.push({operation:'rpc',name,args:structuredClone(args)});
   const event={id:crypto.randomUUID(),company_id:company.id,contact_id:contact.id,kind:args.p_kind,stamps_after:contact.details.loyalty_stamps,rewards_after:contact.details.loyalty_rewards,reward_label:args.p_kind==='reward'?company.loyalty_reward_label:null,created_at:new Date().toISOString()};rows.business_loyalty_events.push(event);return {data:[{stamps:event.stamps_after,rewards:event.rewards_after,event_id:event.id}],error:null};
  }
 if(name==='studio_save_client'||name==='studio_save_client_checked'){
  if(!admin)throw Error('Fixture admin required');
  let cid=args.p_id;
  if(cid){
   const c=rows.companies.find(x=>x.id===cid),s=rows.studio_clients.find(x=>x.company_id===cid);
   if(!c||!s||name!=='studio_save_client_checked'||c.row_version!==args.p_company_version||s.row_version!==args.p_client_version)return {data:null,error:{message:'Fiche modifiée. Actualisez.'},status:400};
   Object.assign(c,{name:args.p_name,sector:args.p_sector,row_version:c.row_version+1});
   Object.assign(s,{contact:args.p_contact,email:args.p_email,status:args.p_status,notes:args.p_notes,row_version:s.row_version+1});
  }else{
   cid=crypto.randomUUID();rows.companies.push({id:cid,row_version:0,name:args.p_name,slug:'fixture-new-'+cid,status:'active',sector:args.p_sector,business_plan:'Essentiel',stripe_test_managed:false});
   rows.studio_clients.push({company_id:cid,row_version:0,status:args.p_status,contact:args.p_contact,email:args.p_email,notes:args.p_notes});
  }
  calls.push({operation:'rpc',name,args:structuredClone(args)});return {data:cid,error:null,status:200};
 }
 if(name==='business_module_search_page'){
  const c=rows.companies.find(c=>c.id===args.p_company&&c.status==='active'&&c.business_plan==='Premium');
  const mod=c?.business_config?.modules?.find(m=>m.key===args.p_module);
  const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
  const matches=rows.business_custom_records.filter(r=>r.company_id===c?.id&&r.module_key===mod?.key&&mod.fields.some(f=>fold(r.data[f.key]).includes(fold(args.p_search))));
  matches.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
  calls.push({operation:'rpc',name,args:structuredClone(args)});
  return {data:structuredClone(matches.slice(args.p_offset,args.p_offset+41)),error:null};
 }
 if(name!=='business_requests_page')throw Error('Unknown fixture RPC '+name);
 calls.push({table:'business_requests',operation:'page',args:structuredClone(args)});
 const plan=rows.companies.find(c=>c.id===args.p_company)?.business_plan;
 const result=rows.business_requests.filter(x=>x.company_id===args.p_company&&(plan!=='Essentiel'||x.kind==='other'&&x.details?.source==='public_site'&&!x.starts_at&&!x.ends_at&&x.amount_cents==null&&!x.contact_id&&!x.catalog_id&&!x.resource_id)&&JSON.stringify(x).toLowerCase().includes(String(args.p_search||'').toLowerCase())).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))||String(b.id).localeCompare(String(a.id)));
 return {data:{total:result.length,rows:result.slice(args.p_offset,args.p_offset+40).map(x=>structuredClone(x))},error:null};
 }
 const originalFetch=globalThis.fetch;globalThis.fetch=async (url,options)=>{if(String(url).includes('/functions/v1/stripe-test-')){calls.push({operation:'billing',body:JSON.parse(options.body)});const studio=String(url).endsWith('stripe-test-studio');return Response.json(studio?{mode:'test',subscriptions:[],invoices:[],events:[]}:{mode:'test',plan:'Premium',business_plan:'Premium',invoices:[],linked:false,access_managed:false});}return originalFetch(url,options);};
 globalThis.supabase={createClient:()=>({auth,from:query,rpc,functions:{invoke:async(name,options)=>{calls.push({operation:'invoke',name,body:structuredClone(options.body)});return {data:{ok:true},error:null};}}})};
})();
