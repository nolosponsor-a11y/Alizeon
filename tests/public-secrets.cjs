'use strict';
// Check only public frontend source. Never print matched secret values.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=fs.readdirSync(root).filter(x=>/\.(?:js|html|json|webmanifest|css)$/.test(x)&&fs.statSync(path.join(root,x)).isFile());
const patterns=[['Stripe secret',/\b(?:sk|rk)_(?:live|test)_[a-zA-Z0-9]{16,}/],['Stripe webhook secret',/\bwhsec_[A-Za-z0-9]{16,}/],['Supabase secret',/\bsb_secret_[A-Za-z0-9_-]{16,}/],['Private key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],['GitHub token',/\b(?:ghp_|github_pat_)[a-zA-Z0-9_]{20,}/]];
const issues=[];
for(const file of files){
 const source=fs.readFileSync(path.join(root,file),'utf8');
 for(const [kind,re] of patterns)if(re.test(source))issues.push(file+': '+kind);
 for(const token of source.matchAll(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){
  try{const p=JSON.parse(Buffer.from(token[0].split('.')[1],'base64url').toString('utf8'));if(p.role!=='anon')issues.push(file+': unexpected JWT role');}
  catch{issues.push(file+': unparseable JWT');}
 }
}
if(issues.length){console.error(issues.join('\n'));process.exitCode=1;}else console.log(files.length+' public frontend files scanned; no recognized secret pattern');
