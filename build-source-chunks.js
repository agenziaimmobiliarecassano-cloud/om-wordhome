'use strict';
/*
 * Catalogo fonti OM in chunk caricabili su GitHub senza file enormi.
 *
 * Il registro completo (portal-registry.json, >5 MB con 12.707 fonti) viene
 * compresso gzip, codificato base64 (testo, nessun binario) e diviso in parti
 * da ~100 KB in data/portal-registry/. Il manifest conserva conteggio e
 * SHA-256 del JSON originale: il caricamento in portal-registry.js verifica
 * entrambi e fallisce in modo esplicito se manca una parte o il contenuto
 * non corrisponde. Nessuna fonte viene persa o riassunta.
 *
 * Uso: node build-source-chunks.js [--pointers]
 *   senza flag: legge il registro completo (o lo ricostruisce dai chunk)
 *               e rigenera chunk + manifest.
 *   --pointers: sostituisce inoltre portal-registry.json, source-catalog.csv
 *               e source-catalog.json con piccoli file puntatore (export
 *               completo via /api/sources/export.csv e .json).
 * Da eseguire SOLO dopo aver caricato i chunk su GitHub: prima di allora i
 * file grandi restano la copia locale completa.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PART_CHARS = 100000; // ~100 KB per parte: push singoli o a piccoli gruppi
const CHUNK_DIR = path.join('data', 'portal-registry');
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

function writeChunks(registry, baseDir) {
  const raw = Buffer.from(JSON.stringify(registry), 'utf8');
  const count = Array.isArray(registry.portals) ? registry.portals.length : 0;
  if (!count) throw new Error('registro vuoto: chunk non generati');
  const b64 = zlib.gzipSync(raw, { level: 9 }).toString('base64');
  const dir = path.join(baseDir, CHUNK_DIR);
  fs.mkdirSync(dir, { recursive: true });
  // Rimuove parti vecchie per non lasciare chunk orfani di versioni precedenti.
  for (const f of fs.readdirSync(dir)) {
    if (/^part-\d+\.b64$/.test(f) || f === 'manifest.json') fs.unlinkSync(path.join(dir, f));
  }
  const parts = [];
  for (let i = 0; i * PART_CHARS < b64.length; i++) {
    const slice = b64.slice(i * PART_CHARS, (i + 1) * PART_CHARS);
    const file = 'part-' + String(i + 1).padStart(3, '0') + '.b64';
    fs.writeFileSync(path.join(dir, file), slice + '\n');
    parts.push({ file, chars: slice.length, sha256: sha256(Buffer.from(slice, 'utf8')) });
  }
  const manifest = {
    format: 'om-portal-registry-gzip-base64-chunks',
    version: registry.version || '',
    count,
    rawBytes: raw.length,
    rawSha256: sha256(raw),
    gzipBytes: Buffer.from(b64, 'base64').length,
    base64Chars: b64.length,
    partChars: PART_CHARS,
    parts
  };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function readChunks(baseDir) {
  const dir = path.join(baseDir, CHUNK_DIR);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  let b64 = '';
  for (const part of manifest.parts) {
    const slice = fs.readFileSync(path.join(dir, part.file), 'utf8').trim();
    if (slice.length !== part.chars || sha256(Buffer.from(slice, 'utf8')) !== part.sha256) {
      throw new Error('chunk catalogo corrotto: ' + part.file);
    }
    b64 += slice;
  }
  const raw = zlib.gunzipSync(Buffer.from(b64, 'base64'));
  if (raw.length !== manifest.rawBytes || sha256(raw) !== manifest.rawSha256) {
    throw new Error('catalogo ricostruito non corrisponde al manifest');
  }
  const registry = JSON.parse(raw.toString('utf8'));
  if (!Array.isArray(registry.portals) || registry.portals.length !== manifest.count) {
    throw new Error('conteggio fonti ricostruito diverso dal manifest');
  }
  return { registry, manifest };
}

function writePointers(registry, manifest, baseDir) {
  const count = registry.portals.length;
  fs.writeFileSync(path.join(baseDir, 'portal-registry.json'), JSON.stringify({
    version: registry.version || '',
    source: registry.source || '',
    count,
    storage: 'gzip-base64-chunks',
    manifest: 'data/portal-registry/manifest.json',
    rawSha256: manifest.rawSha256,
    exportCsv: '/api/sources/export.csv',
    exportJson: '/api/sources/export.json',
    note: 'Registro completo nei chunk data/portal-registry/ (verifica SHA-256 nel manifest). Questo file e solo un puntatore: nessuna fonte e stata rimossa.',
    portals: []
  }, null, 2) + '\n');
  fs.writeFileSync(path.join(baseDir, 'source-catalog.json'), JSON.stringify({
    count,
    exportJson: '/api/sources/export.json',
    exportCsv: '/api/sources/export.csv',
    manifest: 'data/portal-registry/manifest.json',
    note: 'Export completo generato dal registro caricato dai chunk; questo file e solo un puntatore per non caricare file enormi su GitHub.',
    sources: []
  }, null, 2) + '\n');
  fs.writeFileSync(path.join(baseDir, 'source-catalog.csv'),
    '# Catalogo OM completo: export CSV generato da /api/sources/export.csv (' + count + ' fonti).\n' +
    '# Dati canonici nei chunk data/portal-registry/ con manifest e SHA-256.\n' +
    '# Questo file e solo un puntatore per non caricare file enormi su GitHub.\n');
}

function loadFullRegistry(baseDir) {
  const legacyPath = path.join(baseDir, 'portal-registry.json');
  if (fs.existsSync(legacyPath)) {
    const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
    if (Array.isArray(legacy.portals) && legacy.portals.length) return legacy;
  }
  return readChunks(baseDir).registry;
}

if (require.main === module) {
  const baseDir = __dirname;
  const registry = loadFullRegistry(baseDir);
  const manifest = writeChunks(registry, baseDir);
  console.log('chunk generati:', manifest.parts.length, 'parti,', manifest.count,
    'fonti, raw', manifest.rawBytes, 'byte, gzip', manifest.gzipBytes, 'byte');
  if (process.argv.includes('--pointers')) {
    writePointers(registry, manifest, baseDir);
    console.log('puntatori scritti: portal-registry.json, source-catalog.csv, source-catalog.json');
  }
}

module.exports = { PART_CHARS, CHUNK_DIR, writeChunks, readChunks, writePointers, loadFullRegistry };
