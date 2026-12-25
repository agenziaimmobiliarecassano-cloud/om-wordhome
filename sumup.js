'use strict';
// SumUp TEST (sandbox) — nessun dato carta sul server: Hosted Checkout SumUp.
// Chiavi SOLO da env: SUMUP_API_KEY, SUMUP_MERCHANT_CODE, SUMUP_MODE=test
const PRICES = { evidenza: { amount: Number(process.env.OM_PRICE_EVIDENZA || 9.90), label: 'Annuncio in evidenza 30 giorni' },
  abbonamento: { amount: Number(process.env.OM_PRICE_ABBONAMENTO || 19.90), label: 'Abbonamento operatore mensile' } };
const VAT = 0.22;
function config() { return { mode: process.env.SUMUP_MODE || 'test', configured: !!(process.env.SUMUP_API_KEY && process.env.SUMUP_MERCHANT_CODE), merchant: process.env.SUMUP_MERCHANT_CODE || '' }; }
function quote(product, user) {
  const p = PRICES[product]; if (!p) return null;
  const freeUntil = user && user.freeUntil ? new Date(user.freeUntil) : null;
  const free = freeUntil && freeUntil > new Date();
  const gross = free ? 0 : p.amount;
  return { product, label: p.label, gross, vatIncluded: true, vatRate: VAT, net: +(gross / (1 + VAT)).toFixed(2), vat: +(gross - gross / (1 + VAT)).toFixed(2),
    free, freeUntil: freeUntil ? freeUntil.toISOString() : null,
    terms: 'Prezzo IVA inclusa. Abbonamento: rinnovo mensile, disdetta in qualsiasi momento con effetto a fine periodo pagato. Recesso entro 14 giorni se servizio non iniziato. Primi operatori: 6 mesi gratuiti, nessun addebito nel periodo gratuito.' };
}
async function createCheckout(product, user, ref, fetchFn) {
  const q = quote(product, user); if (!q) throw new Error('prodotto non valido');
  if (q.free) return { free: true, quote: q, activated: true };
  const c = config(); if (!c.configured) return { configured: false, quote: q, error: 'SumUp TEST non configurato (env mancanti)' };
  const f = fetchFn || fetch;
  const r = await f('https://api.sumup.com/v0.1/checkouts', { method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.SUMUP_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ checkout_reference: ref, amount: q.gross, currency: 'EUR', merchant_code: c.merchant,
      description: q.label, hosted_checkout: { enabled: true } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { configured: true, quote: q, error: 'SumUp ' + r.status, detail: j };
  return { configured: true, quote: q, checkoutId: j.id, hostedUrl: j.hosted_checkout_url || null, status: j.status };
}
// Verifica server-side + idempotenza: attiva una sola volta per checkoutId
const activated = new Set();
async function verifyAndActivate(checkoutId, fetchFn) {
  if (activated.has(checkoutId)) return { activated: true, duplicate: true };
  const c = config(); if (!c.configured) return { activated: false, error: 'non configurato' };
  const f = fetchFn || fetch;
  const r = await f('https://api.sumup.com/v0.1/checkouts/' + encodeURIComponent(checkoutId),
    { headers: { Authorization: 'Bearer ' + process.env.SUMUP_API_KEY } });
  const j = await r.json().catch(() => ({}));
  if (r.ok && j.status === 'PAID') { activated.add(checkoutId); return { activated: true, status: j.status }; }
  return { activated: false, status: j.status || r.status };
}
module.exports = { PRICES, config, quote, createCheckout, verifyAndActivate, _activated: activated };
