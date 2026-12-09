'use strict';
(function(){
 const A=globalThis.AB,button=document.getElementById('card-refresh'),card=document.getElementById('customer-card');
 // The secret stays in the fragment: it is never sent in the URL or Referer.
 let busy=false;
 async function load(){
  if(busy)return;const token=location.hash.slice(1);busy=true;button.disabled=true;card.hidden=true;
  A.status('Chargement…',false,'card-status');
  try{
   if(!/^[a-f0-9]{64}$/.test(token))throw Error('Lien de carte invalide. Demandez votre lien à l’entreprise.');
   const data=A.result(await A.anonymous().rpc('business_loyalty_card_read',{p_token:token}));
   if(token!==location.hash.slice(1))return;
   if(!data)throw Error('Carte indisponible : ce lien a expiré, a été désactivé ou l’entreprise ne propose plus ce service.');
   if(!Number.isSafeInteger(data.stamps)||data.stamps<0||data.stamps>1000||!Number.isSafeInteger(data.rewards)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug))throw Error('Carte temporairement indisponible.');
   document.getElementById('card-company').textContent=data.company;
   document.getElementById('card-balance').textContent=data.stamps+' tampon(s)';
   document.getElementById('card-progress').value=Math.min(10,data.stamps);
   document.getElementById('card-reward').textContent=data.reward?'Après 10 tampons : '+data.reward+(data.stamps>=10?' — récompense disponible auprès de l’entreprise.':''):'Votre entreprise précisera la récompense.';
   document.getElementById('card-used').textContent=data.rewards+' récompense(s) déjà utilisée(s).';
   document.getElementById('card-site').href='/sites/'+data.slug+'/';card.hidden=false;A.status('Solde actualisé.',false,'card-status');
  }catch(error){A.status(error.message||'Connexion impossible. Réessayez.',true,'card-status');}
  finally{busy=false;button.disabled=false;if(token!==location.hash.slice(1))load();}
 }
 button.addEventListener('click',load);addEventListener('hashchange',()=>{card.hidden=true;load();});load();
})();
