// OM app: account, pubblicazione annunci, scheda ricerca + notifiche match, soggiorni B&B.
// Persistenza: se SUPABASE_URL e SUPABASE_SERVICE_KEY sono impostati su Render, lo store
// (account, annunci OM, schede, notifiche, prenotazioni) viene caricato/salvato nella
// tabella gratuita om_store di Supabase e sopravvive a riavvii/redeploy Render.
// Senza quelle variabili resta il comportamento precedente (memoria / OM_DATA_FILE),
// utile per test locali ma NON per utenti reali: Render gratuito azzera memoria e disco.
const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const tls = require('tls');
const M14 = require('./macro14-core');
const MASTER = require('./master-assoluto-core'); // Master Assoluto staging: filtri/geografia dichiarati
const GEO = require('./geo'); // Geolocalizzazione B&B: Photon/OpenStreetMap, budget zero
const { clientIp, rateLimitIp } = require('./client-ip');
const AVVISI = require('./avvisi-core'); // avvisi immobiliari: ricerche salvate, ribassi, coda notifiche

const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const str = (v, max) => (v == null ? '' : String(v)).trim().slice(0, max || 300);
const num = (v, min, max) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
// Importi italiani nei campi denaro: "1.200" = 1200, "1.200,50" = 1200.5
// (mai per lat/lng, dove il punto è decimale).
const parseItalianAmount = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let t = String(v == null ? '' : v).trim().replace(/[^0-9.,-]/g, '');
  if (!t || t === '-' || t === '.' || t === ',') return 0;
  const neg = t.startsWith('-'); t = t.replace(/-/g, '');
  if (t.includes(',')) { const parts = t.split(','); const dec = parts.pop(); t = parts.join('').replace(/\./g, '') + '.' + dec.replace(/\./g, ''); }
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = parseFloat(t); return Number.isFinite(n) ? (neg ? -n : n) : 0;
};
const moneyNum = (v, min, max) => { const n = parseItalianAmount(v); return Number.isFinite(n) && n >= min && n <= max && n !== 0 ? n : (n === 0 && min <= 0 ? 0 : null); };
// Tassonomia unica soggiorni (pubblicazione = ricerca B&B).
const STAY_TYPES = ['bnb', 'appartamento', 'casa', 'villa', 'hotel', 'residence', 'agriturismo', 'hostel', 'campeggio'];
const STAY_TYPE_LABELS = { bnb: 'B&B / affittacamere / guest house', appartamento: 'Appartamento turistico', casa: 'Casa vacanza', villa: 'Villa', hotel: 'Hotel', residence: 'Residence', agriturismo: 'Agriturismo', hostel: 'Ostello', campeggio: 'Campeggio / glamping' };
function canonicalStayType(v) {
  const t = norm(v).replace(/[^a-z0-9& ]/g, '').trim();
  if (STAY_TYPES.includes(t)) return t;
  if (/^(b&b|bed and breakfast|bed breakfast|affittacamere|guest ?house)$/.test(t)) return 'bnb';
  if (/^appartamento/.test(t)) return 'appartamento';
  if (/^villa/.test(t)) return 'villa';
  if (/^(casa|casa vacanza|case vacanza|holiday home|vacation rental)/.test(t)) return 'casa';
  if (/^(residence|residenza turistica|aparthotel)/.test(t)) return 'residence';
  if (/^(campeggio|camping|glamping)/.test(t)) return 'campeggio';
  if (/^hotel/.test(t)) return 'hotel';
  if (/^agriturismo/.test(t)) return 'agriturismo';
  if (/^(ostello|hostel)/.test(t)) return 'hostel';
  return '';
}
const isItalyCountry = c => ['italia', 'italy', 'it'].includes(norm(c));
const int = (v, min, max) => { const n = num(v, min, max); return n == null ? null : Math.round(n); };
const id = p => p + '_' + crypto.randomBytes(9).toString('hex');
const now = () => new Date().toISOString();
const ROLES = ['visitatore', 'privato', 'agenzia', 'host', 'professionista', 'venditore'];
const OPS = ['vendita', 'affitto', 'soggiorno'];
// MASTER360 P2-3: categorie inserzionista, ciclo di vita annuncio, eventi.
const PUBLISHER_TYPES = ['privato', 'agenzia', 'costruttore', 'host', 'investitore'];
const PUBLISHER_LABELS = { privato: 'Privato', agenzia: 'Agenzia', costruttore: 'Costruttore', host: 'Host', investitore: 'Investitore' };
const LISTING_TTL_DAYS = 90;
const MAX_PHOTOS = 30;
// Chiusura blocchi pre-pubblicazione: versioni legali tecniche (revisione legale ancora richiesta).
const PRIVACY_VERSION = '2026-12-17.1';
const TERMS_VERSION = '2026-12-17.1';
const PRIVACY_TEXT='Ho letto l\'informativa privacy';const MARKETING_TEXT='Acconsento a ricevere via email comunicazioni promozionali di OM Home';
function consentRecord(b,source){if(!b||b.privacyRead!==true)return null;return{privacyRead:true,marketingConsent:b.marketingConsent===true,at:now(),privacyText:PRIVACY_TEXT,marketingText:MARKETING_TEXT,privacyVersion:PRIVACY_VERSION,source};}
function saveConsent(b,source,userId){const r=consentRecord(b,source);if(!r)return null;r.id=id('cons');r.userId=userId||null;store.consentRecords=store.consentRecords||[];store.consentRecords.unshift(r);return r;}

const RETENTION = { sessionIdleDays: 7, sessionMaxDays: 30, onboardingDraftDays: 90, notificationDays: 365, reportLogDays: 365, eventDays: 365 };
const LISTING_STATUSES = ['bozza', 'pubblicato', 'pausa', 'scaduto'];
// MASTER360 P4-6: policy cancellazione strutturata, scadenza richieste,
// Stripe predisposto ma NON attivo, categorie recensioni.
const BOOKING_PENDING_HOURS = 48;
const CANCELLATION_POLICIES = {
  flessibile: { label: 'Flessibile', freeUntilDays: 1, lateNote: 'dopo: prima notte trattenuta secondo i termini dichiarati' },
  moderata: { label: 'Moderata', freeUntilDays: 5, lateNote: 'dopo: rimborso dichiarato del 50% del totale' },
  rigida: { label: 'Rigida', freeUntilDays: 14, lateNote: 'tra 14 e 7 giorni prima: rimborso dichiarato del 50%; dopo: nessun rimborso dichiarato' },
};
const REVIEW_CATEGORIES = ['pulizia', 'posizione', 'accoglienza', 'servizi', 'qualitaPrezzo'];
const REVIEW_CATEGORY_LABELS = { pulizia: 'Pulizia', posizione: 'Posizione', accoglienza: 'Accoglienza', servizi: 'Servizi', qualitaPrezzo: 'Qualità-prezzo' };
function cancellationPolicyOf(L) {
  const declared = norm((L && L.cancellationPolicy) || '');
  if (CANCELLATION_POLICIES[declared]) return declared;
  const text = norm((L && L.cancellation) || '');
  if (/rigid|strict|non rimborsabil/.test(text)) return 'rigida';
  if (/moderat/.test(text)) return 'moderata';
  if (/flessibil|gratuita|free cancellation/.test(text)) return 'flessibile';
  return 'moderata';
}
function cancellationTerms(policy) {
  const pol = CANCELLATION_POLICIES[policy] ? policy : 'moderata';
  const d = CANCELLATION_POLICIES[pol];
  return { policy: pol, label: d.label, freeUntilDays: d.freeUntilDays,
    text: 'Cancellazione ' + d.label.toLowerCase() + ': gratuita fino a ' + d.freeUntilDays + (d.freeUntilDays === 1 ? ' giorno' : ' giorni') +
      ' prima del check-in; ' + d.lateNote + '. Termini dichiarati dall’host: OM non incassa pagamenti, quindi nessun rimborso automatico da OM.' };
}
function cancellationOutcome(bk, by, at) {
  const total = (bk.quote && bk.quote.total) || 0;
  const currency = (bk.quote && bk.quote.currency) || 'EUR';
  const daysBefore = Math.floor((Date.parse(bk.checkIn + 'T00:00:00Z') - (at || Date.now())) / 86400000);
  const pol = cancellationPolicyOf(bk);
  let refundPct;
  if (by === 'host' || bk.status === 'richiesta inviata') refundPct = 100;
  else if (pol === 'flessibile') refundPct = daysBefore >= 1 ? 100 : (total > 0 ? Math.max(0, Math.round((total - ((bk.quote.nightly && bk.quote.nightly[0] && bk.quote.nightly[0].price) || 0)) / total * 100)) : 100);
  else if (pol === 'moderata') refundPct = daysBefore >= 5 ? 100 : 50;
  else refundPct = daysBefore >= 14 ? 100 : daysBefore >= 7 ? 50 : 0;
  const refundAmount = Math.round(total * refundPct) / 100;
  return { policy: pol, terms: cancellationTerms(pol).text, cancelledBy: by, daysBeforeCheckIn: daysBefore,
    refundPct, refundAmount, retainedAmount: Math.round((total - refundAmount) * 100) / 100, currency,
    note: 'Esito secondo i termini dichiarati (' + pol + '). Nessun pagamento è stato incassato da OM: eventuali rimborsi si accordano tra ospite e host, OM non simula pagamenti o rimborsi.' };
}
function stripeStatus() {
  const missing = [];
  if (!process.env.STRIPE_SECRET_KEY) missing.push('STRIPE_SECRET_KEY');
  if (!process.env.STRIPE_PUBLISHABLE_KEY) missing.push('STRIPE_PUBLISHABLE_KEY');
  if (!process.env.STRIPE_WEBHOOK_SECRET) missing.push('STRIPE_WEBHOOK_SECRET');
  return { provider: 'stripe', active: false, paymentsEnabled: false,
    configured: missing.length === 0, status: missing.length ? 'config missing' : 'configurazione presente ma integrazione non attiva',
    missing,
    note: 'I pagamenti online non sono ancora disponibili su OM: nessun pagamento online e nessun blocco temporaneo sulla carta. Le richieste soggiorno si confermano senza pagamento e ci si accorda con l’host.' };
}
function bookingExpiresAt(bk) {
  return bk.expiresAt || new Date(Date.parse(bk.createdAt || now()) + BOOKING_PENDING_HOURS * 3600000).toISOString();
}
function expirePendingBookings(at) {
  const t = at || Date.now(); let expired = 0;
  for (const bk of store.bookings || []) {
    if (bk.status !== 'richiesta inviata') continue;
    bk.expiresAt = bookingExpiresAt(bk);
    if (Date.parse(bk.expiresAt) <= t) {
      bk.status = 'scaduta'; bk.expiredAt = now(); bk.updatedAt = bk.expiredAt; expired++;
      const L = store.listings.find(x => x.id === bk.listingId);
      if (L) logEvent('prenotazione-scaduta', L, { bookingId: bk.id });
      notify(bk.hostId, 'prenotazione', 'Richiesta soggiorno scaduta (48h senza risposta): ' + bk.listingTitle,
        bk.checkIn + ' → ' + bk.checkOut + ' · ' + bk.guests + ' ospiti. La richiesta è scaduta automaticamente dopo 48 ore.', bk.listingId, 'app');
      if (bk.guestId) notify(bk.guestId, 'prenotazione', 'Richiesta soggiorno scaduta: ' + bk.listingTitle,
        'L’host non ha risposto entro 48 ore: la richiesta ' + bk.checkIn + ' → ' + bk.checkOut + ' è scaduta. Nessun pagamento effettuato.', bk.listingId, 'app');
    }
  }
  if (expired) save();
  return expired;
}
function isBlocked(a, b) {
  return (store.blockedUsers || []).some(x => (x.userId === a && x.blockedId === b) || (x.userId === b && x.blockedId === a));
}
function parseReviewCategories(b) {
  if (!b || b.categories == null) return { categories: {} };
  if (typeof b.categories !== 'object' || Array.isArray(b.categories)) return { error: 'Categorie recensione non valide.' };
  const categories = {};
  for (const k of REVIEW_CATEGORIES) {
    if (b.categories[k] == null || b.categories[k] === '') continue;
    const v = int(b.categories[k], 1, 5);
    if (!v) return { error: 'Categoria ' + REVIEW_CATEGORY_LABELS[k] + ': voto da 1 a 5.' };
    categories[k] = v;
  }
  return { categories };
}
function publicReview(r) {
  return { id: r.id, listingId: r.listingId, kind: r.kind || 'soggiorno', verifiedBasis: r.verifiedBasis || 'soggiorno',
    stars: r.stars, categories: r.categories || {}, categoryLabels: REVIEW_CATEGORY_LABELS, text: r.text,
    guestName: r.guestName, hostReply: r.hostReply || null, reports: r.reports || 0,
    moderation: r.moderation || 'pubblicata', translation: r.translation || null,
    translationNote: r.translationNote || 'Traduzione automatica non attiva: testo originale mostrato.', createdAt: r.createdAt };
}
const csvCell = v => {let x=String(v == null ? '' : v); if(/^[=+\-@\t\r]/.test(x))x="'"+x; return '"' + x.replace(/"/g, '""') + '"'};
const toCsv = (head, rows) => [head.join(','), ...rows.map(r => r.map(csvCell).join(','))].join('\r\n') + '\r\n';
function hostRevenue(user) {
  expirePendingBookings();
  const mine = (store.bookings || []).filter(b => b.hostId === user.id);
  const confirmed = mine.filter(b => b.status === 'confermata');
  const byCurrency = {};
  for (const b of confirmed) {
    const cur = (b.quote && b.quote.currency) || 'EUR';
    byCurrency[cur] = byCurrency[cur] || { currency: cur, bookings: 0, nights: 0, grossTotal: 0 };
    byCurrency[cur].bookings++; byCurrency[cur].nights += (b.quote && b.quote.nights) || 0;
    byCurrency[cur].grossTotal += (b.quote && b.quote.total) || 0;
  }
  const today = new Date().toISOString().slice(0, 10);
  return { confirmedCount: confirmed.length,
    upcomingCount: confirmed.filter(b => b.checkOut >= today).length,
    completedCount: confirmed.filter(b => b.checkOut < today).length,
    pendingCount: mine.filter(b => b.status === 'richiesta inviata').length,
    cancelledCount: mine.filter(b => b.status === 'cancellata').length,
    expiredCount: mine.filter(b => b.status === 'scaduta').length,
    byCurrency: Object.values(byCurrency),
    note: 'Ricavi da prenotazioni confermate secondo i preventivi OM dichiarati: OM non incassa pagamenti (Stripe non attivo), quindi sono importi attesi da accordare con gli ospiti, non incassi verificati.' };
}
function hostTasks(user) {
  expirePendingBookings();
  const today = new Date().toISOString().slice(0, 10);
  const state = {}; (store.hostTaskState || []).forEach(t => { state[t.key] = t.done === true; });
  const tasks = [];
  for (const b of (store.bookings || []).filter(x => x.hostId === user.id)) {
    const mk = (type, date, label) => { const key = b.id + ':' + type;
      tasks.push({ key, bookingId: b.id, listingId: b.listingId, listingTitle: b.listingTitle, type, date, label,
        guestName: b.name, guests: b.guests, checkIn: b.checkIn, checkOut: b.checkOut, done: !!state[key] }); };
    if (b.status === 'confermata') {
      if (b.checkIn >= today) mk('checkin', b.checkIn, 'Check-in ' + b.name + ' (' + b.guests + ' ospiti)');
      if (b.checkOut >= today) mk('pulizie', b.checkOut, 'Pulizie e riordino dopo check-out ' + b.name);
    } else if (b.status === 'richiesta inviata') {
      mk('risposta', bookingExpiresAt(b).slice(0, 10), 'Rispondi alla richiesta di ' + b.name + ' (scade ' + bookingExpiresAt(b).slice(0, 16).replace('T', ' ') + ')');
    }
  }
  return tasks.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
}
function dashboardSeries(user, days) {
  const n = days || 30, out = [], byDate = {};
  for (let i = n - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const row = { date, view: 0, contatto: 0, visita: 0, prenotazione: 0, totale: 0 };
    out.push(row); byDate[date] = row;
  }
  for (const e of (store.events || []).filter(x => x.ownerId === user.id)) {
    const row = byDate[String(e.at || '').slice(0, 10)]; if (!row) continue;
    if (row[e.type] != null) row[e.type]++;
    row.totale++;
  }
  return out;
}
function funnelFrom(series) {
  const sum = k => series.reduce((a, r) => a + (r[k] || 0), 0);
  const views = sum('view'), contacts = sum('contatto'), visits = sum('visita'), bookings = sum('prenotazione');
  const pct = (a, b) => b > 0 ? Math.round(a / b * 1000) / 10 : null;
  return { views, contacts, visits, bookings,
    stages: [ { stage: 'views', label: 'Visualizzazioni', count: views },
      { stage: 'contatti', label: 'Contatti', count: contacts, rateFromViewsPct: pct(contacts, views) },
      { stage: 'visite', label: 'Visite', count: visits, rateFromViewsPct: pct(visits, views), rateFromContactsPct: pct(visits, contacts) },
      { stage: 'prenotazioni', label: 'Prenotazioni', count: bookings, rateFromViewsPct: pct(bookings, views), rateFromContactsPct: pct(bookings, contacts) } ],
    note: 'Funnel dagli eventi registrati su OM negli ultimi 30 giorni: conteggi reali, nessuna stima inventata.' };
}

const publisherTypeOf = (b, user) => {
  const t = norm((b && b.publisherType) || '');
  if (PUBLISHER_TYPES.includes(t)) return t;
  const role = norm((user && user.role) || (b && b.ownerRole) || '');
  return PUBLISHER_TYPES.includes(role) ? role : 'privato';
};
const expiryFrom = at => new Date(Date.parse(at || now()) + LISTING_TTL_DAYS * 86400000).toISOString();
const publishedAtOf = L => L.publishedAt || (L.status === 'bozza' ? null : L.createdAt || null);
const expiresAtOf = L => L.expiresAt || (publishedAtOf(L) ? expiryFrom(publishedAtOf(L)) : null);
const isExpiredListing = (L, at) => L.status === 'pubblicato' && !!expiresAtOf(L) && Date.parse(expiresAtOf(L)) <= (at || Date.now());
const effectiveStatus = (L, at) => isExpiredListing(L, at) ? 'scaduto' : (L.status || 'pubblicato');
const isLiveListing = (L, at) => L.status === 'pubblicato' && !isExpiredListing(L, at);
const priceHistoryOf = L => (Array.isArray(L.priceHistory) && L.priceHistory.length)
  ? L.priceHistory : (L.price ? [{ price: L.price, currency: L.currency || 'EUR', at: publishedAtOf(L) || L.createdAt || now() }] : []);
// Event log datato in store (base dashboard): view/contatto/visita/
// prenotazione/cambio-prezzo + ciclo di vita. Mai dati personali extra.
function logEvent(type, L, meta) {
  if (!L) return null;
  if (!Array.isArray(store.events)) store.events = [];
  const e = { id: id('evt'), type, listingId: L.id, listingTitle: L.title || '', ownerId: L.ownerId || '',
    at: now(), ...(meta || {}) };
  store.events.unshift(e);
  if (store.events.length > 20000) store.events.length = 20000;
  return e;
}
const floorNumberOf = L => {
  if (L.floor == null || L.floor === '') return null;
  if (typeof L.floor === 'number') return L.floor;
  const t = norm(L.floor);
  if (/terra|ground/.test(t)) return 0;
  const m = t.match(/-?\d{1,2}/);
  return m ? parseInt(m[0], 10) : null;
};
const energyClassOf = v => {
  const t = String(v || '').toUpperCase().replace(/[^A-G0-9]/g, '');
  return /^(A[1-4]?|B|C|D|E|F|G)$/.test(t) ? t : '';
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Email automatiche OM: mittente unico autorizzato. Invio configurato SOLO
// da variabili ambiente su Render, mai chiavi nel codice:
// - Sender (OM_EMAIL_PROVIDER=sender oppure OM_EMAIL_API_URL su
//   api.sender.net): POST https://api.sender.net/v2/message/send,
//   Authorization Bearer, body {from:{email,name},to:{email},subject,text,html}.
// - Brevo (OM_EMAIL_PROVIDER=brevo oppure OM_EMAIL_API_URL su brevo.com):
//   POST https://api.brevo.com/v3/smtp/email, header api-key, body
//   {sender:{email},to:[{email}],subject,textContent}.
// - Register.it SMTP autenticato (OM_EMAIL_PROVIDER=register|register-smtp|smtp):
//   authsmtp.securemail.pro:465 SSL, AUTH LOGIN con OM_SMTP_USER (casella
//   completa) e OM_SMTP_PASSWORD, entrambi solo da env Render. Host/porta
//   sovrascrivibili con OM_SMTP_HOST/OM_SMTP_PORT; OM_SMTP_SECURE=false è
//   accettato solo verso 127.0.0.1 per i test locali, mai in produzione.
// - Fallback generico esistente: OM_EMAIL_API_URL endpoint POST JSON
//   {from,to,subject,text} con Authorization Bearer + x-api-key.
// OM_EMAIL_API_KEY, OM_EMAIL_FROM (per Sender obbligatoria e uguale
// all'indirizzo qui sotto; per gli altri provider, se impostata deve
// coincidere), OM_PUBLIC_URL (base dei link, default sito live). Senza
// configurazione OM dichiara onestamente che l'invio non è attivo: mai
// fingere un invio riuscito.
const EMAIL_FROM = 'info@omhome.it';
const EMAIL_FROM_NAME = 'OM HOME';
const SENDER_API_URL = 'https://api.sender.net/v2/message/send';
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
function emailConfig() {
  const url = (process.env.OM_EMAIL_API_URL || '').trim();
  const key = (process.env.OM_EMAIL_API_KEY || '').trim();
  const fromEnv = norm(process.env.OM_EMAIL_FROM || '');
  const providerEnv = norm(process.env.OM_EMAIL_PROVIDER || '');
  const localUrl = /^http:\/\/127\.0\.0\.1:\d+\/[^\s]*$/.test(url);
  const urlOk = /^https:\/\/[^\s]+$/.test(url) || localUrl;
  const register = ['register','register-smtp','smtp'].includes(providerEnv);
  const sender = !register && (providerEnv === 'sender' || /^api\.sender\.net([/?#]|$)/i.test(url.replace(/^https?:\/\//i, '')));
  const brevo = !register && !sender && (providerEnv === 'brevo' || /(^|\.)brevo\.com([/?#]|$)/i.test(url.replace(/^https?:\/\//i, '')));
  // Sender/Brevo: endpoint canonico; l'URL locale resta solo per i test con
  // finto server su 127.0.0.1. Provider senza URL usa l'endpoint canonico.
  const endpoint = sender ? (localUrl ? url : SENDER_API_URL) : brevo ? (localUrl ? url : BREVO_API_URL) : url;
  const endpointOk = sender || brevo ? true : urlOk;
  const fromOk = (sender || register || brevo) ? fromEnv === EMAIL_FROM : (!fromEnv || fromEnv === EMAIL_FROM);
  const smtpHost = (process.env.OM_SMTP_HOST || 'authsmtp.securemail.pro').trim();
  const smtpPort = parseInt(process.env.OM_SMTP_PORT || '465', 10);
  const smtpUser = norm(process.env.OM_SMTP_USER || '');
  const smtpPassword = process.env.OM_SMTP_PASSWORD || '';
  const smtpLocal = smtpHost === '127.0.0.1';
  const smtpSecure = smtpLocal && norm(process.env.OM_SMTP_SECURE || '') === 'false' ? false : true;
  const smtpOk = register && fromOk && smtpUser === EMAIL_FROM && !!smtpPassword &&
    /^[a-z0-9.-]+$/i.test(smtpHost) && Number.isInteger(smtpPort) && smtpPort > 0 && smtpPort < 65536 &&
    (smtpSecure || smtpLocal);
  return {
    configured: register ? !!smtpOk : !!(endpointOk && key && fromOk),
    provider: register ? 'register-smtp' : sender ? 'sender' : brevo ? 'brevo' : 'generic',
    from: EMAIL_FROM, fromName: EMAIL_FROM_NAME, url: endpoint, key,
    smtp: { host: smtpHost, port: smtpPort, secure: smtpSecure, user: smtpUser, password: smtpPassword },
  };
}
const emailHtml = text => '<!doctype html><html lang="it"><body><p>' +
  String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/\r?\n/g, '<br>') +
  '</p></body></html>';
const publicBase = () => {
  const b = (process.env.OM_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[^\s]+$/.test(b) || /^http:\/\/127\.0\.0\.1:\d+$/.test(b) ? b : 'https://omhome.it';
};

// Client SMTP minimale (nessuna dipendenza): TLS implicito porta 465,
// AUTH LOGIN, un solo destinatario, MIME text+html. Mai loggare credenziali.
function smtpSend(cfg, to, subject, text) {
  return new Promise((resolve, reject) => {
    if (!EMAIL_RE.test(to) || /[\r\n]/.test(to + subject)) return reject(new Error('smtp destinatario/oggetto non validi'));
    const boundary = 'om-' + crypto.randomBytes(12).toString('hex');
    const enc = v => '=?UTF-8?B?' + Buffer.from(String(v), 'utf8').toString('base64') + '?=';
    const b64 = v => Buffer.from(String(v), 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');
    const message = [
      'From: ' + enc(cfg.fromName) + ' <' + cfg.from + '>',
      'To: <' + to + '>',
      'Subject: ' + enc(subject),
      'Date: ' + new Date().toUTCString(),
      'Message-ID: <' + crypto.randomBytes(16).toString('hex') + '@omhome.it>',
      'MIME-Version: 1.0',
      'Content-Type: multipart/alternative; boundary="' + boundary + '"',
      '',
      '--' + boundary,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      b64(text),
      '--' + boundary,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      b64(emailHtml(text)),
      '--' + boundary + '--',
      '',
    ].join('\r\n').replace(/\r\n\./g, '\r\n..');
    const steps = [
      { expect: 220, send: 'EHLO omhome.it' },
      { expect: 250, send: 'AUTH LOGIN' },
      { expect: 334, send: Buffer.from(cfg.smtp.user).toString('base64') },
      { expect: 334, send: Buffer.from(cfg.smtp.password).toString('base64') },
      { expect: 235, send: 'MAIL FROM:<' + cfg.from + '>' },
      { expect: 250, send: 'RCPT TO:<' + to + '>' },
      { expect: 250, send: 'DATA' },
      { expect: 354, send: message + '\r\n.' },
      { expect: 250, send: 'QUIT' },
      { expect: 221, send: null },
    ];
    let i = 0, buffer = '', done = false;
    const socket = cfg.smtp.secure
      ? tls.connect({ host: cfg.smtp.host, port: cfg.smtp.port, servername: cfg.smtp.host, timeout: 15000 })
      : net.connect({ host: cfg.smtp.host, port: cfg.smtp.port, timeout: 15000 });
    const fail = e => { if (!done) { done = true; socket.destroy(); reject(e); } };
    socket.setEncoding('utf8');
    socket.on('timeout', () => fail(new Error('smtp timeout')));
    socket.on('error', fail);
    socket.on('data', chunk => {
      buffer += chunk;
      let m;
      while ((m = buffer.match(/^(\d{3})([ -])([^\r\n]*)\r\n/))) {
        buffer = buffer.slice(m[0].length);
        if (m[2] === '-') continue; // risposta multilinea
        const code = parseInt(m[1], 10), step = steps[i];
        if (!step || code !== step.expect) return fail(new Error('smtp risposta ' + code));
        i++;
        if (step.send == null) { done = true; socket.end(); return resolve(true); }
        socket.write(step.send + '\r\n');
      }
    });
  });
}
const emailSendDedup = new Map();
async function sendEmail(to, subject, text) {
  const cfg = emailConfig();
  if (!cfg.configured) return { sent: false, configured: false, provider: cfg.provider, from: cfg.from, message: 'La comunicazione via email sarà disponibile quando il servizio sarà attivato.' };
  const recipient = norm(to);
  if (!EMAIL_RE.test(recipient) || /[\r\n]/.test(recipient + subject)) return { sent: false, configured: true, provider: cfg.provider, from: cfg.from, message: 'Destinatario email non valido.' };
  // Idempotenza locale: stessa email transazionale entro 15 minuti non viene
  // reinviata (doppio click/retry). Chiave solo hash: nessun contenuto nei log.
  const dedupKey = crypto.createHash('sha256').update([cfg.provider, recipient, subject, text].join('\0')).digest('hex');
  const previous = emailSendDedup.get(dedupKey);
  if (previous && previous.expiresAt > Date.now()) {
    const result = await previous.promise;
    return { ...result, deduplicated: true };
  }
  const promise = (async () => {
    try {
      if (cfg.provider === 'register-smtp') {
        await smtpSend(cfg, recipient, subject, text);
        return { sent: true, configured: true, provider: cfg.provider, from: cfg.from, message: 'Email inviata da ' + cfg.from + '.' };
      }
      const sender = cfg.provider === 'sender';
      const brevo = cfg.provider === 'brevo';
      const r = await fetch(cfg.url, {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: sender
          ? { accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key }
          : brevo
            ? { accept: 'application/json', 'content-type': 'application/json', 'api-key': cfg.key }
            : { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key, 'x-api-key': cfg.key },
        body: JSON.stringify(sender
          ? { from: { email: cfg.from, name: cfg.fromName }, to: { email: recipient }, subject, text, html: emailHtml(text) }
          : brevo
            ? { sender: { email: cfg.from, name: cfg.fromName }, to: [{ email: recipient }], subject, textContent: text, htmlContent: emailHtml(text), tags: ['om-home-transactional'] }
            : { from: cfg.from, to: recipient, subject, text }),
      });
      const payload = await r.json().catch(() => ({}));
      if (!r.ok) {
        const code = String(payload.code || payload.error || 'http_' + r.status).replace(/[^a-z0-9_.-]/gi, '').slice(0, 80);
        console.error(JSON.stringify({ event: 'om-email-send-failed', provider: cfg.provider, status: r.status, code, recipientDomain: recipient.split('@')[1] || '' }));
        return { sent: false, configured: true, provider: cfg.provider, from: cfg.from, errorCode: code, message: 'Invio email non riuscito, riprova tra poco.' };
      }
      console.log(JSON.stringify({ event: 'om-email-sent', provider: cfg.provider, status: r.status, recipientDomain: recipient.split('@')[1] || '' }));
      return { sent: true, configured: true, provider: cfg.provider, from: cfg.from, messageId: String(payload.messageId || '').slice(0, 160), message: 'Email inviata da ' + cfg.from + '.' };
    } catch (e) {
      const code = e && e.name === 'TimeoutError' ? 'timeout' : 'network_error';
      console.error(JSON.stringify({ event: 'om-email-send-failed', provider: cfg.provider, code, recipientDomain: recipient.split('@')[1] || '' }));
      return { sent: false, configured: true, provider: cfg.provider, from: cfg.from, errorCode: code, message: 'Invio email non riuscito, riprova tra poco.' };
    }
  })();
  emailSendDedup.set(dedupKey, { expiresAt: Date.now() + 15 * 60000, promise });
  const result = await promise;
  if (!result.sent) emailSendDedup.delete(dedupKey); // retry consentito dopo errore
  if (emailSendDedup.size > 1000) for (const [k, v] of emailSendDedup) if (v.expiresAt <= Date.now()) emailSendDedup.delete(k);
  return result;
}
const tokenHash = t => crypto.createHash('sha256').update(String(t || '')).digest('hex');
function makeUserToken(u, kind, hours) {
  const raw = crypto.randomBytes(32).toString('hex');
  u[kind + 'TokenHash'] = tokenHash(raw);
  u[kind + 'TokenExp'] = Date.now() + hours * 3600000;
  save(); return raw;
}
function findUserByToken(kind, raw) {
  if (!raw || String(raw).length < 32) return null;
  const h = tokenHash(raw);
  const u = store.users.find(x => x[kind + 'TokenHash'] && crypto.timingSafeEqual(Buffer.from(x[kind + 'TokenHash']), Buffer.from(h)));
  if (!u || !u[kind + 'TokenExp'] || u[kind + 'TokenExp'] < Date.now()) return null;
  return u;
}

const LANGS = ['it','en','es','fr','de','pt'];
const pickLang = v => LANGS.includes(norm(v)) ? norm(v) : 'it';
const EMAIL_TEMPLATES = {
  it:{verifySubject:'Verifica la tua email su OM',verify:(name,url)=>'Ciao '+name+',\n\nconferma la tua email OM aprendo questo link (valido 48 ore):\n'+url+'\n\nSe non ti sei registrato su OM, ignora questa email.\nOM — si pronuncia home',resetSubject:'Reimposta la password OM',reset:(name,url)=>'Ciao '+name+',\n\nhai chiesto di reimpostare la password OM. Apri questo link (valido 1 ora):\n'+url+'\n\nSe non sei stato tu, ignora questa email: la password resta quella attuale.\nOM — si pronuncia home',contactSubject:code=>'OM: messaggio '+code+' ricevuto',contact:(name,code)=>'Ciao '+name+',\n\nabbiamo ricevuto il tuo messaggio OM '+code+'. OM ti ricontatta a questo indirizzo.\n\nOM — si pronuncia home'},
  en:{verifySubject:'Verify your email on OM',verify:(name,url)=>'Hello '+name+',\n\nconfirm your OM email by opening this link (valid for 48 hours):\n'+url+'\n\nIf you did not register on OM, ignore this email.\nOM — pronounced home',resetSubject:'Reset your OM password',reset:(name,url)=>'Hello '+name+',\n\nyou asked to reset your OM password. Open this link (valid for 1 hour):\n'+url+'\n\nIf this was not you, ignore this email: your password remains unchanged.\nOM — pronounced home',contactSubject:code=>'OM: message '+code+' received',contact:(name,code)=>'Hello '+name+',\n\nwe received your OM message '+code+'. OM will reply to this address.\n\nOM — pronounced home'},
  es:{verifySubject:'Verifica tu email en OM',verify:(name,url)=>'Hola '+name+',\n\nconfirma tu email de OM abriendo este enlace (válido 48 horas):\n'+url+'\n\nSi no te registraste en OM, ignora este email.\nOM — se pronuncia home',resetSubject:'Restablece tu contraseña OM',reset:(name,url)=>'Hola '+name+',\n\nhas pedido restablecer tu contraseña OM. Abre este enlace (válido 1 hora):\n'+url+'\n\nSi no fuiste tú, ignora este email: tu contraseña no cambia.\nOM — se pronuncia home',contactSubject:code=>'OM: mensaje '+code+' recibido',contact:(name,code)=>'Hola '+name+',\n\nhemos recibido tu mensaje OM '+code+'. OM te responderá a esta dirección.\n\nOM — se pronuncia home'},
  fr:{verifySubject:'Vérifiez votre e-mail sur OM',verify:(name,url)=>'Bonjour '+name+',\n\nconfirmez votre e-mail OM en ouvrant ce lien (valable 48 heures) :\n'+url+'\n\nSi vous ne vous êtes pas inscrit sur OM, ignorez cet e-mail.\nOM — se prononce home',resetSubject:'Réinitialisez votre mot de passe OM',reset:(name,url)=>'Bonjour '+name+',\n\nvous avez demandé à réinitialiser votre mot de passe OM. Ouvrez ce lien (valable 1 heure) :\n'+url+'\n\nSi ce n’était pas vous, ignorez cet e-mail : votre mot de passe reste inchangé.\nOM — se prononce home',contactSubject:code=>'OM : message '+code+' reçu',contact:(name,code)=>'Bonjour '+name+',\n\nnous avons reçu votre message OM '+code+'. OM vous répondra à cette adresse.\n\nOM — se prononce home'},
  de:{verifySubject:'Bestätigen Sie Ihre E-Mail bei OM',verify:(name,url)=>'Hallo '+name+',\n\nbestätigen Sie Ihre OM-E-Mail über diesen Link (48 Stunden gültig):\n'+url+'\n\nWenn Sie sich nicht bei OM registriert haben, ignorieren Sie diese E-Mail.\nOM — ausgesprochen home',resetSubject:'OM-Passwort zurücksetzen',reset:(name,url)=>'Hallo '+name+',\n\nSie haben das Zurücksetzen Ihres OM-Passworts angefordert. Öffnen Sie diesen Link (1 Stunde gültig):\n'+url+'\n\nWenn Sie das nicht waren, ignorieren Sie diese E-Mail: Ihr Passwort bleibt unverändert.\nOM — ausgesprochen home',contactSubject:code=>'OM: Nachricht '+code+' erhalten',contact:(name,code)=>'Hallo '+name+',\n\nwir haben Ihre OM-Nachricht '+code+' erhalten. OM antwortet an diese Adresse.\n\nOM — ausgesprochen home'},
  pt:{verifySubject:'Verifique o seu email na OM',verify:(name,url)=>'Olá '+name+',\n\nconfirme o seu email OM abrindo esta ligação (válida por 48 horas):\n'+url+'\n\nSe não se registou na OM, ignore este email.\nOM — pronuncia-se home',resetSubject:'Reponha a palavra-passe OM',reset:(name,url)=>'Olá '+name+',\n\npediu para repor a palavra-passe OM. Abra esta ligação (válida por 1 hora):\n'+url+'\n\nSe não foi você, ignore este email: a palavra-passe mantém-se.\nOM — pronuncia-se home',contactSubject:code=>'OM: mensagem '+code+' recebida',contact:(name,code)=>'Olá '+name+',\n\nrecebemos a sua mensagem OM '+code+'. A OM responderá para este endereço.\n\nOM — pronuncia-se home'},
};
const emailTemplate = lang => EMAIL_TEMPLATES[pickLang(lang)] || EMAIL_TEMPLATES.it;
async function sendVerificationEmail(u) {
  const raw = makeUserToken(u, 'verify', 48), t = emailTemplate(u.lang);
  return sendEmail(u.email, t.verifySubject, t.verify(u.name, publicBase() + '/?verify=' + raw));
}
async function sendResetEmail(u) {
  const raw = makeUserToken(u, 'reset', 1), t = emailTemplate(u.lang);
  return sendEmail(u.email, t.resetSubject, t.reset(u.name, publicBase() + '/?reset=' + raw));
}

function emptyStore() { return { _v: 0, users: [], sessions: {}, listings: [], profiles: [], notifications: [], bookings: [], serviceRequests: [], contacts: [], favorites: [], reviews: [], messages: [], myHomes: [], reportLog: [], visits: [], teamInvites: [], events: [], blockedUsers: [], hostTaskState: [], professionals: [], marketListings: [], marketOrders: [], quoteRequests: [], onboardingDrafts: [], bbExpenses: [], structureOptIns: [], notificationQueue: [], alertEvents: [], analytics: { days: {} } }; }
let store = emptyStore();
const DATA_FILE = process.env.OM_DATA_FILE || '';
if (DATA_FILE) { try { store = Object.assign(emptyStore(), JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))); } catch (e) { /* primo avvio */ } }
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const SB_ON = !!(SB_URL && SB_KEY);
let saveTimer = null, sbLoaded = false, sbError = '';
// --- Log strutturati (JSON, mai segreti) ---
const recentLogs = [];
function logStructured(level, event, meta) {
  const clean = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (/key|token|password|secret|auth|cookie/i.test(k)) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 300) : v;
  }
  const entry = { ts: now(), level, event, ...clean };
  recentLogs.unshift(entry); if (recentLogs.length > 100) recentLogs.length = 100;
  (level === 'error' ? console.error : console.log)(JSON.stringify(entry));
  return entry;
}
// --- Store save: coda serializzata + version + optimistic check ---
// Ogni save() incrementa store._v e accoda UNA scrittura alla volta:
// niente scritture parallele che si sovrascrivono. Su Supabase l'update è
// condizionato alla versione base caricata/salvata (data->>_v = base):
// se un'altra istanza ha scritto nel frattempo, OM NON sovrascrive in
// silenzio: registra il conflitto nei log strutturati e lo espone in
// /api/health. File locale: scrittura atomica tmp+rename.
let saveQueue = Promise.resolve(), savePending = 0, baseVersion = 0;
let lastSaveAt = null, lastSaveError = '', saveConflict = null;
const sbHeaders = () => SB_KEY.startsWith('sb_') ? { apikey: SB_KEY } : { apikey: SB_KEY, authorization: 'Bearer ' + SB_KEY };
async function sbSave(snapshot, version) {
  const body = JSON.stringify({ id: 'main', data: snapshot, updated_at: now() });
  // Update ottimistico condizionato alla versione base.
  const patch = await fetch(SB_URL + '/rest/v1/om_store?id=eq.main&data->>_v=eq.' + baseVersion, {
    method: 'PATCH',
    headers: { ...sbHeaders(), 'content-type': 'application/json', prefer: 'return=representation' },
    signal: AbortSignal.timeout(10000), body: JSON.stringify({ data: snapshot, updated_at: now() })
  });
  if (patch.ok) {
    const rows = await patch.json().catch(() => []);
    if (Array.isArray(rows) && rows.length) { baseVersion = version; return; }
    // Nessuna riga aggiornata: o riga assente/legacy senza _v, o conflitto.
    const chk = await fetch(SB_URL + '/rest/v1/om_store?id=eq.main&select=data', { headers: sbHeaders(), signal: AbortSignal.timeout(10000) });
    const cur = chk.ok ? await chk.json().catch(() => []) : [];
    const remoteV = cur && cur[0] && cur[0].data ? cur[0].data._v : undefined;
    if (remoteV != null && remoteV !== baseVersion) {
      saveConflict = { at: now(), baseVersion, remoteVersion: remoteV, localVersion: version };
      logStructured('error', 'store-save-conflict', saveConflict);
      throw new Error('store conflict: remote _v=' + remoteV + ' base=' + baseVersion);
    }
    // Riga assente o legacy senza _v: prima scrittura con upsert.
  } else if (patch.status !== 400 && patch.status !== 404) {
    throw new Error('supabase save ' + patch.status);
  }
  const r = await fetch(SB_URL + '/rest/v1/om_store', {
    method: 'POST',
    headers: { ...sbHeaders(), 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' },
    signal: AbortSignal.timeout(10000), body
  });
  if (!r.ok) throw new Error('supabase save ' + r.status);
  baseVersion = version;
}
let saveWaiters = [], saveFirstAt = 0;
function save() {
  store._v = (store._v || 0) + 1;
  // Debounce coalescente: raffiche di save() = una scrittura in coda con
  // lo snapshot più recente; la coda serializza comunque le scritture.
  return new Promise(resolve => {
    saveWaiters.push(resolve);
    if (!saveFirstAt) saveFirstAt = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveFirstAt = 0;
      const waiters = saveWaiters; saveWaiters = [];
      savePending++;
      saveQueue = saveQueue.then(async () => {
        try {
          const snapshot = JSON.parse(JSON.stringify(store));
          const version = snapshot._v || 0;
          if (DATA_FILE) {
            const tmp = DATA_FILE + '.tmp';
            fs.writeFileSync(tmp, JSON.stringify(snapshot));
            fs.renameSync(tmp, DATA_FILE);
          }
          if (SB_ON && sbLoaded) await sbSave(snapshot, version);
          lastSaveAt = now(); lastSaveError = '';
        } catch (e) {
          lastSaveError = e.message;
          logStructured('error', 'store-save-failed', { error: e.message });
        } finally { savePending--; waiters.forEach(w => w()); }
      });
    }, Math.min(50, Math.max(0, 1000 - (Date.now() - saveFirstAt))));
  });
}
const flushSave = async () => { while (saveWaiters.length || savePending) await Promise.all([saveQueue, new Promise(r => setTimeout(r, 60))]); };

// Analytics privato aggregato: nessun IP in chiaro, nessun cookie analytics.
// Pepper dedicato (mai il token admin, mai un fallback noto): se OM_ANALYTICS_PEPPER
// non e' impostato su Render, pepper casuale per processo (conteggi visitatori
// si azzerano a ogni riavvio, nessuna reversibilita' degli hash).
const ANALYTICS_PEPPER=process.env.OM_ANALYTICS_PEPPER||crypto.randomBytes(32).toString('hex');
function analyticsClean(v,max=80){return String(v||'').replace(/[<>"'\\]/g,'').trim().slice(0,max)||'Sconosciuto'}
function analyticsDevice(ua,width){ua=String(ua||'');if(/ipad|tablet/i.test(ua)||(width>=768&&width<1024&&/android/i.test(ua)))return'Tablet';if(/mobi|iphone|android/i.test(ua)||width<768)return'Mobile';return'Desktop'}
function analyticsBrowser(ua){ua=String(ua||'');if(/edg\//i.test(ua))return'Edge';if(/opr\/|opera/i.test(ua))return'Opera';if(/firefox\//i.test(ua))return'Firefox';if(/chrome\/|crios\//i.test(ua))return'Chrome';if(/safari\//i.test(ua))return'Safari';return'Altro'}
function analyticsBump(obj,key){key=analyticsClean(key);obj[key]=(obj[key]||0)+1}
function recordAnalytics(req,b={}){
 if(String(req.headers.dnt||'')==='1')return{recorded:false,reason:'dnt'};
 if(!store.analytics||typeof store.analytics!=='object')store.analytics={days:{}};
 if(!store.analytics.days)store.analytics.days={};
 const day=new Date().toISOString().slice(0,10);
 const cutoff=new Date(Date.now()-180*86400000).toISOString().slice(0,10);
 for(const d of Object.keys(store.analytics.days))if(d<cutoff)delete store.analytics.days[d];
 const d=store.analytics.days[day]||(store.analytics.days[day]={views:0,visitors:{},pages:{},countries:{},cities:{},devices:{},browsers:{},referrers:{},languages:{}});
 const ip=clientIp(req);
 const ua=String(req.headers['user-agent']||'').slice(0,300);
 const pepper=ANALYTICS_PEPPER;
 const visitor=crypto.createHmac('sha256',pepper).update(day+'|'+ip+'|'+ua).digest('hex').slice(0,24);
 d.views++;d.visitors[visitor]=1;
 let page=analyticsClean(b.page,120);if(!page.startsWith('/'))page='/'+page;page=page.split('?')[0];
 analyticsBump(d.pages,page);
 const country=analyticsClean(req.headers['cf-ipcountry']||req.headers['x-country-code']||req.headers['x-geo-country']||'Sconosciuto',60);
 const cityRaw=req.headers['cf-ipcity']||req.headers['x-geo-city']||'';
 let city='Sconosciuta';try{city=analyticsClean(decodeURIComponent(String(cityRaw)),80)}catch(e){city=analyticsClean(cityRaw,80)}
 analyticsBump(d.countries,country);analyticsBump(d.cities,city);
 analyticsBump(d.devices,analyticsDevice(ua,Number(b.width)||0));
 analyticsBump(d.browsers,analyticsBrowser(ua));
 let ref='Diretto';try{if(b.referrer)ref=new URL(String(b.referrer)).hostname||'Diretto'}catch(e){}
 analyticsBump(d.referrers,ref);
 analyticsBump(d.languages,analyticsClean(b.language,20));
 save();return{recorded:true};
}
const ANALYTICS_EVENTS=new Set(['cta_primi_operatori','cta_pubblica','cta_registrati','cta_cerca','search_submit','register_start','publish_start','contact_click','division_click','city_click','onboarding_start']);
function recordAnalyticsEvent(req,b={}){
 if(String(req.headers.dnt||'')==='1')return{recorded:false,reason:'dnt'};
 const event=String(b.event||'').trim();
 if(!ANALYTICS_EVENTS.has(event))return{recorded:false,reason:'event-not-allowed'};
 if(!store.analytics||typeof store.analytics!=='object')store.analytics={days:{}};
 if(!store.analytics.days)store.analytics.days={};
 const day=new Date().toISOString().slice(0,10);
 const d=store.analytics.days[day]||(store.analytics.days[day]={views:0,visitors:{},pages:{},countries:{},cities:{},devices:{},browsers:{},referrers:{},languages:{}});
 if(!d.events)d.events={};
 analyticsBump(d.events,event);
 let page=analyticsClean(b.page,120);if(!page.startsWith('/'))page='/'+page;page=page.split('?')[0].split('#')[0];
 if(!d.eventPages)d.eventPages={};
 analyticsBump(d.eventPages,event+' '+page);
 save();return{recorded:true,event};
}
function analyticsReport(days=30){
 const n=Math.min(180,Math.max(1,Number(days)||30));
 const since=new Date(Date.now()-(n-1)*86400000).toISOString().slice(0,10);
 const all=(store.analytics&&store.analytics.days)||{};
 const out={generatedAt:now(),days:n,totals:{views:0,visitors:0},daily:[],pages:{},countries:{},cities:{},devices:{},browsers:{},referrers:{},languages:{},events:{},eventPages:{},privacy:'Aggregato, IP non salvato in chiaro, visitatori stimati con hash giornaliero, retention 180 giorni.'};
 for(const day of Object.keys(all).sort()){if(day<since)continue;const d=all[day];const visitors=Object.keys(d.visitors||{}).length;out.totals.views+=d.views||0;out.totals.visitors+=visitors;out.daily.push({day,views:d.views||0,visitors,events:Object.values(d.events||{}).reduce((s,x)=>s+x,0)});
  for(const k of['pages','countries','cities','devices','browsers','referrers','languages','events','eventPages'])for(const [name,count] of Object.entries(d[k]||{}))out[k][name]=(out[k][name]||0)+count;}
 for(const k of['pages','countries','cities','devices','browsers','referrers','languages','events','eventPages'])out[k]=Object.entries(out[k]).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([name,count])=>({name,count}));
 out.conversions=out.events.map(e=>({event:e.name,count:e.count,per100Views:out.totals.views?Math.round(e.count/out.totals.views*10000)/100:null}));
 return out;
}

function storeDiagnostics() {
  return { version: store._v || 0, baseVersion, queuePending: savePending,
    persistent: SB_ON && sbLoaded, supabaseConfigured: SB_ON, dataFile: !!DATA_FILE,
    lastSaveAt, lastSaveError: lastSaveError || null, conflict: saveConflict,
    counts: { users: store.users.length, listings: store.listings.length,
      bookings: (store.bookings || []).length, messages: (store.messages || []).length, professionals: (store.professionals || []).length, marketListings: (store.marketListings || []).length, marketOrders: (store.marketOrders || []).length } };
}
function emailStatus() {
  const cfg = emailConfig();
  return { configured: cfg.configured, provider: cfg.provider, from: cfg.from };
}
function backupExport() {
  const data = JSON.parse(JSON.stringify(store));
  delete data.sessions; // le sessioni non si esportano: al restore si riaccede
  const checksum = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return { om: 'home', kind: 'om-backup', exportedAt: now(), storeVersion: store._v || 0,
    counts: storeDiagnostics().counts, checksumSha256: checksum,
    note: 'Backup admin OM: contiene dati personali e hash password (mai password in chiaro). Conservalo in luogo sicuro; sessioni escluse.',
    data };
}
// Da chiamare prima di listen(): carica lo store persistente, se configurato.
async function init() {
  if (!SB_ON) return { persistent: false };
  try {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SB_URL) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(SB_URL)) throw new Error('SUPABASE_URL non valido');
    const loadRows = (async () => {
      const r = await fetch(SB_URL + '/rest/v1/om_store?id=eq.main&select=data', { headers: sbHeaders(), signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('load ' + r.status);
      return r.json();
    })();
    const rows = await Promise.race([loadRows,
      new Promise((_, reject) => setTimeout(() => reject(new Error('load timeout 12s')), 12000))]);
    if (rows && rows[0] && rows[0].data) store = Object.assign(emptyStore(), rows[0].data);
    baseVersion = store._v || 0;
    sbLoaded = true;
    return { persistent: true, users: store.users.length, listings: store.listings.length };
  } catch (e) { sbError = e.message; logStructured('error', 'store-load-failed', { error: e.message }); return { persistent: false, error: e.message, failClosed: true }; }
}

// ---------- account ----------
function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 64).toString('hex'); }
function publicUser(u) { return { id: u.id, name: u.name, email: u.email, role: u.role, roles: Array.isArray(u.roles)&&u.roles.length?u.roles:[u.role], phone: u.phone || '', agencyName: u.agencyName || '', lang: pickLang(u.lang), createdAt: u.createdAt, consent: u.consent || null, emailVerified: u.emailVerified !== false, phoneVerified: u.phoneVerified === true, verified: u.emailVerified !== false && u.phoneVerified === true, emailConfigured: emailConfig().configured, notificationPrefs: AVVISI.sanitizePrefs(null, u.notificationPrefs) }; }
const weakPassword=pw=>/^(password|12345678|qwerty123|omwordhome|letmein123)$/i.test(String(pw||''));
async function register(b) {
  const name = str(b.name, 80), email = norm(b.email), pw = String(b.password || '');
  const role = ROLES.includes(b.role) ? b.role : 'visitatore';
  if (name.length < 2) return { error: 'Inserisci il tuo nome.' };
  if (!EMAIL_RE.test(email)) return { error: 'Email non valida.' };
  if (pw.length < 8 || pw.length > 200 || weakPassword(pw)) return { error: 'Password tra 8 e 200 caratteri e non comune.' };
  if (b.consent !== true) return { error: 'Serve il consenso privacy per registrarsi.' };
  if (b.privacyVersion && b.privacyVersion !== PRIVACY_VERSION) return { error: 'Informativa privacy aggiornata: ricarica la pagina e riprova.' };
  if (b.termsVersion && b.termsVersion !== TERMS_VERSION) return { error: 'Termini aggiornati: ricarica la pagina e riprova.' };
  if (role === 'agenzia' && str(b.agencyName, 120).length < 2) return { error: 'Inserisci il nome dell’agenzia.' };
  if (store.users.some(u => u.email === email)) return { error: 'Email già registrata: accedi.' };
  const salt = crypto.randomBytes(16).toString('hex');
  const u = { id: id('usr'), name, email, role, phone: str(b.phone, 30), agencyName: str(b.agencyName, 120), lang: pickLang(b.lang), salt, pwHash: hashPw(pw, salt), emailVerified: false, createdAt: now(), consent: { privacyVersion: PRIVACY_VERSION, termsVersion: TERMS_VERSION, at: now(), source: 'register' } };
  store.users.push(u); save();
  const emailDelivery = await sendVerificationEmail(u);
  return { user: publicUser(u), token: newSession(u), emailDelivery,
    message: emailDelivery.sent ? 'Account creato: ti abbiamo inviato una email di verifica da ' + EMAIL_FROM + '.'
      : 'Account creato. ' + emailDelivery.message + ' La verifica email sarà richiesta quando il servizio di comunicazione via email sarà attivato.' };
}
function newSession(u) {
  const t = crypto.randomBytes(32).toString('hex');
  // Nello store resta solo l'hash del token: un dump del database non dà sessioni valide.
  store.sessions[tokenHash(t)] = { userId: u.id, createdAt: Date.now(), lastSeenAt: Date.now(), exp: Date.now() + 30 * 24 * 3600 * 1000 };
  save(); return t;
}
const pwMatches = (pw, u) => {
  const given = Buffer.from(hashPw(String(pw || '').slice(0, 200), u ? u.salt : 'om-dummy-salt'));
  const stored = Buffer.from(u && u.pwHash ? u.pwHash : '0'.repeat(given.length));
  return given.length === stored.length && crypto.timingSafeEqual(given, stored);
};
function login(b) {
  const u = store.users.find(x => x.email === norm(b.email));
  // Hash calcolato anche se l'email non esiste: niente scorciatoie di tempo.
  if (!pwMatches(b.password, u) || !u) return { error: 'Email o password non corrette.' };
  return { user: publicUser(u), token: newSession(u) };
}
const parseCookies = req => Object.fromEntries(String(req.headers.cookie || '').split(';').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i), (()=>{try{return decodeURIComponent(x.slice(i + 1))}catch(e){return x.slice(i + 1)}})()]; }));
const timingEq = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const isAdminReq = req => !!process.env.OM_ADMIN_TOKEN && timingEq(req.headers['x-om-admin'], process.env.OM_ADMIN_TOKEN);
// Secure sempre fuori da localhost (produzione anche se NODE_ENV non e' impostato su Render).
const cookieSecure = req => req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production' || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(String(req.headers.host || ''));
function sessionCookies(req, token) {
  const secure = cookieSecure(req);
  const csrf = crypto.randomBytes(32).toString('hex');
  const base = '; Path=/; SameSite=Lax; Max-Age=' + (30 * 24 * 3600) + (secure ? '; Secure' : '');
  return { csrf, headers: ['om_session=' + encodeURIComponent(token) + '; HttpOnly' + base, 'om_csrf=' + csrf + base] };
}
const clearSessionCookies = req => { const secure = cookieSecure(req); const base = '; Path=/; SameSite=Lax; Max-Age=0' + (secure ? '; Secure' : ''); return ['om_session=; HttpOnly' + base, 'om_csrf=' + base]; };
function authContext(req) {
  // Bearer legacy rimosso: sessione solo cookie HttpOnly (anti furto via XSS/JSON).
  const t = parseCookies(req).om_session || '';
  if (!t) return null;
  const key = store.sessions[tokenHash(t)] ? tokenHash(t) : t;
  const sess = store.sessions[key];
  if (!sess) return null;
  if (sess.exp < Date.now() || (sess.lastSeenAt && Date.now()-sess.lastSeenAt > 7*24*3600*1000)) { delete store.sessions[key]; save(); return null; }
  if (!sess.lastSeenAt || Date.now()-sess.lastSeenAt > 3600000) { sess.lastSeenAt=Date.now(); save(); }
  const user = store.users.find(u => u.id === sess.userId) || null;
  return user ? { user, via: 'cookie', key, token: t } : null;
}
function authUser(req) { const c = authContext(req); return c ? c.user : null; }
function csrfOk(req) {
  const c = authContext(req);
  if (!c || c.via !== 'cookie' || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  const cookies = parseCookies(req);
  const origin = req.headers.origin || '';
  let originOk = !origin;
  if (origin) { try { originOk = new URL(origin).host === req.headers.host; } catch (e) { originOk = false; } }
  return originOk && timingEq(req.headers['x-om-csrf'], cookies.om_csrf);
}

// ---------- annunci ----------
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const DOC_RE = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;
const VID_RE = /^data:video\/(mp4|webm);base64,[A-Za-z0-9+/=]+$/;
// Controllo firma binaria: il MIME dichiarato non basta. Non sostituisce
// antivirus/quarantena, che restano blocco esterno prima di upload aperti.
function validDataMedia(v) {
  const m = String(v || '').match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/); if (!m) return false;
  let b; try { b = Buffer.from(m[2].slice(0, 64), 'base64'); } catch (e) { return false; }
  const hex = b.toString('hex');
  if (m[1] === 'image/jpeg') return hex.startsWith('ffd8ff');
  if (m[1] === 'image/png') return hex.startsWith('89504e470d0a1a0a');
  if (m[1] === 'image/webp') return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  if (m[1] === 'application/pdf') return b.toString('ascii', 0, 5) === '%PDF-';
  if (m[1] === 'video/mp4') return b.toString('ascii', 4, 8) === 'ftyp';
  if (m[1] === 'video/webm') return hex.startsWith('1a45dfa3');
  return false;
}
// Strip metadati immagini (EXIF/GPS/XMP/testo) prima di conservazione/pubblicazione.
// Parse strutturale: se non garantito, ritorna null e upload viene bloccato.
function stripImageMetadata(v) {
  const m = String(v || '').match(/^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/); if (!m) return null;
  let b; try { b = Buffer.from(m[3], 'base64'); } catch (e) { return null; }
  try {
    if (m[1] === 'image/jpeg') {
      if (!(b[0] === 0xff && b[1] === 0xd8)) return null;
      const out = [b.subarray(0, 2)]; let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) return null;
        let j = i + 1; while (j < b.length && b[j] === 0xff) j++;
        if (j >= b.length) return null;
        const marker = b[j];
        if (marker === 0xda) { out.push(b.subarray(i)); i = b.length; break; } // SOS: dati scan intatti
        if (marker === 0xd9) { out.push(b.subarray(i, j + 1)); i = j + 1; break; }
        if (marker >= 0xd0 && marker <= 0xd7) { out.push(b.subarray(i, j + 1)); i = j + 1; continue; }
        if (j + 2 >= b.length) return null;
        const len = b.readUInt16BE(j + 1); if (len < 2 || j + 1 + len > b.length) return null;
        const seg = b.subarray(i, j + 1 + len);
        // Rimuovi APP1 (EXIF/XMP), APP12, APP13 (Photoshop/IPTC), COM.
        if (![0xe1, 0xec, 0xed, 0xfe].includes(marker)) out.push(seg);
        i = j + 1 + len;
      }
      b = Buffer.concat(out);
    } else if (m[1] === 'image/png') {
      const sig = Buffer.from([137,80,78,71,13,10,26,10]); if (!b.subarray(0,8).equals(sig)) return null;
      const out = [sig]; let i = 8, seenIend = false;
      while (i + 12 <= b.length) {
        const len = b.readUInt32BE(i); const type = b.toString('ascii', i + 4, i + 8);
        if (i + 12 + len > b.length) return null;
        if (!['eXIf','tEXt','iTXt','zTXt','tIME'].includes(type)) out.push(b.subarray(i, i + 12 + len));
        i += 12 + len; if (type === 'IEND') { seenIend = true; break; }
      }
      if (!seenIend) return null; b = Buffer.concat(out);
    } else {
      if (b.toString('ascii',0,4) !== 'RIFF' || b.toString('ascii',8,12) !== 'WEBP') return null;
      const out = []; let i = 12;
      while (i + 8 <= b.length) {
        const type = b.toString('ascii', i, i + 4); const len = b.readUInt32LE(i + 4);
        const total = 8 + len + (len % 2); if (i + total > b.length) return null;
        if (type !== 'EXIF' && type !== 'XMP ') {
          let chunk = Buffer.from(b.subarray(i, i + total));
          if (type === 'VP8X' && len >= 1) chunk[8] &= ~0x0c; // clear EXIF/XMP flags
          out.push(chunk);
        }
        i += total;
      }
      const body = Buffer.concat([Buffer.from('WEBP'), ...out]);
      const head = Buffer.alloc(8); head.write('RIFF',0,'ascii'); head.writeUInt32LE(body.length,4);
      b = Buffer.concat([head, body]);
    }
  } catch (e) { return null; }
  const cleaned = 'data:' + m[1] + ';base64,' + b.toString('base64');
  return validDataMedia(cleaned) ? cleaned : null;
}
const cleanImage = v => (typeof v === 'string' && IMG_RE.test(v) && validDataMedia(v)) ? stripImageMetadata(v) : null;
const isHttps = s => { try{const u=new URL(String(s||''));return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&String(s).length<=500}catch(e){return false} };

function validateListing(b, user) {
  const L = {
    id: id('ann'), ownerId: user.id, ownerName: user.name, ownerRole: user.role,
    publisherType: publisherTypeOf(b, user),
    agencyName: (user.role === 'agenzia' || publisherTypeOf(b, user) === 'agenzia') ? (str(b.agencyName, 120) || user.agencyName || '') : '',
    operation: OPS.includes(b.operation) ? b.operation : (b.status === 'bozza' ? 'vendita' : ''),
    title: str(b.title, 140), description: str(b.description, 4000),
    type: str(b.type, 40) || 'Appartamento', stayType: '',
    price: moneyNum(b.price, 1, 1e10), currency: str(b.currency, 3).toUpperCase() || 'EUR',
    city: str(b.city, 80), zone: str(b.zone, 80), country: str(b.country, 60) || 'Italia',
    countryCode: str(b.countryCode, 2).toUpperCase(), postalCode: str(b.postalCode, 16),
    geo: GEO.sanitizeGeoInput(b),
    region: str(b.region, 60), province: str(b.province, 60),
    heating: str(b.heating, 40), saleType: norm(b.saleType) === 'asta' ? 'asta' : '',
    auctionDate: /^\d{4}-\d{2}-\d{2}$/.test(str(b.auctionDate, 10)) ? str(b.auctionDate, 10) : '',
    address: str(b.address, 160),
    lat: num(b.lat, -90, 90), lng: num(b.lng, -180, 180),
    sqm: int(b.sqm, 5, 100000), rooms: int(b.rooms, 1, 100), bedrooms: int(b.bedrooms, 0, 100),
    bathrooms: int(b.bathrooms, 0, 100), floor: str(b.floor, 30), energyClass: energyClassOf(b.energyClass),
    condition: str(b.condition || b.stato, 40),
    furnished: (b.furnished === true || b.furnished === '1' || b.arredato === true || b.arredato === '1') ? true
      : (b.furnished === false || b.furnished === '0' || b.arredato === false || b.arredato === '0') ? false : null,
    features: Array.isArray(b.features) ? b.features.map(f => str(f, 40)).filter(Boolean).slice(0, 30) : [],
    photos: [], videoUrl: '', videoData: '', floorplan: '', floorplanUrl: '', tour360Url: '', remoteVisit: b.remoteVisit === true, visitExternalUrl: '',
    contactEmail: norm(b.contactEmail), contactPhone: str(b.contactPhone, 30),
    whatsapp: str(b.whatsapp, 30),
    // soggiorni / B&B
    cin: str(b.cin, 40).toUpperCase(), maxGuests: int(b.maxGuests, 1, 100), beds: int(b.beds, 1, 100),
    cleaningFee: moneyNum(b.cleaningFee, 0, 100000) || 0, touristTaxPerPersonNight: moneyNum(b.touristTaxPerPersonNight, 0, 1000) || 0,
    minNights: int(b.minNights, 1, 365) || 1, checkIn: str(b.checkIn, 20), checkOut: str(b.checkOut, 20),
    houseRules: str(b.houseRules, 1000), cancellation: str(b.cancellation, 500),
    cancellationPolicy: CANCELLATION_POLICIES[norm(b.cancellationPolicy)] ? norm(b.cancellationPolicy) : '',
    bbRooms: Array.isArray(b.bbRooms) ? b.bbRooms.slice(0,50).map((r,i)=>({id:str(r&&r.id,40)||('room-'+(i+1)),name:str(r&&r.name,80),type:str(r&&r.type,60),beds:int(r&&r.beds,1,50),maxGuests:int(r&&r.maxGuests,1,50),quantity:int(r&&r.quantity,1,100)||1,price:moneyNum(r&&r.price,1,1e7),currency:str(r&&r.currency,3).toUpperCase()||str(b.currency,3).toUpperCase()||'EUR',services:Array.isArray(r&&r.services)?r.services.map(x=>str(x,50)).filter(Boolean).slice(0,20):[]})).filter(r=>r.name&&r.price) : [],
    descriptionsI18n: (b.descriptionsI18n&&typeof b.descriptionsI18n==='object'&&!Array.isArray(b.descriptionsI18n))?Object.fromEntries(Object.entries(b.descriptionsI18n).filter(([k,v])=>/^[a-z]{2}(-[A-Z]{2})?$/.test(k)&&typeof v==='string').slice(0,12).map(([k,v])=>[k,str(v,4000)])):{},
    managerName: str(b.managerName,120), countryRequirements: str(b.countryRequirements,1000),
    blockedDates: Array.isArray(b.blockedDates) ? b.blockedDates.filter(d => d && /^\d{4}-\d{2}-\d{2}$/.test(d.from) && /^\d{4}-\d{2}-\d{2}$/.test(d.to) && d.from <= d.to).slice(0, 100) : [],
    seasonalPrices: Array.isArray(b.seasonalPrices) ? b.seasonalPrices.filter(d => d && /^\d{4}-\d{2}-\d{2}$/.test(d.from) && /^\d{4}-\d{2}-\d{2}$/.test(d.to) && d.from <= d.to && moneyNum(d.price, 1, 1e7)).map(d => ({ from: d.from, to: d.to, price: moneyNum(d.price, 1, 1e7) })).slice(0, 50) : [],
    longStayDiscounts: Array.isArray(b.longStayDiscounts) ? b.longStayDiscounts.filter(d => d && int(d.minNights, 2, 365) && num(d.pct, 1, 90)).map(d => ({ minNights: int(d.minNights, 2, 365), pct: num(d.pct, 1, 90) })).slice(0, 10) : [],
    petsAllowed: b.petsAllowed === true ? true : b.petsAllowed === false ? false : null,
    accessibility: Array.isArray(b.accessibility) ? b.accessibility.map(f => str(f, 60)).filter(Boolean).slice(0, 20) : [],
    views: 0, status: b.status === 'bozza' ? 'bozza' : 'pubblicato', moderation: 'verifica in corso',
    createdAt: now(), updatedAt: now(),
    publishedAt: b.status === 'bozza' ? null : now(),
    expiresAt: b.status === 'bozza' ? null : expiryFrom(now()),
    renewedAt: null, priceHistory: [],
  };
  const isDraft = L.status === 'bozza';
  if (!L.operation) return { error: 'Scegli vendita, affitto o soggiorno B&B.' };
  // Bozza server: si salva anche incompleta e NON è pubblica; tutti i
  // controlli pieni scattano alla pubblicazione (status pubblicato).
  if (!isDraft && L.title.length < 8) return { error: 'Titolo troppo corto (almeno 8 caratteri).' };
  if (!isDraft && L.description.length < 30) return { error: 'Descrizione troppo corta (almeno 30 caratteri): racconta l’immobile.' };
  if (!isDraft && !L.price) return { error: L.operation === 'soggiorno' ? 'Inserisci il prezzo a notte.' : 'Inserisci il prezzo.' };
  if (!isDraft && !L.city) return { error: 'Inserisci la città.' };
  if (L.contactEmail && !EMAIL_RE.test(L.contactEmail)) return { error: 'Email di contatto non valida.' };
  if (!isDraft && b.truthful !== true) return { error: 'Dichiara che l’annuncio è vero e che puoi pubblicarlo.' };
  if (!isDraft && b.consent !== true) return { error: 'Serve il consenso privacy.' };
  const photos = Array.isArray(b.photos) ? b.photos : [];
  if (photos.length > MAX_PHOTOS) return { error: 'Massimo ' + MAX_PHOTOS + ' foto.' };
  for (const p of photos) {
    const cleanedPhoto = (typeof p === 'string' && p.length <= 1200000) ? cleanImage(p) : null;
    if (!cleanedPhoto) return { error: 'Una foto non è valida, è troppo pesante o contiene metadati non rimovibili in sicurezza: riprova con un’altra foto.' };
    L.photos.push(cleanedPhoto);
  }
  if (b.videoUrl) { if (!isHttps(str(b.videoUrl, 500))) return { error: 'Link video non valido (https).' }; L.videoUrl = str(b.videoUrl, 500); }
  if (b.videoData) {
    if (typeof b.videoData !== 'string' || !VID_RE.test(b.videoData) || !validDataMedia(b.videoData) || b.videoData.length > 6000000)
      return { error: 'Video caricato troppo pesante (max circa 4 MB): usa il link YouTube/Vimeo.' };
    L.videoData = b.videoData;
  }
  if (b.floorplan) {
    if (typeof b.floorplan !== 'string' || !DOC_RE.test(b.floorplan) || !validDataMedia(b.floorplan) || b.floorplan.length > 2000000)
      return { error: 'Planimetria non valida o troppo pesante (immagine o PDF, max circa 1,5 MB).' };
    if (b.floorplan.startsWith('data:image/')) { const cf = cleanImage(b.floorplan); if (!cf) return { error: 'Planimetria immagine con metadati non rimovibili in sicurezza: bloccata.' }; L.floorplan = cf; }
    else L.floorplan = b.floorplan;
  }
  if (b.floorplanUrl) { if (!isHttps(str(b.floorplanUrl, 500))) return { error: 'Link planimetria non valido (https).' }; L.floorplanUrl = str(b.floorplanUrl, 500); }
  if (b.tour360Url) { if (!isHttps(str(b.tour360Url, 500))) return { error: 'Link tour virtuale 360 non valido: serve un link https fornito da te (Matterport, Kuula, Google Street View o simile). OM non inventa tour.' }; L.tour360Url = str(b.tour360Url, 500); }
  if (b.visitExternalUrl) { if (!isHttps(str(b.visitExternalUrl, 500))) return { error: 'Link visita video non valido (https): inserisci il link della tua stanza video o lascialo vuoto, OM genera la pagina visita.' }; L.visitExternalUrl = str(b.visitExternalUrl, 500); }
  if (L.operation === 'soggiorno') {
    // Tipo struttura allineato alla ricerca B&B; valori legacy (B&B,
    // Appartamento, Villa...) vengono canonicalizzati, gli altri rifiutati.
    L.stayType = canonicalStayType(b.stayType || b.type);
    if (!L.stayType && !isDraft) return { error: 'Scegli il tipo di struttura: B&B, appartamento, casa vacanza, hotel, agriturismo o ostello.' };
    if (L.stayType) L.type = STAY_TYPE_LABELS[L.stayType];
    // CIN: obbligatorio solo per soggiorni in Italia, mai richiesto né
    // conservato per strutture all'estero.
    if (isItalyCountry(L.country)) { if (!L.cin && !isDraft) return { error: 'Per i soggiorni in Italia il codice CIN è obbligatorio.' }; }
    else L.cin = '';
    if (!L.maxGuests && !isDraft) return { error: 'Indica quanti ospiti può accogliere.' };
    L.cancellationPolicy = cancellationPolicyOf(L);
  } else { L.stayType = ''; L.cin = ''; L.cancellationPolicy = ''; }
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
  const dup = store.listings.find(x => x.id !== L.id && isLiveListing(x) && norm(x.title) === norm(L.title) && norm(x.city) === norm(L.city) && x.price === L.price);
  if (dup) { L.warnings.push('Possibile duplicato di un annuncio già su OM: segnalato automaticamente per verifica.'); L.moderation = 'segnalato automatico: possibile duplicato'; }
  if (L.warnings.some(w => /insolito|duplicato/.test(w)) && L.moderation === 'verifica in corso') L.moderation = 'segnalato automatico: prezzo o duplicato da verificare';
  L.priceHistory = L.price ? [{ price: L.price, currency: L.currency, at: L.publishedAt || L.createdAt }] : [];
  L.mapUrl = (L.lat != null && L.lng != null)
    ? 'https://www.openstreetmap.org/?mlat=' + L.lat + '&mlon=' + L.lng + '#map=16/' + L.lat + '/' + L.lng
    : 'https://www.openstreetmap.org/search?query=' + encodeURIComponent([L.address, L.zone, L.city, L.country].filter(Boolean).join(', '));
  return { listing: L };
}

// ---------- scheda ricerca + match (avvisi-core) ----------
function validateProfile(b, user) { return AVVISI.normalizeSavedSearch(b, user.id, id, now()); }
function matchReasons(P, L) { return AVVISI.matchSavedSearch(P, L, canonicalStayType); }
function alertDue(P, at) {
  if (!P || P.active === false) return false;
  return true; // in-app immediata sempre; frequenza/riepilogo regola solo l'email in coda
}
let alertQueueRunning = false;
function processAlertQueue() {
  if (alertQueueRunning) return Promise.resolve(null);
  alertQueueRunning = true;
  return AVVISI.processQueue(store, { nowMs: Date.now(), send: (to, subject, text) => sendEmail(to, subject, text) })
    .then(r => { alertQueueRunning = false; save(); return r; })
    .catch(() => { alertQueueRunning = false; return null; });
}
function notify(userId, kind, title, message, listingId, channel, extra) {
  extra = extra || {};
  const u = store.users.find(x => x.id === userId);
  if (!u) return null;
  const prefs = AVVISI.sanitizePrefs(null, u.notificationPrefs);
  const prefKey = AVVISI.KIND_PREF[kind];
  const pref = prefKey ? prefs[prefKey] : null;
  const evtId = extra.eventId || AVVISI.eventId([userId, kind, listingId || '', extra.profileId || '', extra.messageId || '', title]);
  if (extra.eventId && !AVVISI.recordEvent(store, evtId, { userId, kind, listingId: listingId || '' }, now())) return null; // dedupe evento
  const wantEmail = channel === 'email' || (pref && pref.email === true);
  if (pref && pref.inApp === false && !extra.forceInApp && !wantEmail) return null; // preferenza utente: nessun avviso
  const inApp = !(pref && pref.inApp === false && !extra.forceInApp);
  const n = {
    id: id('not'), userId, kind, title, message, listingId: listingId || '',
    profileId: extra.profileId || '', priceAtAlert: extra.priceAtAlert || null,
    conversationId: extra.conversationId || '', messageId: extra.messageId || '',
    link: extra.link || (listingId ? '/annuncio/' + listingId : '/#account'),
    eventId: evtId,
    channel: channel || 'app', read: false, createdAt: now(),
    delivery: 'in-app',
  };
  if (channel === 'whatsapp') {
    n.delivery = 'WhatsApp automatico non attivo: avviso solo in-app, nessun messaggio inviato';
  } else if (wantEmail) {
    const digestMs = AVVISI.freqMs(extra.frequency || prefs.digest);
    const deliverAfterMs = extra.deliverAfterMs || (digestMs ? Date.now() + digestMs : Date.now());
    const q = AVVISI.enqueueEmail(store, { eventId: evtId, userId, to: u.email, subject: title,
      text: message + '\n\nApri OMHOME.IT: ' + publicBase() + n.link, kind, notificationId: n.id, deliverAfterMs }, Date.now());
    n.delivery = !emailConfig().configured
      ? 'in-app subito; servizio email non attivo: nessuna email inviata'
      : q.created
      ? (digestMs ? 'in-app subito; email nel riepilogo ' + (extra.frequency || prefs.digest) : 'in-app; email in coda da ' + EMAIL_FROM)
      : 'in-app; email gia in coda (dedupe)';
    n.queueJobId = q.job.id;
  }
  if (inApp) store.notifications.unshift(n);
  if (wantEmail && channel !== 'whatsapp') processAlertQueue();
  return n;
}
function alertForProfile(P, L, reasons) {
  if (P.userId === L.ownerId) return 0; // anti-loop: mai avvisare l'inserzionista
  const prev = store.notifications.filter(n => n.userId === P.userId && n.profileId === P.id && n.listingId === L.id && /^match/.test(n.kind));
  const drop = AVVISI.priceDropOf(L);
  const lastPrice = prev.length ? prev[0].priceAtAlert : null;
  const isDrop = !!(prev.length && drop && L.price === drop.to && lastPrice && L.price < lastPrice);
  const alerts = P.alerts || { newListings: true, priceDrops: true };
  if (isDrop && alerts.priceDrops === false) return 0;
  if (!isDrop && prev.length) return 0; // gia avvisato per questo annuncio (anche pre-patch)
  if (!isDrop && alerts.newListings === false) return 0;
  const evtId = isDrop
    ? AVVISI.eventId([P.userId, 'match-price-drop', P.id, L.id, drop.from, drop.to])
    : AVVISI.eventId([P.userId, 'match', P.id, L.id]);
  P.lastAlertAt = now();
  const n = notify(P.userId, isDrop ? 'match-price-drop' : 'match',
    (isDrop ? 'Prezzo sceso su OMHOME.IT: ' : 'Nuovo immobile per te su OMHOME.IT: ') + L.title,
    [L.zone, L.city, L.country].filter(Boolean).join(' · ') + ' · ' + L.currency + ' ' + Number(L.price).toLocaleString('it-IT') +
    (isDrop ? ' (prima ' + L.currency + ' ' + Number(drop.from).toLocaleString('it-IT') + ')' : '') +
    (L.operation === 'soggiorno' ? '/notte' : '') + ' · Perché ti avvisiamo: ' + reasons.join(', ') +
    '. Apri la scheda annuncio su OMHOME.IT.',
    L.id, P.channel, { profileId: P.id, priceAtAlert: L.price, eventId: evtId, frequency: P.frequency });
  return n ? 1 : 0;
}
function runMatchesForListing(L) {
  if (!isLiveListing(L)) return 0;
  let created = 0;
  for (const P of store.profiles) {
    if (!P.active || P.userId === L.ownerId) continue;
    const reasons = matchReasons(P, L);
    if (!reasons) continue;
    created += alertForProfile(P, L, reasons);
  }
  return created;
}
function runMatchesForProfile(P) {
  let created = 0;
  for (const L of store.listings) {
    if (!isLiveListing(L) || L.ownerId === P.userId) continue;
    const reasons = matchReasons(P, L);
    if (!reasons) continue;
    created += alertForProfile(P, L, reasons);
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
  let base = 0; const nightly = [];
  for (let i = 0; i < nights; i++) {
    const day = new Date(Date.parse(checkIn) + i * DAY).toISOString().slice(0, 10);
    const season = (L.seasonalPrices || []).find(d => day >= d.from && day <= d.to);
    const price = season ? season.price : L.price;
    nightly.push({ date: day, price, seasonal: !!season }); base += price;
  }
  const disc = (L.longStayDiscounts || []).filter(d => nights >= d.minNights).sort((a, b) => b.pct - a.pct)[0];
  const discount = disc ? Math.round(base * disc.pct / 100) : 0;
  const tax = nights * guests * (L.touristTaxPerPersonNight || 0);
  return { nights, base, nightly, discount, discountPct: disc ? disc.pct : 0, cleaningFee: L.cleaningFee || 0, touristTax: tax, total: base - discount + (L.cleaningFee || 0) + tax, currency: L.currency };
}
function parseIcsDates(text) {
  const out = [];
  const blocks = String(text || '').split(/BEGIN:VEVENT/i).slice(1);
  for (const bl of blocks) {
    const g = k => { const m = bl.match(new RegExp(k + '(?:;[^:\r\n]*)?:([^\r\n]+)', 'i')); return m ? m[1].trim() : ''; };
    const normD = v => { const m = String(v).match(/(\d{4})(\d{2})(\d{2})/); return m ? m[1] + '-' + m[2] + '-' + m[3] : ''; };
    const from = normD(g('DTSTART')); let to = normD(g('DTEND'));
    if (!from) continue;
    if (!to || to <= from) to = new Date(Date.parse(from) + DAY).toISOString().slice(0, 10);
    out.push({ from, to });
  }
  return out.slice(0, 200);
}
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  const src = String(text || '').replace(/\r\n/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"' && src[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const clean = rows.filter(r => r.some(x => String(x).trim()));
  if (clean.length < 2) return [];
  const head = clean[0].map(h => norm(h).replace(/[^a-z0-9]/g, ''));
  return clean.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o; });
}
function parseXmlListings(text) {
  const out = [];
  const blocks = String(text || '').match(/<(listing|annuncio|item|property)\b[\s\S]*?<\/\1>/gi) || [];
  for (const rawBl of blocks) {
    const bl = rawBl.replace(/^<(listing|annuncio|item|property)\b[^>]*>/i, '').replace(/<\/(listing|annuncio|item|property)>$/i, '');
    const o = {};
    for (const m of bl.matchAll(/<([a-zA-Z][\w-]*)[^>]*>([\s\S]*?)<\/\1>/g)) {
      o[norm(m[1]).replace(/[^a-z0-9]/g, '')] = m[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim();
    }
    if (Object.keys(o).length) out.push(o);
  }
  return out;
}
const QUICK_REPLIES = ['Buongiorno, è ancora disponibile?', 'Possiamo fissare una visita?', 'Può inviarmi maggiori informazioni?', 'Grazie, la ricontatto presto.'];
function createBooking(b, user) {
  expirePendingBookings();
  const L = store.listings.find(x => x.id === b.listingId && x.operation === 'soggiorno' && isLiveListing(x));
  if (!L) return { error: 'Soggiorno non trovato.' };
  if (user && isBlocked(user.id, L.ownerId)) return { error: 'Non puoi inviare richieste a questo host: uno dei due ha bloccato l’altro su OM.' };
  const checkIn = str(b.checkIn, 10), checkOut = str(b.checkOut, 10);
  const guests = int(b.guests, 1, 100);
  const name = str(b.name, 80) || (user ? user.name : ''), email = norm(b.email) || (user ? user.email : '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut <= checkIn)
    return { error: 'Date non valide: il check-out deve essere dopo il check-in.' };
  if (checkIn < new Date().toISOString().slice(0, 10)) return { error: 'Il check-in è nel passato.' };
  if (!guests || guests > (L.maxGuests || 1)) return { error: 'Ospiti oltre la capienza (' + (L.maxGuests || 1) + ').' };
  const nights = nightsBetween(checkIn, checkOut);
  if (!Number.isFinite(nights) || nights > 365 || Date.parse(checkOut) > Date.now() + 2 * 365 * DAY) return { error: 'Soggiorno troppo lungo o troppo lontano: massimo 365 notti entro 2 anni.' };
  if (nights < (L.minNights || 1)) return { error: 'Soggiorno minimo ' + L.minNights + ' notti.' };
  if (!stayAvailable(L, checkIn, checkOut)) return { error: 'Date non disponibili per questo soggiorno.' };
  if (name.length < 2 || !EMAIL_RE.test(email)) return { error: 'Inserisci nome ed email per la richiesta.' };
  const bk = {
    id: id('pre'), listingId: L.id, listingTitle: L.title, hostId: L.ownerId,
    guestId: user ? user.id : '', name, email, phone: str(b.phone, 30), message: str(b.message, 1000),
    checkIn, checkOut, guests, quote: stayQuote(L, checkIn, checkOut, guests),
    status: 'richiesta inviata', createdAt: now(),
    expiresAt: new Date(Date.now() + BOOKING_PENDING_HOURS * 3600000).toISOString(),
    cancellationPolicy: cancellationPolicyOf(L), cancellationTerms: cancellationTerms(cancellationPolicyOf(L)).text,
    payment: { provider: 'stripe', active: false, status: stripeStatus().status, hold: false },
    note: 'I pagamenti online non sono ancora disponibili e non viene bloccato alcun importo sulla carta: l’host conferma o rifiuta entro 48 ore, altrimenti la richiesta scade automaticamente. Poi vi accordate direttamente. ' +
      cancellationTerms(cancellationPolicyOf(L)).text + ' ' + stripeStatus().note,
  };
  store.bookings.unshift(bk);
  logEvent('prenotazione', L, { bookingId: bk.id, checkIn, checkOut, guests });
  if (user) { store.messages = store.messages || []; store.messages.unshift({ id: id('msg'), listingId: L.id, listingTitle: L.title, fromId: user.id, fromName: user.name, toId: L.ownerId, bookingId: bk.id, text: 'Richiesta soggiorno ' + checkIn + ' → ' + checkOut + ', ' + guests + ' ospiti.' + (bk.message ? ' ' + bk.message : ''), read: false, createdAt: now() }); }
  notify(L.ownerId, 'prenotazione', 'Richiesta di soggiorno: ' + L.title,
    name + ' · ' + checkIn + ' → ' + checkOut + ' · ' + guests + ' ospiti · totale stimato ' + bk.quote.currency + ' ' +
    bk.quote.total.toLocaleString('it-IT') + '. Contatto: ' + email + (bk.phone ? ' · ' + bk.phone : ''), L.id, 'email');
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
async function createServiceRequest(b, user) {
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
  // Email solo se configurata da variabili ambiente: altrimenti fallback
  // onesto, richiesta salvata in-app e nessuna email dichiarata inviata.
  const cfg = emailConfig();
  if (cfg.configured) {
    const toOm = await sendEmail(EMAIL_FROM, 'OM richiesta ' + r.code + ' · ' + r.serviceLabel,
      'Nuova richiesta OM ' + r.code + '\nServizio: ' + r.serviceLabel + '\nNome: ' + name + '\nEmail: ' + email +
      (r.phone ? '\nTelefono: ' + r.phone : '') + (r.city ? '\nCittà: ' + r.city : '') +
      (r.country ? '\nNazione: ' + r.country : '') + '\n\n' + message);
    const toUser = await sendEmail(email, 'OM: richiesta ' + r.code + ' ricevuta',
      'Ciao ' + name + ',\n\nabbiamo ricevuto la tua richiesta OM ' + r.code + ' (' + r.serviceLabel + '). OM ti ricontatta a questo indirizzo.\n\nOM — si pronuncia home');
    r.emailDelivery = (toOm.sent && toUser.sent) ? 'email inviata a OM e conferma inviata a ' + email : 'richiesta salvata su OM; invio email non riuscito, OM la vede comunque in piattaforma';
  } else {
    r.emailDelivery = 'richiesta salvata su OM; comunicazione via email non ancora disponibile, nessuna email inviata';
  }
  r.note = 'Richiesta salvata su OM (' + r.emailDelivery + '). Conserva il codice richiesta.';
  save();
  return { request: r };
}


async function createContact(b, user) {
  const name = str(b.name, 80) || (user ? user.name : ''), email = norm(b.email) || (user ? user.email : '');
  const subject = str(b.subject, 160), message = str(b.message, 3000), lang = pickLang(b.lang || (user && user.lang));
  if (name.length < 2) return { error: 'Inserisci il tuo nome.' };
  if (!EMAIL_RE.test(email)) return { error: 'Email non valida.' };
  if (subject.length < 3) return { error: 'Inserisci un oggetto.' };
  if (message.length < 10) return { error: 'Scrivi un messaggio di almeno 10 caratteri.' };
  if (b.consent !== true) return { error: 'Serve il consenso privacy per inviare il messaggio a OM.' };
  const c = { id: id('cnt'), code: 'OM-C-' + crypto.randomBytes(3).toString('hex').toUpperCase(), userId: user ? user.id : '', name, email, subject, message, lang, status: 'ricevuto da OM', createdAt: now() };
  if (!Array.isArray(store.contacts)) store.contacts = [];
  store.contacts.unshift(c);
  const cfg = emailConfig();
  if (cfg.configured) {
    const t = emailTemplate(lang);
    const toOm = await sendEmail(EMAIL_FROM, 'OM contatto ' + c.code + ' · ' + subject, 'Nuovo messaggio OM ' + c.code + '\nNome: ' + name + '\nEmail: ' + email + '\nLingua: ' + lang + '\n\n' + message);
    const toUser = await sendEmail(email, t.contactSubject(c.code), t.contact(name, c.code));
    c.emailDelivery = (toOm.sent && toUser.sent) ? 'email inviata a OM e conferma inviata a ' + email : 'messaggio salvato su OM; invio email non riuscito, OM lo vede comunque in piattaforma';
  } else {
    c.emailDelivery = 'messaggio salvato su OM; comunicazione via email non ancora disponibile, nessuna email inviata';
  }
  c.note = 'Messaggio salvato su OM (' + c.emailDelivery + '). Conserva il codice.';
  save();
  return { contact: c };
}

// ---------- Landing strutture: opt-in volontario / double opt-in ----------
const STRUCTURE_TYPES = ['hotel','bnb','agriturismo','casa-vacanza','appartamento','residence','campeggio','altro'];
const STRUCTURE_CONSENT_VERSION = 'om-home-strutture-2026-12-18.1';
const STRUCTURE_CONSENT_TEXT = 'Acconsento separatamente a ricevere email marketing OM HOME dedicate alle strutture ricettive. Posso revocare il consenso in qualsiasi momento.';
const safeTokenEq = (a,b) => { const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||'')); return x.length===y.length && x.length>0 && crypto.timingSafeEqual(x,y); };
function publicStructureOptIn(x) {
  const { confirmTokenHash, confirmTokenExp, unsubscribeTokenHash, ipHash, userAgent, ...pub } = x || {};
  return pub;
}
async function createStructureOptIn(b, req) {
  b = b && typeof b === 'object' ? b : {};
  if (str(b.website, 200)) return { ok:true, status:'pending', emailConfigured:emailConfig().configured, message:'Richiesta registrata. Controlla la tua email per la conferma, se il servizio email è attivo.' };
  const structureName=str(b.structureName,120), structureType=str(b.structureType,40), city=str(b.city,80);
  const email=norm(b.email), phone=str(b.phone,30);
  if (structureName.length<2) return { error:'Inserisci il nome della struttura.' };
  if (!STRUCTURE_TYPES.includes(structureType)) return { error:'Seleziona il tipo di struttura.' };
  if (city.length<2) return { error:'Inserisci la città.' };
  if (!EMAIL_RE.test(email) || email.length>160) return { error:'Email non valida.' };
  if (phone && !/^[+0-9][0-9 .()/-]{5,29}$/.test(phone)) return { error:'Telefono non valido.' };
  if (b.privacyAck!==true) return { error:'Serve prendere visione dell’informativa privacy.' };
  if (b.marketingConsent!==true) return { error:'Per questa iscrizione serve il consenso marketing separato.' };
  if (!Array.isArray(store.structureOptIns)) store.structureOptIns=[];
  let rec=store.structureOptIns.find(x=>x.email===email);
  const cfg=emailConfig();
  if (rec && rec.status==='confirmed') {
    return { ok:true, status:'confirmed', emailConfigured:cfg.configured, message:'Iscrizione già confermata: nessun nuovo consenso necessario.' };
  }
  if (rec && rec.status==='pending' && rec.emailDelivery==='sent' && rec.confirmationSentAt && Date.now()-Date.parse(rec.confirmationSentAt)<15*60000) {
    return { ok:true, status:'pending', emailConfigured:cfg.configured, emailDelivery:'sent', deduplicated:true, message:'Email di conferma già inviata: controlla la casella e completa il double opt-in. Fino alla conferma nessun consenso marketing è attivo.' };
  }
  const rawConfirm=crypto.randomBytes(32).toString('hex');
  const rawUnsubscribe=crypto.randomBytes(32).toString('hex');
  const ip=clientIp(req);
  const base={structureName,structureType,city,email,phone,status:'pending',source:str(b.source,60)||'landing-strutture',
    privacyVersion:PRIVACY_VERSION,privacyAckAt:now(),marketingConsent:true,marketingConsentAt:now(),
    marketingConsentVersion:STRUCTURE_CONSENT_VERSION,marketingConsentText:STRUCTURE_CONSENT_TEXT,
    confirmTokenHash:tokenHash(rawConfirm),confirmTokenExp:Date.now()+72*3600000,
    unsubscribeTokenHash:tokenHash(rawUnsubscribe),ipHash:ip?tokenHash(ip):'',userAgent:str(req&&req.headers&&req.headers['user-agent'],240),updatedAt:now()};
  if (rec) Object.assign(rec,base); else { rec={id:id('sopt'),createdAt:now(),...base}; store.structureOptIns.unshift(rec); }
  delete rec.confirmedAt; delete rec.unsubscribedAt;
  let delivery='not_configured';
  if (cfg.configured) {
    const confirmUrl=publicBase()+'/strutture/conferma?token='+rawConfirm;
    const unsubUrl=publicBase()+'/strutture/disiscrizione?token='+rawUnsubscribe;
    const sent=await sendEmail(email,'Conferma iscrizione OM HOME strutture',
      'Ciao '+structureName+',\n\nconferma il consenso a ricevere email OM HOME dedicate alle strutture ricettive aprendo questo link (valido 72 ore):\n'+confirmUrl+'\n\nSe non hai chiesto tu questa iscrizione, ignora questa email: nessun consenso verrà attivato.\nPer revocare in futuro: '+unsubUrl+'\n\nOM HOME — omhome.it');
    delivery=sent.sent?'sent':'failed';
    const manager=await sendEmail(EMAIL_FROM,'OMHOME nuova adesione strutture da confermare',
      'Nuova registrazione OMHOME (double opt-in in attesa)\nStruttura: '+structureName+'\nTipo: '+structureType+'\nCittà: '+city+'\nEmail: '+email+(phone?'\nTelefono: '+phone:'')+'\nData/ora richiesta: '+rec.marketingConsentAt+'\nConsenso marketing separato: sì, versione '+STRUCTURE_CONSENT_VERSION+'\nStato: pending, nessun consenso marketing attivo finché non conferma dal link.');
    rec.managerNotificationDelivery=manager.sent?'sent':'failed'; if(manager.sent) rec.managerNotifiedAt=now();
  }
  rec.emailDelivery=delivery; rec.confirmationEmailConfigured=cfg.configured; if(delivery==='sent') rec.confirmationSentAt=now(); save();
  return { ok:true, status:'pending', emailConfigured:cfg.configured, emailDelivery:delivery,
    message: delivery==='sent'
      ? 'Richiesta registrata: apri l’email di conferma e completa il double opt-in. Fino alla conferma nessun consenso marketing è attivo.'
      : 'Richiesta registrata come in attesa. L’email automatica di conferma non è ancora attiva o non è stata inviata: nessun consenso marketing è attivo finché la conferma non sarà completata.' };
}
async function confirmStructureOptIn(token) {
  const raw=String(token||''); if (raw.length<32) return { error:'Link di conferma non valido o scaduto.' };
  const h=tokenHash(raw), rec=(store.structureOptIns||[]).find(x=>safeTokenEq(x.confirmTokenHash,h));
  if (!rec || !rec.confirmTokenExp || rec.confirmTokenExp<Date.now()) return { error:'Link di conferma non valido o scaduto. Iscriviti di nuovo dalla pagina strutture.' };
  rec.status='confirmed'; rec.confirmedAt=now(); rec.updatedAt=now(); delete rec.confirmTokenHash; delete rec.confirmTokenExp;
  if (emailConfig().configured) {
    const manager=await sendEmail(EMAIL_FROM,'OMHOME adesione strutture confermata',
      'Adesione OMHOME confermata (double opt-in completato)\nStruttura: '+rec.structureName+'\nTipo: '+rec.structureType+'\nCittà: '+rec.city+'\nEmail: '+rec.email+(rec.phone?'\nTelefono: '+rec.phone:'')+'\nConsenso registrato: '+rec.marketingConsentAt+'\nConferma: '+rec.confirmedAt+'\nVersione consenso: '+rec.marketingConsentVersion);
    rec.managerConfirmationNotificationDelivery=manager.sent?'sent':'failed'; if(manager.sent) rec.managerConfirmationNotifiedAt=now();
  }
  save();
  return { ok:true, status:'confirmed', message:'Consenso confermato: grazie, la tua struttura è iscritta alle comunicazioni OM HOME.' };
}
function unsubscribeStructureOptIn(token) {
  const raw=String(token||''); if (raw.length<32) return { error:'Link di disiscrizione non valido.' };
  const h=tokenHash(raw), rec=(store.structureOptIns||[]).find(x=>safeTokenEq(x.unsubscribeTokenHash,h));
  if (!rec) return { error:'Link di disiscrizione non valido.' };
  rec.status='unsubscribed'; rec.marketingConsent=false; rec.unsubscribedAt=now(); rec.updatedAt=now();
  delete rec.confirmTokenHash; delete rec.confirmTokenExp; delete rec.unsubscribeTokenHash; save();
  return { ok:true, status:'unsubscribed', message:'Disiscrizione completata: non riceverai più email marketing OM HOME per strutture.' };
}

// ---------- HTTP ----------
const hits = new Map();
const loginFailures = new Map();
function rateLimited(req, key, max) {
  const k = key + ':' + rateLimitIp(req);
  const arr = (hits.get(k) || []).filter(t => Date.now() - t < 3600000);
  arr.push(Date.now()); hits.set(k, arr);
  if (hits.size > 5000) for (const [hk, hv] of hits) if (!hv.some(t => Date.now() - t < 3600000)) hits.delete(hk);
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
const listingRating = listingId => { const rs = (store.reviews || []).filter(r => r.listingId === listingId && r.moderation !== 'nascosta');
  const categoryAverages = {};
  for (const k of REVIEW_CATEGORIES) { const vals = rs.map(r => r.categories && r.categories[k]).filter(v => v >= 1 && v <= 5);
    if (vals.length) categoryAverages[k] = Math.round(vals.reduce((a, v) => a + v, 0) / vals.length * 10) / 10; }
  return rs.length ? { ratingAvg: Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10, reviewsCount: rs.length, categoryAverages, categoryLabels: REVIEW_CATEGORY_LABELS } : { ratingAvg: 0, reviewsCount: 0, categoryAverages, categoryLabels: REVIEW_CATEGORY_LABELS }; };
const publicListing = L => { const { ownerId, reports, address, lat, lng, contactEmail, contactPhone, whatsapp, visitExternalUrl, warnings, moderation, ...pub } = L; const owner = store.users.find(u => u.id === ownerId);
  const aLat = lat != null ? Math.round(lat * 100) / 100 : null, aLng = lng != null ? Math.round(lng * 100) / 100 : null;
  const mapUrl = (aLat != null && aLng != null) ? 'https://www.openstreetmap.org/?mlat=' + aLat + '&mlon=' + aLng + '#map=14/' + aLat + '/' + aLng
    : 'https://www.openstreetmap.org/search?query=' + encodeURIComponent([L.zone, L.city, L.country].filter(Boolean).join(', '));
  return { ...pub, ...listingRating(L.id), lat: aLat, lng: aLng, mapUrl,
    publisherType: publisherTypeOf(L, null), publisherLabel: PUBLISHER_LABELS[publisherTypeOf(L, null)],
    cancellationPolicy: L.operation === 'soggiorno' ? cancellationPolicyOf(L) : '',
    cancellationTerms: L.operation === 'soggiorno' ? cancellationTerms(cancellationPolicyOf(L)).text : '',
    condition: L.condition || '', furnished: L.furnished === true ? true : L.furnished === false ? false : null,
    energyClass: energyClassOf(L.energyClass), floorNum: floorNumberOf(L),
    publishedAt: publishedAtOf(L), expiresAt: expiresAtOf(L), updatedAt: L.updatedAt || L.createdAt || null,
    status: effectiveStatus(L), priceHistory: priceHistoryOf(L),
    pricePerSqm: (L.price && L.sqm) ? Math.round(L.price / L.sqm) : 0, locationNote: 'Posizione approssimata (zona/città): indirizzo esatto solo dall’inserzionista.',
    ownerVerified: !!(owner && owner.emailVerified !== false && owner.phoneVerified === true),
    ownerEmailVerified: !!(owner && owner.emailVerified !== false), ownerPhoneVerified: !!(owner && owner.phoneVerified === true) }; };

// ---------- MASTER360 P2: ricerca OM server (full-text semplice) ----------
// Solo annunci pubblicati e non scaduti. Filtri numerici: dato ignoto =
// escluso e contato in filters.excludedUnknown (mai presentato come ok).
// Classe energetica/stato/arredato: solo se dichiarati. Ordinamenti con
// ignoti in fondo. Paginazione limit/offset (limit max 100).
const paramOf = (q, keys) => {
  for (const k of keys) {
    const v = q && typeof q.get === 'function' ? q.get(k) : (q ? q[k] : undefined);
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};
function listingSearchText(L) {
  return norm([L.title, L.description, L.city, L.zone, L.country, L.region, L.province, L.heating, L.saleType, L.type, L.stayType,
    L.agencyName, L.ownerName, PUBLISHER_LABELS[publisherTypeOf(L, null)], L.condition,
    L.energyClass ? 'classe ' + L.energyClass : '', L.furnished === true ? 'arredato' : '',
    (L.features || []).join(' '), (L.accessibility || []).join(' ')].filter(Boolean).join(' '));
}
function searchListings(q) {
  q = q || {};
  const numP = keys => { const v = paramOf(q, keys); const n = v ? parseItalianAmount(v) : 0; return n > 0 ? n : null; };
  const intP = keys => { const v = paramOf(q, keys); const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 && v !== '' ? n : null; };
  const F = {
    q: paramOf(q, ['q', 'query', 'text', 'keyword']),
    city: paramOf(q, ['city']), zone: paramOf(q, ['zone']), country: paramOf(q, ['country']),
    operation: paramOf(q, ['operation']), type: paramOf(q, ['type']),
    priceMin: numP(['priceMin', 'budgetMin']), priceMax: numP(['priceMax', 'budgetMax', 'budget']),
    sqmMin: numP(['sqmMin', 'mqMin', 'mq']), sqmMax: numP(['sqmMax', 'mqMax']),
    roomsMin: intP(['roomsMin', 'vaniMin', 'vani']), roomsMax: intP(['roomsMax', 'vaniMax']),
    bathsMin: intP(['bathsMin', 'bathroomsMin']), bathsMax: intP(['bathsMax', 'bathroomsMax']),
    floorMin: intP(['floorMin']), floorMax: intP(['floorMax']),
    floor: paramOf(q, ['floor']),
    energyClass: energyClassOf(paramOf(q, ['energyClass', 'energy'])),
    condition: paramOf(q, ['condition', 'stato']),
    furnished: paramOf(q, ['furnished', 'arredato']),
    publisherType: PUBLISHER_TYPES.includes(norm(paramOf(q, ['publisherType']))) ? norm(paramOf(q, ['publisherType'])) : '',
    publishedAfter: paramOf(q, ['publishedAfter', 'dateFrom']),
    publishedBefore: paramOf(q, ['publishedBefore', 'dateTo']),
    publishedWithinDays: intP(['publishedWithinDays', 'publishedDays']),
    guests: intP(['guests']), bedroomsMin: intP(['bedroomsMin']), bedroomsMax: intP(['bedroomsMax']),
    region: paramOf(q, ['region']), province: paramOf(q, ['province']),
    saleType: paramOf(q, ['saleType']), heating: paramOf(q, ['heating']),
    features: paramOf(q, ['features', 'feature']), onlyFloorplan: paramOf(q, ['onlyFloorplan']),
    pets: paramOf(q, ['pets']), freeCancellation: paramOf(q, ['freeCancellation']),
    accessibility: paramOf(q, ['accessibility']),
    checkIn: paramOf(q, ['checkIn']), checkOut: paramOf(q, ['checkOut']),
    sort: paramOf(q, ['sort']) || 'relevance',
  };
  const limitRaw = intP(['limit']);
  const limit = Math.min(100, Math.max(1, limitRaw == null ? 50 : limitRaw));
  const offset = Math.max(0, intP(['offset']) || 0);
  const tokens = norm(F.q).split(' ').filter(t => t.length >= 2);
  const afterMs = F.publishedWithinDays != null && F.publishedWithinDays > 0
    ? Date.now() - F.publishedWithinDays * 86400000
    : (F.publishedAfter ? Date.parse(F.publishedAfter) : null);
  const beforeMs = F.publishedBefore ? Date.parse(F.publishedBefore) + 86399999 : null;
  let excludedUnknown = 0, excludedKnown = 0;
  const range = (value, min, max, allowZero) => {
    if (min == null && max == null) return 'ok';
    if (value == null || (value === 0 && !allowZero)) return 'unknown';
    if (min != null && value < min) return 'known';
    if (max != null && value > max) return 'known';
    return 'ok';
  };
  const scored = [];
  for (const L of store.listings) {
    if (!isLiveListing(L)) continue;
    // filtri categorici / testo
    if (F.city && norm(L.city) !== norm(F.city)) { excludedKnown++; continue; }
    if (F.zone && !norm(L.zone + ' ' + L.description).includes(norm(F.zone))) { excludedKnown++; continue; }
    if (F.country && norm(L.country) !== norm(F.country)) { excludedKnown++; continue; }
    // Master Assoluto: regione/provincia dichiarate o derivate dalla città
    // dichiarata (geografia); se ignote e filtro attivo -> escluse e contate.
    const geo = MASTER.CITY_GEO[norm(L.city)] || null;
    const regionOf = L.region || (geo ? geo[0] : ''), provinceOf = L.province || (geo ? geo[1] : '');
    if (F.region && norm(regionOf) !== norm(F.region)) { if (!regionOf) excludedUnknown++; else excludedKnown++; continue; }
    if (F.province && norm(provinceOf) !== norm(F.province)) { if (!provinceOf) excludedUnknown++; else excludedKnown++; continue; }
    if (F.saleType && norm(L.saleType || '') !== norm(F.saleType)) { excludedKnown++; continue; }
    if (F.heating && !norm(L.heating || '').includes(norm(F.heating))) { if (!L.heating) excludedUnknown++; else excludedKnown++; continue; }
    if (F.onlyFloorplan === '1' && !(L.floorplan || L.floorplanUrl)) { excludedUnknown++; continue; }
    if (F.features) {
      const want = F.features.split(',').map(x => x.trim()).filter(k => MASTER.FEATURES[k]);
      const bad = want.some(k => MASTER.featureState(L, k) !== true);
      if (bad) { if (want.some(k => MASTER.featureState(L, k) == null)) excludedUnknown++; else excludedKnown++; continue; }
    }
    if (F.operation && L.operation !== F.operation) { excludedKnown++; continue; }
    if (F.type) {
      const qt = canonicalStayType(F.type);
      if (!(norm(L.type) === norm(F.type) || (qt && (L.stayType || canonicalStayType(L.type)) === qt))) { excludedKnown++; continue; }
    }
    if (F.publisherType && publisherTypeOf(L, null) !== F.publisherType) { excludedKnown++; continue; }
    const hay = listingSearchText(L);
    if (tokens.length && !tokens.every(t => hay.includes(t))) { excludedKnown++; continue; }
    if (F.guests && !(L.maxGuests >= F.guests)) { excludedKnown++; continue; }
    if (F.bedroomsMin && !(L.bedrooms >= F.bedroomsMin)) { if (!L.bedrooms) excludedUnknown++; else excludedKnown++; continue; }
    if (F.bedroomsMax && !(L.bedrooms && L.bedrooms <= F.bedroomsMax)) { if (!L.bedrooms) excludedUnknown++; else excludedKnown++; continue; }
    if (F.pets === '1' && !(L.petsAllowed === true || /animali ammessi|pet friendly/i.test((L.houseRules || '') + ' ' + (L.features || []).join(' ')))) { excludedKnown++; continue; }
    if (F.freeCancellation === '1' && cancellationPolicyOf(L) !== 'flessibile' && !/gratuita|free cancellation/i.test(L.cancellation || '')) { excludedKnown++; continue; }
    if (F.accessibility === '1' && !((L.accessibility || []).length || /accessibil|senza barriere|ascensore/i.test((L.features || []).join(' ') + ' ' + L.description))) { excludedKnown++; continue; }
    if (F.checkIn && F.checkOut && L.operation === 'soggiorno' && !stayAvailable(L, F.checkIn, F.checkOut)) { excludedKnown++; continue; }
    // numerici intervallo: ignoto escluso e contato
    const checks = [
      range(L.price || null, F.priceMin, F.priceMax),
      range(L.sqm || null, F.sqmMin, F.sqmMax),
      range(L.rooms || null, F.roomsMin, F.roomsMax),
      range(L.bathrooms == null ? null : L.bathrooms, F.bathsMin, F.bathsMax, true),
      range(floorNumberOf(L), F.floorMin, F.floorMax, true),
    ];
    if (F.floor === 'terra') checks.push(floorNumberOf(L) == null ? 'unknown' : floorNumberOf(L) === 0 ? 'ok' : 'known');
    if (F.floor === 'alto') checks.push(floorNumberOf(L) == null ? 'unknown' : floorNumberOf(L) >= 3 ? 'ok' : 'known');
    if (/^\d+$/.test(F.floor)) checks.push(floorNumberOf(L) == null ? 'unknown' : floorNumberOf(L) === parseInt(F.floor, 10) ? 'ok' : 'known');
    // dichiarati soltanto
    if (F.energyClass) checks.push(!energyClassOf(L.energyClass) ? 'unknown' : energyClassOf(L.energyClass) === F.energyClass ? 'ok' : 'known');
    if (F.condition) checks.push(!L.condition ? 'unknown' : norm(L.condition).includes(norm(F.condition)) ? 'ok' : 'known');
    if (F.furnished === '1' || F.furnished === 'true') checks.push(L.furnished == null ? 'unknown' : L.furnished === true ? 'ok' : 'known');
    if (F.furnished === '0' || F.furnished === 'false') checks.push(L.furnished == null ? 'unknown' : L.furnished === false ? 'ok' : 'known');
    const pubMs = Date.parse(publishedAtOf(L) || L.createdAt || '');
    if (afterMs != null && Number.isFinite(afterMs)) checks.push(!Number.isFinite(pubMs) ? 'unknown' : pubMs >= afterMs ? 'ok' : 'known');
    if (beforeMs != null && Number.isFinite(beforeMs)) checks.push(!Number.isFinite(pubMs) ? 'unknown' : pubMs <= beforeMs ? 'ok' : 'known');
    if (checks.includes('unknown')) { excludedUnknown++; continue; }
    if (checks.includes('known')) { excludedKnown++; continue; }
    const score = tokens.reduce((a, t) => a + (norm(L.title).includes(t) ? 3 : 1), 0)
      + ((L.photos || []).length ? 1 : 0);
    scored.push({ L, score });
  }
  const val = (x, k) => {
    const L = x.L;
    if (k === 'price') return L.price || null;
    if (k === 'sqm') return L.sqm || null;
    if (k === 'eurMq') return (L.price && L.sqm) ? L.price / L.sqm : null;
    if (k === 'date') { const t = Date.parse(publishedAtOf(L) || L.createdAt || ''); return Number.isFinite(t) ? t : null; }
    return null;
  };
  const sortBy = (k, dir) => (a, b) => {
    const va = val(a, k), vb = val(b, k);
    if (va == null && vb == null) return b.score - a.score;
    if (va == null) return 1; // ignoti in fondo, sempre
    if (vb == null) return -1;
    return dir * (va - vb) || b.score - a.score;
  };
  const SORTS = {
    'price-asc': sortBy('price', 1), 'price-desc': sortBy('price', -1),
    'pAsc': sortBy('price', 1), 'pDesc': sortBy('price', -1),
    'sqm-asc': sortBy('sqm', 1), 'sqm-desc': sortBy('sqm', -1), 'mq': sortBy('sqm', -1),
    'date-desc': sortBy('date', -1), 'date-asc': sortBy('date', 1), 'newest': sortBy('date', -1),
    'eurMq-asc': sortBy('eurMq', 1), 'eurMq-desc': sortBy('eurMq', -1), 'eurMq': sortBy('eurMq', 1),
  };
  if (SORTS[F.sort]) scored.sort(SORTS[F.sort]);
  else scored.sort((a, b) => b.score - a.score || sortBy('date', -1)(a, b));
  const total = scored.length;
  const page = scored.slice(offset, offset + limit);
  const listings = page.map(x => publicListing(x.L));
  // count = totale (come /api/search), returned = pagina: semantica
  // allineata parte B 2027-01-02, cambio dichiarato in nota rilascio.
  return {
    count: total, total, returned: page.length, limit, offset,
    hasMore: offset + page.length < total,
    omCount: total, externalCount: 0,
    sort: SORTS[F.sort] ? F.sort : 'relevance',
    filters: { ...F, excludedUnknown, excludedKnown,
      unknownNote: excludedUnknown ? excludedUnknown + ' annunci OM esclusi perché un dato filtrato non è dichiarato (prezzo/mq/vani/bagni/piano/classe/stato/arredato/data): OM non li presenta come compatibili.' : '' },
    listings, results: listings,
  };
}
// Annunci simili OM: stessa città/operazione prima, vicinanza prezzo/mq/vani.
function similarListings(L, limit) {
  const n = Math.min(12, Math.max(1, limit || 6));
  return store.listings.filter(x => x.id !== L.id && isLiveListing(x))
    .map(x => {
      let score = 0;
      if (norm(x.city) === norm(L.city)) score += 40;
      if (x.operation === L.operation) score += 25;
      if (norm(x.type) === norm(L.type)) score += 10;
      if (L.zone && norm(x.zone) === norm(L.zone)) score += 10;
      if (L.price && x.price) score += Math.max(0, 15 - Math.abs(Math.log(x.price / L.price)) * 10);
      if (L.sqm && x.sqm) score += Math.max(0, 10 - Math.abs(x.sqm - L.sqm) / 10);
      if (L.rooms && x.rooms) score += Math.max(0, 6 - Math.abs(x.rooms - L.rooms) * 2);
      return { x, score };
    })
    .filter(y => y.score >= 40)
    .sort((a, b) => b.score - a.score)
    .slice(0, n).map(y => publicListing(y.x));
}

// ---------- Fase 6: squadra/co-host + visite a distanza ----------
const TEAM_ROLES = { cohost: ['view','edit','calendar','bookings','visits'], collaboratore: ['view','edit','visits'], 'sola-lettura': ['view'] };
const TEAM_PERMS = ['view','edit','calendar','bookings','visits'];
function teamAccess(user, L, perm) {
  if (!user || !L) return false;
  if (L.ownerId === user.id) return true;
  return (store.teamInvites || []).some(t => t.status === 'attivo' && t.acceptedBy === user.id && t.ownerId === L.ownerId &&
    (!t.listingId || t.listingId === L.id) && (t.permissions || []).includes(perm || 'view'));
}
const publicVisit = v => ({ id: v.id, code: v.code, listingId: v.listingId, listingTitle: v.listingTitle, requesterName: v.requesterName,
  scheduledAt: v.scheduledAt, durationMin: v.durationMin, participants: v.participants, status: v.status,
  externalUrl: v.status === 'confermata' ? (v.externalUrl || '') : '', roomPath: '/visita/' + v.id + '?code=' + v.roomCode, note: v.note || '', createdAt: v.createdAt, updatedAt: v.updatedAt || v.createdAt });
const publicInvite = t => ({ id: t.id, ownerId: t.ownerId, listingId: t.listingId || '', listingTitle: t.listingTitle || '', email: t.email,
  role: t.role, permissions: t.permissions, status: t.status, expiresAt: t.expiresAt, createdAt: t.createdAt, acceptedBy: t.acceptedBy || '' });

function purgeRetention(at) {
  const t = at || Date.now(); let changed = 0;
  for (const [k, sess] of Object.entries(store.sessions || {})) {
    if (!sess || sess.exp < t || (sess.lastSeenAt && t - sess.lastSeenAt > RETENTION.sessionIdleDays * 86400000)) { delete store.sessions[k]; changed++; }
  }
  const cutoff = (arr, days, field) => (arr || []).filter(x => { const d = Date.parse(x[field || 'createdAt'] || x.updatedAt || ''); const keep = !Number.isFinite(d) || t - d <= days * 86400000; if (!keep) changed++; return keep; });
  store.onboardingDrafts = cutoff(store.onboardingDrafts, RETENTION.onboardingDraftDays, 'updatedAt');
  store.notifications = cutoff(store.notifications, RETENTION.notificationDays);
  store.reportLog = cutoff(store.reportLog, RETENTION.reportLogDays);
  store.events = cutoff(store.events, RETENTION.eventDays);
  if (Array.isArray(store.alertEvents)) store.alertEvents = store.alertEvents.filter(e => t - Date.parse(e.at || '') < RETENTION.eventDays * 86400000);
  if (Array.isArray(store.notificationQueue)) store.notificationQueue = store.notificationQueue.filter(j => j.status === 'queued' || j.status === 'retry' || t - Date.parse(j.createdAt || '') < 90 * 86400000);
  if (Array.isArray(store.structureOptIns)) {
    store.structureOptIns = store.structureOptIns.filter(x => {
      const created = Date.parse(x.createdAt || '');
      if (x.status !== 'confirmed' && Number.isFinite(created) && t - created > 90 * 86400000) { changed++; return false; }
      if (x.confirmTokenExp && x.confirmTokenExp < t) { delete x.confirmTokenHash; delete x.confirmTokenExp; changed++; }
      return true;
    });
  }
  for (const u of store.users || []) {
    if (u.verifyTokenExp && u.verifyTokenExp < t) { delete u.verifyTokenHash; delete u.verifyTokenExp; changed++; }
    if (u.resetTokenExp && u.resetTokenExp < t) { delete u.resetTokenHash; delete u.resetTokenExp; changed++; }
  }
  if (changed) save();
  return changed;
}
async function handle(req, res, u) {
  const p = u.pathname;
  if (!p.startsWith('/api/')) return false;
  const json = (code, obj, extraHeaders) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=(self)', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'content-security-policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self' https:; img-src 'self' data: https:; media-src 'self' data: https:; connect-src 'self' https:; script-src 'self'; style-src 'self' https:; style-src-attr 'unsafe-inline'; font-src 'self' data: https:", ...(req.headers['x-forwarded-proto']==='https'?{'strict-transport-security':'max-age=31536000; includeSubDomains'}:{}), ...(extraHeaders || {}) }); res.end(JSON.stringify(obj)); };
  const needAuth = () => { const user = authUser(req); if (!user) json(401, { error: 'Accedi o registrati prima (gratis).' }); return user; };
  try {
    purgeRetention();
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && !String(req.headers['content-type']||'').toLowerCase().startsWith('application/json')) { json(415,{error:'Content-Type application/json richiesto.'}); return true; }
    if (!csrfOk(req)) { json(403, { error: 'Controllo sicurezza CSRF non superato: ricarica la pagina e riprova.', code: 'CSRF' }); return true; }
    if (p === '/api/auth/register' && req.method === 'POST') {
      if (rateLimited(req, 'reg', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = await register(await readBody(req)); if (!r.error && r.token) { const sc = sessionCookies(req, r.token); const { token: _t, ...pub } = r; json(201, { ...pub, csrfToken: sc.csrf, sessionMode: 'httponly-cookie' }, { 'set-cookie': sc.headers }); } else json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/auth/login' && req.method === 'POST') {
      if (rateLimited(req, 'login', 30)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const body = await readBody(req);
      const email = norm(body && body.email);
      const emailKey = 'email:' + crypto.createHash('sha256').update(email).digest('hex');
      const pairKey = emailKey + ':' + rateLimitIp(req);
      const recentFailures = key => (loginFailures.get(key) || []).filter(t => Date.now() - t < 3600000);
      if (recentFailures(pairKey).length >= 10 || recentFailures(emailKey).length >= 100) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = login(body || {});
      if (r.error) {
        for (const key of [pairKey, emailKey]) { const arr = recentFailures(key); arr.push(Date.now()); loginFailures.set(key, arr); }
        if (loginFailures.size > 10000) for (const [k, v] of loginFailures) if (!v.some(t => Date.now() - t < 3600000)) loginFailures.delete(k);
      } else loginFailures.delete(pairKey);
      if (!r.error && r.token) { const sc = sessionCookies(req, r.token); const { token: _t, ...pub } = r; json(200, { ...pub, csrfToken: sc.csrf, sessionMode: 'httponly-cookie' }, { 'set-cookie': sc.headers }); } else json(r.error ? 401 : 200, r); return true;
    }
    if (p === '/api/auth/session-exchange' && req.method === 'POST') {
      const c = authContext(req); if (!c) { json(401, { error: 'Sessione non valida: accedi di nuovo.' }); return true; }
      const fresh = newSession(c.user); delete store.sessions[c.key]; delete store.sessions[c.token]; save(); const sc = sessionCookies(req, fresh); json(200, { ok: true, user: publicUser(c.user), csrfToken: sc.csrf, sessionMode: 'httponly-cookie', rotated: true }, { 'set-cookie': sc.headers }); return true;
    }
    if (p === '/api/auth/logout' && req.method === 'POST') {
      const c = authContext(req); if (c) { delete store.sessions[c.key]; delete store.sessions[c.token]; }
      save(); json(200, { ok: true }, { 'set-cookie': clearSessionCookies(req) }); return true;
    }
    if (p === '/api/auth/email-status' && req.method === 'GET') {
      const cfg = emailConfig();
      json(200, { configured: cfg.configured, provider: cfg.provider, from: cfg.from,
        message: cfg.configured ? 'Email automatiche OM attive da ' + cfg.from + '.' : 'La comunicazione via email sarà disponibile quando il servizio sarà attivato.' });
      return true;
    }
    if (p === '/api/auth/verify-email' && req.method === 'POST') {
      if (rateLimited(req, 'verify', 30)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const b = await readBody(req);
      const u = findUserByToken('verify', b.token);
      if (!u) { json(400, { error: 'Link di verifica non valido o scaduto: accedi e chiedi una nuova email dalla tua area OM.' }); return true; }
      u.emailVerified = true; delete u.verifyTokenHash; delete u.verifyTokenExp; save();
      json(200, { ok: true, message: 'Email verificata: ora puoi pubblicare annunci su OM.' }); return true;
    }
    if (p === '/api/auth/resend-verification' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'resend-verify', 10)) { json(429, { error: 'Troppi invii richiesti, riprova più tardi.' }); return true; }
      if (user.emailVerified !== false) { json(200, { ok: true, alreadyVerified: true, message: 'La tua email è già verificata.' }); return true; }
      const d = await sendVerificationEmail(user);
      json(d.sent ? 200 : 503, { ok: d.sent, emailDelivery: d, message: d.sent ? 'Email di verifica inviata da ' + EMAIL_FROM + ': controlla anche lo spam.' : d.message + ' Finché il servizio di comunicazione via email non sarà attivato puoi usare OM e pubblicare: la verifica diventerà obbligatoria all’attivazione.' });
      return true;
    }
    if (p === '/api/auth/forgot-password' && req.method === 'POST') {
      if (rateLimited(req, 'forgot', 10)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const b = await readBody(req);
      const cfg = emailConfig();
      const u = store.users.find(x => x.email === norm(b.email));
      if (u && cfg.configured) await sendResetEmail(u);
      // Risposta identica che l'email esista o no; onesta sullo stato del servizio.
      json(200, { ok: true, emailConfigured: cfg.configured,
        message: cfg.configured
          ? 'Se l’email è registrata su OM, ti abbiamo inviato da ' + EMAIL_FROM + ' un link per reimpostare la password (valido 1 ora). Controlla anche lo spam.'
          : 'Il reset automatico via email non è ancora attivo su OM, quindi non abbiamo inviato nulla. Chiedi aiuto a OM dal modulo richiesta servizio indicando la tua email di registrazione.' });
      return true;
    }
    if (p === '/api/auth/reset-password' && req.method === 'POST') {
      if (rateLimited(req, 'reset', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const b = await readBody(req);
      const pw = String(b.newPassword || '');
      if (pw.length < 8 || pw.length > 200) { json(400, { error: 'Nuova password tra 8 e 200 caratteri.' }); return true; }
      const u = findUserByToken('reset', b.token);
      if (!u) { json(400, { error: 'Link di reset non valido o scaduto: chiedine uno nuovo da “Password dimenticata”.' }); return true; }
      u.salt = crypto.randomBytes(16).toString('hex'); u.pwHash = hashPw(pw, u.salt);
      u.emailVerified = true; // chi apre il link dalla casella dimostra di controllarla
      delete u.resetTokenHash; delete u.resetTokenExp;
      const emailKey = 'email:' + crypto.createHash('sha256').update(norm(u.email)).digest('hex');
      for (const key of [...loginFailures.keys()]) if (key === emailKey || key.startsWith(emailKey + ':')) loginFailures.delete(key);
      Object.keys(store.sessions).forEach(t => { if (store.sessions[t].userId === u.id) delete store.sessions[t]; });
      save(); json(200, { ok: true, message: 'Password reimpostata: accedi con la nuova password.' }); return true;
    }
    if (p === '/api/macro14/readiness' && req.method === 'GET') { json(200, M14.readiness()); return true; }
    if (p === '/api/master/readiness' && req.method === 'GET') { json(200, M14.masterReadiness({ users: store.users.length, listings: store.listings.length, professionals: (store.professionals || []).length, marketListings: (store.marketListings || []).length })); return true; }
    if (p.startsWith('/api/geo/') && req.method === 'GET') {
      if (rateLimited(req, 'geo', 120)) { json(429, { error: 'Troppe ricerche geografiche, riprova tra poco.' }); return true; }
      const q = u.searchParams;
      if (p === '/api/geo/cities') { json(200, await GEO.searchCities(q.get('q') || '', q.get('lang') || '', Number(q.get('limit')) || 8)); return true; }
      if (p === '/api/geo/zones') {
        const ext = String(q.get('extent') || '').split(',').map(Number);
        json(200, await GEO.searchZones({ q: q.get('q') || '', city: q.get('city') || '', countryCode: q.get('countryCode') || '', extent: ext.length === 4 && ext.every(Number.isFinite) ? ext : null, lang: q.get('lang') || '' }));
        return true;
      }
      if (p === '/api/geo/reverse') { json(200, await GEO.reverse(q.get('lat'), q.get('lng'), q.get('lang') || '')); return true; }
      json(404, { error: 'Endpoint geografico non trovato.' }); return true;
    }
    if (p === '/api/onboarding/validate' && req.method === 'POST') {
      if (rateLimited(req, 'onboarding-validate', 60)) { json(429, { error: 'Troppi controlli, riprova più tardi.' }); return true; }
      const b = await readBody(req); if(!b.record||b.record.privacyRead!==true){json(400,{error:'Devi dichiarare di aver letto l\'informativa privacy.'});return true;} const cr=saveConsent(b.record,'onboarding-validate',null); const r = M14.validateRecord(b.kind, b.record || {}); r.consentRecord=cr; save(); json(r.ok ? 200 : 422, r); return true;
    }
    if (p === '/api/onboarding/drafts' && req.method === 'GET') { const user=needAuth(); if(!user)return true; json(200,{drafts:(store.onboardingDrafts||[]).filter(x=>x.ownerId===user.id)}); return true; }
    if (p === '/api/onboarding/drafts' && req.method === 'POST') {
      const user=needAuth(); if(!user)return true;
      if(rateLimited(req,'onboarding-draft',60)){json(429,{error:'Troppi salvataggi, riprova più tardi.'});return true;}
      const b=await readBody(req); const role=['proprietario','agenzia','struttura','professionista','venditore'].includes(b.role)?b.role:'';
      if(!role){json(400,{error:'Ruolo onboarding non valido.'});return true;}
      const kind={proprietario:'estate',agenzia:'estate',struttura:'stay',professionista:'professional',venditore:'seller'}[role];
      if(!b.record||b.record.privacyRead!==true){json(400,{error:'Devi dichiarare di aver letto l\'informativa privacy.'});return true;} const cr=saveConsent(b.record,'onboarding-draft',user.id); const validation=M14.validateRecord(kind,b.record||{});
      const key=M14.dedupeKey(kind,validation);
      store.onboardingDrafts=store.onboardingDrafts||[];
      if(store.onboardingDrafts.some(x=>x.ownerId===user.id&&x.dedupeKey===key&&x.status!=='archiviata')){json(409,{error:'Bozza onboarding duplicata: modifica quella esistente.'});return true;}
      const draft={id:id('onb'),ownerId:user.id,role,kind,record:validation.value,validation:{ok:validation.ok,errors:validation.errors,warnings:validation.warnings,completeness:validation.completeness},dedupeKey:key,status:'bozza',createdAt:now(),updatedAt:now(),submittedAt:null,reviewNote:'',consentRecord:cr};
      store.onboardingDrafts.unshift(draft); save();
      json(201,{draft,note:'Bozza salvata sul server OM: non pubblica e non contatta nessuno.'}); return true;
    }
    const onbOne=p.match(/^\/api\/onboarding\/drafts\/([\w-]+)(\/submit)?$/);
    if(onbOne && ['PATCH','DELETE','POST'].includes(req.method)){
      const user=needAuth(); if(!user)return true;
      const d=(store.onboardingDrafts||[]).find(x=>x.id===onbOne[1]&&x.ownerId===user.id);
      if(!d){json(404,{error:'Bozza onboarding non trovata o non tua.'});return true;}
      if(req.method==='DELETE'){store.onboardingDrafts=store.onboardingDrafts.filter(x=>x.id!==d.id);save();json(200,{ok:true});return true;}
      if(onbOne[2]){
        const validation=M14.validateRecord(d.kind,d.record||{});
        if(!validation.ok){json(422,{error:'Bozza incompleta: correggi prima di inviare a verifica.',validation});return true;}
        d.status='in verifica';d.submittedAt=now();d.updatedAt=now();d.validation={ok:true,errors:[],warnings:validation.warnings,completeness:validation.completeness};save();
        json(200,{draft:d,note:'Inviata a verifica OM: nessuna pubblicazione automatica.'});return true;
      }
      const b=await readBody(req); const validation=M14.validateRecord(d.kind,b.record||d.record||{});
      d.record=validation.value; d.validation={ok:validation.ok,errors:validation.errors,warnings:validation.warnings,completeness:validation.completeness};
      d.dedupeKey=M14.dedupeKey(d.kind,validation); d.status='bozza'; d.updatedAt=now(); save(); json(200,{draft:d}); return true;
    }
    if (p === '/api/uploads/status' && req.method === 'GET') { json(200,{publicUploadsEnabled:false,authenticatedMedia:'moderata',antivirusVerified:process.env.OM_ANTIVIRUS_VERIFIED==='1',note:'Upload pubblici anonimi disabilitati. Media autenticati solo con firma binaria, limiti e moderazione; antivirus reale non attivo.'}); return true; }
    if (p === '/api/me' && req.method === 'GET') { const user = needAuth(); if (user) json(200, { user: publicUser(user), sessionMode: authContext(req).via === 'cookie' ? 'httponly-cookie' : 'bearer-compat' }); return true; }
    if (p === '/api/me/roles' && req.method === 'POST') { const user = needAuth(); if (!user) return true; const b = await readBody(req); if (!ROLES.includes(b.role)) { json(400, { error: 'Ruolo non valido.' }); return true; } user.roles = [...new Set([...(Array.isArray(user.roles) ? user.roles : [user.role]), b.role])]; save(); json(200, { user: publicUser(user) }); return true; }
    // Stripe: predisposizione dichiarata, NON attiva. Nessun checkout simulato.
    if (p === '/api/payments/stripe/status' && req.method === 'GET') { json(200, stripeStatus()); return true; }
    if ((p === '/api/payments/stripe/checkout' || p === '/api/payments/checkout') && req.method === 'POST') {
      const st = stripeStatus();
      json(501, { error: 'Pagamenti non attivi su OM: ' + st.note, code: 'STRIPE_NOT_ACTIVE', ...st }); return true;
    }

    if (p === '/api/listings' && req.method === 'GET') {
      json(200, searchListings(u.searchParams)); return true;
    }
    if (p === '/api/listings' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const body = await readBody(req);
      if (body.status !== 'bozza' && emailConfig().configured && user.emailVerified === false) {
        json(403, { error: 'Verifica prima la tua email per pubblicare: ti abbiamo scritto da ' + EMAIL_FROM + ' (controlla anche lo spam) oppure chiedi un nuovo invio dalla tua area OM.', code: 'EMAIL_NOT_VERIFIED' });
        return true;
      }
      if (rateLimited(req, 'listing', 30)) { json(429, { error: 'Troppi annunci in poco tempo.' }); return true; }
      if(body.privacyRead!==true){json(400,{error:'Devi dichiarare di aver letto l\'informativa privacy.'});return true;} const cr=saveConsent(body,'pubblica-annuncio',user.id); const r = validateListing(body, user); if(!r.error)r.listing.consentRecord=cr;
      if (r.error) { json(400, r); return true; }
      store.listings.unshift(r.listing);
      const matches = runMatchesForListing(r.listing);
      logEvent(r.listing.status === 'bozza' ? 'bozza' : 'pubblicazione', r.listing, { price: r.listing.price, currency: r.listing.currency });
      save();
      json(201, { listing: r.listing, matchesNotified: matches,
        note: r.listing.status === 'bozza' ? 'Bozza salvata sul server OM: non è pubblica finché non la pubblichi.'
          : 'Annuncio pubblicato su OM: scade tra ' + LISTING_TTL_DAYS + ' giorni (' + String(r.listing.expiresAt).slice(0, 10) + '), rinnovabile gratis dalla tua area.' });
      return true;
    }
    const del = p.match(/^\/api\/listings\/([\w-]+)$/);
    if (del && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const i = store.listings.findIndex(L => L.id === del[1]);
      const admin = isAdminReq(req);
      if (i < 0 || (store.listings[i].ownerId !== user.id && !admin)) { json(404, { error: 'Annuncio non trovato o non tuo.' }); return true; }
      logEvent('eliminazione', store.listings[i], {}); store.listings.splice(i, 1); save(); json(200, { ok: true, note: 'Annuncio eliminato da OM.' }); return true;
    }
    const dupOne = p.match(/^\/api\/listings\/([\w-]+)\/duplicate$/);
    if (dupOne && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const src = store.listings.find(x => x.id === dupOne[1]);
      if (!src || !teamAccess(user, src, 'edit')) { json(404, { error: 'Annuncio non trovato o senza permesso.' }); return true; }
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = id('ann'); copy.title = (src.title + ' (copia)').slice(0, 140);
      copy.status = 'bozza'; copy.views = 0; copy.reports = 0; copy.moderation = 'verifica in corso';
      copy.createdAt = now(); copy.updatedAt = now(); copy.publishedAt = null; copy.expiresAt = null; copy.renewedAt = null;
      copy.duplicatedFrom = src.id;
      copy.priceHistory = copy.price ? [{ price: copy.price, currency: copy.currency, at: copy.createdAt }] : [];
      store.listings.unshift(copy);
      logEvent('duplicazione', copy, { duplicatedFrom: src.id });
      save();
      json(201, { listing: copy, note: 'Copia creata come bozza non pubblica: modificala e pubblicala quando è pronta.' });
      return true;
    }
    const renewOne = p.match(/^\/api\/listings\/([\w-]+)\/renew$/);
    if (renewOne && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const L = store.listings.find(x => x.id === renewOne[1]);
      if (!L || !teamAccess(user, L, 'edit')) { json(404, { error: 'Annuncio non trovato o senza permesso.' }); return true; }
      if (L.status === 'bozza') { json(400, { error: 'È una bozza: pubblicala prima, poi potrai rinnovarla.' }); return true; }
      const r = validateListing({ ...L, status: 'pubblicato', truthful: true, consent: true }, user);
      if (r.error) { json(400, r); return true; }
      L.status = 'pubblicato'; L.renewedAt = now(); L.updatedAt = now();
      if (!L.publishedAt) L.publishedAt = now();
      L.expiresAt = expiryFrom(now());
      logEvent('rinnovo', L, { expiresAt: L.expiresAt });
      const matches = runMatchesForListing(L);
      save();
      json(200, { listing: L, matchesNotified: matches, note: 'Annuncio rinnovato gratis: online altri ' + LISTING_TTL_DAYS + ' giorni, fino al ' + L.expiresAt.slice(0, 10) + '.' });
      return true;
    }
    const rep = p.match(/^\/api\/listings\/([\w-]+)\/report$/);
    if (rep && req.method === 'POST') {
      if (rateLimited(req, 'report', 20)) { json(429, { error: 'Troppe segnalazioni in poco tempo.' }); return true; }
      const L = store.listings.find(x => x.id === rep[1]);
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      const b = await readBody(req).catch(() => ({}));
      const reason = str(b.reason, 500);
      if (reason.length < 5) { json(400, { error: 'Indica il motivo della segnalazione (almeno 5 caratteri).' }); return true; }
      const reporter = authUser(req);
      L.reports = (L.reports || 0) + 1; L.moderation = 'segnalato: verifica prioritaria';
      store.reportLog = store.reportLog || [];
      store.reportLog.unshift({ id: id('rep'), listingId: L.id, reason, reporterId: reporter ? reporter.id : '', createdAt: now() });
      save();
      json(200, { ok: true, message: 'Segnalazione ricevuta da OM: la verifichiamo, nessun dato tuo mostrato all’inserzionista.' }); return true;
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
      processAlertQueue();
      const list = store.notifications.filter(n => n.userId === user.id);
      json(200, { unread: list.filter(n => !n.read).length,
        notifications: list.slice(0, 200).map(n => AVVISI.publicNotification(n)),
        prefs: AVVISI.sanitizePrefs(null, user.notificationPrefs) }); return true;
    }
    if (p === '/api/notifications/read' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      store.notifications.forEach(n => { if (n.userId === user.id) n.read = true; }); save();
      json(200, { ok: true, unread: 0 }); return true;
    }
    const notifOne = p.match(/^\/api\/notifications\/([\w-]+)(\/read)?$/);
    if (notifOne && (req.method === 'DELETE' || (req.method === 'POST' && notifOne[2]))) {
      const user = needAuth(); if (!user) return true;
      const i = store.notifications.findIndex(n => n.id === notifOne[1] && n.userId === user.id);
      if (i < 0) { json(404, { error: 'Notifica non trovata.' }); return true; }
      if (req.method === 'DELETE') store.notifications.splice(i, 1);
      else { store.notifications[i].read = true; store.notifications[i].readAt = now(); }
      save();
      json(200, { ok: true, unread: store.notifications.filter(n => n.userId === user.id && !n.read).length }); return true;
    }
    if (p === '/api/me/notification-prefs' && (req.method === 'GET' || req.method === 'PATCH')) {
      const user = needAuth(); if (!user) return true;
      if (req.method === 'PATCH') {
        user.notificationPrefs = AVVISI.sanitizePrefs(await readBody(req), user.notificationPrefs);
        save();
      }
      json(200, { prefs: AVVISI.sanitizePrefs(null, user.notificationPrefs) }); return true;
    }
    if (p === '/api/bookings' && req.method === 'POST') {
      if (rateLimited(req, 'booking', 30)) { json(429, { error: 'Troppe richieste in poco tempo.' }); return true; }
      const r = createBooking(await readBody(req), authUser(req));
      json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/bookings' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      expirePendingBookings();
      const withTerms = b => ({ ...b, expiresAt: bookingExpiresAt(b),
        cancellationPolicy: cancellationPolicyOf(b), cancellationTerms: cancellationTerms(cancellationPolicyOf(b)).text,
        payment: { provider: 'stripe', active: false, status: stripeStatus().status, hold: false } });
      json(200, {
        sent: store.bookings.filter(b => b.guestId === user.id).map(withTerms),
        received: store.bookings.filter(b => b.hostId === user.id || teamAccess(user, store.listings.find(x => x.id === b.listingId), 'bookings')).map(withTerms),
        pendingHours: BOOKING_PENDING_HOURS, payments: stripeStatus(),
        note: 'Le richieste pendenti scadono automaticamente dopo 48 ore senza risposta dell’host. I pagamenti online non sono ancora disponibili su OM e non viene bloccato alcun importo sulla carta.',
      }); return true;
    }


    if (p === '/api/strutture/opt-in' && req.method === 'POST') {
      if (rateLimited(req, 'structure-optin', 10)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = await createStructureOptIn(await readBody(req), req);
      json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/strutture/confirm' && req.method === 'POST') {
      if (rateLimited(req, 'structure-confirm', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = await confirmStructureOptIn((await readBody(req)).token);
      json(r.error ? 400 : 200, r); return true;
    }
    if (p === '/api/strutture/unsubscribe' && req.method === 'POST') {
      if (rateLimited(req, 'structure-unsubscribe', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const r = unsubscribeStructureOptIn((await readBody(req)).token);
      json(r.error ? 400 : 200, r); return true;
    }
    if (p === '/api/admin/strutture/opt-in' && req.method === 'GET') {
      if (!isAdminReq(req)) { json(401, { error: 'Accesso amministrazione non autorizzato.' }); return true; }
      const rows=(store.structureOptIns||[]).map(publicStructureOptIn);
      json(200,{count:rows.length,pending:rows.filter(x=>x.status==='pending').length,confirmed:rows.filter(x=>x.status==='confirmed').length,unsubscribed:rows.filter(x=>x.status==='unsubscribed').length,optIns:rows}); return true;
    }
    if (p === '/api/contact' && req.method === 'POST') {
      if (rateLimited(req, 'contact', 20)) { json(429, { error: 'Troppi messaggi in poco tempo.' }); return true; }
      const r = await createContact(await readBody(req), authUser(req));
      json(r.error ? 400 : 201, r); return true;
    }
    if (p === '/api/service-requests' && req.method === 'POST') {
      if (rateLimited(req, 'service', 20)) { json(429, { error: 'Troppe richieste in poco tempo.' }); return true; }
      const r = await createServiceRequest(await readBody(req), authUser(req));
      json(r.error ? (r.unauthorized ? 401 : 400) : 201, r); return true;
    }
    if (p === '/api/service-requests' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { requests: store.serviceRequests.filter(x => x.userId === user.id) }); return true;
    }
    if (p === '/api/my/listings' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { listings: store.listings.filter(L => L.ownerId === user.id).map(L => ({ ...L, status: effectiveStatus(L), publishedAt: publishedAtOf(L), expiresAt: expiresAtOf(L), priceHistory: priceHistoryOf(L) })), shared: store.listings.filter(L => L.ownerId !== user.id && teamAccess(user, L, 'view')).map(L => ({ ...(teamAccess(user,L,'edit')?L:publicListing(L)), sharedAccess: (store.teamInvites || []).filter(t => t.status === 'attivo' && t.acceptedBy === user.id && (!t.listingId || t.listingId === L.id)).map(t => t.permissions).flat() })) }); return true;
    }

    // P0/P1 audit 2026-12-16: modifica/pausa annuncio, pagina pubblica, preferiti,
    // conferma prenotazioni host, gestione scheda ricerca, account GDPR.
    const one = p.match(/^\/api\/listings\/([\w-]+)$/);
    if (one && req.method === 'GET') {
      const L = store.listings.find(x => x.id === one[1] && isLiveListing(x));
      if (!L) { json(404, { error: 'Annuncio non trovato, in bozza/pausa o scaduto.' }); return true; }
      L.views = (L.views || 0) + 1;
      logEvent('view', L, {});
      save();
      json(200, { listing: publicListing(L), similar: similarListings(L, 6) }); return true;
    }
    if (one && req.method === 'PATCH') {
      const user = needAuth(); if (!user) return true;
      const L = store.listings.find(x => x.id === one[1]);
      if (!L || !teamAccess(user, L, 'edit')) { json(404, { error: 'Annuncio non trovato o senza permesso di modifica.' }); return true; }
      const b = await readBody(req);
      const targetStatus = b.status !== undefined ? b.status : effectiveStatus(L);
      if (!['pubblicato', 'pausa', 'bozza'].includes(targetStatus)) { json(400, { error: 'Stato non valido: usa bozza, pubblicato o pausa.' }); return true; }
      if (L.ownerId === user.id && emailConfig().configured && user.emailVerified === false && targetStatus === 'pubblicato') {
        json(403, { error: 'Verifica prima la tua email per pubblicare o riattivare l’annuncio: controlla la posta da ' + EMAIL_FROM + ' o chiedi un nuovo invio dalla tua area OM.', code: 'EMAIL_NOT_VERIFIED' });
        return true;
      }
      const prev = { price: L.price, currency: L.currency, status: effectiveStatus(L),
        publishedAt: publishedAtOf(L), expiresAt: expiresAtOf(L), createdAt: L.createdAt,
        views: L.views || 0, priceHistory: priceHistoryOf(L), renewedAt: L.renewedAt || null,
        duplicatedFrom: L.duplicatedFrom || '' };
      const merged = { ...L, ...b, status: targetStatus, truthful: true, consent: true, photos: b.photos !== undefined ? b.photos : L.photos,
        videoData: b.videoData !== undefined ? b.videoData : L.videoData, floorplan: b.floorplan !== undefined ? b.floorplan : L.floorplan, tour360Url: b.tour360Url !== undefined ? b.tour360Url : (L.tour360Url || ''), remoteVisit: b.remoteVisit !== undefined ? b.remoteVisit : L.remoteVisit === true, visitExternalUrl: b.visitExternalUrl !== undefined ? b.visitExternalUrl : (L.visitExternalUrl || '') };
      const r = validateListing(merged, user);
      if (r.error) { json(400, r); return true; }
      const publishing = targetStatus === 'pubblicato' && prev.status !== 'pubblicato';
      Object.assign(L, r.listing, { id: L.id, ownerId: L.ownerId, ownerName: L.ownerName, ownerRole: L.ownerRole,
        createdAt: prev.createdAt, views: prev.views, status: targetStatus, updatedAt: now(),
        publishedAt: targetStatus === 'bozza' ? null : (prev.publishedAt || now()),
        expiresAt: targetStatus === 'bozza' ? null
          : (publishing || !prev.expiresAt || Date.parse(prev.expiresAt) <= Date.now() ? expiryFrom(now()) : prev.expiresAt),
        renewedAt: publishing && prev.status === 'scaduto' ? now() : prev.renewedAt,
        duplicatedFrom: prev.duplicatedFrom || undefined,
        priceHistory: prev.priceHistory });
      if (L.price && !prev.price) {
        L.priceHistory = [{ price: L.price, currency: L.currency, at: L.publishedAt || now() }];
      } else if (L.price && prev.price && (L.price !== prev.price || L.currency !== prev.currency)) {
        L.priceHistory = [...prev.priceHistory, { price: L.price, currency: L.currency, previousPrice: prev.price || null, at: now() }];
        logEvent('cambio-prezzo', L, { price: L.price, previousPrice: prev.price || null, currency: L.currency });
      }
      if (publishing) logEvent('pubblicazione', L, { price: L.price, currency: L.currency, expiresAt: L.expiresAt });
      if (targetStatus === 'bozza' && prev.status !== 'bozza') logEvent('bozza', L, {});
      const matches = isLiveListing(L) ? runMatchesForListing(L) : 0;
      save(); json(200, { listing: L, matchesNotified: matches,
        note: targetStatus === 'bozza' ? 'Bozza salvata sul server OM: non è pubblica.'
          : targetStatus === 'pubblicato' ? 'Annuncio online su OM fino al ' + String(L.expiresAt).slice(0, 10) + ' (rinnovabile gratis).' : 'Annuncio in pausa: non è pubblico.' });
      return true;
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
      expirePendingBookings();
      const bk = store.bookings.find(x => x.id === bkOne[1]);
      const bkListing = bk && store.listings.find(x => x.id === bk.listingId);
      const hostSide = bk && (bk.hostId === user.id || (bkListing && teamAccess(user, bkListing, 'bookings')));
      const guestSide = bk && bk.guestId && bk.guestId === user.id;
      if (!bk || !(hostSide || guestSide)) { json(404, { error: 'Prenotazione non trovata o senza permesso.' }); return true; }
      const b = await readBody(req);
      if (!['confermata', 'rifiutata', 'cancellata'].includes(b.status)) { json(400, { error: 'Stato non valido.' }); return true; }
      if (bk.status === 'scaduta') { json(409, { error: 'Richiesta scaduta automaticamente dopo 48 ore senza risposta: non è più confermabile, l’ospite deve inviarne una nuova.' }); return true; }
      if (guestSide && !hostSide && b.status !== 'cancellata') { json(403, { error: 'L’ospite può solo cancellare la propria richiesta/prenotazione.' }); return true; }
      const allowed = hostSide
        ? (bk.status === 'richiesta inviata' ? ['confermata', 'rifiutata', 'cancellata'] : bk.status === 'confermata' ? ['cancellata'] : [])
        : (['richiesta inviata', 'confermata'].includes(bk.status) ? ['cancellata'] : []);
      if (!allowed.includes(b.status)) { json(409, { error: 'Transizione non consentita da stato “' + bk.status + '” a “' + b.status + '”.' }); return true; }
      if (b.status === 'confermata') {
        const clash = store.bookings.some(x => x.id !== bk.id && x.listingId === bk.listingId && x.status === 'confermata' && bk.checkIn < x.checkOut && bk.checkOut > x.checkIn);
        const blocked = bkListing && bkListing.blockedDates.some(d => bk.checkIn < d.to && bk.checkOut > d.from);
        if (clash || blocked) { json(409, { error: 'Date già occupate: impossibile confermare (doppia prenotazione evitata).' }); return true; }
      }
      const by = guestSide && !hostSide ? 'ospite' : 'host';
      if (b.status === 'cancellata') {
        bk.cancellationOutcome = cancellationOutcome(bk, by);
        bk.cancelledBy = by; bk.cancelledAt = now();
      }
      bk.status = b.status; bk.updatedAt = now();
      if (bkListing) logEvent('prenotazione-' + b.status, bkListing, { bookingId: bk.id, by });
      const otherId = by === 'ospite' ? bk.hostId : bk.guestId;
      if (otherId) notify(otherId, 'prenotazione', 'Soggiorno ' + b.status + ': ' + bk.listingTitle,
        bk.checkIn + ' → ' + bk.checkOut + ' · ' + bk.guests + ' ospiti.' +
        (bk.cancellationOutcome ? ' ' + bk.cancellationOutcome.note + ' Rimborso dichiarato ' + bk.cancellationOutcome.refundPct + '% (' +
          bk.cancellationOutcome.currency + ' ' + bk.cancellationOutcome.refundAmount + ').' : ''), bk.listingId, 'app');
      save(); json(200, { booking: bk, payments: stripeStatus() }); return true;
    }
    const profOne = p.match(/^\/api\/search-profiles\/([\w-]+)$/);
    if (profOne && (req.method === 'DELETE' || req.method === 'PATCH')) {
      const user = needAuth(); if (!user) return true;
      const i = store.profiles.findIndex(x => x.id === profOne[1] && x.userId === user.id);
      if (i < 0) { json(404, { error: 'Scheda non trovata.' }); return true; }
      if (req.method === 'DELETE') { store.profiles.splice(i, 1); save(); json(200, { ok: true }); return true; }
      const b = await readBody(req);
      if (typeof b.active === 'boolean') store.profiles[i].active = b.active;
      if (['subito', 'giornaliera', 'settimanale'].includes(b.frequency)) store.profiles[i].frequency = b.frequency;
      if (['app', 'email', 'whatsapp'].includes(b.channel)) store.profiles[i].channel = b.channel;
      if (typeof b.name === 'string') store.profiles[i].name = str(b.name, 80);
      if (b.alerts && typeof b.alerts === 'object') store.profiles[i].alerts = { newListings: b.alerts.newListings !== false, priceDrops: b.alerts.priceDrops !== false };
      save(); json(200, { ok: true, profile: store.profiles[i] }); return true;
    }
    if (p === '/api/me/password' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      if (!pwMatches(b.currentPassword, user)) { json(401, { error: 'Password attuale non corretta.' }); return true; }
      if (String(b.newPassword || '').length < 8 || String(b.newPassword || '').length > 200) { json(400, { error: 'Nuova password tra 8 e 200 caratteri.' }); return true; }
      user.salt = crypto.randomBytes(16).toString('hex'); user.pwHash = hashPw(String(b.newPassword), user.salt);
      Object.keys(store.sessions).forEach(t => { if (store.sessions[t].userId === user.id) delete store.sessions[t]; });
      save(); json(200, { ok: true, note: 'Password cambiata: accedi di nuovo.' }); return true;
    }
    if (p === '/api/me' && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      if (!pwMatches(b.password, user)) { json(401, { error: 'Password non corretta: account non cancellato.' }); return true; }
      store.users = store.users.filter(x => x.id !== user.id);
      store.listings = store.listings.filter(x => x.ownerId !== user.id);
      store.profiles = store.profiles.filter(x => x.userId !== user.id);
      store.notifications = store.notifications.filter(x => x.userId !== user.id);
      store.notificationQueue = (store.notificationQueue || []).filter(x => x.userId !== user.id);
      store.alertEvents = (store.alertEvents || []).filter(x => x.userId !== user.id);
      store.favorites = (store.favorites || []).filter(x => x.userId !== user.id);
      store.reviews = (store.reviews || []).filter(x => x.guestId !== user.id);
      store.messages = (store.messages || []).filter(x => x.fromId !== user.id && x.toId !== user.id);
      store.myHomes = (store.myHomes || []).filter(x => x.userId !== user.id);
      store.visits = (store.visits || []).filter(x => x.requesterId !== user.id && x.ownerId !== user.id);
      store.teamInvites = (store.teamInvites || []).filter(x => x.ownerId !== user.id && x.acceptedBy !== user.id);
      store.events = (store.events || []).filter(x => x.ownerId !== user.id);
      store.blockedUsers = (store.blockedUsers || []).filter(x => x.userId !== user.id && x.blockedId !== user.id);
      store.hostTaskState = (store.hostTaskState || []).filter(x => x.hostId !== user.id);
      store.professionals = (store.professionals || []).filter(x => x.ownerId !== user.id);
      store.marketListings = (store.marketListings || []).filter(x => x.ownerId !== user.id); store.onboardingDrafts=(store.onboardingDrafts||[]).filter(x=>x.ownerId!==user.id);
      store.quoteRequests = (store.quoteRequests || []).filter(x => x.requesterId !== user.id && x.professionalOwnerId !== user.id);
      store.marketOrders = (store.marketOrders || []).filter(x => x.buyerId !== user.id);
      store.marketOrders.forEach(o => o.items.forEach(i => { if (i.sellerId === user.id) i.sellerId = 'cancellato'; }));
      store.bookings=(store.bookings||[]).filter(x=>x.guestId!==user.id&&x.hostId!==user.id);
      store.serviceRequests=(store.serviceRequests||[]).filter(x=>x.userId!==user.id&&norm(x.email)!==user.email);
      store.contacts=(store.contacts||[]).filter(x=>norm(x.email)!==user.email);
      store.reportLog=(store.reportLog||[]).filter(x=>x.reporterId!==user.id);
      Object.keys(store.sessions).forEach(t => { if (store.sessions[t].userId === user.id) delete store.sessions[t]; });
      save(); await flushSave(); json(200, { ok: true, note: 'Account e dati collegati cancellati da OM.' }, {'set-cookie':clearSessionCookies(req)}); return true;
    }

    // Passaggio consegne 2026-12-17: agenzie pubbliche, recensioni verificate,
    // messaggi interni, export GDPR, calendario iCal host, moderazione admin.
    if (p === '/api/agencies' && req.method === 'GET') {
      const byAgency = {};
      const ensure = (name, city, country) => {
        const k = norm(name); if (!k) return null;
        byAgency[k] = byAgency[k] || { agencyName: name, city: city || '', country: country || '', listings: 0, operations: [], listingItems: [] };
        if (!byAgency[k].city && city) byAgency[k].city = city;
        if (!byAgency[k].country && country) byAgency[k].country = country;
        return byAgency[k];
      };
      for (const u of store.users.filter(x => x.agencyName && (x.role === 'agenzia' || (Array.isArray(x.roles) && x.roles.includes('agenzia'))))) ensure(u.agencyName, '', '');
      for (const L of store.listings.filter(x => isLiveListing(x) && x.agencyName)) {
        const g = ensure(L.agencyName, L.city, L.country); if (!g) continue;
        g.listings++;
        if (!g.operations.includes(L.operation)) g.operations.push(L.operation);
        g.listingItems.push({ id: L.id, title: L.title, city: L.city, zone: L.zone || '', operation: L.operation, price: L.price, currency: L.currency, url: '/annuncio/' + L.id });
      }
      const agencies = Object.values(byAgency).sort((a, b) => b.listings - a.listings || a.agencyName.localeCompare(b.agencyName));
      // Profilo incompleto dichiarato, mai sede dedotta: city/country qui
      // sono del primo annuncio, non la sede dell'agenzia.
      for (const g of agencies) {
        g.missing = [!g.city && 'city', !g.country && 'country', !g.listings && 'listings'].filter(Boolean);
        g.profileComplete = g.missing.length === 0;
      }
      const note = !agencies.length ? 'Ancora nessuna agenzia registrata su OM.'
        : agencies.every(g => !g.profileComplete && !g.listings)
          ? 'Agenzie registrate su OM con profilo in completamento: nessun annuncio pubblicato ancora.'
          : agencies.every(g => !g.profileComplete)
            ? 'Agenzie registrate su OM con profilo in completamento.'
            : 'Agenzie da account OM e annunci pubblicati su OM.';
      json(200, { agencies, note }); return true;
    }
    if (p === '/api/reviews' && req.method === 'GET') {
      const lid = u.searchParams.get('listingId') || '';
      const list = (store.reviews || []).filter(r => (!lid || r.listingId === lid) && r.moderation !== 'nascosta').map(publicReview);
      json(200, { reviews: list, ...listingRating(lid) }); return true;
    }
    if (p === '/api/my/reviews' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const mine = store.listings.filter(L => L.ownerId === user.id);
      json(200, { mine: (store.reviews || []).filter(r => r.guestId === user.id).map(publicReview),
        onMyListings: (store.reviews || []).filter(r => mine.some(L => L.id === r.listingId)).map(publicReview) }); return true;
    }
    if (p === '/api/reviews' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      expirePendingBookings();
      const bk = store.bookings.find(x => x.id === b.bookingId && x.guestId === user.id);
      if (!bk) { json(404, { error: 'Prenotazione non trovata: recensioni solo da ospiti con soggiorno confermato.' }); return true; }
      if (bk.status !== 'confermata') { json(400, { error: 'Puoi recensire solo dopo una prenotazione confermata dall’host.' }); return true; }
      const today = new Date().toISOString().slice(0, 10);
      if (bk.checkOut > today) { json(400, { error: 'Puoi recensire solo dopo il check-out (' + bk.checkOut + '): la recensione deve raccontare un soggiorno concluso.' }); return true; }
      const stars = int(b.stars, 1, 5), text = str(b.text, 1000);
      if (!stars || text.length < 10) { json(400, { error: 'Servono stelle (1-5) e una recensione di almeno 10 caratteri.' }); return true; }
      const cat = parseReviewCategories(b);
      if (cat.error) { json(400, { error: cat.error }); return true; }
      store.reviews = store.reviews || [];
      if (store.reviews.some(r => r.bookingId === bk.id)) { json(409, { error: 'Hai già recensito questo soggiorno.' }); return true; }
      const r = { id: id('rev'), kind: 'soggiorno', verifiedBasis: 'soggiorno', bookingId: bk.id, listingId: bk.listingId,
        targetUserId: bk.hostId, guestId: user.id, guestName: user.name, stars, categories: cat.categories, text,
        hostReply: null, reports: 0, moderation: 'pubblicata', translation: null,
        translationNote: 'Traduzione automatica non attiva senza un servizio di traduzione configurato: testo originale mostrato.', createdAt: now() };
      store.reviews.unshift(r);
      const L = store.listings.find(x => x.id === bk.listingId);
      if (L) { logEvent('recensione', L, { reviewId: r.id, stars }); notify(L.ownerId, 'recensione', 'Nuova recensione ' + stars + '/5: ' + bk.listingTitle, text.slice(0, 200), bk.listingId, 'app'); }
      save(); json(201, { review: publicReview(r) }); return true;
    }
    // Recensione inserzionista: solo dopo contatto o visita verificata su OM.
    if (p === '/api/reviews/advertiser' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const L = store.listings.find(x => x.id === b.listingId);
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      if (L.ownerId === user.id) { json(400, { error: 'È il tuo annuncio: non puoi recensire te stesso.' }); return true; }
      const hasContact = (store.messages || []).some(m => m.listingId === L.id && m.fromId === user.id && m.toId === L.ownerId);
      const hasVisit = (store.visits || []).some(v => v.listingId === L.id && v.requesterId === user.id && ['confermata', 'completata'].includes(v.status));
      if (!hasContact && !hasVisit) { json(403, { error: 'Puoi recensire l’inserzionista solo dopo un contatto tramite OM o una visita confermata/completata per questo annuncio.' }); return true; }
      const stars = int(b.stars, 1, 5), text = str(b.text, 1000);
      if (!stars || text.length < 10) { json(400, { error: 'Servono stelle (1-5) e una recensione di almeno 10 caratteri.' }); return true; }
      const cat = parseReviewCategories(b);
      if (cat.error) { json(400, { error: cat.error }); return true; }
      store.reviews = store.reviews || [];
      if (store.reviews.some(r => r.kind === 'inserzionista' && r.listingId === L.id && r.guestId === user.id)) {
        json(409, { error: 'Hai già recensito questo inserzionista per questo annuncio.' }); return true;
      }
      const r = { id: id('rev'), kind: 'inserzionista', verifiedBasis: hasVisit ? 'visita' : 'contatto', bookingId: '',
        listingId: L.id, targetUserId: L.ownerId, guestId: user.id, guestName: user.name, stars, categories: cat.categories, text,
        hostReply: null, reports: 0, moderation: 'pubblicata', translation: null,
        translationNote: 'Traduzione automatica non attiva: testo originale mostrato.', createdAt: now() };
      store.reviews.unshift(r);
      logEvent('recensione-inserzionista', L, { reviewId: r.id, stars, basis: r.verifiedBasis });
      notify(L.ownerId, 'recensione', 'Nuova recensione inserzionista ' + stars + '/5: ' + L.title, text.slice(0, 200), L.id, 'app');
      save(); json(201, { review: publicReview(r) }); return true;
    }
    const revReply = p.match(/^\/api\/reviews\/([\w-]+)\/reply$/);
    if (revReply && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const r = (store.reviews || []).find(x => x.id === revReply[1]);
      const L = r && store.listings.find(x => x.id === r.listingId);
      if (!r || !(r.targetUserId === user.id || (L && teamAccess(user, L, 'edit')))) { json(404, { error: 'Recensione non trovata o senza permesso di risposta.' }); return true; }
      const b = await readBody(req);
      const text = str(b.text, 1000);
      if (text.length < 5) { json(400, { error: 'Scrivi una risposta di almeno 5 caratteri.' }); return true; }
      r.hostReply = { text, byName: user.name, at: now() };
      if (r.guestId) notify(r.guestId, 'recensione', 'Risposta dell’host alla tua recensione: ' + (L ? L.title : ''), text.slice(0, 200), r.listingId, 'app');
      save(); json(200, { review: publicReview(r) }); return true;
    }
    const revReport = p.match(/^\/api\/reviews\/([\w-]+)\/report$/);
    if (revReport && req.method === 'POST') {
      if (rateLimited(req, 'review-report', 20)) { json(429, { error: 'Troppe segnalazioni in poco tempo.' }); return true; }
      const r = (store.reviews || []).find(x => x.id === revReport[1]);
      if (!r) { json(404, { error: 'Recensione non trovata.' }); return true; }
      const b = await readBody(req).catch(() => ({}));
      const reason = str(b.reason, 500);
      if (reason.length < 5) { json(400, { error: 'Indica il motivo della segnalazione (almeno 5 caratteri).' }); return true; }
      const reporter = authUser(req);
      r.reports = (r.reports || 0) + 1; r.moderation = 'segnalata: verifica OM';
      store.reportLog = store.reportLog || [];
      store.reportLog.unshift({ id: id('rep'), kind: 'recensione', reviewId: r.id, listingId: r.listingId, reason, reporterId: reporter ? reporter.id : '', createdAt: now() });
      save(); json(200, { ok: true, message: 'Segnalazione recensione ricevuta da OM: la verifichiamo in moderazione.' }); return true;
    }
    if (p === '/api/messages' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'message', 30)) { json(429, { error: 'Troppi messaggi in poco tempo.' }); return true; }
      const b = await readBody(req);
      store.messages = store.messages || [];
      let L = store.listings.find(x => x.id === b.listingId && isLiveListing(x));
      let toId = L ? L.ownerId : '';
      if (b.replyToId) {
        const orig = store.messages.find(m => m.id === b.replyToId && (m.toId === user.id || m.fromId === user.id));
        if (!orig) { json(404, { error: 'Conversazione non trovata.' }); return true; }
        L = store.listings.find(x => x.id === orig.listingId) || L;
        toId = orig.fromId === user.id ? orig.toId : orig.fromId;
      }
      if (!L || !toId) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      if (toId === user.id) { json(400, { error: 'È il tuo annuncio.' }); return true; }
      if (isBlocked(user.id, toId)) { json(403, { error: 'Messaggio non inviato: uno dei due utenti ha bloccato l’altro su OM.' }); return true; }
      const text = str(b.text, 2000);
      if (text.length < 10) { json(400, { error: 'Scrivi un messaggio di almeno 10 caratteri.' }); return true; }
      const m = { id: id('msg'), listingId: L.id, listingTitle: L.title, fromId: user.id, fromName: user.name, toId, replyToId: str(b.replyToId, 60), text, read: false, createdAt: now() };
      store.messages.unshift(m);
      logEvent('contatto', L, { messageId: m.id });
      notify(toId, 'messaggio', 'Messaggio su OMHOME.IT per: ' + L.title, user.name + ': ' + text.slice(0, 200), L.id, 'app', { messageId: m.id, conversationId: L.id + '__' + user.id, link: '/#account', eventId: AVVISI.eventId([toId, 'messaggio', m.id]) });
      save(); json(201, { message: { id: m.id, listingId: m.listingId, createdAt: m.createdAt }, note: 'Messaggio inviato tramite OM: l’inserzionista lo vede nella sua area OM.' }); return true;
    }
    if (p === '/api/messages' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const since = u.searchParams.get('since') || '';
      const all = (store.messages || []).filter(m => m.fromId === user.id || m.toId === user.id);
      const receivedAll = all.filter(m => m.toId === user.id);
      const sentAll = all.filter(m => m.fromId === user.id);
      const nameOf = uid => { const x = store.users.find(y => y.id === uid); return x ? x.name : ''; };
      const threadMap = {};
      for (const m of [...all].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))) {
        const otherId = m.fromId === user.id ? m.toId : m.fromId;
        const key = m.listingId + '|' + otherId;
        threadMap[key] = threadMap[key] || { threadId: m.listingId + '__' + otherId, listingId: m.listingId,
          listingTitle: m.listingTitle, otherId, otherName: nameOf(otherId) || (m.fromId === otherId ? m.fromName : ''),
          unread: 0, lastMessageAt: m.createdAt, messages: [] };
        const t = threadMap[key];
        if (!t.otherName && m.fromId === otherId) t.otherName = m.fromName;
        t.messages.push({ id: m.id, fromId: m.fromId, fromName: m.fromName, toId: m.toId, mine: m.fromId === user.id,
          text: m.text, read: !!m.read, bookingId: m.bookingId || '', createdAt: m.createdAt });
        t.lastMessageAt = m.createdAt;
        if (m.toId === user.id && !m.read) t.unread++;
      }
      const threads = Object.values(threadMap).sort((a, b) => String(b.lastMessageAt).localeCompare(String(a.lastMessageAt)));
      json(200, { quickReplies: QUICK_REPLIES, threads,
        unread: receivedAll.filter(m => !m.read).length,
        blocked: (store.blockedUsers || []).filter(x => x.userId === user.id).map(x => ({ userId: x.blockedId, name: nameOf(x.blockedId), createdAt: x.createdAt })),
        received: (since ? receivedAll.filter(m => m.createdAt > since) : receivedAll),
        sent: (since ? sentAll.filter(m => m.createdAt > since) : sentAll)
          .map(m => ({ id: m.id, listingId: m.listingId, listingTitle: m.listingTitle, text: m.text, createdAt: m.createdAt })),
        since: since || null, polledAt: now() }); return true;
    }
    if (p === '/api/messages/read' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req).catch(() => ({}));
      let marked = 0;
      for (const m of store.messages || []) {
        if (m.toId !== user.id || m.read) continue;
        const threadId = m.listingId + '__' + m.fromId;
        if (b.all === true || (b.threadId && b.threadId === threadId) ||
            (b.listingId && b.otherId && b.listingId === m.listingId && b.otherId === m.fromId) ||
            (b.messageId && b.messageId === m.id)) { m.read = true; m.readAt = now(); marked++; }
      }
      save(); json(200, { ok: true, marked,
        unread: (store.messages || []).filter(m => m.toId === user.id && !m.read).length }); return true;
    }
    const msgReadOne = p.match(/^\/api\/messages\/([\w-]+)\/read$/);
    if (msgReadOne && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const m = (store.messages || []).find(x => x.id === msgReadOne[1] && x.toId === user.id);
      if (!m) { json(404, { error: 'Messaggio non trovato.' }); return true; }
      m.read = true; m.readAt = now(); save();
      json(200, { ok: true, unread: (store.messages || []).filter(x => x.toId === user.id && !x.read).length }); return true;
    }
    if (p === '/api/messages/report' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'message-report', 20)) { json(429, { error: 'Troppe segnalazioni in poco tempo.' }); return true; }
      const b = await readBody(req);
      const m = (store.messages || []).find(x => x.id === b.messageId && (x.fromId === user.id || x.toId === user.id));
      if (!m) { json(404, { error: 'Conversazione non trovata.' }); return true; }
      const reason = str(b.reason, 500);
      if (reason.length < 5) { json(400, { error: 'Indica il motivo della segnalazione (almeno 5 caratteri).' }); return true; }
      store.reportLog = store.reportLog || [];
      store.reportLog.unshift({ id: id('rep'), kind: 'messaggio', messageId: m.id, listingId: m.listingId,
        reportedUserId: m.fromId === user.id ? m.toId : m.fromId, reason, reporterId: user.id, createdAt: now() });
      save(); json(200, { ok: true, message: 'Segnalazione ricevuta da OM: la verifichiamo in moderazione, nessun dato tuo mostrato all’altro utente.' }); return true;
    }
    if ((p === '/api/users/block' || p === '/api/users/unblock') && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const targetId = str(b.userId, 80);
      const target = store.users.find(x => x.id === targetId);
      if (!target) { json(404, { error: 'Utente non trovato.' }); return true; }
      if (targetId === user.id) { json(400, { error: 'Non puoi bloccare te stesso.' }); return true; }
      store.blockedUsers = store.blockedUsers || [];
      if (p === '/api/users/block') {
        if (!store.blockedUsers.some(x => x.userId === user.id && x.blockedId === targetId))
          store.blockedUsers.unshift({ userId: user.id, blockedId: targetId, createdAt: now() });
        save(); json(200, { ok: true, blocked: true, message: 'Utente bloccato: non potrete più scrivervi tramite OM finché non lo sblocchi.' }); return true;
      }
      store.blockedUsers = store.blockedUsers.filter(x => !(x.userId === user.id && x.blockedId === targetId));
      save(); json(200, { ok: true, blocked: false, message: 'Utente sbloccato.' }); return true;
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
        myHomes: (store.myHomes || []).filter(h => h.userId === user.id),
        visits: (store.visits || []).filter(v => v.requesterId === user.id || v.ownerId === user.id).map(publicVisit),
        teamInvites: (store.teamInvites || []).filter(t => t.ownerId === user.id || t.acceptedBy === user.id).map(publicInvite),
        events: (store.events || []).filter(e => e.ownerId === user.id),
        reviewsOnMyListings: (store.reviews || []).filter(r => store.listings.some(L => L.ownerId === user.id && L.id === r.listingId)).map(publicReview),
        blockedUsers: (store.blockedUsers || []).filter(x => x.userId === user.id),
        professionals: (store.professionals || []).filter(x => x.ownerId === user.id),
        marketListings: (store.marketListings || []).filter(x => x.ownerId === user.id), onboardingDrafts:(store.onboardingDrafts||[]).filter(x=>x.ownerId===user.id),
        marketOrders: (store.marketOrders || []).filter(x => x.buyerId === user.id),
        quoteRequestsSent: (store.quoteRequests || []).filter(x => x.requesterId === user.id),
        quoteRequestsReceived: (store.quoteRequests || []).filter(x => x.professionalOwnerId === user.id),
      }); return true;
    }
    const ics = p.match(/^\/api\/listings\/([\w-]+)\/calendar\.ics$/);
    if (ics && req.method === 'GET') {
      const user=needAuth(); if(!user)return true;
      const L = store.listings.find(x => x.id === ics[1] && x.operation === 'soggiorno');
      if(L&&!teamAccess(user,L,'calendar')){json(404,{error:'Calendario non trovato o senza permesso.'});return true;}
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

    // Fase 3/4: calendario host + iCal import, verifica telefono, dashboard,
    // import CSV/XML agenzie, Mia casa.
    const cal = p.match(/^\/api\/listings\/([\w-]+)\/calendar$/);
    if (cal && req.method === 'PATCH') {
      const user = needAuth(); if (!user) return true;
      const L = store.listings.find(x => x.id === cal[1] && x.operation === 'soggiorno');
      if (!L || !teamAccess(user, L, 'calendar')) { json(404, { error: 'Soggiorno non trovato o senza permesso calendario.' }); return true; }
      const b = await readBody(req);
      const merged = { ...L, cancellationPolicy: b.cancellationPolicy !== undefined ? b.cancellationPolicy : L.cancellationPolicy,
        bbRooms: Array.isArray(b.bbRooms) ? b.bbRooms.slice(0,50).map((r,i)=>({id:str(r&&r.id,40)||('room-'+(i+1)),name:str(r&&r.name,80),type:str(r&&r.type,60),beds:int(r&&r.beds,1,50),maxGuests:int(r&&r.maxGuests,1,50),quantity:int(r&&r.quantity,1,100)||1,price:moneyNum(r&&r.price,1,1e7),currency:str(r&&r.currency,3).toUpperCase()||str(b.currency,3).toUpperCase()||'EUR',services:Array.isArray(r&&r.services)?r.services.map(x=>str(x,50)).filter(Boolean).slice(0,20):[]})).filter(r=>r.name&&r.price) : [],
    descriptionsI18n: (b.descriptionsI18n&&typeof b.descriptionsI18n==='object'&&!Array.isArray(b.descriptionsI18n))?Object.fromEntries(Object.entries(b.descriptionsI18n).filter(([k,v])=>/^[a-z]{2}(-[A-Z]{2})?$/.test(k)&&typeof v==='string').slice(0,12).map(([k,v])=>[k,str(v,4000)])):{},
    managerName: str(b.managerName,120), countryRequirements: str(b.countryRequirements,1000),
    blockedDates: b.blockedDates !== undefined ? b.blockedDates : L.blockedDates,
        seasonalPrices: b.seasonalPrices !== undefined ? b.seasonalPrices : L.seasonalPrices,
        longStayDiscounts: b.longStayDiscounts !== undefined ? b.longStayDiscounts : L.longStayDiscounts, truthful: true, consent: true };
      const r = validateListing(merged, user);
      if (r.error) { json(400, r); return true; }
      L.blockedDates = r.listing.blockedDates; L.seasonalPrices = r.listing.seasonalPrices; L.longStayDiscounts = r.listing.longStayDiscounts; L.cancellationPolicy = r.listing.cancellationPolicy; L.updatedAt = now();
      save(); json(200, { ok: true, blockedDates: L.blockedDates, seasonalPrices: L.seasonalPrices, longStayDiscounts: L.longStayDiscounts, cancellationPolicy: L.cancellationPolicy, cancellationTerms: cancellationTerms(L.cancellationPolicy).text }); return true;
    }
    const icalImp = p.match(/^\/api\/listings\/([\w-]+)\/calendar\/import$/);
    if (icalImp && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const L = store.listings.find(x => x.id === icalImp[1] && x.operation === 'soggiorno');
      if (!L || !teamAccess(user, L, 'calendar')) { json(404, { error: 'Soggiorno non trovato o senza permesso calendario.' }); return true; }
      const b = await readBody(req);
      const dates = parseIcsDates(str(b.ics, 200000));
      if (!dates.length) { json(400, { error: 'Nessun evento iCal valido trovato (servono DTSTART/DTEND).' }); return true; }
      const seen = new Set((L.blockedDates || []).map(d => d.from + '|' + d.to));
      let added = 0;
      for (const d of dates) { const k = d.from + '|' + d.to; if (!seen.has(k)) { L.blockedDates.push(d); seen.add(k); added++; } }
      L.blockedDates = L.blockedDates.slice(0, 200); save();
      json(200, { ok: true, imported: dates.length, added, blockedDates: L.blockedDates }); return true;
    }
    if (p === '/api/me/phone/start' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'phone-verify', 10)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const b = await readBody(req);
      const phone = str(b.phone, 30) || user.phone || '';
      if (phone.replace(/\D/g, '').length < 8) { json(400, { error: 'Inserisci un numero di telefono valido.' }); return true; }
      user.phone = phone;
      const code = String(crypto.randomInt(100000, 1000000));
      user.phoneCodeHash = tokenHash(code); user.phoneCodeExp = Date.now() + 15 * 60000; user.phoneVerified = false;
      const d = await sendEmail(user.email, 'Codice verifica telefono OM',
        'Ciao ' + user.name + ',\n\nil codice per verificare il telefono ' + phone + ' su OM è: ' + code + ' (valido 15 minuti).\nNota: OM non invia SMS senza un servizio SMS configurato; il codice arriva alla tua email registrata.\n\nOM — si pronuncia home');
      save();
      json(d.sent ? 200 : 503, { ok: d.sent, smsActive: false, emailDelivery: d,
        message: d.sent ? 'Codice inviato alla tua email registrata da ' + EMAIL_FROM + ' (SMS non attivo su OM).'
          : 'Verifica telefono non completabile ora: SMS non attivo e ' + d.message + ' Nessun codice dichiarato inviato.' });
      return true;
    }
    if (p === '/api/me/phone/verify' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'phone-verify2', 20)) { json(429, { error: 'Troppi tentativi, riprova più tardi.' }); return true; }
      const b = await readBody(req);
      if (!user.phoneCodeHash || !user.phoneCodeExp || user.phoneCodeExp < Date.now() || tokenHash(str(b.code, 10)) !== user.phoneCodeHash) {
        json(400, { error: 'Codice non valido o scaduto.' }); return true;
      }
      user.phoneVerified = true; delete user.phoneCodeHash; delete user.phoneCodeExp; save();
      json(200, { ok: true, user: publicUser(user), message: 'Telefono verificato.' }); return true;
    }
    if (p === '/api/my/events' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const limit = Math.min(200, Math.max(1, parseInt(u.searchParams.get('limit'), 10) || 50));
      const offset = Math.max(0, parseInt(u.searchParams.get('offset'), 10) || 0);
      const mine = (store.events || []).filter(e => e.ownerId === user.id);
      json(200, { total: mine.length, limit, offset, events: mine.slice(offset, offset + limit) }); return true;
    }
    if ((p === '/api/my/export/listings.csv' || p === '/api/my/export/events.csv') && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const isListings = p.endsWith('listings.csv');
      const csv = isListings
        ? toCsv(['id','titolo','operazione','stato','citta','zona','prezzo','valuta','visualizzazioni','pubblicato','scade','aggiornato'],
            store.listings.filter(L => L.ownerId === user.id).map(L => [L.id, L.title, L.operation, effectiveStatus(L), L.city, L.zone || '',
              L.price || '', L.currency || 'EUR', L.views || 0, publishedAtOf(L) || '', expiresAtOf(L) || '', L.updatedAt || L.createdAt || '']))
        : toCsv(['data','tipo','annuncio_id','annuncio_titolo'],
            (store.events || []).filter(e => e.ownerId === user.id).map(e => [e.at, e.type, e.listingId, e.listingTitle || '']));
      res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="om-' + (isListings ? 'annunci' : 'eventi') + '.csv"',
        'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end('\ufeff' + csv); return true;
    }
    if (p === '/api/bb/business' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      expirePendingBookings();
      const structures = store.listings.filter(L => L.operation === 'soggiorno' && (L.ownerId === user.id || teamAccess(user, L, 'view'))).map(L => ({...L,status:effectiveStatus(L),publicUrl:'/annuncio/'+L.id}));
      const ids = new Set(structures.map(L=>L.id));
      const requests = store.bookings.filter(b => ids.has(b.listingId) || b.hostId === user.id);
      const expenses = (store.bbExpenses||[]).filter(e => e.ownerId === user.id || ids.has(e.listingId));
      const confirmed = requests.filter(b=>b.status==='confermata');
      const nights = confirmed.reduce((a,b)=>a+((b.quote&&b.quote.nights)||0),0);
      const gross = confirmed.reduce((a,b)=>a+((b.quote&&b.quote.total)||0),0);
      const roomUnits = structures.reduce((a,L)=>a+((L.bbRooms||[]).reduce((x,r)=>x+(r.quantity||1),0)||1),0);
      const availableRoomNights = roomUnits*365;
      const expenseTotal = expenses.reduce((a,e)=>a+(e.amount||0),0);
      json(200,{structures,requests,guests:requests.map(b=>({bookingId:b.id,name:b.guestName||'',email:b.guestEmail||'',phone:b.guestPhone||'',checkIn:b.checkIn,checkOut:b.checkOut,guests:b.guests,status:b.status})),expenses,collaborators:(store.teamInvites||[]).filter(t=>t.ownerId===user.id||t.acceptedBy===user.id).map(publicInvite),stats:{structures:structures.length,roomUnits,confirmed:confirmed.length,pending:requests.filter(b=>b.status==='richiesta inviata').length,nights,grossRevenue:gross,expenses:expenseTotal,netRevenue:gross-expenseTotal,occupancyPct:availableRoomNights?Math.round(nights/availableRoomNights*10000)/100:null,adr:nights?Math.round(gross/nights*100)/100:null,revpar:availableRoomNights?Math.round(gross/availableRoomNights*100)/100:null,note:'Statistiche dai dati inseriti/confermati su OM; ricavi non incassati da OM finché pagamenti non attivi.'},exportUrl:'/api/bb/export.csv',coHostUrl:'/co-host',payments:stripeStatus()}); return true;
    }
    if (p === '/api/bb/expenses' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req); const L=store.listings.find(x=>x.id===str(b.listingId,80));
      if(!L||!teamAccess(user,L,'edit')){json(404,{error:'Struttura non trovata o senza permesso.'});return true;}
      const amount=moneyNum(b.amount,0.01,1e9); if(!amount){json(400,{error:'Importo spesa non valido.'});return true;}
      const expense={id:id('exp'),ownerId:L.ownerId,createdBy:user.id,listingId:L.id,listingTitle:L.title,date:/^\d{4}-\d{2}-\d{2}$/.test(str(b.date,10))?str(b.date,10):now().slice(0,10),category:str(b.category,60)||'altro',description:str(b.description,300),amount,currency:str(b.currency,3).toUpperCase()||L.currency||'EUR',createdAt:now()};
      store.bbExpenses=store.bbExpenses||[];store.bbExpenses.unshift(expense);save();json(201,{expense});return true;
    }
    const bbExp=p.match(/^\/api\/bb\/expenses\/([\w-]+)$/);
    if (bbExp && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const e=(store.bbExpenses||[]).find(x=>x.id===bbExp[1]); const L=e&&store.listings.find(x=>x.id===e.listingId);
      if(!e||!L||!teamAccess(user,L,'edit')){json(404,{error:'Spesa non trovata o senza permesso.'});return true;}
      store.bbExpenses=store.bbExpenses.filter(x=>x.id!==e.id);save();json(200,{ok:true});return true;
    }
    if (p === '/api/bb/export.csv' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const structures=store.listings.filter(L=>L.operation==='soggiorno'&&(L.ownerId===user.id||teamAccess(user,L,'view'))); const ids=new Set(structures.map(L=>L.id));
      const rows=[];
      structures.forEach(L=>rows.push(['struttura',L.id,L.title,L.city,L.status,L.price,L.currency,'','']));
      store.bookings.filter(b=>ids.has(b.listingId)).forEach(b=>rows.push(['richiesta',b.id,b.listingTitle,b.checkIn+'/'+b.checkOut,b.status,(b.quote&&b.quote.total)||'',(b.quote&&b.quote.currency)||'',b.guestName||'',b.guests||'']));
      (store.bbExpenses||[]).filter(e=>ids.has(e.listingId)).forEach(e=>rows.push(['spesa',e.id,e.listingTitle,e.date,e.category,-e.amount,e.currency,e.description,'']));
      const csv=toCsv(['tipo','id','titolo','dettaglio','stato_categoria','importo','valuta','ospite_descrizione','ospiti'],rows);
      res.writeHead(200,{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="om-bb-business.csv"','cache-control':'no-store','x-content-type-options':'nosniff'});res.end('\ufeff'+csv);return true;
    }
    if (p === '/api/my/host-report' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { revenue: hostRevenue(user), tasks: hostTasks(user), payments: stripeStatus() }); return true;
    }
    if (p === '/api/my/host-tasks' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const task = hostTasks(user).find(t => t.key === str(b.key, 120) ||
        (t.bookingId === b.bookingId && t.type === b.type));
      if (!task) { json(404, { error: 'Task non trovato tra le tue prenotazioni.' }); return true; }
      store.hostTaskState = store.hostTaskState || [];
      const done = b.done !== false;
      const existing = store.hostTaskState.find(t => t.key === task.key);
      if (existing) { existing.done = done; existing.updatedAt = now(); }
      else store.hostTaskState.unshift({ key: task.key, bookingId: task.bookingId, type: task.type, hostId: user.id, done, updatedAt: now() });
      save(); json(200, { ok: true, task: { ...task, done } }); return true;
    }
    const hostCal = p.match(/^\/api\/listings\/([\w-]+)\/host-calendar$/);
    if (hostCal && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      expirePendingBookings();
      const L = store.listings.find(x => x.id === hostCal[1] && x.operation === 'soggiorno');
      if (!L || !teamAccess(user, L, 'calendar')) { json(404, { error: 'Soggiorno non trovato o senza permesso calendario.' }); return true; }
      const monthParam = u.searchParams.get('month') || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(monthParam)) { json(400, { error: 'Mese non valido: usa YYYY-MM.' }); return true; }
      const [yy, mm] = monthParam.split('-').map(Number);
      const daysInMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
      const days = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const date = monthParam + '-' + String(d).padStart(2, '0');
        const next = new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
        const confirmed = store.bookings.find(b => b.listingId === L.id && b.status === 'confermata' && date >= b.checkIn && date < b.checkOut);
        const pending = store.bookings.find(b => b.listingId === L.id && b.status === 'richiesta inviata' && date >= b.checkIn && date < b.checkOut);
        const blocked = (L.blockedDates || []).some(x => date >= x.from && date < x.to);
        const season = (L.seasonalPrices || []).find(x => date >= x.from && date <= x.to);
        days.push({ date, weekday: new Date(Date.parse(date)).getUTCDay(),
          status: confirmed ? 'prenotata' : blocked ? 'bloccata' : pending ? 'richiesta' : 'disponibile',
          pricePerNight: season ? season.price : L.price, currency: L.currency, seasonal: !!season,
          bookingId: confirmed ? confirmed.id : pending ? pending.id : '',
          guestName: confirmed ? confirmed.name : pending ? pending.name : '' });
      }
      json(200, { listingId: L.id, title: L.title, month: monthParam, currency: L.currency,
        basePricePerNight: L.price, days,
        legend: { disponibile: 'Disponibile', bloccata: 'Bloccata dall’host', prenotata: 'Prenotata confermata', richiesta: 'Richiesta pendente (scade in 48h)' } });
      return true;
    }
    if (p === '/api/my/dashboard' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      expirePendingBookings();
      const mine = store.listings.filter(L => L.ownerId === user.id);
      const series30 = dashboardSeries(user, 30);
      const favs = store.favorites || [];
      json(200, { dashboard: {
        role: user.role, verified: publicUser(user).verified, emailVerified: user.emailVerified !== false, phoneVerified: user.phoneVerified === true,
        listings: mine.length, published: mine.filter(L => isLiveListing(L)).length, paused: mine.filter(L => L.status === 'pausa').length,
        drafts: mine.filter(L => L.status === 'bozza').length, expired: mine.filter(L => effectiveStatus(L) === 'scaduto').length,
        events: (store.events || []).filter(e => e.ownerId === user.id).length,
        eventCounts: (store.events || []).filter(e => e.ownerId === user.id).reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a; }, {}),
        recentEvents: (store.events || []).filter(e => e.ownerId === user.id).slice(0, 20),
        series30, funnel30: funnelFrom(series30), revenue: hostRevenue(user), hostTasks: hostTasks(user),
        payments: stripeStatus(),
        views: mine.reduce((a, L) => a + (L.views || 0), 0),
        messagesReceived: (store.messages || []).filter(m => m.toId === user.id).length,
        messagesUnread: (store.messages || []).filter(m => m.toId === user.id && !m.read).length,
        favoritesOnMyListings: favs.filter(f => mine.some(L => f.url.includes(L.id))).length,
        myFavorites: favs.filter(f => f.userId === user.id).length,
        bookingsReceived: store.bookings.filter(b => b.hostId === user.id).length,
        bookingsPending: store.bookings.filter(b => b.hostId === user.id && b.status === 'richiesta inviata').length,
        serviceRequests: store.serviceRequests.filter(x => x.userId === user.id).length,
        reviewsOnMyListings: (store.reviews || []).filter(r => mine.some(L => L.id === r.listingId)).length,
        savedSearches: store.profiles.filter(x => x.userId === user.id).length,
        reportsOnMyListings: mine.reduce((a, L) => a + (L.reports || 0), 0),
        perListing: mine.map(L => ({ id: L.id, title: L.title, operation: L.operation, status: effectiveStatus(L),
          publisherType: publisherTypeOf(L, null), publishedAt: publishedAtOf(L), expiresAt: expiresAtOf(L),
          updatedAt: L.updatedAt || L.createdAt, priceHistory: priceHistoryOf(L),
          events: (store.events || []).filter(e => e.listingId === L.id).reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a; }, {}),
          views: L.views || 0,
          messages: (store.messages || []).filter(m => m.listingId === L.id && m.toId === user.id).length,
          bookings: store.bookings.filter(b => b.listingId === L.id).length, reports: L.reports || 0, moderation: L.moderation })),
      } }); return true;
    }
    if (p === '/api/my/listings/import' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (user.role !== 'agenzia') { json(403, { error: 'Import CSV/XML riservato alle agenzie registrate su OM.' }); return true; }
      if (emailConfig().configured && user.emailVerified === false) { json(403, { error: 'Verifica prima la tua email per importare annunci.', code: 'EMAIL_NOT_VERIFIED' }); return true; }
      if (rateLimited(req, 'import', 10)) { json(429, { error: 'Troppi import in poco tempo.' }); return true; }
      const b = await readBody(req);
      if (b.truthful !== true || b.consent !== true) { json(400, { error: 'Servono dichiarazione di veridicità e consenso privacy per importare.' }); return true; }
      const format = str(b.format, 10).toLowerCase();
      const rows = format === 'xml' ? parseXmlListings(str(b.content, 500000)) : format === 'csv' ? parseCsv(str(b.content, 500000)) : null;
      if (!rows) { json(400, { error: 'Formato non valido: usa csv o xml.' }); return true; }
      if (!rows.length) { json(400, { error: 'Nessuna riga annuncio valida trovata nel file.' }); return true; }
      if (rows.length > 50) { json(400, { error: 'Massimo 50 annunci per import.' }); return true; }
      const pick = (r, keys) => { for (const k of keys) if (r[k]) return r[k]; return ''; };
      const created = [], errors = [];
      rows.forEach((r, i) => {
        const input = {
          operation: pick(r, ['operation', 'operazione', 'tipooperazione']) || 'vendita',
          title: pick(r, ['title', 'titolo']), description: pick(r, ['description', 'descrizione']),
          type: pick(r, ['type', 'tipo', 'tipologia']) || 'Appartamento',
          price: pick(r, ['price', 'prezzo']), currency: pick(r, ['currency', 'valuta']) || 'EUR',
          city: pick(r, ['city', 'citta', 'città']), zone: pick(r, ['zone', 'zona']), country: pick(r, ['country', 'nazione']) || 'Italia',
          sqm: pick(r, ['sqm', 'mq', 'superficie']), rooms: pick(r, ['rooms', 'vani', 'locali']),
          bedrooms: pick(r, ['bedrooms', 'camere']), bathrooms: pick(r, ['bathrooms', 'bagni']),
          features: pick(r, ['features', 'caratteristiche']).split(/[|]/).map(x => x.trim()).filter(Boolean),
          contactEmail: pick(r, ['contactemail', 'email']) || user.email, contactPhone: pick(r, ['contactphone', 'telefono', 'phone']),
          floor: pick(r, ['floor', 'piano']), energyClass: pick(r, ['energyclass', 'classeenergetica', 'ape']),
          condition: pick(r, ['condition', 'stato']), furnished: pick(r, ['furnished', 'arredato']),
          publisherType: pick(r, ['publishertype', 'categoria']) || 'agenzia',
          agencyName: pick(r, ['agencyname', 'agenzia']) || user.agencyName, truthful: true, consent: true,
        };
        const v = validateListing(input, user);
        if (v.error) { errors.push({ row: i + 1, error: v.error }); return; }
        if (store.listings.some(x => x.ownerId === user.id && norm(x.title) === norm(v.listing.title) && norm(x.city) === norm(v.listing.city) && x.price === v.listing.price)) {
          errors.push({ row: i + 1, error: 'Duplicato già presente: saltato.' }); return;
        }
        store.listings.unshift(v.listing); created.push({ id: v.listing.id, title: v.listing.title }); logEvent('pubblicazione', v.listing, { imported: true });
        runMatchesForListing(v.listing);
      });
      save();
      json(created.length ? 201 : 400, { ok: created.length > 0, imported: created.length, created, errors }); return true;
    }
    if (p === '/api/my/homes' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      json(200, { homes: (store.myHomes || []).filter(h => h.userId === user.id) }); return true;
    }
    if (p === '/api/my/homes' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const label = str(b.label, 80), city = str(b.city, 80);
      if (label.length < 2 || !city) { json(400, { error: 'Indica nome e città della tua casa.' }); return true; }
      const est = b.estimate && typeof b.estimate === 'object' ? {
        value: num(b.estimate.value, 1, 1e10), min: num(b.estimate.min, 1, 1e10), max: num(b.estimate.max, 1, 1e10),
        basis: str(b.estimate.basis, 300), at: now(),
      } : null;
      if (est && !est.value) { json(400, { error: 'Stima non valida: OM non inventa valori, inserisci una stima calcolata o dichiarata.' }); return true; }
      const home = { id: id('casa'), userId: user.id, label, city, zone: str(b.zone, 80), country: str(b.country, 60) || 'Italia',
        sqm: int(b.sqm, 5, 100000), rooms: int(b.rooms, 1, 100), estimate: est,
        reminders: Array.isArray(b.reminders) ? b.reminders.filter(r => r && str(r.title, 120) && /^\d{4}-\d{2}-\d{2}$/.test(r.date || ''))
          .map(r => ({ id: id('prom'), title: str(r.title, 120), date: r.date, done: r.done === true })).slice(0, 50) : [],
        createdAt: now(), updatedAt: now() };
      store.myHomes = store.myHomes || []; store.myHomes.unshift(home); save();
      json(201, { home }); return true;
    }
    const homeOne = p.match(/^\/api\/my\/homes\/([\w-]+)$/);
    if (homeOne && (req.method === 'PATCH' || req.method === 'DELETE')) {
      const user = needAuth(); if (!user) return true;
      store.myHomes = store.myHomes || [];
      const i = store.myHomes.findIndex(h => h.id === homeOne[1] && h.userId === user.id);
      if (i < 0) { json(404, { error: 'Casa non trovata.' }); return true; }
      if (req.method === 'DELETE') { store.myHomes.splice(i, 1); save(); json(200, { ok: true }); return true; }
      const b = await readBody(req), h = store.myHomes[i];
      if (b.label !== undefined) h.label = str(b.label, 80) || h.label;
      if (b.city !== undefined) h.city = str(b.city, 80) || h.city;
      if (b.zone !== undefined) h.zone = str(b.zone, 80);
      if (b.sqm !== undefined) h.sqm = int(b.sqm, 5, 100000);
      if (b.estimate !== undefined) {
        const est = b.estimate && typeof b.estimate === 'object' ? { value: num(b.estimate.value, 1, 1e10), min: num(b.estimate.min, 1, 1e10), max: num(b.estimate.max, 1, 1e10), basis: str(b.estimate.basis, 300), at: now() } : null;
        if (est && !est.value) { json(400, { error: 'Stima non valida.' }); return true; }
        h.estimate = est;
      }
      if (Array.isArray(b.reminders)) h.reminders = b.reminders.filter(r => r && str(r.title, 120) && /^\d{4}-\d{2}-\d{2}$/.test(r.date || ''))
        .map(r => ({ id: str(r.id, 40) || id('prom'), title: str(r.title, 120), date: r.date, done: r.done === true })).slice(0, 50);
      h.updatedAt = now(); save(); json(200, { home: h }); return true;
    }
    // Fase 6 P3: visite a distanza (pagina OM + link esterno inserito, nessun video finto)
    if (p === '/api/visits' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'visit', 30)) { json(429, { error: 'Troppe richieste visita in poco tempo.' }); return true; }
      const b = await readBody(req);
      const L = store.listings.find(x => x.id === b.listingId && isLiveListing(x));
      if (!L) { json(404, { error: 'Annuncio OM non trovato: la visita a distanza OM vale per annunci pubblicati su OM.' }); return true; }
      if (L.ownerId === user.id) { json(400, { error: 'È il tuo annuncio.' }); return true; }
      const when = Date.parse(str(b.scheduledAt, 40));
      if (!Number.isFinite(when) || when < Date.now() - 60000 || when > Date.now() + 180 * 86400000) { json(400, { error: 'Indica data e ora future della visita video (entro 6 mesi).' }); return true; }
      const participants = (Array.isArray(b.participants) ? b.participants : []).map(x => str(x, 120)).filter(Boolean).slice(0, 10);
      if (!participants.length) participants.push(user.name + ' <' + user.email + '>');
      store.visits = store.visits || [];
      const v = { id: id('vis'), code: 'OM-V-' + crypto.randomBytes(3).toString('hex').toUpperCase(), roomCode: crypto.randomBytes(12).toString('hex'),
        listingId: L.id, listingTitle: L.title, requesterId: user.id, requesterName: user.name, ownerId: L.ownerId,
        scheduledAt: new Date(when).toISOString(), durationMin: int(b.durationMin, 10, 180) || 30, participants,
        status: 'richiesta', externalUrl: L.visitExternalUrl || '', note: str(b.note, 1000), createdAt: now(), updatedAt: now() };
      store.visits.unshift(v);
      logEvent('visita', L, { visitId: v.id, scheduledAt: v.scheduledAt });
      notify(L.ownerId, 'visita', 'Richiesta visita a distanza: ' + L.title, user.name + ' propone ' + v.scheduledAt + ' (' + v.durationMin + ' min). Conferma dalla tua area OM e, se vuoi, inserisci il link della tua stanza video.', L.id, 'app');
      save();
      json(201, { visit: publicVisit(v), note: v.externalUrl ? 'Visita richiesta: l’inserzionista ha già indicato un link video, OM lo mostra solo dopo la conferma.' : 'Visita richiesta: OM ha generato la pagina visita con codice unico. Nessun servizio video a pagamento: alla conferma l’inserzionista può inserire il link della sua stanza video gratuita.' });
      return true;
    }
    if (p === '/api/visits' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const all = store.visits || [];
      json(200, { sent: all.filter(v => v.requesterId === user.id).map(publicVisit),
        received: all.filter(v => v.ownerId === user.id || teamAccess(user, store.listings.find(x => x.id === v.listingId), 'visits')).map(publicVisit) });
      return true;
    }
    const visOne = p.match(/^\/api\/visits\/([\w-]+)$/);
    if (visOne && req.method === 'GET') {
      const v = (store.visits || []).find(x => x.id === visOne[1]);
      if (!v) { json(404, { error: 'Visita non trovata.' }); return true; }
      const user = authUser(req);
      const byCode = u.searchParams.get('code') && u.searchParams.get('code') === v.roomCode;
      const allowed = byCode || (user && (v.requesterId === user.id || v.ownerId === user.id || teamAccess(user, store.listings.find(x => x.id === v.listingId), 'visits')));
      if (!allowed) { json(403, { error: 'Link visita non valido: usa il link unico OM ricevuto o accedi con l’account partecipante.' }); return true; }
      const L = store.listings.find(x => x.id === v.listingId);
      json(200, { visit: { ...publicVisit(v), externalUrl: v.status === 'confermata' ? (v.externalUrl || '') : '' },
        listing: L ? { id: L.id, title: L.title, city: L.city, zone: L.zone || '', tour360Url: L.tour360Url || '', url: '/annuncio/' + L.id } : null,
        instructions: v.status === 'confermata'
          ? (v.externalUrl ? 'Visita confermata: all’ora indicata apri il link video inserito dall’inserzionista.' : 'Visita confermata: l’inserzionista non ha inserito un link video esterno; usate i contatti OM per collegarvi, OM non finge una videochiamata.')
          : 'Visita in attesa di conferma dell’inserzionista.' });
      return true;
    }
    if (visOne && req.method === 'PATCH') {
      const user = needAuth(); if (!user) return true;
      const v = (store.visits || []).find(x => x.id === visOne[1]);
      const L = v && store.listings.find(x => x.id === v.listingId);
      const isOwnerSide = v && (v.ownerId === user.id || teamAccess(user, L, 'visits'));
      if (!v || !(isOwnerSide || v.requesterId === user.id)) { json(404, { error: 'Visita non trovata o senza permesso.' }); return true; }
      const b = await readBody(req);
      if (!['confermata', 'rifiutata', 'annullata', 'completata'].includes(b.status)) { json(400, { error: 'Stato visita non valido.' }); return true; }
      if ((b.status === 'confermata' || b.status === 'rifiutata' || b.status === 'completata') && !isOwnerSide) { json(403, { error: 'Solo inserzionista o squadra autorizzata possono confermare/rifiutare la visita.' }); return true; }
      if (b.externalUrl !== undefined) {
        if (!isOwnerSide) { json(403, { error: 'Solo inserzionista o squadra possono inserire il link video.' }); return true; }
        if (b.externalUrl && !isHttps(str(b.externalUrl, 500))) { json(400, { error: 'Link video non valido (https).' }); return true; }
        v.externalUrl = str(b.externalUrl, 500);
      }
      v.status = b.status; v.updatedAt = now();
      notify(v.requesterId === user.id ? v.ownerId : v.requesterId, 'visita', 'Visita a distanza ' + b.status + ': ' + v.listingTitle, v.scheduledAt + ' · pagina OM /visita/' + v.id, v.listingId, 'app');
      save(); json(200, { visit: publicVisit(v) }); return true;
    }
    // Fase 6: squadra / co-host con inviti e permessi
    if (p === '/api/team/invites' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      if (rateLimited(req, 'team', 30)) { json(429, { error: 'Troppi inviti in poco tempo.' }); return true; }
      const b = await readBody(req);
      const email = norm(b.email), role = TEAM_ROLES[b.role] ? b.role : '';
      if (!EMAIL_RE.test(email) || !role) { json(400, { error: 'Indica email valida e ruolo: cohost, collaboratore o sola-lettura.' }); return true; }
      if (email === user.email) { json(400, { error: 'Non puoi invitare te stesso.' }); return true; }
      let L = null;
      if (b.listingId) { L = store.listings.find(x => x.id === b.listingId && x.ownerId === user.id); if (!L) { json(404, { error: 'Annuncio non trovato o non tuo: puoi condividere solo i tuoi annunci.' }); return true; } }
      const requested = Array.isArray(b.permissions) ? b.permissions.filter(x => TEAM_PERMS.includes(x)) : [];
      const permissions = [...new Set(['view', ...(requested.length ? requested : TEAM_ROLES[role])])].filter(x => TEAM_ROLES[role].includes(x) || x === 'view');
      store.teamInvites = store.teamInvites || [];
      if (store.teamInvites.some(t => t.ownerId === user.id && t.email === email && (t.listingId || '') === (b.listingId || '') && ['invitato','attivo'].includes(t.status))) {
        json(409, { error: 'Invito già presente per questa email e ambito.' }); return true;
      }
      const raw = crypto.randomBytes(24).toString('hex');
      const t = { id: id('team'), ownerId: user.id, listingId: L ? L.id : '', listingTitle: L ? L.title : 'Tutti i miei annunci',
        email, role, permissions, status: 'invitato', tokenHash: tokenHash(raw), expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
        acceptedBy: '', createdAt: now() };
      store.teamInvites.unshift(t);
      const acceptPath = '/?team=' + raw;
      const d = await sendEmail(email, 'Invito squadra OM: ' + t.role, user.name + ' ti invita nella squadra OM (' + t.role + ', permessi: ' + permissions.join(', ') + ') per: ' + t.listingTitle + '. Accedi o registrati su OM con questa email e apri: ' + publicBase() + acceptPath + ' (link valido 14 giorni).');
      save();
      json(201, { invite: publicInvite(t), acceptPath, emailDelivery: d,
        note: d.sent ? 'Invito inviato via email da ' + EMAIL_FROM + '.' : 'La comunicazione via email sarà disponibile quando il servizio sarà attivato: nessuna email è stata inviata. Condividi tu il link di invito con la persona (valido 14 giorni, una sola accettazione).' });
      return true;
    }
    if (p === '/api/team' && req.method === 'GET') {
      const user = needAuth(); if (!user) return true;
      const all = store.teamInvites || [];
      json(200, { sent: all.filter(t => t.ownerId === user.id).map(publicInvite),
        memberships: all.filter(t => t.status === 'attivo' && t.acceptedBy === user.id).map(publicInvite),
        roles: TEAM_ROLES });
      return true;
    }
    if (p === '/api/team/accept' && req.method === 'POST') {
      const user = needAuth(); if (!user) return true;
      const b = await readBody(req);
      const h = tokenHash(str(b.token, 200));
      const t = (store.teamInvites || []).find(x => x.tokenHash === h);
      if (!t || t.status !== 'invitato' || Date.parse(t.expiresAt) < Date.now()) { json(400, { error: 'Invito non valido, già usato o scaduto.' }); return true; }
      if (norm(user.email) !== t.email) { json(403, { error: 'Questo invito è per ' + t.email + ': accedi o registrati con quella email.' }); return true; }
      if (emailConfig().configured && user.emailVerified !== true) { json(403,{error:'Verifica prima la tua email per accettare inviti squadra.',code:'EMAIL_NOT_VERIFIED'}); return true; }
      t.status = 'attivo'; t.acceptedBy = user.id; t.acceptedAt = now(); delete t.tokenHash;
      notify(t.ownerId, 'squadra', 'Invito squadra accettato: ' + user.name, user.email + ' è ora ' + t.role + ' per ' + t.listingTitle + '.', t.listingId || '', 'app');
      save(); json(200, { invite: publicInvite(t), note: 'Squadra attiva: trovi gli annunci condivisi nella tua area OM.' }); return true;
    }
    const teamOne = p.match(/^\/api\/team\/invites\/([\w-]+)$/);
    if (teamOne && req.method === 'DELETE') {
      const user = needAuth(); if (!user) return true;
      const t = (store.teamInvites || []).find(x => x.id === teamOne[1]);
      if (!t || !(t.ownerId === user.id || t.acceptedBy === user.id)) { json(404, { error: 'Invito non trovato.' }); return true; }
      t.status = 'revocato'; delete t.tokenHash; save();
      json(200, { ok: true, invite: publicInvite(t), note: 'Accesso squadra revocato.' }); return true;
    }

    // ---------- Macrofase 13: OM PROFESSIONAL + OM MARKET ----------
    // Directory/catalogo reali solo da contenuti inseriti da utenti registrati:
    // nessun profilo/prodotto sintetico in produzione, moderazione dichiarata,
    // ordini esclusivamente simulati e pagamenti sempre disabilitati.
    const PRO_CATEGORIES = ['agenzia-immobiliare','agente-immobiliare','architetto','ingegnere','avvocato','commercialista','impresa-edile','artigiano','pulizie','fotografo','trasporti','consulente','altro'];
    const MARKET_CATEGORIES = ['arredamento','elettrodomestici','materiali-edili','attrezzi','giardino','illuminazione','servizi-casa','altro'];
    const cleanPhotos13 = arr => {
      const out=[]; const seen=new Set();
      for (const ph of (Array.isArray(arr)?arr:[]).slice(0,12)) {
        const cleaned=(typeof ph==='string'&&ph.length<=1200000)?cleanImage(ph):null;
        if(!cleaned) return null;
        const h=crypto.createHash('sha256').update(cleaned).digest('hex');
        if(!seen.has(h)){seen.add(h);out.push(cleaned);}
      } return out;
    };
    const publicProfessional = x => ({ id:x.id, ownerId:x.ownerId, name:x.name, category:x.category, headline:x.headline,
      description:x.description, city:x.city, zone:x.zone, country:x.country, languages:x.languages,
      services:x.services, hourlyRate:x.hourlyRate, currency:x.currency, portfolio:x.portfolio,
      photos:x.photos||[], verified:x.verified===true, verificationStatus:x.verificationStatus||'non verificato',
      status:x.status, createdAt:x.createdAt, updatedAt:x.updatedAt,
      reviews:(store.reviews||[]).filter(r=>r.professionalId===x.id&&r.moderation!=='nascosta').map(publicReview) });
    const publicMarket = x => ({ id:x.id, ownerId:x.ownerId, sellerName:x.sellerName, kind:x.kind, category:x.category,
      title:x.title, description:x.description, price:x.price, currency:x.currency, condition:x.condition,
      stock:x.stock, variants:x.variants||[], city:x.city, country:x.country, photos:x.photos||[],
      delivery:x.delivery, returns:x.returns, status:x.status, moderation:x.moderation,
      createdAt:x.createdAt, updatedAt:x.updatedAt });
    if (p === '/api/my/professionals' && req.method === 'GET') {
      const user=needAuth(); if(!user)return true;
      json(200,{professionals:(store.professionals||[]).filter(x=>x.ownerId===user.id).map(publicProfessional)}); return true;
    }
    if (p === '/api/my/market' && req.method === 'GET') {
      const user=needAuth(); if(!user)return true;
      json(200,{items:(store.marketListings||[]).filter(x=>x.ownerId===user.id).map(publicMarket)}); return true;
    }
    if (p === '/api/professionals' && req.method === 'GET') {
      const q=norm(u.searchParams.get('q')||''), cat=norm(u.searchParams.get('category')||''),
        city=norm(u.searchParams.get('city')||''), lang=norm(u.searchParams.get('language')||'');
      let list=(store.professionals||[]).filter(x=>x.status==='pubblicato');
      if(cat) list=list.filter(x=>x.category===cat);
      if(city) list=list.filter(x=>norm(x.city+' '+x.zone).includes(city));
      if(lang) list=list.filter(x=>(x.languages||[]).some(l=>norm(l)===lang));
      if(q) list=list.filter(x=>norm([x.name,x.headline,x.description,x.category,x.city,(x.services||[]).join(' ')].join(' ')).includes(q));
      if(u.searchParams.get('verifiedOnly')==='1') list=list.filter(x=>x.verified===true);
      const proSort=u.searchParams.get('sort')||'';
      if(proSort==='verified') list.sort((a,b)=>(b.verified?1:0)-(a.verified?1:0));
      else if(proSort==='rate-asc') list.sort((a,b)=>(a.hourlyRate||Infinity)-(b.hourlyRate||Infinity));
      else if(proSort==='rate-desc') list.sort((a,b)=>(b.hourlyRate||0)-(a.hourlyRate||0));
      else if(proSort==='name') list.sort((a,b)=>String(a.name).localeCompare(String(b.name),'it'));
      json(200,{count:list.length,verifiedCount:list.filter(x=>x.verified).length,professionals:list.slice(0,100).map(publicProfessional),categories:PRO_CATEGORIES,
        note:list.length?'Profili inseriti dagli operatori su OM.':'Nessun professionista OM pubblicato con questi filtri: nessun profilo inventato.'});
      return true;
    }
    if (p === '/api/professionals' && req.method === 'POST') {
      const user=needAuth(); if(!user)return true;
      const b=await readBody(req); const photos=cleanPhotos13(b.photos);
      const category=PRO_CATEGORIES.includes(norm(b.category))?norm(b.category):'';
      const prof={id:id('pro'),ownerId:user.id,name:str(b.name,120)||user.name,category,
        headline:str(b.headline,180),description:str(b.description,4000),city:str(b.city,80),zone:str(b.zone,120),
        country:str(b.country,60)||'Italia',
        languages:Array.isArray(b.languages)?b.languages.map(x=>str(x,30)).filter(Boolean).slice(0,10):[],
        services:Array.isArray(b.services)?b.services.map(x=>str(x,80)).filter(Boolean).slice(0,30):[],
        hourlyRate:moneyNum(b.hourlyRate,0,100000),currency:(str(b.currency,3).toUpperCase()||'EUR'),
        portfolio:Array.isArray(b.portfolio)?b.portfolio.map(x=>str(x,500)).filter(x=>isHttps(x)).slice(0,20):[],
        photos:photos||[],verified:false,verificationStatus:'in attesa di verifica',
        status:b.status==='bozza'?'bozza':'pubblicato',createdAt:now(),updatedAt:now()};
      if(!category){json(400,{error:'Scegli una categoria professionale valida.'});return true;}
      if(prof.name.length<2||prof.headline.length<8||prof.description.length<30||!prof.city){
        json(400,{error:'Compila nome, titolo, descrizione (almeno 30 caratteri) e città.'});return true;}
      if(photos===null){json(400,{error:'Una foto non è valida o è troppo pesante.'});return true;}
      if(b.truthful!==true||b.consent!==true){json(400,{error:'Servono dichiarazione di veridicità e consenso privacy.'});return true;}
      if((store.professionals||[]).some(x=>x.ownerId===user.id&&norm(x.name)===norm(prof.name)&&x.category===category&&norm(x.city)===norm(prof.city))){
        json(409,{error:'Profilo professionale duplicato: modifica quello esistente.'});return true;}
      store.professionals=store.professionals||[];store.professionals.unshift(prof);save();
      json(201,{professional:publicProfessional(prof),note:'Profilo pubblicato come non verificato finché OM non completa la verifica.'});
      return true;
    }
    const proOne=p.match(/^\/api\/professionals\/([\w-]+)$/);
    if(proOne && (req.method==='PATCH'||req.method==='DELETE')){
      const user=needAuth();if(!user)return true;
      const x=(store.professionals||[]).find(y=>y.id===proOne[1]);
      if(!x||x.ownerId!==user.id){json(404,{error:'Profilo non trovato o non tuo.'});return true;}
      if(req.method==='DELETE'){store.professionals=store.professionals.filter(y=>y.id!==x.id);save();json(200,{ok:true});return true;}
      const b=await readBody(req);
      if(b.headline!==undefined)x.headline=str(b.headline,180);
      if(b.description!==undefined)x.description=str(b.description,4000);
      if(b.city!==undefined)x.city=str(b.city,80);
      if(b.zone!==undefined)x.zone=str(b.zone,120);
      if(b.hourlyRate!==undefined)x.hourlyRate=moneyNum(b.hourlyRate,0,100000);
      if(['bozza','pubblicato','pausa'].includes(b.status))x.status=b.status;
      if(x.headline.length<8||x.description.length<30||!x.city){json(400,{error:'Profilo incompleto: titolo, descrizione e città obbligatori.'});return true;}
      x.updatedAt=now();save();json(200,{professional:publicProfessional(x)});return true;
    }
    if(p==='/api/quote-requests'&&req.method==='POST'){
      const user=needAuth();if(!user)return true;
      const b=await readBody(req);
      const prof=(store.professionals||[]).find(x=>x.id===b.professionalId&&x.status==='pubblicato');
      if(!prof){json(404,{error:'Professionista non trovato.'});return true;}
      if(prof.ownerId===user.id){json(400,{error:'Non puoi chiedere un preventivo a te stesso.'});return true;}
      const text=str(b.text,2000);
      if(text.length<10){json(400,{error:'Descrivi la richiesta in almeno 10 caratteri.'});return true;}
      const qr={id:id('quo'),professionalId:prof.id,professionalName:prof.name,professionalOwnerId:prof.ownerId,
        requesterId:user.id,requesterName:user.name,text,city:str(b.city,80),budget:moneyNum(b.budget,0,1e9),
        status:'inviata',createdAt:now(),updatedAt:now()};
      store.quoteRequests=store.quoteRequests||[];store.quoteRequests.unshift(qr);
      notify(prof.ownerId,'preventivo','Nuova richiesta preventivo: '+prof.name,text,'','app');
      save();json(201,{quoteRequest:qr,note:'Richiesta registrata su OM; nessun pagamento effettuato.'});return true;
    }
    if(p==='/api/quote-requests'&&req.method==='GET'){
      const user=needAuth();if(!user)return true;
      json(200,{sent:(store.quoteRequests||[]).filter(x=>x.requesterId===user.id),
        received:(store.quoteRequests||[]).filter(x=>x.professionalOwnerId===user.id)});return true;
    }
    const quoteOne=p.match(/^\/api\/quote-requests\/([\w-]+)$/);
    if(quoteOne&&req.method==='PATCH'){
      const user=needAuth();if(!user)return true;
      const x=(store.quoteRequests||[]).find(y=>y.id===quoteOne[1]);
      if(!x||(x.professionalOwnerId!==user.id&&x.requesterId!==user.id)){json(404,{error:'Richiesta non trovata o non tua.'});return true;}
      const b=await readBody(req);
      const allowed=x.professionalOwnerId===user.id?({inviata:['accettata','rifiutata'],accettata:['completata']}[x.status]||[]):({inviata:['annullata'],accettata:['annullata']}[x.status]||[]);
      if(!allowed.includes(b.status)){json(409,{error:'Transizione preventivo non consentita da '+x.status+' a '+b.status+'.'});return true;}
      x.status=b.status;x.updatedAt=now();x.history=[...(x.history||[]),{status:b.status,at:now(),by:user.id}];
      notify(x.professionalOwnerId===user.id?x.requesterId:x.professionalOwnerId,'preventivo','Preventivo '+b.status+': '+x.professionalName,'La richiesta è stata aggiornata.','','app');
      save();json(200,{quoteRequest:x});return true;
    }
    if(p==='/api/market'&&req.method==='GET'){
      const q=norm(u.searchParams.get('q')||''),cat=norm(u.searchParams.get('category')||''),
        city=norm(u.searchParams.get('city')||''),kind=norm(u.searchParams.get('kind')||'');
      const maxPrice=moneyNum(u.searchParams.get('maxPrice'),0,1e10);
      let list=(store.marketListings||[]).filter(x=>x.status==='pubblicato'&&x.stock>0);
      if(cat)list=list.filter(x=>x.category===cat);
      if(kind)list=list.filter(x=>x.kind===kind);
      if(city)list=list.filter(x=>norm(x.city).includes(city));
      if(maxPrice)list=list.filter(x=>x.price<=maxPrice);
      const minPrice=moneyNum(u.searchParams.get('minPrice'),0,1e10);
      if(minPrice)list=list.filter(x=>x.price>=minPrice);
      const cond=norm(u.searchParams.get('condition')||'');
      if(cond)list=list.filter(x=>norm(x.condition)===cond);
      if(q)list=list.filter(x=>norm([x.title,x.description,x.category,x.city].join(' ')).includes(q));
      const mkSort=u.searchParams.get('sort')||'';
      if(mkSort==='price-asc')list.sort((a,b)=>a.price-b.price);
      else if(mkSort==='price-desc')list.sort((a,b)=>b.price-a.price);
      else if(mkSort==='stock-desc')list.sort((a,b)=>(b.stock||0)-(a.stock||0));
      json(200,{count:list.length,items:list.slice(0,100).map(publicMarket),categories:MARKET_CATEGORIES,paymentsEnabled:false,
        note:list.length?'Annunci inseriti dai venditori su OM; il carrello serve solo a provare il funzionamento e gli acquisti reali non sono ancora disponibili.':'Nessun prodotto o servizio OM pubblicato con questi filtri: nessun catalogo inventato.'});
      return true;
    }
    if(p==='/api/market'&&req.method==='POST'){
      const user=needAuth();if(!user)return true;
      const b=await readBody(req);const photos=cleanPhotos13(b.photos);
      const category=MARKET_CATEGORIES.includes(norm(b.category))?norm(b.category):'';
      const item={id:id('mkt'),ownerId:user.id,sellerName:str(b.sellerName,120)||user.name,
        kind:['prodotto','servizio'].includes(norm(b.kind))?norm(b.kind):'',category,
        title:str(b.title,160),description:str(b.description,4000),price:moneyNum(b.price,0,1e9),
        currency:(str(b.currency,3).toUpperCase()||'EUR'),condition:str(b.condition,40)||'nuovo',
        stock:int(b.stock,0,100000),variants:Array.isArray(b.variants)?b.variants.map(x=>str(x,80)).filter(Boolean).slice(0,30):[],
        city:str(b.city,80),country:str(b.country,60)||'Italia',photos:photos||[],
        delivery:str(b.delivery,500),returns:str(b.returns,500),
        status:b.status==='bozza'?'bozza':'pubblicato',moderation:'verifica in corso',createdAt:now(),updatedAt:now()};
      if(!item.kind||!category){json(400,{error:'Scegli tipo e categoria Market validi.'});return true;}
      if(item.title.length<8||item.description.length<30||item.price==null||item.stock==null||!item.city){
        json(400,{error:'Compila titolo, descrizione, prezzo, disponibilità e città.'});return true;}
      if(photos===null){json(400,{error:'Una foto non è valida o è troppo pesante.'});return true;}
      if(b.truthful!==true||b.consent!==true){json(400,{error:'Servono dichiarazione di veridicità e consenso privacy.'});return true;}
      if((store.marketListings||[]).some(x=>x.ownerId===user.id&&norm(x.title)===norm(item.title)&&x.price===item.price)){
        json(409,{error:'Annuncio Market duplicato: modifica quello esistente.'});return true;}
      store.marketListings=store.marketListings||[];store.marketListings.unshift(item);save();
      json(201,{item:publicMarket(item),note:'Annuncio pubblicato; ordini e pagamenti reali restano disabilitati.'});return true;
    }
    const marketOne=p.match(/^\/api\/market\/([\w-]+)$/);
    if(marketOne&&(req.method==='PATCH'||req.method==='DELETE')){
      const user=needAuth();if(!user)return true;
      const x=(store.marketListings||[]).find(y=>y.id===marketOne[1]);
      if(!x||x.ownerId!==user.id){json(404,{error:'Annuncio Market non trovato o non tuo.'});return true;}
      if(req.method==='DELETE'){store.marketListings=store.marketListings.filter(y=>y.id!==x.id);save();json(200,{ok:true});return true;}
      const b=await readBody(req);
      if(b.title!==undefined)x.title=str(b.title,160);
      if(b.description!==undefined)x.description=str(b.description,4000);
      if(b.price!==undefined)x.price=moneyNum(b.price,0,1e9);
      if(b.stock!==undefined)x.stock=int(b.stock,0,100000);
      if(['bozza','pubblicato','pausa'].includes(b.status))x.status=b.status;
      if(x.title.length<8||x.description.length<30||x.price==null||x.stock==null||!x.city){json(400,{error:'Annuncio incompleto: titolo, descrizione, prezzo, stock e città obbligatori.'});return true;}
      x.updatedAt=now();save();json(200,{item:publicMarket(x)});return true;
    }
    if(p==='/api/market/orders'&&req.method==='POST'){
      const user=needAuth();if(!user)return true;
      const b=await readBody(req);
      const lines=Array.isArray(b.items)?b.items.slice(0,30):[];
      if(!lines.length){json(400,{error:'Carrello vuoto.'});return true;}
      const resolved=[];let total=0;const currencies=new Set();
      for(const line of lines){
        const item=(store.marketListings||[]).find(x=>x.id===line.id&&x.status==='pubblicato');
        const qty=int(line.qty,1,1000);
        if(!item||!qty||qty>item.stock){json(409,{error:'Un articolo non è più disponibile nella quantità richiesta.'});return true;}
        if(item.ownerId===user.id){json(400,{error:'Non puoi ordinare un tuo annuncio.'});return true;}
        currencies.add(item.currency);total+=item.price*qty;
        resolved.push({itemId:item.id,title:item.title,sellerId:item.ownerId,qty,unitPrice:item.price,currency:item.currency,variant:str(line.variant,80)});
      }
      if(currencies.size>1){json(400,{error:'Carrello con valute diverse non supportato.'});return true;}
      const order={id:id('ord'),buyerId:user.id,items:resolved,total:Math.round(total*100)/100,
        currency:[...currencies][0]||'EUR',status:'simulato',paymentStatus:'disabilitato',
        note:'Ordine di prova OM: nessun pagamento, nessuna conferma commerciale reale.',createdAt:now(),updatedAt:now()};
      store.marketOrders=store.marketOrders||[];store.marketOrders.unshift(order);save();
      json(201,{order});return true;
    }
    if(p==='/api/market/orders'&&req.method==='GET'){
      const user=needAuth();if(!user)return true;
      json(200,{orders:(store.marketOrders||[]).filter(x=>x.buyerId===user.id||x.items.some(i=>i.sellerId===user.id))});return true;
    }
    const adminPro=p.match(/^\/api\/admin\/professionals\/([\w-]+)$/);
    if(adminPro&&req.method==='PATCH'){if(!isAdminReq(req)){json(401,{error:'Accesso amministrazione non autorizzato.'});return true;}const x=(store.professionals||[]).find(y=>y.id===adminPro[1]);if(!x){json(404,{error:'Profilo non trovato.'});return true;}const b=await readBody(req);if(b.verified!==undefined){x.verified=b.verified===true;x.verificationStatus=x.verified?'verificato OM':'non verificato';}if(['bozza','pubblicato','pausa'].includes(b.status))x.status=b.status;x.updatedAt=now();save();json(200,{professional:publicProfessional(x)});return true;}
    const adminMkt=p.match(/^\/api\/admin\/market\/([\w-]+)$/);
    if(adminMkt&&req.method==='PATCH'){if(!isAdminReq(req)){json(401,{error:'Accesso amministrazione non autorizzato.'});return true;}const x=(store.marketListings||[]).find(y=>y.id===adminMkt[1]);if(!x){json(404,{error:'Annuncio non trovato.'});return true;}const b=await readBody(req);if(b.moderation!==undefined)x.moderation=str(b.moderation,80);if(['bozza','pubblicato','pausa'].includes(b.status))x.status=b.status;x.updatedAt=now();save();json(200,{item:publicMarket(x)});return true;}
    if(p==='/api/admin/overview'&&req.method==='GET'){
      if(!isAdminReq(req)){
        json(401,{error:'Accesso amministrazione non autorizzato.'});return true;}
      json(200,{counts:storeDiagnostics().counts,
        professionals:(store.professionals||[]).length,marketListings:(store.marketListings||[]).length,
        marketOrders:(store.marketOrders||[]).length,quoteRequests:(store.quoteRequests||[]).length,
        reports:(store.reportLog||[]).length,recentLogs:recentLogs.slice(0,50)});return true;
    }
    if (p === '/api/admin/backup' && req.method === 'GET') {
      if (!isAdminReq(req)) { json(401, { error: 'Accesso backup non autorizzato.' }); return true; }
      const backup = backupExport();
      logStructured('info', 'admin-backup-export', { storeVersion: backup.storeVersion });
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store',
        'content-disposition': 'attachment; filename="om-backup-' + backup.exportedAt.slice(0, 10) + '.json"',
        'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(backup)); return true;
    }
    if (p === '/api/admin/moderation' && req.method === 'GET') {
      if (!isAdminReq(req)) { json(401, { error: 'Accesso moderazione non autorizzato.' }); return true; }
      json(200, { queue: store.listings.filter(L => (L.reports || 0) > 0 || /segnalato|verifica/.test(L.moderation || ''))
        .map(L => ({ id: L.id, title: L.title, city: L.city, status: L.status, reports: L.reports || 0, moderation: L.moderation, warnings: L.warnings || [], reportReasons: (store.reportLog || []).filter(r => r.listingId === L.id && !r.kind).map(r => r.reason), createdAt: L.createdAt })),
        reportedReviews: (store.reviews || []).filter(r => (r.reports || 0) > 0 || r.moderation === 'nascosta')
          .map(r => ({ ...publicReview(r), reportReasons: (store.reportLog || []).filter(x => x.kind === 'recensione' && x.reviewId === r.id).map(x => x.reason) })),
        reportedMessages: (store.reportLog || []).filter(x => x.kind === 'messaggio')
          .map(x => ({ id: x.id, messageId: x.messageId, listingId: x.listingId, reportedUserId: x.reportedUserId, reason: x.reason, createdAt: x.createdAt })) });
      return true;
    }
    const modRev = p.match(/^\/api\/admin\/reviews\/([\w-]+)$/);
    if (modRev && req.method === 'PATCH') {
      if (!isAdminReq(req)) { json(401, { error: 'Accesso moderazione non autorizzato.' }); return true; }
      const r = (store.reviews || []).find(x => x.id === modRev[1]);
      if (!r) { json(404, { error: 'Recensione non trovata.' }); return true; }
      const b = await readBody(req);
      if (!['nascosta', 'pubblicata'].includes(b.status)) { json(400, { error: 'Stato non valido: usa nascosta o pubblicata.' }); return true; }
      r.moderation = b.status === 'nascosta' ? 'nascosta' : 'pubblicata';
      if (b.status === 'pubblicata') r.reports = 0;
      save(); json(200, { ok: true, review: publicReview(r) }); return true;
    }
    const modOne = p.match(/^\/api\/admin\/listings\/([\w-]+)$/);
    if (modOne && req.method === 'PATCH') {
      if (!isAdminReq(req)) { json(401, { error: 'Accesso moderazione non autorizzato.' }); return true; }
      const L = store.listings.find(x => x.id === modOne[1]);
      if (!L) { json(404, { error: 'Annuncio non trovato.' }); return true; }
      const b = await readBody(req);
      if (!['pubblicato', 'pausa'].includes(b.status)) { json(400, { error: 'Stato non valido.' }); return true; }
      L.status = b.status; L.moderation = b.status === 'pausa' ? 'sospeso da OM dopo verifica' : 'verificato da OM';
      notify(L.ownerId, 'moderazione', 'Annuncio ' + (b.status === 'pausa' ? 'sospeso' : 'riattivato') + ' da OM: ' + L.title, L.moderation + '.', L.id, 'app');
      save(); json(200, { ok: true, id: L.id, status: L.status, moderation: L.moderation }); return true;
    }
  } catch (e) {
    logStructured('error', 'api-error', { path: p, method: req.method, error: e.message });
    json(e.message === 'too-large' ? 413 : 400, { error: e.message === 'too-large' ? 'File troppo pesanti: riduci foto/video.' : 'Dati non validi.' });
    return true;
  }
  return false;
}

module.exports = { GEO, M14, validDataMedia, stripImageMetadata, cleanImage, purgeRetention, PRIVACY_VERSION, TERMS_VERSION, RETENTION, authContext, csrfOk, cookieSecure, isAdminReq, parseItalianAmount, PUBLISHER_TYPES, PUBLISHER_LABELS, LISTING_TTL_DAYS, MAX_PHOTOS, searchListings, similarListings, logEvent, isLiveListing, effectiveStatus, publishedAtOf, expiresAtOf, priceHistoryOf, floorNumberOf, energyClassOf, canonicalStayType, STAY_TYPES, STAY_TYPE_LABELS, publicListing, listingRating, teamAccess, publicVisit, publicInvite, TEAM_ROLES, parseIcsDates, parseCsv, parseXmlListings, QUICK_REPLIES, emailConfig, sendEmail, init, persistent: () => SB_ON && sbLoaded, persistenceError: () => sbError, handle, register, login, validateListing, validateProfile, matchReasons, runMatchesForListing, runMatchesForProfile, alertDue, AVVISI, processAlertQueue, notify, createBooking, createServiceRequest, createContact, createStructureOptIn, confirmStructureOptIn, unsubscribeStructureOptIn, publicStructureOptIn, STRUCTURE_CONSENT_VERSION, EMAIL_TEMPLATES, pickLang, SERVICES, stayQuote, stayAvailable, CANCELLATION_POLICIES, REVIEW_CATEGORIES, REVIEW_CATEGORY_LABELS, BOOKING_PENDING_HOURS, cancellationPolicyOf, cancellationTerms, cancellationOutcome, stripeStatus, emailStatus, PROFESSIONAL_CATEGORIES: ['agenzia-immobiliare','agente-immobiliare','architetto','ingegnere','avvocato','commercialista','impresa-edile','artigiano','pulizie','fotografo','trasporti','consulente','altro'], MARKET_CATEGORIES: ['arredamento','elettrodomestici','materiali-edili','attrezzi','giardino','illuminazione','servizi-casa','altro'], storeDiagnostics, backupExport, recordAnalytics, recordAnalyticsEvent, ANALYTICS_EVENTS, analyticsReport, logStructured, flushSave, save, expirePendingBookings, bookingExpiresAt, isBlocked, publicReview, hostRevenue, hostTasks, dashboardSeries, funnelFrom, toCsv, _store: () => store, _reset: () => { store = emptyStore(); baseVersion = 0; saveConflict = null; lastSaveError = ''; }, _recentLogs: () => recentLogs };
