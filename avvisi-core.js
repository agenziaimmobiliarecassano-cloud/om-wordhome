// OMHOME avvisi immobiliari — logica pura isolata (nessuna dipendenza, nessun I/O).
// Usata da app.js: ricerche salvate, matching, ribassi, preferenze, coda notifiche
// con ID evento univoco, dedupe, retry con backoff, anti-raffica e riepilogo.
// Il mittente email e' iniettato da app.js (sendEmail esistente): qui nessun invio.
'use strict';
const crypto = require('crypto');

const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const str = (v, max) => (v == null ? '' : String(v)).trim().slice(0, max || 300);
const numOrNull = (v, min, max) => { const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n >= min && n <= max && n !== 0 ? n : null; };
const intOrNull = (v, min, max) => { const n = numOrNull(v, min, max); return n == null ? null : Math.round(n); };

const COUNTRY_ALIASES = { italia: 'italia', italy: 'italia', it: 'italia', spagna: 'spagna', spain: 'spagna', es: 'spagna', francia: 'francia', france: 'francia', fr: 'francia', germania: 'germania', germany: 'germania', de: 'germania', 'regno unito': 'regno unito', 'united kingdom': 'regno unito', uk: 'regno unito', gb: 'regno unito', 'stati uniti': 'stati uniti', usa: 'stati uniti', us: 'stati uniti', emirati: 'emirati arabi uniti', uae: 'emirati arabi uniti', 'emirati arabi uniti': 'emirati arabi uniti' };
const countryKey = c => COUNTRY_ALIASES[norm(c)] || norm(c);

const FREQUENCIES = ['subito', 'giornaliera', 'settimanale'];
const freqMs = f => f === 'giornaliera' ? 86400000 : f === 'settimanale' ? 7 * 86400000 : 0;

// Preferenze separate per tipo di avviso. Default: in-app sempre (servizio richiesto
// dall'utente con la scheda/consenso), email solo dove gia' prevista dal canale scelto.
function defaultPrefs() {
  return {
    newListings: { inApp: true, email: false },
    priceDrops: { inApp: true, email: false },
    messageReplies: { inApp: true, email: true },
    digest: 'subito', // subito | giornaliera | settimanale (riepilogo email)
  };
}
function sanitizePrefs(input, base) {
  const out = defaultPrefs();
  const src = (input && typeof input === 'object') ? input : {};
  const prev = (base && typeof base === 'object') ? base : {};
  for (const k of ['newListings', 'priceDrops', 'messageReplies']) {
    const p = (prev[k] && typeof prev[k] === 'object') ? prev[k] : out[k];
    out[k] = { inApp: p.inApp !== false, email: p.email === true };
    if (src[k] && typeof src[k] === 'object') {
      if (typeof src[k].inApp === 'boolean') out[k].inApp = src[k].inApp;
      if (typeof src[k].email === 'boolean') out[k].email = src[k].email;
    }
  }
  out.digest = FREQUENCIES.includes(src.digest) ? src.digest : (FREQUENCIES.includes(prev.digest) ? prev.digest : 'subito');
  return out;
}
const KIND_PREF = { match: 'newListings', 'match-price-drop': 'priceDrops', messaggio: 'messageReplies' };

// Ricerca salvata normalizzata. Richiede almeno citta' o paese (localita' ampia ok).
function normalizeSavedSearch(b, userId, makeId, nowIso) {
  b = b || {};
  const P = {
    id: makeId('ric'), userId,
    name: str(b.name, 80),
    operation: ['vendita', 'affitto', 'soggiorno'].includes(b.operation) ? b.operation : 'vendita',
    city: str(b.city, 80), zone: str(b.zone, 80), country: str(b.country, 60),
    type: str(b.type, 40),
    budgetMin: numOrNull(b.budgetMin, 1, 1e10), budgetMax: numOrNull(b.budgetMax, 1, 1e10),
    sqmMin: intOrNull(b.sqmMin, 5, 100000), sqmMax: intOrNull(b.sqmMax, 5, 100000),
    roomsMin: intOrNull(b.roomsMin, 1, 100), roomsMax: intOrNull(b.roomsMax, 1, 100),
    bathroomsMin: intOrNull(b.bathroomsMin, 1, 100),
    freeText: str(b.freeText, 500),
    features: Array.isArray(b.features) ? b.features.map(f => str(f, 40)).filter(Boolean).slice(0, 20) : [],
    frequency: FREQUENCIES.includes(b.frequency) ? b.frequency : 'subito',
    channel: ['app', 'email', 'whatsapp'].includes(b.channel) ? b.channel : 'app',
    alerts: {
      newListings: !(b.alerts && b.alerts.newListings === false),
      priceDrops: !(b.alerts && b.alerts.priceDrops === false),
    },
    active: true, createdAt: nowIso, lastAlertAt: null, pendingAlerts: 0,
  };
  if (!P.city && !P.country) return { error: 'Nella ricerca salvata indica almeno la città o il paese.' };
  if (P.budgetMin && P.budgetMax && P.budgetMin > P.budgetMax) return { error: 'Prezzo minimo maggiore del prezzo massimo.' };
  if (P.sqmMin && P.sqmMax && P.sqmMin > P.sqmMax) return { error: 'Superficie minima maggiore della massima.' };
  if (b.consent !== true) return { error: 'Serve il consenso per ricevere gli avvisi.' };
  if (!P.name) P.name = [P.city || P.country, P.operation].filter(Boolean).join(' · ');
  return { profile: P };
}

// Matching: ritorna motivi (array) o null. Dato filtrato non dichiarato = escluso.
function matchSavedSearch(P, L, canonicalStayType) {
  if (!P || !L || P.operation !== L.operation) return null;
  const r = [];
  if (P.country) {
    if (!L.country || countryKey(P.country) !== countryKey(L.country)) return null;
    r.push('paese ' + L.country);
  }
  if (P.city) {
    if (norm(P.city) !== norm(L.city)) return null;
    r.push('città ' + L.city);
  }
  if (P.zone) {
    if (!norm(L.zone).includes(norm(P.zone)) && !norm((L.address || '') + ' ' + (L.description || '')).includes(norm(P.zone))) return null;
    r.push('zona ' + P.zone);
  }
  if (P.type) {
    const pStay = canonicalStayType ? canonicalStayType(P.type) : '';
    const lStay = L.stayType || (canonicalStayType ? canonicalStayType(L.type) : '');
    if (L.operation === 'soggiorno' && pStay && lStay) { if (pStay !== lStay) return null; }
    else if (norm(P.type) !== norm(L.type)) return null;
    r.push('tipo ' + P.type);
  }
  if (P.budgetMax && !(L.price > 0 && L.price <= P.budgetMax)) return null;
  if (P.budgetMin && !(L.price >= P.budgetMin)) return null;
  if (P.budgetMax) r.push('nel budget');
  if (P.sqmMin && !(L.sqm >= P.sqmMin)) return null;
  if (P.sqmMax && !(L.sqm > 0 && L.sqm <= P.sqmMax)) return null;
  if (P.roomsMin && !(L.rooms >= P.roomsMin)) return null;
  if (P.roomsMax && !(L.rooms > 0 && L.rooms <= P.roomsMax)) return null;
  if (P.bathroomsMin && !(L.bathrooms >= P.bathroomsMin)) return null;
  if (P.features && P.features.length) {
    const hay = norm((L.title || '') + ' ' + (L.description || '') + ' ' + ((L.features || []).join(' ')));
    const hit = P.features.filter(f => hay.includes(norm(f)));
    if (!hit.length) return null;
    r.push(hit.join(', '));
  }
  return r;
}

// ID evento deterministico: stesso evento rigenerato = stesso ID = dedupe stabile
// anche se la notifica viene eliminata dall'utente (registro eventi separato).
function eventId(parts) {
  return 'evt_' + crypto.createHash('sha256').update(parts.map(x => String(x == null ? '' : x)).join('|')).digest('hex').slice(0, 32);
}

// Ribasso dallo storico prezzi: ultimo cambio distinto verso il basso.
function priceDropOf(L) {
  const h = Array.isArray(L && L.priceHistory) ? L.priceHistory.filter(x => x && x.price > 0) : [];
  if (h.length < 2) return null;
  const last = h[h.length - 1], prev = h[h.length - 2];
  if (last.currency && prev.currency && last.currency !== prev.currency) return null;
  if (!(last.price < prev.price)) return null;
  return { from: prev.price, to: last.price, currency: last.currency || L.currency || 'EUR', at: last.at || null };
}

// ---- Coda notifiche (email) dentro lo store esistente: nessun servizio nuovo ----
const MAX_ATTEMPTS = 5;
const MAX_EMAIL_PER_USER_HOUR = 20; // anti-raffica
const backoffMs = attempt => Math.min(3600000, 60000 * Math.pow(2, Math.max(0, attempt - 1))); // 1m,2m,4m,8m,16m

function ensureQueues(store) {
  if (!Array.isArray(store.notificationQueue)) store.notificationQueue = [];
  if (!Array.isArray(store.alertEvents)) store.alertEvents = [];
  return store;
}
// Registra evento: false se gia' visto (dedupe). Registro cap 5000 (FIFO).
function recordEvent(store, evtId, meta, nowIso) {
  ensureQueues(store);
  if (store.alertEvents.some(e => e.id === evtId)) return false;
  store.alertEvents.unshift({ id: evtId, ...(meta || {}), at: nowIso });
  if (store.alertEvents.length > 5000) store.alertEvents.length = 5000;
  return true;
}
// Accoda email: dedupe per eventId+canale; deliverAfter per riepilogo/frequenza.
function enqueueEmail(store, job, nowMs) {
  ensureQueues(store);
  const key = job.eventId + '|email';
  const existing = store.notificationQueue.find(j => j.dedupeKey === key);
  if (existing) return { job: existing, created: false };
  const j = {
    id: 'job_' + crypto.randomBytes(9).toString('hex'),
    dedupeKey: key, eventId: job.eventId, userId: job.userId, to: job.to,
    subject: str(job.subject, 200), text: str(job.text, 4000),
    kind: job.kind || '', notificationId: job.notificationId || '',
    status: 'queued', attempts: 0, lastError: '',
    createdAt: new Date(nowMs).toISOString(),
    deliverAfter: new Date(Math.max(nowMs, job.deliverAfterMs || 0)).toISOString(),
    nextRetryAt: null, sentAt: null,
  };
  store.notificationQueue.unshift(j);
  if (store.notificationQueue.length > 5000) {
    // conserva queued/failed recenti; taglia solo i sent piu' vecchi
    const keep = store.notificationQueue.filter(x => x.status !== 'sent');
    const sent = store.notificationQueue.filter(x => x.status === 'sent').slice(0, Math.max(0, 5000 - keep.length));
    store.notificationQueue = keep.concat(sent);
  }
  return { job: j, created: true };
}

// Processa la coda con mittente iniettato: send(to,subject,text)->{sent,configured}.
// Riepilogo: job con stessa frequenza digest maturati insieme -> una sola email.
// Anti-loop: mai a se stessi (controllato a monte), cap orario, max tentativi.
async function processQueue(store, opts) {
  ensureQueues(store);
  const nowMs = opts.nowMs, send = opts.send;
  const summary = { sent: 0, failed: 0, deferred: 0, inAppOnly: 0, digests: 0 };
  const due = store.notificationQueue.filter(j =>
    (j.status === 'queued' || j.status === 'retry') &&
    Date.parse(j.deliverAfter) <= nowMs &&
    (!j.nextRetryAt || Date.parse(j.nextRetryAt) <= nowMs));
  // raggruppa per utente: oltre 1 job maturo = riepilogo unico
  const byUser = {};
  for (const j of due) (byUser[j.userId] = byUser[j.userId] || []).push(j);
  for (const userId of Object.keys(byUser)) {
    const jobs = byUser[userId];
    const sentLastHour = store.notificationQueue.filter(j => j.userId === userId && j.sentAt && nowMs - Date.parse(j.sentAt) < 3600000).length;
    if (sentLastHour >= MAX_EMAIL_PER_USER_HOUR) {
      for (const j of jobs) { j.nextRetryAt = new Date(nowMs + 3600000).toISOString(); summary.deferred++; }
      continue;
    }
    const isDigest = jobs.length > 1;
    const subject = isDigest ? 'OMHOME.IT: ' + jobs.length + ' avvisi per te' : jobs[0].subject;
    const text = isDigest
      ? jobs.slice(0, 20).map(j => '• ' + j.subject + '\n' + j.text).join('\n\n') + (jobs.length > 20 ? '\n\n…e altri ' + (jobs.length - 20) + ' avvisi nella tua area OMHOME.IT.' : '')
      : jobs[0].text;
    let r;
    try { r = await send(jobs[0].to, subject, text); } catch (e) { r = { sent: false, configured: true, error: e && e.message }; }
    for (const j of jobs) {
      j.attempts++;
      if (r && r.sent) { j.status = 'sent'; j.sentAt = new Date(nowMs).toISOString(); j.lastError = ''; summary.sent++; }
      else if (r && r.configured === false) { j.status = 'in-app-only'; j.lastError = 'servizio email non attivo'; summary.inAppOnly++; }
      else if (j.attempts >= MAX_ATTEMPTS) { j.status = 'failed'; j.lastError = str(r && (r.error || r.message), 200) || 'invio non riuscito'; summary.failed++; }
      else { j.status = 'retry'; j.nextRetryAt = new Date(nowMs + backoffMs(j.attempts)).toISOString(); j.lastError = str(r && (r.error || r.message), 200) || 'invio non riuscito'; summary.deferred++; }
    }
    if (isDigest && r && r.sent) summary.digests++;
  }
  return summary;
}

// Vista pubblica notifica: niente mailto/wa con dati personali, link scheda/conversazione.
function publicNotification(n) {
  return {
    id: n.id, kind: n.kind, title: n.title, message: n.message,
    listingId: n.listingId || '', profileId: n.profileId || '',
    conversationId: n.conversationId || '', messageId: n.messageId || '',
    link: n.link || (n.listingId ? '/annuncio/' + n.listingId : '/#account'),
    priceAtAlert: n.priceAtAlert || null,
    read: !!n.read, createdAt: n.createdAt, delivery: n.delivery || 'in-app',
    eventId: n.eventId || '',
  };
}

module.exports = {
  norm, countryKey, FREQUENCIES, freqMs, defaultPrefs, sanitizePrefs, KIND_PREF,
  normalizeSavedSearch, matchSavedSearch, eventId, priceDropOf,
  ensureQueues, recordEvent, enqueueEmail, processQueue, publicNotification,
  MAX_ATTEMPTS, MAX_EMAIL_PER_USER_HOUR, backoffMs,
};
