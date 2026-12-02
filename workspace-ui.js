'use strict';
(function(){
const $=id=>document.getElementById(id);let timer;
function finish(){clearTimeout(timer);const l=$('alizeon-loader');if(l)l.hidden=true;document.body.removeAttribute('aria-busy');}
function start(){const l=$('alizeon-loader');if(l){l.hidden=false;document.body.setAttribute('aria-busy','true');clearTimeout(timer);timer=setTimeout(finish,20000);}}
const read=k=>{try{return sessionStorage.getItem('alizeon-ui-v1:'+k);}catch{return null;}};
const write=(k,v)=>{try{sessionStorage.setItem('alizeon-ui-v1:'+k,v);}catch{}};
globalThis.AlizeonUX={start,finish,read,write};
if($('alizeon-loader'))start();
const side=document.querySelector('.sidebar');
if(!side)return;
const nav=side.querySelector('nav');
const btn=document.createElement('button');btn.type='button';btn.className='menu-ws';btn.setAttribute('aria-expanded','false');if(nav?.id)btn.setAttribute('aria-controls',nav.id);
const text=document.createElement('span');text.textContent='Menu';const glyph=document.createElement('span');glyph.textContent='☰ ';glyph.setAttribute('aria-hidden','true');btn.append(glyph,text);
side.insertBefore(btn,side.querySelector('.side-label')||side.querySelector('nav')||side.firstChild);
function sync(){const current=side.querySelector('nav [aria-current="page"]');text.textContent=current?.textContent?.trim()||'Menu';btn.setAttribute('aria-label',text.textContent+' — '+(side.classList.contains('ws-open')?'Fermer les rubriques':'Ouvrir les rubriques'));}
function close(){side.classList.remove('ws-open');btn.setAttribute('aria-expanded','false');sync();}
btn.addEventListener('click',()=>{const v=side.classList.toggle('ws-open');btn.setAttribute('aria-expanded',String(v));sync();});
side.addEventListener('click',e=>{if(e.target.closest('nav button,nav a,.workspace-shortcuts a,.side-bottom a')){const focus=side.classList.contains('ws-open')&&side.contains(document.activeElement);close();if(focus)btn.focus({preventScroll:true});}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&side.classList.contains('ws-open')&&!document.querySelector('dialog[open]')){close();btn.focus({preventScroll:true});}});
if(nav&&globalThis.MutationObserver)new MutationObserver(sync).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current']});
sync();
})();
