const fs = require('fs');
const assert = require('assert');
const APP = require('./app.js');
const read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const index = read('index.html');
const omapp = read('om-app.js');
const server = read('server.js');
const workflow = read('.github/workflows/guardia-omhome.yml');

assert(workflow.includes('name: Guardia OMHOME'));
assert(workflow.includes('workflow_dispatch:'));
assert(index.includes('id="pbCin"'));
assert(omapp.includes("$('pbCin').required = cinRequired"));
assert(omapp.includes('CIN obbligatorio'));
assert(omapp.includes("(L.cin ? '<p class=\"src\">CIN: '"));
assert(server.includes("L.cin?'<p><b>CIN:</b> '+hesc(L.cin)+'</p>'"));

const base = {
  operation: 'soggiorno', stayType: 'bnb', title: 'B&B prova CIN OMHOME',
  description: 'Struttura di prova isolata per verificare il campo CIN obbligatorio.',
  price: 90, currency: 'EUR', city: 'Roma', country: 'Italia', maxGuests: 4,
  truthful: true, privacyRead: true, marketingConsent: false, consent: true, status: 'pubblicato'
};
const host = { id: 'host-test', name: 'Host Test', role: 'host' };
assert(/CIN/.test(APP.validateListing(base, host).error || ''));
const ok = APP.validateListing({ ...base, cin: 'IT058091C1TEST123' }, host);
assert(!ok.error, ok.error);
assert.strictEqual(ok.listing.cin, 'IT058091C1TEST123');
console.log('test-guardia-cin: OK');
