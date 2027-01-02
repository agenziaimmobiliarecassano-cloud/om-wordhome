// OM geo: motore geografico internazionale budget zero.
// Provider predefinito Photon (dati OpenStreetMap, ODbL: attribuzione
// richiesta) via https://photon.komoot.io — autocomplete consentito dalla
// policy Photon; il servizio pubblico Nominatim NON viene usato per
// autocomplete. Provider sostituibile con OM_GEO_PROVIDER_URL (stessa API
// Photon: /api/?q=&layer=city|district&bbox= e /reverse?lat=&lon=), es.
// istanza Photon self-hosted gratuita. Cache in memoria con TTL, coda con
// intervallo minimo tra richieste, timeout e fallback al catalogo zone
// locali gia presente in OM (nessun quartiere inventato: solo zone reali
// gia censite nel progetto o restituite da OpenStreetMap).
const PROVIDER = (process.env.OM_GEO_PROVIDER_URL || 'https://photon.komoot.io').replace(/\/$/, '');
const ATTRIBUTION = 'Dati geografici © OpenStreetMap contributors (ODbL), ricerca Photon';
const CACHE_TTL_MS = 24 * 3600 * 1000, CACHE_MAX = 600;
const MIN_INTERVAL_MS = Number(process.env.OM_GEO_MIN_INTERVAL_MS || 350);
const TIMEOUT_MS = Number(process.env.OM_GEO_TIMEOUT_MS || 6000); // timeout per tentativo (parte B)
const cache = new Map();
let queue = Promise.resolve(), lastCall = 0, fetchImpl = null, lastProviderFailAt = 0;
const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const str = (v, max) => (v == null ? '' : String(v)).trim().slice(0, max || 120);
// Photon supporta default/de/en/fr: it/es usano i nomi locali (default).
const photonLang = lang => ['de', 'en', 'fr'].includes(String(lang || '').slice(0, 2).toLowerCase()) ? String(lang).slice(0, 2).toLowerCase() : '';
const LOCAL_ZONES = {"milano": ["Centro / Duomo", "Brera", "Navigli", "Isola", "Porta Romana", "Porta Venezia", "CityLife", "San Siro", "Bicocca / Niguarda", "Lambrate", "NoLo", "Porta Nuova"], "roma": ["Centro Storico", "Trastevere", "Prati", "EUR", "San Giovanni", "Monteverde", "Parioli", "Ostiense", "Testaccio", "Flaminio", "Appio Latino", "Tiburtina"], "napoli": ["Centro Storico", "Chiaia", "Vomero", "Posillipo", "Fuorigrotta", "Mergellina", "Arenella", "Sanità"], "torino": ["Centro", "Crocetta", "San Salvario", "Vanchiglia", "Aurora", "Santa Rita", "Mirafiori", "Borgo Po"], "firenze": ["Centro Storico", "Oltrarno", "Campo di Marte", "Novoli", "Isolotto", "San Frediano"], "venezia": ["San Marco", "Cannaregio", "Dorsoduro", "Castello", "Santa Croce", "Lido", "Mestre"], "genova": ["Centro", "Carignano", "Albaro", "Foce", "Sampierdarena", "Nervi"], "bologna": ["Centro", "Santo Stefano", "Saragozza", "San Donato", "Bolognina", "Murri"], "palermo": ["Centro", "Politeama", "Mondello", "Borgo Vecchio", "Uditore"], "bari": ["Centro / Murat", "Poggiofranco", "San Pasquale", "Japigia", "Torre a Mare", "Palese"], "catania": ["Centro", "Borgo", "Ognina", "San Giovanni Galermo"], "verona": ["Centro Storico", "Borgo Trento", "Borgo Roma", "San Zeno", "Veronetta"], "padova": ["Centro", "Arcella", "Guizza", "Forcellini"], "trieste": ["Centro", "Barcola", "San Giovanni", "Opicina"], "brescia": ["Centro", "San Polo", "Mompiano", "Brescia Due"], "parma": ["Centro", "Oltretorrente", "Cittadella"], "modena": ["Centro", "Buon Pastore", "San Faustino"], "perugia": ["Centro", "Elce", "San Sisto"], "cagliari": ["Centro", "Poetto", "Pirri", "Is Mirrionis"], "rimini": ["Centro", "Marina Centro", "Viserbella", "Rivabella"], "salerno": ["Centro", "Pastena", "Torrione"], "sassari": ["Centro", "Latte Dolce", "Li Punti"], "latina": ["Centro", "Latina Scalo", "Borgo Piave"], "monza": ["Centro", "San Fruttuoso", "Triante"], "siracusa": ["Ortigia", "Centro", "Tiche"], "pescara": ["Centro", "Portanuova", "Colli"], "bergamo": ["Città Alta", "Città Bassa", "Redona"], "trento": ["Centro", "Cristo Re", "Povo"], "vicenza": ["Centro", "Laghetto", "Pomari"], "bolzano": ["Centro", "Gries", "Oltrisarco"], "novara": ["Centro", "Sant'Agabio", "Veveri"], "ancona": ["Centro", "Posatora", "Torrette"], "arezzo": ["Centro", "Saione", "Olmo"], "udine": ["Centro", "San Gottardo", "Cussignacco"], "lecce": ["Centro Storico", "Santa Rosa", "Leuca"], "pesaro": ["Centro", "Baia Flaminia", "Villa Fastiggi"], "alessandria": ["Centro", "Cristo", "Spinetta"], "pisa": ["Centro", "Porta a Lucca", "Cisanello"], "catanzaro": ["Centro", "Lido", "Sala"], "pistoia": ["Centro", "Bottegone", "Sant'Agostino"], "lucca": ["Centro Storico", "San Concordio", "Sant'Anna"], "brindisi": ["Centro", "Casale", "Commenda"], "treviso": ["Centro", "San Paolo", "Fiera"], "como": ["Centro", "Camerlata", "Breccia"], "varese": ["Centro", "Biumo", "Sant'Ambrogio"], "molfetta": ["Centro", "Lungomare", "Madonna dei Martiri", "Zona Industriale"], "bisceglie": ["Centro", "Lungomare", "Sant'Andrea"], "bitonto": ["Centro Storico", "Palombaio", "Mariotto"], "giovinazzo": ["Centro", "Lungomare", "Terza Cala"], "trani": ["Centro", "Lungomare", "Colonna"], "terlizzi": ["Centro", "Zona Industriale"], "ruvo": ["Centro Storico", "Zona Industriale"], "corato": ["Centro", "Zona Industriale"], "londra": ["Central London", "Kensington", "Chelsea", "Notting Hill", "Camden", "Islington", "Hackney", "Greenwich", "Richmond", "Hampstead", "Fulham", "Clapham"], "london": ["Central London", "Kensington", "Chelsea", "Notting Hill", "Camden", "Islington", "Hackney", "Greenwich", "Richmond", "Hampstead", "Fulham", "Clapham"], "parigi": ["Le Marais", "Saint-Germain", "Montmartre", "Bastille", "Latin Quarter", "Canal Saint-Martin", "Batignolles", "Belleville"], "paris": ["Le Marais", "Saint-Germain", "Montmartre", "Bastille", "Latin Quarter", "Canal Saint-Martin", "Batignolles", "Belleville"], "berlino": ["Mitte", "Kreuzberg", "Prenzlauer Berg", "Charlottenburg", "Friedrichshain", "Neukölln", "Schöneberg"], "berlin": ["Mitte", "Kreuzberg", "Prenzlauer Berg", "Charlottenburg", "Friedrichshain", "Neukölln", "Schöneberg"], "madrid": ["Centro", "Salamanca", "Chamberí", "Malasaña", "Chueca", "Retiro", "Arganzuela", "Tetuán"], "barcellona": ["Eixample", "Gràcia", "Gothic Quarter", "El Born", "Sants", "Les Corts", "Sarrià", "Poblenou"], "lisbona": ["Baixa", "Chiado", "Alfama", "Príncipe Real", "Campo de Ourique", "Avenidas Novas", "Parque das Nações"], "amsterdam": ["Centrum", "Jordaan", "De Pijp", "Oud-West", "Oost", "Noord", "Zuid"], "bruxelles": ["Centre", "Ixelles", "Saint-Gilles", "Etterbeek", "Uccle", "Schaerbeek"], "vienna": ["Innere Stadt", "Leopoldstadt", "Landstraße", "Wieden", "Neubau", "Josefstadt", "Döbling"], "zurigo": ["Altstadt", "Enge", "Wiedikon", "Hottingen", "Oerlikon", "Seefeld"], "ginevra": ["Eaux-Vives", "Plainpalais", "Champel", "Carouge", "Pâquis"], "praga": ["Staré Město", "Vinohrady", "Žižkov", "Holešovice", "Smíchov", "Dejvice"], "varsavia": ["Śródmieście", "Mokotów", "Wola", "Praga-Południe", "Żoliborz", "Ursynów"], "budapest": ["Belváros", "Terézváros", "Erzsébetváros", "Józsefváros", "Buda Castle", "Újbuda"], "atene": ["Plaka", "Kolonaki", "Koukaki", "Exarcheia", "Pangrati", "Glyfada"], "istanbul": ["Beyoğlu", "Beşiktaş", "Kadıköy", "Üsküdar", "Şişli", "Fatih", "Bakırköy"], "mosca": ["Central", "Arbat", "Tverskoy", "Zamoskvorechye", "Khamovniki", "Presnensky", "Yakimanka"], "moscow": ["Central", "Arbat", "Tverskoy", "Zamoskvorechye", "Khamovniki", "Presnensky", "Yakimanka"], "dubai": ["Downtown Dubai", "Dubai Marina", "Jumeirah Lake Towers", "Business Bay", "Palm Jumeirah", "Jumeirah Village Circle", "Arabian Ranches", "Dubai Hills", "Jumeirah", "Deira"], "abu dhabi": ["Corniche", "Al Reem Island", "Saadiyat Island", "Yas Island", "Khalifa City", "Al Raha Beach"], "doha": ["West Bay", "The Pearl", "Lusail", "Al Sadd", "Msheireb"], "riyadh": ["Al Olaya", "Al Malaz", "Hittin", "Al Nakheel", "Diplomatic Quarter"], "il cairo": ["Zamalek", "Maadi", "New Cairo", "Heliopolis", "Garden City", "Nasr City"], "marrakech": ["Medina", "Guéliz", "Hivernage", "Palmeraie", "Agdal"], "lagos": ["Lekki", "Ikoyi", "Victoria Island", "Ikeja", "Ajah", "Surulere"], "nairobi": ["Westlands", "Kilimani", "Karen", "Lavington", "Runda", "Upper Hill"], "johannesburg": ["Sandton", "Rosebank", "Melville", "Parkhurst", "Fourways", "Randburg", "Soweto"], "citta del capo": ["City Bowl", "Sea Point", "Camps Bay", "Constantia", "Claremont", "Observatory", "Woodstock"], "tokyo": ["Shinjuku", "Shibuya", "Minato", "Chiyoda", "Setagaya", "Meguro", "Nakano", "Toshima", "Chuo", "Koto"], "tokio": ["Shinjuku", "Shibuya", "Minato", "Chiyoda", "Setagaya", "Meguro", "Nakano", "Toshima", "Chuo", "Koto"], "osaka": ["Kita", "Chuo", "Nishi", "Tennoji", "Yodogawa", "Abeno"], "kyoto": ["Nakagyo", "Higashiyama", "Sakyo", "Kita", "Ukyo"], "seul": ["Gangnam", "Mapo", "Jongno", "Jung", "Yongsan", "Seongdong", "Songpa"], "seoul": ["Gangnam", "Mapo", "Jongno", "Jung", "Yongsan", "Seongdong", "Songpa"], "pechino": ["Dongcheng", "Xicheng", "Chaoyang", "Haidian", "Fengtai", "Shijingshan"], "shanghai": ["Huangpu", "Jing'an", "Xuhui", "Pudong", "Changning", "Yangpu"], "bangkok": ["Sukhumvit", "Silom", "Sathorn", "Thonglor", "Ari", "Chatuchak"], "giakarta": ["Central Jakarta", "South Jakarta", "Kemang", "Menteng", "Kelapa Gading"], "jakarta": ["Central Jakarta", "South Jakarta", "Kemang", "Menteng", "Kelapa Gading"], "kuala lumpur": ["KLCC", "Bangsar", "Mont Kiara", "Damansara", "Cheras", "Ampang"], "singapore": ["Orchard", "Marina Bay", "Tiong Bahru", "Holland Village", "Tampines", "Woodlands"], "manila": ["Makati", "Bonifacio Global City", "Quezon City", "Pasig", "Mandaluyong"], "mumbai": ["Bandra", "Andheri", "Powai", "Lower Parel", "Juhu", "Colaba", "Malad"], "delhi": ["South Delhi", "Connaught Place", "Karol Bagh", "Dwarka", "Rohini", "Saket"], "bangalore": ["Koramangala", "Indiranagar", "Whitefield", "HSR Layout", "Jayanagar", "Hebbal"], "sydney": ["CBD", "Surry Hills", "Bondi", "Manly", "Newtown", "Chatswood", "Parramatta"], "melbourne": ["CBD", "Fitzroy", "Richmond", "South Yarra", "Brunswick", "St Kilda", "Footscray"], "auckland": ["CBD", "Ponsonby", "Parnell", "Newmarket", "Takapuna", "Mount Eden"], "new york": ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island", "Upper West Side", "Upper East Side", "Williamsburg", "Astoria", "Harlem"], "los angeles": ["Downtown", "Santa Monica", "Venice", "Silver Lake", "West Hollywood", "Beverly Hills", "Pasadena", "Long Beach"], "chicago": ["Loop", "Lincoln Park", "Logan Square", "Hyde Park", "Wicker Park", "River North"], "houston": ["Downtown", "Montrose", "The Heights", "Midtown", "River Oaks", "Katy"], "miami": ["Brickell", "Miami Beach", "Wynwood", "Coral Gables", "Coconut Grove", "Little Havana"], "toronto": ["Downtown", "Yorkville", "Liberty Village", "Leslieville", "The Beaches", "North York", "Etobicoke", "Scarborough"], "vancouver": ["Downtown", "Kitsilano", "Mount Pleasant", "Commercial Drive", "West End", "Yaletown"], "montreal": ["Downtown", "Plateau Mont-Royal", "Mile End", "Griffintown", "Verdun", "Outremont"], "citta del messico": ["Condesa", "Roma Norte", "Polanco", "Coyoacán", "Narvarte", "Del Valle", "Santa Fe", "Centro Histórico"], "mexico city": ["Condesa", "Roma Norte", "Polanco", "Coyoacán", "Narvarte", "Del Valle", "Santa Fe", "Centro Histórico"], "san paolo": ["Pinheiros", "Vila Madalena", "Moema", "Itaim Bibi", "Jardins", "Perdizes", "Santana", "Mooca"], "sao paulo": ["Pinheiros", "Vila Madalena", "Moema", "Itaim Bibi", "Jardins", "Perdizes", "Santana", "Mooca"], "rio de janeiro": ["Copacabana", "Ipanema", "Leblon", "Botafogo", "Flamengo", "Barra da Tijuca", "Tijuca"], "buenos aires": ["Palermo", "Recoleta", "Belgrano", "San Telmo", "Caballito", "Puerto Madero", "Núñez"], "santiago": ["Providencia", "Las Condes", "Vitacura", "Ñuñoa", "Santiago Centro", "La Reina"], "lima": ["Miraflores", "San Isidro", "Barranco", "Surco", "La Molina", "San Borja"], "bogota": ["Chapinero", "Usaquén", "Zona Rosa", "Chicó", "La Candelaria", "Suba", "Engativá"], "cali": ["San Fernando", "Granada", "Ciudad Jardín", "El Peñón", "Normandía", "Valle del Lili", "Pance", "San Antonio", "Versalles", "Tequendama"], "medellin": ["El Poblado", "Laureles", "Envigado", "Belén", "Sabaneta", "Robledo"], "barranquilla": ["Riomar", "Alto Prado", "Villa Country", "El Golf", "Ciudad Jardín"], "cartagena": ["Bocagrande", "Castillogrande", "Manga", "Centro Histórico", "Crespo", "Zona Norte"], "quito": ["La Carolina", "González Suárez", "Cumbayá", "Centro Histórico", "La Mariscal", "Valle de los Chillos"], "caracas": ["Altamira", "Las Mercedes", "Chacao", "El Hatillo", "La Castellana"], "montevideo": ["Pocitos", "Punta Gorda", "Carrasco", "Ciudad Vieja", "Cordón", "Malvín"], "barcelona": ["Eixample", "Gràcia", "Gothic Quarter", "El Born", "Sants", "Les Corts", "Sarrià", "Poblenou"], "cape town": ["City Bowl", "Sea Point", "Camps Bay", "Constantia", "Claremont", "Observatory", "Woodstock"]};
function localZones(city, q) {
  const list = LOCAL_ZONES[norm(city)] || [];
  const nq = norm(q);
  return list.filter(z => !nq || norm(z).includes(nq)).map(name => ({ id: 'om-local:' + norm(city) + ':' + norm(name), name, city: str(city, 80), source: 'catalogo OM', manual: false }));
}
// Fallback citta dal catalogo OM quando Photon e giu o risponde vuoto:
// una voce per gruppo alias (londra/london...), nome display nella lingua
// della query (mai chiave grezza minuscola), nessuna coordinata/paese
// inventati: dati da completare manualmente.
const CITY_GROUPS = [
  { keys: ['londra', 'london'], it: 'Londra', en: 'London' },
  { keys: ['parigi', 'paris'], it: 'Parigi', en: 'Paris' },
  { keys: ['berlino', 'berlin'], it: 'Berlino', en: 'Berlin' },
  { keys: ['mosca', 'moscow'], it: 'Mosca', en: 'Moscow' },
  { keys: ['barcellona', 'barcelona'], it: 'Barcellona', en: 'Barcelona' },
  { keys: ['citta del capo', 'cape town'], it: 'Città del Capo', en: 'Cape Town' },
  { keys: ['san paolo', 'sao paulo'], it: 'San Paolo', en: 'São Paulo' },
  { keys: ['citta del messico', 'mexico city'], it: 'Città del Messico', en: 'Mexico City' },
  { keys: ['seul', 'seoul'], it: 'Seul', en: 'Seoul' },
  { keys: ['tokio', 'tokyo'], it: 'Tokio', en: 'Tokyo' },
  { keys: ['giakarta', 'jakarta'], it: 'Giakarta', en: 'Jakarta' },
  { keys: ['pechino'], it: 'Pechino', en: 'Beijing' },
  { keys: ['il cairo'], it: 'Il Cairo', en: 'Cairo' },
];
const DISPLAY_SPECIAL = { citta: 'Città', de: 'de', del: 'del', di: 'di', il: 'Il' };
function displayCity(key) {
  return key.split(' ').map((w, i) => (i > 0 && DISPLAY_SPECIAL[w]) || (w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
function localCityFallback(q, lang) {
  const nq = norm(q); if (nq.length < 2) return [];
  const grouped = new Map();
  for (const g of CITY_GROUPS) for (const k of g.keys) grouped.set(k, g);
  const groups = [...CITY_GROUPS];
  for (const k of Object.keys(LOCAL_ZONES)) {
    if (!grouped.has(k)) groups.push({ keys: [k], it: displayCity(k), en: displayCity(k) });
  }
  const en = String(lang || '').slice(0, 2).toLowerCase() === 'en';
  const scored = [];
  for (const g of groups) {
    let best = -1;
    for (const k of g.keys) {
      if (k === nq) best = Math.max(best, 3);
      else if (k.startsWith(nq)) best = Math.max(best, 2);
      else if (k.includes(nq)) best = Math.max(best, 1);
    }
    if (best < 0) continue;
    const name = en ? g.en : g.it;
    scored.push({ score: best, r: {
      id: 'om-local:' + g.keys[0], name, city: name, country: '', countryCode: '',
      region: '', province: '', postalCode: '', lat: null, lng: null, extent: null,
      source: 'catalogo OM', manual: true, fallback: true } });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 8).map(x => x.r);
}
const FALLBACK_ERROR = 'Ricerca geografica temporaneamente non disponibile: città dal catalogo OM, completa i dati manualmente.';
function normalizeFeature(f, kind) {
  const p = (f && f.properties) || {}, c = (f && f.geometry && f.geometry.coordinates) || [];
  const name = str(p.name, 120); if (!name) return null;
  const extent = Array.isArray(p.extent) && p.extent.length === 4 ? p.extent.map(Number) : null;
  return {
    id: 'osm:' + str(p.osm_type, 2) + '/' + str(p.osm_id, 20),
    kind, name,
    city: kind === 'city' ? name : str(p.city || p.locality || '', 120),
    zone: kind === 'zone' ? name : '',
    region: str(p.state || '', 120), province: str(p.county || '', 120),
    country: str(p.country || '', 80), countryCode: str(p.countrycode || '', 2).toUpperCase(),
    postalCode: str(p.postcode || '', 16),
    lat: Number.isFinite(Number(c[1])) ? Number(c[1]) : null,
    lng: Number.isFinite(Number(c[0])) ? Number(c[0]) : null,
    extent: extent && extent.every(Number.isFinite) ? extent : null,
    osmType: str(p.osm_type, 2), osmId: str(p.osm_id, 20),
    placeType: str(p.osm_value || p.type || '', 40),
    source: 'OpenStreetMap via Photon', manual: false,
  };
}
async function providerGet(path) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.v;
  const run = async () => {
    const wait = Math.max(0, lastCall + MIN_INTERVAL_MS - Date.now());
    if (wait) await new Promise(r => setTimeout(r, wait));
    lastCall = Date.now();
    const doFetch = fetchImpl || globalThis.fetch;
    // Controller/timer nuovi per tentativo; retry 1 volta solo su errore
    // rete o HTTP 5xx, mai dopo abort/timeout, mai su 4xx.
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
      try {
        const r = await doFetch(PROVIDER + path, { headers: { accept: 'application/json', 'user-agent': 'OMHOME/1.0 (omhome.it)' }, signal: ctrl ? ctrl.signal : undefined });
        if (r && r.status >= 500 && attempt === 0) {
          lastErr = new Error('provider HTTP ' + r.status);
          await new Promise(res => setTimeout(res, 600));
          continue;
        }
        if (!r || !r.ok) { const e = new Error('provider HTTP ' + (r && r.status)); e.noRetry = true; throw e; }
        const v = await r.json();
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
        cache.set(path, { t: Date.now(), v });
        return v;
      } catch (e) {
        lastErr = e;
        if (e && (e.name === 'AbortError' || e.noRetry)) { lastProviderFailAt = Date.now(); throw e; }
        if (attempt === 1) { lastProviderFailAt = Date.now(); throw e; }
        await new Promise(res => setTimeout(res, 600));
      } finally { if (timer) clearTimeout(timer); }
    }
    lastProviderFailAt = Date.now();
    throw lastErr;
  };
  queue = queue.then(run, run);
  return queue;
}
const CITY_ALIAS = { londra: 'London', parigi: 'Paris', berlino: 'Berlin', 'nuova york': 'New York', monaco: 'Munich', vienna: 'Wien', praga: 'Praha', lisbona: 'Lisboa', atene: 'Athina', varsavia: 'Warszawa', copenaghen: 'Copenhagen', stoccolma: 'Stockholm', ginevra: 'Geneva', zurigo: 'Zurich', bruxelles: 'Brussels', siviglia: 'Sevilla', barcellona: 'Barcelona', marsiglia: 'Marseille', amburgo: 'Hamburg', colonia: 'Köln', francoforte: 'Frankfurt', edimburgo: 'Edinburgh', dublino: 'Dublin', mosca: 'Moscow', pechino: 'Beijing', tokio: 'Tokyo', seul: 'Seoul' };
async function searchCities(q, lang, limit) {
  const rawQ = str(q, 80);
  q = CITY_ALIAS[norm(q)] || rawQ; if (q.length < 2) return { results: [], provider: 'photon', attribution: ATTRIBUTION };
  const fallback = localCityFallback(rawQ, lang);
  const fallbackResponse = () => ({ results: fallback, provider: 'photon+om-local', error: FALLBACK_ERROR, attribution: ATTRIBUTION });
  // Negative-cache 60s: provider appena fallito + match locale = risposta
  // immediata dal catalogo, senza aspettare il timeout a ogni tasto.
  if (fallback.length && Date.now() - lastProviderFailAt < 60000) return fallbackResponse();
  const l = photonLang(lang);
  const path = '/api/?q=' + encodeURIComponent(q) + '&limit=' + Math.min(12, Math.max(1, limit || 8)) + '&layer=city' + (l ? '&lang=' + l : '');
  try {
    const d = await providerGet(path);
    const seen = new Set(), results = [];
    for (const f of (d.features || [])) { const r = normalizeFeature(f, 'city'); if (r && !seen.has(r.id)) { seen.add(r.id); results.push(r); } }
    if (!results.length && fallback.length) return fallbackResponse();
    return { results, provider: 'photon', attribution: ATTRIBUTION };
  } catch (e) {
    if (fallback.length) return fallbackResponse();
    return { results: [], provider: 'photon', error: 'Ricerca geografica temporaneamente non disponibile: puoi inserire i dati manualmente.', attribution: ATTRIBUTION };
  }
}
async function searchZones(opts) {
  const o = opts || {}, q = str(o.q, 80), city = str(o.city, 80);
  const local = localZones(city, q);
  let remote = [], error = '';
  if (q.length >= 2 && Array.isArray(o.extent) && o.extent.length === 4) {
    // extent Photon: [minLon, maxLat, maxLon, minLat]; bbox: minLon,minLat,maxLon,maxLat
    const e = o.extent.map(Number);
    if (e.every(Number.isFinite)) {
      const bbox = [e[0], e[3], e[2], e[1]].join(',');
      const l = photonLang(o.lang);
      try {
        const d = await providerGet('/api/?q=' + encodeURIComponent(q) + '&limit=12&layer=district&bbox=' + bbox + (l ? '&lang=' + l : ''));
        remote = (d.features || []).map(f => normalizeFeature(f, 'zone')).filter(Boolean)
          .filter(z => !z.countryCode || !o.countryCode || z.countryCode === String(o.countryCode).toUpperCase())
          .filter(z => z.lat == null || (z.lng >= e[0] - 0.05 && z.lng <= e[2] + 0.05 && z.lat >= e[3] - 0.05 && z.lat <= e[1] + 0.05));
      } catch (err) { error = 'Zone OpenStreetMap temporaneamente non disponibili: restano le zone del catalogo OM o l’inserimento manuale.'; }
    }
  }
  const seen = new Set(), results = [];
  for (const z of [...remote, ...local]) { const k = norm(z.name); if (!seen.has(k)) { seen.add(k); results.push(z); } }
  return { results: results.slice(0, 20), provider: 'photon+om-local', error, attribution: ATTRIBUTION };
}
async function reverse(lat, lng, lang) {
  lat = Number(lat); lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { result: null, error: 'Coordinate non valide.' };
  const l = photonLang(lang);
  try {
    const d = await providerGet('/reverse?lat=' + lat + '&lon=' + lng + (l ? '&lang=' + l : ''));
    const f = (d.features || [])[0];
    if (!f) return { result: null, provider: 'photon', attribution: ATTRIBUTION };
    const p = f.properties || {};
    const r = normalizeFeature(f, 'place');
    r.city = str(p.city || p.locality || (p.type === 'city' ? p.name : ''), 120);
    r.zone = str(p.district || '', 120); r.address = str([p.street, p.housenumber].filter(Boolean).join(' '), 160);
    return { result: r, provider: 'photon', attribution: ATTRIBUTION };
  } catch (e) { return { result: null, provider: 'photon', error: 'Reverse geocoding temporaneamente non disponibile.', attribution: ATTRIBUTION }; }
}
// Sanitizza l'oggetto geo salvato sul listing: solo ID ed etichette
// selezionate, zona manuale chiaramente etichettata, nessun dato libero.
function sanitizeGeoInput(b) {
  const g = (b && typeof b.geo === 'object' && b.geo) ? b.geo : {};
  const idOk = v => /^(osm:[NWR]\/\d{1,20}|om-local:[a-z0-9 :\-']{1,120})$/.test(str(v, 140)) ? str(v, 140) : '';
  const extent = Array.isArray(g.extent) && g.extent.length === 4 && g.extent.every(x => Number.isFinite(Number(x))) ? g.extent.map(Number) : null;
  return {
    cityId: idOk(g.cityId), zoneId: idOk(g.zoneId),
    zoneManual: g.zoneManual === true,
    provider: str(g.provider, 40) || (idOk(g.cityId) ? 'photon-osm' : 'manuale'),
    extent, selectedAt: str(g.selectedAt, 30),
  };
}
module.exports = { searchCities, searchZones, reverse, sanitizeGeoInput, localZones, localCityFallback, normalizeFeature, ATTRIBUTION, PROVIDER, _setFetch: f => { fetchImpl = f; cache.clear(); lastProviderFailAt = 0; }, _cacheSize: () => cache.size };
