'use strict';
(function(root){
function date(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Indian/Reunion',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
function shift(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const notificationSources={
 studio:{prospects:['studio_prospects','id,name,status,created_at,next_followup'],sites:['studio_sites','id,name,status,due'],subscriptions:['studio_subscriptions','id,plan,status,next_due'],planning:['studio_planning','id,label,status,day'],support:['studio_support','id,label,status,priority,created_at'],changes:['business_site_change_requests','id,company_id,message,status,created_at'],companies:['companies','id,name,stripe_test_managed,stripe_test_status,stripe_test_synced_at']},
 business:{requests:['business_requests','id,label,status,created_at,starts_at'],tasks:['business_tasks','id,label,status,due'],changes:['business_site_change_requests','id,response,status,created_at'],resources:['business_resources','id,name,details']}
};
function alertSources(mode){return Object.entries(notificationSources[mode]||{}).map(([key,[table,columns]])=>({key,table,columns}))}
function alerts(data,mode,company,day=date()){
 const list=[],soon=shift(day,7),scope=mode==='studio'?'studio':'business:'+company;
 const add=(kind,x,title,detail,when,link,urgent=false,version='')=>{if(!x.id)return;const stamp=String(version||when||x.created_at||'new').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40);list.push({key:scope+':'+kind+':'+x.id+':'+stamp,title,detail,when:when||'',link,urgent})};
 const due=(kind,items,field,done,title,link)=>{for(const x of items||[]){const d=x[field];if(d&&d<=soon&&!done.includes(x.status))add(kind,x,title,x.label||x.name||x.plan||'Échéance',d,link(x),d<=day)}};
 const studioLink=t=>'studio-prive.html?tab='+t,businessLink=t=>'business.html?company='+encodeURIComponent(company)+'&tab='+t;
 if(mode==='studio'){
 for(const x of data.prospects||[])if(x.status==='À contacter')add('prospect',x,'Prospect à contacter',x.name,x.created_at?.slice(0,10),studioLink('prospects'));
 due('followup',data.prospects,'next_followup',['Converti','Perdu'],'Relance prospect',()=>studioLink('prospects'));
 due('site',data.sites,'due',['En ligne','Suspendu'],'Livraison de site',()=>studioLink('sites'));
 due('sub',(data.subscriptions||[]).filter(x=>x.status==='Actif'),'next_due',[],'Échéance manuelle',()=>studioLink('subscriptions'));
 due('planning',data.planning,'day',['Terminé'],'Planning Studio',()=>studioLink('planning'));
 for(const x of data.support||[])if(x.status!=='Résolu')add('support',x,'Assistance ouverte',x.label,x.created_at?.slice(0,10),studioLink('support'),x.priority==='Haute');
 for(const x of data.changes||[])if(x.status==='pending')add('change',x,'Modification de site',x.message,x.created_at?.slice(0,10),'business-admin.html?company='+encodeURIComponent(x.company_id)+'&section=site',true);
 for(const x of data.companies||[])if(x.stripe_test_managed&&['past_due','unpaid','canceled','expired','incomplete_expired','paused'].includes(x.stripe_test_status))add('billing',x,'Abonnement test à contrôler',x.name+' · '+x.stripe_test_status,x.stripe_test_synced_at?.slice(0,10),'company-billing.html?space=admin&company='+encodeURIComponent(x.id),true,x.stripe_test_status);
 }else{
 for(const x of data.requests||[]){if(['pending','review','offered'].includes(x.status))add('request',x,'Demande à traiter',x.label,x.created_at?.slice(0,10),businessLink('requests'),x.status==='pending',x.status);if(x.status==='confirmed'&&x.starts_at){const d=date(new Date(x.starts_at));if(d>=day&&d<=soon)add('appointment',x,'Rendez-vous à venir',x.label,d,businessLink('planning'),d===day,x.starts_at)}}
 due('task',data.tasks,'due',['done'],'Tâche à terminer',()=>businessLink('tasks'));
 for(const x of data.changes||[])if(x.status==='resolved')add('response',x,'Réponse d’Alizéon',x.response||'Demande traitée',x.created_at?.slice(0,10),businessLink('site'),false,'resolved');
 for(const x of data.resources||[])for(const field of ['maintenance','insurance','expiry']){const d=x.details?.[field];if(d&&d<=soon)add('resource_'+field,x,({maintenance:'Entretien',insurance:'Assurance',expiry:'Date limite'}[field]),x.name,d,businessLink('resources'),d<=day)}
 }
 return list.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||(a.when||'9999').localeCompare(b.when||'9999')||a.key.localeCompare(b.key));
}
const cp={'€':128,'Œ':140,'œ':156,'Š':138,'š':154,'Ÿ':159,'Ž':142,'ž':158,'‘':145,'’':146,'“':147,'”':148,'–':150,'—':151,'…':133,'•':149,'™':153};
function hex(s){return Array.from(String(s).replace(/[\u0000-\u001f]/g,' '),c=>{const n=c.codePointAt(0);return (cp[c]??(n>=32&&n<=255?n:63)).toString(16).padStart(2,'0')}).join('')}
function wrap(s,max=65){const out=[];for(const p of String(s??'').replace(/\r/g,'').split('\n')){let row='';for(let word of p.split(/\s+/)){while(word.length>max){if(row){out.push(row);row=''}out.push(word.slice(0,max));word=word.slice(max)}if(row&&row.length+word.length+1>max){out.push(row);row=''}row+=(row?' ':'')+word}out.push(row)}return out}
function draftPDF(d){const text=[d.kind+' - '+d.label,'Entreprise : '+d.company,'Date : '+d.date,'Statut interne : '+d.status,'Montant indicatif : '+d.amount,'','Notes et conditions à compléter :',d.notes||'Aucune note.','','Document de travail non émis. Sans valeur de facture officielle, ni contrat signé.'];const lines=text.flatMap(x=>wrap(x,65));const chunks=[];for(let i=0;i<lines.length;i+=40)chunks.push(lines.slice(i,i+40));if(!chunks.length)chunks.push([]);
 const objs=['','<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];const kids=[];
 const t=(str,x,y,size=11,font='F1')=>'BT /'+font+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm <'+hex(str)+'> Tj ET\n';
 for(let i=0;i<chunks.length;i++){const page=objs.length,stream=page+1;kids.push(page+' 0 R');const content='0.11 0.14 0.12 rg\n'+t('ALIZÉON STUDIO',48,786,20,'F2')+'0.55 0.36 0.17 rg\n'+t('BROUILLON - NON ÉMIS',48,756,14,'F2')+'0.1 0.1 0.1 rg\n'+chunks[i].map((x,j)=>t(x,48,719-j*16)).join('')+t('Préparation interne | '+(i+1)+' / '+chunks.length,48,34,10);objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+stream+' 0 R >>','<< /Length '+content.length+' >>\nstream\n'+content+'endstream');}
 objs[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';let pdf='%PDF-1.4\n',offsets=[0];for(let i=1;i<objs.length;i++){offsets.push(pdf.length);pdf+=i+' 0 obj\n'+objs[i]+'\nendobj\n'}const xref=pdf.length;pdf+='xref\n0 '+objs.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return pdf
}
function validImage(s,max){return typeof s==='string'&&s.length<=max&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)}
async function compressImage(file,max,dimension){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>8*1024*1024)throw Error('Image JPEG, PNG ou WebP de 8 Mo maximum requise.');
 const source=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Lecture de l’image impossible.'));r.readAsDataURL(file)});
 const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Image illisible.'));i.src=source});
 if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>32000000)throw Error('Résolution de l’image trop grande.');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Compression indisponible.');
 let ratio=Math.min(1,dimension/Math.max(img.naturalWidth,img.naturalHeight));
 for(let step=0;step<7;step++){canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const quality of [.84,.7,.56,.42]){const data=canvas.toDataURL('image/jpeg',quality);if(validImage(data,max))return data;}ratio*=.72;}
 throw Error('Image trop volumineuse après compression.');
}
const backupTables=['companies','company_members','studio_admins','studio_settings','studio_prospects','studio_clients','studio_sites','studio_subscriptions','studio_finance','studio_planning','studio_support','studio_documents','business_catalog','business_contacts','business_ledger','business_public_sites','business_requests','business_resources','business_site_change_requests','business_site_settings','business_site_revisions','business_tasks','alizeon_audit_log'];
function inspectSnapshot(s){
 if(!s||!['alizeon-data-export-v1','alizeon-data-export-v2'].includes(s.format)||!s.tables||typeof s.tables!=='object'||Array.isArray(s.tables)||!Number.isFinite(Date.parse(s.exported_at)))throw Error('Format d’export Alizéon invalide.');
 const t=s.tables, counts={},errors=[];
 for(const k of Object.keys(t)){if(!backupTables.includes(k)||!Array.isArray(t[k])||t[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Table d’export invalide : '+k);counts[k]=t[k].length}
 const required=backupTables.filter(k=>s.format==='alizeon-data-export-v2'||k!=='studio_admins');for(const k of required)if(!Object.hasOwn(t,k))errors.push('Table manquante : '+k);
 if((t.studio_settings||[]).length!==1)errors.push('Les paramètres Studio doivent contenir une fiche unique.');
 const requiredCompany=new Set(['company_members','studio_clients','studio_sites','studio_subscriptions','studio_support','studio_documents','business_catalog','business_contacts','business_ledger','business_public_sites','business_requests','business_resources','business_site_change_requests','business_site_settings','business_site_revisions','business_tasks']);
 const companyIds=new Set((t.companies||[]).map(x=>x.id));if(companyIds.size!==(t.companies||[]).length||companyIds.has(undefined)||companyIds.has(null))errors.push('Identifiants entreprises invalides ou dupliqués.');
 for(const [k,rows] of Object.entries(t)){const key=['studio_clients','business_public_sites','business_site_settings'].includes(k)?'company_id':k==='studio_admins'?'user_id':'id';const ids=new Set();for(const x of rows){const id=k==='company_members'?(typeof x.company_id==='string'&&x.company_id.trim()&&typeof x.user_id==='string'&&x.user_id.trim()?x.company_id+':'+x.user_id:null):x[key];const validId=k==='studio_settings'?id===1:typeof id==='string'&&!!id.trim();if(!validId||ids.has(id))errors.push('Identifiant manquant ou doublon : '+k);ids.add(id);if(requiredCompany.has(k)&&(typeof x.company_id!=='string'||!x.company_id.trim()))errors.push('Entreprise obligatoire absente : '+k);if(k!=='alizeon_audit_log'&&x.company_id!=null&&!companyIds.has(x.company_id))errors.push('Entreprise absente : '+k);}}
 const refs={contact_id:'business_contacts',catalog_id:'business_catalog',resource_id:'business_resources',request_id:'business_requests',subscription_id:'studio_subscriptions'};
 const indexes=Object.fromEntries(Object.values(refs).map(k=>[k,new Map((t[k]||[]).map(x=>[x.id,x]))]));
 for(const [k,rows] of Object.entries(t)){if(k==='alizeon_audit_log')continue;for(const x of rows)for(const [field,target] of Object.entries(refs)){if(x[field]==null)continue;const r=indexes[target].get(x[field]);if(!r||x.company_id!=null&&r.company_id!==x.company_id)errors.push('Référence absente ou incohérente : '+k+'.'+field);}}
 return {counts,total:Object.values(counts).reduce((a,b)=>a+b,0),errors:[...new Set(errors)].slice(0,30),exported_at:s.exported_at,format:s.format};
}
function requireSnapshot(snapshot){const check=inspectSnapshot(snapshot);if(check.errors.length)throw Error('Export incohérent : '+check.errors.join('; '));return check}
const magic='ALIZEON-BACKUP-2',rounds=600000;
async function backupKey(password,salt){if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Mot de passe de 12 à 256 caractères requis.');const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encryptSnapshot(snapshot,password){requireSnapshot(snapshot);const enc=new TextEncoder(),raw=enc.encode(JSON.stringify(snapshot));if(raw.length>25000000)throw Error('Export trop volumineux.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await backupKey(password,salt),header=enc.encode(magic);const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},key,raw));const out=new Uint8Array(header.length+salt.length+iv.length+ciphertext.length);out.set(header);out.set(salt,header.length);out.set(iv,header.length+16);out.set(ciphertext,header.length+28);return out}
async function decryptSnapshot(bytes,password){const header=new TextEncoder().encode(magic);if(!(bytes instanceof Uint8Array)||bytes.length<header.length+44||bytes.length>25000100||!header.every((b,i)=>bytes[i]===b))throw Error('Fichier chiffré Alizéon invalide.');const salt=bytes.slice(header.length,header.length+16),iv=bytes.slice(header.length+16,header.length+28),key=await backupKey(password,salt);let raw;try{raw=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:header},key,bytes.slice(header.length+28))}catch{throw Error('Mot de passe incorrect ou fichier altéré.')}const snapshot=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));inspectSnapshot(snapshot);return snapshot}
root.AlizeonTools={date,shift,alerts,alertSources,draftPDF,wrap,validImage,compressImage,inspectSnapshot,requireSnapshot,encryptSnapshot,decryptSnapshot};
})(globalThis);