'use strict';
// Read-only public deployment verification. No tokens, personal data or writes.
const {createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),hash=b=>createHash('sha256').update(b).digest('hex');
const origin='https://alizeon.pages.dev';
const expected=process.env.GITHUB_SHA||null;
async function get(p){
 let target=new URL(p,origin);
 for(let i=0;i<4;i++){
  if(target.origin!==origin)throw Error('Unexpected redirect origin');
  const response=await fetch(target,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'Cache-Control':'no-cache'}});
  if(response.status>=300&&response.status<400&&response.headers.has('location')){target=new URL(response.headers.get('location'),target);continue;}
  return response;
 }
 throw Error('Redirect limit');
}
(async()=>{
 const checks=[];const add=(check,ok,detail)=>checks.push({check,ok,detail});
 try{
  const response=await get('/release.json');let release=null;
  if(response.ok&&response.headers.get('content-type')?.includes('json')){try{release=await response.json()}catch{}}
  const valid=release?.schema===1&&typeof release.commit==='string'&&/^[a-f0-9]{40}$/i.test(release.commit)&&release.files&&typeof release.files==='object';
  add('Manifest de version',!!valid,valid?release.commit:'HTTP '+response.status);
  if(valid){
   add('Commit attendu',!expected||release.commit===expected,expected||'non fourni');
   for(const path of ['app.js','business.js','studio-live.js','company-billing.js']){
    const asset=await get('/'+path),hash=createHash('sha256').update(Buffer.from(await asset.arrayBuffer())).digest('hex');
    add('Empreinte '+path,asset.ok&&hash===release.files[path],'HTTP '+asset.status);
   }
  }
  const unavailable=await get('/ressource-non-publiee');add('Destination de secours 404',unavailable.status===404,'HTTP '+unavailable.status);
  const home=await get('/');const homeHash=hash(Buffer.from(await home.arrayBuffer()));
  for(const filename of ['app.js','business.js','studio-live.js','company-billing.js']){
   const file=await get('/'+filename);const body=Buffer.from(await file.arrayBuffer());
   add('Code public identique '+filename,file.ok&&hash(body)===hash(fs.readFileSync(path.join(root,filename))),'HTTP '+file.status);
  }
  for(const path of ['/studio-prive','/business','/entreprise','/backup']){
   const page=await get(path);
   add('Cache et indexation '+path,page.ok&&/\bno-store\b/i.test(page.headers.get('cache-control')||'')&&/\bnoindex\b/i.test(page.headers.get('x-robots-tag')||''),'HTTP '+page.status+' ; cache='+String(page.headers.get('cache-control')||'absent')+' ; robots='+String(page.headers.get('x-robots-tag')||'absent'));
  }
  for(const path of ['/docs/dossier-commercial-preparatoire.md','/tests/smoke.cjs','/supabase/migrations/20261130114506_alizeon_identity_tenant_foundation.sql','/scripts/build-public.cjs','/README.md']){
   const page=await get(path),body=Buffer.from(await page.arrayBuffer()),digest=hash(body);
   const exact=digest===hash(fs.readFileSync(require('node:path').join(root,path.slice(1))));
   const htmlFallback=page.headers.get('content-type')?.includes('text/html')&&digest===homeHash;
   const detail='HTTP '+page.status+' ; '+(exact?'fichier source identique servi':htmlFallback?'page accueil de secours, contenu source non servi':'contenu différent, absence non prouvée');
   add('Fichier de travail absent '+path,[403,404,410].includes(page.status)&&!exact,detail);
  }
 }catch(e){add('Accès réseau public',false,e.name+': '+String(e.message).slice(0,200));}
 for(const c of checks)console.log((c.ok?'OK ':'NON CONFIRME ')+c.check+' — '+c.detail);
 const ok=checks.length>0&&checks.every(c=>c.ok);
 console.log(ok?'DEPLOIEMENT CONFIRME':'DEPLOIEMENT NON CONFIRME');
 if(!ok)process.exitCode=1;
})().catch(e=>{console.error('DEPLOIEMENT NON CONFIRME',e.message);process.exitCode=1;});
