const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
let pass=0;const ok=(n,c)=>{assert(c,n);pass++;console.log('PASS',n)};
async function req(base,method,p,body,headers={}){const r=await fetch(base+p,{method,headers:{'content-type':'application/json',...headers},body:body?JSON.stringify(body):undefined});const tx=await r.text();let j=null;try{j=JSON.parse(tx)}catch{}return{status:r.status,tx,j,headers:r.headers}}
async function wait(base){for(let i=0;i<80;i++){try{const r=await fetch(base+'/api/health');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw Error('server non pronto')}
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'om-strutture-')),data=path.join(dir,'data.json'),port=3397,base='http://127.0.0.1:'+port;
 const env={...process.env,PORT:String(port),OM_DATA_FILE:data,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',OM_EMAIL_API_URL:'',OM_EMAIL_API_KEY:'',OM_EMAIL_FROM:'',OM_EMAIL_PROVIDER:'',OM_ADMIN_TOKEN:'admin-test-strutture',OM_PUBLIC_URL:base,BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:''};
 const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 try{
  await wait(base);
  let r=await req(base,'GET','/strutture');ok('landing 200 OM HOME gratis',r.status===200&&r.tx.includes('OM <b>HOME</b>')&&r.tx.includes('Gratis.')&&r.tx.includes('0 €'));
  ok('form campi e consensi non preselezionati',r.tx.includes('id="structureName"')&&r.tx.includes('id="structureType"')&&r.tx.includes('id="city"')&&r.tx.includes('id="email"')&&r.tx.includes('id="phone"')&&r.tx.includes('id="privacyAck"')&&r.tx.includes('id="marketingConsent"')&&!r.tx.includes('id="marketingConsent" type="checkbox" checked'));
  ok('guadagni illustrativi senza promesse',r.tx.includes('5.400 €')&&r.tx.includes('Non sono promesse'));
  ok('brochure link e limite email dichiarato',r.tx.includes('/brochure-strutture.pdf')&&r.tx.includes('email automatica di conferma non è ancora attiva'));
  ok('nessun dato personale Paolo',!r.tx.includes('Paolo Cassano'));
  r=await req(base,'GET','/brochure-strutture.pdf');ok('brochure PDF 200',r.status===200&&(r.headers.get('content-type')||'').includes('application/pdf'));
  r=await req(base,'GET','/sitemap.xml');ok('sitemap strutture',r.tx.includes('https://omhome.it/strutture'));
  const payload={structureName:'B&B Test Sintetico',structureType:'bnb',city:'Roma',email:'struttura.test@example.it',phone:'+39 06 123456',privacyAck:true,marketingConsent:true,source:'landing-strutture'};
  r=await req(base,'POST','/api/strutture/opt-in',{...payload,marketingConsent:false});ok('consenso marketing obbligatorio separato',r.status===400);
  r=await req(base,'POST','/api/strutture/opt-in',{...payload,email:'non-valida'});ok('email validata',r.status===400);
  r=await req(base,'POST','/api/strutture/opt-in',payload);ok('opt-in pending senza fingere email',r.status===201&&r.j.status==='pending'&&r.j.emailConfigured===false&&r.j.emailDelivery==='not_configured'&&/nessun consenso marketing è attivo/i.test(r.j.message));
  r=await req(base,'POST','/api/strutture/opt-in',payload);ok('duplicato pending idempotente',r.status===201&&r.j.status==='pending');
  r=await req(base,'GET','/api/admin/strutture/opt-in');ok('admin protetto',r.status===401);
  r=await req(base,'GET','/api/admin/strutture/opt-in',null,{'x-om-admin':'admin-test-strutture'});
  // header name may differ; fallback inspected below if needed
  if(r.status!==200){r=await req(base,'GET','/api/admin/strutture/opt-in',null,{authorization:'Bearer admin-test-strutture'})}
  ok('admin vede un solo pending senza token hash',r.status===200&&r.j.count===1&&r.j.pending===1&&!JSON.stringify(r.j).includes('TokenHash'));
  for(let i=0;i<200&&!fs.existsSync(data);i++)await new Promise(r=>setTimeout(r,100));const stored=JSON.parse(fs.readFileSync(data,'utf8'));ok('store pending con consenso versionato e token solo hash',stored.structureOptIns.length===1&&stored.structureOptIns[0].status==='pending'&&stored.structureOptIns[0].marketingConsentVersion&&stored.structureOptIns[0].confirmTokenHash.length===64);
  r=await req(base,'POST','/api/strutture/confirm',{token:'x'.repeat(64)});ok('token conferma invalido respinto',r.status===400);
  r=await req(base,'GET','/strutture/conferma?token='+'a'.repeat(64));ok('pagina conferma noindex',r.status===200&&r.tx.includes('noindex'));
  console.log('LANDING STRUTTURE PASS',pass);
 }finally{child.kill('SIGTERM');fs.rmSync(dir,{recursive:true,force:true});if(log.includes('Error:'))console.error(log.slice(-1000))}
})().catch(e=>{console.error(e);process.exit(1)});
// Double opt-in con email configurata: fake server locale, nessuna email reale.
(async()=>{
 const http=require('http');let mail=null,mails=[];
 const fake=http.createServer((req,res)=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>{mail=JSON.parse(b);mails.push(mail);res.writeHead(200,{'content-type':'application/json'});res.end('{}')})});
 await new Promise(r=>fake.listen(3399,'127.0.0.1',r));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'om-strutture-mail-')),data=path.join(dir,'data.json'),port=3398,base='http://127.0.0.1:'+port;
 const env={...process.env,PORT:String(port),OM_DATA_FILE:data,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',OM_EMAIL_PROVIDER:'generic',OM_EMAIL_API_URL:'http://127.0.0.1:3399/email',OM_EMAIL_API_KEY:'test-locale',OM_EMAIL_FROM:'info@omhome.it',OM_PUBLIC_URL:base,BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:''};
 const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});
 try{
  await wait(base);
  let r=await req(base,'POST','/api/strutture/opt-in',{structureName:'Hotel Test',structureType:'hotel',city:'Milano',email:'hotel.test@example.it',privacyAck:true,marketingConsent:true});
  ok('email configurata invia conferma',r.status===201&&r.j.emailDelivery==='sent'&&mails.some(m=>m.to==='hotel.test@example.it')&&mails.some(m=>m.to==='info@omhome.it'));
  mail=mails.find(m=>m.to==='hotel.test@example.it');const confirm=(mail.text.match(/\/strutture\/conferma\?token=([a-f0-9]{64})/)||[])[1];
  const unsub=(mail.text.match(/\/strutture\/disiscrizione\?token=([a-f0-9]{64})/)||[])[1];
  ok('link conferma e disiscrizione presenti',!!confirm&&!!unsub);
  r=await req(base,'POST','/api/strutture/confirm',{token:confirm});ok('double opt-in conferma e notifica gestore',r.status===200&&r.j.status==='confirmed'&&mails.filter(m=>m.to==='info@omhome.it').length>=2);
  r=await req(base,'POST','/api/strutture/unsubscribe',{token:unsub});ok('revoca consenso',r.status===200&&r.j.status==='unsubscribed');
  console.log('DOUBLE OPT-IN PASS');
 }finally{child.kill('SIGTERM');fake.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
