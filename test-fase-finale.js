// Fase Finale Unica: E2E HTTP sintetico isolato. Nessuna rete esterna/email/pagamento.
const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
let pass=0,fail=0;const ok=(n,c,x)=>{if(c){pass++;console.log('OK  ',n)}else{fail++;console.log('FAIL',n,x==null?'':JSON.stringify(x).slice(0,500))}};
const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
(async()=>{
 const port=3351,dataFile=path.join(os.tmpdir(),'om-finale-'+Date.now()+'.json');
 const env={...process.env,PORT:String(port),OM_DATA_FILE:dataFile,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:'',BREVO_API_KEY:'',OM_EMAIL_API_KEY:'',OM_EMAIL_API_URL:'',STRIPE_SECRET_KEY:'',OM_ADMIN_TOKEN:'test-admin-finale',OM_PUBLIC_URL:'http://127.0.0.1:'+port};
 let child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});
 const base='http://127.0.0.1:'+port;
 const call=async(m,p,b,h)=>{const r=await fetch(base+p,{method:m,headers:{'content-type':'application/json',...(h||{})},body:b?JSON.stringify(b):undefined});return{status:r.status,headers:r.headers,j:await r.json().catch(()=>({}))}};
 const wait=async()=>{for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)return}catch(e){}await new Promise(r=>setTimeout(r,200))}throw Error('server non avviato')};
 const reg=async(email,role)=>{const r=await call('POST','/api/auth/register',{name:'Sintetico '+role,email,password:'password-sintetica-finale',role,consent:true,agencyName:role==='agenzia'?'Agenzia Sintetica':''});if(r.status!==201)throw Error('reg '+email+' '+JSON.stringify(r.j));return r};
 const authOf=r=>{const cookie=(r.headers.get('set-cookie')||'').split(/,(?=\s*om_)/).map(x=>x.trim().split(';')[0]).join('; ');const csrf=(cookie.match(/om_csrf=([^;]+)/)||[])[1];return{cookie,'x-om-csrf':csrf,origin:base}};
 try{
  await wait();
  // 1 visitatore STAY/ESTATE + SEO/headers/gzip/etag
  let r=await call('GET','/api/stays?city=Molfetta&checkIn='+day(10)+'&checkOut='+day(12)+'&guests=2');ok('1 STAY visitatore onesto',r.status===200&&Array.isArray(r.j.results),r.j);
  r=await call('GET','/api/search?city=Molfetta&mode=sale');ok('2 ESTATE visitatore',r.status===200&&Array.isArray(r.j.results));
  let home=await fetch(base+'/',{headers:{'accept-encoding':'gzip'}});ok('headers CSP+nosniff+gzip',home.headers.get('content-security-policy')?.includes("object-src 'none'")&&home.headers.get('x-content-type-options')==='nosniff'&&home.headers.get('content-encoding')==='gzip');
  const homeTxt=await home.clone().text().catch(()=> '');ok('CSP nonce home no unsafe-inline script',/script-src 'self' https:\/\/www\.googletagmanager\.com 'nonce-/.test(home.headers.get('content-security-policy')||'')&&!/script-src[^;]*unsafe-inline/.test(home.headers.get('content-security-policy')||''));
  // 3 account cookie/dashboard/password/favorites/notifications
  const owner=await reg('owner@example.it','privato');const cookie=(owner.headers.get('set-cookie')||'').split(',').map(x=>x.trim().split(';')[0]).join('; ');const csrf=(cookie.match(/om_csrf=([^;]+)/)||[])[1];const auth={cookie,'x-om-csrf':csrf,origin:base};
  r=await call('GET','/api/my/dashboard',null,{cookie});ok('3 dashboard account unico',r.status===200,r.j);
  r=await call('POST','/api/favorites',{url:'https://example.it/casa',title:'Casa sintetica',city:'Molfetta'},auth);const favId=r.j.favorite?.id;ok('preferito crea',r.status===201);
  r=await call('GET','/api/favorites',null,{cookie});ok('preferito lista',r.j.favorites?.length===1);
  r=await call('DELETE','/api/favorites/'+favId,null,auth);ok('preferito elimina',r.status===200);
  r=await call('POST','/api/notifications/read',{},auth);ok('notifiche read',r.status===200);
  // 4 onboarding persistente + duplicato + IDOR + submit
  const rec={title:'Casa Sintetica Finale',city:'Molfetta',country:'Italia',operation:'vendita',type:'residenziale',price:180000,currency:'EUR',sqm:90,rooms:3,consent:true,truthful:true,privacyRead:true,marketingConsent:false};
  r=await call('POST','/api/onboarding/drafts',{role:'proprietario',record:rec},auth);const draftId=r.j.draft?.id;ok('4 onboarding bozza persistente',r.status===201&&r.j.draft.status==='bozza',r.j);
  r=await call('POST','/api/onboarding/drafts',{role:'proprietario',record:rec},auth);ok('onboarding duplicato 409',r.status===409);
  const other=await reg('other@example.it','privato');const otherAuth=authOf(other);
  r=await call('PATCH','/api/onboarding/drafts/'+draftId,{record:rec},otherAuth);ok('onboarding IDOR 404',r.status===404);
  r=await call('POST','/api/onboarding/drafts/'+draftId+'/submit',{},auth);ok('onboarding submit verifica no publish',r.status===200&&r.j.draft.status==='in verifica');
  // 5 agenzia/estate listing lifecycle
  const agency=await reg('agency@example.it','agenzia');const aAuth=authOf(agency);
  const listing={operation:'vendita',title:'Trilocale sintetico finale',description:'Descrizione sintetica completa per test end to end OM finale.',type:'Appartamento',price:190000,currency:'EUR',city:'Molfetta',country:'Italia',sqm:95,rooms:3,bedrooms:2,bathrooms:1,photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true,status:'pubblicato'};
  r=await call('POST','/api/listings',listing,aAuth);const listingId=r.j.listing?.id;ok('5 agenzia pubblica immobile sintetico',r.status===201,r.j);
  r=await call('GET','/api/listings/'+listingId);ok('scheda pubblica senza ownerId privato',r.status===200&&!('ownerId' in (r.j.listing||{})));
  // 6 professional + quote
  const pro=await reg('pro@example.it','professionista');const pAuth=authOf(pro);
  r=await call('POST','/api/professionals',{name:'Studio Sintetico',category:'architetto',headline:'Architettura sintetica',description:'Descrizione professionale sintetica abbastanza lunga.',city:'Bari',languages:['italiano','inglese'],services:['progettazione'],photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true},pAuth);const proId=r.j.professional?.id;ok('6 professionista profilo',r.status===201,r.j);
  r=await call('POST','/api/quote-requests',{professionalId:proId,text:'Richiedo preventivo sintetico per ristrutturazione.',city:'Bari'},otherAuth);const quoteId=r.j.quoteRequest?.id;ok('preventivo richiesta',r.status===201);
  r=await call('PATCH','/api/quote-requests/'+quoteId,{status:'accettata'},pAuth);ok('preventivo accettato',r.status===200&&r.j.quoteRequest.status==='accettata');
  // 7 market seller/cart order simulated (API order; cart UI static in other tests)
  const seller=await reg('seller@example.it','venditore');const sAuth=authOf(seller);
  r=await call('POST','/api/market',{kind:'prodotto',category:'arredamento',title:'Divano sintetico',description:'Prodotto sintetico per ordine simulato OM.',price:500,currency:'EUR',condition:'nuovo',stock:2,variants:[{name:'Colore',options:['grigio']}],city:'Trani',country:'Italia',photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true},sAuth);const itemId=r.j.item?.id||r.j.marketListing?.id||r.j.listing?.id;ok('7 venditore prodotto',r.status===201&&!!itemId,r.j);
  r=await call('POST','/api/market/orders',{items:[{id:itemId,qty:1,variant:'grigio'}]},otherAuth);ok('ordine simulato pagamenti off',r.status===201&&JSON.stringify(r.j).includes('simulat'),r.j);
  // 8 admin moderation + uploads status + checkout off
  r=await call('GET','/api/admin/moderation');ok('8 admin senza token 401',r.status===401);
  r=await call('GET','/api/admin/moderation',null,{'x-om-admin':'test-admin-finale'});ok('admin moderazione',r.status===200);
  r=await call('GET','/api/uploads/status');ok('upload anonimi disabilitati antivirus dichiarato',r.j.publicUploadsEnabled===false&&r.j.antivirusVerified===false);
  r=await call('POST','/api/payments/checkout',{});ok('checkout reale 501',r.status===501);
  // 9 lingua/formati + 10 mobile statico
  const M=require('./macro14-core');ok('9 i18n 5 lingue + formati',M.i18nStatus().missing.length===0&&M.formatLocale('es',1234).number.includes('1'));
  const index=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');ok('10 responsive viewport+focus',index.includes('width=device-width')&&index.includes(':focus-visible'));
  // 11 persistenza restart stesso data file
  await new Promise(r=>setTimeout(r,900));child.kill();await new Promise(r=>setTimeout(r,500));child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});await wait();
  r=await call('GET','/api/onboarding/drafts',null,{cookie});ok('11 persistenza restart bozza+sessione',r.status===200&&r.j.drafts?.some(x=>x.id===draftId),r.j);
  // 12 logout nuova sessione + password change endpoint discovery
  r=await call('POST','/api/auth/logout',{},auth);ok('12 logout',r.status===200);
  r=await call('GET','/api/me',null,{cookie});ok('sessione revocata',r.status===401);
  r=await call('POST','/api/auth/login',{email:'owner@example.it',password:'password-sintetica-finale'});ok('nuova sessione login cookie no token JSON',r.status===200&&!r.j.token&&/om_session=/.test(r.headers.get('set-cookie')||''));const loginAuth=authOf(r);
  r=await call('GET','/api/me/export',null,loginAuth);ok('GDPR export include onboarding',r.status===200&&JSON.stringify(r.j).includes(draftId));
 }finally{child.kill();try{fs.unlinkSync(dataFile)}catch(e){}}
 console.log('\nFASE FINALE '+pass+' passati, '+fail+' falliti');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
