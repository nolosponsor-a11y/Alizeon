'use strict';
(function(){
const M=globalThis.AlizeonStudio,$=id=>document.getElementById(id);
let s=M.create(),tab='home',filter='Tous',search='',editing=null;
const nav=$('studio-nav'),content=$('studio-content'),dialog=$('studio-dialog'),dc=$('dialog-content'),msg=$('studio-message');
const tabs=[['home','Vue générale','⌂'],['prospects','Prospects','◎'],['clients','Mes clients','♙'],['sites','Mes sites','▣'],['subscriptions','Abonnements','↻'],['finance','Finances','€'],['planning','Planning','▦'],['support','Assistance','✉'],['documents','Documents','▤'],['settings','Paramètres','⚙']];
const labels={prospects:'Prospects',clients:'Mes clients',sites:'Mes sites',subscriptions:'Abonnements',finance:'Finances',planning:'Planning',support:'Assistance',documents:'Documents'};
const singular={prospects:'un prospect',clients:'un client',sites:'un site',subscriptions:'un abonnement',finance:'une opération',planning:'un rendez-vous',support:'une demande',documents:'un document'};
const desc={prospects:'Suivez vos échanges et transformez les opportunités en clients.',clients:'Retrouvez les fiches de vos entreprises clientes et leurs informations.',sites:'Pilotez les étapes de conception, de validation et de mise en ligne.',subscriptions:'Suivez les formules, les échéances et les statuts des abonnements.',finance:'Retrouvez les recettes et dépenses fictives, séparées des revenus prévus.',planning:'Organisez vos rendez-vous, validations et livraisons.',support:'Suivez les demandes de modifications et les signalements.',documents:'Préparez des exemples de devis, contrats et factures non officiels.'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=M.money,day=d=>d?d.split('-').reverse().join('/'):'—';
const cname=id=>M.get(s,'clients',id)?.name||'Alizéon / interne';
const btn=(label,action,id='',primary=false,disabled=false)=>'<button type="button" class="'+(primary?'primary':'mini')+'" data-action="'+action+'" data-id="'+esc(id)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
const heading=(title,desc,action='')=>'<div class="heading"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'+action+'</div>';
const tag=t=>'<span class="tag '+(['Actif','En ligne','Terminé','Résolu','Prêt','Converti','Recette'].includes(t)?'good':['Perdu','Résilié','Archivé','Dépense'].includes(t)?'muted':['Suspendu'].includes(t)?'bad':'warn')+'">'+esc(t)+'</span>';
const kpi=(title,value,note='')=>'<div class="kpi"><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong><span>'+esc(note)+'</span></div>';
const panel=(title,body)=>'<section class="panel"><h2>'+esc(title)+'</h2>'+body+'</section>';
const empty=t=>'<div class="empty">'+esc(t)+'</div>';
const inline=(title,detail,side='')=>'<div class="inline-row"><div><strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p></div>'+side+'</div>';
function notify(t,error=false){msg.textContent=t;msg.className=error?'error':'';}
function go(t){if(!tabs.some(x=>x[0]===t))return;tab=t;search='';filter='Tous';notify('');render();window.scrollTo(0,0);}
function renderNav(){nav.innerHTML=tabs.map(([id,label,icon])=>'<button type="button" data-tab="'+id+'"'+(id===tab?' aria-current="page"':'')+'><span aria-hidden="true" class="nav-symbol">'+icon+'</span>'+esc(label)+'</button>').join('');}
function dashboard(){
const v=M.stats(s),progress=Math.min(100,Math.round(v.clients/s.settings.goal*100));
const plans=Object.keys(M.plans).map(p=>{const n=s.subscriptions.filter(x=>x.plan===p&&x.status==='Actif').length;return '<div class="bar-row"><span>'+esc(p)+' · '+n+'</span><strong>'+money(n*M.plans[p].monthly)+'</strong></div><div class="track"><span style="width:'+(v.mrr?100*n*M.plans[p].monthly/v.mrr:0)+'%"></span></div>';}).join('');
const next=s.planning.filter(x=>x.status!=='Terminé').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,4);
const due=s.subscriptions.filter(x=>x.status==='Actif').sort((a,b)=>a.next.localeCompare(b.next)).slice(0,4);
const pending=s.support.filter(x=>x.status!=='Résolu').slice(0,3);
return heading('Vue générale','Bienvenue dans votre espace de pilotage. Tous les chiffres ci-dessous sont fictifs.',btn('Ajouter un prospect','add-prospect','',true))+
'<div class="kpis">'+kpi('Clients actifs',v.clients,'Objectif : '+s.settings.goal)+kpi('Revenus mensuels prévus',money(v.mrr),'Abonnements actifs, hors création')+kpi('Prospects ouverts',v.prospects,'À convertir')+kpi('Sites en préparation',v.building,'Création et validation')+'</div>'+
'<div class="split">'+panel('Abonnements actifs','<p class="sub">'+v.subscriptions+' abonnements · '+money(v.mrr)+'/mois prévus</p>'+plans+'<div class="goal-line"><div class="bar-row"><span>Objectif clients</span><strong>'+v.clients+'/'+s.settings.goal+'</strong></div><div class="track"><span style="width:'+progress+'%"></span></div></div>')+
panel('Finances du mois','<p class="sub">Encaissements et dépenses saisis, avant cotisations et impôts.</p>'+inline('Recettes',s.date.slice(0,7),'<strong>'+money(v.income)+'</strong>')+inline('Dépenses','Ce mois-ci','<strong>'+money(v.expense)+'</strong>')+inline('Solde fictif','Recettes − dépenses','<strong>'+money(v.balance)+'</strong>')+btn('Voir les finances','go','finance'))+
panel('Prochains rendez-vous',(next.map(x=>inline(x.label,day(x.date)+' · '+x.time+' · '+cname(x.client),tag(x.status))).join('')||empty('Aucun rendez-vous'))+btn('Ouvrir le planning','go','planning'))+
panel('Échéances abonnements',(due.map(x=>inline(cname(x.client),day(x.next)+' · '+x.plan,tag(x.next<=s.date?'À encaisser':'À venir'))).join('')||empty('Aucun abonnement'))+btn('Gérer les abonnements','go','subscriptions'))+
panel('Assistance',(pending.map(x=>inline(x.label,cname(x.client),tag(x.status))).join('')||empty('Aucune demande ouverte'))+btn('Voir les demandes','go','support'))+
panel('Accès rapides','<div class="form-actions">'+btn('Mes sites','go','sites')+btn('Mes clients','go','clients')+btn('Documents','go','documents')+'</div><p class="help">Le prototype ne publie pas de nouveaux sites et ne transmet aucune donnée.</p>')+'</div>';
}
function record(k,x){
let title='',detail='',extra='',state=x.status,actions=btn('Modifier','edit',x.id);
switch(k){
case 'prospects':title=x.name;detail=x.sector+' · '+x.contact+' · Relance '+day(x.next);extra=x.notes;if(x.status==='Converti'){actions=btn('Voir mes clients','go','clients');extra='Client lié : '+cname(x.client);}else if(x.status!=='Perdu')actions+=btn('Convertir en client','convert',x.id,true);break;
case 'clients':title=x.name;detail=x.sector+' · '+x.contact;extra=x.email+' · '+s.sites.filter(y=>y.client===x.id).length+' site(s) · '+s.subscriptions.filter(y=>y.client===x.id&&y.status==='Actif').length+' abonnement actif';break;
case 'sites':title=x.name;detail=cname(x.client)+' · '+x.sector+' · Échéance '+day(x.due);extra=x.notes;if(M.demos[x.sector])actions+='<a class="mini" href="'+M.demos[x.sector]+'" target="_blank" rel="noopener">Démo client ↗</a><a class="mini" href="'+M.demos[x.sector]+'?vue=entreprise" target="_blank" rel="noopener">Démo entreprise ↗</a>';break;
case 'subscriptions':title=cname(x.client)+' · '+x.plan;detail='Échéance '+day(x.next)+' · Sans engagement';extra=money(M.plans[x.plan].monthly)+'/mois · Création '+money(M.plans[x.plan].setup)+(x.status==='Actif'&&x.next<=s.date?' · Échéance à encaisser':'');if(x.status==='Actif')actions+=btn('Encaisser (test)','charge',x.id,true,x.next>s.date);break;
case 'finance':title=x.label;detail=day(x.date)+' · '+cname(x.client);state=x.type;extra=(x.type==='Dépense'?'− ':'+ ')+money(x.amount);if(x.source==='subscription')actions='<span class="help">Lié à un abonnement</span>';break;
case 'planning':title=x.label;detail=day(x.date)+' · '+x.time+' · '+cname(x.client);extra=x.notes;if(x.status!=='Terminé')actions+=btn('Terminer','complete',x.id,true);break;
case 'support':title=x.label;detail=cname(x.client)+' · '+day(x.date)+' · Priorité '+x.priority;extra=x.notes;if(x.status!=='Résolu')actions+=btn('Résoudre','resolve',x.id,true);break;
case 'documents':title=x.type+' · '+x.label;detail=cname(x.client)+' · '+day(x.date);extra=money(x.amount)+' · Document fictif';actions+=btn('Prévisualiser','preview',x.id,true);break;
}
return '<article class="record"><div>'+tag(state)+'<h3>'+esc(title)+'</h3><p>'+esc(detail)+'</p><small'+(k==='finance'?' class="amount"':'')+'>'+esc(extra)+'</small></div><div class="actions">'+actions+'</div></article>';
}
function list(k){
let data=s[k].filter(x=>(filter==='Tous'||(x.status||x.type)===filter)&&(!search||[...Object.values(x),cname(x.client)].join(' ').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))));
if(k==='planning')data.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));else if(k==='finance')data.sort((a,b)=>b.date.localeCompare(a.date));else data.reverse();
let html=heading(labels[k],desc[k],btn('Ajouter '+singular[k],'add','',true));
if(k==='finance'){const v=M.stats(s);html+='<div class="kpis">'+kpi('Recettes du mois',money(v.income))+kpi('Dépenses du mois',money(v.expense))+kpi('Solde du mois',money(v.balance))+kpi('Mensuel prévu',money(v.mrr))+'</div><p class="finance-note">Ces montants ne sont pas un bénéfice net, ni une comptabilité officielle. Les abonnements prévus ne sont pas des encaissements.</p>';}
if(k==='subscriptions')html+='<div class="kpis">'+kpi('Abonnements actifs',M.stats(s).subscriptions)+kpi('Revenus mensuels prévus',money(M.stats(s).mrr))+kpi('À encaisser',s.subscriptions.filter(x=>x.status==='Actif'&&x.next<=s.date).length)+'</div>';
html+='<div class="toolbar"><label>Rechercher<input id="studio-search" type="search" placeholder="Nom, entreprise…" value="'+esc(search)+'"></label><label>Filtrer<select id="studio-filter">'+['Tous',...M.status[k]].map(x=>'<option'+(x===filter?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label><span class="help">'+data.length+' résultat(s)</span></div>';
if(k==='planning'&&data.length){for(const d of [...new Set(data.map(x=>x.date))])html+='<section class="day-group"><h2>'+esc(new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')))+'</h2><div class="records">'+data.filter(x=>x.date===d).map(x=>record(k,x)).join('')+'</div></section>';}
else html+='<div class="records">'+(data.map(x=>record(k,x)).join('')||empty('Aucune fiche pour cette sélection.'))+'</div>';
return html;
}
function field(name,label,value='',type='text',opts={}){const required=opts.required!==false?' required':'',extra=opts.extra||'';return '<label'+(opts.wide?' class="wide"':'')+'>'+esc(label)+(type==='textarea'?'<textarea name="'+name+'" maxlength="1000"'+required+'>'+esc(value)+'</textarea>':type==='select'?'<select name="'+name+'"'+required+'>'+opts.options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return '<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select>':'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+required+' '+extra+(type==='text'?' maxlength="120"':'')+'>')+'</label>';}
const clientOptions=optional=>[...(optional?[['','Alizéon / interne']]:[['','Choisir un client']]),...s.clients.map(x=>[x.id,x.name])];
const fieldDefs=(k,x={})=>{
const f=(n,l,type='text',opts={})=>field(n,l,x[n]??opts.default??'',type,opts);
const st=()=>f('status','Statut','select',{options:k==='prospects'?M.status[k].filter(v=>v!=='Converti'):M.status[k],default:M.status[k][0]});
const client=(optional=false)=>f('client','Client fictif','select',{options:clientOptions(optional),required:!optional});
const sector=()=>f('sector','Secteur','select',{options:M.sectors,default:M.sectors[0]});
const date=(name,label,defaultDate=s.date)=>f(name,label,'date',{default:defaultDate});
const notes=()=>f('notes','Notes fictives','textarea',{required:false,wide:true});
const contact=()=>f('contact','Contact fictif','text',{required:false})+f('email','E-mail fictif @example.invalid','email',{required:false,extra:'maxlength="120" placeholder="contact@example.invalid"'});
const amount=()=>field('amount','Montant (€)',x.amount!==undefined?(x.amount/100).toFixed(2):'','number',{extra:'min="'+(k==='documents'?0:.01)+'" max="1000000" step="0.01"'});
switch(k){
case 'prospects':return f('name','Entreprise fictive')+sector()+contact()+st()+date('next','Prochaine relance',M.shift(s.date,1))+notes();
case 'clients':return f('name','Entreprise fictive')+sector()+contact()+st()+notes();
case 'sites':return client()+f('name','Nom du site')+sector()+st()+date('due','Échéance',M.shift(s.date,7))+notes();
case 'subscriptions':return client()+f('plan','Formule','select',{options:Object.keys(M.plans).map(p=>[p,p+' · '+money(M.plans[p].monthly)+'/mois']),default:'Pro'})+st()+date('next','Prochaine échéance')+notes();
case 'finance':return f('label','Libellé')+f('type','Type','select',{options:M.status.finance,default:'Recette'})+amount()+date('date','Date')+client(true)+notes();
case 'planning':return f('label','Rendez-vous / tâche')+client(true)+date('date','Date',M.shift(s.date,1))+f('time','Heure','time',{default:'09:00'})+st()+notes();
case 'support':return f('label','Objet')+client()+st()+f('priority','Priorité','select',{options:['Normale','Haute'],default:'Normale'})+date('date','Date')+notes();
case 'documents':return f('label','Objet')+client()+f('type','Type','select',{options:['Devis','Contrat','Facture'],default:'Devis'})+st()+amount()+date('date','Date')+notes();
}
};
function openEdit(k,id=''){if(!labels[k])return;const x=id?M.get(s,k,id):{};if(!x)return;editing={k,id};dc.innerHTML='<div class="dialog-top"><h2>'+esc(id?'Modifier la fiche':'Ajouter '+singular[k])+'</h2>'+btn('Fermer','close')+'</div><p class="help">Utilisez uniquement des informations inventées. Aucune donnée n’est envoyée.</p><form id="studio-form"><div class="form-grid">'+fieldDefs(k,x)+'</div><p id="form-error" class="form-error" role="alert"></p><div class="form-actions">'+btn('Annuler','close')+'<button type="submit" class="primary">Enregistrer</button></div></form>';dialog.showModal();}
function settingsPage(){return heading('Paramètres','Configurez votre espace de démonstration et vos objectifs.')+'<section class="panel settings-panel"><h2>Mon espace</h2><form id="settings-form"><div class="form-grid">'+field('name','Nom du studio',s.settings.name)+field('owner','Nom fictif de l’administrateur',s.settings.owner)+field('goal','Objectif de clients',s.settings.goal,'number',{extra:'min="1" max="10000" step="1"'})+field('notes','Notes et objectifs',s.settings.notes,'textarea',{required:false,wide:true})+'</div><div class="form-actions"><button type="submit" class="primary">Enregistrer</button></div></form></section><section class="panel settings-panel" style="margin-top:15px"><h2>Données de simulation</h2><p class="help">Le prototype est public et ne dispose pas d’une connexion sécurisée. N’y saisissez aucune information réelle. Les modifications disparaissent au rechargement.</p><div class="form-actions">'+btn('Restaurer les exemples','reset')+btn('Tester avec un espace vide','blank')+'</div></section>';}
function render(){renderNav();$('workspace-name').textContent=s.settings.name;content.innerHTML=tab==='home'?dashboard():tab==='settings'?settingsPage():list(tab);}
function rerenderSearch(){const old=$('studio-search'),pos=old?.selectionStart;render();const e=$('studio-search');if(e){e.focus();try{e.setSelectionRange(pos,pos);}catch{}}}
function after(r,success){notify(r.ok?success:r.error,!r.ok);if(r.ok)render();}
function reset(examples){if(!window.confirm('Réinitialiser cet espace fictif ? Vos modifications de test seront perdues.'))return;s=M.create(new Date(),examples);go('home');notify(examples?'Exemples restaurés.':'Espace de test vide prêt.');}
function preview(id){const t=M.documentText(s,id);if(!t)return;editing=null;dc.innerHTML='<div class="dialog-top"><h2>Document fictif</h2>'+btn('Fermer','close')+'</div><pre class="doc-preview">'+esc(t)+'</pre><p class="help">Aucune valeur juridique ou comptable.</p><div class="form-actions">'+btn('Télécharger le texte de test','download',id,true)+'</div>';dialog.showModal();}
function download(id){const t=M.documentText(s,id);if(!t)return;const url=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Alizeon-DEMO-'+id+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
nav.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
$('reset-studio').addEventListener('click',()=>reset(true));
content.addEventListener('input',e=>{if(e.target.id==='studio-search'){search=e.target.value;rerenderSearch();}});
content.addEventListener('change',e=>{if(e.target.id==='studio-filter'){filter=e.target.value;render();}});
function actions(e){const b=e.target.closest('button[data-action]');if(!b)return;const {action,id}=b.dataset;
switch(action){
case 'go':go(id);break;case 'add-prospect':openEdit('prospects');break;case 'add':openEdit(tab);break;case 'edit':openEdit(tab,id);break;
case 'convert':if(window.confirm('Créer une fiche client fictive à partir de ce prospect ?'))after(M.convert(s,id),'Prospect converti. La fiche est disponible dans Mes clients.');break;
case 'charge':if(window.confirm('Simuler l’encaissement de cette échéance ? Aucun paiement réel.'))after(M.charge(s,id),'Encaissement fictif enregistré. Échéance suivante mise à jour.');break;
case 'complete':case 'resolve':{const k=action==='complete'?'planning':'support',x=M.get(s,k,id);if(x)after(M.save(s,k,id,{...x,status:k==='planning'?'Terminé':'Résolu'}),'Statut mis à jour.');break;}
case 'preview':preview(id);break;case 'download':download(id);break;case 'close':dialog.close();break;case 'reset':reset(true);break;case 'blank':reset(false);break;
}}
content.addEventListener('click',actions);dc.addEventListener('click',actions);
content.addEventListener('submit',e=>{if(e.target.id!=='settings-form')return;e.preventDefault();after(M.settings(s,Object.fromEntries(new FormData(e.target))),'Paramètres enregistrés.');});
dc.addEventListener('submit',e=>{if(e.target.id!=='studio-form'||!editing)return;e.preventDefault();if(!e.target.reportValidity())return;const raw=Object.fromEntries(new FormData(e.target));if('amount'in raw){const amount=Number(raw.amount);raw.amount=raw.amount.trim()!==''&&Number.isFinite(amount)?Math.round(amount*100):NaN;}const r=M.save(s,editing.k,editing.id,raw);if(!r.ok){$('form-error').textContent=r.error;return;}dialog.close();if(tab==='home')go(editing.k);else render();notify('Fiche fictive enregistrée.');editing=null;});
render();
})();