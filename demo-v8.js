'use strict';
(function(){
 const main=document.getElementById('main');if(!main)return;
 const pages=[...main.querySelectorAll('[data-v8-page]')],nav=[...main.querySelectorAll('[data-v8-nav]')];
 if(!pages.length)return;
 const open=(name,scroll=true)=>{if(!pages.some(p=>p.dataset.v8Page===name))return;pages.forEach(p=>p.hidden=p.dataset.v8Page!==name);nav.forEach(b=>{if(b.dataset.v8Nav===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(scroll)main.scrollIntoView({block:'start'});};
 // Capture before demo.js's booking focus handlers; all form nodes remain mounted.
 main.addEventListener('click',e=>{const target=e.target.closest('button[data-v8-nav], [data-v8-go], .pick, .quote-pick, #fleet-public .service button');if(!target)return;if(target.matches('[data-v8-nav],[data-v8-go]')){open(target.dataset.v8Nav||target.dataset.v8Go);return;}if(!target.disabled)open('reserve',false);},true);
 document.getElementById('view-client')?.addEventListener('click',()=>{if(!pages.some(p=>!p.hidden))open('home',false);});
 open('home',false);
})();