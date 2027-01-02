// Master Completamento: sintetico/isolato, nessuna rete esterna/pagamento/email.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
let pass=0,fail=0; const ok=(n,c,x)=>{if(c){pass++;console.log('OK  ',n)}else{fail++;console.log('FAIL',n,x==null?'':JSON.stringify(x))}};
const M=require('./macro14-core'), APP=require('./app');
ok('i18n onboarding IT EN FR DE ES completo',M.i18nStatus().missing.length===0&&M.i18nStatus().langs.join(',')==='it,en,fr,de,es');
ok('formati locale DE',M.formatLocale('de',1234.5).currency.includes('1.234,50'));
ok('integrazioni 8 con alternative',M.INTEGRATIONS.length===8&&M.INTEGRATIONS.every(x=>x.free&&x.cost&&x.authorization&&x.risk&&x.alternative));
ok('matrice A-G nessun 100 commerciale',M.completionMatrix().F.percent<100&&Object.keys(M.completionMatrix()).length===7);
ok('upload jpeg firma valida',APP.validDataMedia('data:image/jpeg;base64,/9j/4AAQSkZJRg=='));
ok('upload jpeg falso respinto',!APP.validDataMedia('data:image/jpeg;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='));
ok('upload pdf firma valida',APP.validDataMedia('data:application/pdf;base64,JVBERi0xLjQ='));
const index=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'), om=fs.readFileSync(path.join(__dirname,'om-app.js'),'utf8'), m13=fs.readFileSync(path.join(__dirname,'macro13.js'),'utf8');
ok('frontend non salva token sessione',!om.includes("localStorage.setItem('omToken'")&&!m13.includes("localStorage.getItem('omToken')"));
ok('frontend cookie+CSRF',om.includes("credentials: 'same-origin'")&&om.includes('x-om-csrf')&&m13.includes('x-om-csrf'));
ok('SEO onesto x-default + mode rent indipendente traduzione', index.includes('hreflang="x-default"')&&index.includes('data-search-mode="rent"')&&!index.includes('/affitta/i.test(tab.textContent)'));
ok('a11y focus+reduced motion',index.includes(':focus-visible')&&index.includes('prefers-reduced-motion'));
const m14js=fs.readFileSync(path.join(__dirname,'macro14.js'),'utf8'),m13js=fs.readFileSync(path.join(__dirname,'macro13.js'),'utf8');
ok('onboarding senza valori hardcoded',!m14js.includes('price:100')&&!m14js.includes('guests:2'));
ok('carrello sessionStorage varianti quantità',m13js.includes('sessionStorage.getItem(cartKey)')&&m13js.includes('data-cart-qty')&&m13js.includes('data-variant'));
ok('dashboard azioni pro/market/preventivi',om.includes('data-proact')&&om.includes('data-marketact')&&om.includes('data-quoteact'));
(async()=>{
 const port=3342,dataFile=path.join(os.tmpdir(),'om-master-'+Date.now()+'.json');
 const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env:{...process.env,PORT:String(port),OM_DATA_FILE:dataFile,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:'',BREVO_API_KEY:'',OM_ADMIN_TOKEN:'test-admin-only'},stdio:['ignore','pipe','pipe']});
 const base='http://127.0.0.1:'+port;
 const call=async(method,p,body,headers)=>{const r=await fetch(base+p,{method,headers:{'content-type':'application/json',...(headers||{})},body:body?JSON.stringify(body):undefined});return{status:r.status,headers:r.headers,j:await r.json().catch(()=>({})),text:''}};
 try{
  for(let i=0;i<50;i++){try{if((await fetch(base+'/api/health')).ok)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
  let r=await call('GET','/api/master/readiness');ok('master readiness blocchi/pagamenti off',r.status===200&&r.j.paymentsEnabled===false&&r.j.productionChanged===false&&r.j.blockers.length>=8,r.j);
  for(const d of ['stay','estate','professional','market','onboarding']){const x=await fetch(base+'/'+d);const t=await x.text();ok('landing SEO /'+d,x.status===200&&t.includes('canonical')&&t.includes('application/ld+json'))}
  const sm=await (await fetch(base+'/sitemap.xml')).text();ok('sitemap divisioni (onboarding noindex fuori sitemap)',sm.includes('/professional')&&sm.includes('/market')&&sm.includes('/estate')&&sm.includes('/stay')&&!sm.includes('/onboarding'));
  r=await call('POST','/api/auth/register',{name:'Master Sintetico',email:'master@example.it',password:'password-sintetica-master',role:'professionista',consent:true});
  const setCookie=r.headers.get('set-cookie')||'';ok('register cookie HttpOnly+SameSite',r.status===201&&/om_session=.*HttpOnly/.test(setCookie)&&/SameSite=Lax/.test(setCookie),setCookie);
  ok('register csrf token',!!r.j.csrfToken&&r.j.sessionMode==='httponly-cookie');
  const cookie=setCookie.split(',').map(x=>x.trim().split(';')[0]).join('; ');
  r=await call('GET','/api/me',null,{cookie});ok('me via cookie',r.status===200&&r.j.sessionMode==='httponly-cookie',r);
  r=await call('POST','/api/professionals',{name:'Studio Master',category:'architetto',headline:'Profilo sintetico master',description:'Descrizione sintetica abbastanza lunga per profilo professionale.',city:'Molfetta',languages:['italiano'],services:['progettazione'],photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true},{cookie});
  ok('cookie mutazione senza CSRF 403',r.status===403&&r.j.code==='CSRF',r);
  const csrf=(cookie.match(/om_csrf=([^;]+)/)||[])[1];
  r=await call('POST','/api/professionals',{name:'Studio Master',category:'architetto',headline:'Profilo sintetico master',description:'Descrizione sintetica abbastanza lunga per profilo professionale.',city:'Molfetta',languages:['italiano'],services:['progettazione'],photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true},{cookie,'x-om-csrf':csrf,origin:base});
  ok('cookie mutazione con CSRF+Origin',r.status===201,r);
  r=await call('POST','/api/professionals',{},{cookie,'x-om-csrf':csrf,origin:'https://evil.example'});ok('Origin estranea 403',r.status===403);
  r=await call('POST','/api/auth/session-exchange',null,{authorization:'Bearer legacy-non-valido'});
  ok('Bearer legacy rifiutato 401',r.status===401);
  const login=await call('POST','/api/auth/login',{email:'master@example.it',password:'password-sintetica-master'});
  ok('login nessun token JSON',login.status===200&&!login.j.token&&/om_session=.*HttpOnly/.test(login.headers.get('set-cookie')||''));
  const loginCookie=(login.headers.get('set-cookie')||'').split(/,(?=\s*om_)/).map(x=>x.trim().split(';')[0]).join('; ');
  const loginCsrf=(loginCookie.match(/om_csrf=([^;]+)/)||[])[1];
  r=await call('POST','/api/auth/session-exchange',null,{cookie:loginCookie,'x-om-csrf':loginCsrf,origin:base});
  ok('rotazione sessione cookie HttpOnly',r.status===200&&/HttpOnly/.test(r.headers.get('set-cookie')||'')&&!r.j.token);
  r=await call('POST','/api/me/roles',{role:'venditore'},{cookie,'x-om-csrf':csrf,origin:base});ok('multi-ruolo account unico',r.status===200&&r.j.user.roles.includes('professionista')&&r.j.user.roles.includes('venditore'),r.j);
  const pros=await call('GET','/api/professionals');const proId=pros.j.professionals[0].id;
  r=await call('PATCH','/api/admin/professionals/'+proId,{verified:true},{'x-om-admin':'test-admin-only'});ok('admin verifica professionista',r.status===200&&r.j.professional.verified===true);
  r=await call('PATCH','/api/professionals/'+proId,{headline:''},{cookie,'x-om-csrf':csrf,origin:base});ok('patch pro incompleto 400',r.status===400);
  r=await call('POST','/api/onboarding/validate',{kind:'stay',record:{title:'SINTETICO B&B',city:'Trani',country:'Italia',type:'bnb',guests:2,bedrooms:1,priceNight:80,currency:'EUR',consent:true,truthful:true,privacyRead:true,marketingConsent:false,synthetic:true}});
  ok('onboarding stay sintetico',r.status===200&&r.j.synthetic===true);
  r=await call('GET','/api/market');ok('market pagamenti disabilitati',r.j.paymentsEnabled===false);
  r=await call('POST','/api/payments/checkout',{});ok('checkout reale 501',r.status===501);
  r=await call('POST','/api/auth/logout',null,{cookie,'x-om-csrf':csrf,origin:base});ok('logout revoca+clear cookie',r.status===200&&/Max-Age=0/.test(r.headers.get('set-cookie')||''));
  r=await call('GET','/api/me',null,{cookie});ok('sessione revocata dopo logout',r.status===401);
 }finally{child.kill();try{fs.unlinkSync(dataFile)}catch(e){}}
 console.log('\nMASTER '+pass+' passati, '+fail+' falliti');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
