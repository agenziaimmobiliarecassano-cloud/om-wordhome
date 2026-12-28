// Chiusura blocchi: sicurezza auth/admin/CSRF/IDOR/backup-restore, solo locale.
const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');const crypto=require('crypto');
let pass=0,fail=0;const ok=(n,c,x)=>{c?(pass++,console.log('OK  ',n)):(fail++,console.log('FAIL',n,x==null?'':JSON.stringify(x)))};
const eq=(n,g,w)=>ok(n+' => '+JSON.stringify(w),JSON.stringify(g)===JSON.stringify(w),g);
function start(port,dataFile){const env={...process.env,PORT:String(port),OM_DATA_FILE:dataFile,OM_ADMIN_TOKEN:'admin-test-locale',SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',OM_EMAIL_API_URL:'',OM_EMAIL_API_KEY:'',BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:''};const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);return{child,log:()=>log}}
async function wait(base){for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/health');if(r.ok)return {ok:(await r.text())==='ok'}}catch(e){}await new Promise(r=>setTimeout(r,150))}throw Error('no start '+base)}
function sess(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[];const cookie=sc.map(x=>x.split(';')[0]).join('; ');return cookie?{cookie,csrf:j.csrfToken||'',setCookie:sc.join('\n')}:null}
async function req(base,m,p,body,s,extra={}){const r=await fetch(base+p,{method:m,headers:{'content-type':'application/json',origin:base,...(s?{cookie:s.cookie,'x-om-csrf':s.csrf}:{}),...extra},body:body?JSON.stringify(body):undefined});const j=await r.json().catch(()=>({}));return{status:r.status,j,session:sess(r,j),headers:r.headers}}
(async()=>{const data1=path.join(os.tmpdir(),'om-close-'+Date.now()+'.json');const data2=data1+'.restore';let a=start(3341,data1);const b='http://127.0.0.1:3341';
try{await wait(b);
let r=await req(b,'POST','/api/auth/register',{name:'Attaccante',email:'atk@example.it',password:'password-sicura-1',role:'admin',roles:['admin'],consent:true});
eq('register role=admin degradata',r.j.user&&r.j.user.role,'visitatore');ok('nessun ruolo admin assegnato',!(r.j.user.roles||[]).includes('admin'),r.j.user);
ok('cookie sessione HttpOnly SameSite',/om_session=.*HttpOnly.*SameSite=Lax/i.test(r.session.setCookie));ok('token sessione assente JSON',!r.j.token);
const s=r.session;
r=await req(b,'POST','/api/me/roles',{role:'admin'},s);eq('auto-assegnazione admin rifiutata',r.status,400);
for(const p of ['/api/admin/overview','/api/admin/backup','/api/admin/moderation','/api/admin/analytics','/api/admin/diagnostics']){eq('admin senza token '+p,(await req(b,'GET',p)).status,401);eq('admin token errato '+p,(await req(b,'GET',p,null,null,{'x-om-admin':'sbagliato'})).status,401)}
r=await req(b,'POST','/api/listings',{operation:'vendita',type:'Appartamento',title:'Casa sicurezza prova OM',description:'Descrizione lunga abbastanza per annuncio locale di prova sicurezza.',price:200000,city:'Molfetta',country:'Italia',sqm:80,rooms:3,truthful:true,privacyRead:true,marketingConsent:false,consent:true},s);
eq('pubblicazione autenticata con CSRF',r.status,201);const listingId=r.j.listing&&r.j.listing.id;
r=await req(b,'POST','/api/me/roles',{role:'host'},s,{'x-om-csrf':'errato'});eq('CSRF errato rifiutato',r.status,403);
r=await req(b,'POST','/api/me/roles',{role:'host'},s,{origin:'https://evil.example'});eq('Origin estranea rifiutata',r.status,403);
let r2=await req(b,'POST','/api/auth/register',{name:'Estraneo',email:'other@example.it',password:'password-sicura-2',role:'privato',consent:true});
r=await req(b,'PATCH','/api/listings/'+listingId,{title:'Modifica estranea non autorizzata'},r2.session);eq('IDOR modifica annuncio altrui negata',r.status,404);
const bk=await req(b,'GET','/api/admin/backup',null,null,{'x-om-admin':'admin-test-locale'});eq('backup admin autorizzato',bk.status,200);
ok('backup senza sessioni',bk.j.data&&!bk.j.data.sessions);eq('backup checksum valido',crypto.createHash('sha256').update(JSON.stringify(bk.j.data)).digest('hex'),bk.j.checksumSha256);
fs.writeFileSync(data2,JSON.stringify({...bk.j.data,sessions:{}}));
r=await req(b,'POST','/api/auth/logout',{},s);eq('logout',r.status,200);eq('sessione revocata dopo logout',(await req(b,'GET','/api/me',null,s)).status,401);
a.child.kill('SIGTERM');await new Promise(r=>setTimeout(r,400));
a=start(3342,data2);const b2='http://127.0.0.1:3342';const h=await wait(b2);ok('restore isolato health',h.ok===true,h);
eq('vecchia sessione non valida dopo restore',(await req(b2,'GET','/api/me',null,s)).status,401);
r=await req(b2,'POST','/api/auth/login',{email:'atk@example.it',password:'password-sicura-1'});eq('login dopo restore',r.status,200);eq('ruolo dopo restore non admin',r.j.user.role,'visitatore');
const listings=await req(b2,'GET','/api/listings?city=Molfetta');ok('annuncio presente dopo restore',JSON.stringify(listings.j).includes(listingId));
}catch(e){fail++;console.error(e,a.log())}finally{a.child.kill('SIGTERM');for(const f of[data1,data2])try{fs.unlinkSync(f)}catch(e){}}
console.log('\n'+pass+' passati, '+fail+' falliti');process.exit(fail?1:0)})();
