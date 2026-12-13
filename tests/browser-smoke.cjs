'use strict';
// A real Chromium engine, local static files only. No Supabase or Stripe traffic.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
async function until(fn,label,ms=12000){const end=Date.now()+ms;let last;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch(e){last=e;}await sleep(75);}throw Error(label+(last?' : '+last.message:''));}
function executable(){for(const b of [process.env.CHROME_BIN,'google-chrome','chromium','chromium-browser'].filter(Boolean)){try{return execFileSync('which',[b],{encoding:'utf8'}).trim();}catch{}}throw Error('Chromium executable unavailable');}
async function main(){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'alizeon-browser-'));
 const siteHandler=new Function('fetch',fs.readFileSync(path.join(root,'functions/sites/[[path]].js'),'utf8').replace('export async function','async function')+';return onRequest;')(async()=>Response.json([{title:'Site fictif Alpha',theme:'forest'}]));
 const server=http.createServer(async(req,res)=>{
  if(req.url.startsWith('/sites/')){try{const result=await siteHandler({request:new Request('http://127.0.0.1'+req.url),params:{path:new URL(req.url,'http://127.0.0.1').pathname.slice(7).split('/')},env:{ASSETS:{fetch:async()=>new Response(fs.readFileSync(path.join(root,'entreprise.html'),'utf8'))}}});res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));}catch{res.writeHead(500).end();}return;}

  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.writeHead(400).end();return;}
  if(pathname==='/')pathname='/index.html';
  const file=path.resolve(root,'.'+pathname);
  if(!['GET','HEAD'].includes(req.method)||!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
 });
 let chrome,ws;
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const origin='http://127.0.0.1:'+server.address().port;
  let port=null,lastError=null;
  for(let attempt=1;attempt<=2&&!port;attempt++){
   let stderr='',spawnError=null;
   chrome=spawn(executable(),['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:['ignore','ignore','pipe']});
   chrome.stderr.on('data',data=>{stderr=(stderr+data.toString()).slice(-4000)});
   chrome.on('error',e=>{spawnError=e});
   try{
    port=await until(()=>{if(spawnError||chrome.exitCode!==null)throw Error('Chrome startup exited: '+(spawnError?.message||chrome.exitCode));const f=path.join(profile,'DevToolsActivePort');return fs.existsSync(f)&&Number(fs.readFileSync(f,'utf8').split('\n')[0]);},'Chrome debugging port',35000);
   }catch(e){lastError=e;console.error('Chrome startup attempt '+attempt+': '+e.message+'\n'+stderr);chrome.kill();await sleep(300);fs.rmSync(path.join(profile,'DevToolsActivePort'),{force:true});}
  }
  if(!port)throw lastError||Error('Chrome startup failed');
  const target=await until(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');return (await r.json()).find(t=>t.type==='page'&&t.webSocketDebuggerUrl)},'Chrome page');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('WebSocket connection timeout')),10000);ws.addEventListener('open',()=>{clearTimeout(timeout);resolve()},{once:true});ws.addEventListener('error',()=>{clearTimeout(timeout);reject(Error('WebSocket connection failed'))},{once:true});});
  let id=0;const pending=new Map(),errors=[];
  function rpc(method,params={}){return new Promise((resolve,reject)=>{const n=++id,t=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout: '+method));},10000);pending.set(n,{resolve,reject,t});ws.send(JSON.stringify({id:n,method,params}));});}
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.t);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);return;}
   if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;errors.push(d.exception?.description||d.text);}
   if(m.method==='Fetch.requestPaused'){const {requestId,request}=m.params,allow=request.url.startsWith(origin+'/')||/^(?:data:|blob:|about:)/.test(request.url);rpc(allow?'Fetch.continueRequest':'Fetch.failRequest',allow?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(e=>errors.push(e.message));}
  });
  await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
  async function evaluate(expression){const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  async function navigate(page){errors.length=0;const url=origin+'/'+page;const n=await rpc('Page.navigate',{url});assert.ok(!n.errorText,n.errorText);await until(()=>evaluate('location.href==='+JSON.stringify(url)+'&&document.readyState==="complete"'),'Page '+page);await sleep(120);}
  async function click(selector){const ok=await evaluate('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');if(!b||b.disabled||!b.getClientRects().length)return false;b.click();return true})()');assert.ok(ok,'Unavailable button '+selector);}
  async function visible(page){return evaluate('(()=>{const e=document.querySelector('+JSON.stringify(page)+');return !!e&&!e.hidden&&e.getClientRects().length>0})()');}
  async function layout(width,label){const d=await evaluate('({width:document.documentElement.scrollWidth,body:document.body.scrollWidth,client:document.documentElement.clientWidth,inner:window.innerWidth,overflow:[...document.querySelectorAll("body *")].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>'+width+'+3).slice(0,8).map(e=>e.tagName+"."+String(e.className).slice(0,80))})');assert.ok(Math.max(d.width,d.body)<=width+3,label+' horizontal overflow '+JSON.stringify(d));}
  function noErrors(label){assert.deepEqual(errors,[],label+' JavaScript exceptions');}
  const submitFake=`(()=>{
   const $=id=>document.getElementById(id),shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},change=e=>e.dispatchEvent(new Event('change',{bubbles:true}));
   if($('booking')){const date=$('date'),base=date.min;let slot;for(let i=0;i<7&&!slot;i++){date.value=shift(base,i);change(date);slot=$('slots').querySelector('button:not(:disabled)')}if(!slot)throw Error('No fictional slot');slot.click();$('booking').requestSubmit();}
   else if($('quote-form'))$('quote-form').requestSubmit();
   else if($('rental-form')){const start=$('start'),end=$('end'),vehicle=$('vehicle'),base=start.min;let available=false;for(let i=0;i<7&&!available;i++){start.value=shift(base,i);change(start);end.value=shift(start.value,1);change(end);for(const v of [...vehicle.options].map(o=>o.value)){vehicle.value=v;change(vehicle);if($('rental-price').textContent.includes('Total fictif')){available=true;break}}}if(!available)throw Error('No fictional vehicle');$('rental-form').requestSubmit();}
   const status=$('booking-status')||$('quote-status')||$('rental-status'),list=$('booking-list')||$('quote-list');return {status:status.textContent,request:list.querySelector('li span')?.textContent?.match(/^#\\d+/)?.[0]||null};
  })()`;
  let count=0;
  for(const size of [{width:1440,height:900,deviceScaleFactor:1,mobile:false},{width:393,height:852,deviceScaleFactor:3,mobile:true}]){
   const label=size.mobile?'mobile 393px':'desktop 1440px';await rpc('Emulation.setDeviceMetricsOverride',size);
   await navigate('index.html');await layout(size.width,label+' home');
   if(size.mobile){await click('.menu-toggle');assert.equal(await evaluate('document.querySelector(".menu-toggle").getAttribute("aria-expanded")'),'true');await click('.menu-toggle');assert.equal(await evaluate('document.querySelector(".menu-toggle").getAttribute("aria-expanded")'),'false');}
   await click('.choose[data-plan="Pro"]');assert.equal(await evaluate('document.getElementById("offre").value'),'Pro');await evaluate('(()=>{const f=document.getElementById("contact-form");f.elements.entreprise.value="Atelier test";f.elements.email.value="contact@example.com";f.elements.projet.value="Un site sur mesure";f.elements.contact_consent.checked=true;f.requestSubmit()})()');assert.match(await evaluate('document.getElementById("send-project-email").href'),/^mailto:alizeon\.re@gmail\.com\?/);const gmail=await evaluate('document.getElementById("send-project-gmail").href');assert.equal(new URL(gmail).hostname,'mail.google.com');assert.equal(new URL(gmail).searchParams.get('to'),'alizeon.re@gmail.com');assert.match(new URL(gmail).searchParams.get('body'),/Un site sur mesure/);assert.match(await evaluate('document.getElementById("lead-result-title").textContent'),/pas encore envoyé/);await click('#account-info');assert.equal(await evaluate('document.getElementById("account-dialog").open'),true);await evaluate('document.getElementById("account-dialog").close()');noErrors(label+' home');console.log('OK '+label+' homepage navigation');count++;
   for(const demo of ['auto','beaute','artisan','restaurant','location','sport']){
    await navigate('demo-'+demo+'.html');assert.ok(await visible('[data-v8-page="home"]'));await layout(size.width,label+' '+demo+' home');
    if(size.mobile){
     assert.equal(await evaluate('getComputedStyle(document.querySelector(".v8-nav")).position'),'static',demo+' navigation must stay in document flow');
     for(const y of [0,350,750]){
      await evaluate('window.scrollTo({top:'+y+',behavior:"instant"})');
      assert.ok(await evaluate('(()=>{const n=document.querySelector(".v8-nav").getBoundingClientRect(),h=document.querySelector("[data-v8-page=home]").getBoundingClientRect();return n.bottom<=h.top+1})()'),demo+' navigation overlaps content while scrolling');
     }
     await evaluate('window.scrollTo({top:0,behavior:"instant"})');
    }
    await click('[data-v8-nav="catalog"]');assert.ok(await visible('[data-v8-page="catalog"]'));await layout(size.width,label+' '+demo+' catalog');
    await click('[data-v8-nav="reserve"]');assert.ok(await visible('[data-v8-page="reserve"]'));await layout(size.width,label+' '+demo+' reservation');
    const result=await evaluate(submitFake);assert.ok(result.status.includes('Demande fictive enregistrée'),label+' '+demo+' '+JSON.stringify(result));assert.ok(result.request,'Fictional request not visible');
    await click('#view-pro');assert.ok(await visible('#pro-view'));await layout(size.width,label+' '+demo+' workspace');
    if(size.mobile)assert.ok(await evaluate('(()=>{const n=document.querySelector(".pro-nav"),r=n.getBoundingClientRect();return n.scrollWidth<=n.clientWidth+1&&[...n.children].every(b=>{const t=b.getBoundingClientRect();return t.left>=r.left&&t.right<=r.right+1&&t.height>=44})})()'),demo+' all workspace tabs visible and touchable');
    await click('#pro-view button[data-action="tab"][data-id="requests"]');assert.ok(await evaluate('Array.from(document.querySelectorAll("#pro-view .pro-card h3")).some(h=>h.textContent.startsWith('+JSON.stringify(result.request+' ·')+'))'));
    await layout(size.width,label+' '+demo+' requests');await click('#view-client');assert.ok(await visible('#main'));noErrors(label+' '+demo);
    console.log('OK '+label+' '+demo+' client-to-workspace fictional request');count++;
   }
  }
  await navigate('index.html');
  assert.equal(await evaluate('document.querySelectorAll("#realisations .project").length'),3);
  assert.equal(await evaluate('document.querySelector("#solutions, #apropos, #faq")===null'),true);
  for(const [page,plan] of [['demo-restaurant.html','Essentiel'],['demo-beaute.html','Pro'],['demo-location.html','Premium']]){
   await navigate(page+'?vue=entreprise');await until(()=>visible('#pro-view'),plan+' workspace');
   assert.match(await evaluate('document.querySelector(".pro-top .eyebrow").textContent'),new RegExp(plan));
   const ids=await evaluate('[...document.querySelectorAll(".pro-nav button")].map(x=>x.dataset.id)');
   assert.equal(ids.includes('resources'),plan==='Premium');assert.equal(ids.includes('clients'),plan!=='Essentiel');
   assert.equal(ids.includes('finance'),plan==='Premium');
   if(plan==='Pro'){
    await click('.pro-nav [data-id=clients]');
    for(let i=0;i<3;i++)await click('[data-action=stamp]');
    assert.match(await evaluate('document.querySelector(".pro-panel").textContent'),/10 \/ 10 tampons/);
    await click('[data-action=reward]');
    assert.match(await evaluate('document.querySelector(".pro-panel").textContent'),/0 \/ 10 tampons · 1 récompense/);
    await click('#view-client');await click('[data-v8-nav=loyalty]');
    assert.match(await evaluate('document.getElementById("demo-loyalty").textContent'),/1 récompense/);
   }
   noErrors('three offer demos '+plan);
  }
  console.log('OK three distinct offer demos and Pro loyalty round trip');count++;
  const fixture=fs.readFileSync(path.join(__dirname,'browser-private-fixture.js'),'utf8');
  await rpc('Page.addScriptToEvaluateOnNewDocument',{source:fixture});
  for(const size of [{width:1440,height:900,deviceScaleFactor:1,mobile:false},{width:393,height:852,deviceScaleFactor:3,mobile:true}]){
   const label=size.mobile?'mobile 393px':'desktop 1440px';await rpc('Emulation.setDeviceMetricsOverride',size);
   await navigate('business.html');await until(()=>visible('#work-view'),label+' Business workspace');
   const ready=()=>evaluate('!document.getElementById("work-refresh").disabled');
   const text=()=>evaluate('document.getElementById("work-content").textContent');
   const queries=()=>evaluate('window.__fixtureCalls.splice(0)');
   let q=await queries();assert.ok(q.some(x=>x.table==='business_requests'&&x.columns==='id,label,status,created_at'));assert.ok(!q.some(x=>x.table==='business_tasks'||x.table==='business_site_change_requests'));assert.ok(!(await text()).includes('Note privée Alpha'));assert.match(await text(),/Demande Alpha/);
   async function tab(k){if(size.mobile)await click('.menu-ws');await click('#work-nav [data-tab="'+k+'"]');await until(ready,'load '+k);}
   await tab('tasks');q=await queries();assert.ok(q.some(x=>x.table==='business_tasks'&&x.columns==='*'));assert.ok(!q.some(x=>x.table==='business_requests'));assert.match(await text(),/Tâche Alpha/);
   await tab('requests');q=await queries();assert.ok(q.some(x=>x.table==='business_contacts'&&x.columns==='id,name'));assert.match(await text(),/Contact Alpha/);assert.match(await text(),/Note privée Alpha/);
   await click('#work-content [data-action="edit"]');assert.equal(await evaluate('document.getElementById("work-dialog").open'),true);assert.equal(await evaluate('document.querySelector("#work-form select[name=contact_id]").value'),'ct1');await click('#work-dialog [data-action="close"]');
   await evaluate('(()=>{const r=window.__fixtureRows.business_requests;for(let i=0;i<85;i++)r.push({id:"page-"+i,company_id:"20000000-0000-4000-8000-000000000001",label:"Pagination fictive "+i,kind:"other",status:"pending",created_at:"2026-12-01T10:00:00Z",row_version:0,details:{}})})()');
   await click('#work-refresh');await until(ready,'request first server page');assert.equal(await evaluate('document.querySelectorAll("#work-content .record").length'),40);assert.match(await text(),/86 résultat/);
   await click('#work-content [data-action=request-next]');await until(ready,'request second server page');assert.match(await text(),/41–80/);assert.equal(await evaluate('document.querySelectorAll("#work-content .record").length'),40);
   await evaluate('(()=>{const f=document.querySelector("#request-search-form");f.elements.query.value="Pagination fictive 84";f.requestSubmit()})()');await until(ready,'request server search');assert.equal(await evaluate('document.querySelectorAll("#work-content .record").length'),1);assert.match(await text(),/Pagination fictive 84/);
   await evaluate('window.__fixtureRows.business_requests=window.__fixtureRows.business_requests.filter(r=>!r.id.startsWith("page-"))');await evaluate('(()=>{const f=document.querySelector("#request-search-form");f.elements.query.value="";f.requestSubmit()})()');await until(ready,'restore fixture list');await queries();
   await tab('site');q=await queries();assert.ok(q.some(x=>x.table==='business_site_change_requests'));assert.ok(!q.some(x=>x.table==='business_requests'));assert.match(await text(),/Modification Alpha/);assert.doesNotMatch(await text(),/Modification Beta/);
   await evaluate('(()=>{const p=document.getElementById("company-picker");p.value="20000000-0000-4000-8000-000000000002";p.dispatchEvent(new Event("change",{bubbles:true}))})()');await until(ready,'switch company');assert.match(await text(),/Message Beta/);assert.doesNotMatch(await text(),/Alpha/);assert.equal(await evaluate('!!document.querySelector("#work-nav [data-tab=ledger]")'),false);
   await evaluate('window.__fixtureRows.companies[0].business_plan="Pro"');
   await evaluate('(()=>{const p=document.getElementById("company-picker");p.value="20000000-0000-4000-8000-000000000001";p.dispatchEvent(new Event("change",{bubbles:true}))})()');await until(ready,'Pro product navigation');
   assert.ok(await evaluate('!!document.querySelector("#work-nav [data-tab=contacts]")&&!!document.querySelector("#work-nav .legacy-tools [data-tab=tasks]")'));
   assert.equal(await evaluate('document.querySelector("#work-nav .legacy-tools").open'),false);
   await tab('contacts');
   await evaluate('window.__fixtureRows.business_contacts[0].details.loyalty_stamps=9');await click('#work-refresh');await until(ready,'loyalty reload');
   await click('#work-content [data-action=loyalty-stamp]');await until(ready,'earned stamp');assert.match(await text(),/10 \/ 10 tampons/);
   assert.equal(await evaluate('!!document.querySelector("#work-content [data-action=loyalty-reward]")'),false);
   await evaluate('(()=>{const f=document.querySelector("#loyalty-setting-form");f.elements.reward_label.value="Lavage offert";f.requestSubmit()})()');await until(ready,'reward chosen');assert.match(await text(),/Lavage offert/);
   await evaluate('window.confirm=()=>true');await click('#work-content [data-action=loyalty-reward]');await until(ready,'loyalty reward');assert.match(await text(),/0 \/ 10 tampons · 1 récompense/);
   await evaluate('window.__fixtureRows.companies[0].business_plan="Essentiel"');await click('#work-refresh');await until(ready,'loyalty downgrade');assert.equal(await evaluate('!!document.querySelector("#work-nav [data-tab=contacts]")'),false);
   assert.equal(await evaluate('window.__fixtureRows.business_contacts[0].details.loyalty_rewards'),1);
   await evaluate('window.__fixtureRows.companies[0].business_plan="Pro"');await click('#work-refresh');await until(ready,'loyalty upgrade');await tab('contacts');assert.match(await text(),/1 récompense/);
   await click('#work-content [data-action=loyalty-history]');await until(()=>visible('#work-dialog'),'loyalty history');assert.match(await evaluate('document.querySelector("#work-dialog").textContent'),/Récompense utilisée/);
   await evaluate('(()=>{const f=document.querySelector("#loyalty-correction-form");f.elements.reason.value="Récompense saisie par erreur";f.requestSubmit()})()');await until(ready,'loyalty correction');assert.match(await text(),/10 \/ 10 tampons · 0 récompense/);
   await click('#work-content [data-action=loyalty-history]');await until(()=>visible('#work-dialog'),'corrected history');assert.match(await evaluate('document.querySelector("#work-dialog").textContent'),/Récompense saisie par erreur/);assert.equal(await evaluate('!!document.querySelector("#loyalty-correction-form")'),false);
   await click('#work-dialog [data-action=loyalty-link]');await until(()=>visible('#loyalty-private-link'),'private card link');assert.match(await evaluate('document.querySelector("#loyalty-private-link").value'),/carte.html#[a-f0-9]{64}$/);await click('#work-dialog [data-action=close]');
   assert.equal(await evaluate('document.querySelector("#work-nav .legacy-tools").open'),false);
   await evaluate('document.querySelector("#work-nav .legacy-tools summary").click()');await tab('tasks');assert.match(await text(),/Tâche Alpha/);
   await evaluate('window.__fixtureRows.companies[0].business_plan="Premium"');await click('#work-refresh');await until(ready,'Premium product navigation');
   assert.ok(await evaluate('!!document.querySelector("#work-nav > [data-tab=tasks]")'));
   assert.equal(await evaluate('window.__fixtureRows.business_tasks.find(x=>x.id==="t1").label'),'Tâche Alpha');
   noErrors(label+' private Business');console.log('OK '+label+' private Business module navigation and company switching (mock backend)');count++;
   await navigate('notifications.html?space=business&company=20000000-0000-4000-8000-000000000001');await until(()=>visible('#notify-view'),'Business notifications');
   assert.match(await evaluate('document.getElementById("notify-list").textContent'),/Demande Alpha/);assert.doesNotMatch(await evaluate('document.getElementById("notify-list").textContent'),/Message Beta/);
   await click('#notify-list [data-read]');await until(()=>evaluate('!document.getElementById("notify-refresh").disabled'),'mark read');
   assert.equal(await evaluate('window.__fixtureRows.alizeon_notification_reads.length'),1);
   await click('#notify-refresh');await until(()=>evaluate('!document.getElementById("notify-refresh").disabled'),'reload reads');assert.ok(await evaluate('window.__fixtureRows.alizeon_notification_reads.length===1'));
   await click('#notify-unread');assert.match(await evaluate('document.getElementById("notify-list").textContent'),/Lue/);
   await click('#notify-all');await until(()=>evaluate('!document.getElementById("notify-refresh").disabled'),'mark all');assert.equal(await evaluate('document.querySelectorAll("#notify-list [data-read]").length'),0);
   await evaluate('window.__fixtureAuth("SIGNED_OUT",null)');assert.equal(await visible('#notify-view'),false);assert.equal(await evaluate('document.getElementById("notify-list").textContent'),'');
   noErrors(label+' notifications');console.log('OK '+label+' notification read state, isolation and sign-out (mock backend)');count++;

   await navigate('business.html');await until(()=>visible('#work-view'),label+' Business write fixture');await tab('tasks');
   await click('#work-content [data-action=add]');await evaluate('(()=>{const f=document.querySelector("#work-form");f.elements.label.value="Nouvelle tâche fictive";f.requestSubmit()})()');await until(ready,'task create');
   assert.match(await text(),/Nouvelle tâche fictive/);assert.equal(await evaluate('window.__fixtureRows.business_tasks.filter(r=>r.label==="Nouvelle tâche fictive").length'),1);
   await click('#work-content [data-action=edit][data-id=t1]');await evaluate('(()=>{const f=document.querySelector("#work-form");f.elements.label.value="Tâche Alpha modifiée";f.requestSubmit()})()');await until(ready,'task update');assert.match(await text(),/Tâche Alpha modifiée/);
   await click('#work-content [data-action=edit][data-id=t1]');await evaluate('(()=>{const r=window.__fixtureRows.business_tasks.find(r=>r.id==="t1");r.label="Modification concurrente";r.row_version++;const f=document.querySelector("#work-form");f.elements.label.value="Ancienne version";f.requestSubmit()})()');await until(ready,'task version conflict');assert.match(await evaluate('document.getElementById("work-form-error").textContent'),/Fiche modifiée/);assert.equal(await evaluate('window.__fixtureRows.business_tasks.find(r=>r.id==="t1").label'),'Modification concurrente');await click('#work-dialog [data-action=close]');await click('#work-refresh');await until(ready,'task reload after conflict');assert.match(await text(),/Modification concurrente/);

   await click('#work-content [data-action=add]');await evaluate('(()=>{window.__fixtureRows.companies[0].business_plan="Essentiel";const f=document.querySelector("#work-form");f.elements.label.value="Écriture interdite";f.requestSubmit()})()');await until(ready,'changed plan rejection');
   assert.match(await evaluate('document.getElementById("work-form-error").textContent'),/formule/);assert.equal(await evaluate('window.__fixtureRows.business_tasks.some(r=>r.label==="Écriture interdite")'),false);
   await click('#work-dialog [data-action=close]');await evaluate('window.__fixtureRows.companies[0].business_plan="Premium"');
   await click('#work-content [data-action=add]');await evaluate('(()=>{window.__fixtureWriteFailure="after-commit";const f=document.querySelector("#work-form");f.elements.label.value="Tâche résultat incertain";f.requestSubmit()})()');await until(()=>visible('#auth-view'),'uncertain write lock');
   assert.match(await evaluate('document.getElementById("auth-status").textContent'),/Résultat de l’écriture non confirmé/);assert.equal(await evaluate('window.__fixtureRows.business_tasks.filter(r=>r.label==="Tâche résultat incertain").length'),1);assert.equal(await evaluate('document.getElementById("work-content").textContent'),'');
   noErrors(label+' Business writes');console.log('OK '+label+' private Business create/edit, stale plan and uncertain write (mock backend)');count++;

   await navigate('business-admin.html');await until(()=>visible('#work-view'),label+' admin workspace');
   q=await queries();assert.ok(q.some(x=>x.table==='business_site_change_requests'&&x.columns==='id,company_id,status'));assert.ok(!q.some(x=>x.table==='business_site_settings'));assert.equal(await evaluate('document.querySelectorAll("#company-list .record").length'),2);
   await evaluate('(()=>{const e=document.getElementById("company-search");e.value="Beta";e.dispatchEvent(new Event("input",{bubbles:true}))})()');assert.equal(await evaluate('document.querySelectorAll("#company-list .record").length'),1);await click('#company-list [data-action=manage]');await until(ready,'load admin detail');q=await queries();assert.ok(q.some(x=>x.table==='business_site_change_requests'&&x.columns.includes('message')&&x.filters.some(f=>f[0]==='company_id'&&f[2]==='20000000-0000-4000-8000-000000000002')));
   await click('.company-tabs [data-section=site]');assert.match(await text(),/Modification Beta/);assert.doesNotMatch(await text(),/Modification Alpha/);await click('#work-content [data-action=back]');assert.equal(await evaluate('document.querySelectorAll("#company-list .record").length'),1);
   noErrors(label+' private admin');console.log('OK '+label+' private administration search and selected company details (mock backend)');count++;
   await click('#company-list [data-action=manage]');await until(ready,'reopen admin detail');await click('.company-tabs [data-section=site]');
   await click('#work-content [data-action=resolve-site-change]');await evaluate('(()=>{const f=document.querySelector("#resolve-site-form");f.elements.response.value="Réponse de test enregistrée";window.__fixtureWriteFailure="after-commit";f.requestSubmit()})()');await until(()=>visible('#auth-view'),'admin uncertain write lock');
   assert.match(await evaluate('document.getElementById("auth-status").textContent'),/Résultat de l’écriture non confirmé/);
   assert.equal(await evaluate('window.__fixtureRows.business_site_change_requests.find(r=>r.id==="ch2").response'),'Réponse de test enregistrée');
   assert.equal(await evaluate('window.__fixtureRows.business_site_change_requests.find(r=>r.id==="ch2").status'),'resolved');
   assert.equal(await evaluate('document.getElementById("work-content").textContent'),'');
   noErrors(label+' admin writes');console.log('OK '+label+' private administration uncertain response write (mock backend)');count++;

   await navigate('studio-prive.html');await until(()=>visible('#private-view'),label+' Studio workspace');
   const studioReady=()=>evaluate('!document.getElementById("live-refresh").disabled');
   const studioText=()=>evaluate('document.getElementById("live-content").textContent');
   q=await queries();assert.ok(q.some(x=>x.table==='studio_prospects'&&x.columns==='id,status'));assert.ok(!q.some(x=>x.table==='studio_documents'));assert.match(await studioText(),/Studio|Clients actifs/);assert.doesNotMatch(await studioText(),/Note prospect privée/);
   async function studioTab(k){if(size.mobile)await click('.menu-ws');await click('#live-nav [data-tab="'+k+'"]');await until(studioReady,'Studio load '+k);}
   await studioTab('clients');q=await queries();assert.ok(q.some(x=>x.table==='studio_sites'&&x.columns==='id,company_id'));assert.match(await studioText(),/1 site\(s\)/);assert.ok(!q.some(x=>x.table==='studio_finance'));
   await studioTab('documents');q=await queries();assert.ok(q.some(x=>x.table==='studio_documents'&&x.columns==='*'));assert.match(await studioText(),/Brouillon fictif/);assert.ok(!q.some(x=>x.table==='studio_prospects'));await click('#live-content [data-action=preview]');assert.equal(await evaluate('document.getElementById("live-dialog").open'),true);await click('#live-dialog [data-action=close]');
   await studioTab('subscriptions');q=await queries();assert.ok(q.some(x=>x.table==='studio_finance'&&x.columns.includes('subscription_id,period')));assert.match(await studioText(),/Premium/);
   await studioTab('settings');q=await queries();assert.ok(q.some(x=>x.table==='studio_settings'));assert.ok(!q.some(x=>x.table==='studio_finance'));assert.equal(await evaluate('document.querySelector("#live-settings input[name=name]").value'),'Studio fictif');
   await evaluate('(()=>{const r=window.__fixtureRows.studio_settings[0];r.name="Paramètres modifiés ailleurs";r.row_version++;const f=document.querySelector("#live-settings");f.elements.name.value="Ancienne version";f.requestSubmit()})()');await until(studioReady,'settings conflict');assert.equal(await evaluate('window.__fixtureRows.studio_settings[0].name'),'Paramètres modifiés ailleurs');await click('#live-refresh');await until(studioReady,'settings reload');assert.equal(await evaluate('document.querySelector("#live-settings input[name=name]").value'),'Paramètres modifiés ailleurs');
noErrors(label+' private Studio');console.log('OK '+label+' private Studio module navigation and dependencies (mock backend)');count++;
   await studioTab('prospects');await click('#live-content [data-action=add]');await evaluate('(()=>{const f=document.querySelector("#live-form");f.elements.name.value="Nouveau prospect fictif";f.requestSubmit()})()');await until(studioReady,'prospect create');assert.match(await studioText(),/Nouveau prospect fictif/);
   await click('#live-content [data-action=edit][data-id=sp1]');await evaluate('(()=>{const f=document.querySelector("#live-form");f.elements.name.value="Prospect fictif modifié";f.requestSubmit()})()');await until(studioReady,'prospect update');assert.match(await studioText(),/Prospect fictif modifié/);
   await click('#live-content [data-action=edit][data-id=sp1]');await evaluate('(()=>{const r=window.__fixtureRows.studio_prospects.find(r=>r.id==="sp1");r.name="Prospect modifié ailleurs";r.row_version++;const f=document.querySelector("#live-form");f.elements.name.value="Ancienne version";f.requestSubmit()})()');await until(studioReady,'prospect version conflict');assert.match(await evaluate('document.getElementById("live-form-error").textContent'),/Fiche modifiée/);assert.equal(await evaluate('window.__fixtureRows.studio_prospects.find(r=>r.id==="sp1").name'),'Prospect modifié ailleurs');await click('#live-dialog [data-action=close]');await click('#live-refresh');await until(studioReady,'prospect reload after conflict');assert.match(await studioText(),/Prospect modifié ailleurs/);

   await click('#live-content [data-action=add]');await evaluate('(()=>{window.__fixtureWriteFailure="after-commit";const f=document.querySelector("#live-form");f.elements.name.value="Prospect résultat incertain";f.requestSubmit()})()');await until(()=>visible('#login-view'),'Studio uncertain write lock');
   assert.match(await evaluate('document.getElementById("login-status").textContent'),/Résultat de l’écriture non confirmé/);assert.equal(await evaluate('window.__fixtureRows.studio_prospects.filter(r=>r.name==="Prospect résultat incertain").length'),1);assert.equal(await evaluate('document.getElementById("live-content").textContent'),'');
   noErrors(label+' Studio writes');console.log('OK '+label+' private Studio create/edit and uncertain write (mock backend)');count++;


  }

  // Additional viewport checks: only the public surface and fixture-backed private workspaces.
  for(const size of [{width:320,height:740,deviceScaleFactor:2,mobile:true},{width:768,height:1024,deviceScaleFactor:2,mobile:true},{width:1024,height:768,deviceScaleFactor:1,mobile:false}]){
   const label='viewport '+size.width+'px';await rpc('Emulation.setDeviceMetricsOverride',size);
   for(const page of ['index.html','demo-auto.html','demo-beaute.html','demo-artisan.html','demo-restaurant.html','demo-location.html','demo-sport.html']){await navigate(page);await layout(size.width,label+' '+page);noErrors(label+' '+page);}
   await navigate('business.html');await until(()=>visible('#work-view'),label+' Business');await layout(size.width,label+' Business');
   await navigate('studio-prive.html');await until(()=>visible('#private-view'),label+' Studio');await layout(size.width,label+' Studio');
   await navigate('business-admin.html');await until(()=>visible('#work-view'),label+' admin');await layout(size.width,label+' admin');noErrors(label+' admin');
   console.log('OK '+label+' public and private workspace layout checks');count++;
  }
  for(const size of [{width:1440,height:900,deviceScaleFactor:1,mobile:false},{width:393,height:852,deviceScaleFactor:3,mobile:true}]){
   await rpc('Emulation.setDeviceMetricsOverride',size);const label='site '+size.width+'px';
   for(const mode of ['classic','editorial','showcase','compact']){
    await navigate('entreprise.html?site=fixture-alpha&layout='+mode);await until(()=>visible('#site-view'),label+' '+mode);assert.equal(await evaluate('document.body.dataset.layout'),mode);assert.match(await evaluate('document.getElementById("site-services").textContent'),/Prestation fictive/);await layout(size.width,label+' '+mode);
    await evaluate('(()=>{const f=document.querySelector("#site-form");f.elements.name.value="Visiteur fictif";f.elements.email.value="visitor@example.invalid";f.elements.message.value="Demande de rendez-vous fictive";f.elements.desired_date.value="2027-01-15";f.elements.consent.checked=true;f.requestSubmit()})()');await until(()=>evaluate('document.getElementById("site-form-status").textContent.includes("Demande transmise")'),'public form response');assert.equal(await evaluate('window.__fixtureCalls.filter(x=>x.operation==="invoke"&&x.name==="business-inquiry").length'),1);assert.match(await evaluate('window.__fixtureCalls.find(x=>x.operation==="invoke"&&x.name==="business-inquiry")?.body?.message||""'),/Date souhaitée : 2027-01-15/);noErrors(label+' '+mode);
   }
   await navigate('entreprise.html?site=fixture-alpha&basic=1');await until(()=>visible('#site-view'),'basic site');assert.deepEqual(await evaluate('Array.from(document.querySelector("#site-form select").options).map(o=>o.value)'),['other']);
   await navigate('entreprise.html?preview=20000000-0000-4000-8000-000000000001');await until(()=>visible('#site-view'),'private preview');assert.equal(await visible('#site-form'),false);assert.equal(await visible('#site-install'),false);assert.match(await evaluate('document.getElementById("site-title").textContent'),/Brouillon fictif/);
   const img=await evaluate(`(async()=>{const T=window.AlizeonTools,c=document.createElement('canvas');c.width=1800;c.height=1000;const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,c.width,c.height);grad.addColorStop(0,'#1D2420');grad.addColorStop(1,'#A28553');g.fillStyle=grad;g.fillRect(0,0,c.width,c.height);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const file=new File([blob],'fictional.png',{type:'image/png'}),results=[];for(const [limit,dim] of [[40000,400],[180000,1200]]){const data=await T.compressImage(file,limit,dim);const image=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=data});results.push(T.validImage(data,limit)&&Math.max(image.naturalWidth,image.naturalHeight)<=dim);}let refused=false;try{await T.compressImage(new File(['x'],'invalid.txt',{type:'text/plain'}),40000,400)}catch{refused=true}return {results,refused}})()`);
   assert.deepEqual(img,{results:[true,true],refused:true});await evaluate('window.__fixtureAuth("SIGNED_OUT",null)');assert.equal(await visible('#site-view'),false);assert.equal(await evaluate('document.getElementById("site-title").textContent'), '');assert.equal(await evaluate('document.getElementById("site-services").children.length'),0);assert.equal(await evaluate('document.getElementById("site-logo").hasAttribute("src")'),false);noErrors(label+' preview and image compression');console.log('OK '+label+' four layouts, public forms, private preview and image compression');count++;
  }

  const normalUA=await evaluate('navigator.userAgent');
  await rpc('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:3,mobile:true});
  for(const [ua,expected] of [
   ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1','Sur iPhone ou iPad, Safari'],
   ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1','ouvrez l’adresse ci-dessous dans Safari'],
   ['Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36','Sur Android avec Chrome']
  ]){
   await rpc('Emulation.setUserAgentOverride',{userAgent:ua});await navigate('sites/fixture-alpha/');await until(()=>visible('#site-install'),'installation guide');await click('#site-install');
   assert.match(await evaluate('document.getElementById("site-install-intro").textContent'),new RegExp(expected));
   assert.match(await evaluate('document.getElementById("site-install-url").value'),/sites\/fixture-alpha\/$/);
   await click('#site-install-close');assert.equal(await evaluate('document.getElementById("site-install-dialog").open'),false);noErrors('install '+expected);
  }
  await evaluate('(()=>{const e=new Event("beforeinstallprompt");e.prompt=()=>{window.__installPrompted=true;return Promise.resolve()};e.userChoice=Promise.resolve({outcome:"accepted"});dispatchEvent(e)})()');
  await click('#site-install');await until(()=>evaluate('window.__installPrompted===true'),'native install prompt');assert.equal(await visible('#site-install'),false);
  assert.equal(await evaluate('document.querySelector("link[rel=manifest]").getAttribute("href")'),'/sites/fixture-alpha/manifest.webmanifest');
  await rpc('Emulation.setUserAgentOverride',{userAgent:normalUA});console.log('OK installation guidance by browser, public-only visibility and supported native prompt');count++;

  await navigate('backup.html');await until(()=>visible('#backup-create'),'backup authorized');
  await evaluate('(()=>{document.getElementById("backup-password").value="Fictif-password-123";document.getElementById("backup-confirm").value="Fictif-password-123";window.__fixtureAuth("SIGNED_IN",{user:{id:"other-fixture"}})})()');
  assert.equal(await visible('#backup-create'),false);assert.equal(await evaluate('document.getElementById("backup-password").value'), '');assert.equal(await evaluate('document.getElementById("backup-confirm").value'), '');assert.equal(await visible('#backup-inspect'),true);noErrors('backup session');console.log('OK backup identity change clears password fields and leaves local inspection');count++;
  // Full form round trips on an isolated, in-memory transport. No live accounts.
  for(const size of [{width:1440,height:900,deviceScaleFactor:1,mobile:false},{width:393,height:852,deviceScaleFactor:3,mobile:true}]){
   await rpc('Emulation.setDeviceMetricsOverride',size);
   const cid='20000000-0000-4000-8000-000000000001',date='2026-12-02',label='forms '+size.width+'px';
   async function fill(id,values){
    const ok=await evaluate('(()=>{const f=document.getElementById('+JSON.stringify(id)+');for(const [k,v] of Object.entries('+JSON.stringify(values)+')){const e=f.elements.namedItem(k);if(!e)throw Error("Missing field "+k);e.value=v;}if(!f.checkValidity())return Array.from(f.querySelectorAll(":invalid")).map(e=>e.name);f.requestSubmit();return []})()');
    assert.deepEqual(ok,[],id+' invalid form fields');
   }
   async function formCheck(id,dialog){
    const a=await evaluate('(()=>{const f=document.getElementById('+JSON.stringify(id)+'),d=document.getElementById('+JSON.stringify(dialog)+');return {named:!!(d.getAttribute("aria-label")||d.getAttribute("aria-labelledby")),unlabelled:[...f.querySelectorAll("input,select,textarea")].filter(e=>e.type!=="hidden"&&!e.labels?.length&&!e.getAttribute("aria-label")&&!e.getAttribute("aria-labelledby")).map(e=>e.name)}})()');
    assert.equal(a.named,true);assert.deepEqual(a.unlabelled,[]);
    const ax=await rpc('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>n.role?.value==='dialog'&&n.name?.value&&!n.ignored),'Dialog accessible name');
    await layout(size.width,label+' open '+dialog);
   }
   async function tab(prefix,k){if(size.mobile)await click('.menu-ws');await click('#'+prefix+'-nav [data-tab="'+k+'"]');await until(()=>evaluate('!document.getElementById('+JSON.stringify(prefix+'-refresh')+').disabled'),'load '+k);}
   async function roundtrip(prefix,k,table,values,primary='id'){
    await tab(prefix,k);
    await click('#'+prefix+'-content [data-action=add]');
    await formCheck(prefix+'-form',prefix+'-dialog');
    await fill(prefix+'-form',values);
    await until(()=>evaluate('!document.getElementById('+JSON.stringify(prefix+'-dialog')+').open'),'create '+table);
    const id=await evaluate('window.__fixtureRows['+JSON.stringify(table)+'].find(r=>r.notes==='+JSON.stringify(values.notes)+'||r.details?.notes==='+JSON.stringify(values.notes)+')?.['+JSON.stringify(primary)+']');
    assert.ok(id,'Created row '+table);
    await click('#'+prefix+'-content [data-action=edit][data-id="'+id+'"]');
    await fill(prefix+'-form',{notes:'Modifié '+values.notes});
    await until(()=>evaluate('!document.getElementById('+JSON.stringify(prefix+'-dialog')+').open'),'edit '+table);
    await click('#'+prefix+'-refresh');await until(()=>evaluate('!document.getElementById('+JSON.stringify(prefix+'-refresh')+').disabled'),'refresh '+table);
    const row=await evaluate('window.__fixtureRows['+JSON.stringify(table)+'].find(r=>r['+JSON.stringify(primary)+']==='+JSON.stringify(id)+')');
    assert.equal(row.notes??row.details?.notes,'Modifié '+values.notes);assert.ok(row.row_version>=1);await layout(size.width,label+' '+k);noErrors(label+' '+k);
   }
   await navigate('business.html');await until(()=>visible('#work-view'),label+' Business');
   const business=[
    ['catalog','business_catalog',{name:'Prestation test',price:'12.50',duration:'60',active:'yes',notes:'CRUD catalogue'}],
    ['contacts','business_contacts',{name:'Contact test',email:'contact@example.invalid',notes:'CRUD contact '+('X'.repeat(1400))}],
    ['resources','business_resources',{name:'Matériel test',kind:'Matériel',quantity:'2',status:'available',notes:'CRUD ressource'}],
    ['requests','business_requests',{label:'Demande test',kind:'other',status:'pending',amount:'25',notes:'CRUD demande'}],
    ['tasks','business_tasks',{label:'Tâche test',due:date,status:'todo',notes:'CRUD tâche'}],
    ['ledger','business_ledger',{kind:'receipt',amount:'20',entry_date:date,notes:'CRUD recette'}]
   ];
   for(const [k,t,v] of business)await roundtrip('work',k,t,v);
   await tab('work','site');
   assert.equal(await evaluate('document.querySelector("#site-change textarea").maxLength'),1500);
   await fill('site-change',{message:'Demande de modification fictive complète'});
   await until(()=>evaluate('window.__fixtureRows.business_site_change_requests.some(r=>r.message==="Demande de modification fictive complète")'),'site change submitted');
   await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'site change refreshed');
   noErrors(label+' Business forms');console.log('OK '+label+' Business six create/edit round trips and site change');count++;
   await navigate('studio-prive.html');await until(()=>visible('#private-view'),label+' Studio');
   const studio=[
    ['prospects','studio_prospects',{name:'Prospect test',sector:'Automobile',status:'À contacter',notes:'CRUD prospect'}],
    ['clients','studio_clients',{name:'Client test',sector:'Beauté',status:'Actif',notes:'CRUD client'},'company_id'],
    ['sites','studio_sites',{company_id:cid,name:'Site test',status:'En création',url:'https://example.com',notes:'CRUD site'}],
    ['subscriptions','studio_subscriptions',{company_id:'20000000-0000-4000-8000-000000000002',plan:'Pro',status:'En attente',next_due:date,notes:'CRUD abonnement'}],
    ['finance','studio_finance',{company_id:cid,label:'Écriture test',kind:'Recette',entry_date:date,amount:'12.50',notes:'CRUD finance'}],
    ['planning','studio_planning',{company_id:cid,label:'Rendez-vous test',day:date,time_of_day:'14:30',status:'À faire',notes:'CRUD planning'}],
    ['support','studio_support',{company_id:cid,label:'Assistance test',status:'Ouvert',priority:'Normale',notes:'CRUD support'}],
    ['documents','studio_documents',{company_id:cid,label:'Devis test',kind:'Devis',status:'Brouillon',document_date:date,amount:'0',notes:'CRUD document '+('X'.repeat(1400))}]
   ];
   for(const [k,t,v,p] of studio)await roundtrip('live',k,t,v,p);
   await tab('live','settings');await fill('live-settings',{name:'Studio fictif actualisé',client_goal:'12'});
   await until(()=>evaluate('!document.getElementById("live-refresh").disabled'),'settings saved');assert.equal(await evaluate('window.__fixtureRows.studio_settings[0].client_goal'),12);
   noErrors(label+' Studio forms');console.log('OK '+label+' Studio eight create/edit round trips and settings');count++;
  }

  await rpc('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:3,mobile:true});
  await navigate('studio.html');
  await until(()=>visible('.menu-ws'),'demo keyboard menu');
  await rpc('Page.bringToFront');await rpc('Emulation.setFocusEmulationEnabled',{enabled:true});
  await evaluate('document.querySelector(".menu-ws").focus()');assert.equal(await evaluate('document.activeElement===document.querySelector(".menu-ws")'),true);
  async function key(name,code,vk){const p={key:name,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk};await rpc('Input.dispatchKeyEvent',{type:'keyDown',...p,...(name==='Enter'?{text:'\r',unmodifiedText:'\r'}:name===' '?{text:' ',unmodifiedText:' '}: {})});await rpc('Input.dispatchKeyEvent',{type:'keyUp',...p});}
  await key('Enter','Enter',13);assert.equal(await evaluate('document.querySelector(".menu-ws").getAttribute("aria-expanded")'),'true');assert.equal(await evaluate('document.querySelector(".menu-ws").getAttribute("aria-controls")'),'studio-nav');
  await key('Escape','Escape',27);assert.equal(await evaluate('document.querySelector(".menu-ws").getAttribute("aria-expanded")'),'false');assert.equal(await evaluate('document.activeElement===document.querySelector(".menu-ws")'),true);
  await key('Enter','Enter',13);await click('#studio-nav [data-tab="prospects"]');await click('#studio-content [data-action="add"]');
  assert.equal(await visible('#studio-dialog'),true);
  const ax=await rpc('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>n.role?.value==='dialog'&&n.name?.value==='Fiche Studio démo'&&!n.ignored));
  await key('Tab','Tab',9);assert.equal(await evaluate('document.getElementById("studio-dialog").contains(document.activeElement)'),true);
  await key('Escape','Escape',27);assert.equal(await visible('#studio-dialog'),false);
  noErrors('demo keyboard navigation');console.log('OK keyboard menu open/close, focus return, named demo dialog and native Escape');count++;


  // Auth change during getSession must not send a further billing request.
  for(const [page,view,refresh,rootId,lockId] of [['company-billing.html?company=20000000-0000-4000-8000-000000000001','billing-view','billing-refresh','billing-content','billing-lock'],['studio-stripe.html','stripe-private','stripe-refresh','stripe-content','stripe-lock']]){
   await navigate(page);await until(()=>visible('#'+view),page+' billing view');
   await until(()=>evaluate('!document.getElementById('+JSON.stringify(refresh)+').disabled&&window.__fixtureCalls.some(x=>x.operation==="billing")'),page+' initial fictional overview');
   const countBefore=await evaluate('window.__fixtureCalls.filter(x=>x.operation==="billing").length');
   await evaluate('window.__fixturePauseSession=true');await click('#'+refresh);
   await until(()=>evaluate('typeof window.__fixtureResumeSession==="function"'),page+' paused token read');
   await evaluate('(()=>{window.__fixtureAuth("SIGNED_OUT",null);window.__fixtureResumeSession()})()');
   await until(()=>visible('#'+lockId),page+' locked');
   await sleep(100);
   assert.equal(await evaluate('window.__fixtureCalls.filter(x=>x.operation==="billing").length'),countBefore);
   assert.equal(await evaluate('document.getElementById('+JSON.stringify(rootId)+').textContent'),'');
   noErrors(page+' billing identity race');
  }
  console.log('OK both billing screens discard session changes before transport');count++;
  // Focused accessibility audit: real accessibility tree and computed solid colors.
  // This is not a full WCAG conformance test (images, gradients and human checks excluded).
  const accessibilityIssues=[];
  async function checkNames(label){
   const ax=await rpc('Accessibility.getFullAXTree');
   const interactive=new Set(['button','link','textbox','searchbox','combobox','checkbox','radio','slider','spinbutton','switch','menuitem']);
   const bad=ax.nodes.filter(n=>!n.ignored&&interactive.has(n.role?.value)&&!String(n.name?.value||'').trim()).map(n=>({role:n.role.value,id:n.backendDOMNodeId}));
   if(bad.length)accessibilityIssues.push({label,unnamed:bad});
  }
  async function contrast(selector,label){
   const results=await evaluate(`(()=>{const parse=s=>{const m=s.match(/^rgba?\\(([^)]+)\\)$/);return m?m[1].split(',').map(Number):null},blend=(a,b)=>a.slice(0,3).map((v,i)=>v*(a[3]??1)+b[i]*(1-(a[3]??1))),lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);return [...document.querySelectorAll(${JSON.stringify(selector)})].map(e=>{const c=getComputedStyle(e),fg=parse(c.color),stack=[];let n=e;while(n){const style=getComputedStyle(n);if(style.backgroundImage!=='none'||Number(style.opacity)!==1)return null;const bg=parse(style.backgroundColor);if(bg)stack.push(bg);if(bg&&(bg[3]??1)===1)break;n=n.parentElement;}if(!fg)return null;let bg=[255,255,255];for(const layer of stack.reverse())bg=blend(layer,bg);const a=lum(blend(fg,bg)),z=lum(bg);return {ratio:(Math.max(a,z)+.05)/(Math.min(a,z)+.05),foreground:c.color,background:bg,text:e.textContent.trim().slice(0,50)};}).filter(Boolean)})()`);
   assert.ok(results.length,label+' no measurable color pairs');
   for(const v of results)if(v.ratio<4.5)accessibilityIssues.push({label,...v});
   return results.length;
  }
  let pairs=0,views=0;
  await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  for(const page of ['index.html','demo-auto.html','demo-beaute.html','demo-artisan.html','demo-restaurant.html','demo-location.html','demo-sport.html','studio.html']){
   await navigate(page);await checkNames(page);views++;
   if(page==='index.html')pairs+=await contrast('.eyebrow,.setup,.price small','public offers');
   else if(page==='studio.html')pairs+=await contrast('.kpi small,.kpi span','Studio demo KPIs');
   else pairs+=await contrast('#main .v8-kicker,#main .v8-nav button,#main .v8-steps b','demo '+page);
  }
  await navigate('studio-prive.html');await until(()=>visible('#private-view'),'a11y Studio');await checkNames('Studio home');views++;pairs+=await contrast('.kpi small,.kpi span','Studio private KPIs');
  await navigate('business.html');await until(()=>visible('#work-view'),'a11y Business');await checkNames('Business home');views++;pairs+=await contrast('.kpi small,.kpi span','Business KPIs');
  await navigate('business-admin.html');await until(()=>visible('#work-view'),'a11y admin');await checkNames('Admin overview');views++;
  await click('#company-list [data-action=manage]');await until(()=>visible('.company-tabs [aria-current=page]'),'a11y active admin tab');await checkNames('Admin detail');views++;pairs+=await contrast('.company-tabs [aria-current=page]','selected admin tab');
  await navigate('backup.html');await until(()=>visible('#backup-create'),'a11y backup');await checkNames('Backup');views++;
  await navigate('notifications.html?space=business&company=20000000-0000-4000-8000-000000000001');await until(()=>visible('#notify-view'),'a11y notifications');await checkNames('Notifications');views++;
  await navigate('entreprise.html?site=fixture-alpha');await until(()=>visible('#site-view'),'a11y public site');await checkNames('Public client site');views++;
  assert.deepEqual(accessibilityIssues,[],'Accessibility issues: '+JSON.stringify(accessibilityIssues));
  console.log('OK '+views+' accessibility tree views, '+pairs+' solid-color text contrast pairs (WCAG AA 4.5:1 target)');count++;

  // Inert markup sentinel: fixture values must stay text, not become DOM nodes.
  const sentinel='<span data-audit-untrusted="1">Fictif & texte</span>';
  await navigate('business.html');await until(()=>visible('#work-view'),'security Business');
  await evaluate('window.__fixtureRows.business_tasks[0].label='+JSON.stringify(sentinel));
  await click('#work-nav [data-tab="tasks"]');await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'security task');
  assert.equal(await evaluate('document.querySelectorAll("[data-audit-untrusted]").length'),0);
  assert.ok(await evaluate('document.getElementById("work-content").textContent.includes('+JSON.stringify(sentinel)+')'));
  await click('#work-content [data-action=edit]');
  assert.equal(await evaluate('document.querySelector("#work-form input[name=label]").value'),sentinel);
  assert.equal(await evaluate('document.querySelectorAll("[data-audit-untrusted]").length'),0);
  await navigate('studio-prive.html');await until(()=>visible('#private-view'),'security Studio');
  await evaluate('window.__fixtureRows.studio_prospects[0].name='+JSON.stringify(sentinel));
  await click('#live-nav [data-tab="prospects"]');await until(()=>evaluate('!document.getElementById("live-refresh").disabled'),'security prospect');
  assert.equal(await evaluate('document.querySelectorAll("[data-audit-untrusted]").length'),0);
  assert.ok(await evaluate('document.getElementById("live-content").textContent.includes('+JSON.stringify(sentinel)+')'));
  await navigate('business-admin.html');await until(()=>visible('#work-view'),'security admin');
  await evaluate('window.__fixtureRows.companies[0].name='+JSON.stringify(sentinel));await click('#work-refresh');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'security admin refresh');
  assert.equal(await evaluate('document.querySelectorAll("[data-audit-untrusted]").length'),0);
  assert.ok(await evaluate('document.getElementById("work-content").textContent.includes('+JSON.stringify(sentinel)+')'));
  noErrors('inert untrusted markup');console.log('OK untrusted markup stays text in Business, Studio, administration and form fields');count++;


  // V2: browser isolation, package validation, company-specific Business configuration.
  await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await navigate('entreprise.html?site=fixture-alpha&custom=1');await until(()=>visible('#custom-site iframe'),'V2 custom showcase');
  assert.equal(await evaluate('document.querySelector("#custom-site iframe").getAttribute("sandbox")'),'');
  assert.match(await evaluate('document.querySelector("#custom-site iframe").srcdoc'),/Salon fictif/);
  assert.equal(await evaluate('document.querySelector("#custom-site iframe").contentDocument===null'),true);
  assert.equal(await visible('#site-form'),true);
  const invalid=await evaluate(`(()=>{const P=window.AlizeonPackages,base={title:'Test',css:'p{color:#222}'},cases=['<script>test</script>','<img src="https://example.invalid/x" alt="x">','<p onclick="test">x</p>','<a href="javascript:test">x</a>','<iframe src="https://example.invalid">x</iframe>','<form><input></form>','<svg><text>x</text></svg>'];return cases.map(html=>{try{P.documentFor({...base,html},document);return false}catch{return true}})})()`);
  assert.ok(invalid.every(Boolean));await layout(1440,'V2 imported site');
  // Pixel-level proof that the sandboxed document is rendered by Chromium, including OOPIFs.
  async function renderedColor(){
   const rect=await evaluate('(()=>{const r=document.querySelector("#custom-site iframe").getBoundingClientRect();return {x:r.x+window.scrollX+9,y:r.y+window.scrollY+9}})()');
   const shot=await rpc('Page.captureScreenshot',{format:'png',clip:{x:Math.floor(rect.x),y:Math.floor(rect.y),width:1,height:1,scale:1}});
   const png=Buffer.from(shot.data,'base64'),chunks=[];let offset=8,depth,kind;
   while(offset+12<=png.length){const size=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8),data=png.subarray(offset+8,offset+8+size);if(type==='IHDR'){depth=data[8];kind=data[9];}if(type==='IDAT')chunks.push(data);offset+=size+12;}
   assert.equal(depth,8);assert.ok([2,6].includes(kind),'PNG color type '+kind);
   const scan=require('node:zlib').inflateSync(Buffer.concat(chunks));
   return '#'+scan.subarray(1,4).toString('hex');
  }
  await until(async()=>await renderedColor()==='#f9eee5','V2 actual rendered salon background');
  await rpc('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:3,mobile:true});
  await navigate('entreprise.html?site=fixture-beta&custom=1');await until(()=>visible('#custom-site iframe'),'V2 second site');
  assert.match(await evaluate('document.querySelector("#custom-site iframe").srcdoc'),/Atelier fictif/);
  assert.match(await evaluate('document.querySelector("#custom-site iframe").srcdoc'),/#15232d/);
  assert.equal(await evaluate('document.querySelector("#custom-site iframe").getBoundingClientRect().height'),850);
  await layout(393,'V2 second site mobile');
  await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await navigate('entreprise.html?preview=20000000-0000-4000-8000-000000000001&custom=1');await until(()=>visible('#custom-site iframe'),'V2 private preview');assert.equal(await visible('#site-form'),false);
  await evaluate('window.__fixtureAuth("SIGNED_OUT",null)');assert.equal(await evaluate('document.querySelector("#custom-site iframe")===null'),true);
  await navigate('business.html?custom=1');await until(()=>visible('#work-view'),'V2 customized Business');
  assert.equal(await evaluate('document.getElementById("work-name").textContent'),'Salon sur mesure');
  assert.equal(await evaluate('document.querySelector("#work-nav button").dataset.tab'),'requests');
  assert.equal(await evaluate('document.querySelector("#work-nav [data-tab=resources]")===null'),true);
  assert.equal(await evaluate('document.querySelector("#work-nav [data-tab=requests]").textContent'),'Mes rendez-vous');
  await click('#work-nav [data-tab=extensions]');await until(()=>visible('[data-action=extension-add]'),'V2 custom module');
  await click('[data-action=extension-add]');await evaluate('(()=>{const f=document.querySelector("#extension-form");f.elements.custom_client.value="Client fictif";f.elements.custom_teinte.value="Brun";f.elements.custom_date.value="2026-12-03";f.requestSubmit()})()');
  await until(()=>evaluate('window.__fixtureRows.business_custom_records.length===1'),'V2 custom record');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'V2 extension refreshed');
  assert.match(await evaluate('document.getElementById("work-content").textContent'),/Client fictif/);
  await click('[data-action=extension-edit]');await evaluate('(()=>{const f=document.querySelector("#extension-form");f.elements.custom_teinte.value="Châtain";f.requestSubmit()})()');
  await until(()=>evaluate('window.__fixtureRows.business_custom_records[0].data.teinte==="Châtain"'),'V2 custom record edit');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'V2 edited record refreshed');
  const searchExtension=async(value)=>evaluate('(()=>{const el=document.getElementById("work-search");el.value='+JSON.stringify(value)+';el.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await searchExtension('CHATAIN');
  assert.equal(await visible('[data-action=extension-edit]'),true);
  await searchExtension('aucune-correspondance');
  assert.equal(await visible('[data-action=extension-edit]'),false);
  assert.match(await evaluate('document.getElementById("work-content").textContent'),/Aucune fiche ne correspond/);
  await searchExtension('');
  assert.equal(await visible('[data-action=extension-edit]'),true);
  // 85 additional fictitious records: verify actual page boundaries and return navigation.
  await evaluate('(()=>{const rows=window.__fixtureRows.business_custom_records,base=rows[0];for(let i=0;i<85;i++)rows.push({...base,id:"30000000-0000-4000-8000-"+String(i+1).padStart(12,"0"),created_at:new Date(Date.UTC(2025,0,1,0,i)).toISOString(),data:{...base.data,client:"Pagination "+i}});})()');
  await click('#work-refresh');
  await until(()=>visible('[data-action=extension-next]'),'V2 first page next');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),40);
  await click('[data-action=extension-next]');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.getElementById("work-content").textContent.includes("Page 2")'),'V2 second page');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),40);
  await click('[data-action=extension-next]');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.getElementById("work-content").textContent.includes("Page 3")'),'V2 last page');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),6);
  assert.equal(await visible('[data-action=extension-next]'),false);
  await click('[data-action=extension-prev]');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.getElementById("work-content").textContent.includes("Page 2")'),'V2 previous page');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),40);


  await evaluate('(()=>{const f=document.getElementById("extension-global-form");f.elements.query.value="Pagination 0";f.requestSubmit()})()');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.getElementById("work-content").textContent.includes("Pagination 0")'),'V2 global search finds older record');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),1);
  assert.equal(await visible('[data-action=extension-next]'),false);
  await evaluate('(()=>{const f=document.getElementById("extension-global-form");f.elements.query.value="Pagination";f.requestSubmit()})()');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.querySelectorAll("[data-action=extension-edit]").length===40'),'V2 global search first page');
  await click('[data-action=extension-next]');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled && document.getElementById("work-content").textContent.includes("Page 2")'),'V2 global search second page');
  assert.equal(await evaluate('document.querySelectorAll("[data-action=extension-edit]").length'),40);
  await navigate('business.html?company=20000000-0000-4000-8000-000000000002&custom=1');await until(()=>visible('#work-view'),'V2 Essentiel company');
  assert.equal(await evaluate('document.getElementById("work-name").textContent'),'Atelier indépendant');
  assert.equal(await evaluate('document.querySelector("#work-nav [data-tab=extensions]")===null'),true);
  assert.equal(await evaluate('document.querySelector("#work-nav [data-tab=ledger]")===null'),true);
  assert.equal(await evaluate('document.querySelector("#work-nav [aria-current=page]").dataset.tab'),'home');
  noErrors('V2 custom package isolation');console.log('OK V2 site sandbox, private preview, forbidden markup and per-company plan-safe customization');count++;
  await navigate('business-admin.html?company=20000000-0000-4000-8000-000000000001');await until(()=>visible('.company-tabs [data-section=site]'),'V2 company detail');await click('.company-tabs [data-section=site]');await until(()=>visible('#custom-site-form'),'V2 importer');
  assert.equal(await evaluate('document.querySelector("#site-draft-admin")===null'),true);
  assert.equal(await evaluate('document.querySelector("[data-action=publish-site]").disabled'),true);
  const packageData={format:'alizeon-site',schema:1,company:'fixture-alpha',site:{title:'Salon importé',html:'<h1>Salon de test</h1>',css:'h1{color:#333}'}};
  await evaluate('(()=>{const f=document.querySelector("#custom-site-form"),dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(JSON.stringify(packageData))+'],"site.alizeon.json",{type:"application/json"}));f.elements.package_file.files=dt.files;window.confirm=()=>true;f.requestSubmit()})()');
  await until(()=>evaluate('window.__fixtureRows.business_site_settings.some(x=>x.custom_site?.title==="Salon importé")'),'V2 saved draft');
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'V2 draft refresh');
  assert.equal(await evaluate('document.querySelector("[data-action=publish-site]").disabled'),false);
  assert.equal(await evaluate('window.__fixtureRows.business_public_sites.some(x=>x.custom_site!=null)'),false);
  await click('.company-tabs [data-section=business]');await until(()=>visible('#custom-business-form'),'V2 Business editor');
  await evaluate('(()=>{const f=document.querySelector("#custom-business-form");f.elements.title.value="Espace Alpha personnalisé";f.elements.label_requests.value="Rendez-vous Alpha";f.elements.hide_resources.checked=true;f.requestSubmit()})()');
  await until(()=>evaluate('window.__fixtureRows.companies[0].business_config?.title==="Espace Alpha personnalisé"'),'V2 saved Business configuration');
  assert.equal(await evaluate('window.__fixtureRows.companies[1].business_config==null'),true);
  await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'V2 editor refreshed');
  const extData={format:'alizeon-extension',schema:1,company:'fixture-alpha',module:{key:'loyalty',title:'Fidélité',fields:[{key:'client',label:'Client',type:'text',required:true},{key:'points',label:'Points',type:'number'}]}};
  await evaluate('(()=>{const f=document.querySelector("#import-extension-form"),dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(JSON.stringify(extData))+'],"extension.alizeon.json",{type:"application/json"}));f.elements.package_file.files=dt.files;f.requestSubmit()})()');
  await until(()=>evaluate('window.__fixtureRows.companies[0].business_config?.modules.some(m=>m.key==="loyalty")'),'V2 extension import');
  assert.equal(await evaluate('window.__fixtureRows.companies[0].business_config.title'),'Espace Alpha personnalisé');
  async function importConfig(format,business,accept){
   await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'V2 importer ready');
   const file=JSON.stringify({format,business,company:'fixture-alpha',schema:1});
   await evaluate('(()=>{const f=document.querySelector("#import-business-form"),dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(file)+'],"config.json"));f.elements.package_file.files=dt.files;window.__lastPrompt=null;window.confirm=text=>{window.__lastPrompt=text;return '+JSON.stringify(accept)+'};f.requestSubmit()})()');
   await until(()=>evaluate('window.__lastPrompt!==null&&!document.getElementById("work-refresh").disabled'),'V2 import decision');
   return evaluate('window.__lastPrompt');
  }
  assert.match(await importConfig('alizeon-business',{title:'Nouveau'},false),/Remplacer.*Fidélité/);
  assert.equal(await evaluate('document.querySelector("#work-status").textContent'),'Opération annulée.');
  assert.equal(await evaluate('document.querySelector("#work-status").classList.contains("error")'),false);
  assert.equal(await evaluate('window.__fixtureRows.companies[0].business_config.title'),'Espace Alpha personnalisé');
  assert.match(await importConfig('alizeon-business-patch',{intro:'Nouveau message'},true),/conserver ses modules/);
  assert.ok(await evaluate('window.__fixtureRows.companies[0].business_config.modules.some(m=>m.key==="loyalty")'));
  await importConfig('alizeon-business',{title:'Nouveau'},true);
  assert.equal(await evaluate('window.__fixtureRows.companies[0].business_config.modules.length'),0);
  await click('[data-action=restore-business-config]');
  await until(()=>evaluate('window.__fixtureRows.companies[0].business_config.intro==="Nouveau message"'),'V2 restoration');
  assert.ok(await evaluate('window.__fixtureRows.companies[0].business_config.modules.some(m=>m.key==="loyalty")'));
  noErrors('V2 import and editor');console.log('OK V2 import saves draft only, editor saves target company only');count++;

  await navigate('carte.html#'+'a'.repeat(64));await until(()=>visible('#customer-card'),'private loyalty card');assert.match(await evaluate('document.body.textContent'),/7 tampon/);assert.match(await evaluate('document.body.textContent'),/Lavage offert/);assert.equal(await evaluate('document.querySelector("#card-site").getAttribute("href")'),'/sites/fixture-alpha/');
  await navigate('carte.html#invalid');await until(async()=>/Lien de carte invalide/.test(await evaluate('document.body.textContent')),'invalid card');assert.equal(await visible('#customer-card'),false);noErrors('customer card');count++;
  // Optional independent axe-core audit, installed only in the isolated CI runner.
  if(process.env.AXE_SOURCE){
   const axeSource=fs.readFileSync(process.env.AXE_SOURCE,'utf8');
   const results=[];
   async function axeAudit(label){
    await evaluate(axeSource+'\n;true');
    const findings=await evaluate(`(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations','incomplete','passes']});return {version:r.testEngine.version,passes:r.passes.length,incomplete:r.incomplete.map(x=>({id:x.id,nodes:x.nodes.length})),violations:r.violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}})()`);
    results.push({label,...findings});console.log('AXE '+JSON.stringify({label,version:findings.version,passes:findings.passes,incomplete:findings.incomplete,violations:findings.violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.slice(0,8)}))}));
   }
   for(const size of [{width:1440,height:900,deviceScaleFactor:1,mobile:false},{width:393,height:852,deviceScaleFactor:3,mobile:true}]){
    await rpc('Emulation.setDeviceMetricsOverride',size);
    const label=' '+size.width+'px';
    for(const page of ['index.html','demo-auto.html','demo-beaute.html','demo-artisan.html','demo-restaurant.html','demo-location.html','demo-sport.html','studio.html','prototype.html','stripe-test-result.html','offline-studio.html','404.html']){
     await navigate(page);await axeAudit(page+label);
    }
    for(const [page,selector] of [['business.html','#work-view'],['studio-prive.html','#private-view'],['business-admin.html','#work-view'],['company-billing.html?company=20000000-0000-4000-8000-000000000001','#billing-view'],['studio-stripe.html','#stripe-private'],['backup.html','#backup-create'],['notifications.html?space=business&company=20000000-0000-4000-8000-000000000001','#notify-view'],['entreprise.html?site=fixture-alpha','#site-view']]){
     await navigate(page);await until(()=>visible(selector),'axe '+page);await axeAudit(page+label);
    }
   }
   await rpc('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:3,mobile:true});
   for(const [page,selector] of [['business.html?audit-locked=1','#auth-view'],['studio-prive.html?audit-locked=1','#login-view'],['business-admin.html?audit-locked=1','#auth-view']]){
    await navigate(page);await until(()=>visible(selector),'axe locked '+page);await axeAudit(page);
   }
   await navigate('business.html');await until(()=>visible('#work-view'),'axe form Business');await click('.menu-ws');await click('#work-nav [data-tab="tasks"]');await until(()=>evaluate('!document.getElementById("work-refresh").disabled'),'axe task load');await click('#work-content [data-action=add]');await axeAudit('Business task form mobile');
   await navigate('studio-prive.html');await until(()=>visible('#private-view'),'axe form Studio');await click('.menu-ws');await click('#live-nav [data-tab="prospects"]');await until(()=>evaluate('!document.getElementById("live-refresh").disabled'),'axe prospect load');await click('#live-content [data-action=add]');await axeAudit('Studio prospect form mobile');
   const summary={views:results.length,violationViews:results.filter(x=>x.violations.length).length,violationRules:[...new Set(results.flatMap(x=>x.violations.map(y=>y.id)))],incompleteViews:results.filter(x=>x.incomplete.length).length};
   console.log('AXE SUMMARY '+JSON.stringify(summary));
   assert.equal(summary.violationViews,0,'Axe found reproducible violations; inspect per-view logs. Incomplete findings require human review.');
   count++;
  }
  console.log(count+' real-browser scenario groups passed (desktop and mobile emulation)');
 }finally{if(ws)ws.close();if(chrome)chrome.kill();await new Promise(r=>server.close(r));await sleep(150);fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
