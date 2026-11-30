'use strict';
/* Model shared by the public and professional views. No storage or network. */
(function(root){
const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
const overlap=(a,b,c,d)=>a<d&&b>c;
const iso=d=>d.toISOString().slice(0,10);
function shift(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d);}
function today(now=new Date()){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Reunion',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
const names={auto:'Atelier Nova',beauty:'Maison Épure',artisan:'Atelier Horizon',restaurant:'Table Australe',rental:'Horizon Mobilité'};
const catalogs={auto:[['interieur','Nettoyage intérieur',49,60],['renovation','Rénovation esthétique',89,90],['protection','Protection carrosserie',129,120]],beauty:[['manucure','Manucure signature',35,45],['visage','Soin du visage',55,60],['massage','Massage relaxant',75,90]],artisan:[['Peinture','Peinture',15,30],['Rénovation','Rénovation',60,120],['Extérieur','Extérieur',35,70]],restaurant:[['0','Salade de papaye',9,0],['1','Samoussas maison',8,0],['2','Poisson du jour',23,0],['3','Cari de légumes',18,0],['4','Ananas rôti',8,0],['5','Crémeux chocolat',9,0]],rental:[]};
const resourceNames={auto:'Matériel & stocks',beauty:'Équipe & stocks',artisan:'Matériel & chantiers',restaurant:'Salle & stocks',rental:'Parc automobile'};
const stockSeeds={auto:[['Shampooing automobile',12,'L'],['Microfibres',24,'pièces'],['Polisseuses',2,'unités']],beauty:[['Huiles de soin',8,'L'],['Vernis',25,'flacons'],['Postes de soin',2,'postes']],artisan:[['Peinture blanche',40,'L'],['Perceuses',3,'unités'],['Échafaudages',2,'unités']],restaurant:[['Riz',30,'kg'],['Boissons',48,'bouteilles'],['Poisson',8,'kg']]};
const taskSeeds={auto:['Contrôler le matériel de lavage','Commander les produits manquants'],beauty:['Préparer les postes de soin','Vérifier le stock de consommables'],artisan:['Préparer le matériel du prochain chantier','Organiser les visites techniques'],restaurant:['Préparer le service du midi','Vérifier les approvisionnements'],rental:['Contrôler les échéances d’entretien','Préparer les véhicules pour les départs']};
const active=r=>!['Refusée','Annulée'].includes(r.status);
function create(mode,now=new Date()){
if(!names[mode])throw Error('Métier inconnu');
const min=shift(today(now),1);
return {mode,name:names[mode],min,seq:0,resourceSeq:3,taskSeq:2,tasks:taskSeeds[mode].map((name,i)=>({id:i+1,name,due:shift(min,i),status:i?'À faire':'En cours'})),requests:[],online:mode!=='artisan',headline:'',capacity:12,catalog:catalogs[mode].map(([id,name,price,duration])=>({id,name,price,duration})),resources:(stockSeeds[mode]||[]).map(([name,quantity,unit],i)=>({id:'s'+i,name,quantity,unit,note:'',status:'Disponible'})),fleet:mode==='rental'?[{id:'v1',name:'Renault Clio',plate:'DÉMO-01',year:2023,km:28400,price:39,status:'Disponible',maintenance:shift(min,45),insurance:shift(min,120),note:'5 places · essence'},{id:'v2',name:'Peugeot 2008',plate:'DÉMO-02',year:2024,km:17200,price:59,status:'Disponible',maintenance:shift(min,70),insurance:shift(min,150),note:'5 places · automatique'},{id:'v3',name:'Dacia Duster',plate:'DÉMO-03',year:2022,km:49600,price:69,status:'Entretien',maintenance:shift(min,8),insurance:shift(min,90),note:'5 places · SUV'}]:[]};
}
const validDay=(s,d)=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&iso(new Date(d+'T00:00:00Z'))===d&&d>=s.min;
const service=(s,id)=>s.catalog.find(x=>x.id===id);
const slots=(s,meal)=>s.mode==='restaurant'?(meal==='lunch'?[720,750,780,810]:[1080,1110,1140,1170,1200,1230]):[540,600,660,720,780,840,900,960,1020];
function bookingInfo(s,x){
if(!validDay(s,x.date)||!slots(s,x.meal).includes(x.start))return null;
let item=service(s,x.service),party=Number(x.party);
if(s.mode==='restaurant'){if(!Number.isInteger(party)||party<1||party>8||!['lunch','dinner'].includes(x.meal))return null;item={name:'Table pour '+party+' personne(s)',price:party*10,duration:90};}else if(!['auto','beauty'].includes(s.mode)||!item)return null;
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
function stats(s){return {pending:s.requests.filter(r=>['À traiter','En étude'].includes(r.status)).length,confirmed:s.requests.filter(r=>r.status==='Confirmée').length,paid:s.requests.reduce((a,r)=>a+r.paid,0),refunded:s.requests.reduce((a,r)=>a+(r.refunded||0),0),clients:s.requests.length};}
root.AlizeonDemo={create,names,resourceNames,euro,shift,validDay,slots,bookingInfo,rentalInfo,quoteInfo,add,transition,pay,record,stats,active};
})(globalThis);