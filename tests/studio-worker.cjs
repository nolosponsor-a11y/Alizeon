'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
async function runWorker(source,URLClass,ResponseClass,A,log){
 const handlers={}, cacheCalls=[], requests=[], deleted=[], origin='https://alizeon.pages.dev', offline='/offline-studio.html', neutral={body:'offline-neutre'};
 let claims=0,skips=0,networkError=false,count=0;
 const caches={open:async name=>{cacheCalls.push(['open',name]);return {add:async r=>cacheCalls.push(['add',r.url,r.cache])}},keys:async()=>['alizeon-studio-shell-v080','unrelated-cache',cacheCalls[0][1]],delete:async name=>{deleted.push(name);return true},match:async key=>{A.equal(key,offline);return neutral}};
 const self={location:{origin},clients:{claim:async()=>{claims++}},skipWaiting:()=>{skips++},addEventListener:(type,fn)=>handlers[type]=fn};
 class RequestMock{constructor(url,opts){this.url=url;this.cache=opts.cache}}
 const fetchMock=async(r,opts)=>{requests.push([r.url,opts.cache]);if(networkError)throw Error('offline');return {body:'online'}};
 new Function('self','caches','Request','URL','Response','fetch',source)(self,caches,RequestMock,URLClass,ResponseClass,fetchMock);
 function ok(label){count++;log('OK '+label)}
 async function lifecycle(type){let pending;handlers[type]({waitUntil:p=>{pending=p}});A.ok(pending);await pending}
 await lifecycle('install');A.equal(cacheCalls.length,2);A.deepEqual(cacheCalls[1],['add',offline,'reload']);ok('PWA : seul le document neutre est mis en cache');
 await lifecycle('activate');A.deepEqual(deleted,['alizeon-studio-shell-v080']);A.equal(claims,1);ok('PWA : anciens caches Studio nettoyes, autres caches preserves');
 handlers.message({data:{type:'OTHER'}});A.equal(skips,0);handlers.message({data:{type:'ALIZEON_SKIP_WAITING'}});A.equal(skips,1);ok('PWA : activation explicite de la mise a jour');
 function request(url,method='GET',mode='navigate'){let response;handlers.fetch({request:{url,method,mode},respondWith:p=>{response=p}});return response}
 for(const p of ['/business.html','/company-billing.html','/backup.html','/notifications.html','/index.html','/studio-prive.js'])A.equal(request(origin+p),undefined);
 A.equal(request('https://example.com/studio-prive.html'),undefined);A.equal(request(origin+'/studio-prive.html','POST'),undefined);A.equal(request(origin+'/studio-prive.html','GET','cors'),undefined);ok('PWA : aucune interception des autres pages, API ou POST');
 for(const p of ['/studio-prive.html','/studio-prive?tab=clients'])A.equal((await request(origin+p)).body,'online');
 A.equal(requests.length,2);A.ok(requests.every(x=>x[1]==='no-store'));ok('PWA : Studio charge sur le reseau sans cache HTTP');
 networkError=true;A.equal(await request(origin+'/studio-prive.html'),neutral);A.equal(cacheCalls.length,2);ok('PWA : hors ligne, aucune ancienne donnee privee servie');
 return count;
}
function checkManifest(html,raw,A){
 const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1]||'';
 const d=Object.fromEntries(csp.split(';').map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).map(([k,...v])=>[k,v]));
 A.deepEqual(d['default-src'],["'none'"]);
 A.deepEqual(d['manifest-src'],["'self'"]);
 A.deepEqual(d['worker-src'],["'self'"]);
 A.ok(/rel="manifest" href="studio\.webmanifest"/.test(html));
 const manifest=JSON.parse(raw);
 A.equal(manifest.start_url,'/studio-prive.html');
 A.equal(manifest.display,'standalone');
 return true;
}
if(require.main===module){checkManifest(fs.readFileSync(path.resolve(__dirname,'..','studio-prive.html'),'utf8'),fs.readFileSync(path.resolve(__dirname,'..','studio.webmanifest'),'utf8'),assert);console.log('OK PWA : manifeste autorise par CSP stricte');}
if(require.main===module)runWorker(fs.readFileSync(path.resolve(__dirname,'..','studio-sw.js'),'utf8'),URL,Response,assert,console.log).then(n=>console.log(n+' tests PWA reussis')).catch(e=>{console.error(e);process.exitCode=1});
module.exports={runWorker};
