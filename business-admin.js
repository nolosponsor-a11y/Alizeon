'use strict';
(function(){
const P=globalThis.AlizeonPackages;
const A=globalThis.AB,{$,esc,result,btn,heading,tag,kpi,empty,panel,card,info,field,form}=A;
const nav=$('work-nav'),content=$('work-content'),dialog=$('work-dialog'),dc=$('work-dialog-content');
const roles=Object.entries(A.roles),plans=Object.keys(A.planRank),sectors=['Automobile','Beauté','Artisanat','Restauration','Location automobile','Sport & coaching','Autre'];
let sb,shell,companies=[],members=[],clients=[],subs=[],drafts=[],publicSites=[],changes=[],revisions=[],audit=[],selected=null,editing=null,accountId=null,changeDetails=[],companySearch='',companyLimit=40;
function clear(){companies=[];members=[];clients=[];subs=[];drafts=[];publicSites=[];changes=[];revisions=[];audit=[];selected=null;editing=null;accountId=null;changeDetails=[];companySearch='';companyLimit=40;}
async function overviewRows(A,sb){
 return Promise.all([
  A.all(sb,'companies'),
  A.all(sb,'company_members','user_id',null,'company_id,user_id,role,row_version'),
  A.all(sb,'studio_clients','company_id',null,'company_id,status'),
  A.all(sb,'studio_subscriptions','id',null,'id,company_id,status,plan'),
  A.all(sb,'business_site_change_requests','id',null,'id,company_id,status')
 ]);
}
async function companyDetails(A,sb,cid){
 if(!cid)return [[],[],[],[],[]];
 return Promise.all([
  sb.from('business_site_revisions').select('id,company_id,created_at').eq('company_id',cid).order('created_at',{ascending:false}).limit(30).then(A.result),
  sb.from('alizeon_audit_log').select('id,company_id,entity,operation,created_at,actor_id').eq('company_id',cid).order('created_at',{ascending:false}).limit(30).then(A.result),
  sb.from('business_site_settings').select('*').eq('company_id',cid).then(A.result),
  sb.from('business_public_sites').select('company_id,published,updated_at,row_version').eq('company_id',cid).then(A.result),
  A.all(sb,'business_site_change_requests','id',cid,'id,company_id,status,message,response,created_at,row_version')
 ]);
}
function overviewList(companies,members,changes,search,limit){
 const m=new Map(),p=new Map();
 for(const x of members)m.set(x.company_id,(m.get(x.company_id)||0)+1);
 for(const x of changes)if(x.status==='pending')p.set(x.company_id,(p.get(x.company_id)||0)+1);
 const q=String(search||'').trim().toLocaleLowerCase('fr');
 const rows=companies.map(c=>({company:c,members:m.get(c.id)||0,pending:p.get(c.id)||0})).filter(({company:c,members,pending})=>[c.name,c.sector,c.business_plan,({active:'Accès actif',suspended:'Accès suspendu',archived:'Archivé'}[c.status]||c.status),members+' membre(s)',pending+' demande(s) site'].join(' ').toLocaleLowerCase('fr').includes(q));
 return {rows:rows.slice(0,limit),total:rows.length};
}
async function load(u,valid){
 if(!await A.isAdmin(sb,u))throw Error('Administrateur Alizéon requis.');
 if(!valid())return;
 const [c,m,cl,s,ch]=await overviewRows(A,sb);
 if(!valid())return;
 const preferred=accountId?selected:new URLSearchParams(location.search).get('company')||globalThis.AlizeonUX?.read('admin-company:'+u.id)||null;
 const cid=c.some(x=>x.id===preferred)?preferred:null;
 const [rv,au,d,p,detail]=await companyDetails(A,sb,cid);
 if(!valid())return;
 companies=c;members=m;clients=cl;subs=s;changes=ch;selected=cid;accountId=u.id;revisions=rv;audit=au;drafts=d;publicSites=p;changeDetails=detail;
}
const activeSub=id=>subs.find(s=>s.company_id===id&&s.status==='Actif');
const company=id=>companies.find(c=>c.id===id);
const cname=id=>company(id)?.name||'Entreprise';
function customPanel(c){
 const d=drafts.find(x=>x.company_id===c.id),value=d?.custom_site;
 return panel('Importer le site du client',info(value?'Brouillon importé : '+value.title:'Aucun site importé pour cette entreprise.')+info('Créez le site avec moi en dehors d’Alizéon, puis importez son fichier ici. Cible : '+c.slug+' · ZIP ou JSON, 610 Ko maximum. La publication est séparée.')+form('<label class="wide">Fichier du site vitrine<input name="package_file" type="file" accept=".zip,.json,application/zip,application/json" required></label>','custom-site-form','Importer un site vitrine')+(value?'<div class="work-actions">'+'<a class="mini" href="entreprise.html?preview='+encodeURIComponent(c.id)+'">Prévisualiser le brouillon ↗</a></div>':''));
}
function businessCustomization(c){
 const cfg=P.config(c.business_config??{}),names={home:'Accueil',requests:'Demandes',planning:'Planning',catalog:'Prestations',contacts:'Clients',resources:'Ressources',tasks:'Tâches',ledger:'Encaissements',site:'Mon site'};
 const fields=field('title','Nom de Business',cfg.title,'text',{required:false,extra:'maxlength="100"'})+field('intro','Introduction de l’accueil',cfg.intro,'textarea',{required:false,wide:true,extra:'maxlength="500"'})+field('theme','Thème',cfg.theme,'select',{options:[['auto','Automatique / métier'],['default','Bleu classique'],['auto_blue','Automobile'],['rental','Location'],['beauty','Rose'],['artisan','Sable'],['food','Vert'],['sport','Ardoise']]})+P.keys.map(k=>field('label_'+k,'Libellé · '+names[k],cfg.labels[k]||'','text',{required:false,extra:'maxlength="60"'})+(['home','site'].includes(k)?'':'<label><span><input type="checkbox" name="hide_'+k+'"'+(cfg.hidden.includes(k)?' checked':'')+'> Masquer '+esc(names[k])+'</span></label>')).join('')+field('order','Ordre des rubriques (clés séparées par virgules)',cfg.order.join(','),'text',{wide:true,required:false});
 return panel('Modifier son site interne',info('Personnalisation visuelle uniquement. Les droits de la formule restent prioritaires. Clés : '+P.keys.join(', '))+form(fields,'custom-business-form','Enregistrer les modifications')+form('<label class="wide">Fichier de configuration Business<input name="package_file" type="file" accept=".zip,.json,application/zip,application/json" required></label>','import-business-form','Importer des modifications')+form('<label class="wide">Fichier d’extension métier<input name="package_file" type="file" accept=".zip,.json,application/zip,application/json" required></label>','import-extension-form','Importer un nouveau module')+(c.business_config_previous?btn('Restaurer la configuration précédente','restore-business-config'):'')+info('Extensions Premium : '+(cfg.modules.map(m=>m.title).join(', ')||'aucune'))+info('Importez une extension seule ou une configuration complète contenant des modules déclaratifs pour ajouter des fiches métier. Les données existantes sont conservées. Les calculs et traitements spécialisés exigent une évolution contrôlée du moteur.'));
}
function sitePublication(c){
 const d=drafts.find(x=>x.company_id===c.id),p=publicSites.find(x=>x.company_id===c.id);
 return panel('Publication du site importé',info(p?.published?'Publié · '+A.localTime(p.updated_at):'Non publié')+info('Prévisualisez le site importé, puis publiez-le. Le site en ligne reste intact tant que vous ne publiez pas.')+'<div class="work-actions">'+btn('Publier le site importé','publish-site','',true,c.status!=='active'||!d?.custom_site)+(p?.published?btn('Dépublier','unpublish-site'):'')+'</div>');
}
function revisionPanel(c){return panel('Versions précédentes',info('Les 30 publications précédentes les plus récentes sont affichées ici. Restaurer copie le texte, les images disponibles et la présentation dans le brouillon, sans changer le site actuellement publié ni les prestations.')+(revisions.filter(r=>r.company_id===c.id).map(r=>card(r.snapshot?.headline||'Version précédente',info(A.localTime(r.created_at)),btn('Restaurer en brouillon','restore-revision',r.id))).join('')||empty('Aucune version précédente.')));}
function auditPanel(c){const names={companies:'Entreprise',company_members:'Membre',business_public_sites:'Site publié',business_site_settings:'Brouillon',studio_subscriptions:'Abonnement Studio',business_site_change_requests:'Demande de modification',alizeon_stripe_test_company_billing:'Facturation test'},actions={INSERT:'Création',UPDATE:'Modification',DELETE:'Retrait'};return panel('Historique des actions',info('Les 30 actions sensibles les plus récentes sont affichées. Le journal ne stocke pas le contenu des fiches.')+(audit.filter(x=>x.company_id===c.id).map(x=>card((actions[x.operation]||x.operation)+' · '+(names[x.entity]||x.entity),info(A.localTime(x.created_at)+' · '+(x.actor_id?'Compte identifié':'Système')))).join('')||empty('Aucune action enregistrée depuis cette mise à jour.')));}
function changePanel(c){const list=changeDetails.filter(x=>x.company_id===c.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));return panel('Demandes de modification du site',list.length?list.map(x=>card(x.status==='pending'?'À traiter':'Traitée',info(x.message)+info(A.localTime(x.created_at))+(x.response?info('Réponse : '+x.response):''),x.status==='pending'?btn('Traiter','resolve-site-change',x.id,true):'')).join(''):empty('Aucune demande.'));}
function rememberSelection(){if(accountId)globalThis.AlizeonUX?.write('admin-company:'+accountId,selected||'');const url=new URL(location.href);if(selected)url.searchParams.set('company',selected);else url.searchParams.delete('company');history.replaceState(null,'',url.href);}
const st=x=>({active:'Accès actif',suspended:'Accès suspendu',archived:'Archivé'}[x]||x);
const allowedRoles=c=>c.business_plan==='Premium'?roles:roles.filter(x=>x[0]==='owner');
const sections=[['summary','Résumé',['Accès et formule','Liens']],['site','Site public',['Importer le site du client','Publication du site importé','Demandes de modification du site','Versions précédentes']],['business','Business',['Personnalisation métier','Modifier son site interne','Membres et permissions','Inviter un nouveau compte','Rattacher un compte existant']],['billing','Facturation',['Abonnement Stripe · test']],['history','Historique',['Historique des actions']]];
function organizeCompany(){const panels=Array.from(content.querySelectorAll(':scope > section.panel'));if(!panels.length||!selected)return;const bar=document.createElement('nav');bar.className='company-tabs';bar.setAttribute('aria-label','Gestion de cette entreprise');const key='admin-section:'+accountId+':'+selected;const requested=new URLSearchParams(location.search).get('section');const saved=requested||globalThis.AlizeonUX?.read(key);let current=sections.some(s=>s[0]===saved)?saved:'summary';function show(id){current=id;const u=new URL(location.href);u.searchParams.delete('section');history.replaceState(null,'',u.href);globalThis.AlizeonUX?.write(key,id);for(const b of bar.children){if(b.dataset.section===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}for(const p of panels){const title=p.querySelector('h2')?.textContent;const group=sections.find(s=>s[2].includes(title));p.hidden=!!group&&group[0]!==id;}}for(const [id,title] of sections){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=title;b.dataset.section=id;b.addEventListener('click',()=>{if(!shell.busy())show(id);});bar.append(b);}content.querySelector('.heading')?.after(bar);show(current);}
function renderCompanyList(){
 const el=$('company-list');if(!el)return;
 const {rows,total}=overviewList(companies,members,changes,companySearch,companyLimit);
 el.innerHTML='<div class="work-list">'+(rows.map(({company:c,members,pending})=>card(c.name,tag(st(c.status))+info(c.sector+' · '+c.business_plan+' · '+members+' membre(s) · '+pending+' demande(s) site'),btn('Gérer','manage',c.id,true))).join('')||empty(companySearch?'Aucune entreprise pour cette recherche.':'Aucune entreprise. Créez la première depuis cet écran ou convertissez un prospect dans Studio.'))+'</div>'+(total>rows.length?'<div class="work-actions">'+btn('Voir plus ('+(total-rows.length)+' restantes)','more-companies')+'</div>':'');
}
function render(){
 $('work-name').textContent='Gestion des espaces Business';$('work-note').textContent='Administration réelle. Les formules pilotent les modules ; la suspension bloque les données et le site public. Les comptes d’authentification restent distincts des membres.';
 nav.innerHTML='<button data-action="back" type="button" aria-current="'+(!selected?'page':'false')+'">Toutes les entreprises</button><button type="button" data-action="new">Créer une entreprise</button><a class="mini" href="studio-prive.html">Retour à Studio</a>';
 if(!selected){content.innerHTML=heading('Entreprises','Créez ou ouvrez les espaces professionnels de vos clients.',btn('Créer une entreprise','new','',true))+'<div class="kpis">'+kpi('Entreprises',companies.length)+kpi('Actives',companies.filter(c=>c.status==='active').length)+kpi('Collaborateurs',members.length)+kpi('Modifications à traiter',changes.filter(x=>x.status==='pending').length)+'</div><label class="company-search">Rechercher une entreprise<input id="company-search" type="search" value="'+esc(companySearch)+'" placeholder="Nom, secteur, formule…"></label><div id="company-list"></div>';renderCompanyList();return;}
 const c=company(selected),client=clients.find(x=>x.company_id===selected),sub=activeSub(selected);
 const p=field('status','Accès Business',c.status,'select',{options:[['active','Actif'],['suspended','Suspendu'],['archived','Archivé']].filter(v=>v[0]!=='archived'||c.status==='archived')})+(sub?info('Formule liée à l’abonnement actif : '+sub.plan):c.stripe_test_managed&&c.stripe_test_status==='active'&&c.stripe_test_paid?info('Formule Stripe test : '+c.stripe_test_plan):field('business_plan','Formule d’accès',c.business_plan,'select',{options:plans}))+info('La formule est synchronisée quand un abonnement Studio devient actif ou change. La suspension d’accès est indépendante de la facturation.');
 const mem=members.filter(m=>m.company_id===selected);
 const roster=mem.map(m=>'<div class="work-member"><span>'+esc(m.user_id)+'<br>'+esc(A.roles[m.role])+'</span><select aria-label="Rôle du membre" data-role-uid="'+esc(m.user_id)+'">'+[...new Map([...allowedRoles(c),[m.role,A.roles[m.role]]])].map(([v,t])=>'<option value="'+esc(v)+'"'+(v===m.role?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select><div class="work-actions">'+btn('Appliquer','role',m.user_id)+btn('Retirer','remove',m.user_id)+'</div></div>').join('');
 const roleField=field('role','Rôle','owner','select',{options:allowedRoles(c)});
 content.innerHTML=heading(c.name,c.sector+' · '+st(c.status),btn('Retour aux entreprises','back'))+panel('Accès et formule',form(p,'access-form'))+panel('Liens',info('Identifiant public : '+c.slug)+'<div class="work-actions"><a class="mini" href="business.html?space=admin&amp;company='+encodeURIComponent(c.id)+'">Ouvrir Business ↗</a><a class="mini" href="entreprise.html?site='+encodeURIComponent(c.slug)+'" target="_blank" rel="noopener noreferrer">Site public ↗</a></div>'+info('La publication est réservée à Alizéon Studio. L’accès Business requiert une connexion et une entreprise active.'))+panel('Personnalisation métier',form(field('sector','Secteur d’activité',c.sector,'select',{options:sectors})+field('workspace_theme','Couleur Business',c.workspace_theme||'auto','select',{options:[['auto','Automatique selon le métier'],['default','Bleu classique'],['auto_blue','Bleu automobile'],['rental','Bleu location'],['beauty','Rose poudré'],['artisan','Sable'],['food','Vert sauge'],['sport','Ardoise & vert']]}),'sector-form','Appliquer la personnalisation')+info('Les rubriques et les libellés s’adaptent au secteur et à la formule. Les données existantes sont conservées.'))  +customPanel(c)+sitePublication(c)+businessCustomization(c)+changePanel(c)+revisionPanel(c)+panel('Abonnement Stripe · test',info('Mode actuel : '+(c.stripe_test_managed?'Droits Stripe simulés':'Droits manuels'))+info('Stripe : '+c.stripe_test_status+(c.stripe_test_period_end?' · échéance '+A.localTime(c.stripe_test_period_end):''))+info('La simulation est facultative. Elle bloque les modules et le site public si le paiement de test n’est pas actif. Les données restent conservées.')+btn(c.stripe_test_managed?'Revenir aux droits manuels':'Activer les droits Stripe de test','toggle-test-billing','',false,c.status==='archived')+'<div class="work-actions"></div>'+info('Les paiements réels restent désactivés.')+'<a class="primary" href="company-billing.html?space=admin&company='+encodeURIComponent(c.id)+'">Gérer la facturation test ↗</a>')+panel('Membres et permissions',roster||empty('Aucun membre rattaché.'))+panel('Inviter un nouveau compte',info('Un e-mail d’invitation sera envoyé. Le destinataire choisira son mot de passe ; aucun mot de passe n’est stocké dans Studio. Les responsables et employés sont réservés à Premium.')+form(field('email','E-mail du destinataire','','email',{extra:'maxlength="254"'})+roleField,'invite-form','Envoyer l’invitation'))+panel('Rattacher un compte existant',info('Utilisez l’UID de l’utilisateur dans Supabase Authentication → Users. Cette opération ne crée ni ne supprime le compte Auth.')+form(field('user_id','UID Supabase','')+roleField,'attach-form','Rattacher'))+auditPanel(c);organizeCompany();
}
async function authorize(u){if(!await A.isAdmin(sb,u))throw Error('Droits administrateur retirés.');}
function act(e){const b=e.target.closest('button[data-action]');if(!b||shell.busy())return;const {action,id}=b.dataset;
 if(action==='restore-business-config'){
  const c=company(selected);if(!c?.business_config_previous||!confirm('Restaurer la configuration Business précédente ? Les données métier sont conservées.'))return;
  shell.run(async(u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.updateVersioned(sb.from('companies').update({business_config:P.config(c.business_config_previous),business_config_previous:P.config(c.business_config??{})}).eq('id',c.id),c);},'Configuration précédente restaurée.');return;
 }
 if(action==='more-companies'){companyLimit+=40;renderCompanyList();return;}if(action==='manage'){if(!company(id))return;selected=id;revisions=[];changeDetails=[];rememberSelection();shell.run(async()=>{},'Fiche entreprise chargée.',true,false,false);window.scrollTo(0,0);}if(action==='back'){selected=null;revisions=[];audit=[];drafts=[];publicSites=[];changeDetails=[];rememberSelection();render();window.scrollTo(0,0);}if(action==='close'){dialog.close();editing=null;}
 if(action==='toggle-test-billing'){const c=company(selected);if(!c||!window.confirm(c.stripe_test_managed?'Revenir aux droits manuels ?':'Activer la simulation Stripe pour cette entreprise ? Sans paiement de test actif, ses modules et son site public seront bloqués, sans suppression.'))return;shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.writeResult(()=>sb.rpc('studio_set_test_billing_mode_checked',{p_company:c.id,p_enabled:!c.stripe_test_managed,p_company_version:c.row_version}));},'Mode de facturation test modifié.');return;}
 if(action==='restore-revision'){const r=revisions.find(x=>x.id===id&&x.company_id===selected);if(!r||!window.confirm('Remplacer le brouillon par cette version ? Le site publié restera inchangé.'))return;const cid=selected;shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.writeResult(()=>sb.rpc('studio_restore_site_draft_checked',{p_company:cid,p_revision:id,p_draft_version:drafts.find(d=>d.company_id===cid)?.row_version??null}));},'Version copiée dans le brouillon.');return;}
 if(action==='resolve-site-change'){const x=changeDetails.find(r=>r.id===id&&r.company_id===selected&&r.status==='pending');if(!x)return;editing={kind:'site-change',id};dc.innerHTML='<div class="dialog-top"><h2>Traiter la demande</h2>'+btn('Fermer','close')+'</div>'+info(x.message)+form(field('response','Réponse à l’entreprise','','textarea',{wide:true,required:false}),'resolve-site-form','Marquer traitée');dialog.showModal();return;}
 if(['publish-site','unpublish-site'].includes(action)){const c=company(selected),d=drafts.find(x=>x.company_id===selected);if(!c||!window.confirm(action==='publish-site'?'Publier le brouillon de ce client ?':'Masquer le site public ?'))return;
 shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');if(action==='unpublish-site'){await A.updateVersioned(sb.from('business_public_sites').update({published:false}).eq('company_id',c.id),publicSites.find(x=>x.company_id===c.id),'company_id');return;}if(!d?.custom_site||c.status!=='active')throw Error('Importez un site et activez l’entreprise.');P.documentFor(d.custom_site,document);await A.writeResult(()=>sb.rpc('studio_publish_managed_site_checked',{p_company:c.id,p_company_version:c.row_version,p_draft_version:d.row_version,p_public_version:publicSites.find(x=>x.company_id===c.id)?.row_version??null}));},action==='publish-site'?'Site publié.':'Site dépublié.');return;}
 if(action==='new'){editing='new';dc.innerHTML='<div class="dialog-top"><h2>Nouvelle entreprise</h2>'+btn('Fermer','close')+'</div>'+form(field('name','Nom de l’entreprise')+field('sector','Métier',sectors[0],'select',{options:sectors})+field('contact','Contact','','text',{required:false})+field('email','E-mail','','email',{required:false})+field('status','État commercial','En préparation','select',{options:['En préparation','Actif']})+field('notes','Notes','','textarea',{wide:true,required:false})+info('Après la création, importez le site vitrine ZIP ou JSON dans sa fiche, onglet Site public.'),'new-form','Créer');dialog.showModal();}
 if(action==='role'||action==='remove'){const c=company(selected);if(!c)return;const m=members.find(x=>x.company_id===selected&&x.user_id===id);if(!m)return;
 const role=Array.from(content.querySelectorAll('select[data-role-uid]')).find(el=>el.dataset.roleUid===id)?.value;
 if(action==='role'&&!allowedRoles(c).some(x=>x[0]===role)){A.status('Rôle indisponible pour cette formule.',true);return;}
 if(action==='remove'&&!window.confirm('Retirer l’accès de ce membre à cette entreprise ? Son compte Auth ne sera pas supprimé.'))return;
 shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');const q=sb.from('company_members');if(action==='role')await A.updateVersioned(q.update({role}).eq('company_id',c.id).eq('user_id',id),m,'user_id');else await A.updateVersioned(q.delete().eq('company_id',c.id).eq('user_id',id),m,'user_id');},action==='role'?'Rôle enregistré.':'Accès du membre retiré.');}}
nav.addEventListener('click',act);content.addEventListener('click',act);dc.addEventListener('click',act);
dc.addEventListener('submit',e=>{e.preventDefault();if(shell.busy())return;const x=Object.fromEntries(new FormData(e.target));if(e.target.id==='resolve-site-form'&&editing?.kind==='site-change'){const id=editing.id,cid=selected,response=String(x.response||'').trim();if(response.length>1500){A.status('Réponse trop longue.',true);return;}shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.updateVersioned(sb.from('business_site_change_requests').update({status:'resolved',response}).eq('id',id).eq('company_id',cid).eq('status','pending'),changeDetails.find(x=>x.id===id&&x.company_id===cid));},'Demande traitée.',true,true);return;}if(e.target.id!=='new-form')return;shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');const id=await A.writeResult(()=>sb.rpc('studio_save_client',{p_id:null,p_name:x.name.trim(),p_sector:x.sector,p_contact:x.contact.trim()||null,p_email:x.email.trim()||null,p_status:x.status,p_notes:x.notes.trim()}));if(valid()){selected=id;rememberSelection();globalThis.AlizeonUX?.write('admin-section:'+accountId+':'+id,'site');}},'Entreprise créée. Configurez ses accès.',true,true);});
content.addEventListener('submit',e=>{e.preventDefault();if(shell.busy()||!selected)return;const c=company(selected),x=Object.fromEntries(new FormData(e.target)),id=e.target.id;if(!c)return;
 if(id==='custom-site-form'){
  shell.run(async(u,valid)=>{await authorize(u);const value=await P.readFile(x.package_file,c.slug,'alizeon-site');P.documentFor(value,document);if(!valid())throw Error('Session interrompue.');if(!confirm('Importer le brouillon « '+value.title+' » pour '+c.name+' ? Le site publié ne change pas.'))return {cancelled:true};if(!valid())throw Error('Session interrompue.');const d=drafts.find(d=>d.company_id===c.id),q=sb.from('business_site_settings');if(d)await A.updateVersioned(q.update({custom_site:value}).eq('company_id',c.id),d,'company_id');else await A.writeResult(()=>q.insert({company_id:c.id,headline:value.title,description:'',configuration:{},custom_site:value}).select('company_id').single());},'Site vitrine importé en brouillon.');return;
 }
 if(['custom-business-form','import-business-form','import-extension-form'].includes(id)){
  shell.run(async(u,valid)=>{
   await authorize(u);
   const current=P.config(c.business_config??{});
   let value,prompt;
   if(id==='custom-business-form'){
    const labels=Object.fromEntries(P.keys.filter(k=>String(x['label_'+k]||'').trim()).map(k=>[k,x['label_'+k]]));
    value=P.config({title:x.title,intro:x.intro,theme:x.theme,labels,hidden:P.keys.filter(k=>x['hide_'+k]),order:String(x.order||'').split(',').map(k=>k.trim()).filter(Boolean),modules:current.modules});
    prompt='Enregistrer la présentation de '+c.name+' ?';
   }else{
    const kind=id==='import-extension-form'?'alizeon-extension':'alizeon-business';
    const imported=await P.readImport(x.package_file,c.slug,kind,current);
    value=imported.value;
    if(imported.format==='alizeon-business'){
     const removed=current.modules.filter(m=>!value.modules.some(next=>next.key===m.key));
     prompt='Remplacer la présentation et la liste des modules de '+c.name+' ?'+(removed.length?' Modules retirés de Business : '+removed.map(m=>m.title).join(', ')+'. Leurs fiches seront conservées.':'');
    }else if(imported.format==='alizeon-business-patch'){
     prompt='Appliquer les paramètres fournis à '+c.name+' et conserver ses modules ?';
    }else{
     prompt='Ajouter ou mettre à jour le module importé pour '+c.name+' ?';
    }
   }
   if(!valid())throw Error('Session interrompue.');
   if(!confirm(prompt))return {cancelled:true};
   if(!valid())throw Error('Session interrompue.');
   await A.updateVersioned(sb.from('companies').update({business_config:value,business_config_previous:current}).eq('id',c.id),c);
  },'Configuration Business enregistrée.');return;
 }
 if(id==='sector-form'){if(!sectors.includes(x.sector)||!['auto','default','auto_blue','rental','beauty','artisan','food','sport'].includes(x.workspace_theme)||!window.confirm('Adapter l’espace Business à ce métier ? Les données restent conservées.'))return;shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.updateVersioned(sb.from('companies').update({sector:x.sector,workspace_theme:x.workspace_theme}).eq('id',c.id),c);},'Métier enregistré.');return;}
 if(id==='access-form'){if(!['active','suspended','archived'].includes(x.status)||c.status==='archived'&&x.status!=='archived'){A.status('Modifiez d’abord le statut commercial dans Studio.',true);return;}if(x.status==='active'&&clients.find(y=>y.company_id===c.id)?.status!=='Actif'){A.status('Activez d’abord la fiche client dans Studio → Mes clients.',true);return;}if(x.status!==c.status&&!window.confirm('Modifier l’accès à cette entreprise ?'))return;
 shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');const p={status:x.status};if(!activeSub(c.id)&&plans.includes(x.business_plan))p.business_plan=x.business_plan;await A.updateVersioned(sb.from('companies').update(p).eq('id',c.id),c);},'Accès et formule enregistrés.');}
 if(id==='attach-form'){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x.user_id)||!allowedRoles(c).some(r=>r[0]===x.role)){A.status('UID ou rôle invalide.',true);return;}if(!window.confirm('Donner à cet utilisateur un accès aux données de cette entreprise ? Vérifiez son UID.'))return;shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');await A.writeResult(()=>sb.from('company_members').insert({company_id:c.id,user_id:x.user_id.trim(),role:x.role}));},'Compte rattaché.');}
 if(id==='invite-form'){if(!allowedRoles(c).some(r=>r[0]===x.role)||!window.confirm('Envoyer une véritable invitation à '+x.email+' pour '+c.name+' ?'))return;
 shell.run(async (u,valid)=>{await authorize(u);if(!valid())throw Error('Session interrompue.');const r=await sb.functions.invoke('business-invite',{body:{company_id:c.id,email:x.email.trim(),role:x.role}});if(r.error){let msg='Invitation non confirmée. Vérifiez le compte et les membres avant de renvoyer une invitation ; contrôlez Auth et SMTP.';try{const b=await r.error.context.json();if(b.error)msg=b.error+(b.user_id?' UID : '+b.user_id:'');}catch{}throw Error(msg);}if(!r.data?.ok)throw Error('Invitation non confirmée.');},'Invitation envoyée et compte rattaché.');}
});
content.addEventListener('input',e=>{if(e.target.id!=='company-search')return;companySearch=e.target.value;companyLimit=40;renderCompanyList();});
try{sb=A.client('alizeon-studio-live-auth-v1');shell=A.createShell(sb,load,render,clear);shell.init();}catch(e){A.status(e.message,true,'auth-status');$('auth-form').querySelector('button').disabled=true;}
})();