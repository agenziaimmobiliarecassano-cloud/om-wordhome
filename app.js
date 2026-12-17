// OM app: account, pubblicazione annunci, scheda ricerca + notifiche match, soggiorni B&B.
// Persistenza: se SUPABASE_URL e SUPABASE_SERVICE_KEY sono impostati su Render, lo store
// (account, annunci OM, schede, notifiche, prenotazioni) viene caricato/salvato nella
// tabella gratuita om_store di Supabase e sopravvive a riavvii/redeploy Render.
// Senza quelle variabili resta il comportamento precedente (memoria / OM_DATA_FILE),
// utile per test locali ma NON per utenti reali: Render gratuito azzera memoria e disco.
const crypto = require('crypto');
const fs = require('fs');

const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const str = (v, max) => (v == null ? '' : String(v)).trim().slice(0, max || 300);
const num = (v, min, max) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
const int = (v, min, max) => { const n = num(v, min, max); return n == null ? null : Math.round(n); };
const id = p => p + '_' + crypto.randomBytes(9).toString('hex');
const now = () => new Date().toISOString();
const ROLES = ['visitatore', 'privato', 'agenzia', 'host'];
const OPS = ['vendita', 'affitto', 'soggiorno'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function emptyStore() { return { users: [], sessions: {}, listings: [], profiles: [], notifications: [], bookings: [], serviceRequests: [], favorites: [], reviews: [], messages: [] }; }
let store = emptyStore();
const DATA_FILE = process.env.OM_DATA_FILE || '';
if (DATA_FILE) { try { store = Object.assign(emptyStore(), JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))); } catch (e) { /* primo avvio */ } }
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const SB_ON = !!(SB_URL && SB_KEY);
let saveTimer = null, saving = false, saveAgain = false, sbLoaded = false, sbError = '';
const sbHeaders = () => SB_KEY.startsWith('sb_') ? { apikey: SB_KEY } : { apikey: SB_KEY, authorization: 'Bearer ' + SB_KEY };
async function sbSave() {
  if (saving) { saveAgain = true; return; }
  saving = true;
  try {
    const r = await fetch(SB_URL + '/rest/v1/om_store', {
      method: 'POST',
      headers: { ...sbHeaders(), 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ id: 'main', data: store, updated_at: now() })
    });
    if (!r.ok) console.error('OM supabase save', r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error('OM supabase save', e.message); }
  saving = false;
  if (saveAgain) { saveAgain = false; sbSave(); }
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (DATA_FILE) { try { fs.writeFileSync(DATA_FILE, JSON.stringify(store)); } catch (e) { console.error('OM save', e.message); } }
    if (SB_ON && sbLoaded) sbSave();
  }, 50);
}
// Da chiamare prima di listen(): carica lo store persistente, se configurato.
async function init() {
  if (!SB_ON) return { persistent: false };
  try {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SB_URL) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(SB_URL)) throw new Error('SUPABASE_URL non valido');
    const r = await fetch(SB_URL + '/rest/v1/om_store?id=eq.main&select=data', { headers: sbHeaders(), signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('load ' + r.status);
    const rows = await r.json();
    if (rows && rows[0] && rows[0].data) store = Object.assign(emptyStore(), rows[0].data);
    sbLoaded = true;
    return { persistent: true, users: store.users.length, listings: store.listings.length };
  } catch (e) { sbError = e.message; console.error('OM supabase load', e.message); return { persistent: false, error: e.message, failClosed: true }; }
}

// ---------- account ----------
function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 64).toString('hex'); }
function publicUser(u) { return { id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || '', agencyName: u.agencyName || '', createdAt: u.createdAt }; }
function register(b) {
  const name = str(b.name, 80), email = norm(b.email), pw = String(b.password || '');
  const role = ROLES.includes(b.role) ? b.role : 'visitatore';
  if (name.length < 2) return { error: 'Inserisci il tuo nome.' };
  if (!EMAIL_RE.test(email)) return { error: 'Email non valida.' };
  if (pw.length < 8) return { error: 'Password di almeno 8 caratteri.' };
  if (b.consent !== true) return { error: 'Serve il consenso privacy per registrarsi.' };
  if (role === 'agenzia' && str(b.agencyName, 120).length < 2) return { error: 'Inserisci il nome dell’agenzia.' };
  if (store.users.some(u => u.email === email)) return { error: 'Email già registrata: accedi.' };
  const salt = crypto.randomBytes(16).toString('hex');
  const u = { id: id('usr'), name, email, role, phone: str(b.phone, 30), agencyName: str(b.agencyName, 120), salt, pwHash: hashPw(pw, salt), createdAt: now() };
  store.users.push(u); save();
  return { user: publicUser(u), token: newSession(u) };
}
function newSession(u) {
  const t = crypto.randomBytes(32).toString('hex');
  store.sessions[t] = { userId: u.id, exp: Date.now() + 30 * 24 * 3600 * 1000 };
  save(); return t;
}
function login(b) {
  const u = store.users.find(x => x.email === norm(b.email));
  if (!u || !crypto.timingSafeEqual(Buffer.from(hashPw(String(b.password || ''), u.salt)), Buffer.from(u.pwHash)))
    return { error: 'Email o password non corrette.' };
  return { user: publicUser(u), token: newSession(u) };
}
function authUser(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const s = store.sessions[t];
  if (!s || s.exp < Date.now()) return null;
  return store.users.find(u => u.id === s.userId) || null;
}

// ---------- annunci ----------
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const DOC_RE = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;
const VID_RE = /^data:video\/(mp4|webm);base64,[A-Za-z0-9+/=]+$/;
const isHttps = s => /^https:\/\/[^\s]{4,500}$/.test(s || '');

function validateListing(b, user) {
  const L = {
    id: id('ann'), ownerId: user.id, ownerName: user.name, ownerRole: user.role,
    agencyName: user.role === 'agenzia' ? (str(b.agencyName, 120) || user.agencyName) : '',
    operation: OPS.includes(b.operation) ? b.operation : '',
    title: str(b.title, 140), description: str(b.description, 4000),
    type: str(b.type, 40) || 'Appartamento',
    price: num(b.price, 1, 1e10), currency: str(b.currency, 3).toUpperCase() || 'EUR',
    city: str(b.city, 80), zone: str(b.zone, 80), country: str(b.country, 60) || 'Italia',
    address: str(b.address, 160),
    lat: num(b.lat, -90, 90), lng: num(b.lng, -180, 180),
    sqm: int(b.sqm, 5, 100000), rooms: int(b.rooms, 1, 100), bedrooms: int(b.bedrooms, 0, 100),
    bathrooms: int(b.bathrooms, 0, 100), floor: str(b.floor, 30), energyClass: str(b.energyClass, 10),
    features: Array.isArray(b.features) ? b.features.map(f => str(f, 40)).filter(Boolean).slice(0, 30) : [],
    photos: [], videoUrl: '', videoData: '', floorplan: '', floorplanUrl: '',
    contactEmail: norm(b.contactEmail), contactPhone: str(b.contactPhone, 30),
    whatsapp: str(b.whatsapp, 30),
    // soggiorni / B&B
    cin: str(b.cin, 40).toUpperCase(), maxGuests: int(b.maxGuests, 1, 100), beds: int(b.beds, 1, 100),
    cleaningFee: num(b.cleaningFee, 0, 100000) || 0, touristTaxPerPersonNight: num(b.touristTaxPerPersonNight, 0, 1000) || 0,
    minNights: int(b.minNights, 1, 365) || 1, checkIn: str(b.checkIn, 20), checkOut: str(b.checkOut, 20),
    houseRules: str(b.houseRules, 1000), cancellation: str(b.cancellation, 500),
    blockedDates: Array.isArray(b.blockedDates) ? b.blockedDates.filter(d => d && /^\d{4}-\d{2}-\d{2}$/.test(d.from) && /^\d{4}-\d{2}-\d{2}$/.test(d.to) && d.from <= d.to).slice(0, 100) : [],
    views: 0, status: 'pubblicato', moderation: 'verifica in corso', createdAt: now(),
  };
  if (!L.operation) return { error: 'Scegli vendita, affitto o soggiorno B&B.' };
  if (L.title.length < 8) return { error: 'Titolo troppo corto (almeno 8 caratteri).' };
  if (L.description.length < 30) return { error: 'Descrizione troppo corta (almeno 30 caratteri): racconta l’immobile.' };
  if (!L.price) return { error: L.operation === 'soggiorno' ? 'Inserisci il prezzo a notte.' : 'Inserisci il prezzo.' };
  if (!L.city) return { error: 'Inserisci la città.' };
  if (L.contactEmail && !EMAIL_RE.test(L.contactEmail)) return { error: 'Email di contatto non valida.' };
  if (b.truthful !== true) return { error: 'Dichiara che l’annuncio è vero e che puoi pubblicarlo.' };
  if (b.consent !== true) return { error: 'Serve il consenso privacy.' };
  const photos = Array.isArray(b.photos) ? b.photos : [];
  if (photos.length > 20) return { error: 'Massimo 20 foto.' };
  for (const p of photos) {
    if (typeof p !== 'string' || !IMG_RE.test(p) || p.length > 1200000) return { error: 'Una foto non è valida o è troppo pesante: riprova, OM le riduce in automatico.' };
    L.photos.push(p);
  }
  if (b.videoUrl) { if (!isHttps(str(b.videoUrl, 500))) return { error: 'Link video non valido (https).' }; L.videoUrl = str(b.videoUrl, 500); }
  if (b.videoData) {
    if (typeof b.videoData !== 'string' || !VID_RE.test(b.videoData) || b.videoData.length > 6000000)
      return { error: 'Video caricato troppo pesante (max circa 4 MB): usa il link YouTube/Vimeo.' };
    L.videoData = b.videoData;
  }
  if (b.floorplan) {
    if (typeof b.floorplan !== 'string' || !DOC_RE.test(b.floorplan) || b.floorplan.length > 2000000)
      return { error: 'Planimetria non valida o troppo pesante (immagine o PDF, max circa 1,5 MB).' };
    L.floorplan = b.floorplan;
  }
  if (b.floorplanUrl) { if (!isHttps(str(b.floorplanUrl, 500))) return { error: 'Link planimetria non valido (https).' }; L.floorplanUrl = str(b.floorplanUrl, 500); }
  if (L.operation === 'soggiorno') {
    if (norm(L.country) === 'italia' && !L.cin) return { error: 'Per i soggiorni in Italia il codice CIN è obbligatorio.' };
    if (!L.maxGuests) return { error: 'Indica quanti ospiti può accogliere.' };
  }
  // Contatti nel testo pubblico rimossi (regole OM: richieste tramite OM,
  // numero/email solo nei campi contatto scelti dall'inserzionista) e foto
  // duplicate scartate; l'annuncio segnala cosa e stato ripulito.
  L.warnings = [];
  const stripContacts = t => t
    .replace(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g, '[contatto tramite OM]')
    .replace(/(?:\+\d{1,3}[\s.-]?)?(?:\d[\s.-]?){8,}\d/g, m => (m.replace(/\D/g, '').length >= 9 ? '[contatto tramite OM]' : m));
  const cleanTitle = stripContacts(L.title), cleanDesc = stripContacts(L.description);
  if (cleanTitle !== L.title || cleanDesc !== L.description) L.warnings.push('Telefono/email rimossi dal testo: i contatti passano da OM.');
  L.title = cleanTitle; L.description = cleanDesc;
  const seenPhoto = new Set();
  L.photos = L.photos.filter(p => { const h = crypto.createHash('sha256').update(p).digest('hex'); if (seenPhoto.has(h)) return false; seenPhoto.add(h); return true; });
  if (L.price && L.sqm && L.operation === 'vendita' && L.currency === 'EUR') {
    const eurMq = L.price / L.sqm;
    if (eurMq < 200 || eurMq > 40000) L.warnings.push('Prezzo al mq insolito (' + Math.round(eurMq).toLocaleString('it-IT') + ' €/mq): controlla prezzo e superficie.');
  }
  L.mapUrl = (L.lat != null && L.lng != null)
    ? 'https://www.openstreetmap.org/?mlat=' + L.lat + '&mlon=' + L.lng + '#map=16/' + L.lat + '/' + L.lng
    : 'https://www.openstreetmap.org/search?query=' + encodeURIComponent([L.address, L.zone, L.city, L.country].filter(Boolean).join(', '));
  return { listing: L };
}

// ---------- scheda ricerca + match ----------
function validateProfile(b, user) {
  const P = {
    id: id('ric'), userId: user.id,
    operation: OPS.includes(b.operation) ? b.operation : 'vendita',
    city: str(b.city, 80), zone: str(b.zone, 80), country: str(b.country, 60),
    type: str(b.type, 40), budgetMax: num(b.budgetMax, 1, 1e10), budgetMin: num(b.budgetMin, 1, 1e10),
    roomsMin: int(b.roomsMin, 1, 100), sqmMin: int(b.sqmMin, 5, 100000), bathroomsMin: int(b.bathroomsMin, 1, 100),
    freeText: str(b.freeText, 500), frequency: ['subito', 'giornaliera', 'settimanale'].includes(b.frequency) ? b.frequency : 'subito',
    features: Array.isArray(b.features) ? b.features.map(f => str(f, 40)).filter(Boolean).slice(0, 20) : [],
    channel: ['app', 'email', 'whatsapp'].includes(b.channel) ? b.channel : 'app',
    active: true, createdAt: now(),
  };
  if (!P.city) return { error: 'Nella scheda ricerca indica almeno la città.' };
  if (b.consent !== true) return { error: 'Serve il consenso per ricevere gli avvisi.' };
  return { profile: P };
}
function matchReasons(P, L) {
  if (P.operation !== L.operation) return null;
  if (norm(P.city) !== norm(L.city)) return null;
  const r = ['città ' + L.city];
  if (P.zone) { if (!norm(L.zone).includes(norm(P.zone)) && !norm(L.address + ' ' + L.description).includes(norm(P.zone))) return null; r.push('zona ' + P.zone); }
  if (P.type && norm(P.type) !== norm(L.type)) return null;
  if (P.budgetMax && L.price > P.budgetMax) return null;
  if (P.budgetMin && L.price < P.budgetMin) return null;
  if (P.bathroomsMin && !(L.bathrooms >= P.bathroomsMin)) return null;
  if (P.budgetMax) r.push('nel budget');
  if (P.roomsMin && !(L.rooms >= P.roomsMin)) return null;
  if (P.sqmMin && !(L.sqm >= P.sqmMin)) return null;
  if (P.features.length) {
    const hay = norm(L.title + ' ' + L.description + ' ' + L.features.join(' '));
    const hit = P.features.filter(f => hay.includes(norm(f)));
    if (!hit.length) return null;
    r.push(hit.join(', '));
  }
  return r;
}
function notify(userId, kind, title, message, listingId, channel) {
  const u = store.users.find(x => x.id === userId);
  const n = {
    id: id('not'), userId, kind, title, message, listingId: listingId || '',
    channel: channel || 'app', read: false, createdAt: now(),
    // L'avviso in-app è immediato. Email/WhatsApp automatici richiedono un fornitore
    // (SMTP/WhatsApp Business) da attivare con Paolo: qui prepariamo il messaggio pronto,
    // senza fingere che sia stato inviato.
    delivery: channel && channel !== 'app' ? 'pronto da inviare (' + channel + '): fornitore non ancora attivo' : 'in-app',
    mailLink: u ? 'mailto:' + u.email + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(message) : '',
    waLink: u && u.phone ? 'https://wa.me/' + u.phone.replace(/[^0-9]/g, '') + '?text=' + encodeURIComponent(title + ' — ' + message) : '',
  };
  store.notifications.unshift(n);
  return n;
}
function runMatchesForListing(L) {
  let created = 0;
  for (const P of store.profiles) {
    if (!P.active || P.userId === L.ownerId) continue;
    const reasons = matchReasons(P, L);
    if (!reasons) continue;
    if (store.notifications.some(n => n.userId === P.userId && n.listingId === L.id && n.kind === 'match')) continue;
    notify(P.userId, 'match', 'Nuovo immobile per te su OM: ' + L.title,
      L.city + (L.zone ? ' · ' + L.zone : '') + ' · ' + L.currency + ' ' + L.price.toLocaleString('it-IT') +
      (L.operation === 'soggiorno' ? '/notte' : '') + ' · Perché ti avvisiamo: ' + reasons.join(', ') + '. Apri OM, sezione Annunci OM.',
      L.id, P.channel);
    created++;
  }
  return created;
}
function runMatchesForProfile(P) {
  let created = 0;
  for (const L of store.listings) {
    if (L.status !== 'pubblicato' || L.ownerId === P.userId) continue;
    const reasons = matchReasons(P, L);
    if (!reasons) continue;
    if (store.notifications.some(n => n.userId === P.userId && n.listingId === L.id && n.kind === 'match')) continue;
    notify(P.userId, 'match', 'Immobile già su OM per te: ' + L.title,
      L.city + (L.zone ? ' · ' + L.zone : '') + ' · ' + L.currency + ' ' + L.price.toLocaleString('it-IT') + ' · ' + reasons.join(', ') + '.',
      L.id, P.channel);
    created++;
  }
  return created;
}

// ---------- soggiorni: disponibilità e richieste ----------
const DAY = 86400000;
function nightsBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / DAY); }
function stayAvailable(L, checkIn, checkOut) {
  return !L.blockedDates.some(d => checkIn < d.to && checkOut > d.from) &&
    !store.bookings.some(x => x.listingId === L.id && x.status === 'confermata' && checkIn < x.checkOut && checkOut > x.checkIn);
}
function stayQuote(L, checkIn, checkOut, guests) {
  const nights = nightsBetween(checkIn, checkOut);
  const base = nights * L.price, tax = nights * guests * (L.touristTaxPerPersonNight || 0);
  return { nights, base, cleaningFee: L.cleaningFee || 0, touristTax: tax, total: base + (L.cleaningFee || 0) + tax, currency: L.currency };
}
function createBooking(b, user) {
  const L = store.listings.find(x => x.id === b.listingId && x.operation === 'soggiorno' && x.status === 'pubblicato');
  if (!L) return { error: 'Soggiorno non trovato.' };
  const checkIn = str(b.checkIn, 10), checkOut = str(b.checkOut, 10);
  const guests = int(b.guests, 1, 100);
  const name = str(b.name, 80) || (user ? user.name : ''), email = norm(b.email) || (user ? user.email : '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut <= checkIn)
    return { error: 'Date non valide: il check-out deve essere dopo il check-in.' };
  if (checkIn < new Date().toISOString().slice(0, 10)) return { error: 'Il check-in è nel passato.' };
  if (!guests || guests > (L.maxGuests || 1)) return { error: 'Ospiti oltre la capienza (' + (L.maxGuests || 1) + ').' };
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < (L.minNights || 1)) return { error: 'Soggiorno minimo ' + L.minNights + ' notti.' };
  if (!stayAvailable(L, checkIn, checkOut)) return { error: 'Date non disponibili per questo soggiorno.' };
  if (name.length < 2 || !EMAIL_RE.test(email)) return { error: 'Inserisci nome ed email per la richiesta.' };
  const bk = {
    id: id('pre'), listingId: L.id, listingTitle: L.title, hostId: L.ownerId,
    guestId: user ? user.id : '', name, email, phone: str(b.phone, 30), message: str(b.message, 1000),
    checkIn, checkOut, guests, quote: stayQuote(L, checkIn, checkOut, guests),
    status: 'richiesta inviata', createdAt: now(),
    note: 'Nessun pagamento online: l’host conferma o rifiuta, poi vi accordate. Pagamenti solo dopo verifica legale/fiscale.',
  };
  store.bookings.unshift(bk);
  notify(L.ownerId, 'prenotazione', 'Richiesta di soggiorno: ' + L.title,
    name + ' · ' + checkIn + ' → ' + checkOut + ' · ' + guests + ' ospiti · totale stimato ' + bk.quote.currency + ' ' +
    bk.quote.total.toLocaleString('it-IT') + '. Contatto: ' + email + (bk.phone ? ' · ' + bk.phone : ''), L.id, 'app');
  save();
  return { booking: bk };
}

// ---------- richieste servizi OM ----------
const SERVICES = {
  'compra-assistita': 'Compra assistita', 'vendi': 'Vendi casa con OM', 'affitti-gestione': 'Gestione affitti',
  'bnb-gestione': 'Gestione B&B / case vacanza', 'lusso': 'Lusso', 'commerciale-industriale': 'Commerciale e industriale',
  'investimenti': 'Investimenti', 'incentivi-bandi': 'Incentivi e bandi', 'partner': 'Partner / soci',
  'lavoro-remoto': 'Lavoro remoto / collaborazione', 'valutazione-completa': 'Valutazione completa con OMI',
  'mutui': 'Mutuo e costi', 'agenzia-partner': 'Agenzia partner', 'altro': 'Altro servizio OM',
};
function createServiceRequest(b, user) {
  const service = SERVICES[b.service] ? b.service : '';
  const name = str(b.name, 80) || (user ? user.name : ''), email = norm(b.email) || (user ? user.email : '');
  const message = str(b.message, 3000);
  if (!service) return { error: 'Scegli il servizio OM.' };
  // Vendi: registrazione obbligatoria, la scheda è legata all'account OM.
  if (service === 'vendi' && !user) return { error: 'Per vendere con OM devi prima registrarti o accedere (gratis): la scheda Pubblica annuncio è legata al tuo account OM.', unauthorized: true };
  if (name.length < 2) return { error: 'Inserisci il tuo nome.' };
  if (!EMAIL_RE.test(email)) return { error: 'Email non valida.' };
  if (message.length < 10) return { error: 'Racconta in breve cosa ti serve (almeno 10 caratteri).' };
  if (b.consent !== true) return { error: 'Serve il consenso privacy per inviare la richiesta a OM.' };
  const r = {
    id: id('srv'), code: 'OM-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
    service, serviceLabel: SERVICES[service], userId: user ? user.id : '', name, email,
    phone: str(b.phone, 30), city: str(b.city, 80), country: str(b.country, 60), message,
    status: 'ricevuta da OM', createdAt: now(),
    note: 'Richiesta salvata su OM. OM ti ricontatta ai recapiti indicati; conserva il codice richiesta.',
  };
  store.serviceRequests.unshift(r);
  if (user) notify(user.id, 'servizio', 'Richiesta ' + r.code + ' ricevuta da OM',
    r.serviceLabel + (r.city ? ' · ' + r.city : '') + '. OM ti ricontatta a ' + email + '.', '', 'app');
  save();
  return { request: r };
}

// ---------- HTTP ----------
const hits = new Map();
function rateLimited(req, key, max) {
  const k = key + ':' + (req.socket.remoteAddress || '');
  const arr = (hits.get(k) || []).filter(t => Date.now() - t < 3600000);
  arr.push(Date.now()); hits.set(k, arr);
  return arr.length > max;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 12 * 1024 * 1024) { reject(new Error('too-large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('bad-json')); } });
    req.on('error', reject);
  });
}
const listingRating = listingId => { const rs = (store.reviews || []).filter(r => r.listingId === listingId); return rs.length ? { ratingAvg: Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10, reviewsCount: rs.length } : { ratingAvg: 0, reviewsCount: 0 }; };
const publicListing = L => { const { ownerId, reports, address, lat, lng, ...pub } = L; return { ...pub, ...listingRating(L.id), lat: lat ? Math.round(lat * 100) / 100 : null, lng: lng ? Math.round(lng * 100) / 100 : null }; }; // whitelist: niente ownerId/segnalazioni/indirizzo esatto; posizione approssimata

async function handle(req, res, u) {
  const p = u.pathname;
  if (!p.startsWith('/api/')) return false;
  const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(obj)); };
  const needAuth = () => { const user = authUser(req); if (!user) json(401, { error: 'Accedi o registrati prima (gratis).' }); return user; };
  try {
    if (p === '/api/auth/register' && req.method === 'POST') {
      if (rateLimited(req, 'reg', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = register(await readBody(req)); json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/auth/login' && req.method === 'POST') {
      if (rateLimited(req, 'login', 30)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = login(await readBody(req)); json(r.error ? 401 : 200, r); return true;
    }
    if (p === '/api/auth/logout' && req.method === 'POST') {
      delete store.sessions[(req.headers.authorization || '').replace(/^Bearer\s+/i, '')]; save(); json(200, { ok: true }); return true;
    }
    if (p === '/api/me' && req.method === 'GET') { const user = needAuth(); if (user) json(200, { user: publicUser(user) }); return true; }

    if (p === '/api/listings' && req.method === 'GET') {
      const q = u.searchParams;
      let out = store.listings.filter(L => L.status === 'pubblicato');
      if (q.get('city')) out = out.filter(L => norm(L.city) === norm(q.get('city')));
      if (q.get('operation')) out = out.filter(L => L.operation === q.get('operation'));
      if (q.get('type')) out = out.filter(L => norm(L.type) === norm(q.get('type')));
      if (q.get('budgetMax')) out = out.filter(L => L.price <= parseFloat(q.get('budgetMax')));
      if (q.get('guests')) out = out.filter(L => (L.maxGuests || 0) >= parseInt(q.get('guests')));
      if (q.get('checkIn') && q.get('checkOut')) out = out.filter(L => L.operation !== 'soggiorno' || stayAvailable(L, q.get('checkIn'), q.get('checkOut')));
      json(200, { count: out.length, listings: out.map(publicListing) }); return true;
    }
    if (p === '/api/listings' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'listing', 30)) { json(429, { error: 'Troppi annunci in poco tempo.' }); return true; }
      const r = validateListing(await readBody(req), user);
      if (r.error) { json(400, r); return true; }
      store.listings.unshift(r.listing);
      const matches = runMatchesForListing(r.listing);
      save();
      json(201, { listing: r.listing, matchesNotified: matches }); return true;
    }
    const del = p.match(/^\/api\/listings\/([\w-]+)$/);
    if (del && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const i = store.listings.findIndex(L => L.id === del[1]);
      const admin = process.env.OM_ADMIN_TOKEN && req.headers['x-om-admin'] === process.env.OM_ADMIN_TOKEN;
      if (i < 0 || (store.listings[i].ownerId !== user.id && !admin)) { json(404, { error: 'Annuncio non trovato o non tuo.' }); return true; }
      store.listings.splice(i, 1); save(); json(200, { ok: true }); return true;
    }
    const rep = p.match(/^\/api\/listings\/([\w-]+)\/report$/);
    if (rep && req.method === 'POST') {
      const L = store.listings.find(x => x.id === rep[1]);
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      L.reports = (L.reports || 0) + 1; L.moderation = 'segnalato: verifica prioritaria'; save();
      json(200, { ok: true, message: 'Segnalazione ricevuta da OM.' }); return true;
    }

    if (p === '/api/search-profiles' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const r = validateProfile(await readBody(req), user);
      if (r.error) { json(400, r); return true; }
      store.profiles.unshift(r.profile);
      const matches = runMatchesForProfile(r.profile);
      save();
      json(201, { profile: r.profile, matchesFound: matches }); return true;
    }
    if (p === '/api/search-profiles' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { profiles: store.profiles.filter(x => x.userId === user.id) }); return true;
    }
    if (p === '/api/notifications' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const list = store.notifications.filter(n => n.userId === user.id);
      json(200, { unread: list.filter(n => !n.read).length, notifications: list }); return true;
    }
    if (p === '/api/notifications/read' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      store.notifications.forEach(n => { if (n.userId === user.id) n.read = true; }); save();
      json(200, { ok: true }); return true;
    }
    if (p === '/api/bookings' && req.method === 'POST') {
      if (rateLimited(req, 'booking', 30)) { json(429, { error: 'Troppe richieste in poco tempo.' }); return true; }
      const r = createBooking(await readBody(req), authUser(req));
      json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/bookings' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, {
        sent: store.bookings.filter(b => b.guestId === user.id),
        received: store.bookings.filter(b => b.hostId === user.id),
      }); return true;
    }

    if (p === '/api/service-requests' && req.method === 'POST') {
      if (rateLimited(req, 'service', 20)) { json(429, { error: 'Troppe richieste in poco tempo.' }); return true; }
      const r = createServiceRequest(await readBody(req), authUser(req));
      json(r.error ? (r.unauthorized ? 401 : 400) : 201, r); return true;
    }
    if (p === '/api/service-requests' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { requests: store.serviceRequests.filter(x => x.userId === user.id) }); return true;
    }
    if (p === '/api/my/listings' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { listings: store.listings.filter(L => L.ownerId === user.id) }); return true;
    }

    // P0/P1 audit 2026-12-16: modifica/pausa annuncio, pagina pubblica, preferiti,
    // conferma prenotazioni host, gestione scheda ricerca, account GDPR.
    const one = p.match(/^\/api\/listings\/([\w-]+)$/);
    if (one && req.method === 'GET') {
      const L = store.listings.find(x => x.id === one[1] && x.status === 'pubblicato');
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      L.views = (L.views || 0) + 1; save();
      json(200, { listing: publicListing(L) }); return true;
    }
    if (one && req.method === 'PATCH') {
      const user = needAuth(); if (!user) return true;
      const L = store.listings.find(x => x.id === one[1]);
      if (!L || L.ownerId !== user.id) { json(404, { error: 'Annuncio non trovato o non tuo.' }); return true; }
      const b = await readBody(req);
      if (b.status !== undefined) {
        if (!['pubblicato', 'pausa'].includes(b.status)) { json(400, { error: 'Stato non valido.' }); return true; }
        L.status = b.status;
      }
      const merged = { ...L, ...b, truthful: true, consent: true, photos: b.photos !== undefined ? b.photos : L.photos,
        videoData: b.videoData !== undefined ? b.videoData : L.videoData, floorplan: b.floorplan !== undefined ? b.floorplan : L.floorplan };
      const r = validateListing(merged, user);
      if (r.error) { json(400, r); return true; }
      Object.assign(L, r.listing, { id: L.id, ownerId: L.ownerId, createdAt: L.createdAt, views: L.views || 0, status: L.status, updatedAt: now() });
      save(); json(200, { listing: L }); return true;
    }
    if (p === '/api/favorites' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { favorites: (store.favorites || []).filter(f => f.userId === user.id) }); return true;
    }
    if (p === '/api/favorites' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const url = str(b.url, 500), title = str(b.title, 200);
      if (!isHttps(url) || title.length < 3) { json(400, { error: 'Preferito non valido: servono titolo e link https.' }); return true; }
      store.favorites = store.favorites || [];
      let f = store.favorites.find(x => x.userId === user.id && x.url === url);
      if (!f) { f = { id: id('fav'), userId: user.id, url, title, price: num(b.price, 0, 1e10), city: str(b.city, 80), source: str(b.source, 80), createdAt: now() }; store.favorites.unshift(f); save(); }
      json(201, { favorite: f }); return true;
    }
    const favDel = p.match(/^\/api\/favorites\/([\w-]+)$/);
    if (favDel && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const i = (store.favorites || []).findIndex(f => f.id === favDel[1] && f.userId === user.id);
      if (i < 0) { json(404, { error: 'Preferito non trovato.' }); return true; }
      store.favorites.splice(i, 1); save(); json(200, { ok: true }); return true;
    }
    const bkOne = p.match(/^\/api\/bookings\/([\w-]+)$/);
    if (bkOne && req.method === 'PATCH') {
      const user = needAuth(); if (!user) return true;
      const bk = store.bookings.find(x => x.id === bkOne[1]);
      if (!bk || bk.hostId !== user.id) { json(404, { error: 'Prenotazione non trovata o non tua.' }); return true; }
      const b = await readBody(req);
      if (!['confermata', 'rifiutata', 'cancellata'].includes(b.status)) { json(400, { error: 'Stato non valido.' }); return true; }
      if (b.status === 'confermata') {
        const clash = store.bookings.some(x => x.id !== bk.id && x.listingId === bk.listingId && x.status === 'confermata' && bk.checkIn < x.checkOut && bk.checkOut > x.checkIn);
        const L = store.listings.find(x => x.id === bk.listingId);
        const blocked = L && L.blockedDates.some(d => bk.checkIn < d.to && bk.checkOut > d.from);
        if (clash || blocked) { json(409, { error: 'Date già occupate: impossibile confermare (doppia prenotazione evitata).' }); return true; }
      }
      bk.status = b.status; bk.updatedAt = now();
      if (bk.guestId) notify(bk.guestId, 'prenotazione', 'Soggiorno ' + b.status + ': ' + bk.listingTitle, bk.checkIn + ' → ' + bk.checkOut + ' · ' + bk.guests + ' ospiti.', bk.listingId, 'app');
      save(); json(200, { booking: bk }); return true;
    }
    const profOne = p.match(/^\/api\/search-profiles\/([\w-]+)$/);
    if (profOne && (req.method === 'DELETE' || req.method === 'PATCH')) {
      const user = needAuth(); if (!user) return true;
      const i = store.profiles.findIndex(x => x.id === profOne[1] && x.userId === user.id);
      if (i < 0) { json(404, { error: 'Scheda non trovata.' }); return true; }
      if (req.method === 'DELETE') store.profiles.splice(i, 1);
      else { const b = await readBody(req); if (typeof b.active === 'boolean') store.profiles[i].active = b.active; }
      save(); json(200, { ok: true }); return true;
    }
    if (p === '/api/me/password' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      if (!crypto.timingSafeEqual(Buffer.from(hashPw(String(b.currentPassword || ''), user.salt)), Buffer.from(user.pwHash))) { json(401, { error: 'Password attuale non corretta.' }); return true; }
      if (String(b.newPassword || '').length < 8) { json(400, { error: 'Nuova password di almeno 8 caratteri.' }); return true; }
      user.salt = crypto.randomBytes(16).toString('hex'); user.pwHash = hashPw(String(b.newPassword), user.salt);
      Object.keys(store.sessions).forEach(t => { if (store.sessions[t].userId === user.id) delete store.sessions[t]; });
      save(); json(200, { ok: true, note: 'Password cambiata: accedi di nuovo.' }); return true;
    }
    if (p === '/api/me' && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      if (!crypto.timingSafeEqual(Buffer.from(hashPw(String(b.password || ''), user.salt)), Buffer.from(user.pwHash))) { json(401, { error: 'Password non corretta: account non cancellato.' }); return true; }
      store.users = store.users.filter(x => x.id !== user.id);
      store.listings = store.listings.filter(x => x.ownerId !== user.id);
      store.profiles = store.profiles.filter(x => x.userId !== user.id);
      store.notifications = store.notifications.filter(x => x.userId !== user.id);
      store.favorites = (store.favorites || []).filter(x => x.userId !== user.id);
      store.reviews = (store.reviews || []).filter(x => x.guestId !== user.id);
      store.messages = (store.messages || []).filter(x => x.fromId !== user.id && x.toId !== user.id);
      Object.keys(store.sessions).forEach(t => { if (store.sessions[t].userId === user.id) delete store.sessions[t]; });
      save(); json(200, { ok: true, note: 'Account e dati collegati cancellati da OM.' }); return true;
    }

    // Passaggio consegne 2026-12-17: agenzie pubbliche, recensioni verificate,
    // messaggi interni, export GDPR, calendario iCal host, moderazione admin.
    if (p === '/api/agencies' && req.method === 'GET') {
      const byAgency = {};
      for (const L of store.listings.filter(x => x.status === 'pubblicato' && x.agencyName)) {
        const k = norm(L.agencyName);
        byAgency[k] = byAgency[k] || { agencyName: L.agencyName, city: L.city, country: L.country, listings: 0, operations: [] };
        byAgency[k].listings++;
        if (!byAgency[k].operations.includes(L.operation)) byAgency[k].operations.push(L.operation);
      }
      json(200, { agencies: Object.values(byAgency).sort((a, b) => b.listings - a.listings) }); return true;
    }
    if (p === '/api/reviews' && req.method === 'GET') {
      const lid = u.searchParams.get('listingId') || '';
      const list = (store.reviews || []).filter(r => !lid || r.listingId === lid)
        .map(r => ({ id: r.id, listingId: r.listingId, stars: r.stars, text: r.text, guestName: r.guestName, createdAt: r.createdAt }));
      json(200, { reviews: list, ...listingRating(lid) }); return true;
    }
    if (p === '/api/reviews' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const bk = store.bookings.find(x => x.id === b.bookingId && x.guestId === user.id);
      if (!bk) { json(404, { error: 'Prenotazione non trovata: recensioni solo da ospiti con soggiorno confermato.' }); return true; }
      if (bk.status !== 'confermata') { json(400, { error: 'Puoi recensire solo dopo una prenotazione confermata dall’host.' }); return true; }
      const stars = int(b.stars, 1, 5), text = str(b.text, 1000);
      if (!stars || text.length < 10) { json(400, { error: 'Servono stelle (1-5) e una recensione di almeno 10 caratteri.' }); return true; }
      store.reviews = store.reviews || [];
      if (store.reviews.some(r => r.bookingId === bk.id)) { json(409, { error: 'Hai già recensito questo soggiorno.' }); return true; }
      const r = { id: id('rev'), bookingId: bk.id, listingId: bk.listingId, guestId: user.id, guestName: user.name, stars, text, createdAt: now() };
      store.reviews.unshift(r);
      const L = store.listings.find(x => x.id === bk.listingId);
      if (L) notify(L.ownerId, 'recensione', 'Nuova recensione ' + stars + '/5: ' + bk.listingTitle, text.slice(0, 200), bk.listingId, 'app');
      save(); json(201, { review: { id: r.id, listingId: r.listingId, stars, text, guestName: r.guestName, createdAt: r.createdAt } }); return true;
    }
    if (p === '/api/messages' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'message', 30)) { json(429, { error: 'Troppi messaggi in poco tempo.' }); return true; }
      const b = await readBody(req);
      const L = store.listings.find(x => x.id === b.listingId && x.status === 'pubblicato');
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      if (L.ownerId === user.id) { json(400, { error: 'È il tuo annuncio.' }); return true; }
      const text = str(b.text, 2000);
      if (text.length < 10) { json(400, { error: 'Scrivi un messaggio di almeno 10 caratteri.' }); return true; }
      store.messages = store.messages || [];
      const m = { id: id('msg'), listingId: L.id, listingTitle: L.title, fromId: user.id, fromName: user.name, toId: L.ownerId, text, read: false, createdAt: now() };
      store.messages.unshift(m);
      notify(L.ownerId, 'messaggio', 'Messaggio su OM per: ' + L.title, user.name + ': ' + text.slice(0, 200), L.id, 'app');
      save(); json(201, { message: { id: m.id, listingId: m.listingId, createdAt: m.createdAt }, note: 'Messaggio inviato tramite OM: l’inserzionista lo vede nella sua area OM.' }); return true;
    }
    if (p === '/api/messages' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, {
        received: (store.messages || []).filter(m => m.toId === user.id),
        sent: (store.messages || []).filter(m => m.fromId === user.id).map(m => ({ id: m.id, listingId: m.listingId, listingTitle: m.listingTitle, text: m.text, createdAt: m.createdAt })),
      }); return true;
    }
    if (p === '/api/me/export' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, {
        exportedAt: now(), user: publicUser(user),
        listings: store.listings.filter(L => L.ownerId === user.id),
        searchProfiles: store.profiles.filter(x => x.userId === user.id),
        favorites: (store.favorites || []).filter(f => f.userId === user.id),
        notifications: store.notifications.filter(n => n.userId === user.id),
        bookingsSent: store.bookings.filter(b => b.guestId === user.id),
        bookingsReceived: store.bookings.filter(b => b.hostId === user.id),
        serviceRequests: store.serviceRequests.filter(x => x.userId === user.id),
        reviews: (store.reviews || []).filter(r => r.guestId === user.id),
        messagesSent: (store.messages || []).filter(m => m.fromId === user.id).length,
        messagesReceived: (store.messages || []).filter(m => m.toId === user.id).length,
      }); return true;
    }
    const ics = p.match(/^\/api\/listings\/([\w-]+)\/calendar\.ics$/);
    if (ics && req.method === 'GET') {
      const L = store.listings.find(x => x.id === ics[1] && x.operation === 'soggiorno');
      if (!L) { json(404, { error: 'Soggiorno non trovato.' }); return true; }
      const escIcs = t => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
      const dt = d => d.replace(/-/g, '');
      const events = [];
      (L.blockedDates || []).forEach((d, i) => events.push(['BEGIN:VEVENT', 'UID:om-block-' + L.id + '-' + i + '@om-wordhome', 'DTSTART;VALUE=DATE:' + dt(d.from), 'DTEND;VALUE=DATE:' + dt(d.to), 'SUMMARY:' + escIcs('Non disponibile — ' + L.title), 'END:VEVENT'].join('\r\n')));
      store.bookings.filter(b => b.listingId === L.id && b.status === 'confermata')
        .forEach(b => events.push(['BEGIN:VEVENT', 'UID:om-booking-' + b.id + '@om-wordhome', 'DTSTART;VALUE=DATE:' + dt(b.checkIn), 'DTEND;VALUE=DATE:' + dt(b.checkOut), 'SUMMARY:' + escIcs('Prenotato OM — ' + L.title), 'END:VEVENT'].join('\r\n')));
      res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="om-calendario.ics"', 'cache-control': 'no-store' });
      res.end(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OM si pronuncia home//IT', ...events, 'END:VCALENDAR'].join('\r\n'));
      return true;
    }
    if (p === '/api/admin/moderation' && req.method === 'GET') {
      if (!process.env.OM_ADMIN_TOKEN || req.headers['x-om-admin'] !== process.env.OM_ADMIN_TOKEN) { json(401, { error: 'Accesso moderazione non autorizzato.' }); return true; }
      json(200, { queue: store.listings.filter(L => (L.reports || 0) > 0 || /segnalato|verifica/.test(L.moderation || ''))
        .map(L => ({ id: L.id, title: L.title, city: L.city, status: L.status, reports: L.reports || 0, moderation: L.moderation, createdAt: L.createdAt })) });
      return true;
    }
    const modOne = p.match(/^\/api\/admin\/listings\/([\w-]+)$/);
    if (modOne && req.method === 'PATCH') {
      if (!process.env.OM_ADMIN_TOKEN || req.headers['x-om-admin'] !== process.env.OM_ADMIN_TOKEN) { json(401, { error: 'Accesso moderazione non autorizzato.' }); return true; }
      const L = store.listings.find(x => x.id === modOne[1]);
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      const b = await readBody(req);
      if (!['pubblicato', 'pausa'].includes(b.status)) { json(400, { error: 'Stato non valido.' }); return true; }
      L.status = b.status; L.moderation = b.status === 'pausa' ? 'sospeso da OM dopo verifica' : 'verificato da OM';
      notify(L.ownerId, 'moderazione', 'Annuncio ' + (b.status === 'pausa' ? 'sospeso' : 'riattivato') + ' da OM: ' + L.title, L.moderation + '.', L.id, 'app');
      save(); json(200, { ok: true, id: L.id, status: L.status, moderation: L.moderation }); return true;
    }
  } catch (e) {
    json(e.message === 'too-large' ? 413 : 400, { error: e.message === 'too-large' ? 'File troppo pesanti: riduci foto/video.' : 'Dati non validi.' });
    return true;
  }
  return false;
}

module.exports = { publicListing, listingRating, init, persistent: () => SB_ON && sbLoaded, persistenceError: () => sbError, handle, register, login, validateListing, validateProfile, matchReasons, runMatchesForListing, runMatchesForProfile, createBooking, createServiceRequest, SERVICES, stayQuote, stayAvailable, _store: () => store, _reset: () => { store = emptyStore(); } };
