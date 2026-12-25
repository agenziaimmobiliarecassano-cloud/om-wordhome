'use strict';
const assert = require('assert');
process.env.SUMUP_API_KEY = 'test-key'; process.env.SUMUP_MERCHANT_CODE = 'MTEST';
const S = require('./sumup');
// 6 mesi gratis
const freeUser = { freeUntil: new Date(Date.now() + 864e5 * 30).toISOString() };
assert.strictEqual(S.quote('evidenza', freeUser).gross, 0);
assert.ok(S.quote('abbonamento', {}).terms.includes('disdetta'));
// checkout riuscito (mock)
const okFetch = async () => ({ ok: true, status: 201, json: async () => ({ id: 'chk1', status: 'PENDING', hosted_checkout_url: 'https://sumup.test/pay' }) });
(async () => {
  const c = await S.createCheckout('evidenza', {}, 'ref1', okFetch);
  assert.strictEqual(c.hostedUrl, 'https://sumup.test/pay');
  // rifiutato
  const badFetch = async () => ({ ok: false, status: 422, json: async () => ({}) });
  assert.ok((await S.createCheckout('evidenza', {}, 'ref2', badFetch)).error);
  // annullato/non pagato: non attiva
  const pendFetch = async () => ({ ok: true, status: 200, json: async () => ({ status: 'PENDING' }) });
  assert.strictEqual((await S.verifyAndActivate('chkX', pendFetch)).activated, false);
  // pagato: attiva una sola volta
  const paidFetch = async () => ({ ok: true, status: 200, json: async () => ({ status: 'PAID' }) });
  assert.strictEqual((await S.verifyAndActivate('chk1', paidFetch)).activated, true);
  assert.strictEqual((await S.verifyAndActivate('chk1', paidFetch)).duplicate, true);
  console.log('test-sumup PASS (riuscito/rifiutato/annullato/idempotenza; rimborso NON VERIFICATO senza sandbox)');
})();
