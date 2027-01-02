// Test Fase 1 OM: dettaglio/mappa/filtri/ricerche salvate/pulizia profonda.
// Server locale isolato, dati temporanei, nessuna email reale.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const s = require('./server.js');
const app = require('./app.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('OK  ', name); } else { fail++; console.log('FAIL', name, extra == null ? '' : JSON.stringify(extra)); } };
const eq = (name, got, want) => ok(name + ' => ' + JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want), got);
const has = (name, text, needle) => eq(name + ' contiene', String(text).includes(needle), true);
const hasNot = (name, text, needle) => eq(name + ' senza', String(text).toLowerCase().includes(String(needle).toLowerCase()), false);

// --- Pulizia profonda testi residui live Milano ---
let t = s.cleanListingText('Trilocale via ludovico il moro 139, Milano € 369.000 tua. NotaInserisci una nota, la vedrai solo tu Confronta e richiedi il mutuo Calcola la tua rata in 3 minuti CalcolaRichiedi il mutuo in app TIM WiFi Casa e TIMVISION. Balcone NotaAnnuncio aggiornato il 05/11/2026. Ampio trilocale con balcone.', { city: 'Milano', priceNum: 369000, title: 'Trilocale in via ludovico il moro 139' });
hasNot('glued NotaInserisci', t, 'NotaInserisci'); hasNot('UI mutuo', t, 'CalcolaRichiedi');
hasNot('UI TIM', t, 'TIM WiFi'); hasNot('frammento tua', t, 'tua');
has('contenuto vero conservato', t, 'Ampio trilocale con balcone');

t = s.cleanListingText('Trilocale via Raffaele Parravicini 1, Cascina dei Pomi, MilanoCascina dei PomiVia Raffaele Parravicini, 1 € 755.000. Descrizione dell’inserzionista Quadrilocale di pregio con terrazzo.', { city: 'Milano', priceNum: 755000, title: 'Trilocale via Raffaele Parravicini 1' });
hasNot('MilanoCascina incollato', t, 'MilanoCascina'); hasNot('duplicato indirizzo/prezzo', t, '755.000');
hasNot('Descrizione inserzionista', t, 'inserzionista'); has('testo vero', t, 'Quadrilocale di pregio');

t = s.cleanListingText('Negozio via ruggero di lauria 18, 70 m 2, Rif. annuncio TDUL-1877, Pubblicato da Agenzia X, Chiama 02 1234567, codice PAL3NV 13549463. Locale commerciale con vetrina.', { city: 'Milano' });
has('70 m 2 -> 70 mq', t, '70 mq'); has('via capitalizzata', t, 'via Ruggero');
hasNot('codice TDUL', t, 'TDUL'); hasNot('codice PAL3NV', t, 'PAL3NV');
hasNot('telefono trovacasa', t, '1234567'); hasNot('Pubblicato da', t, 'Pubblicato da');
hasNot('Rif annuncio', t, 'Rif.'); has('vetrina conservata', t, 'vetrina');

t = s.cleanListingText('e € 1.550.000 tua. Attico luminoso con terrazzo e ascensore, POSIZIONE: centrale.', {});
hasNot('inizio e prezzo tua', t, 'tua'); has('Posizione normale', t, 'Posizione: centrale');

eq('prezzo EUR con simbolo e separatore', s.priceFmt(485000, 'EUR'), '€ 485.000');
eq('prezzo USD simbolo', s.priceFmt(1200000, 'USD'), '$ 1.200.000');

// --- Filtri su dati presenti ---
const cards = [
  { title: 'Trilocale con ascensore', description: '2 bagni, terzo piano, balcone', bathsNum: 2, floorNum: 3, lat: 45.4642, lng: 9.19 },
  { title: 'Bilocale piano terra', description: '1 bagno, giardino', bathsNum: 1, floorNum: 0, lat: null, lng: null },
  { title: 'Attico', description: 'terrazzo, 3 bagni, quinto piano', bathsNum: 3, floorNum: 5, lat: 45.5, lng: 9.25 },
];
eq('filtro ascensore', s.filterSearchResults(cards, { feature: 'ascensore' }).length, 1);
eq('filtro bagni min 2', s.filterSearchResults(cards, { bathsMin: 2 }).length, 2);
eq('filtro piano terra', s.filterSearchResults(cards, { floor: 'terra' })[0].title, 'Bilocale piano terra');
eq('filtro piano alto', s.filterSearchResults(cards, { floor: 'alto' }).length, 2);
eq('bagni parse', s.bathsNum('Appartamento con 2 bagni e cucina'), 2);
eq('piano parse parola', s.floorNum('terzo piano con ascensore'), 3);
eq('piano terra parse', s.floorNum('piano terra con giardino'), 0);

// --- Mappa onesta: coordinate solo se fornite ---
const area = s.listingsInArea(cards, { lat: 45.4642, lng: 9.19 }, 5);
eq('area: dentro solo con coordinate vicine', area.inside.length, 1);
eq('area: senza coordinate dichiarati unknown', area.unknown.length, 1);
ok('distanza haversine plausibile', s.haversineKm({ lat: 45.4642, lng: 9.19 }, { lat: 45.5, lng: 9.25 }) > 5);
eq('geo JSON-LD', s.extractGeo('{"geo":{"latitude":45.4642,"longitude":9.19}}'), { lat: 45.4642, lng: 9.19 });
eq('geo assente = null, mai inventata', s.extractGeo('<html>niente</html>'), { lat: null, lng: null });

// --- Frontend Fase 1 presente ---
const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
has('dettaglio interno Scheda OM', index, 'omOpenDetail');
has('dettaglio Vai originale', index, 'Vai all’annuncio originale');
has('dettaglio fonte dichiarata', index, 'verifica prezzo, disponibilità');
has('mappa vicino a me', index, 'omNearMe');
has('mappa coordinate oneste', index, 'non inventa pin');
has('filtri caratteristica', index, 'omFeature');
has('salva ricerca dai risultati', index, 'omSaveSearch');
has('carica altri esistente', index, 'Mostra altri annunci');
has('confronto max 4 esistente', index, 'Puoi confrontare fino a 4 immobili');
has('cronologia esistente', index, 'omHistory');
has('lista ricerche salvate UI', omapp, 'Le mie ricerche salvate');
has('disattiva avvisi UI', omapp, 'Disattiva avvisi');

// --- Alert: frequenza/dedupe/calo prezzo/email onesta ---
eq('alert subito sempre dovuto', app.alertDue({ active: true, frequency: 'subito', lastAlertAt: new Date().toISOString() }), true);
eq('alert giornaliera in-app immediato (frequenza regola solo email)', app.alertDue({ active: true, frequency: 'giornaliera', lastAlertAt: new Date(Date.now() - 3600000).toISOString() }), true);
eq('alert settimanale dovuto dopo 8 giorni', app.alertDue({ active: true, frequency: 'settimanale', lastAlertAt: new Date(Date.now() - 8 * 86400000).toISOString() }), true);
eq('alert disattivato mai', app.alertDue({ active: false, frequency: 'subito', lastAlertAt: null }), false);

function sessionFrom(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get('set-cookie')||''];const cookie=sc.map(x=>String(x).split(';')[0]).filter(Boolean).join('; ');return cookie?{cookie,csrf:j.csrfToken||'',setCookie:sc.join('\n')}:null;}
async function req(base, method, p, body, token) {
  const r = await fetch(base + p, { method, headers: Object.assign({ 'content-type': 'application/json', origin: base }, token ? { cookie: token.cookie, 'x-om-csrf': token.csrf } : {}), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const j=await r.json().catch(()=>({})); return { status:r.status,j,session:sessionFrom(r,j) };
}
const listing = (title, price) => ({
  operation: 'vendita', type: 'Appartamento', title,
  description: 'Descrizione di prova abbastanza lunga per la scheda annuncio OM locale Fase 1.',
  price, currency: 'EUR', city: 'Milano', zone: 'Navigli', country: 'Italia',
  sqm: 90, rooms: 3, bathrooms: 2, photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true,
});

(async () => {
  const port = 3341, base = 'http://127.0.0.1:' + port;
  const dataFile = path.join(os.tmpdir(), 'om-fase1-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '', OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_EMAIL_FROM: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    let health = null;
    for (let i = 0; i < 50 && !health; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) health = {ok:(await r.text())==='ok'}; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    eq('server locale health', health && health.ok, true);
    const home = await fetch(base + '/');
    eq('home HTTP 200', home.status, 200);
    has('home dettaglio Fase1', await home.text(), 'omOpenDetail');

    const seller = await req(base, 'POST', '/api/auth/register', { name: 'Venditore Prova', email: 'venditore.fase1@example.it', password: 'password-prova-1', role: 'privato', consent: true });
    const buyer = await req(base, 'POST', '/api/auth/register', { name: 'Compratore Prova', email: 'compratore.fase1@example.it', password: 'password-prova-2', role: 'visitatore', consent: true });
    ok('account prova creati locale cookie HttpOnly', seller.session && buyer.session && !seller.j.token && !buyer.j.token, [seller.status, buyer.status]);

    const prof = await req(base, 'POST', '/api/search-profiles', { operation: 'vendita', city: 'Milano', zone: 'Navigli', budgetMax: 300000, roomsMin: 3, frequency: 'giornaliera', channel: 'email', consent: true }, buyer.session);
    eq('ricerca salvata creata', prof.status, 201);
    const profId = prof.j.profile.id;

    const l1 = await req(base, 'POST', '/api/listings', listing('Trilocale Navigli Fase1 uno', 250000), seller.session);
    eq('annuncio 1 pubblicato locale', l1.status, 201);
    let notifs = (await req(base, 'GET', '/api/notifications', null, buyer.session)).j.notifications;
    eq('primo alert creato', notifs.filter(n => /^match/.test(n.kind)).length, 1);
    has('email non attiva dichiarata, nessun finto invio', notifs[0].delivery, 'nessuna email inviata');

    const l2 = await req(base, 'POST', '/api/listings', listing('Trilocale Navigli Fase1 due', 240000), seller.session);
    eq('annuncio 2 pubblicato locale', l2.status, 201);
    notifs = (await req(base, 'GET', '/api/notifications', null, buyer.session)).j.notifications;
    eq('frequenza giornaliera: secondo alert in-app immediato, email in digest', notifs.filter(n => /^match/.test(n.kind)).length, 2);
    let profiles = (await req(base, 'GET', '/api/search-profiles', null, buyer.session)).j.profiles;
    eq('pendingAlerts zero: in-app consegnati subito', profiles[0].pendingAlerts, 0);

    const patch = await req(base, 'PATCH', '/api/search-profiles/' + profId, { frequency: 'subito', channel: 'app' }, buyer.session);
    eq('PATCH frequenza/canale', [patch.j.profile.frequency, patch.j.profile.channel], ['subito', 'app']);

    const drop = await req(base, 'PATCH', '/api/listings/' + l1.j.listing.id, { price: 230000 }, seller.session);
    eq('calo prezzo salvato', drop.status, 200);
    notifs = (await req(base, 'GET', '/api/notifications', null, buyer.session)).j.notifications;
    eq('alert calo prezzo creato', notifs.filter(n => n.kind === 'match-price-drop').length, 1);

    await req(base, 'PATCH', '/api/listings/' + l1.j.listing.id, { price: 230000 }, seller.session);
    notifs = (await req(base, 'GET', '/api/notifications', null, buyer.session)).j.notifications;
    eq('stesso prezzo: nessun doppione', notifs.filter(n => n.kind === 'match-price-drop').length, 1);

    const off = await req(base, 'PATCH', '/api/search-profiles/' + profId, { active: false }, buyer.session);
    eq('disattivazione avvisi', off.j.profile.active, false);
    const del = await req(base, 'DELETE', '/api/search-profiles/' + profId, null, buyer.session);
    eq('eliminazione ricerca salvata', del.status, 200);
    profiles = (await req(base, 'GET', '/api/search-profiles', null, buyer.session)).j.profiles;
    eq('lista ricerche vuota dopo elimina', profiles.length, 0);
  } finally {
    child.kill();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
