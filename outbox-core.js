'use strict';
/* OMHOME outbox avvisi — modulo ISOLATO, non collegato ad app.js/server.js.
   Scopo: preparare il canale sicuro sito -> n8n senza esporre n8n.
   Modello: polling in USCITA da n8n (workflow gateway resta INATTIVO)
   verso un futuro endpoint sito autenticato HMAC; nessun webhook in
   ingresso a n8n, nessun segreto in questo file (solo env lato server:
   OM_OUTBOX_SECRET, da impostare su Render e in credenziale n8n solo
   dopo OK specifico di Paolo). Finche' non e' collegato e il segreto
   non e' impostato, questo modulo non invia nulla e non e' raggiungibile.
   GDPR/minimizzazione: evento con soli campi whitelist, niente corpo
   messaggi, niente nome/telefono; email destinatario solo nella
   risposta firmata HTTPS al polling, mai nei log. */
const crypto = require('crypto');

const TYPES = ['nuovo-immobile', 'ribasso', 'risposta'];
const MAX_AGE_MS = 5 * 60 * 1000; // finestra anti-replay firma
const EVENT_TTL_MS = 7 * 24 * 3600 * 1000; // scadenza evento non consumato
const MAX_ATTEMPTS = 5;

function sign(secret, timestamp, method, path, body) {
  const payload = [timestamp, String(method || 'GET').toUpperCase(), path, body || ''].join('\n');
  return crypto.createHmac('sha256', String(secret)).update(payload).digest('hex');
}

function verify(secret, timestamp, method, path, body, signature, now) {
  if (!secret || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs((now || Date.now()) - ts) > MAX_AGE_MS) return false;
  const expected = sign(secret, timestamp, method, path, body);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* Whitelist evento: ritorna null se non valido. Consenso obbligatorio
   per nuovi/ribassi (ricerca salvata); risposta = transazionale verso
   il solo partecipante, base = richiesta dell'utente. */
function sanitizeEvent(e, now) {
  if (!e || typeof e !== 'object') return null;
  const eventId = String(e.eventId || '');
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(eventId)) return null;
  if (!TYPES.includes(e.type)) return null;
  const email = String(e.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  if (email === 'info@omhome.it') return null; // anti-loop
  if (e.type !== 'risposta' && e.consent !== true) return null;
  const createdAt = Number(e.createdAt) || (now || Date.now());
  if ((now || Date.now()) - createdAt > EVENT_TTL_MS) return null;
  const clean = (v, max) => String(v == null ? '' : v).slice(0, max || 120);
  return {
    eventId,
    type: e.type,
    email,
    listingId: clean(e.listingId, 80) || null,
    conversationId: clean(e.conversationId, 80) || null,
    title: clean(e.title, 160),
    url: /^https:\/\/omhome\.it\//.test(String(e.url || '')) ? clean(e.url, 300) : 'https://omhome.it/#account',
    consent: e.type === 'risposta' ? 'transazionale' : true,
    createdAt,
    attempts: Math.min(Math.max(Number(e.attempts) || 0, 0), MAX_ATTEMPTS),
    status: ['pending', 'acked', 'dead'].includes(e.status) ? e.status : 'pending',
  };
}

/* Dedupe persistente per eventId: acked/dead non rientrano mai. */
function enqueue(list, event, now) {
  const ev = sanitizeEvent(event, now);
  if (!ev) return { list, added: false, reason: 'invalid' };
  if ((list || []).some(x => x.eventId === ev.eventId)) return { list, added: false, reason: 'duplicate' };
  return { list: (list || []).concat([ev]), added: true, event: ev };
}

/* Polling: max N pending non scaduti, ordine FIFO. */
function poll(list, limit, now) {
  const t = now || Date.now();
  return (list || [])
    .filter(x => x.status === 'pending' && t - x.createdAt <= EVENT_TTL_MS && x.attempts < MAX_ATTEMPTS)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, Math.min(Math.max(Number(limit) || 20, 1), 50));
}

/* Ack idempotente: ri-ack dello stesso eventId non cambia nulla. */
function ack(list, eventIds) {
  const ids = new Set((eventIds || []).map(String));
  let changed = 0;
  const next = (list || []).map(x => {
    if (ids.has(x.eventId) && x.status === 'pending') { changed++; return Object.assign({}, x, { status: 'acked' }); }
    return x;
  });
  return { list: next, changed };
}

/* Retry con tetto: oltre MAX_ATTEMPTS -> dead (mai invii infiniti). */
function fail(list, eventId) {
  return (list || []).map(x => {
    if (x.eventId !== eventId || x.status !== 'pending') return x;
    const attempts = x.attempts + 1;
    return Object.assign({}, x, { attempts, status: attempts >= MAX_ATTEMPTS ? 'dead' : 'pending' });
  });
}

/* Retention: acked/dead/scaduti rimossi; pending validi conservati. */
function prune(list, now) {
  const t = now || Date.now();
  return (list || []).filter(x => x.status === 'pending' && t - x.createdAt <= EVENT_TTL_MS);
}

module.exports = { TYPES, MAX_AGE_MS, EVENT_TTL_MS, MAX_ATTEMPTS, sign, verify, sanitizeEvent, enqueue, poll, ack, fail, prune };
