'use strict';
// A7 sicurezza 2027-01-02: niente log IP login, pepper analytics dedicato,
// cookie Secure in produzione, .gitignore segreti, workflow permissions+pin SHA.
const assert = require('assert');
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/app.js', 'utf8');
assert(!src.includes('loginIpLogged'), 'log IP temporaneo rimosso');
assert(!src.includes('cf-connecting-ip='), 'nessun log cf-connecting-ip');
assert(!src.includes('om-analytics-local'), 'nessun fallback pepper noto');
assert(src.includes('OM_ANALYTICS_PEPPER'), 'pepper dedicato da env');
assert(!/pepper\s*=\s*process\.env\.OM_ADMIN_TOKEN/.test(src), 'pepper non riusa token admin');
const APP = require('./app.js');
assert.equal(APP.cookieSecure({ headers: { host: 'omhome.it' } }), true, 'Secure su host produzione senza NODE_ENV');
assert.equal(APP.cookieSecure({ headers: { host: 'localhost:3000' } }), false, 'niente Secure su localhost dev');
assert.equal(APP.cookieSecure({ headers: { host: '127.0.0.1:3000' } }), false, 'niente Secure su 127.0.0.1 dev');
assert.equal(APP.cookieSecure({ headers: { host: 'localhost', 'x-forwarded-proto': 'https' } }), true, 'Secure se https');
APP._reset();
const req = { headers: { 'x-forwarded-for': '203.0.113.9', 'user-agent': 'Mozilla/5.0', 'cf-ipcountry': 'IT' }, socket: {} };
assert.equal(APP.recordAnalytics(req, { page: '/', language: 'it-IT', width: 390 }).recorded, true);
assert(!JSON.stringify(APP._store().analytics).includes('203.0.113.9'), 'IP non in chiaro analytics');
const gi = fs.readFileSync(__dirname + '/.gitignore', 'utf8');
for (const p of ['.env', '*.env', 'secrets/', '*.pem', '*.key']) assert(gi.includes(p), '.gitignore contiene ' + p);
for (const f of ['.github/workflows/omhome-mcp-test.yml', '.github/workflows/puglia-seo.yml']) {
  const y = fs.readFileSync(__dirname + '/' + f, 'utf8');
  assert(/permissions:\s*\n\s+contents: read/.test(y), f + ' permissions contents:read');
  assert(/actions\/checkout@[0-9a-f]{40}/.test(y), f + ' checkout pinnato SHA');
  assert(!/actions\/checkout@v\d/.test(y), f + ' niente pin per tag');
}
console.log('sicurezza-a7 OK');
