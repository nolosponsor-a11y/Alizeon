'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const files=fs.readdirSync(root).filter(x=>x.endsWith('.html')).sort();
let refs=0,ids=0,externalScripts=0;
function checkLocal(page,url){
 if(!url||url.startsWith('#')||/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url))return;
 let clean=url.split(/[?#]/)[0].replace(/^\//,'');
 if(!clean)clean='index.html';
 const p=path.resolve(root,clean);
 assert.ok(p===root||p.startsWith(root+path.sep),page+' references a path outside the site');
 const candidates=[p,p+'.html',path.join(p,'index.html')];
 assert.ok(candidates.some(x=>fs.existsSync(x)&&fs.statSync(x).isFile()),page+' missing local resource: '+url);
 refs++;
}
for(const name of files){
 let html=fs.readFileSync(path.join(root,name),'utf8').replace(/<!--[^]*?-->/g,'').replace(/(<script\b[^>]*>)[^]*?<\/script>/gi,'$1').replace(/(<style\b[^>]*>)[^]*?<\/style>/gi,'$1');
 assert.match(html,/<html\b[^>]*\blang=["']fr["']/i,name+' missing French language');
 assert.match(html,/<title>[^<]+<\/title>/i,name+' missing title');
 assert.match(html,/<meta\b[^>]*name=["']viewport["']/i,name+' missing viewport');
 assert.match(html,/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i,name+' missing beta noindex');
 for(const img of html.matchAll(/<img\b[^>]*>/gi))assert.match(img[0],/\balt=["'][^"']*["']/i,name+' image missing alt attribute');
 for(const d of html.matchAll(/<dialog\b[^>]*>/gi))assert.match(d[0],/\baria-(?:label|labelledby)=["'][^"']+["']/i,name+' dialog missing accessible name');
 for(const m of html.matchAll(/<script\b[^>]*\bsrc=["']https:\/\/[^"']+["'][^>]*>/gi)){
  assert.ok(m[0].includes("src=\"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js\""),name+' unapproved external script');
  assert.ok(m[0].includes("integrity=\"sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ\""),name+' missing SDK integrity');
  assert.match(m[0],/\bcrossorigin=["']anonymous["']/i,name+' SDK crossorigin missing');
  externalScripts++;
 }
 const csp=Array.from(html.matchAll(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"[^>]*>/gi));
 assert.equal(csp.length,1,name+' missing or duplicate CSP');
 const policy=csp[0][1].split(';').map(s=>s.trim()).filter(Boolean);
 const directives=new Map(policy.map(s=>[s.split(/\s+/)[0],s.split(/\s+/).slice(1)]));
 for(const k of ['default-src','base-uri','form-action','object-src'])assert.deepEqual(directives.get(k),["'none'"],name+' restrictive '+k);
 const script=directives.get('script-src');assert.ok(script?.length&&script.every(x=>["'none'","'self'","https://cdn.jsdelivr.net"].includes(x)),name+' insecure script source');
 assert.doesNotMatch(html,/<[a-z][^>]*\son[a-z]+=["']/i,name+' inline event handler');
 const seen=new Set();
 for(const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)){assert.ok(!seen.has(m[1]),name+' duplicate ID: '+m[1]);seen.add(m[1]);ids++;}
 for(const m of html.matchAll(/<(?:script|link|img|a|source)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["'][^>]*>/gi))checkLocal(name,m[1]);
}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'studio.webmanifest'),'utf8'));
checkLocal('studio.webmanifest',manifest.start_url);
for(const icon of manifest.icons){checkLocal('studio.webmanifest',icon.src);if(icon.type==='image/png'&&/^\d+x\d+$/.test(icon.sizes)){const png=fs.readFileSync(path.join(root,icon.src));assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes,'manifest PNG dimensions');}}
console.log(files.length+' HTML pages, '+ids+' IDs and '+refs+' local references verified');

assert.equal(externalScripts,8,'Unexpected external scripts count');console.log('OK '+externalScripts+' SDK script tags pinned with verified SRI');
