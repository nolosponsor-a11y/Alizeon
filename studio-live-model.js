'use strict';
(function(root){
const plans={Essentiel:2990,Pro:4990,Premium:7990};
const sectors=['Automobile','Beauté','Artisanat','Restauration','Location automobile','Sport & coaching','Autre'];
const status={prospects:['À contacter','Contacté','Démo présentée','Proposition envoyée','Perdu'],clients:['En préparation','Actif','Archivé'],sites:['À créer','En création','À valider','En ligne','Suspendu'],subscriptions:['En attente','Actif','Suspendu','Résilié'],finance:['Recette','Dépense'],planning:['À faire','En cours','Terminé'],support:['Ouvert','En cours','Résolu'],documents:['Brouillon','Prêt','Archivé']};
const money=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(c/100);
function today(now=new Date()){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Reunion',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
const day=d=>d?d.split('-').reverse().join('/'):'—';
const clean=x=>String(x??'').trim();
function amount(v,zero=false){const s=clean(v);if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Montant invalide.');const n=Math.round(Number(s)*100);if(!Number.isSafeInteger(n)||n<(zero?0:1)||n>100000000)throw Error('Montant hors limites.');return n;}
const table={prospects:'studio_prospects',clients:'studio_clients',sites:'studio_sites',subscriptions:'studio_subscriptions',finance:'studio_finance',planning:'studio_planning',support:'studio_support',documents:'studio_documents',settings:'studio_settings',companies:'companies'};
const primary=k=>k==='clients'?'company_id':'id';
function stats(data,date=today()){
 const active=data.subscriptions.filter(x=>x.status==='Actif'),month=date.slice(0,7),rows=data.finance.filter(x=>x.entry_date.slice(0,7)===month);
 const income=rows.filter(x=>x.kind==='Recette').reduce((n,x)=>n+x.amount_cents,0),expense=rows.filter(x=>x.kind==='Dépense').reduce((n,x)=>n+x.amount_cents,0);
 return {clients:data.clients.filter(x=>x.status==='Actif').length,mrr:active.reduce((n,x)=>n+(plans[x.plan]||0),0),prospects:data.prospects.filter(x=>!['Converti','Perdu'].includes(x.status)).length,building:data.sites.filter(x=>['À créer','En création','À valider'].includes(x.status)).length,income,expense,balance:income-expense,due:active.filter(x=>x.next_due<=date).length};
}
function payload(k,raw){
 const out={};const val=n=>clean(raw[n]);const required=n=>{const x=val(n);if(!x)throw Error('Champ obligatoire : '+n);return x;};
 const pick=(n,values)=>{const x=required(n);if(!values.includes(x))throw Error('Valeur invalide : '+n);return x;};
 const date=(n,optional=false)=>{const x=val(n);if(!x&&optional)return null;if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x+'T00:00:00Z').toISOString().slice(0,10)!==x)throw Error('Date invalide.');return x;};
 const company=(optional=false)=>{const x=val('company_id');if(!x&&optional)return null;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x))throw Error('Sélectionnez un client.');return x;};
 if(k==='settings'){const n=Number(raw.client_goal);if(!Number.isInteger(n)||n<1||n>10000)throw Error('Objectif invalide.');return {name:required('name'),client_goal:n,notes:val('notes')};}
 out.notes=val('notes');
 if(k!=='finance')out.status=pick('status',status[k]);
 if(k==='prospects'||k==='clients'){out.name=required('name');out.sector=pick('sector',sectors);out.contact=val('contact')||null;out.email=val('email')||null;if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Error('E-mail invalide.');if(k==='prospects')out.next_followup=date('next_followup',true);}
 if(k==='sites'){out.company_id=company();out.name=required('name');out.due=date('due',true);out.url=val('url')||null;if(out.url){const u=new URL(out.url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Adresse HTTPS uniquement.');}}
 if(k==='subscriptions'){out.company_id=company();out.plan=pick('plan',Object.keys(plans));out.next_due=date('next_due');}
 if(k==='finance'){out.company_id=company(true);out.label=required('label');out.kind=pick('kind',status.finance);out.entry_date=date('entry_date');out.amount_cents=amount(raw.amount);}
 if(k==='planning'){out.company_id=company(true);out.label=required('label');out.day=date('day');out.time_of_day=val('time_of_day')||null;if(out.time_of_day&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(out.time_of_day))throw Error('Heure invalide.');}
 if(k==='support'){out.company_id=company();out.label=required('label');out.priority=pick('priority',['Normale','Haute']);}
 if(k==='documents'){out.company_id=company();out.label=required('label');out.kind=pick('kind',['Devis','Contrat','Facture']);out.document_date=date('document_date');out.amount_cents=amount(raw.amount,true);}
 return out;
}
function loadPlan(tab){
 const fields=new Map([['settings','*']]);
 const add=(k,columns='*')=>fields.set(k,columns);
 const sub='id,company_id,status,plan,next_due',fin='id,kind,amount_cents,entry_date,subscription_id,period';
 if(tab==='home'){
  add('companies','id,name');add('clients','company_id,status');add('prospects','id,status');add('sites','id,status');add('subscriptions',sub);add('finance',fin);add('planning','id,company_id,label,status,day,time_of_day');add('support','id,company_id,label,status');
 }else if(tab!=='settings'&&Object.hasOwn(status,tab)){
  add('companies',tab==='clients'?'id,name,sector,row_version':'id,name,sector');add('clients','company_id,status');add(tab);
  if(tab==='clients')add('sites','id,company_id');
  if(tab==='finance')add('subscriptions',sub);
  if(tab==='subscriptions')add('finance',fin);
 }
 return Array.from(fields,([key,columns])=>({key,table:table[key],primary:primary(key),columns}));
}
root.AlizeonLiveModel={loadPlan,plans,sectors,status,money,today,day,amount,table,primary,stats,payload};
})(globalThis);