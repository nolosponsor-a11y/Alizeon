'use strict';
(function(root){
const LIMIT=600000, keys=['home','requests','planning','catalog','contacts','resources','tasks','ledger','site'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const fail=s=>{throw Error(s)};
function exact(x,allowed){if(!obj(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail('Champs inconnus ou format invalide.');}
function str(x,max,min=0){if(typeof x!=='string'||x.length>max||x.trim().length<min||x.includes('\0'))fail('Texte invalide ou trop long.');return x;}
function target(x,slug){if(x!==slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x))fail('Ce fichier ne cible pas cette entreprise.');}
function config(x){
 exact(x,['title','intro','theme','labels','hidden','order']);
 const labels={},hidden=x.hidden??[],order=x.order??[];
 if(!obj(x.labels??{})||!Array.isArray(hidden)||!Array.isArray(order)||hidden.length>keys.length||order.length>keys.length)fail('Configuration Business invalide.');
 for(const [k,v] of Object.entries(x.labels??{})){if(!keys.includes(k))fail('Rubrique inconnue.');labels[k]=str(v,60,1).trim();}
 for(const arr of [hidden,order])if(new Set(arr).size!==arr.length||arr.some(k=>!keys.includes(k)))fail('Rubrique inconnue ou doublon.');
 if(hidden.includes('home')||hidden.includes('site'))fail('Accueil et Mon site doivent rester visibles.');
 const theme=x.theme??'auto';if(!['auto','default','auto_blue','rental','beauty','artisan','food','sport'].includes(theme))fail('Thème inconnu.');
 return {title:str(x.title??'',100).trim(),intro:str(x.intro??'',500).trim(),theme,labels,hidden:[...hidden],order:[...order]};
}
function site(x){
 exact(x,['title','html','css']);
 const title=str(x.title,150,1).trim(),html=str(x.html,480000,1),css=str(x.css,60000);
 if(/[<]/.test(css)||/@import\b/i.test(css))fail('CSS non autonome : import externe ou balise interdite.');
 if(new TextEncoder().encode(JSON.stringify({title,html,css})).length>LIMIT)fail('Site trop volumineux (600 Ko maximum).');
 return {title,html,css};
}
function parse(raw,slug,kind){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>LIMIT+10000)fail('Fichier trop volumineux.');
 let x;try{x=JSON.parse(raw)}catch{fail('JSON illisible.');}
 exact(x,['format','schema','company','site','business']);
 if(x.format!==kind||x.schema!==1)fail('Format ou version incompatible.');
 target(x.company,slug);
 if(kind==='alizeon-site'){if(Object.hasOwn(x,'business'))fail('Un site ne peut pas modifier Business.');return site(x.site);}
 if(kind==='alizeon-business'){if(Object.hasOwn(x,'site'))fail('Une configuration ne peut pas modifier le site.');return config(x.business);}
 fail('Type de fichier inconnu.');
}
const tags=new Set('article aside section header footer main nav div span p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd figure figcaption img a strong em b i small br hr blockquote table caption thead tbody tfoot tr th td address details summary'.split(' '));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeHtml(html,doc){
 const template=doc.createElement('template');template.innerHTML=html;let count=0;
 function walk(n,depth){
  if(depth>32||++count>4000)fail('Document trop complexe.');
  if(n.nodeType===3)return esc(n.textContent);
  if(n.nodeType===8)return '';
  if(n.nodeType!==1||n.namespaceURI!=='http://www.w3.org/1999/xhtml'||!tags.has(n.localName))fail('Balise interdite : '+n.nodeName);
  const t=n.localName,attrs=[];
  for(const a of n.attributes){
   const k=a.name,v=a.value;
   if(['class','id','title','lang','dir','aria-label','aria-hidden','role'].includes(k))str(v,300);
   else if(k==='href'&&t==='a'){if(!/^#[a-zA-Z0-9_-]+$/.test(v))fail('Seuls les liens internes sont autorisés dans le site importé.');}
   else if(k==='src'&&t==='img'){if(v.length>350000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))fail('Image intégrée JPEG, PNG ou WebP requise.');}
   else if(k==='alt'&&t==='img')str(v,300);
   else if(['width','height','colspan','rowspan'].includes(k)&&/^[1-9][0-9]{0,3}$/.test(v)){}
   else if(k==='open'&&t==='details'&&v===''){}
   else fail('Attribut interdit : '+k);
   attrs.push(' '+k+'="'+esc(v)+'"');
  }
  if(t==='img'&&!n.hasAttribute('alt'))fail('Chaque image doit avoir un texte alternatif.');
  return '<'+t+attrs.join('')+'>'+(['img','br','hr'].includes(t)?'':Array.from(n.childNodes,x=>walk(x,depth+1)).join('')+'</'+t+'>');
 }
 return Array.from(template.content.childNodes,n=>walk(n,0)).join('');
}
function documentFor(value,doc){
 const p=site(value),html=safeHtml(p.html,doc);
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'; object-src \'none\'; connect-src \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.title)+'</title><style>body{margin:0;overflow-wrap:anywhere}img{max-width:100%;height:auto}'+p.css+'</style></head><body>'+html+'</body></html>';
}
function frame(value,doc){
 const f=doc.createElement('iframe');f.setAttribute('sandbox','');f.setAttribute('referrerpolicy','no-referrer');f.title=value.title;f.srcdoc=documentFor(value,doc);f.className='custom-site-frame';return f;
}
function visible(configValue,allowed){const c=config(configValue??{});return [...c.order,...keys.filter(k=>!c.order.includes(k))].filter(k=>allowed(k)&&!c.hidden.includes(k));}
async function readFile(file,slug,kind){
 if(!file||file.size<1||file.size>LIMIT+10000)fail('Fichier Alizéon de 610 Ko maximum requis.');
 return parse(await file.text(),slug,kind);
}
root.AlizeonPackages={parse,site,config,visible,documentFor,frame,readFile,keys};
})(globalThis);
