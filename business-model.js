'use strict';
(function(root){
const labels={home:'Vue générale',requests:'Demandes clients',planning:'Planning',catalog:'Prestations & tarifs',contacts:'Clients',resources:'Ressources métier',tasks:'Tâches & suivi',ledger:'Encaissements',site:'Mon site'};
const tables={requests:'business_requests',catalog:'business_catalog',contacts:'business_contacts',resources:'business_resources',tasks:'business_tasks',ledger:'business_ledger',site:'business_site_settings',publicSite:'business_public_sites'};
const statuses={pending:'À traiter',review:'En étude',offered:'Proposition envoyée',confirmed:'Confirmée',completed:'Terminée',rejected:'Refusée',cancelled:'Annulée',available:'Disponible',maintenance:'Entretien',unavailable:'Indisponible',todo:'À faire',doing:'En cours',done:'Terminée',receipt:'Recette',refund:'Remboursement',expense:'Dépense',booking:'Rendez-vous',rental:'Location',quote:'Devis',other:'Information'};
const rank={Essentiel:1,Pro:2,Premium:3};
const min={home:1,site:1,catalog:1,requests:1,planning:2,contacts:2,tasks:2,resources:3,ledger:3};
const allowed=(plan,k)=>!!min[k]&&rank[plan]>=min[k];
const canWrite=r=>['owner','manager','admin'].includes(r);
const loyalty=(contact,kind)=>{const d=contact?.details??{},stamps=d.loyalty_stamps??0,rewards=d.loyalty_rewards??0;if(!Number.isSafeInteger(stamps)||stamps<0||stamps>1000||!Number.isSafeInteger(rewards)||rewards<0||rewards>1000)throw Error('Fidélité invalide.');if(kind==='stamp'){if(stamps===1000)throw Error('Limite de tampons atteinte.');return {...d,loyalty_stamps:stamps+1};}if(kind==='reward'){if(stamps<10)throw Error('Dix tampons sont nécessaires.');if(rewards===1000)throw Error('Limite de récompenses atteinte.');return {...d,loyalty_stamps:stamps-10,loyalty_rewards:rewards+1};}throw Error('Action de fidélité invalide.');};

const vehicle=sector=>sector==='Location automobile';
const resourceLabel=sector=>({'Location automobile':'Parc automobile',Automobile:'Matériel & stocks',Beauté:'Équipements & stocks',Artisanat:'Matériel & chantiers',Restauration:'Salle & stocks','Sport & coaching':'Équipements sportifs'}[sector]||'Ressources métier');
const sectorTheme=s=>({'Automobile':'auto','Location automobile':'rental','Beauté':'beauty','Artisanat':'artisan','Restauration':'food','Sport & coaching':'sport'}[s]||'default');
const sectorLabels={'Automobile':{requests:'Demandes & rendez-vous',catalog:'Prestations & tarifs'},'Location automobile':{requests:'Demandes de location',catalog:'Locations & tarifs',planning:'Calendrier des locations'},'Beauté':{requests:'Rendez-vous & demandes',catalog:'Soins & tarifs'},'Artisanat':{requests:'Devis & demandes',catalog:'Services & tarifs',planning:'Planning des chantiers'},'Restauration':{requests:'Réservations & demandes',catalog:'Carte & tarifs',contacts:'Clients & groupes'},'Sport & coaching':{requests:'Séances & demandes',catalog:'Coaching & tarifs',contacts:'Adhérents',planning:'Planning des séances'}};
const label=(s,k)=>k==='resources'?resourceLabel(s):sectorLabels[s]?.[k]||labels[k];
const resourceFields=s=>({
'Automobile':[['location','Emplacement','text'],['maintenance','Prochain entretien','date'],['supplier','Fournisseur','text']],
'Beauté':[['brand','Marque','text'],['expiry','Date de péremption','date'],['location','Emplacement','text']],
'Artisanat':[['job_site','Chantier / affectation','text'],['maintenance','Prochain entretien','date'],['supplier','Fournisseur','text']],
'Restauration':[['capacity','Capacité / couverts','number'],['expiry','Date limite','date'],['supplier','Fournisseur','text']],
'Sport & coaching':[['location','Salle / emplacement','text'],['maintenance','Prochain entretien','date'],['capacity','Capacité','number']]
}[s]||[]);
const sectorFields=(sector,k)=>({Automobile:{contacts:[['vehicle_model','Véhicule','text'],['vehicle_plate','Immatriculation','text']],requests:[['vehicle_model','Véhicule','text'],['vehicle_plate','Immatriculation','text'],['mileage','Kilométrage','number']]},Beauté:{contacts:[['preferred_service','Soin préféré','text']],requests:[['professional','Professionnel souhaité','text']]},Artisanat:{contacts:[['commune','Commune','text']],requests:[['job_site','Adresse / chantier','text'],['area','Surface m²','number'],['deadline','Échéance souhaitée','date']]},Restauration:{requests:[['party','Nombre de couverts','number'],['table','Table souhaitée','text']]},'Location automobile':{contacts:[['company_ref','Référence client','text']],requests:[['pickup','Lieu de départ','text'],['dropoff','Lieu de retour','text'],['deposit','Caution indicative (€)','number']]},'Sport & coaching':{contacts:[['member_ref','Référence adhérent','text']],requests:[['group','Groupe / cours','text'],['participants','Participants','number']]}}[sector]?.[k]||[]);
const clean=x=>String(x??'').trim();
const required=(x,label,max=150)=>{const s=clean(x);if(!s||s.length>max)throw Error(label+' : valeur invalide.');return s;};
const opt=(x,max=3000)=>{const s=clean(x);if(s.length>max)throw Error('Texte trop long.');return s;};
const choice=(x,values)=>{if(!values.includes(x))throw Error('Sélection invalide.');return x;};
const id=x=>{const s=clean(x);if(!s)return null;if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s))throw Error('Identifiant invalide.');return s;};
const email=x=>{const s=opt(x,254);if(s&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))throw Error('E-mail invalide.');return s;};
function number(x,min,max,integer=false){const s=clean(x);const n=Number(s);if(!s||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error('Nombre invalide.');return n;}
function cents(x,optional=false,zero=true){const s=clean(x);if(!s&&optional)return null;if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Montant invalide.');return number(Math.round(Number(s)*100),zero?0:1,100000000,true);}
function date(x,optional=true){const s=clean(x);if(!s&&optional)return null;if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Date invalide.');return s;}
function time(x){const s=clean(x);if(!s)return null;if(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Date/heure invalide.');date(s.slice(0,10),false);return new Date(s+':00+04:00').toISOString();}
function payload(k,x,old={},sector='Autre',plan='Premium'){
 const n=key=>clean(x[key]),note=opt(x.notes);const sectorDetails=()=>{const d={...old.details};for(const [key,,type] of sectorFields(sector,k)){if(!(key in x))continue;d[key]=type==='date'?date(x[key]):type==='number'?(n(key)?number(x[key],key==='party'||key==='participants'?1:0,key==='party'||key==='participants'?1000:2000000,key!=='deposit'&&key!=='area'):null):opt(x[key],150);}return d;};
 if(k==='catalog')return {name:required(x.name,'Nom'),price_cents:cents(x.price),duration_minutes:n('duration')?number(x.duration,1,10080,true):null,active:choice(x.active,['yes','no'])==='yes',details:{...old.details,notes:note}};
 if(k==='contacts')return {name:required(x.name,'Nom'),email:email(x.email)||null,phone:opt(x.phone,40)||null,notes:note,details:sectorDetails()};
 if(k==='tasks')return {label:required(x.label,'Tâche'),due:date(x.due),status:choice(x.status,['todo','doing','done']),notes:note};
 if(k==='resources'){const details={...old.details,notes:note};if(vehicle(sector)){Object.assign(details,{plate:opt(x.plate,30),km:number(x.km,0,2000000,true),maintenance:date(x.maintenance),insurance:date(x.insurance),year:n('year')?number(x.year,1900,2100,true):null});}else {details.unit=opt(x.unit,40);for(const [key,,type] of resourceFields(sector)){if(!(key in x))continue;details[key]=type==='date'?date(x[key]):type==='number'?(n(key)?number(x[key],0,100000,true):null):opt(x[key],150);}}return {name:required(x.name,'Nom'),kind:vehicle(sector)?'vehicle':required(x.kind,'Type',80),quantity:vehicle(sector)?1:number(x.quantity,0,1000000),status:choice(x.status,['available','maintenance','unavailable']),details};}
 if(k==='requests'&&plan==='Essentiel'){if(old.kind!=='other'||old.details?.source!=='public_site')throw Error('Message non accessible.');return {status:choice(x.status,['pending','review','completed','rejected']),details:{...old.details,notes:note}};}
 if(k==='requests'){const starts_at=time(x.starts_at),ends_at=time(x.ends_at);if(ends_at&&(!starts_at||ends_at<=starts_at))throw Error('La fin doit suivre le début.');if(['booking','rental'].includes(x.kind)&&x.status==='confirmed'&&(!starts_at||!ends_at))throw Error('Indiquez le début et la fin avant de confirmer.');const o={label:required(x.label,'Objet'),kind:choice(x.kind,['other','quote','booking','rental']),status:choice(x.status,['pending','review','offered','confirmed','completed','rejected','cancelled']),starts_at,ends_at,amount_cents:cents(x.amount,true),contact_id:id(x.contact_id),catalog_id:id(x.catalog_id),details:{...sectorDetails(),notes:note}};if(allowed(plan,'resources'))o.resource_id=id(x.resource_id);return o;}
 if(k==='ledger')return {kind:choice(x.kind,['receipt','refund','expense']),amount_cents:cents(x.amount,false,false),entry_date:date(x.entry_date,false),request_id:id(x.request_id),method:'manual',notes:note};
 if(k==='site')return {headline:required(x.headline,'Titre'),description:opt(x.description),configuration:{contact_email:email(x.contact_email),contact_phone:opt(x.contact_phone,40),theme:choice(x.theme,['forest','rose','ocean','sand'])}};
 throw Error('Rubrique inconnue.');
}
function stats(data){const requests=data.requests||[],ledger=data.ledger||[];return {pending:requests.filter(r=>['pending','review'].includes(r.status)).length,confirmed:requests.filter(r=>r.status==='confirmed').length,contacts:(data.contacts||[]).length,resources:(data.resources||[]).length,net:ledger.reduce((n,r)=>n+(r.kind==='receipt'?r.amount_cents:-r.amount_cents),0)};}
function loadPlan(plan,role,tab,blocked=false){
 if(blocked)return [];
 const access=k=>allowed(plan,k)&&(k!=='ledger'||role!=='staff');
 const view=access(tab)?tab:'home';
 const fields=new Map();
 const add=(k,columns='*')=>{if(k==='publicSite'||access(k))fields.set(k,columns);};
 if(view==='home'){
  add('catalog','id,active');
  add('requests',plan==='Essentiel'?'id,label,status,kind,details,created_at,starts_at,ends_at,amount_cents,contact_id,catalog_id,resource_id':'id,label,status,created_at');
  add('contacts','id');add('resources','id');add('ledger','id,kind,amount_cents');add('publicSite','company_id,published,updated_at');
 }else if(view==='site'){
  add('publicSite','company_id,published,updated_at');
  if(['owner','manager','admin'].includes(role))fields.set('changes','id,message,response,status,created_at');
 }else if(view==='requests'||view==='planning'){
  add('requests');add('catalog','id,name');add('contacts','id,name');add('resources','id,name');
 }else if(view==='ledger'){
  add('ledger');add('requests','id,label');
 }else add(view);
 return Array.from(fields,([key,columns])=>({key,table:key==='changes'?'business_site_change_requests':tables[key],columns}));
}
root.ABModel={loyalty,loadPlan,labels,tables,statuses,allowed,canWrite,vehicle,resourceLabel,sectorTheme,label,resourceFields,sectorFields,payload,stats,date,time,cents};
})(globalThis);