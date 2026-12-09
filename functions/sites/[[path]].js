// Only public, published fields. No secret key, authenticated cache or private data.
const endpoint='https://cwahvlahpfnpdkxwptju.supabase.co/rest/v1/business_public_sites';
const publicKey='sb_publishable_BkOw4KC3S2G7gSWMxxuqow_StIMkYlT';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
// Small PNG encoder, using an uncompressed zlib stream (no runtime dependency).
function pngIcon(text,size,color){
 const glyphs={A:['01110','10001','10001','11111','10001','10001','10001'],B:['11110','10001','10001','11110','10001','10001','11110'],C:['01111','10000','10000','10000','10000','10000','01111'],D:['11110','10001','10001','10001','10001','10001','11110'],E:['11111','10000','10000','11110','10000','10000','11111'],F:['11111','10000','10000','11110','10000','10000','10000'],G:['01111','10000','10000','10111','10001','10001','01111'],H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],J:['00111','00010','00010','00010','10010','10010','01100'],K:['10001','10010','10100','11000','10100','10010','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],M:['10001','11011','10101','10101','10001','10001','10001'],N:['10001','11001','11001','10101','10011','10011','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],P:['11110','10001','10001','11110','10000','10000','10000'],Q:['01110','10001','10001','10001','10101','10010','01101'],R:['11110','10001','10001','11110','10100','10010','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],U:['10001','10001','10001','10001','10001','10001','01110'],V:['10001','10001','10001','10001','10001','01010','00100'],W:['10001','10001','10001','10101','10101','10101','01010'],X:['10001','10001','01010','00100','01010','10001','10001'],Y:['10001','10001','01010','00100','00100','00100','00100'],Z:['11111','00001','00010','00100','01000','10000','11111']};
 const letters=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().split(/\s+/).map(w=>w.replace(/[^A-Z]/g,'')[0]||'').join('').slice(0,2)||'A';
 const scale=Math.floor(size/20),width=(letters.length*6-1)*scale,left=Math.floor((size-width)/2),top=Math.floor((size-7*scale)/2),rgb=color.match(/\w\w/g).map(x=>parseInt(x,16));
 const raw=new Uint8Array((size*3+1)*size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const gx=Math.floor((x-left)/scale),gy=Math.floor((y-top)/scale),letter=Math.floor(gx/6),col=gx%6;
  const ink=gx>=0&&gy>=0&&gy<7&&letter<letters.length&&col<5&&glyphs[letters[letter]]?.[gy][col]==='1';
  const at=y*(size*3+1)+1+x*3;raw.set(ink?[255,255,255]:rgb,at);
 }
 const concat=parts=>{const out=new Uint8Array(parts.reduce((n,a)=>n+a.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
 const u32=n=>new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);
 const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const body=concat([new TextEncoder().encode(type),data]);return concat([u32(data.length),body,u32(crc(body))]);};
 let a=1,b=0;for(const n of raw){a=(a+n)%65521;b=(b+a)%65521;}
 const blocks=[new Uint8Array([0x78,0x01])];for(let at=0;at<raw.length;at+=65535){const part=raw.slice(at,at+65535),n=part.length;blocks.push(new Uint8Array([at+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255]),part);}blocks.push(u32((b*65536+a)>>>0));
 return concat([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',concat([u32(size),u32(size),new Uint8Array([8,2,0,0,0])])),chunk('IDAT',concat(blocks)),chunk('IEND',new Uint8Array())]);
}
export async function onRequest({request,params,env}){
 const parts=Array.isArray(params.path)?params.path:String(params.path||'').split('/'),slug=parts[0],file=parts.slice(1).filter(Boolean).join('/');
 if(!['GET','HEAD'].includes(request.method))return new Response('Méthode refusée',{status:405,headers});
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug||'')||slug.length>100||!['','manifest.webmanifest','icon-192.png','icon-512.png','sw.js'].includes(file))return new Response('Site introuvable',{status:404,headers});
 const base='/sites/'+slug+'/',url=new URL(request.url);
 if(file==='sw.js')return new Response("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate'&&new URL(e.request.url).pathname.startsWith("+JSON.stringify(base)+"))e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><html lang=fr><meta charset=utf-8><meta name=viewport content=width=device-width,initial-scale=1><title>Connexion nécessaire</title><h1>Vous êtes hors connexion</h1><p>Reconnectez-vous à Internet puis relancez votre application.</p></html>',{headers:{'Content-Type':'text/html;charset=utf-8'},status:503})));});",{headers:{...headers,'Content-Type':'text/javascript;charset=utf-8','Service-Worker-Allowed':base}});
 try{
  const query=new URL(endpoint);query.searchParams.set('slug','eq.'+slug);query.searchParams.set('published','eq.true');query.searchParams.set('select','title,theme,custom_title:custom_site->>title');query.searchParams.set('limit','1');
  const response=await fetch(query,{headers:{apikey:publicKey},signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Unavailable');const site=(await response.json())[0];if(!site)return new Response('Site non publié',{status:404,headers});
  const name=String(site.custom_title||site.title||'Mon entreprise').slice(0,120),color=({forest:'1d2420',rose:'7c354b',ocean:'315c9b',sand:'65563e'})[site.theme]||'1d2420';
  if(file==='manifest.webmanifest')return Response.json({id:base,start_url:base,scope:base,name,short_name:name.slice(0,30),lang:'fr',display:'standalone',background_color:'#ffffff',theme_color:'#'+color,icons:[192,512].map(size=>({src:base+'icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))},{headers:{...headers,'Content-Type':'application/manifest+json'}});
  if(file.startsWith('icon-'))return new Response(pngIcon(name,file==='icon-192.png'?192:512,color),{headers:{...headers,'Content-Type':'image/png'}});
  if(!url.pathname.endsWith('/'))return Response.redirect(url.origin+base,308);
  const asset=await env.ASSETS.fetch(new URL('/entreprise.html',url.origin));if(!asset.ok)throw Error('Missing shell');
  let html=await asset.text();html=html.replace(/(src|href)="(?!https?:|#|\/)([^"]+)"/g,'$1="/$2"');
  html=html.replace('</head>','<link rel="manifest" href="'+base+'manifest.webmanifest"><link rel="apple-touch-icon" href="'+base+'icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="'+escape(name)+'"></head>');
  html=html.replace(/<title>[^<]*<\/title>/,'<title>'+escape(name)+'</title>');
  return new Response(request.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
 }catch{return new Response('Site temporairement indisponible. Réessayez.',{status:503,headers});}
}
