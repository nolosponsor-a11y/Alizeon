'use strict';
// Prepare only public web assets. No credentials, tests, SQL or working documents.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
if(path.dirname(dist)!==root||path.basename(dist)!=='dist')throw Error('Unsafe output directory');
if(fs.existsSync(dist)&&fs.lstatSync(dist).isSymbolicLink())throw Error('Output is a symbolic link');
fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist);
// Explicit allowlist: a future root-level JS/HTML file is not automatically public.
const files=["carte.html","carte.js","_routes.json","alizeon-packages.js","_redirects","404.html","_headers","app.js","backup.html","backup.js","business-admin.html","business-admin.js","business-common.js","business-model.js","business-site.js","business.css","business.html","business.js","company-billing.html","company-billing.js","demo-artisan.html","demo-auto.html","demo-beaute.html","demo-location.html","demo-model.js","demo-restaurant.html","demo-sport.html","demo-v2.css","demo-v8.css","demo-v8.js","demo.js","entreprise.html","experience.css","index.html","notifications.html","notifications.js","offline-studio.html","prototype.html","site-install.js","stripe-test-result.html","studio-live-model.js","studio-live.css","studio-live.js","studio-model.js","studio-prive.html","studio-pwa.js","studio-stripe.html","studio-stripe.js","studio-sw.js","studio.css","studio.html","studio.js","studio.webmanifest","style.css","workspace-tools.js","workspace-ui.css","workspace-ui.js"];
for(const file of files){const src=path.join(root,file);if(!fs.lstatSync(src).isFile())throw Error('Unexpected public entry '+file);fs.copyFileSync(src,path.join(dist,file));}
const assets=path.join(root,'assets');fs.mkdirSync(path.join(dist,'assets'));
for(const file of fs.readdirSync(assets)){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:svg|png|jpe?g|webp|ico|woff2?)$/.test(file)||!fs.lstatSync(path.join(assets,file)).isFile())throw Error('Unexpected asset '+file);
 fs.copyFileSync(path.join(assets,file),path.join(dist,'assets',file));
}
for(const file of ['index.html','studio-prive.html','business.html','entreprise.html','studio-sw.js','_headers'])if(!fs.existsSync(path.join(dist,file)))throw Error('Missing public asset '+file);
const commit=process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||null;
if(commit!==null&&!/^[a-f0-9]{40}$/i.test(commit))throw Error('Invalid build commit');
const names=[...files.filter(x=>!['_headers','_redirects'].includes(x)),...fs.readdirSync(path.join(dist,'assets')).map(x=>'assets/'+x)].sort();
const manifest={schema:1,version:'0.9.2',commit,files:Object.fromEntries(names.map(name=>[name,createHash('sha256').update(fs.readFileSync(path.join(dist,name))).digest('hex')]))};
fs.writeFileSync(path.join(dist,'release.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Public build: '+files.length+' root files and '+fs.readdirSync(path.join(dist,'assets')).length+' assets in dist/');
