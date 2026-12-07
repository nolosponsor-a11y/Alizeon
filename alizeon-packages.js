'use strict';
(function(root){
const LIMIT=600000, keys=['home','requests','planning','catalog','contacts','resources','tasks','ledger','site'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const fail=s=>{throw Error(s)};
function exact(x,allowed){if(!obj(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail('Champs inconnus ou format invalide.');}
function str(x,max,min=0){if(typeof x!=='string'||x.length>max||x.trim().length<min||x.includes('\0'))fail('Texte invalide ou trop long.');return x;}
function target(x,slug){if(typeof x!=='string'||typeof slug!=='string'||x!==slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x))fail('Ce fichier ne cible pas cette entreprise.');}
function config(x){
 exact(x,['title','intro','theme','labels','hidden','order','modules']);
 const labels={},hidden=x.hidden??[],order=x.order??[];
 if(!obj(x.labels??{})||!Array.isArray(hidden)||!Array.isArray(order)||hidden.length>keys.length||order.length>keys.length)fail('Configuration Business invalide.');
 for(const [k,v] of Object.entries(x.labels??{})){if(!keys.includes(k))fail('Rubrique inconnue.');labels[k]=str(v,60,1).trim();}
 for(const arr of [hidden,order])if(new Set(arr).size!==arr.length||arr.some(k=>!keys.includes(k)))fail('Rubrique inconnue ou doublon.');
 if(hidden.includes('home')||hidden.includes('site'))fail('Accueil et Mon site doivent rester visibles.');
 const theme=x.theme??'auto';if(!['auto','default','auto_blue','rental','beauty','artisan','food','sport'].includes(theme))fail('Thème inconnu.');
 const result={title:str(x.title??'',100).trim(),intro:str(x.intro??'',500).trim(),theme,labels,hidden:[...hidden],order:[...order],modules:modules(x.modules??[])};if(new TextEncoder().encode(JSON.stringify(result)).length>14000)fail('Configuration Business trop volumineuse.');return result;
}
function key(x){if(typeof x!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(x)||['constructor','prototype'].includes(x))fail('Clé métier invalide.');return x;}
function modules(value){
 if(!Array.isArray(value)||value.length>5)fail('Maximum cinq extensions par entreprise.');
 const seen=new Set();
 return value.map(m=>{
  exact(m,['key','title','description','fields']);const id=key(m.key);
  if(seen.has(id))fail('Extension en double.');seen.add(id);
  if(!Array.isArray(m.fields)||m.fields.length<1||m.fields.length>12)fail('Une extension doit avoir 1 à 12 champs.');
  const fields=new Set();
  return {key:id,title:str(m.title,80,1).trim(),description:str(m.description??'',500).trim(),fields:m.fields.map(f=>{
   exact(f,['key','label','type','required','options']);const k=key(f.key);
   if(fields.has(k))fail('Champ en double.');fields.add(k);
   if(!['text','number','date','choice'].includes(f.type)||(Object.hasOwn(f,'required')&&typeof f.required!=='boolean'))fail('Type de champ invalide.');
   const result={key:k,label:str(f.label,80,1).trim(),type:f.type,required:f.required??false};
   if(f.type==='choice'){
    if(!Array.isArray(f.options)||f.options.length<1||f.options.length>15)fail('Choix invalides.');
    result.options=f.options.map(v=>str(v,60,1).trim());if(new Set(result.options).size!==result.options.length)fail('Choix en double.');
   }else if(Object.hasOwn(f,'options'))fail('Options réservées aux listes de choix.');
   return result;
  })};
 });
}
function compatibleModules(previous,next){
 const old=config(previous).modules;
 for(const m of next.modules){
  const before=old.find(x=>x.key===m.key);if(!before)continue;
  for(const f of m.fields){
   const prior=before.fields.find(x=>x.key===f.key);if(!prior)continue;
   if(prior.type!==f.type)fail('Le champ « '+f.label+' » change de type : une migration des données est nécessaire.');
   if(prior.type==='choice'&&prior.options.some(option=>!f.options.includes(option)))fail('Le champ « '+f.label+' » perd des choix : une migration des données est nécessaire.');
   if(!prior.required&&f.required)fail('Le champ « '+f.label+' » devient obligatoire : une migration des données est nécessaire.');
  }
 }
 return next;
}
function recordData(module,raw,old={}){
 const m=modules([module])[0],values={...old};
 for(const f of m.fields){
  const value=String(raw[f.key]??'').trim();
  if(!value){if(f.required)fail(f.label+' : champ obligatoire.');values[f.key]=null;continue;}
  if(f.type==='text')values[f.key]=str(value,500);
  if(f.type==='number'){if(!/^-?\d+(?:\.\d{1,2})?$/.test(value)||!Number.isFinite(Number(value))||Math.abs(Number(value))>100000000)fail(f.label+' : nombre invalide.');values[f.key]=Number(value);}
  if(f.type==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000-')||!Number.isFinite(Date.parse(value))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)fail(f.label+' : date invalide.');values[f.key]=value;}
  if(f.type==='choice'){if(!f.options.includes(value))fail(f.label+' : choix invalide.');values[f.key]=value;}
 }
 if(new TextEncoder().encode(JSON.stringify(values)).length>16000)fail('Fiche trop volumineuse.');
 return values;
}
function site(x){
 exact(x,['title','html','css','height']);
 const title=str(x.title,150,1).trim(),html=str(x.html,480000,1),css=str(x.css,60000);
 if(/[<]/.test(css)||/@import\b/i.test(css))fail('CSS non autonome : import externe ou balise interdite.');
 const result={title,html,css};if(Object.hasOwn(x,'height')){exact(x.height,['desktop','mobile']);for(const key of ['desktop','mobile'])if(!Number.isInteger(x.height[key])||x.height[key]<480||x.height[key]>6000)fail('Hauteur du site invalide.');result.height={...x.height};}if(new TextEncoder().encode(JSON.stringify(result)).length>LIMIT)fail('Site trop volumineux (600 Ko maximum).');return result;
}
function decodePackage(raw,slug,kind,previous){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>LIMIT+10000)fail('Fichier trop volumineux.');
 let x;try{x=JSON.parse(raw)}catch{fail('JSON illisible.');}
 return {format:x?.format,value:validatePackage(x,slug,kind,previous)};
}
function parse(raw,slug,kind,previous={}){return decodePackage(raw,slug,kind,previous).value;}
function validatePackage(x,slug,kind,previous){
 exact(x,['format','schema','company','site','business','module']);
 if((x.format!==kind&&!(kind==='alizeon-business'&&x.format==='alizeon-business-patch'))||x.schema!==1)fail('Format ou version incompatible.');
 target(x.company,slug);
 if(kind==='alizeon-site'){if(Object.hasOwn(x,'business')||Object.hasOwn(x,'module'))fail('Un site ne peut pas modifier Business.');return site(x.site);}
 if(kind==='alizeon-business'){
  if(Object.hasOwn(x,'site')||Object.hasOwn(x,'module'))fail('Une configuration ne peut pas modifier le site ni importer un module séparé.');
  if(x.format==='alizeon-business'){return compatibleModules(previous,config(x.business));}
  exact(x.business,['title','intro','theme','labels','hidden','order']);
  const old=config(previous),patch=x.business;
  if(Object.hasOwn(patch,'labels')&&!obj(patch.labels))fail('Libellés invalides.');
  return config({...old,...patch,labels:{...old.labels,...(patch.labels??{})}});
 }
 if(kind==='alizeon-extension'){
  if(Object.hasOwn(x,'site')||Object.hasOwn(x,'business'))fail('Ce fichier doit contenir seulement une extension.');
  const old=config(previous),m=modules([x.module])[0],list=old.modules.map(v=>v.key===m.key?m:v);if(!old.modules.some(v=>v.key===m.key))list.push(m);
  return compatibleModules(old,config({...old,modules:list}));
 }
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
 const f=doc.createElement('iframe');f.setAttribute('sandbox','');f.setAttribute('referrerpolicy','no-referrer');f.title=value.title;f.srcdoc=documentFor(value,doc);f.className='custom-site-frame';if(value.height){f.style.setProperty('--custom-desktop-height',value.height.desktop+'px');f.style.setProperty('--custom-mobile-height',value.height.mobile+'px');}return f;
}
function visible(configValue,allowed){const c=config(configValue??{});return [...c.order,...keys.filter(k=>!c.order.includes(k))].filter(k=>allowed(k)&&!c.hidden.includes(k));}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
async function unzip(bytes){
 // A deliberately narrow ZIP profile: exactly one package.json, no paths; bounded ZIP metadata ignored.
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=n=>v.getUint16(n,true),u32=n=>v.getUint32(n,true),decode=x=>new TextDecoder('utf-8',{fatal:true}).decode(x);
 const end=bytes.length-22;if(end<30||u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+8)!==1||u16(end+10)!==1||u16(end+20)!==0)fail('ZIP invalide : un seul package.json sans commentaire est attendu.');
 const start=u32(end+16),size=u32(end+12);
 if(start<42||start+size!==end||size<58||u32(start)!==0x02014b50||u16(start+28)!==12||size!==58+u16(start+30)+u16(start+32)||u16(start+34)||u32(start+42)!==0||decode(bytes.slice(start+46,start+58))!=='package.json')fail('Structure ZIP non compatible.');
 const flags=u16(start+8),method=u16(start+10),crc=u32(start+16),compressed=u32(start+20),length=u32(start+24);
 if((flags&~0x800)!==0||![0,8].includes(method)||length<1||length>LIMIT+10000||compressed<1||compressed>LIMIT+10000)fail('ZIP chiffré, volumineux ou non compatible.');
 if(u32(0)!==0x04034b50||u16(6)!==flags||u16(8)!==method||u32(14)!==crc||u32(18)!==compressed||u32(22)!==length||u16(26)!==12||decode(bytes.slice(30,42))!=='package.json'||42+u16(28)+compressed!==start)fail('Entrée ZIP incohérente.');
 const data=bytes.slice(42+u16(28),start);let output;
 if(method===0)output=data;
 else{
  if(typeof DecompressionStream!=='function')fail('Ce navigateur ne décompresse pas ce ZIP. Importez package.json.');
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let total=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>length||total>LIMIT+10000){await reader.cancel();fail('ZIP trop volumineux après décompression.');}chunks.push(value);}}finally{reader.releaseLock();}
  output=new Uint8Array(total);let at=0;for(const chunk of chunks){output.set(chunk,at);at+=chunk.length;}
 }
 if(output.length!==length||crc32(output)!==crc)fail('Intégrité ZIP invalide.');
 return decode(output);
}
async function readImport(file,slug,kind,previous={}){
 if(!file||file.size<1||file.size>LIMIT+10000)fail('Fichier Alizéon de 610 Ko maximum requis.');
 const bytes=new Uint8Array(await file.arrayBuffer());let raw;
 try{raw=bytes[0]===80&&bytes[1]===75?await unzip(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(e){if(e instanceof RangeError)fail('ZIP tronqué.');if(e instanceof TypeError)fail('Fichier illisible. Vérifiez le ZIP ou utilisez un JSON encodé en UTF-8.');throw e;}
 return decodePackage(raw,slug,kind,previous);
}
async function readFile(file,slug,kind,previous={}){return (await readImport(file,slug,kind,previous)).value;}
root.AlizeonPackages={parse,site,config,visible,documentFor,frame,readFile,readImport,keys,crc32,modules,recordData};
})(globalThis);
