'use strict';
const menu = document.querySelector('.menu-toggle');
const nav = document.getElementById('nav-links');
function closeMenu(){if(!menu||!nav)return;nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Ouvrir le menu');}
if(menu&&nav){menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fermer le menu':'Ouvrir le menu');});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});}
document.querySelectorAll('.choose').forEach(a=>a.addEventListener('click',()=>{document.getElementById('offre').value=a.dataset.plan;}));
const form=document.getElementById('contact-form');
if(form){
 const result=document.getElementById('contact-result'),summary=document.getElementById('contact-summary'),status=document.getElementById('copy-status'),send=document.getElementById('send-project-email');
 form.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(form);if(!d.get('contact_consent')||d.get('website'))return;
 summary.textContent=`Entreprise : ${d.get('entreprise')}\nSecteur : ${d.get('secteur')}\nOffre : ${d.get('offre')}\nE-mail : ${d.get('email')}\nProjet : ${d.get('projet')}`;
 send.href='mailto:alizeon.re@gmail.com?subject='+encodeURIComponent('Projet de site — '+d.get('entreprise'))+'&body='+encodeURIComponent(summary.textContent);
 document.getElementById('lead-result-title').textContent='Votre message est prêt.';document.getElementById('lead-status').textContent='Ouvrez votre messagerie puis confirmez l’envoi. Vous pouvez aussi copier le récapitulatif et l’envoyer à alizeon.re@gmail.com.';result.hidden=false;status.textContent='';
 });
 document.getElementById('copy-summary').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(summary.textContent);status.textContent='Récapitulatif copié.';}catch{const range=document.createRange();range.selectNodeContents(summary);const s=window.getSelection();s.removeAllRanges();s.addRange(range);status.textContent='Texte sélectionné : utilisez la commande Copier de votre appareil.';}});
}
const account=document.getElementById('account-info');if(account)account.addEventListener('click',()=>document.getElementById('account-dialog').showModal());
