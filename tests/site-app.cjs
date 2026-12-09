'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const source=fs.readFileSync('functions/sites/[[path]].js','utf8');
let site={title:'Atelier & Réunion',theme:'ocean'},calls=0;
const handler=new Function('fetch',source.replace('export async function','async function')+';return onRequest;')(async url=>{calls++;assert.equal(new URL(url).hostname,'cwahvlahpfnpdkxwptju.supabase.co');return Response.json(site?[site]:[])});
const request=async path=>handler({request:new Request('https://alizeon.pages.dev/sites/'+path),params:{path:path.split('/')},env:{ASSETS:{fetch:async()=>new Response(fs.readFileSync('entreprise.html','utf8'))}}});
(async()=>{
 const a=await (await request('alpha/manifest.webmanifest')).json(),b=await (await request('beta/manifest.webmanifest')).json();assert.notEqual(a.id,b.id);assert.equal(a.scope,'/sites/alpha/');assert.equal(a.start_url,a.id);assert.equal(a.name,site.title);assert.equal(a.icons.length,2);
 for(const size of [192,512]){const r=await request('alpha/icon-'+size+'.png');const png=Buffer.from(await r.arrayBuffer());assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);let at=8,bytes=[];while(at<png.length){const n=png.readUInt32BE(at),type=png.toString('ascii',at+4,at+8);if(type==='IDAT')bytes.push(png.subarray(at+8,at+8+n));at+=n+12;}assert.equal(zlib.inflateSync(Buffer.concat(bytes)).length,(size*3+1)*size);}
 const shell=await (await request('alpha/')).text();assert.match(shell,/href="\/sites\/alpha\/manifest.webmanifest"/);assert.match(shell,/src="\/business-site.js"/);assert.match(shell,/Atelier &amp; Réunion/);assert.ok(!shell.includes('<base'));
 assert.equal((await request('alpha')).status,308);assert.equal((await request('alpha/nope')).status,404);assert.equal((await request('bad%3C/')).status,404);
 const sw=await (await request('alpha/sw.js')).text();assert.match(sw,/\/sites\/alpha\//);assert.ok(!sw.includes('caches.'));assert.ok(!sw.includes('localStorage'));
 site=null;assert.equal((await request('alpha/manifest.webmanifest')).status,404);assert.equal((await request('alpha/')).status,404);
 console.log('PASS distinct company app identities, PNG decoding, escaping, scoped worker, unpublished sites');
})().catch(e=>{console.error(e);process.exit(1)});
