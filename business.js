'use strict';
(function(){
const P=globalThis.AlizeonPackages;
const A=globalThis.AB,M=globalThis.ABModel,{$,esc,result,btn,heading,tag,kpi,empty,panel,card,info,field,form,money,date,localTime,toLocal,today}=A;
const content=$('work-content'),nav=$('work-nav'),dialog=$('work-dialog'),dc=$('work-dialog-content'),picker=$('company-picker');
const params=new URLSearchParams(location.search),activation=params.get('activation')==='1',adminView=params.get('space')==='admin'&&!activation;
let sb,shell,companies=[],members=[],admin=false,current=null,role=null,data={},tab='home',editing=null,search='',accountId=null,visibleLimit=40,requestOffset=0,requestTotal=0,extensionKey=null,extensionOffset=0,extensionMore=false,extensionGlobalSearch='';
const basic=()=>current?.business_plan==='Essentiel';
const config=()=>P.config(current?.business_config??{});
const label=k=>config().labels[k]||(k==='requests'&&basic()?'Messages du site':M.label(current.sector,k));
const statusName=x=>M.statuses[x]||x;
const testBlocked=c=>!!c?.stripe_test_managed&&!(c.stripe_test_status==='active'&&c.stripe_test_paid&&c.stripe_test_plan===c.business_plan&&Date.parse(c.stripe_test_period_end)>Date.now());
const locked=()=>!admin&&testBlocked(current);
const canWrite=()=>!locked()&&M.canWrite(role);
const allowed=k=>locked()?k==='home':M.allowed(current.business_plan,k);
const extensions=()=>!locked()&&current?.business_plan==='Premium'?config().modules:[];
const visible=k=>k==='extensions'?extensions().length>0:allowed(k)&&!config().hidden.includes(k);
const rows=k=>data[k]||[];
const coreTabs=()=>current?.business_plan==='Premium'?null:['home','requests','catalog',...(basic()?[]:['contacts']),'site'];
const navButton=k=>'<button type="button" data-tab="'+k+'"'+(tab===k?' aria-current="page"':'')+'>'+esc(label(k))+'</button>';
const nameOf=(k,id)=>rows(k).find(x=>x.id===id)?.name||'—';
function clear(){companies=[];members=[];current=null;data={};role=null;admin=false;editing=null;tab='home';search='';visibleLimit=40;requestOffset=0;requestTotal=0;extensionKey=null;extensionOffset=0;extensionMore=false;extensionGlobalSearch='';accountId=null;}
const foldExtension=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
async function requestPage(cid,offset){
 const page=result(await sb.rpc('business_requests_page',{p_company:cid,p_search:search,p_offset:offset}));
 if(!page||!Array.isArray(page.rows)||page.rows.length>40||!Number.isSafeInteger(page.total)||page.total<0||page.rows.some(x=>x.company_id!==cid))throw Error('Pagination des demandes invalide.');
 return page;
}
async function load(u,valid){
 const [cs,ms,isAdmin]=await Promise.all([A.all(sb,'companies'),A.all(sb,'company_members','user_id'),A.isAdmin(sb,u)]);
 if(adminView&&!isAdmin)throw Error('Administrateur Alizéon requis.');
 const eligible=cs.filter(c=>c.status==='active'&&(isAdmin||ms.some(m=>m.company_id===c.id&&m.user_id===u.id)));
 if(!eligible.length)throw Error('Aucune entreprise active accessible. Contactez Alizéon.');
 const preferred=current?.id||params.get('company')||globalThis.AlizeonUX?.read((adminView?'preview-company:':'business-company:')+u.id);if(!current&&params.get('company')&&!eligible.some(c=>c.id===params.get('company')))throw Error('Cette entreprise ne vous est pas accessible.');const c=eligible.find(c=>c.id===preferred)||eligible[0];
 const r=isAdmin?'admin':ms.find(m=>m.company_id===c.id&&m.user_id===u.id)?.role;
 if(!r)throw Error('Accès entreprise non autorisé.');
 if(!valid())return;
 const first=!accountId,blockedNow=!isAdmin&&testBlocked(c);
 let nextTab=first?(params.get('tab')||globalThis.AlizeonUX?.read('business-tab:'+u.id+':'+c.id)||'home'):tab;
 const extensionDefs=c.business_plan==='Premium'&&!blockedNow?P.config(c.business_config??{}).modules:[];
 if(nextTab==='extensions'){if(!extensionDefs.length)nextTab='home';}
 else if(blockedNow||!M.allowed(c.business_plan,nextTab)||P.config(c.business_config??{}).hidden.includes(nextTab)||nextTab==='ledger'&&r==='staff')nextTab='home';
 const ext=extensionDefs.find(x=>x.key===extensionKey)||extensionDefs[0];
 let offset=nextTab==='requests'?requestOffset:0;
 let extOffset=nextTab==='extensions'&&c.id===current?.id&&ext?.key===extensionKey?extensionOffset:0;
 const globalQuery=c.id===current?.id&&ext?.key===extensionKey?extensionGlobalSearch:'';
 const extensionPageRows=async at=>{
  if(!globalQuery)return result(await sb.from('business_custom_records').select('*').eq('company_id',c.id).eq('module_key',ext.key).order('created_at',{ascending:false}).order('id',{ascending:false}).range(at,at+40));
  const page=result(await sb.rpc('business_module_search_page',{p_company:c.id,p_module:ext.key,p_search:globalQuery,p_offset:at}));
  if(!Array.isArray(page)||page.length>41||page.some(row=>row.company_id!==c.id||row.module_key!==ext.key))throw Error('Résultats de recherche invalides.');
  return page;
 };
 const pairs=nextTab==='extensions'? [['extensions',await extensionPageRows(extOffset)]] : await Promise.all(M.loadPlan(c.business_plan,r,nextTab,blockedNow).map(async({key,table,columns})=>[key,key==='requests'&&nextTab==='requests'?await requestPage(c.id,offset):key==='publicSite'?result(await sb.from(table).select(columns).eq('company_id',c.id)):await A.all(sb,table,'id',c.id,columns)]));
 if(!valid())return;
 const pagePair=nextTab==='requests'?pairs.find(x=>x[0]==='requests'):null;
 let total=0;if(pagePair){if(offset>=pagePair[1].total&&offset>0){offset=Math.max(0,Math.floor((pagePair[1].total-1)/40)*40);pagePair[1]=await requestPage(c.id,offset);}total=pagePair[1].total;pagePair[1]=pagePair[1].rows;}
 if(!valid())return;
 let extMore=false;
 if(nextTab==='extensions'){
  if(!pairs[0][1].length&&extOffset>0){extOffset=0;pairs[0][1]=await extensionPageRows(extOffset);if(!valid())return;}
  extMore=pairs[0][1].length>40;pairs[0][1]=pairs[0][1].slice(0,40);
 }
 if(!valid())return;
 extensionOffset=extOffset;extensionMore=extMore;extensionGlobalSearch=nextTab==='extensions'?globalQuery:'';
 accountId=u.id;companies=eligible;members=ms;admin=isAdmin;current=c;role=r;tab=nextTab;data=Object.fromEntries(pairs);requestOffset=offset;requestTotal=total;extensionKey=ext?.key??null;
 if(c.business_plan==='Essentiel'&&data.requests)data.requests=data.requests.filter(x=>x.kind==='other'&&x.details?.source==='public_site'&&!x.starts_at&&!x.ends_at&&x.amount_cents==null&&!x.contact_id&&!x.catalog_id&&!x.resource_id);
 globalThis.AlizeonUX?.write((adminView?'preview-company:':'business-company:')+u.id,c.id);globalThis.AlizeonUX?.write('business-tab:'+u.id+':'+c.id,tab);
 if(first&&params.has('tab')){params.delete('tab');const currentUrl=new URL(location.href);currentUrl.searchParams.delete('tab');history.replaceState(null,'',currentUrl.href);}

}
function render(){
 if(!current)return;
 const cfg=config(),theme=cfg.theme==='auto'?current.workspace_theme:cfg.theme;document.body.dataset.sector=theme&&theme!=='auto'?(theme==='auto_blue'?'auto':theme):M.sectorTheme(current.sector);$('work-name').textContent=cfg.title||current.name;picker.innerHTML=companies.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===current.id?' selected':'')+'>'+esc(c.name)+'</option>').join('');
 $('work-note').textContent=current.sector+' · '+current.business_plan+' · '+(admin?'Vue administrateur Alizéon':A.roles[role])+(canWrite()?'':' · Consultation uniquement')+(current.stripe_test_managed?' · Droits Stripe simulés'+(testBlocked(current)?' (en attente)':' (actifs)'):'')+' · Aucun paiement réel ni réservation automatique.';
 const available=P.visible(cfg,k=>allowed(k)&&(k!=='ledger'||role!=='staff')),primary=coreTabs()?available.filter(k=>coreTabs().includes(k)):available,legacy=coreTabs()?available.filter(k=>!coreTabs().includes(k)):[];
 nav.innerHTML=primary.map(navButton).join('')+(legacy.length?'<details class="legacy-tools"'+(legacy.includes(tab)?' open':'')+'><summary>Autres outils</summary>'+legacy.map(navButton).join('')+'</details>':'')+(extensions().length?'<button type="button" data-tab="extensions"'+(tab==='extensions'?' aria-current="page"':'')+'>Extensions métier</button>':'');
 content.innerHTML=tab==='home'?dashboard():tab==='site'?sitePage():tab==='extensions'?extensionPage():list(tab);if(!locked()&&!adminView&&!admin&&tab==='home'){const n=document.createElement('a');n.className='secondary';n.href='notifications.html?space=business&company='+encodeURIComponent(current.id);n.textContent='Notifications ↗';content.querySelector('.heading')?.append(n);}
}
function dashboard(){
 if(locked())return heading('Accès de test en attente','Cette entreprise utilise la simulation de droits Stripe.')+panel('Abonnement requis',info('Les données sont conservées. Les modules et le site public restent inaccessibles tant que l’abonnement de test n’est pas payé et actif.')+(role==='owner'?'<a class="primary" href="company-billing.html?company='+encodeURIComponent(current.id)+'&space=business">Ouvrir la facturation test ↗</a>':info('Contactez le dirigeant de votre entreprise.'))+info('Après le paiement, revenez ici et cliquez sur Actualiser. Aucun paiement réel.'));
 const s=M.stats(data),p=rows('publicSite')[0],requestLabel=basic()?'Messages à traiter':'Demandes à traiter';
 return heading('Votre activité',config().intro||'Votre site et les demandes de vos clients au même endroit.')+'<div class="kpis">'+kpi(requestLabel,s.pending)+(current.business_plan==='Premium'?kpi('Clients',s.contacts):'')+'</div><div class="split">'+panel('Demandes de rendez-vous',info(s.pending+' demande(s) à traiter. Les rendez-vous sont confirmés par votre entreprise.')+btn('Voir les demandes','go','requests',true))+panel('Votre site',info(p?.published?'Site publié':'Site en préparation')+btn('Voir mon site','go','site',true))+'</div>'+panel('Dernières demandes',rows('requests').slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,3).map(x=>info(x.label+' · '+statusName(x.status))).join('')||empty('Aucune demande'))+(current.business_plan==='Pro'?info('Retrouvez les cartes de fidélité dans la rubrique Clients.'):'' );
}
function record(k,x,readOnly=false){
 let title=x.name||x.label||statusName(x.kind),body='',actions=canWrite()&&!readOnly?btn('Modifier','edit',x.id):'';
 if(k==='requests'){
 body=tag(statusName(x.status))+info(statusName(x.kind)+' · '+localTime(x.starts_at)+(x.ends_at?' → '+localTime(x.ends_at):''))+info(x.amount_cents==null?'Tarif à définir':money(x.amount_cents));
 if(x.details?.source==='public_site')body+=info('Site public · '+(x.details.name||'')+' · '+(x.details.email||'')+'\n'+(x.details.message||''));
 if(x.contact_id)body+=info('Client : '+nameOf('contacts',x.contact_id));if(x.catalog_id)body+=info('Prestation : '+nameOf('catalog',x.catalog_id));if(x.resource_id&&allowed('resources'))body+=info('Ressource : '+nameOf('resources',x.resource_id));
 if(canWrite()&&!readOnly&&['pending','review','offered'].includes(x.status))actions+=btn('Traiter','edit',x.id,true);
 }
 if(k==='catalog')body=tag(x.active?'Proposée à Alizéon':'Masquée')+info(money(x.price_cents)+(x.duration_minutes?' · '+x.duration_minutes+' min':''));
 if(k==='contacts'){const stamps=x.details?.loyalty_stamps??0,rewards=x.details?.loyalty_rewards??0;body=info([x.email,x.phone].filter(Boolean).join(' · '))+info('Fidélité : '+stamps+' / 10 tampons · '+rewards+' récompense(s) utilisée(s)');actions+=btn('Carte et historique','loyalty-history',x.id);if(canWrite())actions+=btn('Ajouter un tampon','loyalty-stamp',x.id)+((current.loyalty_reward_label&&Number.isSafeInteger(stamps)&&stamps>=10)?btn('Utiliser une récompense','loyalty-reward',x.id):'');}
 if(k==='tasks')body=tag(statusName(x.status))+info('Échéance : '+date(x.due));
 if(k==='resources'){body=tag(statusName(x.status))+info(x.kind+' · '+x.quantity+' '+(x.details?.unit||''));if(M.vehicle(current.sector))body+=info([x.details?.plate,x.details?.year,x.details?.km!=null?x.details.km+' km':'','Entretien : '+date(x.details?.maintenance),'Assurance : '+date(x.details?.insurance)].filter(Boolean).join(' · '));else for(const [key,label,type] of M.resourceFields(current.sector)){const value=x.details?.[key];if(value!==null&&value!==undefined&&value!=='')body+=info(label+' : '+(type==='date'?date(value):value));}}
 if(k==='ledger')body=info(date(x.entry_date)+' · '+money(x.amount_cents)+' · Enregistrement manuel');
 for(const [key,l,t] of M.sectorFields(current.sector,k)){const v=x.details?.[key];if(v!==undefined&&v!==null&&v!=='')body+=info(l+' : '+(t==='date'?date(v):v));}
 if(x.notes||x.details?.notes)body+=info(x.notes||x.details.notes);
 return card(title,body,actions);
}
function list(k){
 const source=k==='planning'?'requests':k,paged=k==='requests';
 let list=paged?rows(source).slice():rows(source).filter(x=>!search||Object.values(x).map(v=>typeof v==='object'?JSON.stringify(v):v).join(' ').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
 if(k==='planning')list=list.filter(x=>x.starts_at&&!['rejected','cancelled','completed'].includes(x.status)).sort((a,b)=>a.starts_at.localeCompare(b.starts_at));else if(!paged)list=list.slice().sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
 const total=paged?requestTotal:list.length;if(!paged)list=list.slice(0,visibleLimit);const searchbar=paged?'<form id="request-search-form" class="toolbar"><label>Rechercher<input id="work-search" name="query" type="search" maxlength="200" value="'+esc(search)+'"></label><button type="submit" class="secondary">Rechercher</button><span class="help">'+total+' résultat(s)</span></form>':'<div class="toolbar"><label>Rechercher<input id="work-search" type="search" value="'+esc(search)+'"></label></div>';const pages=paged&&total>0?'<div class="work-actions">'+(requestOffset>0?btn('Précédent','request-prev'):'')+info((requestOffset+1)+'–'+(requestOffset+list.length)+' / '+total)+(requestOffset+list.length<total?btn('Suivant','request-next'):'')+'</div>':'';const reward=k==='contacts'?panel('Récompense après 10 tampons',info(current.loyalty_reward_label||'À définir par votre entreprise. Les récompenses ne peuvent pas être utilisées tant que ce champ est vide.')+(canWrite()?form(field('reward_label','Avantage offert',current.loyalty_reward_label||'','text',{extra:'maxlength="160"',wide:true}),'loyalty-setting-form','Enregistrer la récompense'):'')):'';return heading(label(k),k==='planning'?'Dates planifiées à La Réunion. Les demandes ne sont jamais confirmées automatiquement.':k==='ledger'?'Saisies manuelles uniquement : aucune transaction bancaire.':'Ajoutez et mettez à jour les fiches de votre entreprise.',canWrite()&&k!=='planning'&&!(k==='requests'&&basic())?btn('Ajouter','add','',true):'')+reward+searchbar+'<div class="work-list">'+(list.map(x=>record(source,x,k==='planning')).join('')||empty('Aucune fiche pour cette sélection.'))+'</div>'+(paged?pages:total>list.length?'<div class="work-actions">'+btn('Voir plus ('+(total-list.length)+' restantes)','more-rows')+'</div>':'');
}
const opts=(keys)=>keys.map(k=>[k,statusName(k)]);
function fields(k,x){
 const f=(n,l,t='text',o={})=>field(n,l,x[n]??o.default??'',t,o);
 const select=(n,l,o,def)=>f(n,l,'select',{options:o,default:def??o[0][0]??o[0]});
 const ref=(n,l,t)=>field(n,l,x[n]||'','select',{options:[['','Aucun'],...rows(t).map(r=>[r.id,r.name||r.label])],required:false});
 const métier=()=>M.sectorFields(current.sector,k).map(([key,l,t])=>field(key,l,x.details?.[key]??'',t,{required:false,extra:t==='number'?'min="0" max="2000000" step="'+(['area','deposit'].includes(key)?'0.01':'1')+'"':''})).join('');
 const notes=()=>field('notes','Notes internes',x.notes??x.details?.notes??'','textarea',{required:false,wide:true});
 const amount=(optional=false)=>field('amount','Montant (€)',x.amount_cents==null?'':(x.amount_cents/100).toFixed(2),'number',{required:!optional,extra:'min="0" max="1000000" step="0.01"'});
 if(k==='catalog')return f('name',label('catalog'))+field('price','Prix (€)',x.price_cents==null?'':(x.price_cents/100).toFixed(2),'number',{extra:'min="0" step="0.01" max="1000000"'})+field('duration','Durée en minutes',x.duration_minutes??'','number',{required:false,extra:'min="1" max="10080" step="1"'})+field('active','Proposer au catalogue public',x.active===false?'no':'yes','select',{options:[['yes','Oui'],['no','Non']]})+notes();
 if(k==='contacts')return f('name','Nom')+f('email','E-mail','email',{required:false})+f('phone','Téléphone','tel',{required:false})+métier()+notes();
 if(k==='tasks')return f('label','Tâche')+f('due','Échéance','date',{required:false})+select('status','Statut',opts(['todo','doing','done']),'todo')+notes();
 if(k==='requests'&&basic())return info('Message : '+(x.details?.message||''))+select('status','Statut',opts(['pending','review','completed','rejected']),'pending')+notes();
 if(k==='requests')return f('label','Objet')+select('kind','Type',opts(['other','quote','booking','rental']),'other')+select('status','Statut',opts(['pending','review','offered','confirmed','completed','rejected','cancelled']),'pending')+amount(true)+field('starts_at','Début (heure Réunion)',toLocal(x.starts_at),'datetime-local',{required:false})+field('ends_at','Fin (heure Réunion)',toLocal(x.ends_at),'datetime-local',{required:false})+ref('contact_id','Client','contacts')+ref('catalog_id','Prestation','catalog')+(allowed('resources')?ref('resource_id','Ressource','resources'):'')+métier()+notes();
 if(k==='resources'){const d=x.details||{},v=M.vehicle(current.sector);return f('name',v?'Modèle':'Nom')+select('status','État',opts(['available','maintenance','unavailable']),'available')+(v?field('plate','Immatriculation',d.plate||'')+field('year','Année',d.year??'','number',{required:false,extra:'min="1900" max="2100"'})+field('km','Kilométrage',d.km??0,'number',{extra:'min="0" max="2000000"'})+field('maintenance','Prochain entretien',d.maintenance||'','date',{required:false})+field('insurance','Échéance assurance',d.insurance||'','date',{required:false}):f('kind','Type de ressource')+f('quantity','Quantité','number',{default:1,extra:'min="0" max="1000000" step="any"'})+field('unit','Unité',d.unit||'', 'text',{required:false})+M.resourceFields(current.sector).map(([key,label,type])=>field(key,label,d[key]??'',type,{required:false,extra:type==='number'?'min="0" max="100000" step="1"':''})).join(''))+notes();}
 if(k==='ledger')return select('kind','Type',opts(['receipt','refund','expense']),'receipt')+amount()+f('entry_date','Date','date',{default:today()})+ref('request_id','Demande liée','requests')+notes();
 return '';
}
function sitePage(){const p=rows('publicSite')[0],link='entreprise.html?site='+encodeURIComponent(current.slug);
 return heading('Mon site public','Votre site est conçu, modifié et publié par Alizéon. Vous gardez la main sur votre activité.')+panel('État du site',info(p?.published?'Publié · dernière mise à jour '+localTime(p.updated_at):'En préparation / non publié')+(p?.published?'<a class="primary" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Ouvrir mon site ↗</a>':'')+info('Votre catalogue interne peut être mis à jour dans votre espace. Alizéon vérifie et publie les modifications sur le site.'))+panel('Demandes de modification',info('Vous pouvez demander une modification à Alizéon. Aucun changement n’est publié automatiquement.')+(rows('changes').some(x=>x.status==='pending')?info('Une demande est déjà en attente de traitement.'):(!admin&&['owner','manager'].includes(role)?form(field('message','Votre demande','','textarea',{wide:true,extra:'minlength="5" maxlength="1500"'}),'site-change','Envoyer à Alizéon'):'') )+(rows('changes').length?'<div class="work-list">'+rows('changes').slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(x=>card(x.status==='pending'?'En attente':'Traitée',info(x.message)+(x.response?info('Alizéon : '+x.response):''))).join('')+'</div>':empty('Aucune demande de modification.')));}
function extensionPage(){
 const defs=extensions(),m=defs.find(x=>x.key===extensionKey)||defs[0];
 if(!m)return heading('Extensions métier','Aucune extension disponible.');
 const menu='<label>Extension<select id="extension-select">'+defs.map(x=>'<option value="'+esc(x.key)+'"'+(x.key===m.key?' selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label>';
 const all=rows('extensions').filter(x=>x.module_key===m.key);
 const query=foldExtension(search.trim()),list=all.filter(x=>!query||m.fields.some(f=>foldExtension(x.data?.[f.key]).includes(query)));
 const globalBox='<form id="extension-global-form" class="toolbar"><label>Rechercher dans toutes les fiches<input name="query" type="search" maxlength="200" value="'+esc(extensionGlobalSearch)+'"></label><button type="submit" class="secondary">Rechercher partout</button></form>';
 const searchBox='<label>Rechercher dans cette page<input type="search" id="work-search" value="'+esc(search)+'" placeholder="Rechercher dans les champs…"></label>';
 return heading(m.title,m.description||'Fiches personnalisées pour votre entreprise.',canWrite()?btn('Ajouter une fiche','extension-add','',true):'')+panel('Vos extensions',menu+globalBox+searchBox+info(list.length+' fiche(s) trouvée(s) sur '+all.length+' chargée(s). Filtre rapide limité à cette page de 40 fiches. Utilisez la recherche globale pour toutes les pages. Les données restent conservées si une extension est masquée.'))+panel('Fiches',list.map(x=>card(x.archived?'Fiche archivée':'Fiche métier',m.fields.map(f=>info(f.label+' : '+(x.data?.[f.key]??'—'))).join(''),canWrite()?btn('Modifier','extension-edit',x.id):'')).join('')||empty(query||extensionGlobalSearch?'Aucune fiche ne correspond à la recherche.':'Aucune fiche.'))+'<div class="work-actions">'+(extensionOffset>0?btn('Précédent','extension-prev'):'')+info('Page '+(Math.floor(extensionOffset/40)+1))+(extensionMore?btn('Suivant','extension-next'):'')+'</div>';
}
function openExtension(id=''){
 if(!canWrite()||tab!=='extensions'||!visible('extensions'))return;
 const m=extensions().find(x=>x.key===extensionKey),old=id?rows('extensions').find(x=>x.id===id):null;if(!m||id&&!old)return;
 editing={k:'extensions',id,module:m.key};
 const fields=m.fields.map(f=>field('custom_'+f.key,f.label,old?.data?.[f.key]??'',f.type==='choice'?'select':f.type==='number'?'number':f.type==='date'?'date':'text',{required:f.required,options:f.type==='choice'?[['','—'],...f.options]:undefined,extra:f.type==='number'?'step="0.01" min="-100000000" max="100000000"':f.type==='text'?'maxlength="500"':''})).join('')+field('archived','État',old?.archived?'yes':'no','select',{options:[['no','Active'],['yes','Archivée']]});
 dc.innerHTML='<div class="dialog-top"><h2>'+esc(m.title)+'</h2>'+btn('Fermer','close')+'</div>'+form(fields,'extension-form');dialog.showModal();
}
async function saveExtension(edit,raw,u,valid){
 const cid=current.id,old=edit.id?rows('extensions').find(x=>x.id===edit.id):null;
 if(edit.id&&!old)throw Error('Fiche introuvable.');
 const c=result(await sb.from('companies').select('id,status,business_plan,business_config,stripe_test_managed,stripe_test_status,stripe_test_paid,stripe_test_plan,stripe_test_period_end').eq('id',cid).maybeSingle());
 if(!valid()||!c||c.status!=='active'||c.business_plan!=='Premium')throw Error('Accès modifié. Actualisez.');
 if(!await A.isAdmin(sb,u)){if(testBlocked(c))throw Error('Abonnement non actif.');const m=result(await sb.from('company_members').select('role').eq('company_id',cid).eq('user_id',u.id).maybeSingle());if(!m||!M.canWrite(m.role))throw Error('Droits retirés.');}
 const definition=P.config(c.business_config??{}).modules.find(m=>m.key===edit.module),previous=extensions().find(m=>m.key===edit.module);
 if(!definition||!previous||JSON.stringify(definition)!==JSON.stringify(previous)||!valid()||current.id!==cid)throw Error('Extension modifiée. Fermez la fiche et actualisez.');
 const values=P.recordData(definition,Object.fromEntries(definition.fields.map(f=>[f.key,raw['custom_'+f.key]])),old?.data??{});
 const q=sb.from('business_custom_records'),payload={data:values,archived:raw.archived==='yes'};
 if(edit.id)await A.updateVersioned(q.update(payload).eq('company_id',cid).eq('module_key',edit.module).eq('id',edit.id),old);
 else await A.writeResult(()=>q.insert({...payload,company_id:cid,module_key:edit.module}).select('id').single());
}
function go(k){if(!visible(k)||k==='ledger'&&role==='staff'||shell.busy()||k===tab)return;tab=k;search='';extensionGlobalSearch='';extensionOffset=0;visibleLimit=40;requestOffset=0;requestTotal=0;content.replaceChildren();shell.run(async()=>{},'Rubrique chargée.',true,false,false);window.scrollTo(0,0);}
function open(k,id=''){if(!visible(k)||!canWrite()||!M.tables[k]||k==='requests'&&basic()&&!id)return;const x=id?rows(k).find(r=>r.id===id):{};if(!x)return;editing={k,id};dc.innerHTML='<div class="dialog-top"><h2>'+esc(id?'Modifier':'Ajouter')+'</h2>'+btn('Fermer','close')+'</div>'+form(fields(k,x));dialog.showModal();}
async function checkWrite(u,cid,k,valid){
 const c=result(await sb.from('companies').select('id,status,business_plan,sector,stripe_test_managed,stripe_test_status,stripe_test_paid,stripe_test_plan,stripe_test_period_end').eq('id',cid).maybeSingle());
 if(!valid())throw Error('Session interrompue.');
 if(!c||c.status!=='active'||!M.allowed(c.business_plan,k)||c.business_plan!==current?.business_plan||c.sector!==current?.sector)throw Error('Accès, formule ou métier modifiés. Fermez la fiche et actualisez.');
 if(!await A.isAdmin(sb,u)){
  if(testBlocked(c))throw Error('Abonnement non actif. Actualisez.');
  const m=result(await sb.from('company_members').select('role').eq('company_id',cid).eq('user_id',u.id).maybeSingle());
  if(!m||!M.canWrite(m.role))throw Error('Droits de modification retirés.');
 }
 if(!valid()||current?.id!==cid)throw Error('Session ou entreprise modifiée.');
}
async function save(k,id,raw,u,valid){
 const cid=current.id,old=id?rows(k).find(x=>x.id===id):{};
 if(!old)throw Error('Fiche introuvable. Actualisez.');
 await checkWrite(u,cid,k,valid);
 const p=M.payload(k,raw,old,current.sector,current.business_plan);
 const q=sb.from(M.tables[k]);
 if(!valid())throw Error('Session interrompue.');
 if(id)await A.updateVersioned(q.update(p).eq('id',id).eq('company_id',cid),old);
 else await A.writeResult(()=>q.insert({...p,company_id:cid}).select('id').single());
}
async function loyaltyHistory(id,offset=0){
 if(tab!=='contacts'||!visible('contacts')||!rows('contacts').some(x=>x.id===id))return;
 const cid=current.id,uid=accountId;let events=null;
 await shell.run(async(u,valid)=>{const found=result(await sb.from('business_loyalty_events').select('*').eq('company_id',cid).eq('contact_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+20));if(valid())events=found;},'Historique chargé.',false,false,false);
 if(!events||!shell.active()||current?.id!==cid||accountId!==uid)return;
 editing={k:'loyalty',id,offset,event:offset===0?events[0]:null};
 const names={stamp:'Tampon ajouté',reward:'Récompense utilisée',correction:'Correction'};
 dc.innerHTML='<div class="dialog-top"><h2>Carte et historique</h2>'+btn('Fermer','close')+'</div>'+info(rows('contacts').find(x=>x.id===id)?.name||'')+events.slice(0,20).map(x=>panel(names[x.kind]||'Opération',info(localTime(x.created_at)+' · '+x.stamps_after+' tampon(s) · '+x.rewards_after+' récompense(s)')+info(x.reward_label||x.correction_reason||''))).join('')+(events.length?'':empty('Aucune opération.'))+'<div class="work-actions">'+(offset?btn('Précédent','loyalty-prev',id):'')+(events.length>20?btn('Suivant','loyalty-next',id):'')+'</div>';
 if(canWrite()){
  const latest=editing.event;
  if(latest&&['stamp','reward'].includes(latest.kind))dc.innerHTML+=panel('Corriger la dernière opération',info('L’annulation conserve une trace. Une récompense déjà remise doit aussi être régularisée avec le client.')+form(field('reason','Motif de correction','','text',{extra:'minlength="3" maxlength="300"'}),'loyalty-correction-form','Annuler cette opération'));
  dc.innerHTML+=panel('Carte du client',info('À la demande du client, créez un lien privé valable un an. Il affiche uniquement le solde et la récompense, sans nom ni coordonnées. Toute personne possédant le lien pourra consulter la carte. Un nouveau lien désactive le précédent.')+btn('Créer un nouveau lien privé','loyalty-link',id)+btn('Désactiver le lien','loyalty-revoke',id));
 }
 dialog.showModal();
}
async function loyaltyLink(id,revoke){
 if(tab!=='contacts'||!canWrite()||!visible('contacts')||!confirm(revoke?'Désactiver le lien de cette carte ?':'Le client a-t-il demandé sa carte ? Le nouveau lien remplacera tout lien précédent.'))return;
 const cid=current.id,uid=accountId;let token=null;
 await shell.run(async(u,valid)=>{await checkWrite(u,cid,'contacts',valid);const value=result(await sb.rpc('business_loyalty_card_link',{p_company:cid,p_contact:id,p_revoke:revoke}));if(valid())token=value;},revoke?'Lien désactivé.':'Lien privé créé.');
 if(revoke||!token||!shell.active()||current?.id!==cid||accountId!==uid)return;
 const target=new URL('/carte.html',location.origin);target.hash=token;
 dc.innerHTML='<div class="dialog-top"><h2>Carte du client</h2>'+btn('Fermer','close')+'</div>'+info('Remettez ce lien uniquement au client concerné. Il reste valable un an, sauf désactivation.')+'<label>Lien privé<input id="loyalty-private-link" readonly value="'+esc(target.href)+'"></label>'+btn('Copier le lien','loyalty-copy');dialog.showModal();
}
function act(e){const b=e.target.closest('button[data-action]');if(!b||shell.busy()||!current)return;const {action,id}=b.dataset;if(action==='loyalty-history'){loyaltyHistory(id);return;}if(action==='loyalty-prev'||action==='loyalty-next'){loyaltyHistory(id,Math.max(0,(editing?.offset||0)+(action==='loyalty-next'?20:-20)));return;}if(action==='loyalty-link'||action==='loyalty-revoke'){loyaltyLink(id,action==='loyalty-revoke');return;}if(action==='loyalty-copy'){const input=$('loyalty-private-link');input?.select();if(input)navigator.clipboard?.writeText(input.value).then(()=>{b.textContent='Lien copié';}).catch(()=>{b.textContent='Sélectionné : copiez le lien';});return;}if(['loyalty-stamp','loyalty-reward'].includes(action)){if(tab!=='contacts'||!visible('contacts')||!canWrite())return;const old=rows('contacts').find(x=>x.id===id);if(!old)return;const kind=action==='loyalty-stamp'?'stamp':'reward';try{M.loyalty(old,kind);}catch(error){A.status(error.message,true);return;}if(kind==='reward'&&(!current.loyalty_reward_label||!confirm('Utiliser 10 tampons pour « '+current.loyalty_reward_label+' » ?')))return;const cid=current.id;shell.run(async(u,valid)=>{await checkWrite(u,cid,'contacts',valid);const response=await sb.rpc('business_loyalty_apply',{p_company:cid,p_contact:id,p_kind:kind});result(response);if(!valid())throw Error('Session interrompue. Actualisez.');},kind==='stamp'?'Tampon ajouté.':'Récompense utilisée.');return;}if(action==='more-rows'){visibleLimit+=40;render();return;}if(tab==='requests'&&['request-prev','request-next'].includes(action)){requestOffset=Math.max(0,requestOffset+(action==='request-next'?40:-40));shell.run(async()=>{},'Page chargée.',true,false,false);return;}if(tab==='extensions'&&['extension-prev','extension-next'].includes(action)){if(action==='extension-next'&&!extensionMore)return;extensionOffset=Math.max(0,extensionOffset+(action==='extension-next'?40:-40));search='';shell.run(async()=>{},'Page chargée.',true,false,false);return;}if(action==='extension-add'){openExtension();return;}if(action==='extension-edit'){openExtension(id);return;}if(action==='go')go(id);if(action==='add')open(tab);if(action==='edit')open(tab,id);if(action==='close'){dialog.close();editing=null;}
}
nav.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
picker.addEventListener('change',()=>{if(shell.busy()||!shell.active())return;const c=companies.find(c=>c.id===picker.value);if(!c)return;current=c;data={};extensionKey=null;extensionOffset=0;extensionMore=false;extensionGlobalSearch='';tab=globalThis.AlizeonUX?.read('business-tab:'+accountId+':'+c.id)||'home';search='';visibleLimit=40;requestOffset=0;requestTotal=0;content.replaceChildren();shell.run(async()=>{},'Entreprise chargée.',true,false,false);});
content.addEventListener('click',act);dc.addEventListener('click',act);
content.addEventListener('change',e=>{if(e.target.id==='extension-select'&&!shell.busy()&&extensions().some(x=>x.key===e.target.value)){extensionKey=e.target.value;extensionOffset=0;extensionGlobalSearch='';search='';shell.run(async()=>{},'Extension chargée.',true,false,false);}});
content.addEventListener('input',e=>{if(e.target.id==='work-search'&&tab!=='requests'&&!shell.busy()){search=e.target.value;visibleLimit=40;render();$('work-search')?.focus();}});
dc.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='loyalty-correction-form'&&editing?.k==='loyalty'&&canWrite()&&!shell.busy()){const edit={...editing},cid=current.id,reason=String(new FormData(e.target).get('reason')||'').trim();if(reason.length<3||reason.length>300||!edit.event||!confirm('Annuler la dernière opération de fidélité ?'))return;shell.run(async(u,valid)=>{await checkWrite(u,cid,'contacts',valid);result(await sb.rpc('business_loyalty_correct',{p_company:cid,p_contact:edit.id,p_event:edit.event.id,p_reason:reason}));},'Opération annulée et correction enregistrée.');return;}if(editing?.k==='extensions'&&e.target.id==='extension-form'&&!shell.busy()&&canWrite()){const edit={...editing},raw=Object.fromEntries(new FormData(e.target));shell.run((u,valid)=>saveExtension(edit,raw,u,valid),'Fiche sauvegardée.',true,true);return;}if(!editing||e.target.id!=='work-form'||shell.busy()||!canWrite())return;const {k,id}=editing,raw=Object.fromEntries(new FormData(e.target));shell.run((u,valid)=>save(k,id,raw,u,valid),'Fiche sauvegardée.',true,true);});
content.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='loyalty-setting-form'&&tab==='contacts'&&visible('contacts')&&canWrite()&&!shell.busy()){const label=String(new FormData(e.target).get('reward_label')||'').trim();if(!label||label.length>160){A.status('Indiquez un avantage de 1 à 160 caractères.',true);return;}const cid=current.id;shell.run(async(u,valid)=>{await checkWrite(u,cid,'contacts',valid);result(await sb.rpc('business_loyalty_set_reward',{p_company:cid,p_label:label}));},'Récompense enregistrée.');return;}if(e.target.id==='extension-global-form'&&tab==='extensions'&&!shell.busy()){extensionGlobalSearch=String(new FormData(e.target).get('query')||'').trim().slice(0,200);extensionOffset=0;search='';shell.run(async()=>{},'Recherche terminée.',true,false,false);return;}if(e.target.id==='request-search-form'&&tab==='requests'&&!shell.busy()){search=String(new FormData(e.target).get('query')||'').trim();requestOffset=0;shell.run(async()=>{},'Recherche terminée.',true,false,false);return;}if(e.target.id!=='site-change'||shell.busy()||admin||!['owner','manager'].includes(role))return;const message=String(new FormData(e.target).get('message')||'').trim();if(message.length<5||message.length>1500){A.status('Votre demande doit contenir 5 à 1500 caractères.',true);return;}shell.run(async (u,valid)=>{const cid=current.id;await checkWrite(u,cid,'site',valid);await A.writeResult(()=>sb.from('business_site_change_requests').insert({company_id:cid,message}));},'Demande envoyée à Alizéon.');});
try{sb=A.client(adminView?'alizeon-studio-live-auth-v1':'alizeon-business-auth-v1',activation);shell=A.createShell(sb,load,render,clear,activation);if(adminView){const back=document.createElement('a');back.className='mini';back.textContent='← Retour à la fiche entreprise';back.href='business-admin.html?company='+encodeURIComponent(params.get('company')||'');document.querySelector('.side-bottom')?.prepend(back);}shell.init();}catch(e){A.status(e.message,true,'auth-status');$('auth-form').querySelector('button').disabled=true;}
})();
