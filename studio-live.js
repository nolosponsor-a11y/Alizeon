'use strict';
(function(){
const M=globalThis.AlizeonLiveModel,$=id=>document.getElementById(id);
const login=$('login-view'),privateView=$('private-view'),content=$('live-content'),nav=$('live-nav'),dialog=$('live-dialog'),dc=$('live-dialog-content'),loginForm=$('login-form');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'lt','>':'gt','"':'quot',"'":'#39'}[c]==='&amp;'?'&amp;':'&'+({'<':'lt','>':'gt','"':'quot',"'":'#39'}[c])+';'));
const money=M.money,day=M.day;
const tabs=[['home','Vue générale','⌂'],['prospects','Prospects','◎'],['clients','Mes clients','♙'],['sites','Mes sites','▣'],['subscriptions','Abonnements','↻'],['finance','Finances','€'],['planning','Planning','▦'],['support','Assistance','✉'],['documents','Documents','▤'],['settings','Paramètres','⚙']];
const descriptions={prospects:'Suivez vos prospects et convertissez-les en clients.',clients:'Les entreprises réellement enregistrées dans Alizéon.',sites:'Suivez la conception et la mise en ligne de vos sites.',subscriptions:'Suivez les échéances et enregistrez les paiements effectivement reçus hors plateforme.',finance:'Recettes et dépenses enregistrées manuellement. Aucun prélèvement.',planning:'Organisez vos rendez-vous et vos tâches.',support:'Suivez les demandes d’assistance.',documents:'Fiches de préparation internes, sans valeur de facture officielle.'};
let sb=null,data=null,user=null,tab='home',filter='Tous',search='',busy=false,epoch=0,edit=null,visibleLimit=40,pendingUserId=null;
const status=(message,error=false,where='live-status')=>{const el=$(where);el.textContent=message;el.classList.toggle('error',error);};
const err=e=>e?.message||'Une erreur est survenue.';
const result=r=>{if(r.error)throw r.error;return r.data;};
function setBusy(v){busy=v;content.classList.toggle('live-busy',v);$('live-refresh').disabled=v;$('login-submit').disabled=v;const b=$('live-save');if(b)b.disabled=v;}
function lock(message='',error=false){epoch++;user=null;pendingUserId=null;data=null;edit=null;content.replaceChildren();nav.replaceChildren();$('live-email').textContent='';if(dialog.open)dialog.close();dc.replaceChildren();privateView.hidden=true;login.hidden=false;$('login-password').value='';setBusy(false);status(message,error,'login-status');globalThis.AlizeonUX?.finish();}
const btn=(label,action,id='',primary=false,disabled=false)=>'<button type="button" class="'+(primary?'primary':'mini')+'" data-action="'+action+'" data-id="'+esc(id)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
const heading=(name,desc,action='')=>'<div class="heading live-heading"><div><h1>'+esc(name)+'</h1><p>'+esc(desc)+'</p></div>'+action+'</div>';
const tag=t=>'<span class="tag '+(['Actif','En ligne','Terminé','Résolu','Prêt','Converti','Recette'].includes(t)?'good':'warn')+'">'+esc(t)+'</span>';
const kpi=(title,v,n='')=>'<div class="kpi"><small>'+esc(title)+'</small><strong>'+esc(v)+'</strong><span>'+esc(n)+'</span></div>';
const empty=t=>'<div class="empty">'+esc(t)+'</div>';
const inline=(t,d,s='')=>'<div class="inline-row"><div><strong>'+esc(t)+'</strong><p>'+esc(d)+'</p></div>'+s+'</div>';
const panel=(t,body)=>'<section class="panel"><h2>'+esc(t)+'</h2>'+body+'</section>';
const company=id=>data.companies.find(c=>c.id===id);
const cname=id=>company(id)?.name||'Alizéon / interne';
const client=id=>data.clients.find(c=>c.company_id===id);
const rec=(k,id)=>data[k].find(r=>String(r[M.primary(k)])===String(id));
async function go(t){
 if(!tabs.some(x=>x[0]===t)||!data||busy||t===tab)return;
 const token=epoch;setBusy(true);filter='Tous';search='';visibleLimit=40;content.replaceChildren();status('Chargement de la rubrique…');
 try{await load(t);if(token===epoch){globalThis.AlizeonUX?.write('studio-tab:'+user.id,tab);render();status('Rubrique chargée.');window.scrollTo(0,0);}}
 catch(e){if(token===epoch)lock('Chargement impossible. Reconnectez-vous. '+err(e),true);}
 finally{if(token===epoch)setBusy(false);}
}
async function authorize(){
 const u=result(await sb.auth.getUser()).user;
 if(!u||!u.email_confirmed_at||u.is_anonymous)throw Error('Compte non autorisé.');
 const admin=result(await sb.from('studio_admins').select('user_id').eq('user_id',u.id).maybeSingle());
 if(!admin||admin.user_id!==u.id)throw Error('Ce compte n’a pas accès à Alizéon Studio.');
 return u;
}
async function load(requested=null){
 const token=epoch,u=await authorize();if(token!==epoch)throw Error('Session interrompue.');
 if(user&&user.id!==u.id)throw Error('Session modifiée.');
 pendingUserId=u.id;
 const saved=requested||(!user?(new URLSearchParams(location.search).get('tab')||globalThis.AlizeonUX?.read('studio-tab:'+u.id)) :tab);
 const nextTab=tabs.some(x=>x[0]===saved)?saved:'home';
 const all=await Promise.all(M.loadPlan(nextTab).map(async({key,table,primary,columns})=>[key,await globalThis.AB.all(sb,table,primary,null,columns)]));
 if(token!==epoch)throw Error('Session interrompue.');
 const next=Object.fromEntries(Object.keys(M.table).map(k=>[k,[]]));Object.assign(next,Object.fromEntries(all));
 next.pendingSiteChanges=nextTab==='home'?result(await sb.from('business_site_change_requests').select('id,company_id,message,created_at').eq('status','pending').order('created_at',{ascending:false}).limit(10)):[];
 if(token!==epoch)throw Error('Session interrompue.');
 if(next.settings.length!==1)throw Error('Paramètres indisponibles ou accès retiré.');
 user=u;pendingUserId=null;tab=nextTab;data=next;
}
async function enter(){
 const token=++epoch;globalThis.AlizeonUX?.start();setBusy(true);status('Vérification de la connexion…',false,'login-status');
 try{await load();if(token!==epoch)return;globalThis.AlizeonUX?.write('studio-tab:'+user.id,tab);const currentUrl=new URL(location.href);if(currentUrl.searchParams.has('tab')){currentUrl.searchParams.delete('tab');history.replaceState(null,'',currentUrl.href);}filter='Tous';search='';visibleLimit=40;login.hidden=true;privateView.hidden=false;$('login-password').value='';$('live-email').textContent=user.email;render();status('Données chargées depuis Supabase.');}
 catch(e){if(token===epoch){lock(err(e),true);try{await sb.auth.signOut({scope:'local'});}catch{}}}
 finally{if(token===epoch)setBusy(false);globalThis.AlizeonUX?.finish();}
}
async function refresh(){
 if(busy||!user)return;const token=epoch;setBusy(true);status('Actualisation…');
 try{await load();if(token===epoch){render();status('Données à jour.');}}
 catch(e){if(token===epoch)lock('Actualisation impossible. Reconnectez-vous. '+err(e),true);}
 finally{if(token===epoch)setBusy(false);}
}
function renderNav(){nav.innerHTML=tabs.map(([id,label,icon])=>'<button type="button" data-tab="'+id+'"'+(tab===id?' aria-current="page"':'')+'><span aria-hidden="true" class="nav-symbol">'+icon+'</span>'+esc(label)+'</button>').join('');}
function dashboard(){
 const v=M.stats(data),goal=data.settings[0].client_goal,progress=Math.min(100,Math.round(v.clients/goal*100));
 const bars=Object.keys(M.plans).map(p=>{const n=data.subscriptions.filter(x=>x.status==='Actif'&&x.plan===p).length;return '<div class="bar-row"><span>'+p+' · '+n+'</span><strong>'+money(n*M.plans[p])+'</strong></div><div class="track"><span style="width:'+(v.mrr?100*n*M.plans[p]/v.mrr:0)+'%"></span></div>';}).join('');
 const events=data.planning.filter(x=>x.status!=='Terminé').sort((a,b)=>(a.day+(a.time_of_day||'')).localeCompare(b.day+(b.time_of_day||''))).slice(0,4);
 const due=data.subscriptions.filter(x=>x.status==='Actif').sort((a,b)=>a.next_due.localeCompare(b.next_due)).slice(0,4);
 const tickets=data.support.filter(x=>x.status!=='Résolu').slice(0,3);
 return heading('Vue générale','Votre activité réelle, enregistrée dans Supabase.',btn('Ajouter un prospect','add-prospect','',true))+'<div class="kpis">'+kpi('Clients actifs',v.clients,'Objectif : '+goal)+kpi('Revenus mensuels prévus',money(v.mrr),'Hors frais de création')+kpi('Prospects ouverts',v.prospects)+kpi('Sites en préparation',v.building)+'</div><div class="split">'+panel('Abonnements actifs',bars+'<div class="bar-row"><span>Objectif clients</span><strong>'+v.clients+'/'+goal+'</strong></div><div class="track"><span style="width:'+progress+'%"></span></div>')+panel('Finances du mois',inline('Recettes','Paiements enregistrés','<strong>'+money(v.income)+'</strong>')+inline('Dépenses','Dépenses saisies','<strong>'+money(v.expense)+'</strong>')+inline('Solde','Avant charges et impôts','<strong>'+money(v.balance)+'</strong>')+btn('Voir les finances','go','finance'))+panel('Prochains rendez-vous',(events.map(x=>inline(x.label,day(x.day)+' · '+(x.time_of_day||'').slice(0,5)+' · '+cname(x.company_id),tag(x.status))).join('')||empty('Aucun rendez-vous'))+btn('Ouvrir le planning','go','planning'))+panel('Échéances abonnements',(due.map(x=>inline(cname(x.company_id),day(x.next_due)+' · '+x.plan,tag(x.next_due<=M.today()?'À enregistrer':'À venir'))).join('')||empty('Aucun abonnement'))+btn('Gérer les abonnements','go','subscriptions'))+panel('Assistance',(tickets.map(x=>inline(x.label,cname(x.company_id),tag(x.status))).join('')||empty('Aucune demande ouverte'))+btn('Ouvrir l’assistance','go','support')) +panel('Modifications de sites à traiter',((data.pendingSiteChanges||[]).map(x=>inline(cname(x.company_id),x.message,'<a class="mini" href="business-admin.html?company='+encodeURIComponent(x.company_id)+'">Ouvrir ↗</a>')).join('')||empty('Aucune demande en attente.')))+panel('Accès rapides','<div class="form-actions">'+btn('Mes sites','go','sites')+btn('Mes clients','go','clients')+btn('Documents','go','documents')+'</div>')+'</div>';
}
function record(k,x){
 const id=x[M.primary(k)],state=x.status||x.kind;let title='',lines=[],actions=btn('Modifier','edit',id);
 switch(k){
 case 'prospects':title=x.name;lines=[x.sector,x.contact,x.email,'Relance : '+day(x.next_followup)];if(x.status==='Converti'){actions=btn('Mes clients','go','clients');lines.push('Client lié : '+cname(x.company_id));}else if(x.status!=='Perdu')actions+=btn('Convertir','convert',id,true);break;
 case 'clients':title=cname(x.company_id);lines=[company(x.company_id)?.sector,x.contact,x.email,data.sites.filter(y=>y.company_id===id).length+' site(s)'];actions+='<a class="mini" href="business-admin.html?company='+encodeURIComponent(x.company_id)+'">Gérer Business ↗</a>';break;
 case 'sites':title=x.name;lines=[cname(x.company_id),'Échéance : '+day(x.due),x.url];if(x.url){try{const u=new URL(x.url);if(u.protocol==='https:'&&!u.username&&!u.password)actions+='<a class="mini" href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">Ouvrir ↗</a>';}catch{}}break;
 case 'subscriptions':title=cname(x.company_id)+' · '+x.plan;lines=[money(M.plans[x.plan])+'/mois','Échéance : '+day(x.next_due)];if(x.status==='Actif')actions+=btn('Enregistrer un paiement reçu','charge',id,true,x.next_due>M.today());break;
 case 'finance':title=x.label;lines=[day(x.entry_date),cname(x.company_id),(x.kind==='Dépense'?'− ':'+ ')+money(x.amount_cents)];if(x.subscription_id)actions='<span class="help">Écriture liée à un abonnement</span>';break;
 case 'planning':title=x.label;lines=[day(x.day),(x.time_of_day||'').slice(0,5),cname(x.company_id)];if(x.status!=='Terminé')actions+=btn('Terminer','complete',id);break;
 case 'support':title=x.label;lines=[cname(x.company_id),'Priorité : '+x.priority];if(x.status!=='Résolu')actions+=btn('Résoudre','resolve',id);break;
 case 'documents':title=x.kind+' · '+x.label;lines=[cname(x.company_id),day(x.document_date),x.amount_cents===null?'Montant non précisé':money(x.amount_cents),'Préparation interne'];actions+=btn('Aperçu','preview',id);break;
 }
 return '<article class="record"><div>'+tag(state)+'<h3>'+esc(title)+'</h3><div class="live-meta">'+lines.filter(Boolean).map(t=>'<div>'+esc(t)+'</div>').join('')+'</div>'+(x.notes?'<small>'+esc(x.notes)+'</small>':'')+'</div><div class="actions">'+actions+'</div></article>';
}
function list(k){
 const statuses=k==='prospects'?[...M.status[k],'Converti']:M.status[k],v=M.stats(data);
 let rows=data[k].filter(x=>(filter==='Tous'||(x.status||x.kind)===filter)&&(!search||[...Object.values(x),cname(x.company_id)].join(' ').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))));
 const dateField={planning:'day',finance:'entry_date',subscriptions:'next_due'}[k];
 rows.sort((a,b)=>dateField?String(a[dateField]+(a.time_of_day||'')).localeCompare(String(b[dateField]+(b.time_of_day||'')))*(k==='finance'?-1:1):String(b.created_at||'').localeCompare(String(a.created_at||'')));
 let h=heading(tabs.find(t=>t[0]===k)[1],descriptions[k],btn('Ajouter','add','',true));
 if(k==='finance')h+='<div class="kpis">'+kpi('Recettes du mois',money(v.income))+kpi('Dépenses du mois',money(v.expense))+kpi('Solde du mois',money(v.balance))+kpi('Mensuel prévu',money(v.mrr))+'</div>';
 if(k==='subscriptions')h+='<div class="kpis">'+kpi('Mensuel prévu',money(v.mrr))+kpi('Échéances à enregistrer',v.due)+'</div>';
 h+='<div class="toolbar"><label>Rechercher<input id="live-search" type="search" value="'+esc(search)+'" placeholder="Nom, entreprise…"></label><label>Filtrer<select id="live-filter">'+['Tous',...statuses].map(x=>'<option'+(x===filter?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label><span class="help">'+rows.length+' résultat(s)</span></div>';
 const totalRows=rows.length;rows=rows.slice(0,visibleLimit);if(k==='planning'&&rows.length){for(const d of [...new Set(rows.map(x=>x.day))])h+='<section class="day-group"><h2>'+esc(day(d))+'</h2><div class="records">'+rows.filter(x=>x.day===d).map(x=>record(k,x)).join('')+'</div></section>';}
 else h+='<div class="records">'+(rows.map(x=>record(k,x)).join('')||empty('Aucune donnée pour cette sélection.'))+'</div>';if(totalRows>rows.length)h+='<div class="form-actions">'+btn('Voir plus ('+(totalRows-rows.length)+' restantes)','more-rows')+'</div>';return h;
}
function field(name,label,value='',type='text',opts={}){
 const required=opts.required!==false?' required':'',extra=opts.extra||'';
 return '<label'+(opts.wide?' class="wide"':'')+'>'+esc(label)+(type==='textarea'?'<textarea name="'+name+'" maxlength="2000"'+required+'>'+esc(value)+'</textarea>':type==='select'?'<select name="'+name+'"'+required+'>'+opts.options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return '<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select>':'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+required+' '+extra+(type==='text'?' maxlength="150"':'')+'>')+'</label>';
}
function fields(k,x){
 const f=(n,l,t='text',o={})=>field(n,l,x[n]??o.default??'',t,o);
 const select=(n,l,o,def)=>f(n,l,'select',{options:o,default:def??o[0]});
 const st=()=>select('status','Statut',M.status[k]);
 const co=(optional=false)=>f('company_id','Client','select',{options:[['',optional?'Alizéon / interne':'Choisir un client'],...data.clients.map(c=>[c.company_id,cname(c.company_id)])],required:!optional});
 const date=(n,l,optional=false)=>f(n,l,'date',{default:optional?'':M.today(),required:!optional});
 const notes=()=>f('notes','Notes','textarea',{required:false,wide:true});
 const contact=()=>f('contact','Contact','text',{required:false})+f('email','E-mail','email',{required:false,extra:'maxlength="254"'});
 const amount=()=>field('amount','Montant (€)',x.amount_cents==null?'':(x.amount_cents/100).toFixed(2),'number',{extra:'min="'+(k==='documents'?0:.01)+'" max="1000000" step="0.01"'});
 switch(k){
 case 'prospects':return f('name','Entreprise')+select('sector','Secteur',M.sectors)+contact()+st()+date('next_followup','Relance',true)+notes();
 case 'clients':return field('name','Entreprise',company(x.company_id)?.name||'')+field('sector','Secteur',company(x.company_id)?.sector||M.sectors[0],'select',{options:M.sectors})+contact()+st()+notes();
 case 'sites':return co()+f('name','Nom du site')+st()+date('due','Échéance',true)+f('url','Adresse HTTPS','url',{required:false,wide:true})+notes();
 case 'subscriptions':return co()+select('plan','Formule',Object.keys(M.plans),'Pro')+st()+date('next_due','Échéance')+notes();
 case 'finance':return co(true)+f('label','Libellé')+select('kind','Type',M.status.finance)+amount()+date('entry_date','Date')+notes();
 case 'planning':return co(true)+f('label','Rendez-vous / tâche')+date('day','Date')+field('time_of_day','Heure',(x.time_of_day||'').slice(0,5),'time',{required:false})+st()+notes();
 case 'support':return co()+f('label','Objet')+st()+select('priority','Priorité',['Normale','Haute'])+notes();
 case 'documents':return co()+f('label','Objet')+select('kind','Type',['Devis','Contrat','Facture'])+st()+date('document_date','Date')+amount()+notes();
 case 'settings':return f('name','Nom du studio')+f('client_goal','Objectif clients','number',{extra:'min="1" max="10000" step="1"'})+notes();
 }
}
async function exportData(){if(busy||!user||!window.confirm('Télécharger une copie JSON non chiffrée des données privées ? Pour une sauvegarde protégée, utilisez le coffre chiffré.'))return;setBusy(true);const token=epoch;try{const u=await authorize();if(!user||u.id!==user.id||token!==epoch)throw Error('Session modifiée.');const snapshot=result(await sb.rpc('studio_export_snapshot'));if(token!==epoch)throw Error('Session interrompue.');globalThis.AlizeonTools.requireSnapshot(snapshot);const blob=new Blob([JSON.stringify(snapshot)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='alizeon-export-'+M.today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status('Export demandé. Conservez le fichier dans un emplacement protégé.');}catch(e){if(token===epoch)status(err(e),true);}finally{if(token===epoch)setBusy(false);}}
function settings(){return heading('Paramètres','Réglages de votre espace réel.')+'<section class="panel settings-panel"><form id="live-settings"><div class="form-grid">'+fields('settings',data.settings[0])+'</div><div class="form-actions"><button type="submit" class="primary">Enregistrer</button></div></form></section><section class="panel settings-panel live-actions"><h2>Session</h2><p class="help">Les données sont sur Supabase. Les démonstrations restent séparées et ne sont jamais importées dans ce compte.</p><div class="form-actions">'+btn('Se déconnecter','logout')+'</div></section><section class="panel settings-panel"><h2>Export des données</h2><p class="help">Export cohérent des données Studio et métier. Les comptes Auth, les secrets et Stripe sont exclus. Privilégiez la sauvegarde chiffrée.</p>'+btn('Exporter en JSON non chiffré','export-data')+' <a class="primary" href="backup.html">Coffre de sauvegarde ↗</a></section><section class="panel settings-panel"><h2>Application et mises à jour</h2><p class="help">Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Connexion requise ; aucune donnée privée n’est mise en cache.</p><div class="form-actions"><button class="secondary" type="button" id="pwa-check">Rechercher les mises à jour</button><button class="primary" type="button" id="pwa-apply" hidden>Charger la nouvelle version</button></div><p id="pwa-status" role="status" aria-live="polite"></p></section>';}
function render(){if(!data||!user)return;renderNav();$('live-name').textContent=data.settings[0].name;content.innerHTML=tab==='home'?dashboard():tab==='settings'?settings():list(tab);globalThis.AlizeonPWA?.render();}
function openEdit(k,id=''){
 if(!descriptions[k])return;const x=id?rec(k,id):{};if(!x||x.subscription_id||x.status==='Converti')return;
 edit={k,id};dc.innerHTML='<div class="dialog-top"><h2>'+esc(id?'Modifier':'Ajouter')+'</h2>'+btn('Fermer','close')+'</div><form id="live-form" class="live-form"><div class="form-grid">'+fields(k,x)+'</div><p id="live-form-error" role="alert" class="form-error"></p><div class="form-actions">'+btn('Annuler','close')+'<button id="live-save" class="primary" type="submit">Enregistrer</button></div></form>';dialog.showModal();
}
async function mutation(fn,success,form=false){
 if(busy||!user||!data)return;const token=epoch;setBusy(true);let committed=false;
 try{try{const u=await authorize();if(!user||u.id!==user.id)throw Error('Session modifiée.');}catch(e){if(token===epoch)lock('Accès non confirmé. Reconnectez-vous.',true);return;}if(token!==epoch)return;await fn();committed=true;if(token!==epoch)return;if(dialog.open)dialog.close();edit=null;await load();if(token===epoch){render();status(success);}}
 catch(e){if(token!==epoch)return;if(e?.uncertainWrite){lock('Résultat de l’écriture non confirmé. Reconnectez-vous et vérifiez la fiche avant de réessayer.',true);}else if(committed){lock('Écriture enregistrée, mais actualisation impossible. Reconnectez-vous pour vérifier. ',true);}else if(form&&$('live-form-error'))$('live-form-error').textContent=err(e);else status(err(e),true);}
 finally{if(token===epoch)setBusy(false);}
}
async function save(k,id,raw){
 const x=M.payload(k,raw);
 if(k==='clients'){const args={p_id:id||null,p_name:x.name,p_sector:x.sector,p_contact:x.contact,p_email:x.email,p_status:x.status,p_notes:x.notes};if(id){const cv=company(id)?.row_version,sv=rec(k,id)?.row_version;if(!Number.isSafeInteger(cv)||!Number.isSafeInteger(sv))throw Error('Version de fiche indisponible. Actualisez.');Object.assign(args,{p_company_version:cv,p_client_version:sv});}await globalThis.AB.writeResult(()=>sb.rpc(id?'studio_save_client_checked':'studio_save_client',args));return;}
 if(k==='subscriptions'){
  const old=id?rec(k,id):null;if(old&&old.company_id!==x.company_id)throw Error('Le client d’un abonnement existant ne peut pas être modifié.');
  if(x.status==='Actif'&&client(x.company_id)?.status!=='Actif')throw Error('Le client doit être actif.');
  if(id&&data.finance.some(f=>f.subscription_id===id&&f.period===x.next_due))throw Error('Cette échéance est déjà enregistrée.');
 }
 if(k==='finance'&&id&&rec(k,id)?.subscription_id)throw Error('Écriture liée non modifiable.');
 if(k==='prospects'&&id&&rec(k,id)?.status==='Converti')throw Error('Prospect déjà converti.');
 const table=sb.from(M.table[k]);
 if(id){await globalThis.AB.updateVersioned(table.update(x).eq(M.primary(k),id),rec(k,id),M.primary(k));}
 else await globalThis.AB.writeResult(()=>table.insert(x).select(M.primary(k)).single());
}
async function logout(){lock('Vous êtes déconnecté.');try{const r=await sb.auth.signOut({scope:'local'});if(r.error)status('Session masquée ; déconnexion distante non confirmée. Réessayez en ligne.',true,'login-status');}catch{status('Session masquée ; déconnexion non confirmée.',true,'login-status');}}
function preview(id){const x=rec('documents',id);if(!x)return;edit=null;dc.innerHTML='<div class="dialog-top"><h2>Préparation interne</h2>'+btn('Fermer','close')+'</div><pre class="doc-preview">'+esc(['ALIZÉON STUDIO — DOCUMENT DE TRAVAIL',x.kind+' · '+x.label,cname(x.company_id),day(x.document_date),x.amount_cents==null?'Montant non précisé':money(x.amount_cents),x.status,'',x.notes,'','Non émis. Sans valeur de facture officielle.'].join('\n'))+'</pre><div class="form-actions">'+btn('Télécharger le brouillon PDF','download-draft',id,true)+'</div>';dialog.showModal();}
function act(e){const b=e.target.closest('button[data-action]');if(!b||busy||!data)return;const {action,id}=b.dataset;if(action==='more-rows'){visibleLimit+=40;render();return;}
 if(action==='go')go(id);else if(action==='add-prospect')openEdit('prospects');else if(action==='add')openEdit(tab);else if(action==='edit')openEdit(tab,id);else if(action==='close'){dialog.close();edit=null;}
 else if(action==='convert'&&window.confirm('Convertir ce prospect en véritable client ?'))mutation(()=>globalThis.AB.writeResult(()=>sb.rpc('studio_convert_prospect',{p_id:id})),'Client créé.');
 else if(action==='charge'){const x=rec('subscriptions',id);if(x&&window.confirm('Confirmez-vous avoir réellement reçu '+money(M.plans[x.plan])+' hors Alizéon pour l’échéance du '+day(x.next_due)+' ? Aucun débit ne sera effectué.'))mutation(()=>globalThis.AB.writeResult(()=>sb.rpc('studio_record_subscription',{p_id:id,p_expected_due:x.next_due})),'Paiement reçu enregistré et échéance avancée.');}
 else if(action==='complete'||action==='resolve'){const k=action==='complete'?'planning':'support';mutation(()=>globalThis.AB.updateVersioned(sb.from(M.table[k]).update({status:action==='complete'?'Terminé':'Résolu'}).eq('id',id),rec(k,id)),'Statut enregistré.');}
 else if(action==='preview')preview(id);else if(action==='download-draft'){const x=rec('documents',id);if(!x)return;try{const pdf=globalThis.AlizeonTools.draftPDF({kind:x.kind,label:x.label,company:cname(x.company_id),date:day(x.document_date),status:x.status,amount:x.amount_cents==null?'Non précisé':money(x.amount_cents),notes:x.notes});const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download='alizeon-brouillon-'+x.id+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status(err(e),true);}}else if(action==='export-data')exportData();else if(action==='logout')logout();
}
$('login-reset')?.addEventListener('click',async()=>{if(busy||!sb)return;const email=$('login-email').value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status('Saisissez votre adresse e-mail.',true,'login-status');return;}setBusy(true);try{const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:'https://alizeon.pages.dev/business.html?activation=1'});if(r.error)throw r.error;status('Si un compte existe, un lien de réinitialisation vous sera envoyé. Revenez ensuite dans Studio.',false,'login-status');}catch{status('Envoi non confirmé. Réessayez plus tard.',true,'login-status');}finally{setBusy(false);}});
loginForm.addEventListener('submit',async e=>{e.preventDefault();if(busy||!sb)return;setBusy(true);status('Connexion…',false,'login-status');const token=++epoch;try{const r=await sb.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});$('login-password').value='';if(r.error)throw Error('Connexion impossible. Vérifiez vos identifiants.');if(token===epoch)await enter();}catch(e){if(token===epoch){status(err(e),true,'login-status');setBusy(false);}}});
nav.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
$('live-refresh').addEventListener('click',refresh);$('live-logout').addEventListener('click',logout);
content.addEventListener('click',act);dc.addEventListener('click',act);
content.addEventListener('input',e=>{if(e.target.id==='live-search'&&!busy){search=e.target.value;visibleLimit=40;render();const i=$('live-search');i?.focus();}});
content.addEventListener('change',e=>{if(e.target.id==='live-filter'&&!busy){filter=e.target.value;visibleLimit=40;render();}});
dc.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='live-form'||!edit||busy||!e.target.reportValidity())return;const {k,id}=edit,raw=Object.fromEntries(new FormData(e.target));mutation(()=>save(k,id,raw),'Fiche enregistrée dans Supabase.',true);});
content.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='live-settings'||busy)return;const raw=Object.fromEntries(new FormData(e.target));mutation(()=>save('settings',1,raw),'Paramètres enregistrés.');});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
if(!globalThis.supabase?.createClient){status('Bibliothèque de connexion indisponible. Actualisez en ligne.',true,'login-status');$('login-submit').disabled=true;globalThis.AlizeonUX?.finish();return;}
sb=globalThis.supabase.createClient('https://cwahvlahpfnpdkxwptju.supabase.co','sb_publishable_BkOw4KC3S2G7gSWMxxuqow_StIMkYlT',{auth:{storage:sessionStorage,storageKey:'alizeon-studio-live-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT')lock('Vous êtes déconnecté.');else if((user||pendingUserId)&&session?.user?.id!==(user?.id||pendingUserId))lock('Session modifiée. Reconnectez-vous.',true);});
(async()=>{try{const session=result(await sb.auth.getSession()).session;if(session)await enter();}catch{lock('Session indisponible. Reconnectez-vous.',true);}finally{globalThis.AlizeonUX?.finish();}})();
})();