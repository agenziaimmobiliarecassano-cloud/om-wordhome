// OM geolocalizzazione B&B: autocomplete città/zona (Photon/OpenStreetMap),
// ID geografici salvati, zona manuale etichettata, pagina pubblica.
// Provider Photon sostituito da stub locale con fixture in formato Photon
// reale (dati verificati su photon.komoot.io il 2026-12-18 per Molfetta,
// Roma, Berlino, Madrid, New York, Cambridge; altre città in stesso formato).
const { spawn } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x).slice(0, 400)); } };
const F = (type, id, name, props, coords) => ({ type: 'Feature', properties: { osm_type: type, osm_id: id, osm_key: 'place', osm_value: props.osm_value || 'city', type: props.type || 'city', name, ...props }, geometry: { type: 'Point', coordinates: coords } });
const CITIES = {
  molfetta: [F('R', 41130, 'Molfetta', { osm_value: 'town', county: 'Bari', state: 'Puglia', country: 'Italia', postcode: '70056', countrycode: 'IT', extent: [16.5086286, 41.2294795, 16.6402521, 41.1381323] }, [16.5968279, 41.1992456])],
  bisceglie: [F('R', 41125, 'Bisceglie', { osm_value: 'town', county: 'Barletta-Andria-Trani', state: 'Puglia', country: 'Italia', postcode: '76011', countrycode: 'IT', extent: [16.42, 41.28, 16.56, 41.17] }, [16.503, 41.242])],
  roma: [F('R', 41485, 'Roma', { county: 'Roma Capitale', state: 'Lazio', country: 'Italia', countrycode: 'IT', extent: [12.2344416, 42.1410285, 12.8557603, 41.6556417] }, [12.4829321, 41.8933203]),
         F('R', 115420, 'Roma', { osm_value: 'town', county: 'Starr', state: 'Texas', country: 'United States', countrycode: 'US', extent: [-99.03, 26.45, -98.97, 26.39] }, [-99.014, 26.409])],
  london: [F('R', 65606, 'London', { state: 'England', county: 'Greater London', country: 'United Kingdom', countrycode: 'GB', extent: [-0.51, 51.69, 0.33, 51.28] }, [-0.1276, 51.5074])],
  paris: [F('R', 71525, 'Paris', { state: 'Île-de-France', country: 'France', postcode: '75001', countrycode: 'FR', extent: [2.22, 48.90, 2.47, 48.81] }, [2.3522, 48.8566])],
  berlin: [F('R', 62422, 'Berlin', { country: 'Deutschland', countrycode: 'DE', extent: [13.09, 52.68, 13.76, 52.34] }, [13.3951309, 52.5173885])],
  madrid: [F('R', 5326784, 'Madrid', { state: 'Comunidad de Madrid', country: 'España', countrycode: 'ES', extent: [-3.89, 40.64, -3.52, 40.31] }, [-3.703507, 40.416782]),
           F('R', 128521, 'Madrid', { osm_value: 'town', state: 'Iowa', county: 'Boone', country: 'United States', postcode: '50156', countrycode: 'US' }, [-93.823, 41.877])],
  'new york': [F('R', 175905, 'New York', { state: 'New York', country: 'United States', countrycode: 'US', extent: [-74.26, 40.92, -73.70, 40.49] }, [-74.0060152, 40.7127281])],
  cambridge: [F('R', 295355, 'Cambridge', { state: 'England', county: 'Cambridgeshire', country: 'United Kingdom', countrycode: 'GB' }, [0.139, 52.198]),
              F('R', 1933745, 'Cambridge', { state: 'Massachusetts', county: 'Middlesex', country: 'United States', countrycode: 'US' }, [-71.105, 42.365])],
};
const ZONES = { tra: [F('R', 900001, 'Trastevere', { osm_value: 'suburb', type: 'district', city: 'Roma', state: 'Lazio', country: 'Italia', countrycode: 'IT' }, [12.469, 41.889])],
                madonna: [F('N', 900002, 'Madonna dei Martiri', { osm_value: 'neighbourhood', type: 'district', city: 'Molfetta', state: 'Puglia', country: 'Italia', countrycode: 'IT' }, [16.59, 41.21])] };
const stub = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); res.setHeader('content-type', 'application/json');
  if (u.pathname === '/api/') {
    const q = (u.searchParams.get('q') || '').toLowerCase(), layer = u.searchParams.get('layer');
    const feats = layer === 'district' ? (ZONES[q] || []) : (CITIES[q] || []);
    res.end(JSON.stringify({ type: 'FeatureCollection', features: feats })); return;
  }
  if (u.pathname === '/reverse') { res.end(JSON.stringify({ type: 'FeatureCollection', features: [F('N', 1, 'Molfetta', { city: 'Molfetta', district: 'Centro', county: 'Bari', state: 'Puglia', country: 'Italia', postcode: '70056', countrycode: 'IT', street: 'Via Roma', housenumber: '10' }, [16.5968, 41.1992])] })); return; }
  res.statusCode = 404; res.end('{}');
});
const dataFile = path.join(os.tmpdir(), 'om-geo-' + Date.now() + '.json');
const port = 3392, base = 'http://127.0.0.1:' + port;
let child;
function sess(r, j) { const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']; return { cookie: sc.map(x => String(x).split(';')[0]).filter(Boolean).join('; '), csrf: j.csrfToken || '' }; }
async function req(m, p, b, t) { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', origin: base, ...(t ? { cookie: t.cookie, 'x-om-csrf': t.csrf } : {}) }, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let j = {}; try { j = JSON.parse(tx); } catch (e) {} return { status: r.status, j, tx, session: sess(r, j) }; }
(async () => {
  await new Promise(r => stub.listen(0, '127.0.0.1', r));
  const stubUrl = 'http://127.0.0.1:' + stub.address().port;
  child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', OM_GEO_PROVIDER_URL: stubUrl, OM_GEO_MIN_INTERVAL_MS: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    for (let i = 0; i < 60; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    const cases = [['Molfetta', 'Italia', 'Puglia', '70056'], ['Bisceglie', 'Italia', 'Puglia', '76011'], ['Roma', 'Italia', 'Lazio', ''], ['Londra', 'United Kingdom', 'England', ''], ['Parigi', 'France', 'Île-de-France', '75001'], ['Berlino', 'Deutschland', '', ''], ['Madrid', 'España', 'Comunidad de Madrid', ''], ['New York', 'United States', 'New York', '']];
    let molfetta = null, roma = null;
    for (const [q, country, region, cap] of cases) {
      const r = await req('GET', '/api/geo/cities?q=' + encodeURIComponent(q) + '&lang=it');
      const c = (r.j.results || [])[0];
      ok('autocomplete ' + q + ' Paese/regione automatici', r.status === 200 && c && c.country === country && c.region === region && c.id.startsWith('osm:') && (!cap || c.postalCode === cap), c);
      if (q === 'Molfetta') molfetta = c; if (q === 'Roma') roma = c;
    }
    let r = await req('GET', '/api/geo/cities?q=Roma');
    ok('omonime Roma IT/US distinte', r.j.results.length === 2 && r.j.results[0].countryCode === 'IT' && r.j.results[1].countryCode === 'US', r.j.results);
    r = await req('GET', '/api/geo/cities?q=Cambridge');
    ok('omonime Cambridge GB/US distinte', r.j.results.length === 2 && new Set(r.j.results.map(x => x.id)).size === 2, r.j.results);
    r = await req('GET', '/api/geo/zones?q=Tra&city=Roma&countryCode=IT&extent=' + encodeURIComponent(roma.extent.join(',')));
    ok('zone Roma limitate alla città (Trastevere OSM + catalogo)', r.j.results.some(z => z.name === 'Trastevere'), r.j.results);
    r = await req('GET', '/api/geo/zones?q=&city=Molfetta&countryCode=IT&extent=' + encodeURIComponent(molfetta.extent.join(',')));
    ok('zone Molfetta da catalogo OM', r.j.results.length >= 3 && r.j.results.every(z => z.city === 'Molfetta'), r.j.results);
    r = await req('GET', '/api/geo/zones?q=Zzzinesistente&city=Molfetta&extent=' + encodeURIComponent(molfetta.extent.join(',')));
    ok('zona assente: nessun quartiere inventato', r.j.results.length === 0, r.j.results);
    r = await req('GET', '/api/geo/reverse?lat=41.1992&lng=16.5968');
    ok('reverse geocoding Molfetta', r.j.result && r.j.result.city === 'Molfetta' && r.j.result.country === 'Italia' && r.j.result.postalCode === '70056', r.j);
    // struttura B&B con geo selezionata + zona manuale etichettata
    r = await req('POST', '/api/auth/register', { name: 'Host Geo', email: 'host-geo@example.it', password: 'password-prova-1', role: 'host', consent: true });
    const host = r.session; ok('registrazione host', r.status === 201, r.status);
    const draft = { operation: 'soggiorno', stayType: 'bnb', title: 'B&B Geo Prova Molfetta', description: 'Struttura di prova isolata per test geolocalizzazione OM B&B.', price: 80, currency: 'EUR', city: molfetta.name, zone: 'Zona Libera Prova', country: molfetta.country, countryCode: molfetta.countryCode, region: molfetta.region, province: molfetta.province, postalCode: molfetta.postalCode, address: 'Via Roma 10', lat: molfetta.lat, lng: molfetta.lng, geo: { cityId: molfetta.id, zoneId: '', zoneManual: true, provider: 'photon-osm', extent: molfetta.extent }, cin: 'IT072028C1TEST123', maxGuests: 4, beds: 2, bedrooms: 1, bathrooms: 1, features: ['Wi-Fi'], houseRules: 'Check-in 15:00', bbRooms: [{ id: 'doppia', name: 'Camera Doppia', type: 'Doppia', beds: 2, maxGuests: 2, quantity: 1, price: 80, currency: 'EUR', services: [] }], photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true, status: 'pubblicato' };
    r = await req('POST', '/api/listings', draft, host);
    ok('salvataggio struttura con ID geografici e CAP', r.status === 201 && r.j.listing.geo.cityId === 'osm:R/41130' && r.j.listing.geo.zoneManual === true && r.j.listing.postalCode === '70056' && r.j.listing.countryCode === 'IT', r.j.listing && r.j.listing.geo);
    const id = r.j.listing.id;
    r = await req('GET', '/annuncio/' + id);
    ok('pagina pubblica zona/città/regione/Paese/CAP + manuale', r.status === 200 && r.tx.includes('Zona Libera Prova') && r.tx.includes('Molfetta') && r.tx.includes('Puglia') && r.tx.includes('CAP 70056') && r.tx.includes('inserita manualmente'), r.status);
    ok('pagina pubblica senza indirizzo esatto', !r.tx.includes('Via Roma 10'));
    r = await req('GET', '/api/listings?city=Molfetta');
    ok('ricerca trova struttura per città', (r.j.listings || []).some(x => x.id === id), r.j);
    // cambio città: Roma + zona selezionata dai suggerimenti
    r = await req('PATCH', '/api/listings/' + id, { ...draft, city: 'Roma', zone: 'Trastevere', region: 'Lazio', province: 'Roma Capitale', postalCode: '00153', lat: roma.lat, lng: roma.lng, geo: { cityId: roma.id, zoneId: 'osm:R/900001', zoneManual: false, provider: 'photon-osm', extent: roma.extent } }, host);
    ok('modifica città aggiorna geo/zona selezionata', r.status === 200 && r.j.listing.city === 'Roma' && r.j.listing.geo.cityId === 'osm:R/41485' && r.j.listing.geo.zoneManual === false, r.j.listing && r.j.listing.geo);
    r = await req('GET', '/annuncio/' + id);
    ok('pagina pubblica aggiornata Roma/Trastevere', r.tx.includes('Trastevere') && r.tx.includes('Roma') && r.tx.includes('Lazio'), r.status);
    // frontend: campi e autocomplete presenti
    r = await req('GET', '/');
    ok('modulo: Paese/regione/città/zona-quartiere/indirizzo/CAP', ['pbCountry', 'pbRegion', 'pbCity', 'pbZone', 'pbAddress', 'pbPostal', 'pbCitySug', 'pbZoneSug'].every(x => r.tx.includes('id="' + x + '"')) && r.tx.includes('Zona / Quartiere'), '');
    const appJs = fs.readFileSync(path.join(__dirname, 'om-app.js'), 'utf8');
    ok('frontend autocomplete collegato API geo', appJs.includes('/api/geo/cities') && appJs.includes('/api/geo/zones') && appJs.includes('inserita manualmente'));
    console.log('\nGeo B&B: ' + pass + ' passati, ' + fail + ' falliti'); process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error(e); process.exitCode = 1; } finally { if (child) child.kill(); stub.close(); try { fs.unlinkSync(dataFile); } catch (e) {} }
})();
