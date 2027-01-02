// OMHOME parte B 2027-01-02: regressioni HEAD, autocomplete fallback,
// falso San Severo, rooms titolo, agencies profilo, count, dedupe dominio.
// Unit su moduli reali + server spawnato con provider geo stub in errore.
'use strict';
const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process'); const { Readable } = require('stream');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x).slice(0, 400)); } };
const S = require('./server.js'); const APP = S.APP; const GEO = require('./geo.js');
const PAD = 'x'.repeat(140);

// --- 4 rooms: priorita titolo ---
ok('rooms live 3 locali titolo, conflitti desc -> 3', S.roomsInfo('Vendita Appartamento Molfetta. 3 locali in via La Marmora. ' + PAD + ' 2 camere, 5 locali').n === 3);
ok('rooms titolo 5 + trilocale desc -> 5', S.roomsInfo('Appartamento 5 locali a Molfetta ' + PAD + ' trilocale, 3 locali').n === 5);
ok('rooms trilocale titolo -> 3', S.roomsInfo('Trilocale a Molfetta ' + PAD + ' 5 locali, 2 locali').n === 3);
ok('rooms due valori in titolo -> 0', S.roomsInfo('Appartamento 3 locali 5 locali a Molfetta').n === 0);
ok('rooms conflitto solo desc -> 0', S.roomsInfo('Appartamento in vendita ' + PAD + ' 2 locali oppure 5 locali').n === 0);
ok('rooms tre locali lettere -> 3', S.roomsInfo('Casa tre locali a Molfetta ' + PAD + ' 5 locali').n === 3);
ok('rooms locali: 3 -> 3', S.roomsInfo('Appartamento Molfetta locali: 3 ' + PAD + ' 5 locali').n === 3);
ok('rooms trilocale + 1 locali concatenato -> 3', S.roomsNum('Trilocale in vendita Milano 135 mq 1 locali') === 3);
ok('rooms villa 7 locali + monolocale -> 7', S.roomsNum('Villa Milano 266 mq 7 locali con dependance monolocale') === 7);
ok('rooms espliciti in conflitto -> 0', S.roomsNum('Villa 266 mq 1 locali 7 locali') === 0);
ok('rooms 3,5 vani invariato', S.roomsInfo('Appartamento 3,5 vani via Monte di Pieta Milano').n === 3.5);

// --- 3 falso San Severo / strip via-citta ---
ok('cityMatch Via Molfetta San Severo non confermata', S.cityMatchState({ title: 'Appartamento in VIA MOLFETTA 59, San Severo (FG)', description: '' }, 'Molfetta') === 'non dichiarata');
ok('cityMatch slug via-molfetta non confermata', S.cityMatchState({ title: 'vendita san-severo via-molfetta-59 appartamento', description: '' }, 'Molfetta') === 'non dichiarata');
ok('cityMatch Via Molfetta a Molfetta confermata', S.cityMatchState({ title: 'Bilocale in Via Molfetta 10, Molfetta', description: '' }, 'Molfetta') === 'confermata');
ok('cityMatch London Road Brighton non Londra', S.cityMatchState({ title: 'Flat in London Road, Brighton', description: '' }, 'Londra') === 'non dichiarata');
ok('isListing San Severo Via Molfetta fuori da Molfetta', S.isListing({ title: 'Appartamento in VIA MOLFETTA 59, San Severo (FG) 3 locali 90 mq', url: 'https://example.it/annuncio/san-severo/via-molfetta-59', description: 'Appartamento 3 locali 90 mq in vendita a San Severo, Italia' }, 'Molfetta', 'Italia', {}) === false);
ok('isListing Molfetta vero resta', S.isListing({ title: 'Trilocale in Via Paradiso 58, Molfetta 3 locali 90 mq', url: 'https://example.it/annuncio/molfetta/via-paradiso-58', description: 'Trilocale 3 locali 90 mq in vendita a Molfetta, Italia' }, 'Molfetta', 'Italia', {}) === true);

// --- 3/5 applySearchFilters: esterni senza city forzata ---
{
  const out = S.applySearchFilters({ city: 'Molfetta', country: 'Italia', zone: 'Centro', note: '', results: [
    { title: 'Esterno senza citta dichiarata', url: 'https://example.it/a1', priceNum: 100000, currency: 'EUR', source: 'example.it' },
    { title: 'OM vero', url: '/annuncio/x', omListingId: 'x', city: 'Molfetta', country: 'Italia', zone: 'Centro', priceNum: 120000, currency: 'EUR', source: 'OM' },
  ] }, {});
  const ext = out.results.find(r => !r.omListingId), om = out.results.find(r => r.omListingId);
  ok('esterno city/country/zone non forzate, searchedCity etichettata', ext && ext.city === '' && ext.country === '' && ext.zone === '' && ext.searchedCity === 'Molfetta' && ext.searchedZone === 'Centro' && !ext.region && !ext.province, ext);
  ok('OM invariato city/country', om && om.city === 'Molfetta' && om.country === 'Italia', om);
}

// --- 7 dedupe dominio canonico ---
ok('registrableDomain gabetti', S.registrableDomain('app-production.gabetti.it') === 'gabetti.it');
ok('registrableDomain rightmove co.uk', S.registrableDomain('www.rightmove.co.uk') === 'rightmove.co.uk');
{
  const d = S.dedupeSearchResults([
    { title: 'Trilocale via Roma Molfetta', url: 'https://app-production.gabetti.it/a/1', priceNum: 100000, sourceDomain: 'app-production.gabetti.it', description: 'x'.repeat(300), image: 'i' },
    { title: 'Trilocale via Roma Molfetta', url: 'https://www.gabetti.it/a/2', priceNum: 100000, sourceDomain: 'www.gabetti.it', description: 'y' },
  ]);
  ok('dedupe stesso dominio canonico una fonte', d.length === 1 && d[0].sourceDomain === 'gabetti.it' && d[0].alsoSources.length === 0, d);
}

// --- 2 geo fallback locale ---
{
  const fb = GEO.localCityFallback('Molfetta', 'it');
  ok('fallback Molfetta no coordinate/paese inventati', fb.length === 1 && fb[0].name === 'Molfetta' && fb[0].lat === null && fb[0].country === '' && fb[0].fallback === true && GEO.sanitizeGeoInput({ geo: { cityId: fb[0].id } }).cityId === fb[0].id, fb);
  const lon = GEO.localCityFallback('lon', 'it');
  ok('fallback lon Londra prima, alias una sola voce', lon[0].name === 'Londra' && lon.filter(x => x.id === 'om-local:londra').length === 1, lon);
  const london = GEO.localCityFallback('london', 'en');
  ok('fallback london en London', london.length === 1 && london[0].name === 'London', london);
  const abu = GEO.localCityFallback('abu', 'it');
  ok('fallback Abu Dhabi display/id', abu.length === 1 && abu[0].name === 'Abu Dhabi' && abu[0].id === 'om-local:abu dhabi', abu);
  const capo = GEO.localCityFallback('cape', 'en');
  ok('fallback Cape Town display en', capo.length === 1 && capo[0].name === 'Cape Town', capo);
  ok('fallback senza match vuoto', GEO.localCityFallback('zzzz', 'it').length === 0);
}

// --- 5/6 agencies + count via moduli reali ---
(async () => {
  APP._reset();
  APP._store().users.push({ id: 'u1', role: 'privato', roles: ['privato', 'agenzia'], agencyName: 'Agenzia Prova Parte B' });
  const call = async (method, p) => {
    const req = Readable.from([]); req.method = method;
    req.headers = { 'content-type': 'application/json', host: '127.0.0.1' };
    req.socket = { remoteAddress: '127.0.0.1' };
    let status = 0, text = '';
    const res = { writeHead(c) { status = c; }, end(t) { text = t || ''; } };
    await APP.handle(req, res, new URL('http://x' + p));
    return { status, j: JSON.parse(text || '{}') };
  };
  const ag = await call('GET', '/api/agencies');
  const g = (ag.j.agencies || [])[0];
  ok('agencies ruolo da roles[] + profileComplete/missing', ag.status === 200 && g && g.agencyName === 'Agenzia Prova Parte B' && g.profileComplete === false && JSON.stringify(g.missing) === '["city","country","listings"]', ag.j);
  ok('agencies nota profilo in completamento', /profilo in completamento: nessun annuncio pubblicato ancora/.test(ag.j.note || ''), ag.j.note);

  APP._reset();
  const seller = { id: 's1', role: 'privato', name: 'Prova' };
  for (let i = 0; i < 3; i++) {
    const L = APP.validateListing({ operation: 'vendita', title: 'Trilocale prova ' + i + ' Molfetta', description: 'Trilocale luminoso con balcone e cucina abitabile, descrizione completa di prova.', city: 'Molfetta', country: 'Italia', price: 100000 + i * 1000, sqm: 90, rooms: 3, photos: [], status: 'pubblicato', truthful: true, privacyRead: true, consent: true }, seller).listing;
    APP._store().listings.push(L);
  }
  const lc = APP.searchListings({ city: 'Molfetta', limit: 2, offset: 0 });
  ok('listings count=total returned=pagina hasMore alias', lc.count === 3 && lc.total === 3 && lc.returned === 2 && lc.hasMore === true && lc.results === lc.listings && lc.omCount === 3 && lc.externalCount === 0, { count: lc.count, total: lc.total, returned: lc.returned, hasMore: lc.hasMore });

  // --- 2 provider retry/4xx/negative-cache con fetch stub ---
  let calls = 0;
  GEO._setFetch(async () => { calls++; return calls === 1 ? { ok: false, status: 503 } : { ok: true, status: 200, json: async () => ({ features: [] }) }; });
  let r = await GEO.searchCities('Molfetta', 'it');
  ok('provider 5xx retry poi vuoto -> fallback catalogo', calls === 2 && r.provider === 'photon+om-local' && r.results[0].name === 'Molfetta', { calls, r });
  calls = 0;
  GEO._setFetch(async () => { calls++; return { ok: false, status: 400 }; });
  r = await GEO.searchCities('Milano', 'it');
  ok('provider 4xx nessun retry -> fallback', calls === 1 && r.results[0].name === 'Milano', { calls, r });
  // negative-cache: subito dopo un fallimento, nessuna nuova chiamata
  calls = 0;
  GEO._setFetch(async () => { calls++; throw new Error('ECONNRESET'); });
  r = await GEO.searchCities('Roma', 'it'); // 2 tentativi (retry rete) poi fallback
  const callsAfterFail = calls;
  r = await GEO.searchCities('Napoli', 'it');
  ok('negative-cache 60s: fallback immediato senza chiamare provider', callsAfterFail === 2 && calls === callsAfterFail && r.results[0].name === 'Napoli', { callsAfterFail, calls, r });
  GEO._setFetch(null);

  // --- 1 HEAD su server reale spawnato, provider geo in errore ---
  const dataFile = path.join(os.tmpdir(), 'om-parte-b-' + Date.now() + '.json');
  const port = 3399, base = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', OM_GEO_PROVIDER_URL: 'http://127.0.0.1:9', OM_GEO_MIN_INTERVAL_MS: '0', EXA_API_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    let up = false;
    for (let i = 0; i < 60; i++) { try { const h = await fetch(base + '/api/health'); if (h.ok) { up = true; break; } } catch (e) {} await new Promise(res => setTimeout(res, 200)); }
    ok('server parte B avviato', up);
    for (const p of ['/', '/sponsor', '/proprietari', '/en', '/fr', '/primi-operatori']) {
      const head = await fetch(base + p, { method: 'HEAD', redirect: 'manual' });
      const body = await head.text();
      const get = await fetch(base + p, { redirect: 'manual' });
      await get.text();
      ok('HEAD ' + p + ' = GET status, body vuoto', head.status === get.status && head.status < 400 && body === '', { head: head.status, get: get.status });
    }
    const nf = await fetch(base + '/pagina-che-non-esiste-parte-b', { method: 'HEAD' });
    ok('HEAD inesistente 404', nf.status === 404, nf.status);
    const apiHead = await fetch(base + '/api/agencies', { method: 'HEAD' });
    ok('HEAD /api/agencies non convertita (handler GET-only)', apiHead.status !== 200, apiHead.status);
    const ac = await (await fetch(base + '/api/geo/cities?q=Molfetta&lang=it')).json();
    ok('autocomplete provider giu -> fallback catalogo OM dichiarato', ac.provider === 'photon+om-local' && ac.results[0] && ac.results[0].name === 'Molfetta' && ac.results[0].fallback === true && /catalogo OM/.test(ac.error || ''), ac);
    const agHttp = await (await fetch(base + '/api/agencies')).json();
    ok('/api/agencies HTTP risponde con note', Array.isArray(agHttp.agencies) && typeof agHttp.note === 'string', agHttp);
    const li = await (await fetch(base + '/api/listings?city=Molfetta&limit=2')).json();
    ok('/api/listings count=total returned=pagina', li.count === li.total && li.returned === (li.listings || []).length && Array.isArray(li.results), { count: li.count, total: li.total, returned: li.returned });
  } finally {
    child.kill('SIGTERM');
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }

  console.log('\nTOTALE PASS ' + pass + '/' + (pass + fail) + (fail ? ' FAIL ' + fail : ''));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST', e); process.exit(1); });
