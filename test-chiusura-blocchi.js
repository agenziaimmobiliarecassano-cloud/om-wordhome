// Chiusura blocchi pre-pubblicazione: dati sintetici, nessun dato reale.
const fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
let pass=0,fail=0;const ok=(n,c,x)=>{if(c){pass++;console.log('OK  ',n)}else{fail++;console.log('FAIL',n,x==null?'':JSON.stringify(x).slice(0,300))}};
const APP=require('./app');
function jpegExif(){const seg=(m,data)=>{const b=Buffer.alloc(4+data.length);b[0]=0xff;b[1]=m;b.writeUInt16BE(data.length+2,2);data.copy(b,4);return b};
 return Buffer.concat([Buffer.from([0xff,0xd8]),seg(0xe0,Buffer.from('JFIF\0synthetic')),seg(0xe1,Buffer.from('Exif\0\0GPS-SYNTHETIC-41.1-16.8')),seg(0xfe,Buffer.from('GPS comment')),seg(0xdb,Buffer.alloc(8,1)),Buffer.from([0xff,0xda,0,8,1,1,0,0,0x3f,0,0x11,0x22,0xff,0xd9])]);}
function pngExif(){const chunk=(t,data)=>{const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length,0);b.write(t,4,'ascii');data.copy(b,8);return b};
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.alloc(13)),chunk('eXIf',Buffer.from('GPS-SYNTHETIC')),chunk('tEXt',Buffer.from('GPS\0synthetic')),chunk('IDAT',Buffer.from([1,2,3])),chunk('IEND',Buffer.alloc(0))]);}
function webpExif(){const chunk=(t,data)=>{const b=Buffer.alloc(8+data.length+(data.length%2));b.write(t,0,'ascii');b.writeUInt32LE(data.length,4);data.copy(b,8);return b};
 const vp8x=Buffer.alloc(10);vp8x[0]=0x0c;const body=Buffer.concat([Buffer.from('WEBP'),chunk('VP8X',vp8x),chunk('EXIF',Buffer.from('GPS-SYNTHETIC')),chunk('XMP ',Buffer.from('<xmp>GPS</xmp>')),chunk('VP8 ',Buffer.from([1,2,3,4]))]);
 const head=Buffer.alloc(8);head.write('RIFF',0,'ascii');head.writeUInt32LE(body.length,4);return Buffer.concat([head,body]);}
for(const [name,mime,buf] of [['JPEG','image/jpeg',jpegExif()],['PNG','image/png',pngExif()],['WebP','image/webp',webpExif()]]){
 const before='data:'+mime+';base64,'+buf.toString('base64');
 ok(name+' prima contiene GPS sintetico',buf.includes('GPS'));
 const cleaned=APP.stripImageMetadata(before);
 const after=cleaned?Buffer.from(cleaned.split(',')[1],'base64'):Buffer.alloc(0);
 ok(name+' EXIF/GPS rimossi',!!cleaned&&!after.includes('GPS')&&!after.includes('Exif')&&APP.validDataMedia(cleaned));
}
ok('immagine malformata bloccata',APP.stripImageMetadata('data:image/jpeg;base64,'+Buffer.from([0xff,0xd8,0x00,0x11]).toString('base64'))===null);
ok('admin fail-closed senza env',(()=>{const old=process.env.OM_ADMIN_TOKEN;delete process.env.OM_ADMIN_TOKEN;const r=APP.isAdminReq({headers:{'x-om-admin':'qualsiasi'}});if(old)process.env.OM_ADMIN_TOKEN=old;return r===false})());
ok('versioni consenso',APP.PRIVACY_VERSION==='2026-12-17.1'&&APP.TERMS_VERSION==='2026-12-17.1');
// retention unit
APP._reset();const st=APP._store();st.sessions.old={userId:'x',exp:Date.now()-1000,lastSeenAt:Date.now()-1000};
st.onboardingDrafts=[{id:'old',updatedAt:new Date(Date.now()-100*86400000).toISOString()},{id:'new',updatedAt:new Date().toISOString()}];
st.notifications=[{id:'nold',createdAt:new Date(Date.now()-400*86400000).toISOString()}];
const purged=APP.purgeRetention();ok('retention purge sessioni/bozze/notifiche',purged>=3&&!st.sessions.old&&st.onboardingDrafts.length===1&&st.notifications.length===0,purged);
(async()=>{
 const port=3217,dataFile=path.join(os.tmpdir(),'om-chiusura-'+Date.now()+'.json');
 const env={...process.env,PORT:String(port),OM_DATA_FILE:dataFile,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:'',BREVO_API_KEY:'',OM_ADMIN_TOKEN:'test-admin-chiusura'};
 const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});
 const base='http://127.0.0.1:'+port;
 const call=async(m,p,b,h)=>{const r=await fetch(base+p,{method:m,headers:{'content-type':'application/json',...(h||{})},body:b?JSON.stringify(b):undefined});return{status:r.status,headers:r.headers,j:await r.json().catch(()=>({}))}};
 const authOf=r=>{const cookie=(r.headers.get('set-cookie')||'').split(/,(?=\s*om_)/).map(x=>x.trim().split(';')[0]).join('; ');return{cookie,'x-om-csrf':(cookie.match(/om_csrf=([^;]+)/)||[])[1],origin:base}};
 try{
  for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
  const home=await fetch(base+'/');const html=await home.text();const csp=home.headers.get('content-security-policy')||'';
  ok('CSP nonce script, no unsafe-inline script',/script-src 'self' https:\/\/www\.googletagmanager\.com 'nonce-[^']+'/.test(csp)&&!/script-src[^;]*unsafe-inline/.test(csp),csp);
  ok('nonce in HTML coerente',html.includes('nonce="')&&!html.includes('__OM_CSP_NONCE__'));
  ok('nessun handler inline home',!/\son(click|change|error)=/.test(html));
  let r=await call('POST','/api/auth/register',{name:'Sintetico Uno',email:'uno.chiusura@example.it',password:'password-sintetica-chiusura',role:'professionista',consent:true,privacyVersion:'2026-12-17.1',termsVersion:'2026-12-17.1'});
  ok('register cookie HttpOnly, nessun token JSON',r.status===201&&!r.j.token&&/om_session=[^;]+; HttpOnly/.test(r.headers.get('set-cookie')||''),r.j);
  ok('consenso versionato salvato',r.j.user&&r.j.user.consent&&r.j.user.consent.privacyVersion==='2026-12-17.1',r.j.user);
  const auth=authOf(r),cookie=auth.cookie;
  r=await call('GET','/api/me',null,{authorization:'Bearer '+(cookie.match(/om_session=([^;]+)/)||[])[1]});
  ok('Bearer con valore sessione rifiutato',r.status===401,r.status);
  r=await call('GET','/api/me',null,{cookie});ok('cookie sessione valida',r.status===200);
  r=await call('POST','/api/professionals',{name:'Studio Sintetico',category:'architetto',headline:'Profilo sintetico chiusura',description:'Descrizione sintetica abbastanza lunga per il profilo.',city:'Molfetta',languages:['italiano'],services:['progettazione'],photos:['data:image/jpeg;base64,'+jpegExif().toString('base64')],truthful:true,privacyRead:true,marketingConsent:false,consent:true},{cookie});
  ok('mutazione senza CSRF 403',r.status===403,r.status);
  r=await call('POST','/api/professionals',{name:'Studio Sintetico',category:'architetto',headline:'Profilo sintetico chiusura',description:'Descrizione sintetica abbastanza lunga per il profilo.',city:'Molfetta',languages:['italiano'],services:['progettazione'],photos:['data:image/jpeg;base64,'+jpegExif().toString('base64')],truthful:true,privacyRead:true,marketingConsent:false,consent:true},auth);
  ok('professional creato foto EXIF pulita',r.status===201&&r.j.professional.photos.length===1&&!Buffer.from(r.j.professional.photos[0].split(',')[1],'base64').includes('GPS'),r.j);
  const proId=r.j.professional.id;
  const other=await call('POST','/api/auth/register',{name:'Sintetico Due',email:'due.chiusura@example.it',password:'password-sintetica-chiusura',role:'venditore',consent:true});
  const otherAuth=authOf(other);
  r=await call('PATCH','/api/professionals/'+proId,{headline:'Tentativo IDOR sintetico'},otherAuth);
  ok('IDOR professional bloccato',r.status===404||r.status===403,r.status);
  r=await call('POST','/api/market',{kind:'prodotto',category:'arredamento',title:'Divano sintetico chiusura',description:'Descrizione sintetica abbastanza lunga per annuncio market.',price:100,currency:'EUR',stock:1,city:'Molfetta',photos:['data:image/png;base64,'+pngExif().toString('base64')],truthful:true,privacyRead:true,marketingConsent:false,consent:true},otherAuth);
  ok('market creato foto EXIF pulita',r.status===201&&!Buffer.from(r.j.item.photos[0].split(',')[1],'base64').includes('GPS'),r.j);
  r=await call('GET','/api/admin/overview');ok('admin senza token 401',r.status===401,r.status);
  r=await call('GET','/api/admin/overview',null,{'x-om-admin':'sbagliato'});ok('admin token errato 401',r.status===401,r.status);
  r=await call('GET','/api/admin/overview',null,{'x-om-admin':'test-admin-chiusura'});ok('admin token corretto 200',r.status===200,r.status);
  r=await call('POST','/api/auth/logout',null,auth);ok('logout ok',r.status===200);
  r=await call('GET','/api/me',null,{cookie});ok('sessione revocata logout',r.status===401);
 }finally{child.kill();try{fs.unlinkSync(dataFile)}catch(e){}}
 console.log('\nCHIUSURA '+pass+' passati, '+fail+' falliti');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
