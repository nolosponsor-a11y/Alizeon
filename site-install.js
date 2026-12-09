'use strict';
(function(root){
const button=document.getElementById('site-install'),dialog=document.getElementById('site-install-dialog');
const intro=document.getElementById('site-install-intro'),steps=document.getElementById('site-install-steps');
const note=document.getElementById('site-install-note'),url=document.getElementById('site-install-url');
let active=false,promptEvent=null;

function detect(ua=navigator.userAgent,platform=navigator.platform,touches=navigator.maxTouchPoints){
 const ios=/iPhone|iPad|iPod/i.test(ua)||platform==='MacIntel'&&touches>1;
 const android=/Android/i.test(ua);
 const browser=/EdgiOS|EdgA|Edg\//i.test(ua)?'edge':/FxiOS|Firefox/i.test(ua)?'firefox':/SamsungBrowser/i.test(ua)?'samsung':/CriOS|Chrome/i.test(ua)?'chrome':/Safari/i.test(ua)?'safari':'other';
 return {platform:ios?'ios':android?'android':'other',browser};
}
function installed(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}
function instructions(device){
 if(device.platform==='ios')return device.browser==='safari'?{
  intro:'Sur iPhone ou iPad, Safari ajoute ce site directement à l’écran d’accueil.',
  steps:['Touchez Partager dans Safari.','Choisissez « Sur l’écran d’accueil ».','Activez « Ouvrir comme app web » si cette option apparaît.','Touchez « Ajouter ».'],
  note:'Vous retrouverez ce site sur votre écran d’accueil. Il reste accessible avec une connexion Internet.'
 }:{
  intro:'Vous utilisez un autre navigateur sur iPhone ou iPad. Pour suivre ce parcours, ouvrez l’adresse ci-dessous dans Safari.',
  steps:['Copiez l’adresse ci-dessous et ouvrez-la dans Safari.','Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».','Activez « Ouvrir comme app web » si cette option apparaît, puis touchez « Ajouter ».'],
  note:'Le navigateur actuel ne peut pas déclencher l’installation automatiquement.'
 };
 if(device.platform==='android')return device.browser==='chrome'?{
  intro:'Sur Android avec Chrome, vous pouvez ajouter ce site depuis le menu du navigateur.',
  steps:['Touchez le menu ⋮ de Chrome.','Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».','Confirmez avec « Installer » ou « Ajouter ».'],
  note:'Selon le site et votre version de Chrome, il peut s’agir d’un raccourci qui s’ouvre dans le navigateur.'
 }:{
  intro:'Sur Android, le nom de l’option dépend de votre navigateur.',
  steps:['Ouvrez le menu de votre navigateur.','Cherchez « Installer », « Ajouter à l’écran d’accueil » ou « Créer un raccourci ».','Si l’option n’apparaît pas, ouvrez l’adresse ci-dessous dans Chrome et utilisez son menu ⋮.'],
  note:'L’ajout crée parfois un simple raccourci plutôt qu’une application autonome.'
 };
 return {intro:'Ouvrez cette adresse sur votre téléphone pour l’ajouter à son écran d’accueil.',steps:['Sur iPhone : Safari → Partager → Sur l’écran d’accueil.','Sur Android : Chrome → menu ⋮ → Installer ou Ajouter à l’écran d’accueil.'],note:'Sur ordinateur, Chrome ou Edge peuvent aussi proposer une option Installer dans leur menu.'};
}
function tutorial(){
 if(!active||installed())return;
 if(!location.pathname.startsWith('/sites/')){location.assign(url.value);return;}
 const guide=instructions(detect());intro.textContent=guide.intro;steps.replaceChildren();
 for(const line of guide.steps){const li=document.createElement('li');li.textContent=line;steps.append(li);}
 note.textContent=guide.note;dialog.showModal();
}
function activate(slug){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return;
 const target=new URL('/sites/'+slug+'/',location.origin);
 const base=target.pathname;
 if(location.pathname.startsWith(base)){if('serviceWorker' in navigator)navigator.serviceWorker.register(base+'sw.js',{scope:base}).catch(()=>{});}
 else{const manifest=document.createElement('link');manifest.rel='manifest';manifest.href=base+'manifest.webmanifest';document.head.append(manifest);const icon=document.createElement('link');icon.rel='apple-touch-icon';icon.href=base+'icon-192.png';document.head.append(icon);}

 url.value=target.href;active=true;button.hidden=installed();
}
function reset(){active=false;promptEvent=null;button.hidden=true;if(dialog.open)dialog.close();}

root.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;});
root.addEventListener('appinstalled',()=>{promptEvent=null;document.getElementById('public-brand').focus();button.hidden=true;if(dialog.open)dialog.close();});
button.addEventListener('click',async()=>{
 if(!active||installed())return;
 if(promptEvent){const event=promptEvent;promptEvent=null;try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted'){document.getElementById('public-brand').focus();button.hidden=true;return;}}catch{}tutorial();return;}
 tutorial();
});
document.getElementById('site-install-close').addEventListener('click',()=>dialog.close());
url.addEventListener('focus',()=>url.select());
root.AlizeonInstall={activate,reset,detect,instructions};
})(globalThis);
