'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
for(const forbidden of ['docs','tests','supabase','.github','README.md','.git'])assert.ok(!fs.existsSync(path.join(dist,forbidden)),forbidden+' included in deployment');
for(const f of fs.readdirSync(dist)){if(f==='assets'||f==='release.json')continue;assert.ok(fs.statSync(path.join(dist,f)).isFile());assert.deepEqual(fs.readFileSync(path.join(dist,f)),fs.readFileSync(path.join(root,f)));}
assert.ok(fs.existsSync(path.join(dist,'assets','logo.svg')));
console.log('OK deployment excludes documentation, tests, database sources and repository metadata');

const release=JSON.parse(fs.readFileSync(path.join(dist,'release.json'),'utf8'));
assert.equal(release.schema,1);assert.equal(release.version,'0.9.2');
assert.equal(release.commit,process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||null);
for(const [name,hash] of Object.entries(release.files)){assert.match(hash,/^[a-f0-9]{64}$/);assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dist,name))).digest('hex'),hash);}
assert.deepEqual(Object.keys(release.files).sort(),[...fs.readdirSync(dist).filter(x=>!['assets','_headers','_redirects','release.json'].includes(x)),...fs.readdirSync(path.join(dist,'assets')).map(x=>'assets/'+x)].sort());
const headers=fs.readFileSync(path.join(dist,'_headers'),'utf8');
assert.equal((headers.match(/X-Robots-Tag:/g)||[]).length,1);
assert.match(headers,/^\/\*\n(?:  [^\n]+\n)*  X-Robots-Tag: noindex, nofollow/m);
for(const route of ['studio-prive','business','business-admin','entreprise','studio-stripe','company-billing','notifications','backup','release.json']){
 for(const p of route.includes('.')?[route]:[route,route+'.html'])assert.ok(headers.includes('/'+p+'\n  Cache-Control: no-store'),p+' cache policy');
}
console.log('OK deployment revision manifest, content hashes and beta cache/indexing policies');

const redirects=fs.readFileSync(path.join(dist,'_redirects'),'utf8').trim().split('\n').filter(l=>!l.startsWith('#'));
const expectedRules=["/docs /ressource-non-publiee 302","/docs/* /ressource-non-publiee 302","/tests /ressource-non-publiee 302","/tests/* /ressource-non-publiee 302","/supabase /ressource-non-publiee 302","/supabase/* /ressource-non-publiee 302","/scripts /ressource-non-publiee 302","/scripts/* /ressource-non-publiee 302","/.github /ressource-non-publiee 302","/.github/* /ressource-non-publiee 302","/dist /ressource-non-publiee 302","/dist/* /ressource-non-publiee 302","/README.md /ressource-non-publiee 302","/.gitignore /ressource-non-publiee 302"];
assert.deepEqual(redirects,expectedRules);assert.ok(!fs.existsSync(path.join(dist,'ressource-non-publiee')));assert.ok(fs.existsSync(path.join(dist,'404.html')));
console.log('OK scoped temporary redirects, no public application route affected');
