// OM B&B operativo: e2e isolato, dati temporanei rimossi con il processo.
const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
let pass=0,fail=0;const ok=(n,c,x)=>{if(c){pass++;console.log('OK  ',n)}else{fail++;console.log('FAIL',n,x==null?'':JSON.stringify(x))}};
const dataFile=path.join(os.tmpdir(),'om-bb-'+Date.now()+'.json');const port=3391,base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env:{...process.env,PORT:String(port),OM_DATA_FILE:dataFile,SUPABASE_URL:'',SUPABASE_SERVICE_KEY:'',BRAVE_API_KEY:'',TAVILY_API_KEY:'',EXA_API_KEY:''},stdio:['ignore','pipe','pipe']});
function sess(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get('set-cookie')||''];return{cookie:sc.map(x=>String(x).split(';')[0]).filter(Boolean).join('; '),csrf:j.csrfToken||''}}
async function req(m,p,b,t){const r=await fetch(base+p,{method:m,headers:{'content-type':'application/json',origin:base,...(t?{cookie:t.cookie,'x-om-csrf':t.csrf}:{})},body:b?JSON.stringify(b):undefined});const tx=await r.text();let j={};try{j=JSON.parse(tx)}catch(e){}return{status:r.status,j,tx,session:sess(r,j)}}
(async()=>{try{
 for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/health');if(r.ok)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 let r=await req('POST','/api/auth/register',{name:'Host Prova',email:'host-bb@example.it',password:'password-prova-1',role:'host',consent:true});ok('registrazione proprietario',r.status===201,r);const host=r.session;
 const draft={operation:'soggiorno',stayType:'bnb',title:'B&B Prova OM Operativo',description:'Struttura di prova isolata per test OM B&B operativo completo.',price:90,currency:'EUR',city:'Roma',zone:'Centro',country:'Italia',cin:'IT058091C1TEST123',maxGuests:4,beds:2,bedrooms:1,bathrooms:1,features:['Wi-Fi','Colazione'],houseRules:'Check-in dalle 15:00',descriptionsI18n:{en:'Isolated OM test B&B'},managerName:'Host Prova',bbRooms:[{id:'doppia',name:'Camera Doppia',type:'Doppia',beds:2,maxGuests:2,quantity:2,price:90,currency:'EUR',services:['Bagno privato']}],photos:[],truthful:true,privacyRead:true,marketingConsent:false,consent:true,status:'bozza'};
 r=await req('POST','/api/listings',draft,host);ok('bozza onboarding salvata',r.status===201&&r.j.listing.status==='bozza',r);const id=r.j.listing.id;
 r=await req('GET','/annuncio/'+id);ok('bozza non pubblica',r.status===404,r.status);
 r=await req('PATCH','/api/listings/'+id,{...draft,status:'pubblicato'},host);ok('pubblicazione struttura e camere',r.status===200&&r.j.listing.bbRooms.length===1,r);
 r=await req('GET','/api/listings?city=Roma');ok('ricerca esterna trova struttura OM',r.j.listings.some(x=>x.id===id),r.j);
 r=await req('GET','/annuncio/'+id);ok('pagina pubblica camere/regole/richiesta',r.status===200&&r.tx.includes('Camera Doppia')&&r.tx.includes('Richiedi soggiorno'),r.status);
 r=await req('POST','/api/auth/register',{name:'Ospite Prova',email:'guest-bb@example.it',password:'password-prova-1',role:'privato',consent:true});const guest=r.session;
 const d=new Date(Date.now()+86400000*30).toISOString().slice(0,10),d2=new Date(Date.now()+86400000*32).toISOString().slice(0,10);
 r=await req('POST','/api/bookings',{listingId:id,checkIn:d,checkOut:d2,guests:2,guestName:'Ospite Prova',guestEmail:'guest-bb@example.it',message:'Richiesta prova'},guest);ok('richiesta soggiorno non confermata',r.status===201&&/richiesta/.test(r.j.booking.status),r);const bid=r.j.booking.id;
 r=await req('GET','/api/bb/business',null,host);ok('business richieste e strutture',r.status===200&&r.j.structures.length===1&&r.j.requests.length===1,r.j);
 r=await req('PATCH','/api/bookings/'+bid,{status:'confermata'},host);ok('gestore accetta richiesta',r.status===200,r);
 r=await req('PATCH','/api/listings/'+id+'/calendar',{blockedDates:[{from:d2,to:d2}],seasonalPrices:[{from:d,to:d2,price:110}]},host);ok('calendario e prezzi stagionali',r.status===200,r);
 r=await req('GET','/api/listings/'+id+'/calendar.ics',null,host);ok('iCalendar funzionante',r.status===200&&r.tx.includes('BEGIN:VCALENDAR'),r.status);
 r=await req('POST','/api/bb/expenses',{listingId:id,date:d,category:'pulizie',description:'Prova',amount:30,currency:'EUR'},host);ok('spesa gestionale',r.status===201,r);
 r=await req('GET','/api/bb/business',null,host);ok('statistiche ADR RevPAR occupazione',r.j.stats.adr>0&&r.j.stats.revpar>=0&&r.j.stats.occupancyPct>=0,r.j.stats);
 r=await req('GET','/api/bb/export.csv',null,host);ok('export CSV business',r.status===200&&r.tx.includes('struttura')&&r.tx.includes('spesa'),r.status);
 r=await req('POST','/api/auth/register',{name:'Altro Host',email:'altro-bb@example.it',password:'password-prova-1',role:'host',consent:true});const other=r.session;
 r=await req('GET','/api/bb/business',null,other);ok('isolamento dati proprietari',r.j.structures.length===0&&r.j.requests.length===0,r.j);
 r=await req('GET','/bb-partner');ok('pagina Partner',r.status===200&&r.tx.includes('Dashboard'));
 r=await req('GET','/bb-business');ok('pagina Business',r.status===200&&r.tx.includes('export'));
 r=await req('GET','/co-host');ok('collegamento CO-HOST',r.status===200);
 console.log('\nB&B operativo: '+pass+' passati, '+fail+' falliti');process.exitCode=fail?1:0;
}catch(e){console.error(e);process.exitCode=1}finally{child.kill();try{fs.unlinkSync(dataFile)}catch(e){}}})();
