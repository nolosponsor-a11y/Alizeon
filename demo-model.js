'use strict';
/* Model shared by the public and professional views. No storage or network. */
(function(root){
const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
const overlap=(a,b,c,d)=>a<d&&b>c;
const iso=d=>d.toISOString().slice(0,10);
function shift(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d);}
function today(now=new Date()){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Reunion',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
const names={auto:'Atelier Nova',beauty:'Maison Épure',artisan:'Atelier Horizon',restaurant:'Table Australe',rental:'Horizon Mobilité',sport:'Altitude Coaching'};
const catalogs={auto:[['interieur','Nettoyage intérieur',49,60],['renovation','Rénovation esthétique',89,90],['protection','Protection carrosserie',129,120]],beauty:[['manucure','Manucure signature',35,45],['visage','Soin du visage',55,60],['massage','Massage relaxant',75,90]],artisan:[['Peinture','Peinture',15,30],['Rénovation','Rénovation',60,120],['Extérieur','Extérieur',35,70]],restaurant:[['0','Salade de papaye',9,0],['1','Samoussas maison',8,0],['2','Poisson du jour',23,0],['3','Cari de légumes',18,0],['4','Ananas rôti',8,0],['5','Crémeux chocolat',9,0]],rental:[],sport:[['bilan','Bilan sportif',30,45],['coaching','Coaching individuel',50,60],['performance','Séance performance',70,90]]};
const resourceNames={auto:'Matériel & stocks',beauty:'Équipe & stocks',artisan:'Matériel & chantiers',restaurant:'Salle & stocks',rental:'Parc automobile',sport:'Équipements sportifs'};
const stockSeeds={auto:[['Shampooing automobile',12,'L'],['Microfibres',24,'pièces'],['Polisseuses',2,'unités']],beauty:[['Huiles de soin',8,'L'],['Vernis',25,'flacons'],['Postes de soin',2,'postes']],artisan:[['Peinture blanche',40,'L'],['Perceuses',3,'unités'],['Échafaudages',2,'unités']],restaurant:[['Riz',30,'kg'],['Boissons',48,'bouteilles'],['Poisson',8,'kg']],sport:[['Haltères',12,'paires'],['Bandes élastiques',8,'unités'],['Tapis de sol',6,'unités']]};
const taskSeeds={auto:['Contrôler le matériel de lavage','Commander les produits manquants'],beauty:['Préparer les postes de soin','Vérifier le stock de consommables'],artisan:['Préparer le matériel du prochain chantier','Organiser les visites techniques'],restaurant:['Préparer le service du midi','Vérifier les approvisionnements'],rental:['Contrôler les échéances d’entretien','Préparer les véhicules pour les départs'],sport:['Préparer les séances de la semaine','Vérifier le matériel sportif']};
const active=r=>!['Refusée','Annulée'].includes(r.status);
function create(mode,now=new Date(),examples=false){
if(!names[mode])throw Error('Métier inconnu');
const min=shift(today(now),1);
const state={mode,name:names[mode],min,seq:0,resourceSeq:3,taskSeq:2,tasks:taskSeeds[mode].map((name,i)=>({id:i+1,name,due:shift(min,i),status:i?'À faire':'En cours'})),requests:[],online:mode!=='artisan',headline:'',capacity:12,catalog:catalogs[mode].map(([id,name,price,duration])=>({id,name,price,duration})),resources:(stockSeeds[mode]||[]).map(([name,quantity,unit],i)=>({id:'s'+i,name,quantity,unit,note:'',status:'Disponible'})),fleet:mode==='rental'?[{id:'v1',name:'Renault Clio',plate:'DÉMO-01',year:2023,km:28400,price:39,status:'Disponible',maintenance:shift(min,45),insurance:shift(min,120),note:'5 places · essence'},{id:'v2',name:'Peugeot 2008',plate:'DÉMO-02',year:2024,km:17200,price:59,status:'Disponible',maintenance:shift(min,70),insurance:shift(min,150),note:'5 places · automatique'},{id:'v3',name:'Dacia Duster',plate:'DÉMO-03',year:2022,km:49600,price:69,status:'Entretien',maintenance:shift(min,8),insurance:shift(min,90),note:'5 places · SUV'}]:[]};
if(examples)seed(state);return state;
}
const validDay=(s,d)=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&iso(new Date(d+'T00:00:00Z'))===d&&d>=s.min;
const service=(s,id)=>s.catalog.find(x=>x.id===id);
const slots=(s,meal)=>s.mode==='restaurant'?(meal==='lunch'?[720,750,780,810]:[1080,1110,1140,1170,1200,1230]):[540,600,660,720,780,840,900,960,1020];
function bookingInfo(s,x){
if(!validDay(s,x.date)||!slots(s,x.meal).includes(x.start))return null;
let item=service(s,x.service),party=Number(x.party);
if(s.mode==='restaurant'){if(!Number.isInteger(party)||party<1||party>8||!['lunch','dinner'].includes(x.meal))return null;item={name:'Table pour '+party+' personne(s)',price:party*10,duration:90};}else if(!['auto','beauty','sport'].includes(s.mode)||!item)return null;
const same=s.requests.filter(r=>active(r)&&r.kind==='booking'&&r.date===x.date&&overlap(x.start,x.start+item.duration,r.start,r.start+r.duration));
if(s.mode==='restaurant'){
const points=[x.start,...same.map(r=>r.start).filter(t=>t>x.start&&t<x.start+item.duration)];
if(!points.every(t=>same.filter(r=>r.start<=t&&t<r.start+r.duration).reduce((a,r)=>a+r.party,0)+party<=s.capacity))return null;
}else if(x.start+item.duration>1080||same.length)return null;
return {kind:'booking',name:item.name,amount:item.price,duration:item.duration,party:s.mode==='restaurant'?party:0,date:x.date,start:x.start,service:x.service||'',meal:x.meal||''};
}
function rentalInfo(s,x){
if(s.mode!=='rental'||!validDay(s,x.start)||!validDay(s,x.end)||x.end<=x.start)return null;
const v=s.fleet.find(v=>v.id===x.vehicle);if(!v||v.status!=='Disponible')return null;
const days=Math.round((Date.parse(x.end)-Date.parse(x.start))/86400000);
if(days<1||days>30||s.requests.some(r=>active(r)&&r.kind==='rental'&&r.vehicle===v.id&&overlap(x.start,x.end,r.date,r.end)))return null;
return {kind:'rental',name:v.name,amount:days*v.price,vehicle:v.id,date:x.start,end:x.end,days};
}
function quoteInfo(s,x){const c=service(s,x.work),area=Number(x.area);if(s.mode!=='artisan'||!c||!Number.isInteger(area)||area<1||area>1000)return null;return {kind:'quote',name:c.name,area,town:String(x.town).slice(0,80),deadline:String(x.deadline).slice(0,80),low:area*c.price,high:area*c.duration,amount:null};}
function add(s,kind,x,pay='later',decline=false){
const info=kind==='booking'?bookingInfo(s,x):kind==='rental'?rentalInfo(s,x):kind==='quote'?quoteInfo(s,x):null;
if(!info)return {ok:false,error:'Sélection indisponible ou informations invalides.'};
if(pay==='online'&&(!s.online||kind==='quote'))return {ok:false,error:'Paiement en ligne indisponible.'};
if(pay==='online'&&decline)return {ok:false,error:'Paiement fictif refusé. Aucune demande créée.'};
const r={...info,id:++s.seq,client:'Client démo '+String(s.seq).padStart(2,'0'),status:'À traiter',payment:pay==='online'?'Payé (simulation)':'Non payé',paid:pay==='online'?info.amount:0};s.requests.push(r);return {ok:true,r};
}
function transition(s,id,action,amount){
const r=s.requests.find(x=>x.id===Number(id));if(!r)return false;
if(action==='refuse'&&['À traiter','En étude','Devis proposé'].includes(r.status)){r.status='Refusée';}
else if(action==='cancel'&&['À traiter','En étude','Devis proposé','Confirmée'].includes(r.status)){r.status='Annulée';}
else if(action==='study'&&r.kind==='quote'&&r.status==='À traiter'){r.status='En étude';}
else if(action==='offer'&&r.kind==='quote'&&['À traiter','En étude'].includes(r.status)&&Number.isFinite(amount)&&amount>0&&amount<=1000000){r.amount=Math.round(amount*100)/100;r.status='Devis proposé';}
else if(action==='accept'&&r.kind==='quote'&&r.status==='Devis proposé'){r.status='Confirmée';}
else if(action==='confirm'&&r.kind!=='quote'&&r.status==='À traiter'){r.status='Confirmée';}
else if(action==='finish'&&r.status==='Confirmée'){r.status='Terminée';}
else return false;
if(!active(r)&&r.paid>0){r.refunded=r.paid;r.paid=0;r.payment='Remboursé (simulation)';}return true;
}
function pay(s,id,decline=false){const r=s.requests.find(x=>x.id===Number(id));if(!s.online||!r||!active(r)||r.status==='Terminée'||r.paid||!Number.isFinite(r.amount)||r.amount<=0||(r.kind==='quote'&&r.status!=='Confirmée'))return {ok:false,error:'Paiement indisponible.'};if(decline)return {ok:false,error:'Paiement fictif refusé.'};r.paid=r.amount;r.payment='Payé (simulation)';return {ok:true};}
function record(s,id){const r=s.requests.find(x=>x.id===Number(id));if(!r||!active(r)||r.paid||!Number.isFinite(r.amount)||r.amount<=0||!['Confirmée','Terminée'].includes(r.status))return false;r.paid=r.amount;r.payment='Sur place (simulation)';return true;}

function seed(s){
const originalMin=s.min;
const date=n=>shift(originalMin,n);
function example(kind,x,status,payment='later',details={}){
 const previousMin=s.min;
 // Historical records use the same validated creation path, with a temporary earlier minimum.
 if(x.date&&x.date<s.min)s.min=x.date;
 if(x.start&&typeof x.start==='string'&&x.start<s.min)s.min=x.start;
 let result;
 try{result=add(s,kind,x,payment==='online'?'online':'later');}finally{s.min=previousMin;}
 if(!result.ok)throw Error('Exemple incohérent '+s.mode+' '+JSON.stringify(x));
 const r=result.r;r.example=true;r.client='Client fictif '+String(r.id).padStart(2,'0');
 if(kind==='quote'){
  if(status==='En étude')transition(s,r.id,'study');
  if(['Devis proposé','Confirmée','Terminée'].includes(status)){
   transition(s,r.id,'offer',details.amount);if(status!=='Devis proposé')transition(s,r.id,'accept');
  }
  if(details.date)r.date=details.date;
 }else if(['Confirmée','Terminée'].includes(status))transition(s,r.id,'confirm');
 if(payment==='onsite')record(s,r.id);
 if(status==='Terminée')transition(s,r.id,'finish');
 if(status==='Refusée')transition(s,r.id,'refuse');
 if(status==='Annulée')transition(s,r.id,'cancel');
 return r;
}
if(['auto','beauty','sport'].includes(s.mode)){
 const [a,b,c]=s.catalog.map(x=>x.id);
 const book=(n,start,service,status,payment)=>example('booking',{date:date(n),start,service},status,payment);
 book(-5,540,a,'Terminée','onsite');book(-3,660,b,'Terminée','online');book(-2,900,c,'Annulée','online');
 book(0,540,a,'Confirmée','online');book(0,780,b,'À traiter','later');book(1,600,c,'Confirmée','later');book(2,900,a,'À traiter','online');book(4,660,b,'Confirmée','later');
}else if(s.mode==='restaurant'){
 const book=(n,start,party,meal,status,payment)=>example('booking',{date:date(n),start,party,meal},status,payment);
 book(-5,720,4,'lunch','Terminée','onsite');book(-3,1080,6,'dinner','Terminée','online');book(-2,750,2,'lunch','Annulée','online');
 book(0,720,4,'lunch','Confirmée','online');book(0,750,6,'lunch','À traiter','later');book(0,1140,3,'dinner','Confirmée','online');book(1,1080,8,'dinner','À traiter','later');book(3,780,2,'lunch','Confirmée','later');
}else if(s.mode==='artisan'){
 const q=(work,area,town,status,amount,n,payment='later')=>example('quote',{work,area,town,deadline:'Dans le mois'},status,payment,{amount,date:n===null?null:date(n)});
 q('Peinture',32,'Saint-Paul','Terminée',720,-5,'onsite');q('Extérieur',18,'Le Tampon','Terminée',980,-3,'onsite');
 q('Rénovation',24,'Saint-Pierre','Confirmée',2160,1,'onsite');q('Peinture',50,'Saint-Denis','Confirmée',1150,3);
 q('Extérieur',30,'Saint-Paul','Devis proposé',1550,null);q('Rénovation',20,'Le Tampon','En étude',null,null);q('Peinture',16,'Saint-Pierre','À traiter',null,null);q('Extérieur',12,'Saint-Denis','À traiter',null,null);
}else{
 const rent=(v,a,b,status,payment)=>example('rental',{vehicle:v,start:date(a),end:date(b)},status,payment);
 rent('v1',-8,-5,'Terminée','onsite');rent('v2',-6,-3,'Terminée','online');rent('v1',-3,-1,'Annulée','online');
 rent('v1',1,4,'Confirmée','online');rent('v2',0,2,'Confirmée','later');rent('v2',3,6,'À traiter','online');rent('v1',5,7,'À traiter','later');rent('v2',7,9,'Confirmée','later');
}
const more={auto:['Vérifier la pression du nettoyeur','Préparer les kits de detailing','Inventaire hebdomadaire terminé'],beauty:['Préparer le planning des soins','Désinfecter les équipements','Inventaire des vernis terminé'],artisan:['Commander les matériaux du chantier','Contrôler les outils avant départ','Visite technique terminée'],restaurant:['Préparer la salle pour le dîner','Commander les produits frais','Inventaire boissons terminé'],rental:['Contrôler le véhicule en entretien','Préparer les documents de départ','Nettoyage du parc terminé'],sport:['Préparer les bilans sportifs','Renouveler les élastiques','Contrôle des équipements terminé']};
more[s.mode].forEach((name,i)=>s.tasks.push({id:++s.taskSeq,name,due:date(i===2?-2:i+2),status:i===2?'Terminée':i===1?'À faire':'En cours'}));
if(s.resources.length){s.resources[0].note='Inventaire fictif effectué récemment';s.resources[1].status='À commander';s.resources[1].note='Prévoir un réapprovisionnement';s.resources[2].note='Contrôle effectué — matériel prêt';}
return s;
}

function stats(s){return {pending:s.requests.filter(r=>['À traiter','En étude'].includes(r.status)).length,confirmed:s.requests.filter(r=>r.status==='Confirmée').length,paid:s.requests.reduce((a,r)=>a+r.paid,0),refunded:s.requests.reduce((a,r)=>a+(r.refunded||0),0),clients:s.requests.length};}
root.AlizeonDemo={create,names,resourceNames,euro,shift,validDay,slots,bookingInfo,rentalInfo,quoteInfo,add,transition,pay,record,stats,active};
})(globalThis);