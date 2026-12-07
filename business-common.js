'use strict';
(function(root){
const url='https://cwahvlahpfnpdkxwptju.supabase.co',key='sb_publishable_BkOw4KC3S2G7gSWMxxuqow_StIMkYlT';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const result=r=>{if(r.error)throw r.error;return r.data;};
// A transport failure is not proof that the database rolled back a write.
async function writeResult(request){
 let r;
 try{r=await request();}catch(e){const error=Error('Résultat de l’écriture non confirmé.');error.uncertainWrite=true;throw error;}
 if(!r||r.status===0||r.status>=500){const error=Error('Résultat de l’écriture non confirmé.');error.uncertainWrite=true;throw error;}
 return result(r);
}
// A revision predicate makes an update conditional on the displayed row.
async function updateVersioned(query,old,primary='id'){
 if(!Number.isSafeInteger(old?.row_version)||old.row_version<0)throw Error('Version de fiche indisponible. Fermez la fiche et actualisez.');
 const r=await writeResult(()=>query.eq('row_version',old.row_version).select(primary).maybeSingle());
 if(!r)throw Error('Fiche modifiée ou devenue inaccessible. Fermez la fiche, actualisez et vérifiez les changements avant de réessayer.');
 return r;
}
const money=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format((c||0)/100);
const date=d=>d?d.slice(0,10).split('-').reverse().join('/'):'—';
const localTime=t=>t?new Intl.DateTimeFormat('fr-FR',{timeZone:'Indian/Reunion',dateStyle:'short',timeStyle:'short'}).format(new Date(t)):'—';
const toLocal=t=>t?new Date(new Date(t).getTime()+4*3600000).toISOString().slice(0,16):'';
const today=()=>new Date(Date.now()+4*3600000).toISOString().slice(0,10);
function client(storageKey,activation=false){if(!root.supabase?.createClient)throw Error('Bibliothèque de connexion indisponible. Actualisez en ligne.');return root.supabase.createClient(url,key,{auth:{storage:sessionStorage,storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:activation}});}
function anonymous(){if(!root.supabase?.createClient)throw Error('Site indisponible.');return root.supabase.createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}
async function all(sb,table,col='id',company=null,columns='*'){
 const rows=[],cursor=table!=='company_members'&&(col==='id'||table==='studio_clients'&&col==='company_id')&&(columns==='*'||columns.split(',').map(x=>x.trim()).includes(col));let last;
 for(let start=0;;start+=300){
  let q=sb.from(table).select(columns);if(company)q=q.eq('company_id',company);q=q.order(col);if(table==='company_members')q=q.order('company_id');
  if(cursor&&last!==undefined)q=q.gt(col,last);
  const a=result(await q.range(cursor?0:start,cursor?299:start+299));if(!Array.isArray(a))throw Error('Réponse de la base invalide.');
  if(cursor){for(const row of a){const next=row?.[col];if(next==null||(last!==undefined&&next<=last))throw Error('Pagination incohérente.');last=next;}}
  rows.push(...a);if(a.length<300)return rows;
 }
}
async function postTestBilling(endpoint,token,body){
 if(!['stripe-test-company','stripe-test-studio'].includes(endpoint)||!token)throw Error('Requête de facturation invalide.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
 try{
  const r=await fetch(url+'/functions/v1/'+endpoint,{method:'POST',headers:{authorization:'Bearer '+token,apikey:key,'content-type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
  let d;try{d=await r.json();}catch{throw Error('Réponse de facturation illisible.');}
  if(!r.ok||d?.mode!=='test')throw Error(typeof d?.error==='string'&&d.error.length<=400?d.error:'Facturation test indisponible.');
  return d;
 }catch(e){if(controller.signal.aborted)throw Error('Délai de réponse dépassé.');throw e;}
 finally{clearTimeout(timer);}
}
const btn=(label,action,id='',primary=false,disabled=false)=>'<button type="button" class="'+(primary?'primary':'mini')+'" data-action="'+esc(action)+'" data-id="'+esc(id)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
const heading=(label,desc,action='')=>'<div class="heading"><div><h1>'+esc(label)+'</h1><p>'+esc(desc)+'</p></div>'+action+'</div>';
const tag=t=>'<span class="tag">'+esc(t)+'</span>';
const kpi=(n,v)=>'<div class="kpi"><small>'+esc(n)+'</small><strong>'+esc(v)+'</strong></div>';
const empty=t=>'<div class="empty">'+esc(t)+'</div>';
const panel=(t,body)=>'<section class="panel work-card"><h2>'+esc(t)+'</h2>'+body+'</section>';
const card=(t,body,actions='')=>'<article class="record"><div><h3>'+esc(t)+'</h3>'+body+'</div><div class="actions">'+actions+'</div></article>';
const info=t=>'<p class="work-info">'+esc(t)+'</p>';
function field(n,label,v='',type='text',o={}){
 const req=o.required===false?'':' required',extra=o.extra||'';
 return '<label'+(o.wide?' class="wide"':'')+'>'+esc(label)+(type==='select'?'<select name="'+n+'"'+req+'>'+o.options.map(a=>{const [key,label]=Array.isArray(a)?a:[a,a];return '<option value="'+esc(key)+'"'+(String(key)===String(v)?' selected':'')+'>'+esc(label)+'</option>';}).join('')+'</select>':type==='textarea'?'<textarea name="'+n+'"'+(/\bmaxlength=/.test(extra)?'':' maxlength="3000"')+req+' '+extra+'>'+esc(v)+'</textarea>':'<input type="'+type+'" name="'+n+'" value="'+esc(v)+'"'+req+' '+extra+(type==='text'&&!/maxlength=/.test(extra)?' maxlength="150"':'')+'>')+'</label>';
}
const form=(body,id='work-form',label='Enregistrer')=>'<form id="'+id+'" method="post" class="work-form"><div class="form-grid">'+body+'</div><p id="'+(id==='work-form'||id==='new-form'?'work-form-error':id+'-error')+'" role="alert" class="form-error"></p><div class="form-actions"><button class="primary" type="submit">'+esc(label)+'</button></div></form>';
const roles={owner:'Dirigeant',manager:'Responsable',staff:'Employé'};
const planRank={Essentiel:1,Pro:2,Premium:3};
const status=(text,error=false,id='work-status')=>{const el=$(id);if(el){el.textContent=text;el.classList.toggle('error',error);}};
async function user(sb){const u=result(await sb.auth.getUser()).user;if(!u||!u.email_confirmed_at||u.is_anonymous)throw Error('Compte non autorisé.');return u;}
async function isAdmin(sb,u){return !!result(await sb.from('studio_admins').select('user_id').eq('user_id',u.id).maybeSingle());}
function createShell(sb,load,render,clear,activation=false){
 let busy=false,epoch=0,active=false,accountId=null;
 const auth=$('auth-view'),work=$('work-view'),login=$('auth-form'),af=$('activation-form'),content=$('work-content'),dialog=$('work-dialog');
 function working(v){busy=v;content.classList.toggle('work-busy',v);for(const id of ['work-refresh','work-logout'])$(id).disabled=v;login.querySelector('button').disabled=v;af.querySelector('button').disabled=v;dialog.querySelectorAll('button').forEach(b=>b.disabled=v);}
 function lock(message='',error=false){epoch++;active=false;accountId=null;clear();content.replaceChildren();$('work-nav').replaceChildren();$('work-account').textContent='';if($('company-picker'))$('company-picker').replaceChildren();if(dialog.open)dialog.close();$('work-dialog-content').replaceChildren();auth.hidden=false;work.hidden=true;af.hidden=true;$('auth-password').value='';$('activation-password').value='';$('activation-confirm').value='';working(false);status(message,error,'auth-status');globalThis.AlizeonUX?.finish();}
 async function enter(){const token=++epoch;globalThis.AlizeonUX?.start();working(true);status('Vérification des droits…',false,'auth-status');try{const u=await user(sb);if(token!==epoch)return;accountId=u.id;await load(u,()=>token===epoch);if(token!==epoch)return;accountId=u.id;active=true;auth.hidden=true;work.hidden=false;$('work-account').textContent=u.email;render();status('Données chargées.');}catch(e){if(token===epoch){lock(e.message||'Accès impossible.',true);try{await sb.auth.signOut({scope:'local'});}catch{}}}finally{if(token===epoch)working(false);globalThis.AlizeonUX?.finish();}}
 async function run(fn,message='Modifications enregistrées.',reload=true,formError=false,mutation=true){if(busy||!active)return;const token=epoch;working(true);let committed=false;try{let u;try{u=await user(sb);}catch(e){if(token===epoch)lock('Session non vérifiée. Reconnectez-vous.',true);return;}if(token!==epoch)return;if(u.id!==accountId){lock('Session modifiée. Reconnectez-vous.',true);return;}const outcome=await fn(u,()=>token===epoch&&active&&u.id===accountId);if(outcome?.cancelled){if(token===epoch)status('Opération annulée.');return;}committed=true;if(token!==epoch)return;if(dialog.open)dialog.close();if(reload)await load(u,()=>token===epoch);if(token!==epoch)return;render();status(message);}catch(e){if(token!==epoch)return;if(e?.uncertainWrite&&mutation){lock('Résultat de l’écriture non confirmé. Reconnectez-vous et vérifiez la fiche avant de réessayer.',true);}else if(committed){lock(mutation?'Enregistrement effectué mais actualisation impossible. Reconnectez-vous. Ne recréez pas la fiche avant vérification.':'Actualisation impossible. Reconnectez-vous.',true);}else if(formError&&dialog.open&&$('work-form-error'))$('work-form-error').textContent=e.message||'Erreur.';else status(e.message||'Erreur.',true);}finally{if(token===epoch)working(false);}}
 async function logout(){lock('Vous êtes déconnecté.');try{const r=await sb.auth.signOut({scope:'local'});if(r.error)status('Déconnexion distante non confirmée. Réessayez en ligne.',true,'auth-status');}catch{status('Déconnexion distante non confirmée.',true,'auth-status');}}
 login.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;working(true);const token=++epoch;try{const r=await sb.auth.signInWithPassword({email:$('auth-email').value.trim(),password:$('auth-password').value});$('auth-password').value='';if(r.error)throw Error('Connexion impossible. Vérifiez vos identifiants.');if(token===epoch)await enter();}catch(e){if(token===epoch){status(e.message,true,'auth-status');working(false);}}});
 $('auth-reset')?.addEventListener('click',async()=>{if(busy||activation)return;const email=$('auth-email').value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status('Saisissez votre adresse e-mail.',true,'auth-status');return;}working(true);try{const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:'https://alizeon.pages.dev/business.html?activation=1'});if(r.error)throw r.error;status('Si un compte existe, un lien vous sera envoyé.',false,'auth-status');}catch{status('Envoi non confirmé. Réessayez plus tard.',true,'auth-status');}finally{working(false);}});
 $('work-refresh').addEventListener('click',()=>run(async()=>{},'Données actualisées.',true,false,false));
 $('work-logout').addEventListener('click',logout);
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||accountId&&session?.user?.id!==accountId)lock('Session interrompue. Reconnectez-vous.');});
 async function init(){try{const s=result(await sb.auth.getSession()).session;if(activation){$('auth-title').textContent='Choisir votre mot de passe';if($('auth-reset'))$('auth-reset').hidden=true;$('auth-desc').textContent='Choisissez un mot de passe personnel unique pour votre compte Alizéon. Après validation, revenez à Business ou à Studio.';login.hidden=true;if(!s){status('Lien expiré ou invalide. Demandez une nouvelle invitation.',true,'auth-status');return;}const u=await user(sb);accountId=u.id;af.hidden=false;}else if(s)await enter();else if(new URLSearchParams(location.search).get('password')==='updated')status('Mot de passe enregistré. Connectez-vous à Business ou à Studio.',false,'auth-status');}catch(e){lock('Session indisponible. Reconnectez-vous.',true);}finally{globalThis.AlizeonUX?.finish();}}
 af.addEventListener('submit',async e=>{e.preventDefault();if(busy||!activation||af.hidden||!accountId)return;const token=epoch,p=$('activation-password').value,c=$('activation-confirm').value;if(p!==c||p.length<12){status('Les mots de passe doivent correspondre (12 caractères minimum).',true,'auth-status');return;}working(true);try{const u=await user(sb);if(token!==epoch)return;if(u.id!==accountId){lock('Session modifiée. Reconnectez-vous.',true);return;}result(await sb.auth.updateUser({password:p}));$('activation-password').value='';$('activation-confirm').value='';await sb.auth.signOut({scope:'local'});location.replace('business.html?password=updated');}catch(e){status(e.message||'Activation impossible. Contactez Alizéon.',true,'auth-status');working(false);}});
 return {init,run,logout,lock,busy:()=>busy,active:()=>active};
}
root.AB={url,key,esc,$,result,writeResult,updateVersioned,money,date,localTime,toLocal,today,client,anonymous,all,postTestBilling,btn,heading,tag,kpi,empty,panel,card,info,field,form,roles,planRank,status,user,isAdmin,createShell};
})(globalThis);