'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root={};for(const name of ['studio-live-model.js','business-model.js','workspace-tools.js'])new Function('globalThis',fs.readFileSync(path.resolve(__dirname,'..',name),'utf8'))(root);
const S=root.AlizeonLiveModel,B=root.ABModel,T=root.AlizeonTools;
const subscriptions=[{status:'Actif',plan:'Essentiel',next_due:'2026-12-01'},{status:'Actif',plan:'Pro',next_due:'2026-12-02'},{status:'Actif',plan:'Premium',next_due:'2026-12-03'},{status:'Suspendu',plan:'Premium',next_due:'2026-11-30'}];
const finance=[{kind:'Recette',entry_date:'2026-12-01',amount_cents:7990},{kind:'Dépense',entry_date:'2026-12-02',amount_cents:2500},{kind:'Recette',entry_date:'2026-11-30',amount_cents:99999}];
const stats=S.stats({clients:[{status:'Actif'},{status:'Archivé'}],prospects:[{status:'Contacté'},{status:'Converti'},{status:'Perdu'}],sites:[{status:'En création'},{status:'En ligne'}],subscriptions,finance},'2026-12-02');
assert.deepEqual(stats,{clients:1,mrr:15970,prospects:1,building:1,income:7990,expense:2500,balance:5490,due:2});
assert.equal(S.today(new Date('2026-12-01T20:01:00Z')),'2026-12-02');
assert.equal(S.today(new Date('2026-12-01T19:59:00Z')),'2026-12-01');
console.log('OK Studio monthly totals, MRR, due dates and Reunion timezone');
assert.equal(B.stats({ledger:[{kind:'receipt',amount_cents:10000},{kind:'refund',amount_cents:2000},{kind:'expense',amount_cents:500}]}).net,7500);
for(const value of ['-1','1.001','NaN','1e3','1000000.01']){assert.throws(()=>S.amount(value));assert.throws(()=>B.cents(value));}
assert.equal(S.amount('0',true),0);assert.throws(()=>S.amount('0'));assert.equal(B.cents('0.01'),1);
console.log('OK Business receipt/refund/expense and amount validation');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'alizeon-pdf-'));
try{
 for(const kind of ['Devis','Facture','Contrat']){
  const pdf=T.draftPDF({kind,label:'Création & suivi',company:'Entreprise fictive Épure',date:'02/12/2026',status:'Brouillon',amount:'129,90 €',notes:Array.from({length:80},(_,i)=>'Ligne de test '+i+' : prestation fictive.').join('\n')});
  const file=path.join(tmp,kind+'.pdf');fs.writeFileSync(file,pdf,'ascii');
  const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});assert.match(info,/Pages:\s+[2-9]/);
  const extracted=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});assert.match(extracted,/BROUILLON - NON ÉMIS/);assert.match(extracted,/129,90 €/);assert.match(extracted,/Épure/);assert.match(extracted,/Ligne de test 79/);
  const pages=extracted.split('\f').filter(p=>p.trim());assert.ok(pages.every(p=>p.includes('BROUILLON - NON ÉMIS')));
  console.log('OK '+kind+' PDF parsed, amount, accents, all pages marked and final note retained');
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
