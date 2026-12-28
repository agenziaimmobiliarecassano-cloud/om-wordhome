// Test Fase 6 P3 + collaudo finale locale OM.
// Solo locale/fixtures: nessun push/deploy/email reale/pagamento, nessun dato live inventato.
const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process');
const AI = require('./ai.js'); const APP = require('./app.js'); const SRV = require('./server.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x).slice(0, 400)); } };
const eq = (n, g, w) => ok(n + ' => ' + JSON.stringify(w), JSON.stringify(g) === JSON.stringify(w), g);
const has = (n, t, needle) => eq(n + ' contiene', String(t).includes(needle), true);
const lacks = (n, t, needle) => eq(n + ' non contiene', String(t).includes(needle), false);

const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
const server = fs.readFileSync(__dirname + '/server.js', 'utf8');

// ---------- Difetti Fase 5 corretti ----------
has('cookie messaggio tecnici distinto', index, 'accetti solo cookie/memoria tecnici');
has('cookie messaggio rifiuto distinto', index, 'rifiuti i cookie non tecnici');
has('cookie conferma visibile aria-live', index, 'id="cookieChoiceMsg" aria-live="polite"');
has('EN Investi nav/tab', index, "Investi:'Invest','📈 Investi':'📈 Invest'");
has('EN tab Compra', index, "'🏠 Compra':'🏠 Buy'");
has('EN tab Affitta', index, "'🔑 Affitta':'🔑 Rent'");
has('EN footer tag', index, "footerTag:'International real estate portal");
has('footer data-i18n invest', index, 'data-i18n="footerInvest"');
has('AI filtro stretto dichiarato', index, 'Filtro caratteristiche stretto');
has('AI tutte caratteristiche', index, 'OMFEATURES.every');
has('AI scheda confermate', index, 'caratteristiche confermate nella scheda');
lacks('AI niente solo prima caratteristica', index, 'featSel.value=first');
const fsUnknown = AI.featureState({ title: 'Bilocale luminoso', description: 'Soggiorno e cucina abitabile.' }, ['balcone']);
eq('balcone ignoto non confermato', fsUnknown, { confirmed: [], unknown: ['balcone'] });
const fsKnown = AI.featureState({ title: 'Trilocale con balcone', description: 'Balconata abitabile.' }, ['balcone']);
eq('balcone confermato', fsKnown.confirmed, ['balcone']);
const expl = AI.explainMatch({ title: 'Bilocale', description: 'Luminoso', priceNum: 200000, roomsNum: 2, sqmNum: 60 },
  { features: ['balcone'], budgetMax: 250000, roomsMin: 2, sqmMin: 50 });
ok('explain unknown separato', expl.unknown.includes('balcone') && !expl.no.includes('balcone'), expl);

// ---------- Assistente azioni sicure multilingua ----------
const aSearch = AI.assistantReply('Trilocale a Milano con balcone, massimo 300.000', SRV.CITY_COUNTRY);
eq('assistente ricerca intent', aSearch.intent, 'search');
eq('assistente ricerca filtri citta', aSearch.filters.city, 'Milano');
eq('assistente ricerca non conferma', aSearch.requiresConfirm, false);
const aEn = AI.assistantReply('Looking for a 2 bedrooms apartment in Milan with balcony up to 300000', SRV.CITY_COUNTRY);
eq('assistente EN lingua', aEn.language, 'en'); ok('assistente EN filtri', aEn.filters && aEn.filters.features.includes('balcone'), aEn);
const aEs = AI.assistantReply('Busco piso en Madrid con terraza hasta 250000', SRV.CITY_COUNTRY);
eq('assistente ES lingua', aEs.language, 'es');
const aFr = AI.assistantReply('Je cherche un appartement à Paris avec balcon', SRV.CITY_COUNTRY);
eq('assistente FR lingua', aFr.language, 'fr');
const aDe = AI.assistantReply('Ich suche eine Wohnung in Berlin mit Balkon', SRV.CITY_COUNTRY);
eq('assistente DE lingua', aDe.language, 'de');
const aMort = AI.assistantReply('Mutuo 200000 al 3% per 20 anni');
eq('assistente mutuo intent', aMort.intent, 'mortgage');
ok('assistente mutuo rata', aMort.mortgage && Math.abs(aMort.mortgage.monthly - 1109.2) < 0.01, aMort.mortgage);
const aPub = AI.assistantReply('Voglio pubblicare casa mia');
eq('assistente pubblica conferma', aPub.requiresConfirm, true);
const aSave = AI.assistantReply('Salva questa ricerca');
eq('assistente salva conferma', aSave.requiresConfirm, true);
const aSend = AI.assistantReply('Invia un messaggio all’agenzia');
eq('assistente invia conferma', aSend.requiresConfirm, true);
has('assistente UI conferma richiesta', index, 'Conferma richiesta:');

// AI frasi 4 lingue (parse)
[['Trilocale a Milano con balcone, massimo 300.000', 'Milano', 'balcone'],
 ['2 bedrooms apartment in London with terrace up to 500000', 'Londra', 'terrazzo'],
 ['Piso en Madrid con terraza hasta 250000', 'Madrid', 'terrazzo'],
 ['Appartement à Paris avec balcon', 'Parigi', 'balcone'],
 ['Wohnung in Berlin mit Balkon bis 300000', 'Berlino', 'balcone']].forEach(([q, city, feat]) => {
  const d = AI.parseAI(q, SRV.CITY_COUNTRY);
  eq('AI frase citta ' + city, d.city, city);
  ok('AI frase caratteristica ' + feat + ' ' + city, d.features.includes(feat), d);
});

// Mutuo caso verificato a mano: 200.000, 3% annuo, 20 anni -> 1.109,20/mese
const mort = AI.mortgage({ amount: 200000, annualRatePct: 3, years: 20, fees: 0 });
eq('mutuo mano rata', mort.monthly, 1109.2);
eq('mutuo mano rate', mort.months, 240);

// ---------- Collaudo: ricerche città campione con fixture ----------
ok('fixture search export', typeof SRV.filterSearchResults === 'function' || typeof SRV.rankSearchResults === 'function');
const fixture = [
  { title: 'Trilocale Milano con balcone', url: 'https://example.it/1', description: 'Milano, balcone, 90 mq', priceNum: 300000, sqmNum: 90, roomsNum: 3, image: 'x.jpg', lat: 45.4642, lng: 9.19 },
  { title: 'Bilocale Milano luminoso', url: 'https://example.it/2', description: 'Milano, soggiorno luminoso', priceNum: 220000, sqmNum: 60, roomsNum: 2, image: '', lat: 45.47, lng: 9.20 },
  { title: 'Villa Roma con giardino', url: 'https://example.it/3', description: 'Roma, giardino', priceNum: 800000, sqmNum: 200, roomsNum: 6, image: 'y.jpg', lat: 41.9028, lng: 12.4964 },
];
if (typeof SRV.listingsInArea === 'function') {
  const area = SRV.listingsInArea(fixture, { lat: 45.4642, lng: 9.19 }, 5);
  ok('mappa area solo Milano', area.inside.length === 2 && area.inside.every(x => /Milano/.test(x.title)), area.inside.map(x => x.title));
  eq('mappa area ignoti nessuno fixture', area.unknown.length, 0);
  const dist = SRV.haversineKm({ lat: 45.4642, lng: 9.19 }, { lat: 41.9028, lng: 12.4964 });
  ok('mappa distanza Milano-Roma ~477km', dist > 450 && dist < 500, dist);
} else { ok('mappa area export presente', false); }

// Pulsanti principali non muti: static scan id/handler
['menuBtn', 'btnCreaAccount', 'btnAccedi', 'searchForm', 'aiForm', 'aiVoice', 'asstBtn', 'cookieTechnical', 'cookieReject', 'omContactForm']
  .forEach(id => has('pulsante/form ' + id, index, 'id="' + id + '"'));
['omOpenPublish', 'omOpenSell', 'omShowBnb', 'omShowInvest', 'omShowValuta', 'omShowMutuo']
  .forEach(fn => has('handler ' + fn, index + omapp, fn));
const buttons = [...index.matchAll(/<button\b[^>]*>/g)].map(m => m[0]);
ok('pulsanti statici presenti', buttons.length >= 25, buttons.length);
const deadButtons = buttons.filter(b => !/id=|onclick=|type="submit"|data-|aria-selected/.test(b)); // tab .tabs button: handler in JS querySelectorAll('.tabs button')
eq('pulsanti senza id/handler/submit', deadButtons.length, 0);

// Accessibilità base
has('skip link', index, 'class="skipLink"');
has('focus visible', index, ':focus-visible');
has('main landmark', index, '<main id="main"');
has('aria live cookie', index, 'aria-live="polite"');
ok('img con alt', (index.match(/<img [^>]*alt=/g) || []).length >= 8);
has('label for js', index, 'label.htmlFor=input.id');
has('lang selector label', index, 'aria-label="Lingua / Language"');

(async () => {
  // ---------- Server locale completo ----------
  const port = 3346, base = 'http://127.0.0.1:' + port;
  const dataFile = path.join(os.tmpdir(), 'om-fase6-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '',
    OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_PUBLIC_URL: base,
    TAVILY_API_KEY: '', BRAVE_API_KEY: '', EXA_API_KEY: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  function sessionFrom(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get('set-cookie')||''];const cookie=sc.map(x=>String(x).split(';')[0]).filter(Boolean).join('; ');return cookie?{cookie,csrf:j.csrfToken||'',setCookie:sc.join('\n')}:null;}
const call = async (method, pth, body, token) => {
    const r = await fetch(base + pth, { method, headers: { 'content-type': 'application/json', origin: base, ...(token ? { cookie: token.cookie, 'x-om-csrf': token.csrf } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, j, session: sessionFrom(r,j) };
  };
  try {
    let health = null;
    for (let i = 0; i < 50 && !health; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) health = {ok:(await r.text())==='ok'}; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    eq('server health', health && health.ok, true);
    eq('home 200', (await fetch(base + '/')).status, 200);
    eq('citta milano 200', (await fetch(base + '/citta/milano')).status, 200);

    // Account owner host/agenzia + buyer + cohost
    const reg = async (name, email, role) => {
      const r = await call('POST', '/api/auth/register', { name, email, password: 'password-locale-6', role, consent: true, agencyName: role === 'agenzia' ? 'OM Test Agency' : '' });
      eq('register ' + email, r.status, 201);
      const l = await call('POST', '/api/auth/login', { email, password: 'password-locale-6' });
      eq('login ' + email, l.status, 200);
      return l.session;
    };
    const ownerTok = await reg('Owner Fase6', 'owner6@example.it', 'host');
    const buyerTok = await reg('Buyer Fase6', 'buyer6@example.it', 'visitatore');
    const cohostTok = await reg('Cohost Fase6', 'cohost6@example.it', 'privato');
    const otherTok = await reg('Other Fase6', 'other6@example.it', 'privato');

    // Pubblicazione soggiorno con tour360 + visita remota; link invalidi rifiutati
    const listingBody = { operation: 'soggiorno', type: 'Appartamento', title: 'Casa vacanza Milano Navigli tour 360',
      description: 'Soggiorno luminoso ai Navigli con balcone, wifi e cucina completa per ospiti OM.',
      price: 120, currency: 'EUR', city: 'Milano', zone: 'Navigli', country: 'Italia', sqm: 80, rooms: 3, bedrooms: 2, bathrooms: 1,
      features: ['balcone', 'wifi'], cin: 'IT01234567890', maxGuests: 4, beds: 2, cleaningFee: 30, touristTaxPerPersonNight: 2,
      tour360Url: 'https://example.com/tour360/milano', remoteVisit: true, visitExternalUrl: 'https://example.com/stanza-video-om',
      contactEmail: 'owner6@example.it', truthful: true, privacyRead: true, marketingConsent: false, consent: true };
    const pub = await call('POST', '/api/listings', listingBody, ownerTok);
    eq('pubblica soggiorno 201', pub.status, 201);
    const L = pub.j.listing;
    eq('tour360 salvato', L.tour360Url, 'https://example.com/tour360/milano');
    eq('visita remota attiva', L.remoteVisit, true);
    const badTour = await call('POST', '/api/listings', { ...listingBody, title: 'Altro soggiorno Milano tour invalido', tour360Url: 'http://non-sicuro.example/tour' }, ownerTok);
    eq('tour360 http rifiutato', badTour.status, 400);
    const pubPage = await fetch(base + '/annuncio/' + L.id);
    eq('pagina annuncio 200', pubPage.status, 200);
    has('pagina annuncio tour360', await pubPage.text(), 'Tour virtuale 360 fornito');

    // Ricerca salvata + alert compatibile / non compatibile
    const prof = await call('POST', '/api/search-profiles', { operation: 'soggiorno', city: 'Milano', budgetMax: 200, roomsMin: 2, frequency: 'subito', channel: 'app', consent: true }, buyerTok);
    eq('ricerca salvata 201', prof.status, 201);
    ok('alert match esistente', prof.j.matchesFound >= 1, prof.j);
    const notif = await call('GET', '/api/notifications', null, buyerTok);
    ok('notifica alert presente', notif.j.notifications.length >= 1, notif.j);
    const profNo = await call('POST', '/api/search-profiles', { operation: 'vendita', city: 'Osaka', budgetMax: 1000, frequency: 'subito', channel: 'app', consent: true }, buyerTok);
    eq('ricerca non compatibile 0 match', profNo.j.matchesFound, 0);

    // Soggiorno richiesta -> conferma -> messaggi -> recensione
    const inD = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const outD = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
    const bk = await call('POST', '/api/bookings', { listingId: L.id, checkIn: inD, checkOut: outD, guests: 2, name: 'Buyer Fase6', email: 'buyer6@example.it' }, buyerTok);
    eq('prenotazione richiesta 201', bk.status, 201);
    const bkConfirm = await call('PATCH', '/api/bookings/' + bk.j.booking.id, { status: 'confermata' }, ownerTok);
    eq('prenotazione confermata', bkConfirm.j.booking.status, 'confermata');
    const msg = await call('POST', '/api/messages', { listingId: L.id, text: 'Buongiorno, confermate check-in nel pomeriggio?' }, buyerTok);
    eq('messaggio interno 201', msg.status, 201);
    // MASTER360 P4-6: prima del checkout la recensione è rifiutata
    const rev = await call('POST', '/api/reviews', { bookingId: bk.j.booking.id, stars: 5, text: 'Soggiorno ottimo, casa pulita e host preciso.' }, buyerTok);
    eq('recensione prima checkout 400', rev.status, 400);

    // Visita a distanza: richiesta, pagina codice, conferma con link, accesso negato senza codice
    const when = new Date(Date.now() + 2 * 86400000).toISOString();
    const vis = await call('POST', '/api/visits', { listingId: L.id, scheduledAt: when, durationMin: 30, participants: ['Buyer Fase6', 'buyer6@example.it'], note: 'Vedere balcone' }, buyerTok);
    eq('visita richiesta 201', vis.status, 201);
    ok('visita codice OM-V', /^OM-V-/.test(vis.j.visit.code), vis.j.visit);
    has('visita roomPath', vis.j.visit.roomPath, '/visita/');
    const visPage = await fetch(base + vis.j.visit.roomPath);
    eq('pagina visita codice 200', visPage.status, 200);
    const visText = await visPage.text();
    has('pagina visita istruzioni', visText, 'Come funziona');
    has('pagina visita tour', visText, 'tour virtuale 360');
    eq('pagina visita senza codice 403', (await fetch(base + '/visita/' + vis.j.visit.id)).status, 403);
    const visBadConfirm = await call('PATCH', '/api/visits/' + vis.j.visit.id, { status: 'confermata' }, buyerTok);
    eq('richiedente non conferma', visBadConfirm.status, 403);
    const visConfirm = await call('PATCH', '/api/visits/' + vis.j.visit.id, { status: 'confermata', externalUrl: 'https://example.com/stanza-confermata' }, ownerTok);
    eq('visita confermata owner', visConfirm.j.visit.status, 'confermata');
    const visGet = await call('GET', '/api/visits/' + vis.j.visit.id + '?code=' + new URLSearchParams(vis.j.visit.roomPath.split('?')[1]).get('code'));
    eq('visita get codice 200', visGet.status, 200);
    eq('visita link dopo conferma', visGet.j.visit.externalUrl, 'https://example.com/stanza-confermata');
    const visPast = await call('POST', '/api/visits', { listingId: L.id, scheduledAt: new Date(Date.now() - 86400000).toISOString() }, buyerTok);
    eq('visita passata rifiutata', visPast.status, 400);

    // Squadra: invito fallback email, accept email giusta, permessi edit/calendar/bookings, revoca
    const inv = await call('POST', '/api/team/invites', { email: 'cohost6@example.it', role: 'cohost', listingId: L.id }, ownerTok);
    eq('invito squadra 201', inv.status, 201);
    has('invito fallback email onesto', inv.j.note, 'nessuna email è stata inviata');
    ok('invito acceptPath', /^\/\?team=/.test(inv.j.acceptPath), inv.j);
    const invToken = inv.j.acceptPath.split('team=')[1];
    const wrongAccept = await call('POST', '/api/team/accept', { token: invToken }, otherTok);
    eq('accept email sbagliata 403', wrongAccept.status, 403);
    const accept = await call('POST', '/api/team/accept', { token: invToken }, cohostTok);
    eq('accept cohost 200', accept.status, 200);
    eq('cohost permessi', accept.j.invite.permissions, ['view', 'edit', 'calendar', 'bookings', 'visits']);
    const shared = await call('GET', '/api/my/listings', null, cohostTok);
    ok('annuncio condiviso visibile', (shared.j.shared || []).some(x => x.id === L.id), shared.j);
    const editShared = await call('PATCH', '/api/listings/' + L.id, { title: 'Casa vacanza Milano Navigli tour 360 aggiornata' }, cohostTok);
    eq('cohost modifica 200', editShared.status, 200);
    eq('owner preservato dopo edit cohost', editShared.j.listing.ownerName, 'Owner Fase6');
    const calShared = await call('PATCH', '/api/listings/' + L.id + '/calendar', { blockedDates: [{ from: inD, to: outD }] }, cohostTok);
    eq('cohost calendario 200', calShared.status, 200);
    const bk2 = await call('POST', '/api/bookings', { listingId: L.id, checkIn: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
      checkOut: new Date(Date.now() + 22 * 86400000).toISOString().slice(0, 10), guests: 2, name: 'Buyer Fase6', email: 'buyer6@example.it' }, buyerTok);
    const bkCohost = await call('PATCH', '/api/bookings/' + bk2.j.booking.id, { status: 'confermata' }, cohostTok);
    eq('cohost conferma prenotazione', bkCohost.j.booking && bkCohost.j.booking.status, 'confermata');
    const noPerm = await call('PATCH', '/api/listings/' + L.id, { title: 'Titolo non autorizzato lungo' }, otherTok);
    eq('estraneo modifica 404', noPerm.status, 404);
    const revoke = await call('DELETE', '/api/team/invites/' + inv.j.invite.id, null, ownerTok);
    eq('revoca squadra 200', revoke.status, 200);
    const afterRevoke = await call('PATCH', '/api/listings/' + L.id, { title: 'Casa vacanza Milano Navigli tour 360 revocata' }, cohostTok);
    eq('dopo revoca modifica negata', afterRevoke.status, 404);

    // Assistente endpoint + AI parse endpoint
    const asst = await fetch(base + '/api/assistant?q=' + encodeURIComponent('Trilocale a Milano con balcone massimo 300000'));
    const asstJ = await asst.json();
    eq('assistant endpoint intent', asstJ.intent, 'search');
    const aiParse = await (await fetch(base + '/api/ai-parse?q=' + encodeURIComponent('Bilocale a Roma con ascensore'))).json();
    eq('ai-parse citta', aiParse.city, 'Roma');

    // Export include visite/squadra
    const exp = await call('GET', '/api/me/export', null, ownerTok);
    ok('export visite', (exp.j.visits || []).length >= 1, exp.j.visits);
    ok('export squadra', (exp.j.teamInvites || []).length >= 1, exp.j.teamInvites);
  } finally {
    child.kill('SIGTERM');
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
