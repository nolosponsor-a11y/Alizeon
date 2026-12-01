'use strict';
(function(){
let reg=null,checking=false,applying=false,message='Vérification de la disponibilité…';const $=id=>document.getElementById(id);
function render(){const c=$('pwa-check'),a=$('pwa-apply'),s=$('pwa-status');if(c)c.disabled=checking||applying||!reg;if(a){a.hidden=!reg?.waiting;a.disabled=applying;}if(s)s.textContent=message;}
function status(t){message=t;render();}
function watch(w){if(!w)return;w.addEventListener('statechange',()=>{if(w.state==='installed'){status(reg?.waiting?'Nouvelle version disponible.':'Application prête.')}else if(w.state==='redundant'&&checking)status('Installation de la mise à jour non confirmée.');});}
async function check(){if(checking||!reg)return;if(!navigator.onLine){status('Connexion Internet requise.');return}checking=true;status('Recherche…');try{await reg.update();if(reg.waiting)status('Nouvelle version disponible.');else if(reg.installing)status('Installation en cours…');else status('Aucune nouvelle version détectée.');}catch{status('Recherche impossible. Réessayez en ligne.')}finally{checking=false;render();}}
document.addEventListener('click',e=>{if(e.target.closest('#pwa-check'))check();if(e.target.closest('#pwa-apply')&&reg?.waiting&&!applying){if(!confirm('Charger la nouvelle version ? Enregistrez d’abord toutes vos modifications.'))return;applying=true;status('Chargement de la nouvelle version…');reg.waiting.postMessage({type:'ALIZEON_SKIP_WAITING'});setTimeout(()=>{if(applying){applying=false;status('Chargement non confirmé. Actualisez la page.')}},15000);}});
globalThis.AlizeonPWA={render};
if(!('serviceWorker' in navigator)){status('Installation non disponible sur ce navigateur.');return}
navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying){applying=false;location.reload();}});
(async()=>{try{reg=await navigator.serviceWorker.register('/studio-sw.js',{scope:'/',updateViaCache:'none'});reg.addEventListener('updatefound',()=>{watch(reg.installing);status('Nouvelle version en cours d’installation…')});watch(reg.installing);status(reg.waiting?'Nouvelle version disponible.':reg.installing?'Installation en cours…':'Application en ligne prête.');}catch{status('Installation non confirmée. Le Studio reste utilisable en ligne.');}})()
})();