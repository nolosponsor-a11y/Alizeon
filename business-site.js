'use strict';
(function(){
const A=globalThis.AB,{$,result,money}=A,slug=new URLSearchParams(location.search).get('site')||'';
const setStatus=(s,error=false)=>A.status(s,error,'site-status');
let sb=null,submitting=false;
function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;}
async function init(){
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>100){setStatus('Site introuvable.',true);return;}
 try{sb=A.anonymous();const s=result(await sb.from('business_public_sites').select('slug,title,description,contact_email,contact_phone,theme,services,published,inquiries_enabled,layout,eyebrow,cta_label').eq('slug',slug).eq('published',true).maybeSingle());
 if(!s){setStatus('Ce site n’est pas publié ou n’est plus disponible.',true);return;}
 $('site-title').textContent=s.title;$('public-brand').textContent=s.title;$('public-contact').hidden=false;$('public-eyebrow').textContent=s.eyebrow||'SITE PROFESSIONNEL';$('public-cta').textContent=(s.cta_label||'Nous contacter')+' ↗';if(['classic','editorial','showcase','compact'].includes(s.layout))document.body.dataset.layout=s.layout;$('site-description').textContent=s.description||'';document.title=s.title+' — Site professionnel';if(['forest','rose','ocean','sand'].includes(s.theme))document.body.dataset.theme=s.theme;
 for(const x of Array.isArray(s.services)?s.services.slice(0,100):[]){if(typeof x.name!=='string'||!Number.isInteger(x.price_cents)||x.price_cents<0)continue;const a=node('article');a.className='panel';a.append(node('h3',x.name),node('p',money(x.price_cents)+(Number.isInteger(x.duration_minutes)&&x.duration_minutes>0?' · '+x.duration_minutes+' min':'')));$('site-services').append(a);}
 if(!$('site-services').children.length)$('site-services').append(node('p','Contactez l’entreprise pour connaître ses prestations.'));
 if(typeof s.contact_email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.contact_email)){const a=node('a','Envoyer un e-mail');a.href='mailto:'+s.contact_email;$('site-links').append(a);}
 if(typeof s.contact_phone==='string'&&/^[+0-9 ()-]{5,40}$/.test(s.contact_phone)){const a=node('a','Appeler '+s.contact_phone);a.href='tel:'+s.contact_phone.replace(/[ ()-]/g,'');$('site-links').append(a);}
 if(!$('site-links').children.length&&!s.inquiries_enabled)$('site-links').append(node('p','Coordonnées à venir.'));
 if(!s.inquiries_enabled){const select=$('site-form').querySelector('select[name="kind"]');select.replaceChildren();const opt=node('option','Information');opt.value='other';select.append(opt);}$('site-form').hidden=false;$('site-view').hidden=false;setStatus('');
 }catch{setStatus('Site temporairement indisponible.',true);}}
$('site-form').addEventListener('submit',async e=>{e.preventDefault();if(submitting||!sb||$('site-form').hidden)return;const f=e.target,x=Object.fromEntries(new FormData(f));submitting=true;f.querySelector('button').disabled=true;A.status('Envoi…',false,'site-form-status');try{const r=await sb.functions.invoke('business-inquiry',{body:{slug,name:x.name,email:x.email,kind:x.kind,message:x.message,website:x.website,consent:x.consent==='on'}});if(r.error||!r.data?.ok)throw Error('Demande non confirmée. Contactez l’entreprise ou réessayez plus tard.');f.reset();A.status('Demande transmise à l’entreprise. Elle n’est pas encore confirmée.',false,'site-form-status');}catch(e){A.status(e.message,true,'site-form-status');}finally{submitting=false;f.querySelector('button').disabled=false;}});
init();
})();