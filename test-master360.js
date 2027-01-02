// MASTER360 Priorità 1 B&B: fallback fonti, cache, isStayListing, budget
// italiano, tassonomia tipi, UX, diagnostics. Solo locale, fetch stubbato:
// nessuna API reale, nessun risultato inventato.
const fs = require('fs');
const SRV = require('./server.js');
const APP = require('./app.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x).slice(0, 500)); } };
const eq = (n, g, w) => ok(n + ' => ' + JSON.stringify(w), JSON.stringify(g) === JSON.stringify(w), g);
const has = (n, t, needle) => eq(n + ' contiene', String(t).includes(needle), true);
const lacks = (n, t, needle) => eq(n + ' non contiene', String(t).includes(needle), false);
const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

// ---------- budget italiano server+app ----------
eq('parse 1.200', SRV.parseItalianAmount('1.200'), 1200);
eq('parse 1.200,50', SRV.parseItalianAmount('1.200,50'), 1200.5);
eq('parse 1.200.000', SRV.parseItalianAmount('1.200.000'), 1200000);
eq('parse 1.2 decimale', SRV.parseItalianAmount('1.2'), 1.2);
eq('parse 120.50 decimale', SRV.parseItalianAmount('120.50'), 120.5);
eq('parse € 1.200', SRV.parseItalianAmount('€ 1.200'), 1200);
eq('parse app 1.200', APP.parseItalianAmount('1.200'), 1200);
const filtered = SRV.applySearchFilters(
  { results: [{ priceNum: 250000, currency: 'EUR' }, { priceNum: 350000, currency: 'EUR' }], currency: 'EUR', note: '' },
  { budgetMax: '300.000' });
eq('applySearchFilters budget 300.000', filtered.count, 1);
eq('applySearchFilters budget parsato', filtered.filters.budgetMax, 300000);

// ---------- isStayListing: singolo portale / centro generico / categorie ----------
const stay = (title, url, description) => ({ title, url, description: description || '' });
eq('airbnb rooms senza città highlight', SRV.isStayListing(
  stay('Loft luminoso con terrazzo', 'https://www.airbnb.it/rooms/12345678', 'Soggiorno confortevole, wifi veloce, € 90 / notte.'), 'Milano', 'Italia'), false);
eq('airbnb categoria /s/ fuori', SRV.isStayListing(
  stay('Soggiorni a Milano', 'https://www.airbnb.it/s/Milano/homes', 'Case vacanza a Milano'), 'Milano', 'Italia'), false);
eq('booking hotel/it senza città', SRV.isStayListing(
  stay('Hotel Aurora', 'https://www.booking.com/hotel/it/aurora.html', 'Camere con colazione, € 110 / notte.'), 'Milano', 'Italia'), false);
eq('booking hotel/es destinazione Italia fuori', SRV.isStayListing(
  stay('Hotel Aurora', 'https://www.booking.com/hotel/es/aurora.html', 'Camere con colazione.'), 'Milano', 'Italia'), false);
eq('booking altra città in titolo fuori', SRV.isStayListing(
  stay('B&B a Roma centro storico', 'https://www.booking.com/hotel/it/bb-roma.html', 'Bed and breakfast accogliente.'), 'Milano', 'Italia'), false);
eq('vrbo singolo senza città', SRV.isStayListing(
  stay('Casa con giardino', 'https://www.vrbo.com/p1234567', 'Vacation rental, ospita 6 ospiti.'), 'Milano', 'Italia'), false);
eq('guida fuori anche su portale', SRV.isStayListing(
  stay('Milano travel guide: things to do', 'https://www.tripadvisor.it/Hotel_Review-g187849-d123-Reviews-Milano.html', 'Guida di viaggio Milano'), 'Milano', 'Italia'), false);
eq('zona generica Centro non prova Milano', SRV.isStayListing(
  stay('B&B Centro accogliente', 'https://www.bb-centro.example.it/struttura/1', 'Bed and breakfast in centro, camere confortevoli.'), 'Milano', 'Italia'), false);
eq('zona specifica Navigli prova Milano', SRV.isStayListing(
  stay('B&B Navigli accogliente', 'https://www.bb-navigli.example.it/struttura/1', 'Bed and breakfast sui Navigli, camere confortevoli.'), 'Milano', 'Italia'), true);
eq('isGenericZone Centro', SRV.isGenericZone('Centro'), true);
eq('isGenericZone Navigli', SRV.isGenericZone('Navigli'), false);

// ---------- fetch stub ----------
const savedEnv = { ...process.env };
const resp = (status, json, text) => ({ ok: status >= 200 && status < 300, status, json: async () => json || {}, text: async () => text || '' });
const exaItem = (title, url, summary) => ({ title, url, summary: summary || '', highlights: [], text: summary || '', image: 'https://img.example.it/foto.jpg' });
const validStay = exaItem('B&B Milano Navigli', 'https://www.booking.com/hotel/it/bb-milano-navigli.html',
  'Bed and breakfast a Milano sui Navigli, wifi, € 90 / notte, ospita 4 ospiti, valutazione 8,7. 1 km dal centro.');
const categoryStay = exaItem('Bed and breakfast a Milano', 'https://www.booking.com/searchresults.it.html?ss=Milano', 'Elenco soggiorni a Milano');
function stubFetch(routes, calls) {
  return async (url, opts) => {
    const u = String(url);
    calls.push({ url: u, body: opts && opts.body ? JSON.parse(opts.body) : null });
    if (u.includes('api.exa.ai')) return routes.exa();
    if (u.includes('api.search.brave.com')) return routes.brave();
    if (u.includes('bing.com')) return routes.bing();
    if (u.includes('api.tavily.com')) return routes.tavily();
    throw new Error('fetch non stubbato: ' + u);
  };
}
const rss = items => '<?xml version="1.0"?><rss><channel>' + items.map(i =>
  '<item><title>' + i.title + '</title><link>' + i.url + '</link><description>' + (i.description || '') + '</description></item>').join('') + '</channel></rss>';
const validator = it => SRV.isStayListing(it, 'Milano', 'Italia');

(async () => {
  // Exa empty -> Brave ok (prima: risposta vuota fermava il fallback)
  process.env.EXA_API_KEY = 'TEST-EXA-KEY'; process.env.BRAVE_API_KEY = 'TEST-BRAVE-KEY'; delete process.env.TAVILY_API_KEY;
  let calls = [];
  let items = await SRV.fetchExternalItems(['Milano b&b site:booking.com'], {
    includeDomains: true, validator,
    fetchImpl: stubFetch({
      exa: () => resp(200, { results: [] }),
      brave: () => resp(200, { web: { results: [{ title: validStay.title, url: validStay.url, description: validStay.summary }] } }),
      bing: () => resp(200, {}, rss([])), tavily: () => resp(200, { results: [] }),
    }, calls),
  });
  eq('exa empty -> brave usato', items.length, 1);
  eq('diag exa empty', items.diagnostics.sources.exa.state, 'empty');
  eq('diag brave ok', items.diagnostics.sources.brave.state, 'ok');
  eq('diag keptCount', items.diagnostics.keptCount, 1);
  ok('bing non chiamato se brave ok', !calls.some(c => c.url.includes('bing.com')), calls.map(c => c.url));
  const exaBody = calls.find(c => c.url.includes('api.exa.ai')).body;
  ok('exa lite contents text+highlights SENZA summary (summary=400 su lite)', !!(exaBody.contents.text && exaBody.contents.highlights && !('summary' in exaBody.contents)), exaBody.contents);
  eq('exa includeDomains', exaBody.includeDomains, ['booking.com']);
  lacks('chiavi mai in diagnostics', JSON.stringify(items.diagnostics), 'TEST-');
  eq('externalSource aggregato', SRV.externalSourceState(items.diagnostics), 'exa:empty,brave:ok');

  // REGRESSIONE live e1a56a7: Exa 400 -> retry payload minimo highlights
  calls = [];
  let exaAttempts = 0;
  items = await SRV.fetchExternalItems(['Milano b&b site:booking.com'], {
    includeDomains: true, validator,
    fetchImpl: stubFetch({
      exa: () => (++exaAttempts === 1 ? resp(400, { error: 'INVALID_REQUEST_BODY contents.summary unsupported on lite' }) : resp(200, { results: [validStay] })),
      brave: () => resp(200, { web: { results: [] } }),
      bing: () => resp(200, {}, rss([])), tavily: () => resp(200, { results: [] }),
    }, calls),
  });
  eq('exa 400 retry riuscito', items.diagnostics.sources.exa.state, 'ok');
  eq('exa tentativi 2', exaAttempts, 2);
  const exaBodies = calls.filter(c => c.url.includes('api.exa.ai')).map(c => c.body);
  ok('retry payload minimo solo highlights', !!(exaBodies[1] && exaBodies[1].contents.highlights && !exaBodies[1].contents.text && !('summary' in exaBodies[1].contents)), exaBodies[1]);
  ok('nessun payload con summary', exaBodies.every(b => !('summary' in b.contents)), exaBodies);

  // Bing RSS generico identico su piu query: raw dedupato, non 80 copie
  delete process.env.BRAVE_API_KEY;
  const generic = [
    { title: 'Milan - Wikipedia', url: 'https://en.wikipedia.org/wiki/Milan', description: 'Milan city' },
    { title: 'Milano - Wikipedia', url: 'https://it.wikipedia.org/wiki/Milano', description: 'Milano citta' },
  ];
  items = await SRV.fetchExternalItems(['q1 Milano', 'q2 Milano', 'q3 Milano'], {
    validator,
    fetchImpl: stubFetch({
      exa: () => resp(200, { results: [] }),
      brave: () => resp(200, { web: { results: [] } }),
      bing: () => resp(200, {}, rss(generic)), tavily: () => resp(200, { results: [] }),
    }, []),
  });
  eq('bing raw dedupato 2 non 6', items.diagnostics.sources.bing.rawCount, 2);
  eq('bing generic filtered-zero', items.diagnostics.sources.bing.state, 'filtered-zero');

  // Singoli veri Bing non scartati dalla dedupe
  const singles = [
    { title: 'Trilocale in via Roma 10 a Milano', url: 'https://www.immobiliare.it/annunci/111/', description: 'Trilocale Milano via Roma 10, 90 mq, 3 locali, 450.000 euro', priceNum: 450000, roomsNum: 3, sqmNum: 90 },
    { title: 'Bilocale in via Po 5 a Milano', url: 'https://www.immobiliare.it/annunci/222/', description: 'Bilocale Milano via Po 5, 60 mq, 2 locali, 320.000 euro', priceNum: 320000, roomsNum: 2, sqmNum: 60 },
    { title: 'Trilocale in via Roma 10 a Milano', url: 'https://www.immobiliare.it/annunci/111/', description: 'copia', priceNum: 450000, roomsNum: 3, sqmNum: 90 },
  ];
  eq('dedupe tiene singoli veri diversi', SRV.dedupeSearchResults(singles).length, 2);
  process.env.BRAVE_API_KEY = 'TEST-BRAVE';

  // Exa filtered-zero -> Brave empty -> Bing+Tavily
  process.env.TAVILY_API_KEY = 'TEST-TAVILY-KEY';
  calls = [];
  items = await SRV.fetchExternalItems(['Milano b&b site:booking.com'], {
    includeDomains: true, validator,
    fetchImpl: stubFetch({
      exa: () => resp(200, { results: [categoryStay] }),
      brave: () => resp(200, { web: { results: [] } }),
      bing: () => resp(200, {}, rss([categoryStay])),
      tavily: () => resp(200, { results: [{ title: validStay.title, url: validStay.url, content: validStay.summary }] }),
    }, calls),
  });
  eq('diag exa filtered-zero', items.diagnostics.sources.exa.state, 'filtered-zero');
  eq('diag brave empty', items.diagnostics.sources.brave.state, 'empty');
  eq('diag bing filtered-zero', items.diagnostics.sources.bing.state, 'filtered-zero');
  eq('diag tavily ok', items.diagnostics.sources.tavily.state, 'ok');
  ok('tavily scheda valida presente', items.some(i => i.url === validStay.url), items.map(i => i.url));
  eq('rawCount aggregato', items.diagnostics.rawCount, 3);

  // Quota/auth/missing distinti + note
  delete process.env.TAVILY_API_KEY;
  items = await SRV.fetchExternalItems(['Milano b&b'], {
    validator,
    fetchImpl: stubFetch({
      exa: () => resp(429, {}), brave: () => resp(401, {}),
      bing: () => resp(200, {}, rss([categoryStay])), tavily: () => resp(200, {}),
    }, []),
  });
  eq('diag exa quota', items.diagnostics.sources.exa.state, 'quota');
  eq('diag brave auth', items.diagnostics.sources.brave.state, 'auth');
  eq('diag tavily missing', items.diagnostics.sources.tavily.state, 'missing');
  has('nota auth', SRV.externalNote(items.diagnostics), 'chiave di ricerca non valida');
  const quotaDiag = { sources: { exa: { state: 'quota' }, brave: { state: 'missing' }, bing: { state: 'quota' }, tavily: { state: 'missing' } } };
  has('nota quota/missing', SRV.externalNote(quotaDiag), 'crediti di ricerca esauriti');
  const fzDiag = { sources: { exa: { state: 'filtered-zero' }, bing: { state: 'filtered-zero' } } };
  has('nota filtered-zero', SRV.externalNote(fzDiag), 'nessuna scheda è risultata utilizzabile');

  // ---------- cache soggiorni: valida 6h, negativa 5min ----------
  APP._reset(); SRV._stayCache.clear(); SRV._searchCache.clear();
  delete process.env.BRAVE_API_KEY; delete process.env.TAVILY_API_KEY;
  const realFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async url => {
    fetchCalls++;
    if (String(url).includes('api.exa.ai')) return resp(200, { results: [validStay] });
    throw new Error('fetch inatteso ' + url);
  };
  const qMilano = () => new URLSearchParams({ city: 'Milano', checkIn: day(7), checkOut: day(9), adults: '2', children: '1' });
  let stays = await SRV.searchStays(qMilano());
  eq('stays esterni da exa', stays.externalCount, 1);
  eq('stays diagnostics raw/kept (5 query)', [stays.rawCount, stays.keptCount], [5, 1]);
  eq('stays duplicati in filterStats', stays.filterStats.duplicates, 4);
  eq('stays cache miss', stays.cache, 'miss');
  eq('stays adulti/bambini', [stays.adults, stays.children, stays.guests], [2, 1, 3]);
  has('portal Airbnb children', stays.portalLinks[0].url, 'children=1');
  has('portal Booking group_children', stays.portalLinks[1].url, 'group_children=1');
  const callsAfterFirst = fetchCalls;
  stays = await SRV.searchStays(qMilano());
  eq('stays cache hit', stays.cache, 'hit');
  eq('cache hit nessuna nuova fetch', fetchCalls, callsAfterFirst);

  // negativa: zero utilizzabili non resta 6h
  globalThis.fetch = async url => {
    fetchCalls++;
    if (String(url).includes('api.exa.ai')) return resp(200, { results: [categoryStay] });
    if (String(url).includes('bing.com')) return resp(200, {}, rss([]));
    throw new Error('fetch inatteso ' + url);
  };
  const qVerona = () => new URLSearchParams({ city: 'Verona', checkIn: day(7), checkOut: day(9), guests: '2' });
  stays = await SRV.searchStays(qVerona());
  eq('stays zero utilizzabili', stays.externalCount, 0);
  eq('diag exa filtered-zero in API', stays.diagnostics.sources.exa.state, 'filtered-zero');
  has('externalSource in API', stays.externalSource, 'exa:filtered-zero');
  const negCalls = fetchCalls;
  stays = await SRV.searchStays(qVerona());
  eq('cache negativa hit', stays.cache, 'negative-hit');
  eq('negativa nessuna nuova fetch entro 5min', fetchCalls, negCalls);
  const negEntry = [...SRV._stayCache.values()].find(e => e.negative);
  ok('entry negativa ttl breve filtered/empty', negEntry && negEntry.ttl === SRV.NEGATIVE_CACHE_SHORT_MS, negEntry && negEntry.ttl);
  negEntry.t -= SRV.NEGATIVE_CACHE_MS + 1000;
  stays = await SRV.searchStays(qVerona());
  ok('negativa scaduta rifà fetch', fetchCalls > negCalls, fetchCalls);

  // ---------- ricerca immobili: validator + diagnostics + cache ----------
  SRV._searchCache.clear();
  const listingItem = exaItem('Trilocale in via Roma 10 a Milano', 'https://www.immobiliare.it/annunci/12345678/',
    'Milano via Roma 10, 90 mq, 3 locali, prezzo 300.000 €, balcone e ascensore.');
  fetchCalls = 0;
  globalThis.fetch = async url => {
    fetchCalls++;
    if (String(url).includes('api.exa.ai')) return resp(200, { results: [listingItem] });
    throw new Error('fetch inatteso ' + url);
  };
  const searchQ = () => new URLSearchParams({ city: 'Milano', country: 'Italia', budgetMax: '1.200.000' });
  let found = await SRV.search(searchQ());
  eq('search immobili risultato', found.count, 1);
  eq('search diagnostics raw/kept (8 query)', [found.rawCount, found.keptCount], [8, 1]);
  has('search externalSource', found.externalSource, 'exa:ok');
  const searchCalls = fetchCalls;
  found = await SRV.search(searchQ());
  eq('search cache hit', found.cache, 'hit');
  eq('search cache nessuna fetch', fetchCalls, searchCalls);
  globalThis.fetch = realFetch;

  // ---------- budget soggiorni 1.200 + totale esterno ----------
  APP._reset();
  const extItems = [
    { title: 'B&B Milano Navigli', url: 'https://www.booking.com/hotel/it/bb1.html', description: 'Bed and breakfast a Milano, € 900 / notte, ospita 4 ospiti, valutazione 8,7, 1 km dal centro, wifi.', image: 'https://img.example.it/a.jpg' },
    { title: 'Hotel Milano Duomo', url: 'https://www.booking.com/hotel/it/h1.html', description: 'Hotel a Milano, € 1.300 / notte, ospita 2 ospiti.', image: 'https://img.example.it/b.jpg' },
    { title: 'Casa vacanza Milano Isola', url: 'https://www.airbnb.it/rooms/87654321', description: 'Casa vacanza a Milano, prezzo da verificare, ospita 5 ospiti.', image: 'https://img.example.it/c.jpg' },
  ];
  stays = await SRV.searchStays(new URLSearchParams({ city: 'Milano', budgetMax: '1.200', checkIn: day(7), checkOut: day(9), guests: '2' }),
    { fetchItems: async () => extItems });
  eq('budgetMax 1.200 parsato', stays.budgetMax, 1200);
  ok('900/notte dentro budget 1.200', stays.results.some(r => /Navigli/.test(r.title)), stays.results.map(r => r.title));
  ok('1300/notte fuori budget noto', !stays.results.some(r => /Duomo/.test(r.title)), stays.results.map(r => r.title));
  const nav = stays.results.find(r => /Navigli/.test(r.title));
  eq('totale esterno stimato 2 notti', nav.totalEstimate, 1800);
  has('totale esterno dichiarato stimato', nav.totalNote, 'Totale stimato');
  eq('distanza fonte', nav.distanceKm, 1);
  ok('budget stretto prezzo ignoto escluso', !stays.results.some(r => /Isola/.test(r.title)), stays.results.map(r => r.title));

  // sort rating/distanza: ignoti in fondo dichiarati; filtri rating/distanza
  stays = await SRV.searchStays(new URLSearchParams({ city: 'Milano', sort: 'rating-desc', checkIn: day(7), checkOut: day(9), guests: '2' }),
    { fetchItems: async () => extItems });
  eq('sort rating primo noto', stays.results[0].title, 'B&B Milano Navigli');
  ok('sort rating ignoti dichiarati', stays.filterStats.sortUnknown >= 1 && /in fondo/.test(stays.sortNote), stays.sortNote);
  stays = await SRV.searchStays(new URLSearchParams({ city: 'Milano', ratingMin: '9', distanceMaxKm: '0,5', guests: '2' }),
    { fetchItems: async () => extItems });
  ok('rating noto contrario fuori', !stays.results.some(r => /Navigli/.test(r.title)), stays.results.map(r => r.title));
  ok('rating ignoto mantenuto', stays.results.some(r => /Isola/.test(r.title)), stays.results.map(r => r.title));

  // ---------- tassonomia pubblicazione + CIN + match ricerca OM ----------
  const host = { id: 'u1', name: 'Host Prova', role: 'host', email: 'host@example.it' };
  const baseStay = { operation: 'soggiorno', title: 'Agriturismo prova tra gli ulivi', description: 'Struttura accogliente con camere luminose, colazione inclusa e giardino per gli ospiti.',
    price: '80', city: 'Molfetta', country: 'Italia', maxGuests: 4, truthful: true, privacyRead: true, marketingConsent: false, consent: true };
  let v = APP.validateListing({ ...baseStay, stayType: 'agriturismo', cin: 'IT01234567890' }, host);
  eq('publish agriturismo ok', v.error || v.listing.stayType, 'agriturismo');
  eq('publish type label', v.listing.type, 'Agriturismo');
  v = APP.validateListing({ ...baseStay, type: 'Villa', cin: 'IT01234567890' }, host);
  eq('publish legacy Villa -> villa', v.listing && v.listing.stayType, 'villa');
  v = APP.validateListing({ ...baseStay, type: 'Commerciale', cin: 'IT01234567890' }, host);
  ok('publish tipo non soggiorno rifiutato', !!v.error && /tipo di struttura/.test(v.error), v);
  v = APP.validateListing({ ...baseStay, stayType: 'bnb', country: 'Spagna', city: 'Madrid', cin: 'IT999' }, host);
  eq('estero senza CIN ok', v.error || 'ok', 'ok');
  eq('CIN non conservato estero', v.listing.cin, '');
  v = APP.validateListing({ ...baseStay, stayType: 'bnb' }, host);
  ok('Italia senza CIN rifiutato', !!v.error && /CIN/.test(v.error), v);
  APP._reset();
  const omStay = APP.validateListing({ ...baseStay, stayType: 'agriturismo', cin: 'IT01234567890', cleaningFee: 20, touristTaxPerPersonNight: 2 }, host).listing;
  APP._store().listings.push(omStay);
  stays = await SRV.searchStays(new URLSearchParams({ city: 'Molfetta', type: 'agriturismo', checkIn: day(7), checkOut: day(9), adults: '2', children: '0' }),
    { fetchItems: async () => [] });
  eq('ricerca OM match agriturismo', stays.omCount, 1);
  eq('totale OM vero', stays.results[0].totalPrice, 80 * 2 + 20 + 2 * 2 * 2);
  has('totale OM dichiarato', stays.results[0].totalNote, 'Totale OM');
  stays = await SRV.searchStays(new URLSearchParams({ city: 'Molfetta', type: 'hotel', guests: '2' }),
    { fetchItems: async () => [] });
  eq('ricerca OM tipo diverso fuori', stays.omCount, 0);
  eq('canonicalStayType bnb label', SRV.canonicalStayType('B&B'), 'bnb');
  eq('canonicalStayType ostello', SRV.canonicalStayType('Ostello'), 'hostel');

  // children nei parametri scheda singola
  const party = { adults: 2, children: 2 };
  has('airbnb children param', SRV.withStayParams('https://www.airbnb.it/rooms/123', day(7), day(9), 4, party), 'children=2');
  has('booking group_children param', SRV.withStayParams('https://www.booking.com/hotel/it/x.html', day(7), day(9), 4, party), 'group_children=2');
  has('vrbo children param', SRV.withStayParams('https://www.vrbo.com/p1234567', day(7), day(9), 4, party), 'children=2');
  has('expedia children param', SRV.withStayParams('https://www.expedia.it/hotel.h123', day(7), day(9), 4, party), 'children=2');

  // ---------- UX statica ----------
  has('chip usa validazione condivisa', omapp, "b.onclick = () => { $('stCity').value = c; runStaySearch(); }");
  has('validazione destinazione obbligatoria', omapp, 'Destinazione obbligatoria');
  has('errori vicino ai risultati', omapp, "if ($('omStays')) $('omStays').innerHTML = html;");
  lacks('submit non torna al pannello', omapp, "const bp=$('bnbPanel')");
  has('budget client italiano', omapp, 'parseItalianAmount(budget)');
  has('adulti/bambini separati client', omapp, "children: String(children)");
  has('tipo struttura publish', index, 'id="pbStayType"');
  ['bnb', 'appartamento', 'casa', 'hotel', 'agriturismo', 'hostel'].forEach(t =>
    has('opzione tipo ' + t, index, 'value="' + t + '"'));
  has('sort rating UI', index, 'value="rating-desc"');
  has('sort distanza UI', index, 'value="distance-asc"');
  has('destinazione required UI', index, 'Destinazione / città (obbligatoria)');
  has('CIN solo Italia UI', index, 'obbligatorio solo in Italia');
  has('budget ricerca principale italiano', index, 'omParseItalianAmount(budget)');


  // ---------- MASTER360 P2-3: filtri intervallo / ricerca OM / schede / pubblicazione ----------
  const ext = [
    { title: 'Trilocale Navigli', description: 'Balcone, classe energetica C, ristrutturato, arredato, 2 bagni, 3° piano', url: 'https://x.it/1', priceNum: 300000, currency: 'EUR', sqmNum: 90, roomsNum: 3, bathsNum: 2, floorNum: 3, energyClass: 'C', condition: 'ristrutturato', furnished: true, publishedAt: new Date(Date.now() - 2 * 86400000).toISOString(), source: 'x.it', eurMq: 3333 },
    { title: 'Bilocale Isola', description: 'Luminoso', url: 'https://x.it/2', priceNum: 200000, currency: 'EUR', sqmNum: 60, roomsNum: 2, bathsNum: null, floorNum: null, energyClass: '', condition: '', furnished: null, publishedAt: null, source: 'x.it', eurMq: 3333 },
    { title: 'Quadrilocale Brera', description: 'Classe energetica A2, nuovo, non arredato', url: '/annuncio/om1', priceNum: 600000, currency: 'EUR', sqmNum: 150, roomsNum: 4, bathsNum: 3, floorNum: 0, energyClass: 'A2', condition: 'nuovo', furnished: false, publishedAt: new Date().toISOString(), source: 'OM', eurMq: 4000, omListingId: 'om1', publisherType: 'costruttore' },
  ];
  let ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, {});
  eq('default OM first', ff.results[0].omListingId, 'om1');
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' },
    { priceMin: '250.000', priceMax: '650.000', sqmMin: 80, sqmMax: 160, roomsMin: 3, roomsMax: 4, bathsMin: 2, bathsMax: 3 });
  eq('intervalli prezzo/mq/vani/bagni', ff.count, 2);
  eq('unknown numerico escluso contato', ff.filters.excludedUnknown, 1);
  has('unknown dichiarato', ff.filters.unknownNote, 'esclusi perché un dato filtrato non è dichiarato');
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { floor: 'terra' });
  eq('piano terra dichiarato', ff.results.map(r => r.title), ['Quadrilocale Brera']);
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { floorMin: 2, floorMax: 5 });
  eq('piano intervallo', ff.results.map(r => r.title), ['Trilocale Navigli']);
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { energyClass: 'C' });
  eq('classe solo dichiarata', ff.results.map(r => r.title), ['Trilocale Navigli']);
  eq('classe ignota esclusa contata', ff.filters.excludedUnknown, 1);
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { condition: 'nuovo', furnished: '0' });
  eq('stato+non arredato dichiarati', ff.results.map(r => r.title), ['Quadrilocale Brera']);
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { furnished: '1' });
  eq('arredato dichiarato', ff.results.map(r => r.title), ['Trilocale Navigli']);
  ff = SRV.applySearchFilters({ results: ext, currency: 'EUR', note: '' }, { publishedWithinDays: 7 });
  eq('data pubblicazione OM 7gg', ff.count, 2);
  eq('data ignota esterna esclusa contata', ff.filters.excludedUnknown, 1);
  eq('sort prezzo asc', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'price-asc' }).results.map(r => r.priceNum), [200000, 300000, 600000]);
  eq('sort prezzo desc', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'price-desc' }).results.map(r => r.priceNum), [600000, 300000, 200000]);
  eq('sort mq desc', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'sqm-desc' }).results.map(r => r.sqmNum), [150, 90, 60]);
  eq('sort mq asc', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'sqm-asc' }).results.map(r => r.sqmNum), [60, 90, 150]);
  eq('sort data desc ignoti fondo', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'date-desc' }).results[2].title, 'Bilocale Isola');
  eq('sort eurMq asc', SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'eurMq-asc' }).results[2].title, 'Quadrilocale Brera');
  ff = SRV.applySearchFilters({ results: ext, note: '' }, { sort: 'price-asc', limit: 2, offset: 1 });
  eq('paginazione limit/offset', [ff.total, ff.returned, ff.results[0].priceNum, ff.hasMore], [3, 2, 300000, false]);
  eq('paginazione hasMore', SRV.applySearchFilters({ results: ext, note: '' }, { limit: 1, offset: 0 }).hasMore, true);
  eq('limit cap 100', SRV.applySearchFilters({ results: ext, note: '' }, { limit: 500 }).limit, 100);
  eq('extract classe', SRV.energyClassOfText('APE: B, luminoso'), 'B');
  eq('extract stato da ristrutturare', SRV.conditionOfText('Appartamento da ristrutturare'), 'da ristrutturare');
  eq('extract non arredato', SRV.furnishedOfText('Non arredato'), false);
  eq('extract arredato ignoto null', SRV.furnishedOfText('Luminoso con balcone'), null);

  // pubblicazione: 30 foto, publisherType, bozza incompleta, CIN
  APP._reset();
  const seller = { id: 'u-sell', name: 'Venditore Prova', role: 'privato', email: 'vend@example.it' };
  const photo = i => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0,0,18]),Buffer.from('JFIF\0synthetic!!'),Buffer.from([0xff,0xda,0,8,1,1,0,0,0x3f,0,i+1,0xff,0xd9])]).toString('base64');
  const baseSale = { operation: 'vendita', title: 'Trilocale con terrazzo a Milano', description: 'Descrizione completa e veritiera del trilocale con terrazzo, cucina abitabile e box.',
    price: 320000, city: 'Milano', zone: 'Navigli', country: 'Italia', sqm: 95, rooms: 3, bathrooms: 2, floor: '3',
    energyClass: 'c', condition: 'ristrutturato', furnished: true, publisherType: 'costruttore',
    photos: Array.from({ length: 30 }, (_, i) => photo(i)), truthful: true, privacyRead: true, marketingConsent: false, consent: true };
  v = APP.validateListing(baseSale, seller);
  eq('30 foto ok', v.listing && v.listing.photos.length, 30);
  eq('publisherType costruttore', v.listing.publisherType, 'costruttore');
  eq('classe normalizzata', v.listing.energyClass, 'C');
  eq('stato/arredato salvati', [v.listing.condition, v.listing.furnished], ['ristrutturato', true]);
  ok('scadenza 90 giorni', Math.abs(Date.parse(v.listing.expiresAt) - Date.parse(v.listing.publishedAt) - 90 * 86400000) < 5000, v.listing.expiresAt);
  eq('storico prezzo iniziale', v.listing.priceHistory.length, 1);
  v = APP.validateListing({ ...baseSale, photos: Array.from({ length: 31 }, (_, i) => photo(i)) }, seller);
  ok('31 foto rifiutate', /Massimo 30 foto/.test(v.error || ''), v);
  ['privato', 'agenzia', 'costruttore', 'host', 'investitore'].forEach(t =>
    eq('publisherType ' + t, APP.validateListing({ ...baseSale, photos: [], publisherType: t }, seller).listing.publisherType, t));
  eq('publisherType invalido fallback ruolo', APP.validateListing({ ...baseSale, photos: [], publisherType: 'xxx' }, seller).listing.publisherType, 'privato');
  v = APP.validateListing({ status: 'bozza', operation: 'vendita', title: 'Bozza' }, seller);
  eq('bozza incompleta salvabile', v.listing && v.listing.status, 'bozza');
  eq('bozza non pubblicata no scadenza', [v.listing.publishedAt, v.listing.expiresAt], [null, null]);
  v = APP.validateListing({ status: 'bozza', operation: 'soggiorno', city: 'Molfetta', country: 'Italia' }, host);
  eq('bozza soggiorno Italia senza CIN salvabile', v.listing && v.listing.status, 'bozza');
  v = APP.validateListing({ ...baseStay, stayType: 'bnb', status: 'pubblicato' }, host);
  ok('pubblicazione soggiorno Italia senza CIN rifiutata', /CIN/.test(v.error || ''), v);

  // ricerca OM server full-text + filtri + paginazione, bozza/scaduto fuori
  APP._reset();
  const mk = (patch) => { const L = APP.validateListing({ ...baseSale, photos: [], ...patch }, seller).listing; APP._store().listings.push(L); return L; };
  const L1 = mk({ title: 'Trilocale terrazzo Navigli', price: 320000 });
  const L2 = mk({ title: 'Bilocale luminoso Isola', description: 'Bilocale luminoso vicino alla metro, cucina a vista e balcone interno molto silenzioso.',
    price: 210000, sqm: 60, rooms: 2, bathrooms: 1, floor: '1', energyClass: '', condition: '', furnished: null, publisherType: 'privato', zone: 'Isola' });
  const Ldraft = mk({ status: 'bozza', title: 'Bozza terrazzo segreta' });
  const Lexp = mk({ title: 'Attico terrazzo scaduto', price: 500000 });
  Lexp.publishedAt = new Date(Date.now() - 100 * 86400000).toISOString();
  Lexp.expiresAt = new Date(Date.now() - 10 * 86400000).toISOString();
  let om = APP.searchListings({ city: 'Milano', q: 'terrazzo navigli' });
  eq('full-text OM token AND', om.listings.map(x => x.id), [L1.id]);
  om = APP.searchListings({ city: 'Milano' });
  eq('bozza+scaduto fuori ricerca OM', om.total, 2);
  om = APP.searchListings({ city: 'Milano', priceMin: '250.000', roomsMin: 3, energyClass: 'C', furnished: '1' });
  eq('filtri OM combinati', om.listings.map(x => x.id), [L1.id]);
  om = APP.searchListings({ city: 'Milano', energyClass: 'C' });
  eq('OM classe ignota esclusa contata', om.filters.excludedUnknown, 1);
  om = APP.searchListings({ city: 'Milano', sort: 'price-asc', limit: 1, offset: 1 });
  eq('OM paginazione count=totale returned=pagina', [om.total, om.count, om.returned, om.listings[0].id, om.hasMore], [2, 2, 1, L1.id, false]);
  om = APP.searchListings({ city: 'Milano', publisherType: 'costruttore' });
  eq('OM publisherType filtro', om.listings.map(x => x.id), [L1.id]);
  eq('simili OM stessa città', APP.similarListings(L1, 4).map(x => x.id), [L2.id]);

  // flusso HTTP via handle: bozza -> pubblica -> cambio prezzo -> duplica -> rinnova -> eventi
  APP._reset();
  const { Readable } = require('stream');
  const call = async (method, path, body, token) => {
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
    req.method = method; req.headers = {'content-type':'application/json',...(token ? { cookie: token, 'x-om-csrf': (String(token).match(/om_csrf=([^;]+)/)||[])[1]||'', host: '127.0.0.1' } : {})};
    req.socket = { remoteAddress: '127.0.0.1' };
    let status = 0, text = '', hdrs = {};
    const res = { writeHead(c, h) { status = c; hdrs = h || {}; }, end(t) { text = t || ''; } };
    await APP.handle(req, res, new URL('http://x' + path));
    const j = JSON.parse(text || '{}'); const sc = [].concat(hdrs['set-cookie'] || []).join(', ');
    if (sc) j.__cookie = sc.split(/,(?=\s*om_)/).map(x => x.trim().split(';')[0]).join('; ');
    return { status, j, headers: hdrs };
  };
  let r = await call('POST', '/api/auth/register', { name: 'Venditore Prova', email: 'vend2@example.it', password: 'password-prova-1', role: 'privato', consent: true });
  const tok = r.j.__cookie;
  ok('register per flusso P2-3', !!tok, r.j);
  r = await call('POST', '/api/listings', { status: 'bozza', operation: 'vendita', title: 'Bozza casa prova', privacyRead:true, marketingConsent:false }, tok);
  eq('bozza server creata', [r.status, r.j.listing.status], [201, 'bozza']);
  const draftId = r.j.listing.id;
  r = await call('GET', '/api/listings?city=Milano');
  eq('bozza non pubblica in lista', r.j.total, 0);
  r = await call('GET', '/api/listings/' + draftId);
  eq('bozza scheda pubblica 404', r.status, 404);
  r = await call('PATCH', '/api/listings/' + draftId, { ...baseSale, photos: [photo(1), photo(2)], status: 'pubblicato' }, tok);
  eq('bozza pubblicata', [r.status, r.j.listing.status], [200, 'pubblicato']);
  ok('pubblicazione scadenza 90gg', !!r.j.listing.expiresAt && /online su OM fino/.test(r.j.note), r.j);
  r = await call('GET', '/api/listings?city=Milano&q=terrazzo');
  eq('pubblicata in ricerca OM full-text', r.j.total, 1);
  r = await call('GET', '/api/listings/' + draftId);
  eq('scheda OM con simili array', Array.isArray(r.j.similar), true);
  eq('scheda ultimo aggiornamento', !!r.j.listing.updatedAt, true);
  r = await call('PATCH', '/api/listings/' + draftId, { price: 299000 }, tok);
  eq('cambio prezzo storico 2 voci', r.j.listing.priceHistory.length, 2);
  eq('storico previousPrice', r.j.listing.priceHistory[1].previousPrice, 320000);
  r = await call('POST', '/api/listings/' + draftId + '/duplicate', {}, tok);
  eq('duplica come bozza', [r.status, r.j.listing.status, r.j.listing.duplicatedFrom], [201, 'bozza', draftId]);
  const copyId = r.j.listing.id;
  const stored = APP._store().listings.find(x => x.id === draftId);
  stored.expiresAt = new Date(Date.now() - 86400000).toISOString();
  r = await call('GET', '/api/listings/' + draftId);
  eq('scaduto scheda 404', r.status, 404);
  r = await call('POST', '/api/listings/' + draftId + '/renew', {}, tok);
  eq('rinnovo riattiva', [r.status, r.j.listing.status], [200, 'pubblicato']);
  ok('rinnovo +90gg dichiarato', /altri 90 giorni/.test(r.j.note), r.j.note);
  // contatto + visita da altro utente
  r = await call('POST', '/api/auth/register', { name: 'Compratore Prova', email: 'comp@example.it', password: 'password-prova-2', role: 'visitatore', consent: true });
  const tok2 = r.j.__cookie;
  r = await call('POST', '/api/messages', { listingId: draftId, text: 'Buongiorno, è ancora disponibile? Vorrei visitarlo.' }, tok2);
  eq('contatto messaggio ok', r.status, 201);
  r = await call('POST', '/api/visits', { listingId: draftId, scheduledAt: new Date(Date.now() + 86400000).toISOString(), participants: ['Compratore Prova'] }, tok2);
  eq('visita richiesta ok', r.status, 201);
  // prenotazione soggiorno -> evento
  const stayL = APP.validateListing({ ...baseStay, stayType: 'bnb', cin: 'IT01234567890' }, host).listing;
  APP._store().listings.push(stayL);
  const bk = APP.createBooking({ listingId: stayL.id, checkIn: day(10), checkOut: day(12), guests: 2, name: 'Ospite Prova', email: 'ospite@example.it' }, null);
  ok('prenotazione creata', !!bk.booking, bk);
  r = await call('GET', '/api/my/dashboard', null, tok);
  const ec = r.j.dashboard.eventCounts || {};
  ok('eventi view/contatto/visita/cambio-prezzo', ec.view >= 1 && ec.contatto === 1 && ec.visita === 1 && ec['cambio-prezzo'] === 1, ec);
  ok('eventi bozza/pubblicazione/duplicazione/rinnovo', ec.bozza >= 1 && ec.pubblicazione >= 1 && ec.duplicazione === 1 && ec.rinnovo === 1, ec);
  eq('dashboard bozze', r.j.dashboard.drafts, 1);
  r = await call('GET', '/api/my/events?limit=5&offset=0', null, tok);
  eq('my events paginati', [r.j.events.length, r.j.limit], [5, 5]);
  ok('eventi datati', r.j.events.every(e => !!e.at && !!e.type && !!e.listingId), r.j.events[0]);
  r = await call('DELETE', '/api/listings/' + copyId, null, tok);
  eq('elimina duplicato bozza', r.status, 200);
  r = await call('GET', '/api/my/listings', null, tok);
  ok('eliminato non in miei annunci', !r.j.listings.some(x => x.id === copyId), r.j.listings.map(x => x.id));

  // ricerca integrata: OM first anche con esterni, q + paginazione API
  SRV._searchCache.clear();
  globalThis.fetch = async url => {
    if (String(url).includes('api.exa.ai')) return resp(200, { results: [listingItem] });
    throw new Error('fetch inatteso ' + url);
  };
  process.env.EXA_API_KEY = 'TEST-EXA';
  found = await SRV.search(new URLSearchParams({ city: 'Milano', country: 'Italia' }));
  eq('search OM first integrato', found.results[0].omListingId, draftId);
  eq('search omCount', found.omCount, 1);
  found = await SRV.search(new URLSearchParams({ city: 'Milano', country: 'Italia', q: 'terrazzo', limit: '1', offset: '0' }));
  eq('search q full-text + limit', [found.returned, found.results[0].omListingId], [1, draftId]);
  globalThis.fetch = realFetch;

  // UI statica P2-3
  has('lightbox fullscreen', index, 'omOpenLightbox');
  has('lightbox frecce/Esc', index, "e.key==='ArrowRight'");
  has('simili scheda', index, 'Annunci simili (dai risultati correnti)');
  has('storico prezzo scheda', index, 'Storico prezzo OM');
  has('mutuo prefill scheda', index, 'omMortgagePrefill');
  has('rata stimata dichiarata', index, 'Rata mutuo stimata');
  has('toolbar prezzo min/max', index, 'id="omPriceMin"');
  has('toolbar classe/stato/arredato', index, 'id="omEnergy"');
  has('toolbar data pubblicazione', index, 'id="omPublishedDays"');
  has('sort data/eurMq desc', index, 'value="date-desc"');
  has('form parole chiave', index, 'id="sQ"');
  has('anteprima pubblicazione', index, 'id="pbPreviewBtn"');
  has('bozza server bottone', index, 'id="pbDraftBtn"');
  has('publisherType form', index, 'id="pbPublisherType"');
  ['costruttore', 'investitore'].forEach(t => has('categoria ' + t, index, 'value="' + t + '"'));
  has('foto fino a 30 UI', index, 'fino a 30');
  has('scadenza 90 UI', index, 'online 90 giorni');
  has('duplica UI', omapp, 'data-duplicate');
  has('rinnova UI', omapp, 'data-renew');
  has('pubblica bozza UI', omapp, 'data-publishdraft');
  has('anteprima handler', omapp, 'showPublishPreview');
  has('bozza server handler', omapp, "submitPublish('bozza')");
  has('dashboard eventi UI', omapp, 'Ultimi eventi sui tuoi annunci');
  has('card lightbox OM', omapp, 'omOpenLightbox');


  // ---------- MASTER360 P4-6: dashboard/host/prenotazioni/chat/recensioni ----------
  APP._reset();
  delete process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_PUBLISHABLE_KEY; delete process.env.STRIPE_WEBHOOK_SECRET;
  const callRaw = async (method, path, body, token, headers) => {
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
    req.method = method; req.headers = Object.assign({'content-type':'application/json'}, token ? { cookie: token, 'x-om-csrf': (String(token).match(/om_csrf=([^;]+)/)||[])[1]||'', host: '127.0.0.1' } : {}, headers || {});
    req.socket = { remoteAddress: '127.0.0.1' };
    let status = 0, text = '', hdrs = {};
    const res = { writeHead(c, h) { status = c; hdrs = h || {}; }, end(t) { text = t || ''; } };
    await APP.handle(req, res, new URL('http://x' + path));
    let j = {}; try { j = JSON.parse(text || '{}'); } catch (e) {}
    const sc = [].concat(hdrs['set-cookie'] || []).join(', '); if (sc) j.__cookie = sc.split(/,(?=\s*om_)/).map(x => x.trim().split(';')[0]).join('; ');
    return { status, j, text, headers: hdrs };
  };
  let rh = await call('POST', '/api/auth/register', { name: 'Host P46', email: 'hostp46@example.it', password: 'password-prova-1', role: 'host', consent: true });
  const tokH = rh.j.__cookie;
  let rg = await call('POST', '/api/auth/register', { name: 'Ospite P46', email: 'guestp46@example.it', password: 'password-prova-1', role: 'visitatore', consent: true });
  const tokG = rg.j.__cookie;
  let ro = await call('POST', '/api/auth/register', { name: 'Altro P46', email: 'altrop46@example.it', password: 'password-prova-1', role: 'visitatore', consent: true });
  const tokO = ro.j.__cookie;
  ok('register P4-6', !!(tokH && tokG && tokO), [rh.status, rg.status, ro.status]);
  const stayBody46 = { operation: 'soggiorno', stayType: 'bnb', cin: 'IT01234567890', title: 'B&B P46 tra gli ulivi',
    description: 'Struttura accogliente con camere luminose, colazione inclusa e giardino per gli ospiti.',
    price: 100, currency: 'EUR', city: 'Molfetta', zone: 'Centro storico', country: 'Italia', maxGuests: 4, beds: 2,
    cleaningFee: 20, touristTaxPerPersonNight: 0, minNights: 1, cancellationPolicy: 'rigida',
    blockedDates: [{ from: day(15), to: day(16) }],
    seasonalPrices: [{ from: day(30), to: day(32), price: 150 }], truthful: true, privacyRead: true, marketingConsent: false, consent: true };
  r = await call('POST', '/api/listings', stayBody46, tokH);
  eq('soggiorno P4-6 creato', r.status, 201);
  const stay46 = r.j.listing.id;
  eq('policy rigida salvata', r.j.listing.cancellationPolicy, 'rigida');
  eq('policy inferita da testo', APP.cancellationPolicyOf({ cancellation: 'Cancellazione gratuita' }), 'flessibile');
  eq('policy default moderata', APP.cancellationPolicyOf({}), 'moderata');
  has('termini rigida dichiarati', APP.cancellationTerms('rigida').text, '14 giorni');
  // outcome policy: flessibile/moderata/rigida applicate
  const fakeBk = (pol, inDays) => ({ status: 'confermata', checkIn: day(inDays), cancellationPolicy: pol,
    quote: { total: 300, currency: 'EUR', nightly: [{ price: 100 }] } });
  eq('outcome flessibile tardi prima notte', APP.cancellationOutcome(fakeBk('flessibile', 0), 'ospite').refundPct, 67);
  eq('outcome moderata 3gg 50%', APP.cancellationOutcome(fakeBk('moderata', 3), 'ospite').refundPct, 50);
  eq('outcome moderata 6gg 100%', APP.cancellationOutcome(fakeBk('moderata', 6), 'ospite').refundPct, 100);
  eq('outcome rigida 10gg 50%', APP.cancellationOutcome(fakeBk('rigida', 10), 'ospite').refundPct, 50);
  eq('outcome rigida 3gg 0%', APP.cancellationOutcome(fakeBk('rigida', 3), 'ospite').refundPct, 0);
  eq('outcome host cancella 100%', APP.cancellationOutcome(fakeBk('rigida', 3), 'host').refundPct, 100);
  // Stripe predisposto non attivo
  r = await call('GET', '/api/payments/stripe/status');
  eq('stripe non attivo', [r.j.active, r.j.paymentsEnabled, r.j.status], [false, false, 'config missing']);
  ok('stripe missing dichiarati', r.j.missing.includes('STRIPE_SECRET_KEY'), r.j);
  has('pagamenti online non disponibili', r.j.note, 'I pagamenti online non sono ancora disponibili');
  r = await call('POST', '/api/payments/stripe/checkout', { bookingId: 'x' }, tokG);
  eq('stripe checkout 501', [r.status, r.j.code], [501, 'STRIPE_NOT_ACTIVE']);
  // eventi: view + contatto + visita + prenotazione -> funnel/serie
  await call('GET', '/api/listings/' + stay46, null, tokG);
  r = await call('POST', '/api/messages', { listingId: stay46, text: 'Buongiorno, è disponibile per due notti?' }, tokG);
  eq('contatto P4-6', r.status, 201);
  const msg46 = r.j.message.id;
  r = await call('POST', '/api/visits', { listingId: stay46, scheduledAt: new Date(Date.now() + 86400000).toISOString(), participants: ['Ospite P46'] }, tokG);
  eq('visita P4-6', r.status, 201);
  r = await call('POST', '/api/bookings', { listingId: stay46, checkIn: day(30), checkOut: day(32), guests: 2, name: 'Ospite P46', email: 'guestp46@example.it' }, tokG);
  eq('prenotazione P4-6', r.status, 201);
  const bk46 = r.j.booking;
  ok('scadenza pendente 48h', Math.abs(Date.parse(bk46.expiresAt) - Date.now() - 48 * 3600000) < 10000, bk46.expiresAt);
  eq('booking policy snapshot', bk46.cancellationPolicy, 'rigida');
  eq('booking payment non attivo no hold', [bk46.payment.active, bk46.payment.hold], [false, false]);
  has('booking nota 48h', bk46.note, '48 ore');
  eq('quote stagionale P4-6', bk46.quote.base, 300);
  // dashboard serie 30gg + funnel + export CSV
  r = await call('GET', '/api/my/dashboard', null, tokH);
  eq('serie 30 giorni', r.j.dashboard.series30.length, 30);
  ok('serie oggi eventi', r.j.dashboard.series30[29].totale >= 4, r.j.dashboard.series30[29]);
  const fn = r.j.dashboard.funnel30;
  ok('funnel views-contatti-visite-prenotazioni', fn.views >= 1 && fn.contacts >= 1 && fn.visits >= 1 && fn.bookings >= 1, fn);
  eq('funnel stages 4', fn.stages.length, 4);
  let raw = await callRaw('GET', '/api/my/export/listings.csv', null, tokH);
  eq('export csv annunci status', raw.status, 200);
  has('export csv annunci header', raw.text, 'titolo,operazione,stato');
  has('export csv annunci riga', raw.text, 'B&B P46 tra gli ulivi');
  has('export csv content-type', raw.headers['content-type'], 'text/csv');
  raw = await callRaw('GET', '/api/my/export/events.csv', null, tokH);
  has('export csv eventi prenotazione', raw.text, 'prenotazione');
  raw = await callRaw('GET', '/api/my/export/listings.csv', null, tokG);
  lacks('export csv solo propri annunci', raw.text, 'B&B P46');
  // calendario host mensile
  r = await call('GET', '/api/listings/' + stay46 + '/host-calendar?month=' + day(30).slice(0, 7), null, tokH);
  eq('host calendar 200', r.status, 200);
  const calDay = d => r.j.days.find(x => x.date === d);
  eq('calendario richiesta pendente', calDay(day(30)).status, 'richiesta');
  eq('calendario prezzo stagionale notte', [calDay(day(30)).pricePerNight, calDay(day(30)).seasonal], [150, true]);
  r = await call('GET', '/api/listings/' + stay46 + '/host-calendar?month=' + day(15).slice(0, 7), null, tokH);
  eq('calendario bloccata', r.j.days.find(x => x.date === day(15)).status, 'bloccata');
  ok('calendario disponibile con prezzo', r.j.days.some(x => x.status === 'disponibile' && x.pricePerNight > 0), r.j.days[0]);
  r = await call('GET', '/api/listings/' + stay46 + '/host-calendar?month=' + day(30).slice(0, 7), null, tokG);
  eq('host calendar negato ospite', r.status, 404);
  // conferma -> ricavi + task
  r = await call('PATCH', '/api/bookings/' + bk46.id, { status: 'confermata' }, tokH);
  eq('conferma P4-6', r.j.booking.status, 'confermata');
  r = await call('GET', '/api/my/host-report', null, tokH);
  eq('ricavi confermati count', r.j.revenue.confirmedCount, 1);
  eq('ricavi confermati totale', r.j.revenue.byCurrency[0].grossTotal, bk46.quote.total);
  has('ricavi nota non incassati', r.j.revenue.note, 'non incassa');
  ok('task checkin+pulizie', r.j.tasks.some(t => t.type === 'checkin') && r.j.tasks.some(t => t.type === 'pulizie'), r.j.tasks);
  const cleanTask = r.j.tasks.find(t => t.type === 'pulizie');
  r = await call('POST', '/api/my/host-tasks', { key: cleanTask.key, done: true }, tokH);
  eq('task pulizie fatto', r.j.task.done, true);
  r = await call('GET', '/api/my/host-report', null, tokH);
  eq('task stato persistito', r.j.tasks.find(t => t.key === cleanTask.key).done, true);
  // cancellazione ospite confermata rigida a 30gg -> 100%
  r = await call('PATCH', '/api/bookings/' + bk46.id, { status: 'cancellata' }, tokG);
  eq('ospite cancella confermata', r.j.booking.status, 'cancellata');
  eq('outcome rigida 30gg 100%', r.j.booking.cancellationOutcome.refundPct, 100);
  has('outcome nessun rimborso simulato', r.j.booking.cancellationOutcome.note, 'non simula');
  r = await call('PATCH', '/api/bookings/' + bk46.id, { status: 'confermata' }, tokH);
  eq('cancellata non riconfermabile', r.status, 409);
  // scadenza automatica 48h
  r = await call('POST', '/api/bookings', { listingId: stay46, checkIn: day(40), checkOut: day(42), guests: 2, name: 'Ospite P46', email: 'guestp46@example.it' }, tokG);
  const bkExp = r.j.booking.id;
  const storedExp = APP._store().bookings.find(x => x.id === bkExp);
  storedExp.createdAt = new Date(Date.now() - 49 * 3600000).toISOString();
  storedExp.expiresAt = new Date(Date.now() - 3600000).toISOString();
  r = await call('GET', '/api/bookings', null, tokH);
  eq('pendente oltre 48h scaduta', r.j.received.find(x => x.id === bkExp).status, 'scaduta');
  r = await call('PATCH', '/api/bookings/' + bkExp, { status: 'confermata' }, tokH);
  eq('scaduta non confermabile', r.status, 409);
  has('scaduta dichiarata', r.j.error, '48 ore');
  // ospite cancella pendente; ospite non può confermare
  r = await call('POST', '/api/bookings', { listingId: stay46, checkIn: day(50), checkOut: day(52), guests: 2, name: 'Ospite P46', email: 'guestp46@example.it' }, tokG);
  const bkPend = r.j.booking.id;
  eq('ospite non conferma', (await call('PATCH', '/api/bookings/' + bkPend, { status: 'confermata' }, tokG)).status, 403);
  r = await call('PATCH', '/api/bookings/' + bkPend, { status: 'cancellata' }, tokG);
  eq('ospite cancella pendente 100%', [r.j.booking.status, r.j.booking.cancellationOutcome.refundPct], ['cancellata', 100]);
  // chat thread, mark read, polling since, segnala/blocca
  r = await call('POST', '/api/messages', { replyToId: msg46, text: 'Buongiorno, sì è disponibile, la aspettiamo.' }, tokH);
  eq('risposta host thread', r.status, 201);
  r = await call('GET', '/api/messages', null, tokG);
  eq('thread raggruppati', r.j.threads.length, 1);
  ok('thread messaggi ordinati', r.j.threads[0].messages.length >= 2, r.j.threads[0]);
  ok('thread unread', r.j.unread >= 1 && r.j.threads[0].unread >= 1, r.j.unread);
  const threadId46 = r.j.threads[0].threadId;
  r = await call('POST', '/api/messages/read', { threadId: threadId46 }, tokG);
  eq('mark read thread', [r.j.ok, r.j.unread], [true, 0]);
  r = await call('GET', '/api/messages?since=' + encodeURIComponent(new Date(Date.now() + 60000).toISOString()), null, tokG);
  eq('polling since nessun nuovo', r.j.received.length, 0);
  ok('polling polledAt', !!r.j.polledAt, r.j);
  r = await call('POST', '/api/messages/report', { messageId: msg46, reason: 'Tono da verificare' }, tokH);
  eq('segnala messaggio', r.status, 200);
  const guestId46 = APP._store().users.find(x => x.email === 'guestp46@example.it').id;
  r = await call('POST', '/api/users/block', { userId: guestId46 }, tokH);
  eq('blocca utente', r.j.blocked, true);
  r = await call('POST', '/api/messages', { listingId: stay46, text: 'Buongiorno, altra domanda sulla casa.' }, tokG);
  eq('bloccato non scrive', r.status, 403);
  r = await call('POST', '/api/users/unblock', { userId: guestId46 }, tokH);
  eq('sblocca utente', r.j.blocked, false);
  // recensione soggiorno dopo checkout + categorie + risposta host + moderazione
  r = await call('POST', '/api/bookings', { listingId: stay46, checkIn: day(10), checkOut: day(12), guests: 2, name: 'Ospite P46', email: 'guestp46@example.it' }, tokG);
  const bkRev = r.j.booking.id;
  await call('PATCH', '/api/bookings/' + bkRev, { status: 'confermata' }, tokH);
  r = await call('POST', '/api/reviews', { bookingId: bkRev, stars: 5, text: 'Soggiorno bellissimo, host gentile.' }, tokG);
  eq('recensione prima checkout 400', r.status, 400);
  const storedRev = APP._store().bookings.find(x => x.id === bkRev);
  storedRev.checkIn = day(-3); storedRev.checkOut = day(-1);
  r = await call('POST', '/api/reviews', { bookingId: bkRev, stars: 5, text: 'Soggiorno bellissimo, host gentile.',
    categories: { pulizia: 5, posizione: 4, accoglienza: 5, servizi: 4, qualitaPrezzo: 5 } }, tokG);
  eq('recensione dopo checkout 201', r.status, 201);
  eq('categorie recensione', [r.j.review.categories.pulizia, r.j.review.categories.qualitaPrezzo], [5, 5]);
  const rev46 = r.j.review.id;
  eq('recensione doppia 409', (await call('POST', '/api/reviews', { bookingId: bkRev, stars: 4, text: 'Seconda recensione non consentita.' }, tokG)).status, 409);
  r = await call('GET', '/api/reviews?listingId=' + stay46);
  eq('medie categorie', [r.j.categoryAverages.pulizia, r.j.categoryAverages.posizione], [5, 4]);
  r = await call('POST', '/api/reviews/' + rev46 + '/reply', { text: 'Grazie mille, tornate quando volete!' }, tokH);
  eq('risposta host recensione', r.status, 200);
  has('hostReply salvata', r.j.review.hostReply.text, 'Grazie mille');
  r = await call('POST', '/api/reviews/' + rev46 + '/report', { reason: 'Da verificare in moderazione' }, tokO);
  eq('segnala recensione', r.status, 200);
  process.env.OM_ADMIN_TOKEN = 'test-admin-p46';
  r = await callRaw('GET', '/api/admin/moderation', null, null, { 'x-om-admin': 'test-admin-p46' });
  ok('moderazione recensioni segnalate', r.j.reportedReviews.some(x => x.id === rev46), r.j.reportedReviews);
  ok('moderazione messaggi segnalati', r.j.reportedMessages.length >= 1, r.j.reportedMessages);
  r = await callRaw('PATCH', '/api/admin/reviews/' + rev46, { status: 'nascosta' }, null, { 'x-om-admin': 'test-admin-p46' });
  eq('admin nasconde recensione', r.j.review.moderation, 'nascosta');
  r = await call('GET', '/api/reviews?listingId=' + stay46);
  ok('nascosta fuori elenco pubblico', !r.j.reviews.some(x => x.id === rev46), r.j.reviews.map(x => x.id));
  await callRaw('PATCH', '/api/admin/reviews/' + rev46, { status: 'pubblicata' }, null, { 'x-om-admin': 'test-admin-p46' });
  delete process.env.OM_ADMIN_TOKEN;
  // recensione inserzionista dopo contatto verificato
  r = await call('POST', '/api/reviews/advertiser', { listingId: stay46, stars: 5, text: 'Inserzionista preciso e disponibile.' }, tokO);
  eq('inserzionista senza contatto 403', r.status, 403);
  r = await call('POST', '/api/reviews/advertiser', { listingId: stay46, stars: 5, text: 'Inserzionista preciso e disponibile.',
    categories: { accoglienza: 5, servizi: 5 } }, tokG);
  eq('inserzionista dopo contatto 201', r.status, 201);
  eq('inserzionista base verificata', [r.j.review.kind, r.j.review.verifiedBasis], ['inserzionista', 'contatto']);
  eq('inserzionista doppia 409', (await call('POST', '/api/reviews/advertiser', { listingId: stay46, stars: 4, text: 'Seconda recensione inserzionista.' }, tokG)).status, 409);
  r = await call('GET', '/api/my/reviews', null, tokH);
  ok('my reviews host', r.j.onMyListings.length >= 2, r.j.onMyListings.length);
  // UI statica P4-6
  has('UI serie 30 giorni', omapp, 'Ultimi 30 giorni');
  has('UI funnel', omapp, 'Funnel 30 giorni: views → contatti → visite/prenotazioni');
  has('UI export CSV', omapp, 'Export CSV annunci');
  has('UI calendario mensile', omapp, 'renderHostCalendar');
  has('UI task host', omapp, 'Task check-in / pulizie / risposte');
  has('UI ricavi confermati', omapp, 'Report ricavi confermati');
  has('UI chat thread', omapp, 'renderThreads');
  has('UI polling leggero', omapp, 'startChatPolling');
  has('UI mark read', omapp, 'data-markread');
  has('UI blocca utente', omapp, 'data-blockuser');
  has('UI categorie recensione', omapp, 'qualitaPrezzo');
  has('UI risposta host', omapp, 'data-reviewreply');
  has('UI recensisci inserzionista', omapp, 'data-advreview');
  has('UI scadenza 48h', omapp, 'scadono automaticamente dopo 48 ore');
  has('UI stripe non attivo', omapp, 'I pagamenti online non sono ancora disponibili: nessun addebito viene effettuato');
  has('UI policy select index', index, 'id="pbCancellationPolicy"');
  has('UI policy rigida index', index, 'value="rigida"');

  // ripristina env
  for (const k of ['EXA_API_KEY', 'BRAVE_API_KEY', 'TAVILY_API_KEY']) {
    if (savedEnv[k] == null) delete process.env[k]; else process.env[k] = savedEnv[k];
  }
  APP._reset(); SRV._stayCache.clear(); SRV._searchCache.clear();
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
