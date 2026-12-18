'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const B = require('./build-source-chunks');
const R = require('./portal-registry');
const SM = require('./source-manager');

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'portal-registry', 'manifest.json'), 'utf8'));
assert.strictEqual(manifest.count, 12707);
assert.strictEqual(manifest.parts.length, 6);
for (const part of manifest.parts) {
  const size = fs.statSync(path.join(__dirname, 'data', 'portal-registry', part.file)).size;
  assert(size <= 110000, part.file + ' troppo grande per push a pezzi: ' + size);
}
const { registry } = B.readChunks(__dirname);
assert.strictEqual(registry.portals.length, 12707);
assert.strictEqual(new Set(registry.portals.map(p => p.domain.toLowerCase())).size, 12707);
assert.strictEqual(JSON.stringify(registry.portals), JSON.stringify(R.PORTALS));
assert.strictEqual(R.registryStats().storage, 'gzip-base64-chunks');
assert.strictEqual(R.registryStats().total, 12707);
assert.strictEqual(R.registryStats().enabled, 1366);
assert.strictEqual(R.registryStats().disabled, 11341);
// Export completo dal registro caricato dai chunk, senza file enormi nel repo.
assert.strictEqual(SM.exportCsv(R.PORTALS).trim().split('\n').length, 12708);
assert.strictEqual(JSON.parse(SM.exportJson(R.PORTALS)).length, 12707);
// Puntatori piccoli: nessun file catalogo enorme da caricare su GitHub.
for (const f of ['portal-registry.json', 'source-catalog.csv', 'source-catalog.json']) {
  const size = fs.statSync(path.join(__dirname, f)).size;
  assert(size < 5000, f + ' deve restare un puntatore piccolo: ' + size);
}
const server = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
assert(server.includes('/api/sources/export.csv') && server.includes('/api/sources/export.json'));
console.log('test-source-chunks OK', manifest.parts.length, 'parti,', manifest.count, 'fonti, sha', manifest.rawSha256.slice(0, 12));
