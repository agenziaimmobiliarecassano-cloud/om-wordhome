// Test isolati avvisi OMHOME: solo logica nostra (avvisi-core), nessun invio reale,
// nessun annuncio in produzione. Eseguire: node test-avvisi.js
'use strict';
const assert = require('assert');
const A = require('./avvisi-core');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS', name); };
const id = p => p + '_test' + (++n);
const L = { id: 'ann1', operation: 'vendita', city: 'Molfetta', zone: 'Centro', country: 'Italia', type: 'Appartamento', price: 180000, currency: 'EUR', sqm: 90, rooms: 4, bathrooms: 2, title: 'Trilocale centro', description: 'con terrazzo', features: ['terrazzo'], ownerId: 'owner1', priceHistory: [{ price: 200000, currency: 'EUR', at: '2026-12-01' }, { price: 180000, currency: 'EUR', at: '2026-12-31' }] };

ok('ricerca salvata completa + nome auto', () => {
  const r = A.normalizeSavedSearch({ operation: 'vendita', city: 'Molfetta', country: 'Italia', type: 'Appartamento', budgetMin: '100.000', budgetMax: 250000, sqmMin: 70, sqmMax: 120, roomsMin: 3, features: ['terrazzo'], consent: true }, 'u1', id, '2026-12-31T00:00:00Z');
  assert(!r.error); assert.strictEqual(r.profile.budgetMin, 100000); assert.strictEqual(r.profile.sqmMax, 120);
  assert(A.matchSavedSearch(r.profile, L));
});
ok('paese senza citta ok; senza localita errore; consenso obbligatorio', () => {
  assert(!A.normalizeSavedSearch({ country: 'Italy', consent: true }, 'u1', id, '').error);
  assert(A.normalizeSavedSearch({ consent: true }, 'u1', id, '').error);
  assert(A.normalizeSavedSearch({ city: 'Roma' }, 'u1', id, '').error);
  assert(A.normalizeSavedSearch({ city: 'Roma', budgetMin: 300, budgetMax: 200, consent: true }, 'u1', id, '').error);
});
ok('matching: paese diverso escluso (alias IT), sqmMax, prezzo, tipo', () => {
  const base = A.normalizeSavedSearch({ city: 'Molfetta', country: 'IT', consent: true }, 'u1', id, '').profile;
  assert(A.matchSavedSearch(base, L));
  assert.strictEqual(A.matchSavedSearch(base, { ...L, country: 'Spagna' }), null);
  assert.strictEqual(A.matchSavedSearch({ ...base, sqmMax: 80 }, L), null);
  assert.strictEqual(A.matchSavedSearch({ ...base, budgetMax: 100000 }, L), null);
  assert.strictEqual(A.matchSavedSearch({ ...base, operation: 'affitto' }, L), null);
  assert.strictEqual(A.matchSavedSearch({ ...base, sqmMin: 200 }, L), null);
});
ok('ribasso da storico + dedupe evento stabile', () => {
  const d = A.priceDropOf(L); assert.strictEqual(d.from, 200000); assert.strictEqual(d.to, 180000);
  assert.strictEqual(A.priceDropOf({ ...L, priceHistory: [{ price: 1 }, { price: 2 }] }), null);
  const store = {}; const e = A.eventId(['u1', 'match-price-drop', 'ric1', 'ann1', 200000, 180000]);
  assert.strictEqual(A.recordEvent(store, e, {}, 't'), true);
  assert.strictEqual(A.recordEvent(store, e, {}, 't'), false); // doppione bloccato anche dopo elimina notifica
});
ok('preferenze separate sanificate', () => {
  const p = A.sanitizePrefs({ priceDrops: { email: true }, messageReplies: { inApp: false }, digest: 'giornaliera', hack: 1 });
  assert.strictEqual(p.priceDrops.email, true); assert.strictEqual(p.messageReplies.inApp, false);
  assert.strictEqual(p.newListings.inApp, true); assert.strictEqual(p.digest, 'giornaliera');
  assert.strictEqual(A.sanitizePrefs({ digest: 'x' }).digest, 'subito');
});
ok('coda: dedupe, invio finto, stato sent', async () => {});
(async () => {
  const store = {}; const t0 = Date.parse('2026-12-31T10:00:00Z');
  const j1 = A.enqueueEmail(store, { eventId: 'e1', userId: 'u1', to: 'a@example.test', subject: 'S', text: 'T' }, t0);
  const j2 = A.enqueueEmail(store, { eventId: 'e1', userId: 'u1', to: 'a@example.test', subject: 'S', text: 'T' }, t0);
  assert(j1.created && !j2.created && store.notificationQueue.length === 1);
  let calls = 0;
  const s = await A.processQueue(store, { nowMs: t0, send: async () => { calls++; return { sent: true, configured: true }; } });
  assert.strictEqual(calls, 1); assert.strictEqual(s.sent, 1); assert.strictEqual(store.notificationQueue[0].status, 'sent');
  console.log('PASS coda dedupe+sent');

  // retry con backoff poi failed dopo MAX_ATTEMPTS
  const st2 = {}; A.enqueueEmail(st2, { eventId: 'e2', userId: 'u2', to: 'b@example.test', subject: 'S', text: 'T' }, t0);
  let t = t0;
  for (let i = 0; i < A.MAX_ATTEMPTS; i++) { await A.processQueue(st2, { nowMs: t, send: async () => ({ sent: false, configured: true, error: 'smtp giu' }) }); t += 3600000; }
  assert.strictEqual(st2.notificationQueue[0].status, 'failed'); assert.strictEqual(st2.notificationQueue[0].attempts, A.MAX_ATTEMPTS);
  console.log('PASS coda retry->failed');

  // email non configurata: in-app-only, nessun loop
  const st3 = {}; A.enqueueEmail(st3, { eventId: 'e3', userId: 'u3', to: 'c@example.test', subject: 'S', text: 'T' }, t0);
  await A.processQueue(st3, { nowMs: t0, send: async () => ({ sent: false, configured: false }) });
  assert.strictEqual(st3.notificationQueue[0].status, 'in-app-only');
  console.log('PASS coda in-app-only');

  // riepilogo: 3 job maturi stesso utente = 1 email; deliverAfter futuro non parte
  const st4 = {};
  for (let i = 0; i < 3; i++) A.enqueueEmail(st4, { eventId: 'd' + i, userId: 'u4', to: 'd@example.test', subject: 'Avviso ' + i, text: 'x' }, t0);
  A.enqueueEmail(st4, { eventId: 'future', userId: 'u4', to: 'd@example.test', subject: 'Futuro', text: 'x', deliverAfterMs: t0 + 86400000 }, t0);
  let sentMail = null;
  const s4 = await A.processQueue(st4, { nowMs: t0, send: async (to, subj, text) => { sentMail = { subj, text }; return { sent: true, configured: true }; } });
  assert.strictEqual(s4.digests, 1); assert(/3 avvisi/.test(sentMail.subj));
  assert.strictEqual(st4.notificationQueue.find(j => j.eventId === 'future').status, 'queued');
  console.log('PASS riepilogo digest + deliverAfter');

  // anti-raffica: cap orario raggiunto -> defer
  const st5 = { notificationQueue: [], alertEvents: [] };
  for (let i = 0; i < A.MAX_EMAIL_PER_USER_HOUR; i++) st5.notificationQueue.push({ id: 'j' + i, dedupeKey: 'k' + i, eventId: 'k' + i, userId: 'u5', to: 'e@example.test', subject: 's', text: 't', status: 'sent', attempts: 1, sentAt: new Date(t0).toISOString(), deliverAfter: new Date(t0).toISOString() });
  A.enqueueEmail(st5, { eventId: 'over', userId: 'u5', to: 'e@example.test', subject: 's', text: 't' }, t0);
  const s5 = await A.processQueue(st5, { nowMs: t0 + 1000, send: async () => ({ sent: true, configured: true }) });
  assert.strictEqual(s5.deferred, 1); assert.strictEqual(s5.sent, 0);
  console.log('PASS anti-raffica cap orario');

  // vista pubblica: niente mailto/wa, link conversazione
  const pub = A.publicNotification({ id: 'n1', kind: 'messaggio', title: 't', message: 'm', listingId: 'ann1', conversationId: 'ann1__u9', link: '/#account', mailLink: 'mailto:x@y', waLink: 'https://wa.me/123', read: false, createdAt: 't' });
  assert(!('mailLink' in pub) && !('waLink' in pub)); assert.strictEqual(pub.conversationId, 'ann1__u9');
  console.log('PASS publicNotification privacy');
  console.log('TUTTI I TEST PASS');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
