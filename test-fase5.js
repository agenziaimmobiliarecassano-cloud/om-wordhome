// Test Fase 5 lingue/legali/PWA/SEO/accessibilità + difetti Fase 2/soggiorni.
// Solo locale: server su 127.0.0.1, nessuna email reale, nessun Search Console.
const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process');
const AI = require('./ai.js'); const APP = require('./app.js'); const SRV = require('./server.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x)); } };
const eq = (n, g, w) => ok(n + ' => ' + JSON.stringify(w), JSON.stringify(g) === JSON.stringify(w), g);
const has = (n, t, needle) => eq(n + ' contiene', String(t).includes(needle), true);
const lacks = (n, t, needle) => eq(n + ' non contiene', String(t).includes(needle), false);

const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
const server = fs.readFileSync(__dirname + '/server.js', 'utf8');
const robots = fs.readFileSync(__dirname + '/robots.txt', 'utf8');
const sitemap = fs.readFileSync(__dirname + '/sitemap.xml', 'utf8');
const manifest = JSON.parse(fs.readFileSync(__dirname + '/manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync(__dirname + '/sw.js', 'utf8');

// Lingue richieste + persistenza + fallback onesto
['it','en','es','fr','de','pt'].forEach(l => {
  has('selettore lingua ' + l, index, 'value="' + l + '"');
  has('uiDict ' + l, index, l + ':{skip:');
  ok('email template ' + l, !!(APP.EMAIL_TEMPLATES[l] && APP.EMAIL_TEMPLATES[l].verifySubject && APP.EMAIL_TEMPLATES[l].resetSubject && APP.EMAIL_TEMPLATES[l].contactSubject));
});
has('persistenza lingua', index, "localStorage.setItem('omLang',lang)");
has('fallback lingua dichiarato', index, 'some detailed content remains in Italian');
has('data-i18n hero', index, 'data-i18n="heroTitle"');
eq('pickLang fallback', APP.pickLang('xx'), 'it');

// Legali / chi siamo / titolare / contatti
['chi-siamo','il-titolare','privacy','termini','regole-clienti','cookie','contatti','omContactForm','cookieBanner','cookieTechnical','cookieReject','cookieReopen'].forEach(id => has('sezione ' + id, index, 'id="' + id + '"'));
eq('foto Paolo una volta', (index.match(/paolo\.jpg/g) || []).length, 1);
has('email OM contatti', index, 'agenziaimmobiliarecassano@gmail.com');
has('legali da revisionare', index, 'Testo informativo da far revisionare');
has('regole senza limiti nascosti', index, 'senza limiti nascosti');
lacks('nessun tel privato link', index + omapp, 'href="tel:');
ok('nessun wa.me con numero', !/wa\.me\/\d/.test(index + omapp));
lacks('testo sporco 100% online rimosso', index, 'agenzia immobiliare|annunci immobiliari | 100% online');

// PWA / SEO / immagini locali / accessibilità
eq('manifest standalone', manifest.display, 'standalone');
eq('manifest icone', manifest.icons.map(i => i.sizes), ['192x192','512x512']);
ok('icon 192 esiste', fs.statSync(__dirname + '/icon-192.png').size > 500);
ok('icon 512 esiste', fs.statSync(__dirname + '/icon-512.png').size > 500);
has('manifest link', index, 'rel="manifest" href="/manifest.webmanifest"');
has('service worker register', index, "serviceWorker.register('/sw.js')");
has('sw cache core', sw, "caches.open(CACHE)");
has('sw api esclusa', sw, "u.pathname.startsWith('/api/')");
has('canonical', index, 'rel="canonical" href="https://om-wordhome.onrender.com/"');
has('og image', index, 'property="og:image"');
has('json-ld website', index, '"@type":"WebSite"');
has('robots sitemap', robots, 'Sitemap: https://om-wordhome.onrender.com/sitemap.xml');
has('robots api disallow', robots, 'Disallow: /api/');
has('sitemap citta milano', sitemap, '/citta/milano');
has('server sitemap citta', server, "molfetta:['Molfetta'"); // P7-8: sitemap dinamica da inventario, citta base in BASE_CITIES
has('server route citta', server, "u.pathname.startsWith('/citta/')");
lacks('nessuna unsplash in index', index, 'images.unsplash.com');
has('foto Milano reale locale', index, '/city-milano.jpg');
has('hero foto reale', index, 'url(/hero-om.jpg)');
lacks('niente skyline svg ripetuta', index, 'om-services.svg');
lacks('niente hero svg', index, 'hero-om.svg');
for (const f of ['hero-om.jpg','city-milano.jpg','city-roma.jpg','city-dubai.jpg','city-londra.jpg','city-molfetta.jpg','service-interior.jpg','service-villa.jpg']) {
  const st = fs.statSync(__dirname + '/' + f);
  ok('foto reale leggera ' + f, st.size > 10000 && st.size < 350 * 1024, st.size);
}
has('skip link', index, 'class="skipLink"');
has('focus visible', index, ':focus-visible');
has('main id', index, '<main id="main"');
has('label association js', index, "label.htmlFor=input.id");
ok('img statiche con dimensioni', (index.match(/<img [^>]*width=/g) || []).length >= 8);
has('cerca ovunque', index, 'Cerca ovunque');
has('icone quick mia casa', index, 'Mia casa');
has('icone quick prezzi', index, 'Prezzi €/mq');
has('icone quick mutui', index, 'Mutui');
has('icone quick agenzie', index, 'Agenzie');

// Difetti Fase 2
lacks('AI non parte da sola', index, 'if(!d.needsClarification)apply()');
has('AI testo correggi poi premi', index, 'La ricerca non parte da sola');
has('riga filtri tipo/caratteristiche', index, "featWarn");
has('filtro caratteristiche AI stretto tutte', index, 'Filtro caratteristiche stretto');
lacks('niente solo prima caratteristica AI', index, 'featSel.value=first');
const parsed = AI.parseAI('Trilocale a Milano con balcone, massimo 300.000', SRV.CITY_COUNTRY);
eq('AI trilocale vani', parsed.roomsMin, 3);
ok('AI trilocale dichiarato', parsed.understood.some(x => /trilocale = almeno 3 vani/.test(x)), parsed.understood);
ok('AI balcone', parsed.features.includes('balcone'));
has('output valutazione full width', index, '#valOut,#mortOut,#invOut,#priceOut{grid-column:1/-1');
lacks('valore reale rimosso', index, 'valore reale');
has('intervallo spiegato', index, '25° percentile');
has('intervallo spiegato 75', index, '75° percentile');
eq('OMI non integrati una volta nel pannello+risultato', (index.match(/Dati OMI Agenzia delle Entrate/g) || []).length, 1);
has('TAN virgola input', index, 'id="mRate" inputmode="decimal" value="3,5"');
const mort = AI.mortgage({ amount: '160000', annualRatePct: '3,5', years: '25', fees: '2000' });
ok('mutuo TAN virgola', mort.monthly > 700 && mort.monthly < 900, mort);
eq('mutuo TAN parsato', mort.annualRatePct, 3.5);

(async () => {
  // Soggiorni esterni: ignoti mantenuti/dichiarati, noti contrari esclusi
  const items = [
    { title: 'B&B Milano Navigli accogliente', url: 'https://www.booking.com/hotel/it/bb-milano-navigli.html', description: 'Bed and breakfast a Milano vicino ai Navigli, soggiorno confortevole.', image: '' },
    { title: 'Casa vacanza Milano con piscina', url: 'https://www.airbnb.it/rooms/12345678', description: 'Casa vacanza a Milano con piscina, wifi, 2 camere, animali ammessi, cancellazione gratuita. € 90 / notte. Ospita 4 ospiti.', image: '' },
    { title: 'B&B Milano piccolo', url: 'https://www.booking.com/hotel/it/bb-milano-piccolo.html', description: 'Bed and breakfast a Milano con 1 camere. € 300 / notte.', image: '' },
  ];
  const stays = await SRV.searchStays(new URLSearchParams({ city: 'Milano', guests: '2', bedroomsMin: '2', amenities: 'piscina,wifi', pets: '1', freeCancellation: '1', budgetMax: '120' }),
    { fetchItems: async () => items });
  const titles = stays.results.map(r => r.title);
  ok('soggiorno ignoto mantenuto', titles.some(t => /Navigli/.test(t)), titles);
  ok('soggiorno noto mantenuto', titles.some(t => /piscina/.test(t)), titles);
  ok('soggiorno noto contrario camere/budget escluso', !titles.some(t => /piccolo/.test(t)), titles);
  const unknown = stays.results.find(r => /Navigli/.test(r.title));
  ok('ignoti dichiarati', unknown && unknown.unknownFilters.length >= 3 && /Da verificare/.test(unknown.filterNote), unknown);
  eq('prezzo assente dichiarato ignoto', unknown && unknown.unknownFilters.includes('prezzo a notte'), true);
  ok('filterStats ignoti', stays.filterStats.externalUnknownKept >= 1, stays.filterStats);
  has('card prezzo assente onesto', omapp, 'Prezzo non indicato nella fonte');
  has('card da verificare', omapp, 'Da verificare:');

  // Contatto salvato senza email configurata: fallback onesto
  APP._reset();
  const contact = await APP.createContact({ name: 'Prova Fase5', email: 'prova@example.it', subject: 'Info OM', message: 'Vorrei informazioni su OM e sui servizi.', consent: true, lang: 'en' }, null);
  ok('contatto salvato', !!(contact.contact && contact.contact.code), contact);
  has('contatto fallback email', contact.contact.emailDelivery, 'nessuna email inviata');
  eq('contatto lingua', contact.contact.lang, 'en');

  // Server locale: manifest/sw/pagine/citta/sitemap/contact
  const port = 3345, base = 'http://127.0.0.1:' + port;
  const dataFile = path.join(os.tmpdir(), 'om-fase5-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '',
    OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_PUBLIC_URL: base,
    TAVILY_API_KEY: '', BRAVE_API_KEY: '', EXA_API_KEY: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    let health = null;
    for (let i = 0; i < 50 && !health; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) health = await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    eq('server health', health && health.ok, true);
    const home = await fetch(base + '/'); eq('home 200', home.status, 200);
    const homeText = await home.text(); has('home manifest', homeText, 'manifest.webmanifest'); has('home cookie banner', homeText, 'cookieBanner');
    const man = await fetch(base + '/manifest.webmanifest');
    eq('manifest 200', man.status, 200); has('manifest content-type', man.headers.get('content-type') || '', 'manifest');
    eq('manifest json name', (await man.json()).short_name, 'OM');
    const swr = await fetch(base + '/sw.js'); eq('sw 200', swr.status, 200); has('sw content foto reali', await swr.text(), 'om-v20261217-foto-reali');
    eq('icon 192 200', (await fetch(base + '/icon-192.png')).status, 200);
    eq('city milano jpg 200', (await fetch(base + '/city-milano.jpg')).status, 200);
    eq('hero jpg 200', (await fetch(base + '/hero-om.jpg')).status, 200);
    const city = await fetch(base + '/citta/milano'); eq('pagina citta 200', city.status, 200);
    const cityText = await city.text(); has('pagina citta canonical', cityText, '/citta/milano'); has('pagina citta cerca', cityText, '/?city=Milano');
    eq('pagina citta ignota 404', (await fetch(base + '/citta/xxxnonvalida')).status, 404);
    const sm = await fetch(base + '/sitemap.xml'); eq('sitemap 200', sm.status, 200); has('sitemap citta', await sm.text(), '/citta/milano');
    const rb = await fetch(base + '/robots.txt'); eq('robots 200', rb.status, 200); has('robots disallow api', await rb.text(), 'Disallow: /api/');
    const c = await fetch(base + '/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Prova HTTP', email: 'http@example.it', subject: 'Contatto OM', message: 'Messaggio di prova locale Fase 5.', consent: true, lang: 'fr' }) });
    eq('contact endpoint 201', c.status, 201);
    const cj = await c.json(); ok('contact codice', /^OM-C-/.test(cj.contact.code), cj);
    has('contact fallback http', cj.contact.emailDelivery, 'nessuna email inviata');
    const bad = await fetch(base + '/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'X', email: 'nonvalida', subject: '', message: 'corto', consent: false }) });
    eq('contact invalido 400', bad.status, 400);
  } finally {
    child.kill('SIGTERM');
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
