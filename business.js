'use strict';
(function(){
const A=globalThis.AB,M=globalThis.ABModel,{$,esc,result,btn,heading,tag,kpi,empty,panel,card,info,field,form,money,date,localTime,toLocal,today}=A;
const content=$('work-content'),nav=$('work-nav'),dialog=$('work-dialog'),dc=$('work-dialog-content'),picker=$('company-picker');
const params=new URLSearchParams(location.search),activation=params.get('activation')==='1';
let sb,shell,companies=[],members=[],admin=false,current=null,role=null,data={},tab='home',editing=null,search='';
const basic=()=>current?.business_plan==='Essentiel';
const label=k=>k==='requests'&&basic()?'Messages du site':k==='resources'?M.resourceLabel(current.sector):M.labels[k];
const statusName=x=>M.statuses[x]||x;
const canWrite=()=>M.canWrite(role);
const allowed=k=>M.allowed(current.business_plan,k);
const rows=k=>data[k]||[];
const nameOf=(k,id)=>rows(k).find(x=>x.id===id)?.name||'—';
function clear(){companies=[];members=[];current=null;data={};role=null;admin=false;editing=null;tab='home';search='';}
async function load(u,valid){
 const [cs,ms,isAdmin]=await Promise.all([A.all(sb,'companies'),A.all(sb,'company_members','user_id'),A.isAdmin(sb,u)]);
 const eligible=cs.filter(c=>c.status==='active'&&(isAdmin||ms.some(m=>m.company_id===c.id&&m.user_id===u.id)));
 if(!eligible.length)throw Error('Aucune entreprise active accessible. Contactez Alizéon.');
 const c=eligible.find(c=>c.id===(current?.id||params.get('company')))||eligible[0];
 const r=isAdmin?'admin':ms.find(m=>m.company_id===c.id&&m.user_id===u.id)?.role;
 if(!r)throw Error('Accès entreprise non autorisé.');
 const pairs=await Promise.all(Object.entries(M.tables).filter(([k])=>['site','publicSite'].includes(k)||M.allowed(c.business_plan,k)&&(k!=='ledger'||r!=='staff')).map(async([k,t])=>[k,await A.all(sb,t,['site','publicSite'].includes(k)?'company_id':'id',c.id)]));
 if(!valid())return;companies=eligible;members=ms;admin=isAdmin;current=c;role=r;data=Object.fromEntries(pairs);if(c.business_plan==='Essentiel')data.requests=(data.requests||[]).filter(x=>x.kind==='other'&&x.details?.source==='public_site'&&!x.starts_at&&!x.ends_at&&x.amount_cents==null&&!x.contact_id&&!x.catalog_id&&!x.resource_id);if(!allowed(tab)||tab==='ledger'&&role==='staff')tab='home';
}
function render(){
 if(!current)return;
 $('work-name').textContent=current.name;picker.innerHTML=companies.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===current.id?' selected':'')+'>'+esc(c.name)+'</option>').join('');
 $('work-note').textContent=current.sector+' · '+current.business_plan+' · '+(admin?'Administrateur Alizéon':A.roles[role])+(canWrite()?'':' · Consultation uniquement')+' · Aucun paiement en ligne ni réservation automatique.';
 nav.innerHTML=Object.keys(M.labels).filter(k=>allowed(k)&&(k!=='ledger'||role!=='staff')).map(k=>'<button type="button" data-tab="'+k+'"'+(tab===k?' aria-current="page"':'')+'>'+esc(label(k))+'</button>').join('');
 content.innerHTML=tab==='home'?dashboard():tab==='site'?sitePage():list(tab);
}
function dashboard(){const s=M.stats(data),tiles=[kpi('Prestations',rows('catalog').filter(x=>x.active).length)];if(allowed('requests'))tiles.push(kpi(basic()?'Messages à traiter':'Demandes à traiter',s.pending));if(!basic())tiles.push(kpi('Confirmées',s.confirmed),kpi('Clients',s.contacts));if(allowed('resources'))tiles.push(kpi('Ressources',s.resources));if(allowed('ledger')&&role!=='staff')tiles.push(kpi('Solde manuel',money(s.net)));
 return heading('Vue générale','Votre espace métier. Les données sont sauvegardées dans Supabase.')+'<div class="kpis">'+tiles.join('')+'</div><div class="split">'+panel('Votre formule',info(current.business_plan+' — les modules sont activés par Alizéon Studio.')+Object.keys(M.labels).filter(k=>!allowed(k)).map(k=>info(M.labels[k]+' : formule supérieure')).join(''))+panel('Votre site public',info(rows('publicSite')[0]?.published?'Publié':'Non publié')+btn('Gérer mon site','go','site',true))+(allowed('requests')?panel('Dernières demandes',(rows('requests').slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,4).map(x=>info(x.label+' · '+statusName(x.status))).join('')||empty('Aucune demande'))+btn('Ouvrir les demandes','go','requests')):'')+'</div>';}
function record(k,x,readOnly=false){
 let title=x.name||x.label||statusName(x.kind),body='',actions=canWrite()&&!readOnly?btn('Modifier','edit',x.id):'';
 if(k==='requests'){
 body=tag(statusName(x.status))+info(statusName(x.kind)+' · '+localTime(x.starts_at)+(x.ends_at?' → '+localTime(x.ends_at):''))+info(x.amount_cents==null?'Tarif à définir':money(x.amount_cents));
 if(x.details?.source==='public_site')body+=info('Site public · '+(x.details.name||'')+' · '+(x.details.email||'')+'\n'+(x.details.message||''));
 if(x.contact_id)body+=info('Client : '+nameOf('contacts',x.contact_id));if(x.catalog_id)body+=info('Prestation : '+nameOf('catalog',x.catalog_id));if(x.resource_id&&allowed('resources'))body+=info('Ressource : '+nameOf('resources',x.resource_id));
 if(canWrite()&&!readOnly&&['pending','review','offered'].includes(x.status))actions+=btn('Traiter','edit',x.id,true);
 }
 if(k==='catalog')body=tag(x.active?'Visible au prochain envoi':'Masquée')+info(money(x.price_cents)+(x.duration_minutes?' · '+x.duration_minutes+' min':''));
 if(k==='contacts')body=info([x.email,x.phone].filter(Boolean).join(' · '));
 if(k==='tasks')body=tag(statusName(x.status))+info('Échéance : '+date(x.due));
 if(k==='resources'){body=tag(statusName(x.status))+info(x.kind+' · '+x.quantity+' '+(x.details?.unit||''));if(M.vehicle(current.sector))body+=info([x.details?.plate,x.details?.year,x.details?.km!=null?x.details.km+' km':'','Entretien : '+date(x.details?.maintenance),'Assurance : '+date(x.details?.insurance)].filter(Boolean).join(' · '));}
 if(k==='ledger')body=info(date(x.entry_date)+' · '+money(x.amount_cents)+' · Enregistrement manuel');
 if(x.notes||x.details?.notes)body+=info(x.notes||x.details.notes);
 return card(title,body,actions);
}
function list(k){
 const source=k==='planning'?'requests':k;
 let list=rows(source).filter(x=>!search||Object.values(x).map(v=>typeof v==='object'?JSON.stringify(v):v).join(' ').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
 if(k==='planning')list=list.filter(x=>x.starts_at&&!['rejected','cancelled','completed'].includes(x.status)).sort((a,b)=>a.starts_at.localeCompare(b.starts_at));else list=list.slice().sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
 return heading(label(k),k==='planning'?'Dates planifiées à La Réunion. Les demandes ne sont jamais confirmées automatiquement.':k==='ledger'?'Saisies manuelles uniquement : aucune transaction bancaire.':'Ajoutez et mettez à jour les fiches de votre entreprise.',canWrite()&&k!=='planning'&&!(k==='requests'&&basic())?btn('Ajouter','add','',true):'')+'<div class="toolbar"><label>Rechercher<input id="work-search" type="search" value="'+esc(search)+'"></label></div><div class="work-list">'+(list.map(x=>record(source,x,k==='planning')).join('')||empty('Aucune fiche pour cette sélection.'))+'</div>';
}
const opts=(keys)=>keys.map(k=>[k,statusName(k)]);
function fields(k,x){
 const f=(n,l,t='text',o={})=>field(n,l,x[n]??o.default??'',t,o);
 const select=(n,l,o,def)=>f(n,l,'select',{options:o,default:def??o[0][0]??o[0]});
 const ref=(n,l,t)=>field(n,l,x[n]||'','select',{options:[['','Aucun'],...rows(t).map(r=>[r.id,r.name||r.label])],required:false});
 const notes=()=>field('notes','Notes internes',x.notes??x.details?.notes??'','textarea',{required:false,wide:true});
 const amount=(optional=false)=>field('amount','Montant (€)',x.amount_cents==null?'':(x.amount_cents/100).toFixed(2),'number',{required:!optional,extra:'min="0" max="1000000" step="0.01"'});
 if(k==='catalog')return f('name','Prestation')+field('price','Prix (€)',x.price_cents==null?'':(x.price_cents/100).toFixed(2),'number',{extra:'min="0" step="0.01" max="1000000"'})+field('duration','Durée en minutes',x.duration_minutes??'','number',{required:false,extra:'min="1" max="10080" step="1"'})+field('active','Afficher sur le site',x.active===false?'no':'yes','select',{options:[['yes','Oui'],['no','Non']]})+notes();
 if(k==='contacts')return f('name','Nom')+f('email','E-mail','email',{required:false})+f('phone','Téléphone','tel',{required:false})+notes();
 if(k==='tasks')return f('label','Tâche')+f('due','Échéance','date',{required:false})+select('status','Statut',opts(['todo','doing','done']),'todo')+notes();
 if(k==='requests'&&basic())return info('Message : '+(x.details?.message||''))+select('status','Statut',opts(['pending','review','completed','rejected']),'pending')+notes();
 if(k==='requests')return f('label','Objet')+select('kind','Type',opts(['other','quote','booking','rental']),'other')+select('status','Statut',opts(['pending','review','offered','confirmed','completed','rejected','cancelled']),'pending')+amount(true)+field('starts_at','Début (heure Réunion)',toLocal(x.starts_at),'datetime-local',{required:false})+field('ends_at','Fin (heure Réunion)',toLocal(x.ends_at),'datetime-local',{required:false})+ref('contact_id','Client','contacts')+ref('catalog_id','Prestation','catalog')+(allowed('resources')?ref('resource_id','Ressource','resources'):'')+notes();
 if(k==='resources'){const d=x.details||{},v=M.vehicle(current.sector);return f('name',v?'Modèle':'Nom')+select('status','État',opts(['available','maintenance','unavailable']),'available')+(v?field('plate','Immatriculation',d.plate||'')+field('year','Année',d.year??'','number',{required:false,extra:'min="1900" max="2100"'})+field('km','Kilométrage',d.km??0,'number',{extra:'min="0" max="2000000"'})+field('maintenance','Prochain entretien',d.maintenance||'','date',{required:false})+field('insurance','Échéance assurance',d.insurance||'','date',{required:false}):f('kind','Type de ressource')+f('quantity','Quantité','number',{default:1,extra:'min="0" max="1000000" step="any"'})+field('unit','Unité',d.unit||'', 'text',{required:false}))+notes();}
 if(k==='ledger')return select('kind','Type',opts(['receipt','refund','expense']),'receipt')+amount()+f('entry_date','Date','date',{default:today()})+ref('request_id','Demande liée','requests')+notes();
 return '';
}
function siteFields(x){const cfg=x.configuration||{};return field('headline','Titre public',x.headline||current.name)+field('description','Présentation publique',x.description||'','textarea',{required:false,wide:true})+field('contact_email','E-mail public',cfg.contact_email||'','email',{required:false})+field('contact_phone','Téléphone public',cfg.contact_phone||'','tel',{required:false})+field('theme','Thème graphique',cfg.theme||'forest','select',{options:[['forest','Forêt'],['rose','Rose'],['ocean','Océan'],['sand','Sable']]});}
function sitePage(){const x=rows('site')[0]||{},p=rows('publicSite')[0];const link='entreprise.html?site='+encodeURIComponent(current.slug);
 return heading('Mon site','Personnalisez votre site, puis publiez volontairement un instantané de vos prestations actives.')+panel('État du site',info(p?.published?'Publié · dernière mise à jour '+localTime(p.updated_at):'Non publié')+info(location.origin+'/'+link)+(p?.published?'<a class="mini" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Ouvrir mon site ↗</a>':'')+(canWrite()?'<div class="work-actions">'+btn('Publier le brouillon','publish','',true)+(p?.published?btn('Dépublier','unpublish'):'')+'</div>':'')+info('Seuls le titre, la présentation, les coordonnées publiques et les prestations actives sont publiés. Les modifications de catalogue demandent une nouvelle publication.'))+panel('Brouillon',canWrite()?form(siteFields(x),'site-draft','Enregistrer le brouillon'):info(x.headline||current.name)+info(x.description||''));}
function go(k){if(!allowed(k)||k==='ledger'&&role==='staff'||shell.busy())return;tab=k;search='';render();window.scrollTo(0,0);}
function open(k,id=''){if(!allowed(k)||!canWrite()||!M.tables[k]||k==='requests'&&basic()&&!id)return;const x=id?rows(k).find(r=>r.id===id):{};if(!x)return;editing={k,id};dc.innerHTML='<div class="dialog-top"><h2>'+esc(id?'Modifier':'Ajouter')+'</h2>'+btn('Fermer','close')+'</div>'+form(fields(k,x));dialog.showModal();}
async function checkWrite(u,cid,k){const c=result(await sb.from('companies').select('id,status,business_plan').eq('id',cid).maybeSingle());if(!c||c.status!=='active'||!M.allowed(c.business_plan,k))throw Error('Accès ou formule modifiés. Actualisez.');if(!await A.isAdmin(sb,u)){const m=result(await sb.from('company_members').select('role').eq('company_id',cid).eq('user_id',u.id).maybeSingle());if(!m||!M.canWrite(m.role))throw Error('Droits de modification retirés.');}}
async function save(k,id,raw,u){const cid=current.id,old=id?rows(k).find(x=>x.id===id):{};await checkWrite(u,cid,k);const p=M.payload(k,raw,old,current.sector,current.business_plan);let q=sb.from(M.tables[k]);if(id)result(await q.update(p).eq('id',id).eq('company_id',cid).select('id').single());else result(await q.insert({...p,company_id:cid}).select('id').single());}
function act(e){const b=e.target.closest('button[data-action]');if(!b||shell.busy()||!current)return;const {action,id}=b.dataset;if(action==='go')go(id);if(action==='add')open(tab);if(action==='edit')open(tab,id);if(action==='close'){dialog.close();editing=null;}
 if(['publish','unpublish'].includes(action)&&canWrite()&&window.confirm(action==='publish'?'Publier les textes, coordonnées et prestations visibles ?':'Masquer le site public ?')){
 const draft=rows('site')[0],p=rows('publicSite')[0];
 if(action==='publish'&&!draft){A.status('Enregistrez d’abord le brouillon.',true);return;}
 shell.run(async u=>{await checkWrite(u,current.id,'site');if(action==='unpublish'){result(await sb.from('business_public_sites').update({published:false}).eq('company_id',current.id).select('company_id').single());return;}
 const cfg=draft.configuration||{};result(await sb.rpc('business_publish_site',{p_company:current.id,p_title:draft.headline,p_description:draft.description,p_email:cfg.contact_email||'',p_phone:cfg.contact_phone||'',p_theme:cfg.theme||'forest',p_published:true}));},action==='publish'?'Site publié.':'Site dépublié.');
 }}
nav.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
picker.addEventListener('change',()=>{if(shell.busy()||!shell.active())return;const c=companies.find(c=>c.id===picker.value);if(!c)return;current=c;data={};tab='home';search='';content.replaceChildren();shell.run(async()=>{},'Entreprise chargée.');});
content.addEventListener('click',act);dc.addEventListener('click',act);
content.addEventListener('input',e=>{if(e.target.id==='work-search'&&!shell.busy()){search=e.target.value;render();$('work-search')?.focus();}});
dc.addEventListener('submit',e=>{e.preventDefault();if(!editing||e.target.id!=='work-form'||shell.busy()||!canWrite())return;const {k,id}=editing,raw=Object.fromEntries(new FormData(e.target));shell.run(u=>save(k,id,raw,u),'Fiche sauvegardée.',true,true);});
content.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='site-draft'||shell.busy()||!canWrite())return;const raw=Object.fromEntries(new FormData(e.target));shell.run(async u=>{await checkWrite(u,current.id,'site');const p=M.payload('site',raw);const q=sb.from('business_site_settings');if(rows('site').length)result(await q.update(p).eq('company_id',current.id).select('company_id').single());else result(await q.insert({...p,company_id:current.id}).select('company_id').single());},'Brouillon enregistré. Publiez pour rendre les changements visibles.',true,true);});
try{sb=A.client('alizeon-business-auth-v1',activation);shell=A.createShell(sb,load,render,clear,activation);shell.init();}catch(e){A.status(e.message,true,'auth-status');$('auth-form').querySelector('button').disabled=true;}
})();