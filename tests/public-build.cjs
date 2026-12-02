'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
for(const forbidden of ['docs','tests','supabase','.github','README.md','.git'])assert.ok(!fs.existsSync(path.join(dist,forbidden)),forbidden+' included in deployment');
for(const f of fs.readdirSync(dist)){if(f==='assets')continue;assert.ok(fs.statSync(path.join(dist,f)).isFile());assert.deepEqual(fs.readFileSync(path.join(dist,f)),fs.readFileSync(path.join(root,f)));}
assert.ok(fs.existsSync(path.join(dist,'assets','logo.svg')));
console.log('OK deployment excludes documentation, tests, database sources and repository metadata');
