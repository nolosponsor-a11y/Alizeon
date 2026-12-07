'use strict';
// Deliberately limited to deterministic CI fixtures, not a production restore utility.
const fs=require('node:fs'), assert=require('node:assert/strict');
const order=['companies','studio_admins','company_members','studio_settings','studio_clients','studio_prospects','studio_sites','studio_subscriptions','studio_finance','studio_planning','studio_support','studio_documents','business_catalog','business_contacts','business_loyalty_events','business_resources','business_requests','business_ledger','business_tasks','business_custom_records','business_site_settings','business_public_sites','business_site_change_requests','business_site_revisions','alizeon_audit_log'];
const versioned=['business_custom_records',"business_site_change_requests","business_public_sites","business_site_settings","studio_clients","company_members","companies","studio_settings","business_catalog","business_contacts","business_requests","business_tasks","business_resources","business_ledger","studio_prospects","studio_sites","studio_subscriptions","studio_finance","studio_planning","studio_support","studio_documents"];
const audits={companies:'audit_company_change',company_members:'audit_membership_change',studio_subscriptions:'audit_subscription_change',business_site_settings:'audit_site_draft_change',business_public_sites:'audit_publication_change',business_site_change_requests:'audit_site_request_change'};
function read(file){
 const s=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.ok(['alizeon-data-export-v2','alizeon-data-export-v3','alizeon-data-export-v4'].includes(s.format));
 if(s.format==='alizeon-data-export-v2'&&!Object.hasOwn(s.tables,'business_custom_records'))s.tables.business_custom_records=[];
 if(s.format!=='alizeon-data-export-v4'&&!Object.hasOwn(s.tables,'business_loyalty_events'))s.tables.business_loyalty_events=[];
 const nullable={companies:['business_config','business_config_previous'],business_site_settings:['custom_site'],business_public_sites:['custom_site'],business_site_revisions:['custom_site']};
 for(const [table,cols] of Object.entries(nullable))for(const row of s.tables[table])for(const col of cols)if(!Object.hasOwn(row,col))row[col]=null;
 for(const company of s.tables.companies){
  if(Object.hasOwn(company,'business_field_types'))continue;
  const types={};
  for(const config of [company.business_config_previous,company.business_config]){
   for(const module of config?.modules??[])for(const field of module.fields)types[module.key+'.'+field.key]=field.type;
  }
  company.business_field_types=types;
 }
 assert.deepEqual(Object.keys(s.tables).sort(),[...order].sort());
 assert.deepEqual(s.tables.companies.map(x=>x.slug).sort(),['ci-source-a','ci-source-b']);
 for(const table of order)assert.ok(Array.isArray(s.tables[table])&&(['business_custom_records','business_loyalty_events'].includes(table)||s.tables[table].length>0),'Missing CI fixture: '+table);
 for(const table of versioned)for(const row of s.tables[table]){if(!Object.hasOwn(row,'row_version'))row.row_version=0;assert.ok(Number.isSafeInteger(row.row_version)&&row.row_version>=0,'Invalid row revision: '+table);}
 return s;
}
if(process.env.GITHUB_ACTIONS!=='true')throw Error('CI fixtures only');
const [mode,source,target]=process.argv.slice(2);
const s=read(source);
if(mode==='prepare'){
 const json=JSON.stringify(s.tables),tag='$alizeon_ci_payload$';
 assert.ok(!json.includes(tag));
 const sql=["BEGIN;","DO $guard$ BEGIN IF current_database()<>'alizeon_ci_restore' THEN RAISE EXCEPTION 'CI restore target required'; END IF; END $guard$;","CREATE TEMP TABLE alizeon_ci_payload(doc jsonb) ON COMMIT DROP;","INSERT INTO alizeon_ci_payload VALUES ("+tag+json+tag+"::jsonb);"];
 // Prevent replaying duplicate audit entries only in the disposable target.
 // Foreign keys, validation and business triggers remain enabled.
 for(const [table,trigger] of Object.entries(audits))sql.push('ALTER TABLE public.'+table+' DISABLE TRIGGER '+trigger+';');
 for(const table of versioned)sql.push('ALTER TABLE public.'+table+' DISABLE TRIGGER alizeon_bump_row_version;');
 sql.push('ALTER TABLE public.companies DISABLE TRIGGER validate_module_evolution;');
 sql.push('ALTER TABLE public.business_custom_records DISABLE TRIGGER validate_custom_record;');
 for(const table of order){
  const suffix=table==='studio_settings'?' ON CONFLICT(id) DO UPDATE SET name=excluded.name,client_goal=excluded.client_goal,notes=excluded.notes,row_version=excluded.row_version':'';
  sql.push("INSERT INTO public."+table+" SELECT x.* FROM alizeon_ci_payload p CROSS JOIN LATERAL jsonb_populate_recordset(NULL::public."+table+",p.doc->'"+table+"') x"+suffix+";");
 }
 for(const [table,trigger] of Object.entries(audits))sql.push('ALTER TABLE public.'+table+' ENABLE TRIGGER '+trigger+';');
 for(const table of versioned)sql.push('ALTER TABLE public.'+table+' ENABLE TRIGGER alizeon_bump_row_version;');
 sql.push('ALTER TABLE public.companies ENABLE TRIGGER validate_module_evolution;');
 sql.push('ALTER TABLE public.business_custom_records ENABLE TRIGGER validate_custom_record;');
 sql.push('COMMIT;');
 fs.writeFileSync(target,sql.join('\n')+'\n');
}else if(mode==='legacy-fixture'){
 for(const table of versioned)for(const row of s.tables[table])delete row.row_version;
 s.format='alizeon-data-export-v2';delete s.tables.business_custom_records;delete s.tables.business_loyalty_events;
 for(const row of s.tables.companies){delete row.business_config;delete row.business_config_previous;delete row.business_field_types;}for(const table of ['business_site_settings','business_public_sites','business_site_revisions'])for(const row of s.tables[table])delete row.custom_site;
 fs.writeFileSync(target,JSON.stringify(s));
}else if(mode==='compare'){
 const t=read(target);
 for(const table of order){
  const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  const canonical=rows=>rows.map(x=>JSON.stringify(stable(x))).sort();
  assert.deepEqual(canonical(t.tables[table]),canonical(s.tables[table]),'Restored table differs: '+table);
  console.log('OK restored '+table+' ('+t.tables[table].length+' fictional rows)');
 }
 console.log(order.length+' tables restored and matched exactly');
}else throw Error('Unknown CI mode');
