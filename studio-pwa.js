'use strict';
(function(){
let reg=null,checking=false,applying=false,timer=null,message='Vérification de la disponibilité…';const $=id=>document.getElementById(id);
const observed=new WeakSet();
function render(){const c=$('pwa-check'),a=$('pwa-apply'),s=$('pwa-status');if(c)c.disabled=checking||applying||!reg||!!reg.installing;if(a){a.hidden=!reg?.waiting;a.disabled=applying||checking;}if(s)s.textContent=message;}
function status(t){message=t;render();}
function clearApply(){applying=false;if(timer!==null){clearTimeout(timer);timer=null;}}
function watch(w){if(!w||observed.has(w))return;observed.add(w);w.addEventListener('statechange',()=>{if(w.state==='installed'){status(reg?.waiting?'Nouvelle version disponible.':'Application prête.')}else if(w.state==='redundant'&&(!reg?.waiting||applying)){clearApply();status('Installation de la mise à jour non confirmée. Réessayez.');}else render();});}
async function check(){if(checking||applying||!reg||reg.installing)return;if(!navigator.onLine){status('Connexion Internet requise.');return}if(reg.waiting){status('Nouvelle version disponible.');return}checking=true;status('Recherche…');try{await reg.update();watch(reg.installing);if(reg.waiting)status('Nouvelle version disponible.');else if(reg.installing)status('Installation en cours…');else status('Aucune nouvelle version détectée.');}catch{status('Recherche impossible. Réessayez en ligne.')}finally{checking=false;render();}}
function apply(){if(checking||applying||!reg?.waiting)return;if(!confirm('Charger la nouvelle version ? Enregistrez d’abord toutes vos modifications.'))return;const worker=reg.waiting;if(!worker){status('Nouvelle version déjà activée. Actualisez la page.');return;}applying=true;status('Chargement de la nouvelle version…');try{worker.postMessage({type:'ALIZEON_SKIP_WAITING'});if(applying)timer=setTimeout(()=>{clearApply();status('Chargement non confirmé. Actualisez la page.')},15000);}catch{clearApply();status('Chargement impossible. Réessayez.');}}
document.addEventListener('click',e=>{if(e.target.closest('#pwa-check'))check();if(e.target.closest('#pwa-apply'))apply();});
globalThis.AlizeonPWA={render};
if(!('serviceWorker' in navigator)){status('Installation non disponible sur ce navigateur.');return}
navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying){clearApply();location.reload();}else if(reg){status(reg.waiting?'Nouvelle version disponible.':'Application en ligne prête.');}});
(async()=>{try{reg=await navigator.serviceWorker.register('/studio-sw.js',{scope:'/',updateViaCache:'none'});reg.addEventListener('updatefound',()=>{watch(reg.installing);status('Nouvelle version en cours d’installation…')});watch(reg.installing);status(reg.waiting?'Nouvelle version disponible.':reg.installing?'Installation en cours…':'Application en ligne prête.');}catch{status('Installation non confirmée. Le Studio reste utilisable en ligne.');}})()
})();
