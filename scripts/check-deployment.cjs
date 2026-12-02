'use strict';
// Read-only public deployment verification. No tokens, personal data or writes.
const {createHash}=require('node:crypto');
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
  for(const path of ['/studio-prive','/business','/entreprise','/backup']){
   const page=await get(path);
   add('Cache et indexation '+path,page.ok&&/\bno-store\b/i.test(page.headers.get('cache-control')||'')&&/\bnoindex\b/i.test(page.headers.get('x-robots-tag')||''),'HTTP '+page.status);
  }
  for(const path of ['/docs/dossier-commercial-preparatoire.md','/tests/smoke.cjs','/supabase/migrations/20261130114506_alizeon_identity_tenant_foundation.sql']){
   const page=await get(path);add('Fichier de travail absent '+path,[403,404,410].includes(page.status),'HTTP '+page.status);
  }
 }catch(e){add('Accès réseau public',false,e.name+': '+String(e.message).slice(0,200));}
 for(const c of checks)console.log((c.ok?'OK ':'NON CONFIRME ')+c.check+' — '+c.detail);
 const ok=checks.length>0&&checks.every(c=>c.ok);
 console.log(ok?'DEPLOIEMENT CONFIRME':'DEPLOIEMENT NON CONFIRME');
 if(!ok)process.exitCode=1;
})().catch(e=>{console.error('DEPLOIEMENT NON CONFIRME',e.message);process.exitCode=1;});
