'use strict';
/*
 * Espansione catalogo OM da directory pubblica Wikidata (CC0).
 * Fonti: hotel (sottoclassi di Q27686) e società immobiliari (Q1660104)
 * con sito ufficiale dichiarato P856. Ogni record conserva l'evidenza
 * Wikidata, nasce livello C/disabilitato e non dichiara API/feed/partnership.
 * Deduplica rigorosa per dominio registrabile: sottodomini, sezioni e pagine
 * dello stesso sito non contano come fonti distinte.
 * Uso: node import-wikidata-sources.js [--write]   (senza --write: dry-run)
 */
const fs = require('fs');
const path = require('path');
const SM = require('./source-manager');

const MULTI_SUFFIX = new Set(['co', 'com', 'org', 'net', 'ac', 'gov', 'edu', 'ne', 'or', 'go', 'ad', 'ed', 'lg', 'sc', 'mil', 'gob', 'govt', 'sch', 'school', 'k12', 'lib', 'res', 'nom']);
const SHARED_PLATFORMS = [
  'facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'youtube.com', 'linkedin.com',
  'tripadvisor.com', 'booking.com', 'expedia.com', 'hotels.com', 'airbnb.com', 'google.com',
  'sites.google.com', 'business.site', 'wordpress.com', 'wp.com', 'blogspot.com', 'wixsite.com',
  'wix.com', 'weebly.com', 'weeblysite.com', 'squarespace.com', 'godaddysites.com', 'jimdosite.com',
  'jimdo.com', 'webnode.com', 'ucoz.com', 'tumblr.com', 'medium.com', 'linktr.ee', 'yelp.com',
  'foursquare.com', 'wikipedia.org', 'wikimedia.org', 'archive.org', 'github.io', 'gitlab.io',
  'netlify.app', 'vercel.app', 'herokuapp.com', 'azurewebsites.net', 'cloudfront.net',
  'amazonaws.com', 'myshopify.com', 'square.site', 'carrd.co', 'notion.site', 'framer.website',
  'webflow.io', 'amebaownd.com', 'sweb.cz', 'yad.jp', 'free.fr', 'perso.sfr.fr', 'orange.fr',
  'wanadoo.fr', 't-online.de', 'arcor.de', 'aol.com', 'geocities.com', 'angelfire.com',
  'tripod.com', 'homestead.com', 'yolasite.com', 'simdif.com', 'mozello.com', 'webador.com',
  'zyrosite.com', 'hostinger.site', '000webhostapp.com', 'infinityfreeapp.com', 'epizy.com',
  'workers.dev', 'pages.dev', 'firebaseapp.com', 'web.app', 'appspot.com', 'livejournal.com',
  'typepad.com', 'hatenablog.com', 'fc2.com', 'ameblo.jp', 'livedoor.jp', 'seesaa.net',
  'parkingcrew.net', 'sedoparking.com', 'above.com', 'dan.com', 'afternic.com', 'hugedomains.com'
];

function hostOf(value) {
  let h = '';
  try { h = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value).hostname || ''; }
  catch { return ''; }
  h = h.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)) return '';
  if (/\.(local|internal|test|example|invalid|onion|arpa)$/.test(h)) return '';
  return h;
}
function rootDomain(host) {
  const p = String(host || '').split('.').filter(Boolean);
  if (p.length <= 2) return p.join('.');
  if (p[p.length - 1].length === 2 && MULTI_SUFFIX.has(p[p.length - 2])) return p.slice(-3).join('.');
  return p.slice(-2).join('.');
}
function isBlocked(host) {
  const root = rootDomain(host);
  if (SHARED_PLATFORMS.some(s => host === s || host.endsWith('.' + s) || root === s)) return true;
  const p = root.split('.');
  if (['gov', 'mil', 'edu'].includes(p[p.length - 1])) return true;
  if (p.length === 3 && ['gov', 'gob', 'govt', 'edu', 'ac', 'mil', 'go'].includes(p[1])) return true;
  return false;
}
function brandFromDomain(root) {
  const label = root.split('.')[0].replace(/[-_]+/g, ' ').trim();
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : root;
}
// rows: {kind:'hotel'|'estate', item, label, website, country}
function groupRows(rows) {
  const byRoot = new Map();
  let invalid = 0, blocked = 0;
  for (const row of rows || []) {
    const host = hostOf(row.website);
    if (!host) { invalid++; continue; }
    if (isBlocked(host)) { blocked++; continue; }
    const root = rootDomain(host);
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root).push(row);
  }
  const sources = [];
  for (const [root, group] of byRoot) {
    const estate = group.some(r => r.kind === 'estate');
    const rep = group.find(r => r.kind === 'estate') || group[0];
    const items = new Set(group.map(r => r.item));
    const countries = [...new Set(group.map(r => String(r.country || '').trim()).filter(Boolean))];
    const label = String(rep.label || '').trim();
    sources.push({
      domain: root,
      brand: items.size === 1 && label && !/^Q\d+$/.test(label) ? label : brandFromDomain(root),
      country_area: countries.length === 1 ? countries[0] : countries.length > 1 ? 'Globale' : 'Non dichiarato',
      category: estate ? 'brokerage' : 'stay_hotel',
      status: estate ? 'candidato-wikidata-immobiliare' : 'candidato-wikidata-hotel',
      verification_level: 'C',
      alias_group: root,
      evidence_url: rep.item,
      last_verified: '',
      notes: 'Operatore censito da Wikidata P856 (sito ufficiale dichiarato); sito non riverificato singolarmente, fonte disabilitata. Nessuna API/feed/partnership.'
    });
  }
  return { sources: sources.sort((a, b) => a.domain.localeCompare(b.domain)), invalid, blocked, rows: (rows || []).length };
}
function mergeIntoRegistry(existing, incoming) {
  const existingDomains = new Set((existing || []).map(p => hostOf(p.domain)).filter(Boolean));
  const existingRoots = new Set([...existingDomains].map(rootDomain));
  const added = [], duplicates = [];
  for (const source of incoming || []) {
    if (existingDomains.has(source.domain) || existingRoots.has(rootDomain(source.domain))) { duplicates.push(source.domain); continue; }
    existingDomains.add(source.domain); existingRoots.add(rootDomain(source.domain));
    added.push(source);
  }
  const portals = [...(existing || []), ...added].sort((a, b) => a.domain.localeCompare(b.domain));
  return { portals, added, duplicatesExcluded: duplicates.length };
}

async function sparql(query) {
  const url = 'https://query.wikidata.org/sparql?' + new URLSearchParams({ query, format: 'json' });
  const res = await fetch(url, {
    headers: { 'user-agent': 'OM-WorldHome-source-catalog/1.0 (info@omhome.it)', accept: 'application/sparql-results+json' },
    signal: AbortSignal.timeout(90000)
  });
  if (!res.ok) throw new Error('Wikidata SPARQL HTTP ' + res.status);
  const json = await res.json();
  return json.results.bindings.map(b => ({
    item: b.item.value,
    label: b.itemLabel ? b.itemLabel.value : '',
    website: b.website.value,
    country: b.countryLabel ? b.countryLabel.value : ''
  }));
}
async function fetchRows() {
  const rows = [];
  for (let offset = 0; ; offset += 3000) {
    const page = await sparql(`SELECT ?item ?itemLabel ?website ?countryLabel WHERE {
      ?item wdt:P31/wdt:P279* wd:Q27686; wdt:P856 ?website.
      OPTIONAL { ?item wdt:P17 ?country. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
    } ORDER BY ?item LIMIT 3000 OFFSET ${offset}`);
    rows.push(...page.map(r => ({ ...r, kind: 'hotel' })));
    console.log('hotel offset', offset, page.length);
    if (page.length < 3000) break;
  }
  const estate = await sparql(`SELECT ?item ?itemLabel ?website ?countryLabel WHERE {
    ?item wdt:P31 wd:Q1660104; wdt:P856 ?website.
    OPTIONAL { ?item wdt:P17 ?country. }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
  } ORDER BY ?item LIMIT 5000`);
  rows.push(...estate.map(r => ({ ...r, kind: 'estate' })));
  console.log('società immobiliari', estate.length);
  return rows;
}

async function main() {
  const write = process.argv.includes('--write');
  const dir = __dirname;
  const registry = require('./build-source-chunks').loadFullRegistry(dir);
  const grouped = groupRows(await fetchRows());
  const merged = mergeIntoRegistry(registry.portals, grouped.sources);
  const stats = {
    initial: registry.portals.length,
    rows: grouped.rows,
    invalidRows: grouped.invalid,
    blockedPlatformRows: grouped.blocked,
    uniqueCandidateRoots: grouped.sources.length,
    duplicatesExcluded: merged.duplicatesExcluded,
    added: merged.added.length,
    final: merged.portals.length,
    addedByCategory: merged.added.reduce((a, s) => (a[s.category] = (a[s.category] || 0) + 1, a), {}),
    addedCountries: Object.keys(merged.added.reduce((a, s) => (a[s.country_area] = 1, a), {})).length
  };
  console.log(JSON.stringify(stats, null, 2));
  if (!write) { console.log('dry-run: nessuna scrittura (usa --write)'); return stats; }
  const today = new Date().toISOString().slice(0, 10);
  const out = {
    version: today + '-wikidata-10000',
    source: 'catalogo esistente + operatori hotel/immobiliari censiti da Wikidata P856; nuove fonti livello C disabilitate finché riverificate; nessuna API/feed/partnership',
    count: merged.portals.length,
    portals: merged.portals
  };
  const chunks = require('./build-source-chunks');
  const manifest = chunks.writeChunks(out, dir);
  chunks.writePointers(out, manifest, dir);
  console.log('scritti chunk catalogo (' + manifest.parts.length + ' parti) e puntatori; export completo via /api/sources/export.csv e .json');
  return stats;
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { hostOf, rootDomain, isBlocked, groupRows, mergeIntoRegistry };
