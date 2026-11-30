'use strict';
(function(root){
const plans={Essentiel:{monthly:2990,setup:5000},Pro:{monthly:4990,setup:8000},Premium:{monthly:7990,setup:13000}};
const sectors=['Automobile','Beauté','Artisanat','Restauration','Location automobile','Sport & coaching','Autre'];
const demos={'Automobile':'demo-auto.html','Beauté':'demo-beaute.html','Artisanat':'demo-artisan.html','Restauration':'demo-restaurant.html','Location automobile':'demo-location.html','Sport & coaching':'demo-sport.html'};
const status={prospects:['À contacter','Contacté','Démo présentée','Proposition envoyée','Converti','Perdu'],clients:['Actif','En préparation','Archivé'],sites:['À créer','En création','À valider','En ligne','Suspendu'],subscriptions:['Actif','En attente','Suspendu','Résilié'],finance:['Recette','Dépense'],planning:['À faire','En cours','Terminé'],support:['Ouvert','En cours','Résolu'],documents:['Brouillon','Prêt','Archivé']};
const money=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(c/100);
function today(now=new Date()){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Reunion',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
function shift(d,n){const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);}
function nextMonth(d){const x=new Date(d+'T00:00:00Z'),day=x.getUTCDate();x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()+1);const last=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate();x.setUTCDate(Math.min(day,last));return x.toISOString().slice(0,10);}
function previousMonth(d){const x=new Date(d+'T00:00:00Z'),day=x.getUTCDate();x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()-1);const last=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate();x.setUTCDate(Math.min(day,last));return x.toISOString().slice(0,10);}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const clean=(v,n=120)=>String(v??'').trim().slice(0,n);
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const exists=(s,k,id)=>s[k].some(x=>x.id===id);
const get=(s,k,id)=>s[k].find(x=>x.id===id);
const activeSubs=s=>s.subscriptions.filter(x=>x.status==='Actif');
const uid=(s,k)=>k.slice(0,3)+'-'+(++s.seq);
function create(now=new Date(),examples=true){
const date=today(now),d=n=>shift(date,n);
const s={date,seq:0,settings:{name:'Alizéon Studio',owner:'Administrateur démo',goal:10,notes:'Objectif : développer les premiers clients à La Réunion.'},prospects:[],clients:[],sites:[],subscriptions:[],finance:[],planning:[],support:[],documents:[]};
if(!examples)return s;
const companies=[['Atelier Nova','Automobile','Essentiel'],['Maison Épure','Beauté','Pro'],['Atelier Horizon','Artisanat','Pro'],['Table Australe','Restauration','Premium'],['Horizon Mobilité','Location automobile','Premium'],['Altitude Coaching','Sport & coaching','Essentiel'],['Jardin Boréal','Artisanat','Essentiel'],['Éclat Austral','Beauté','Pro'],['Les Saveurs du Sud','Restauration','Pro'],['Auto Rivage','Automobile','Pro']];
companies.forEach(([name,sector,plan],i)=>{
 const client={id:uid(s,'clients'),name,sector,contact:'Contact démo '+String(i+1).padStart(2,'0'),email:'contact'+(i+1)+'@example.invalid',status:'Actif',notes:'Entreprise fictive — simulation.'};s.clients.push(client);
 s.sites.push({id:uid(s,'sites'),client:client.id,name:name+' — site',sector,status:i>=7?'En création':'En ligne',due:d(i>=7?i-5:-i),notes:i>=7?'Personnalisation en cours':'Site de démonstration'});
 const lastPeriod=i===0?previousMonth(date):i===1?previousMonth(d(-2)):d(-i-1);
 const sub={id:uid(s,'subscriptions'),client:client.id,plan,status:'Actif',next:i===0?date:i===1?d(-2):nextMonth(lastPeriod),notes:'Sans engagement — exemple'};s.subscriptions.push(sub);
 s.finance.push({id:uid(s,'finance'),date:lastPeriod,type:'Recette',label:'Abonnement '+plan,amount:plans[plan].monthly,client:client.id,source:'subscription',subscription:sub.id,period:lastPeriod});
 if(i<3)s.finance.push({id:uid(s,'finance'),date:d(-i-2),type:'Recette',label:'Création du site',amount:plans[plan].setup,client:client.id,source:'manual'});
});
[['Évasion Kréol','Restauration','À contacter'],['Garage des Hauts','Automobile','Contacté'],['Ongles & Océan','Beauté','Démo présentée'],['Bâti Lagon','Artisanat','Proposition envoyée'],['Run Mobilité','Location automobile','Contacté'],['Créa Rivage','Autre','Perdu']].forEach(([name,sector,st],i)=>s.prospects.push({id:uid(s,'prospects'),name,sector,contact:'Prospect démo '+(i+1),email:'prospect'+(i+1)+'@example.invalid',status:st,next:d(i+1),notes:'Exemple de démarchage fictif.',client:''}));
[['Outils de test',1800,-3],['Nom de domaine fictif',1500,-6],['Communication fictive',2200,-2]].forEach(([label,amount,offset])=>s.finance.push({id:uid(s,'finance'),date:d(offset),type:'Dépense',label,amount,client:'',source:'manual'}));
[['Présentation de la démo',1,'À faire',0],['Validation de maquette',2,'En cours',7],['Livraison du prototype',4,'À faire',8],['Point sur les modifications',5,'À faire',3],['Contrôle des liens',-1,'Terminé',1]].forEach(([label,offset,st,i],j)=>s.planning.push({id:uid(s,'planning'),label,date:d(offset),time:['09:00','10:30','14:00','15:30','11:00'][j],client:s.clients[i].id,status:st,notes:'Rendez-vous fictif'}));
[['Modifier le tarif affiché','Ouvert',1],['Vérifier le formulaire de réservation','En cours',4],['Mettre à jour la galerie','Résolu',0]].forEach(([label,st,i],j)=>s.support.push({id:uid(s,'support'),label,client:s.clients[i].id,status:st,priority:j===1?'Haute':'Normale',date:d(-j),notes:'Demande de support fictive.'}));
[['Devis','Création du site','Brouillon',7,8000],['Contrat','Abonnement Pro','Prêt',1,4990],['Facture','Abonnement Premium','Prêt',4,7990]].forEach(([type,label,st,i,amount],j)=>s.documents.push({id:uid(s,'documents'),type,label,client:s.clients[i].id,status:st,date:d(-j),amount,notes:'Exemple non contractuel, sans valeur comptable.'}));
return s;
}
function stats(s){
 const subs=activeSubs(s),mrr=subs.reduce((a,x)=>a+plans[x.plan].monthly,0),month=s.date.slice(0,7);
 const rows=s.finance.filter(x=>x.date.slice(0,7)===month);
 const income=rows.filter(x=>x.type==='Recette').reduce((a,x)=>a+x.amount,0),expense=rows.filter(x=>x.type==='Dépense').reduce((a,x)=>a+x.amount,0);
 return {clients:s.clients.filter(x=>x.status==='Actif').length,mrr,prospects:s.prospects.filter(x=>!['Converti','Perdu'].includes(x.status)).length,building:s.sites.filter(x=>['À créer','En création','À valider'].includes(x.status)).length,income,expense,balance:income-expense,support:s.support.filter(x=>x.status!=='Résolu').length,subscriptions:subs.length};
}
function save(s,k,id,raw){
 if(!Object.hasOwn(status,k))return {ok:false,error:'Rubrique inconnue.'};
 const old=id?get(s,k,id):null;if(id&&!old)return {ok:false,error:'Fiche introuvable.'};
 const v=(key,n)=>clean(raw[key],n),num=key=>Number(raw[key]),fail=error=>({ok:false,error});
 const st=v('status'),client=v('client'),date=v('date'),notes=v('notes',1000),name=v('name'),label=v('label');
 if(k!=='finance'&&!status[k].includes(st))return fail('Statut invalide.');
 if(['sites','subscriptions','support','documents'].includes(k)&&!exists(s,'clients',client))return fail('Sélectionnez un client.');
 if(['finance','planning'].includes(k)&&client&&!exists(s,'clients',client))return fail('Client introuvable.');
 if(['prospects','clients','sites'].includes(k)&&!name)return fail('Le nom est obligatoire.');
 if(['finance','planning','support','documents'].includes(k)&&!label)return fail('Le titre est obligatoire.');
 let obj={id:old?.id||'',notes};
 switch(k){
 case 'prospects':
 if(old?.status==='Converti'||st==='Converti')return fail('Utilisez la conversion automatique du prospect.');
 if(!sectors.includes(v('sector'))||!validDate(v('next')))return fail('Secteur ou relance invalide.');
 Object.assign(obj,{name,sector:v('sector'),contact:v('contact'),email:v('email'),status:st,next:v('next'),client:''});break;
 case 'clients':
 if(!sectors.includes(v('sector')))return fail('Secteur invalide.');
 if(st!=='Actif'&&s.subscriptions.some(x=>x.client===old?.id&&x.status==='Actif'))return fail('Suspendez les abonnements actifs avant de modifier ce statut.');
 Object.assign(obj,{name,sector:v('sector'),contact:v('contact'),email:v('email'),status:st});break;
 case 'sites':
 if(!sectors.includes(v('sector'))||!validDate(v('due')))return fail('Secteur ou échéance invalide.');
 Object.assign(obj,{client,name,sector:v('sector'),status:st,due:v('due')});break;
 case 'subscriptions':
 if(!Object.hasOwn(plans,v('plan'))||!validDate(v('next')))return fail('Formule ou échéance invalide.');
 if(st==='Actif'&&get(s,'clients',client).status!=='Actif')return fail('Le client doit être actif.');
 if(st!=='Résilié'&&s.subscriptions.some(x=>x.id!==id&&x.client===client&&x.status!=='Résilié'))return fail('Ce client possède déjà un abonnement non résilié.');
 if(old&&old.client!==client)return fail('Le client d’un abonnement existant ne peut pas être changé.');
 if(st==='Actif'&&s.finance.some(f=>f.subscription===old?.id&&f.period===v('next')))return fail('Cette échéance a déjà été encaissée. Choisissez la suivante.');
 Object.assign(obj,{client,plan:v('plan'),status:st,next:v('next')});break;
 case 'finance':
 if(old&&old.source==='subscription')return fail('Cette opération est liée à un abonnement et ne peut pas être modifiée ici.');
 if(!status.finance.includes(v('type'))||!validDate(date)||!integer(num('amount'),1,100000000))return fail('Montant ou date invalide.');
 Object.assign(obj,{client,label,date,type:v('type'),amount:num('amount'),source:'manual'});break;
 case 'planning':
 if(!validDate(date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v('time')))return fail('Date ou heure invalide.');
 Object.assign(obj,{client,label,date,time:v('time'),status:st});break;
 case 'support':
 if(!validDate(date)||!['Normale','Haute'].includes(v('priority')))return fail('Date ou priorité invalide.');
 Object.assign(obj,{client,label,date,status:st,priority:v('priority')});break;
 case 'documents':
 if(!validDate(date)||!['Devis','Contrat','Facture'].includes(v('type'))||!integer(num('amount'),0,100000000))return fail('Type, date ou montant invalide.');
 Object.assign(obj,{client,label,date,status:st,type:v('type'),amount:num('amount')});break;
 }
 if(obj.email&&!/^[^@\s]+@example\.invalid$/i.test(obj.email))return fail('Pour ce prototype, utilisez uniquement une adresse fictive @example.invalid.');
 if(old)Object.assign(old,obj);else{obj.id=uid(s,k);s[k].push(obj);}return {ok:true,id:obj.id};
}
function convert(s,id){
 const p=get(s,'prospects',id);if(!p||['Converti','Perdu'].includes(p.status))return {ok:false,error:'Prospect non convertible.'};
 const r=save(s,'clients','',{name:p.name,sector:p.sector,contact:p.contact,email:p.email,status:'En préparation',notes:p.notes});if(!r.ok)return r;
 p.status='Converti';p.client=r.id;return r;
}
function charge(s,id){
 const x=get(s,'subscriptions',id);if(!x||x.status!=='Actif'||get(s,'clients',x.client)?.status!=='Actif')return {ok:false,error:'Abonnement inactif.'};
 if(x.next>s.date)return {ok:false,error:'Échéance future : aucun encaissement anticipé dans cette simulation.'};
 if(s.finance.some(f=>f.subscription===id&&f.period===x.next))return {ok:false,error:'Échéance déjà enregistrée.'};
 s.finance.push({id:uid(s,'finance'),client:x.client,date:s.date,type:'Recette',label:'Abonnement '+x.plan,amount:plans[x.plan].monthly,source:'subscription',subscription:id,period:x.next,notes:'Encaissement fictif'});x.next=nextMonth(x.next);return {ok:true};
}
function settings(s,raw){const goal=Number(raw.goal),name=clean(raw.name,80),owner=clean(raw.owner,80);if(!name||!owner||!integer(goal,1,10000))return {ok:false,error:'Nom et objectif valides requis.'};Object.assign(s.settings,{name,owner,goal,notes:clean(raw.notes,1000)});return {ok:true};}
function documentText(s,id){const x=get(s,'documents',id);if(!x)return '';return ['ALIZÉON STUDIO — SIMULATION UNIQUEMENT','DOCUMENT FICTIF — SANS VALEUR JURIDIQUE NI COMPTABLE','',x.type.toUpperCase()+' · '+x.label,'Référence démo : '+x.id,'Client fictif : '+(get(s,'clients',x.client)?.name||'—'),'Date : '+x.date,'Montant simulé : '+money(x.amount),'Statut : '+x.status,'',x.notes].join('\n');}
root.AlizeonStudio={plans,sectors,demos,status,money,today,shift,nextMonth,validDate,create,stats,save,convert,charge,settings,documentText,get};
})(globalThis);