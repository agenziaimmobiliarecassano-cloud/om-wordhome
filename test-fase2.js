// Test Fase 2 OM: Ricerca AI, Mutui, Prezzi, Agenzie, Valutazione/OMI,
// Vendi/Investi richieste + difetti residui Fase1. Locale, nessuna email reale.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const s = require('./server.js');
const ai = require('./ai.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('OK  ', name); } else { fail++; console.log('FAIL', name, extra == null ? '' : JSON.stringify(extra)); } };
const eq = (name, got, want) => ok(name + ' => ' + JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want), got);
const has = (name, text, needle) => eq(name + ' contiene', String(text).includes(needle), true);
const hasNot = (name, text, needle) => eq(name + ' senza', String(text).toLowerCase().includes(String(needle).toLowerCase()), false);
const CC = { milano: 'Italia', roma: 'Italia', berlino: 'Germania', parigi: 'Francia', madrid: 'Spagna', londra: 'Regno Unito' };

// --- Ricerca AI multilingua + chiarimento ---
let d = ai.parseAI('Trilocale a Milano, massimo 300.000, con balcone e ascensore, 90 mq, 2 bagni', CC);
eq('AI IT città/modo', [d.city, d.mode, d.roomsMin, d.budgetMax, d.sqmMin, d.bathsMin], ['Milano', 'sale', 3, 300000, 90, 2]);
eq('AI IT features', d.features, ['balcone', 'ascensore']);
eq('AI IT no chiarimento', d.needsClarification, false);
d = ai.parseAI('Looking for a 2 bedroom apartment in London to rent, up to 2500, with balcony', CC);
eq('AI EN', [d.city, d.mode, d.roomsMin, d.budgetMax, d.language], ['Londra', 'rent', 2, 2500, 'en']);
d = ai.parseAI('Busco piso en Madrid para alquilar, 3 habitaciones, hasta 1500, con terraza', CC);
eq('AI ES', [d.city, d.mode, d.roomsMin, d.budgetMax, d.language], ['Madrid', 'rent', 3, 1500, 'es']);
has('AI ES terrazzo', d.features.join(','), 'terrazzo');
d = ai.parseAI("Je cherche un appartement a Paris, 2 pieces, jusqu a 400000, avec ascenseur et balcon", CC);
eq('AI FR', [d.city, d.roomsMin, d.budgetMax, d.language], ['Parigi', 2, 400000, 'fr']);
d = ai.parseAI('Ich suche eine Wohnung in Berlin zu mieten, 3 Zimmer, maximal 1500, mit Balkon und Aufzug, 80 Quadratmeter, 2 Badezimmer', CC);
eq('AI DE', [d.city, d.mode, d.roomsMin, d.budgetMax, d.sqmMin, d.bathsMin, d.language], ['Berlino', 'rent', 3, 1500, 80, 2, 'de']);
eq('AI DE features', d.features, ['balcone', 'ascensore']);
d = ai.parseAI('casa bella', CC);
eq('AI chiarimento senza città/criteri', d.needsClarification, true);
has('AI chiarimento domanda', d.clarification, 'In quale città');
d = ai.parseAI('Milano', CC);
eq('AI chiarimento solo città', d.needsClarification, true);

// --- Mutuo: calcolo verificato a mano ---
const m = ai.mortgage({ amount: 160000, annualRatePct: 3.5, years: 25, fees: 2000 });
ok('mutuo rata ~801', Math.abs(m.monthly - 801.03) < 1, m.monthly);
eq('mutuo mesi', m.months, 300);
ok('mutuo interessi coerenti', m.totalInterest > 70000 && m.totalInterest < 85000, m.totalInterest);
eq('mutuo costo totale = pagato+spese', m.totalCost, m.totalPaid + 2000);
has('mutuo tasso non banca', m.rateSource, 'non è un tasso di banca');
const c = ai.purchaseCostsIT({ price: 200000, primaCasa: true });
eq('costi registro prima casa 2%', c.registro, 4000);
eq('costi totale dichiarato', c.totaleCosti, 4000 + 50 + 50 + 3000 + 6000);
has('costi nota stima', c.note, 'Stima indicativa');

// --- Prezzi da annunci raccolti, nessun inventato ---
eq('groupNum 5583', s.groupNum(5583), '5.583');
eq('groupNum 485000', s.groupNum(485000), '485.000');
const stats = s.priceStats([
  { priceNum: 300000, sqmNum: 60, currency: 'EUR', source: 'a.it' },
  { priceNum: 400000, sqmNum: 80, currency: 'EUR', source: 'b.it' },
  { priceNum: 500000, sqmNum: 100, currency: 'EUR', source: 'a.it' },
  { priceNum: 900000, sqmNum: 100, currency: 'USD', source: 'c.com' },
], { currency: 'EUR' });
eq('priceStats base EUR', stats.count, 3);
eq('priceStats mediano €/mq', stats.medianEurMq, 5000);
has('priceStats non OMI', stats.note, 'non dato ufficiale OMI');
ok('priceStats data presente', !!stats.generatedAt);
eq('priceStats vuoto onesto', s.priceStats([], { currency: 'EUR' }).count, 0);

// --- Difetti residui testi ---
eq('titolo 58mq + suffisso WikiCasa', s.cleanListingTitle('Trilocale 58mq a Milano - WikiCasa'), 'Trilocale 58 mq a Milano');
eq('titolo suffisso TrovaCasa', s.cleanListingTitle('Bilocale a Milano | TrovaCasa.it'), 'Bilocale a Milano');
let t = s.cleanListingTitle('Sale Apartment Milan. 3-room flat in via Novara 98. Good condition, third floor, with balcony, ref. 128601822');
has('titolo inglese tradotto', t, 'Appartamento Milano');
has('titolo inglese locali', t, '3 locali');
hasNot('titolo inglese sale', t, 'Sale');
hasNot('titolo inglese ref', t, 'ref');
t = s.cleanListingTitle('Bilocale luminoso in zona Navigli con balcone e cantina ristruttur…');
hasNot('titolo troncato parola spezzata', t, 'ristruttur');
has('titolo troncato ellissi onesta', t, '…');
t = s.cleanListingText('Tour Foto Planimetria Agenzie Pubblica annuncio 3 95 1 3 2 Appartamento luminoso con balcone. 1/22 foto', {});
eq('descrizione scraping pulita', t, 'Appartamento luminoso con balcone.');
t = s.cleanListingText('Virtual tour - Foto - Planimetria. Trilocale con terrazzo e cantina.', {});
hasNot('menu tour/foto/planimetria', t, 'Planimetria');
has('contenuto vero resta', t, 'Trilocale con terrazzo');

// --- Frontend Fase2 + residui ---
const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
has('conteggio titolo aggiornabile', index, 'omResultsTitle');
has('conteggio filtrati su totali', index, 'filtrati su');
has('mappa usa filtrati', index, 'window.OMFILTERED||window.OMRES');
has('mappa refresh su filtri', index, 'window.omRenderMap()');
has('mappa titoli completi title', index, 'esc(x.title)');
has('mediano simbolo valuta', index, 'curSym(domCur)');
has('fmtNum separatore', index, "replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.')");
has('bagno singolare card', index, "n===1?'bagno':'bagni'");
has('confronta compatto', index, '.compareLbl{display:inline-flex;gap:6px');
has('AI filtri modificabili', index, 'aiApply');
has('AI chiarimento UI', index, 'Mi serve un chiarimento');
has('AI voce lingua selezionata', index, "langs[localStorage.getItem('omLang')");
has('AI features applicate', index, "run(city,d.country,mode,type,budget,rooms,sqm,'',features)");
has('mutuo anticipo', index, 'mDown');
has('mutuo tasso esempio', index, 'solo un esempio modificabile, non un tasso di banca');
has('mutuo consulenza precompilata', index, 'mortAsk');
has('prezzi zona', index, 'prZone2');
has('prezzi data/numerosità', index, 'annunci raccolti');
has('prezzi non OMI', index, 'Non è un dato ufficiale OMI');
has('valutazione senza dati ufficiali OMI', index, 'non utilizza ancora i dati ufficiali OMI dell’Agenzia delle Entrate');
hasNot('valutazione niente promessa OMI integrata', index, 'con controllo OMI Agenzia delle Entrate?');
has('investi richiesta precompilata', index, 'invAsk');
has('modulo obiettivo/dati', index, 'svDetails');
has('agenzie scheda annunci', omapp, 'listingItems');
has('agenzie vuoto onesto', omapp, 'Ancora nessuna agenzia registrata');
has('richieste area personale', omapp, 'Le mie richieste OM');
has('richieste delivery onesta UI', omapp, 'emailDelivery');

function sessionFrom(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get('set-cookie')||''];const cookie=sc.map(x=>String(x).split(';')[0]).filter(Boolean).join('; ');return cookie?{cookie,csrf:j.csrfToken||'',setCookie:sc.join('\n')}:null;}
async function req(base, method, p, body, token) {
  const r = await fetch(base + p, { method, headers: Object.assign({ 'content-type': 'application/json', origin: base }, token ? { cookie: token.cookie, 'x-om-csrf': token.csrf } : {}), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const j=await r.json().catch(()=>({})); return { status:r.status,j,session:sessionFrom(r,j) };
}

(async () => {
  const port = 3342, base = 'http://127.0.0.1:' + port;
  const dataFile = path.join(os.tmpdir(), 'om-fase2-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '', OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_EMAIL_FROM: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    let health = null;
    for (let i = 0; i < 50 && !health; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) health = {ok:(await r.text())==='ok'}; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    eq('server locale health', health && health.ok, true);
    const home = await fetch(base + '/');
    eq('home HTTP 200', home.status, 200);
    has('home Fase2 AI', await home.text(), 'aiApply');

    const aiRes = await req(base, 'GET', '/api/ai-parse?q=' + encodeURIComponent('Ich suche eine Wohnung in Berlin, 3 Zimmer, maximal 1500, mit Balkon'));
    eq('endpoint AI DE', [aiRes.j.city, aiRes.j.roomsMin, aiRes.j.language], ['Berlino', 3, 'de']);
    const mort = await req(base, 'GET', '/api/mortgage?amount=160000&rate=3.5&years=25&fees=2000');
    ok('endpoint mutuo rata', Math.abs(mort.j.monthly - 801.03) < 1, mort.j.monthly);
    has('endpoint mutuo tasso onesto', mort.j.rateSource, 'non è un tasso di banca');

    const agency = await req(base, 'POST', '/api/auth/register', { name: 'Agente Prova', email: 'agenzia.fase2@example.it', password: 'password-prova-1', role: 'agenzia', agencyName: 'Agenzia Prova OM', consent: true });
    ok('account agenzia locale cookie HttpOnly', !!agency.session && !agency.j.token, agency.status);
    let agencies = (await req(base, 'GET', '/api/agencies')).j.agencies;
    eq('agenzia da account anche senza annunci', agencies.length, 1);
    eq('agenzia 0 annunci onesto', agencies[0].listings, 0);

    const listing = await req(base, 'POST', '/api/listings', {
      operation: 'vendita', type: 'Appartamento', title: 'Trilocale Agenzia Fase2 Milano',
      description: 'Descrizione di prova abbastanza lunga per la scheda annuncio OM locale Fase 2.',
      price: 300000, currency: 'EUR', city: 'Milano', zone: 'Navigli', country: 'Italia',
      sqm: 90, rooms: 3, bathrooms: 1, photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true,
    }, agency.session);
    eq('annuncio agenzia pubblicato locale', listing.status, 201);
    agencies = (await req(base, 'GET', '/api/agencies')).j.agencies;
    eq('scheda agenzia con annuncio', [agencies[0].listings, agencies[0].listingItems.length], [1, 1]);
    eq('scheda agenzia niente ownerId', 'ownerId' in agencies[0].listingItems[0], false);

    const buyer = await req(base, 'POST', '/api/auth/register', { name: 'Cliente Prova', email: 'cliente.fase2@example.it', password: 'password-prova-2', role: 'visitatore', consent: true });
    const sell = await req(base, 'POST', '/api/service-requests', { service: 'vendi', name: 'Cliente Prova', email: 'cliente.fase2@example.it', city: 'Milano', country: 'Italia', message: 'Trilocale 90 mq Navigli, stato buono, tempi 3 mesi. Voglio vendere con OM.', consent: true }, buyer.session);
    eq('richiesta vendi salvata', sell.status, 201);
    has('richiesta email fallback onesto', sell.j.request.emailDelivery, 'nessuna email inviata');
    const inv = await req(base, 'POST', '/api/service-requests', { service: 'investimenti', name: 'Cliente Prova', email: 'cliente.fase2@example.it', city: 'Milano', message: 'Budget 200000, rendimento cercato 5%, cerco immobili da investimento.', consent: true }, buyer.session);
    eq('richiesta investi salvata', inv.status, 201);
    const mine = await req(base, 'GET', '/api/service-requests', null, buyer.session);
    eq('richieste in area personale API', mine.j.requests.length, 2);
    const anon = await req(base, 'GET', '/api/service-requests');
    eq('richieste anonimo rifiutato', anon.status, 401);
  } finally {
    child.kill();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
