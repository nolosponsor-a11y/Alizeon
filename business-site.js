'use strict';
(function(){
const P=globalThis.AlizeonPackages;
const A=globalThis.AB,{$,result,money}=A,params=new URLSearchParams(location.search),slug=params.get('site')||'',preview=params.get('preview')||'';
const setStatus=(s,error=false)=>A.status(s,error,'site-status');
let sb=null,submitting=false,previewEpoch=0,previewUser=null;
function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;}
function lockPreview(){
 previewEpoch++;previewUser=null;
 $('custom-site').replaceChildren();$('custom-site').hidden=true;$('site-view').hidden=true;$('site-form').hidden=true;$('public-contact').hidden=true;
 for(const id of ['site-title','site-description','site-about-text','site-hours-text','site-practical-text','public-eyebrow','public-cta'])$(id).textContent='';
 for(const id of ['site-services','site-links'])$(id).replaceChildren();
 for(const id of ['site-logo','site-hero-image']){$(id).hidden=true;$(id).removeAttribute('src');}
 $('public-brand').textContent='Site professionnel';document.title='Aperçu privé — Alizéon';
 setStatus('Session terminée. Reconnectez-vous depuis le Studio privé.',true);
}
async function previewIdentity(token){
 const u=await A.user(sb);if(token!==previewEpoch||previewUser&&previewUser!==u.id)throw Error('Session modifiée.');
 previewUser=u.id;if(!await A.isAdmin(sb,u)||token!==previewEpoch)throw Error('Aperçu administrateur uniquement.');
 return u;
}
async function init(){
 if(!preview&&(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>100)){setStatus('Site introuvable.',true);return;}
 try{let s;if(preview){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(preview))throw Error('Aperçu invalide.');sb=A.client('alizeon-studio-live-auth-v1');const token=previewEpoch;sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||previewUser&&session?.user?.id!==previewUser)lockPreview();});const u=await previewIdentity(token);const [d,c,items]=await Promise.all([sb.from('business_site_settings').select('headline,description,configuration,custom_site').eq('company_id',preview).maybeSingle(),sb.from('companies').select('name,business_plan').eq('id',preview).maybeSingle(),sb.from('business_catalog').select('name,price_cents,duration_minutes').eq('company_id',preview).eq('active',true).order('name').limit(100)]);if((await previewIdentity(token)).id!==u.id||token!==previewEpoch)return;const dr=result(d),co=result(c);if(!dr||!co)throw Error('Brouillon introuvable.');const cfg=dr.configuration||{};s={...cfg,custom_site:dr.custom_site,title:dr.headline,description:dr.description,services:result(items),inquiries_enabled:co.business_plan!=='Essentiel'};}else{sb=A.anonymous();s=result(await sb.from('business_public_sites').select('slug,title,description,contact_email,contact_phone,theme,services,published,inquiries_enabled,layout,eyebrow,cta_label,about_text,hours_text,practical_text,logo_image,hero_image,custom_site').eq('slug',slug).eq('published',true).maybeSingle());}
 if(!s){setStatus('Ce site n’est pas publié ou n’est plus disponible.',true);return;}
 $('site-title').textContent=s.title;$('public-brand').textContent=s.title;for(const [id,key,max] of [['site-logo','logo_image',40000],['site-hero-image','hero_image',180000]]){const el=$(id);if(globalThis.AlizeonTools.validImage(s[key],max)){el.src=s[key];el.hidden=false;el.addEventListener('error',()=>{el.hidden=true;el.removeAttribute('src')},{once:true});}}$('public-contact').hidden=false;$('public-eyebrow').textContent=s.eyebrow||'SITE PROFESSIONNEL';$('public-cta').textContent=(s.cta_label||'Nous contacter')+' ↗';if(['classic','editorial','showcase','compact'].includes(s.layout))document.body.dataset.layout=s.layout;$('site-description').textContent=s.description||'';for(const [id,key] of [['site-about','about_text'],['site-hours','hours_text'],['site-practical','practical_text']]){const value=typeof s[key]==='string'?s[key].trim():'';$(id).hidden=!value;$(id+'-text').textContent=value;}document.title=s.title+' — Site professionnel';if(['forest','rose','ocean','sand'].includes(s.theme))document.body.dataset.theme=s.theme;
 for(const x of Array.isArray(s.services)?s.services.slice(0,100):[]){if(typeof x.name!=='string'||!Number.isInteger(x.price_cents)||x.price_cents<0)continue;const a=node('article');a.className='panel';a.append(node('h3',x.name),node('p',money(x.price_cents)+(Number.isInteger(x.duration_minutes)&&x.duration_minutes>0?' · '+x.duration_minutes+' min':'')));$('site-services').append(a);}
 if(!$('site-services').children.length)$('site-services').append(node('p','Contactez l’entreprise pour connaître ses prestations.'));
 if(typeof s.contact_email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.contact_email)){const a=node('a','Envoyer un e-mail');a.href='mailto:'+encodeURIComponent(s.contact_email).replace(/%40/g,'@');$('site-links').append(a);}
 if(typeof s.contact_phone==='string'&&/^[+0-9 ()-]{5,40}$/.test(s.contact_phone)){const a=node('a','Appeler '+s.contact_phone);a.href='tel:'+s.contact_phone.replace(/[ ()-]/g,'');$('site-links').append(a);}
 if(!$('site-links').children.length&&!s.inquiries_enabled)$('site-links').append(node('p','Coordonnées à venir.'));
 if(!s.inquiries_enabled){const select=$('site-form').querySelector('select[name="kind"]');select.replaceChildren();const opt=node('option','Information');opt.value='other';select.append(opt);}$('site-form').hidden=!!preview;if(s.custom_site){const frame=P.frame(s.custom_site,document);$('custom-site').append(frame);$('custom-site').hidden=false;document.body.dataset.customSite='true';document.title=s.custom_site.title+' — Site professionnel';}$('site-view').hidden=false;setStatus(preview?'Aperçu privé · le formulaire est désactivé.':'');if(preview){const back=node('a','← Retour au Studio');back.href='business-admin.html?company='+encodeURIComponent(preview);$('site-status').append(node('p','Seuls les administrateurs autorisés peuvent voir ce brouillon.'),back);}
 }catch{if(preview){lockPreview();setStatus('Aperçu inaccessible. Connectez-vous depuis le Studio privé.',true);}else setStatus('Site temporairement indisponible.',true);}}
$('site-form').addEventListener('submit',async e=>{e.preventDefault();if(submitting||!sb||$('site-form').hidden)return;const f=e.target,x=Object.fromEntries(new FormData(f));submitting=true;f.querySelector('button').disabled=true;A.status('Envoi…',false,'site-form-status');try{const r=await sb.functions.invoke('business-inquiry',{body:{slug,name:x.name,email:x.email,kind:x.kind,message:x.message,website:x.website,consent:x.consent==='on'}});if(r.error||!r.data?.ok)throw Error('Demande non confirmée. Contactez l’entreprise ou réessayez plus tard.');f.reset();A.status('Demande transmise à l’entreprise. Elle n’est pas encore confirmée.',false,'site-form-status');}catch(e){A.status(e.message,true,'site-form-status');}finally{submitting=false;f.querySelector('button').disabled=false;}});
init();
})();