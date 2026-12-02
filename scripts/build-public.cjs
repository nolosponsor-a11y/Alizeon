'use strict';
// Prepare only public web assets. No credentials, tests, SQL or working documents.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
if(path.dirname(dist)!==root||path.basename(dist)!=='dist')throw Error('Unsafe output directory');
if(fs.existsSync(dist)&&fs.lstatSync(dist).isSymbolicLink())throw Error('Output is a symbolic link');
fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist);
const allowed=/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:html|js|css|webmanifest)$/;
const files=fs.readdirSync(root).filter(x=>x==='_headers'||x==='_redirects'||x==='robots.txt'||allowed.test(x));
for(const file of files){const src=path.join(root,file);if(!fs.lstatSync(src).isFile())throw Error('Unexpected public entry '+file);fs.copyFileSync(src,path.join(dist,file));}
const assets=path.join(root,'assets');fs.mkdirSync(path.join(dist,'assets'));
for(const file of fs.readdirSync(assets)){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:svg|png|jpe?g|webp|ico|woff2?)$/.test(file)||!fs.lstatSync(path.join(assets,file)).isFile())throw Error('Unexpected asset '+file);
 fs.copyFileSync(path.join(assets,file),path.join(dist,'assets',file));
}
for(const file of ['index.html','studio-prive.html','business.html','entreprise.html','studio-sw.js','_headers'])if(!fs.existsSync(path.join(dist,file)))throw Error('Missing public asset '+file);
console.log('Public build: '+files.length+' root files and '+fs.readdirSync(path.join(dist,'assets')).length+' assets in dist/');
