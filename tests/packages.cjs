'use strict';
const assert=require('node:assert/strict');
require('../alizeon-packages.js');
const P=globalThis.AlizeonPackages,slug='salon-test';
const pkg={format:'alizeon-site',schema:1,company:slug,site:{title:'Salon',html:'<section><h1>Salon</h1></section>',css:'section{background:#eee}'}};
assert.deepEqual(P.parse(JSON.stringify(pkg),slug,'alizeon-site'),pkg.site);
for(const invalid of [{...pkg,company:'other'},{...pkg,schema:2},{...pkg,format:'alizeon-business'},{...pkg,unknown:1},{...pkg,site:{...pkg.site,css:'@import "https://example.invalid"'}},{...pkg,site:{...pkg.site,css:'</style>'}},{...pkg,site:{...pkg.site,html:'x'.repeat(480001)}}])assert.throws(()=>P.parse(JSON.stringify(invalid),slug,'alizeon-site'));
const cfg={format:'alizeon-business',schema:1,company:slug,business:{title:'Salon',theme:'beauty',labels:{requests:'Mes rendez-vous'},hidden:['resources'],order:['requests','home']}};
const c=P.parse(JSON.stringify(cfg),slug,'alizeon-business');
assert.deepEqual(P.visible(c,k=>['home','requests','site','resources'].includes(k)),['requests','home','site']);
for(const x of [{hidden:['home']},{hidden:['site']},{order:['home','home']},{labels:{admin:'Bad'}},{theme:'wrong'},{code:'bad'}])assert.throws(()=>P.config(x));
assert.deepEqual(P.visible({},k=>k==='home'||k==='site'),['home','site']);
console.log('OK package schema, target, limits, configuration and module allowlist');

const {deflateRawSync}=require('node:zlib');
function zip(raw,method=0,filename='package.json'){
 const bytes=Buffer.from(raw),name=Buffer.from(filename),data=method===8?deflateRawSync(bytes):bytes,crc=P.crc32(bytes),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(name.length,26);
 central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(method,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(data.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+data.length,16);
 return Buffer.concat([local,name,data,central,name,end]);
}
(async()=>{
 for(const method of [0,8])assert.deepEqual(await P.readFile(new Blob([zip(JSON.stringify(pkg),method)]),slug,'alizeon-site'),pkg.site);
 assert.deepEqual(await P.readFile(new Blob([JSON.stringify(pkg)]),slug,'alizeon-site'),pkg.site);
 const damaged=zip(JSON.stringify(pkg));damaged[45]^=1;
 for(const bytes of [damaged,zip(JSON.stringify(pkg),0,'../package.json'),zip('x'.repeat(620000),8),Buffer.from('PK')])await assert.rejects(()=>P.readFile(new Blob([bytes]),slug,'alizeon-site'));
 console.log('OK raw JSON, stored and deflate ZIP, CRC, path, size and truncation checks');
})().catch(e=>{console.error(e);process.exitCode=1;});

const moduleDef={key:'colorations',title:'Historique des colorations',fields:[{key:'client',label:'Client',type:'text',required:true},{key:'amount',label:'Montant',type:'number'},{key:'date',label:'Date',type:'date'},{key:'shade',label:'Nuance',type:'choice',options:['A','B']}]};
assert.deepEqual(P.recordData(moduleDef,{client:'Fictif',amount:'12.50',date:'2026-12-03',shade:'A'},{historic:'Keep'}),{historic:'Keep',client:'Fictif',amount:12.5,date:'2026-12-03',shade:'A'});
for(const fields of [{client:''},{client:'F',amount:'abc'},{client:'F',date:'2026-02-30'},{client:'F',shade:'C'}])assert.throws(()=>P.recordData(moduleDef,fields));
assert.throws(()=>P.modules([moduleDef,moduleDef]));assert.throws(()=>P.modules([{...moduleDef,fields:[{key:'x',label:'X',type:'script'}]}]));
console.log('OK custom module schema, typed records and historical fields');

const prev=P.config({title:'Conservé',labels:{requests:'Demandes'},modules:[moduleDef]});
const patch={format:'alizeon-business-patch',schema:1,company:slug,business:{theme:'food',labels:{home:'Accueil personnalisé'}}};
const changed=P.parse(JSON.stringify(patch),slug,'alizeon-business',prev);assert.equal(changed.title,'Conservé');assert.equal(changed.labels.requests,'Demandes');assert.equal(changed.labels.home,'Accueil personnalisé');assert.equal(changed.modules.length,1);
const ext={format:'alizeon-extension',schema:1,company:slug,module:{key:'gifts',title:'Cartes cadeaux',fields:[{key:'ref',label:'Référence',type:'text'}]}};
const extended=P.parse(JSON.stringify(ext),slug,'alizeon-extension',prev);assert.equal(extended.modules.length,2);assert.equal(extended.title,'Conservé');assert.equal(P.parse(JSON.stringify(ext),slug,'alizeon-extension',extended).modules.length,2);
assert.throws(()=>P.parse(JSON.stringify({...patch,business:{modules:[]}}),slug,'alizeon-business',prev));assert.throws(()=>P.site({...pkg.site,height:{desktop:10000,mobile:700}}));
console.log('OK non-destructive Business patch and standalone module import');

// Regression: missing or non-string company targets must never match.
for(const target of [undefined,null,123,true])assert.throws(()=>P.parse(JSON.stringify({...pkg,company:target}),target,'alizeon-site'));
assert.throws(()=>P.recordData(moduleDef,{client:'F',date:'0000-01-01'}));
console.log('OK strict company target and supported calendar year');

(async()=>{
 const raw=JSON.stringify(pkg),original=zip(raw),localExtra=Buffer.from([0xfe,0xca,0,0]),centralExtra=Buffer.from([0xfd,0xca,0,0]),comment=Buffer.from('test');
 const e=original.subarray(original.length-22),start=e.readUInt32LE(16);
 const local=Buffer.from(original.subarray(0,42)),central=Buffer.from(original.subarray(start,start+58)),end=Buffer.from(e);
 local.writeUInt16LE(localExtra.length,28);central.writeUInt16LE(centralExtra.length,30);central.writeUInt16LE(comment.length,32);
 end.writeUInt32LE(start+localExtra.length,16);end.writeUInt32LE(58+centralExtra.length+comment.length,12);
 const archive=Buffer.concat([local,localExtra,original.subarray(42,start),central,centralExtra,comment,end]);
 assert.deepEqual(await P.readFile(new Blob([archive]),slug,'alizeon-site'),pkg.site);
 const corrupt=Buffer.from(archive);corrupt.writeUInt16LE(65535,28);
 await assert.rejects(()=>P.readFile(new Blob([corrupt]),slug,'alizeon-site'));
 console.log('OK ZIP extra fields and bounded entry comment');
})().catch(e=>{console.error(e);process.exitCode=1;});

const incompatible={...moduleDef,fields:moduleDef.fields.map(f=>f.key==='amount'?{...f,type:'text'}:f)};
assert.throws(()=>P.parse(JSON.stringify({...ext,module:incompatible}),slug,'alizeon-extension',prev),/migration/);
assert.throws(()=>P.parse(JSON.stringify({format:'alizeon-business',schema:1,company:slug,business:{modules:[incompatible]}}),slug,'alizeon-business',prev),/migration/);
const compatible={...moduleDef,title:'Nouveau titre',fields:[...moduleDef.fields,{key:'note',label:'Note',type:'text'}]};
assert.equal(P.parse(JSON.stringify({...ext,module:compatible}),slug,'alizeon-extension',prev).modules[0].fields.length,5);
console.log('OK incompatible type changes rejected, compatible additions accepted');

// Explicit null must not be silently treated as a valid boolean.
for(const required of [null,0,'true',{}])assert.throws(()=>P.modules([{...moduleDef,fields:[{key:'test',label:'Test',type:'text',required}]}]),/Type de champ invalide/);
assert.equal(P.modules([{...moduleDef,fields:[{key:'test',label:'Test',type:'text'}]}])[0].fields[0].required,false);
// Count the complete normalized site including optional height settings.
const largeSite={title:'Test',html:'é'.repeat(270000),css:''};
// Use multibyte content to exercise the byte limit independently of character limits.
largeSite.html='é'.repeat(270000);largeSite.css='x'.repeat(59980);
const targetBytes=599990;const actual=new TextEncoder().encode(JSON.stringify(largeSite)).length;
largeSite.css=largeSite.css.slice(0,largeSite.css.length-(actual-targetBytes));
assert.doesNotThrow(()=>P.site(largeSite));
assert.throws(()=>P.site({...largeSite,height:{desktop:1000,mobile:800}}),/600 Ko/);
console.log('OK strict required flags and complete site size limit');

// Existing records must remain editable after compatible module imports.
const changedChoices={...moduleDef,fields:moduleDef.fields.map(f=>f.key==='shade'?{...f,options:['A']}:f)};
const changedRequired={...moduleDef,fields:moduleDef.fields.map(f=>f.key==='amount'?{...f,required:true}:f)};
for(const definition of [changedChoices,changedRequired]){
 assert.throws(()=>P.parse(JSON.stringify({...ext,module:definition}),slug,'alizeon-extension',prev),/migration/);
 assert.throws(()=>P.parse(JSON.stringify({format:'alizeon-business',schema:1,company:slug,business:{modules:[definition]}}),slug,'alizeon-business',prev),/migration/);
}
const expandedChoices={...moduleDef,fields:moduleDef.fields.map(f=>f.key==='shade'?{...f,options:['A','B','C']}:f)};
assert.equal(P.parse(JSON.stringify({...ext,module:expandedChoices}),slug,'alizeon-extension',prev).modules[0].fields.find(f=>f.key==='shade').options.length,3);
console.log('OK incompatible choice removal and required-field changes rejected');
