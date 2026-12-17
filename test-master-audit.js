// OM Master Audit 2026-12-17: P0 B&B + diagnostica admin.
// Nessuna rete esterna reale: fonti stub, server locale isolato.
process.env.OM_ADMIN_TOKEN = 'test-admin-token';
delete process.env.EXA_API_KEY; delete process.env.BRAVE_API_KEY; delete process.env.TAVILY_API_KEY;
const assert = require('assert');
const { spawn } = require('child_process');
const S = require('./server.js');
let passed = 0, failed = 0;
const ok = (name, cond) => { try { assert(cond); passed++; console.log('ok -', name); } catch (e) { failed++; console.log('FAIL -', name); } };
const q = o => new URLSearchParams(o);
const future = d => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const item = (city, price=90, type='B&B') => ({ title: `${type} ${city} centro`, url: `https://www.booking.com/hotel/it/${city.toLowerCase()}-test.html`,
  description: `${type} a ${city}, ${price} euro a notte, max 4 ospiti, wifi, 2 camere`, image: '' });

(async () => {
  // Tipologie complete Master Audit
  for (const [input, exp] of [['B&B','bnb'],['affittacamere','bnb'],['guest house','bnb'],['appartamento turistico','appartamento'],
    ['casa vacanza','casa'],['villa','villa'],['hotel','hotel'],['residence','residence'],['agriturismo','agriturismo'],
    ['ostello','hostel'],['campeggio','campeggio'],['glamping','campeggio']])
    ok('tipo ' + input, S.canonicalStayType(input) === exp);
  ok('external residence', S.externalStayType({title:'Residence Roma centro',url:'https://booking.com/x',description:''}) === 'residence');
  ok('external campeggio', S.externalStayType({title:'Glamping Molfetta',url:'https://booking.com/x',description:''}) === 'campeggio');
  ok('timeout distinto', S.fetchErrorState(Object.assign(new Error('timed out'), {name:'TimeoutError'})) === 'timeout');
  ok('errore generico distinto', S.fetchErrorState(new Error('boom')) === 'error');

  // Città obbligatorie P0 con fonte stub valida
  for (const city of ['Roma','Bari','Molfetta','Bisceglie','Londra']) {
    const country = city === 'Londra' ? 'Regno Unito' : 'Italia';
    const r = await S.searchStays(q({city, country, guests:'2'}), {fetchItems: async () => [item(city)]});
    ok('B&B ' + city + ' risultati stub', r.count >= 1 && r.externalCount >= 1);
    ok('B&B ' + city + ' diagnostics summary', r.diagnostics && r.diagnostics.summary && r.diagnostics.summary.externalKept >= 1);
  }
  // Senza date: prezzo notte, totale non inventato
  let r = await S.searchStays(q({city:'Roma', country:'Italia'}), {fetchItems: async () => [item('Roma', 100)]});
  ok('senza date totale null', r.results[0].totalPrice === null && /Scegli le date/.test(r.results[0].totalNote));
  // Date + ospiti: totale stimato dichiarato
  r = await S.searchStays(q({city:'Roma', country:'Italia', checkIn:future(10), checkOut:future(12), adults:'2', children:'1'}),
    {fetchItems: async () => [item('Roma', 100)]});
  ok('date ospiti totale stimato', r.nights === 2 && r.guests === 3 && r.results[0].totalEstimate === 200 && /stimato/.test(r.results[0].totalNote));
  // Budget min/max: noto contrario fuori
  r = await S.searchStays(q({city:'Bari', country:'Italia', budgetMin:'80', budgetMax:'120'}),
    {fetchItems: async () => [item('Bari', 50), {...item('Bari', 100), title:'B&B Bari lungomare diverso', url:'https://www.booking.com/hotel/it/bari-lungomare.html'}]});
  ok('budget min/max filtra noti', r.results.length === 1 && r.results[0].pricePerNight === 100 && r.budgetMin === 80);
  // Regione/provincia passate a query e risposta
  let seenQueries = [];
  r = await S.searchStays(q({city:'Molfetta', province:'Bari', region:'Puglia', country:'Italia'}),
    {fetchItems: async qs => { seenQueries = qs; return [item('Molfetta')]; }});
  ok('regione provincia query', seenQueries.join(' ').includes('Bari') && seenQueries.join(' ').includes('Puglia') && r.region === 'Puglia' && r.province === 'Bari');
  // Zero risultati: alternative strutturate, nessun inventato
  r = await S.searchStays(q({city:'Bisceglie', country:'Italia', checkIn:future(5), checkOut:future(7), budgetMax:'50', type:'hotel', amenities:'wifi'}),
    {fetchItems: async () => []});
  ok('zero alternative', r.count === 0 && r.alternatives.length >= 4 && r.alternatives.some(a=>a.kind==='dates') && r.alternatives.some(a=>a.kind==='nearby'));
  ok('zero diagnostics reason', r.diagnostics.summary.reason === 'no-internal-and-no-usable-external');
  // Fonte indisponibile: fetchExternalItems senza chiavi, Bing stub timeout
  const raw = await S.fetchExternalItems(['Roma B&B'], {fetchImpl: async () => { const e=new Error('timed out'); e.name='TimeoutError'; throw e; }});
  ok('fonte indisponibile diagnostics', raw.diagnostics.sources.exa.state === 'missing' && raw.diagnostics.sources.brave.state === 'missing' &&
     raw.diagnostics.sources.tavily.state === 'missing' && raw.diagnostics.sources.bing.state === 'timeout');
  ok('nota timeout onesta', /timeout/.test(S.externalNote(raw.diagnostics)));

  ok('aggregato Exa fuori', S.isStayListing({title:'Molfetta B&B',url:'https://exa.ai/library/places?q=Molfetta',description:'B&B Molfetta'},'Molfetta','Italia')===false);
  ok('rating Airbnb scala 5', S.stayRatingInfo('4.98 out of 5').ratingScale===5 && S.stayRatingInfo('4.98 out of 5').rating10===9.96);
  ok('rating Booking scala 10', S.stayRatingInfo('valutazione 8,7/10').rating10===8.7);
  ok('servizi negazione contraria', S.amenityState('animali non ammessi','animali')==='contrary' && S.hasAmenities('animali non ammessi',['animali'])===false);
  ok('servizi assenza ignota', S.amenityState('B&B Roma','wifi')==='unknown');
  r = await S.searchStays(q({city:'Roma',checkIn:'2027-02-31',checkOut:'2027-03-02'}), {fetchItems: async () => []});
  ok('data impossibile 400 logico', !!r.error);
  r = await S.searchStays(q({city:'Roma',budgetMin:'200',budgetMax:'100'}), {fetchItems: async () => []});
  ok('budget invertito errore', !!r.error);
  const fs=require('fs');const appSrc=fs.readFileSync('app.js','utf8'),idx=fs.readFileSync('index.html','utf8');
  ok('publicListing no contatti privati', appSrc.includes('contactEmail, contactPhone, whatsapp, visitExternalUrl, warnings, moderation'));
  ok('visit external solo confermata', appSrc.includes("v.status === 'confermata' ? (v.externalUrl"));
  ok('no onclick URL esterno', !idx.includes("toggleFav(\\''+esc(x.url)") && idx.includes('data-om-fav') && idx.includes('data-om-detail'));
  // HTTP locale: admin diagnostics protetto, stays zero con alternative, health senza segreti
  const port = 18765;
  const child = spawn(process.execPath, ['server.js'], {cwd: __dirname, env: {...process.env, PORT:String(port), OM_ADMIN_TOKEN:'test-admin-token',
    EXA_API_KEY:'', BRAVE_API_KEY:'', TAVILY_API_KEY:''}, stdio:'ignore'});
  try {
    let up = false;
    for (let i=0;i<50 && !up;i++) { try { const x=await fetch(`http://127.0.0.1:${port}/api/health`); up=x.ok; } catch(e){} if(!up) await new Promise(r=>setTimeout(r,100)); }
    ok('server locale up', up);
    let res = await fetch(`http://127.0.0.1:${port}/api/admin/diagnostics`);
    ok('admin diagnostics 401 senza token', res.status === 401);
    res = await fetch(`http://127.0.0.1:${port}/api/admin/diagnostics`, {headers:{'x-om-admin':'test-admin-token'}});
    const diag = await res.json();
    ok('admin diagnostics 200 con token', res.status === 200 && diag.sources && diag.sources.bing && !JSON.stringify(diag).includes('test-admin-token'));
    res = await fetch(`http://127.0.0.1:${port}/api/stays?city=Roma&country=Italia&budgetMin=10&budgetMax=20`);
    const stays = await res.json();
    ok('HTTP stays campi audit', 'alternatives' in stays && 'budgetMin' in stays && stays.diagnostics && stays.diagnostics.summary);
  } finally { child.kill(); }
  console.log(`\ntest-master-audit: ${passed} passati, ${failed} falliti`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
