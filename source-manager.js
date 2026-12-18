'use strict';
// Source Manager OM: catalogo persistente nel repository, importazione
// incrementale e idempotente. Non dichiara integrazioni: classifica solo
// evidenza e modalità di accesso documentate nei record.
const crypto = require('crypto');

function canonicalDomain(value) {
  let d = String(value || '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '').replace(/\.$/, '');
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) return '';
  return d;
}
function sourceId(domain) {
  return 'OMSRC-' + crypto.createHash('sha256').update(canonicalDomain(domain)).digest('hex').slice(0, 12).toUpperCase();
}
function accessClass(source) {
  const text = [source.access_mode, source.api_feed, source.authorization_requirements,
    source.verification_status, source.status, source.notes].filter(Boolean).join(' ').toLowerCase();
  if (/api\/feed ufficiale attivo|official api active|feed ufficiale attivo/.test(text)) return 'E';
  if (/autorizzazione|authorization|partner|contratto|licenza/.test(text) && !/nessuna|non verificat/.test(text)) return 'F';
  if (source.verification_level === 'C' || /da verificare|non verificat|candidato-1000/.test(text) && source.verification_level === 'C') return 'A';
  if (['A', 'A-', 'B'].includes(source.verification_level)) return 'D';
  return 'A';
}
// A censita/verificata (anche se da riverificare), B raggiungibile,
// C consultabile pubblicamente, D interrogabile automaticamente in modo
// consentito tramite motori esterni, E API/feed attivo, F autorizzazione.
// I record storici non provano raggiungibilità live: B/C restano 0 finché
// una verifica HTTP datata non viene registrata in reachable_at.
function classify(source) {
  const cls = accessClass(source);
  return {
    A: true,
    B: !!source.reachable_at,
    C: !!source.publicly_consultable_at,
    D: cls === 'D',
    E: cls === 'E',
    F: cls === 'F'
  };
}
function normalizeSource(input, defaults = {}) {
  const domain = canonicalDomain(input.domain || input.official_domain || input.url);
  if (!domain) return null;
  return {
    domain,
    brand: String(input.brand || input.official_name || input.name || domain).trim(),
    country_area: String(input.country_area || input.countries_served || input.country || '').trim(),
    category: String(input.category || 'generalista').trim(),
    status: String(input.status || defaults.status || 'candidato-global-expansion').trim(),
    verification_level: String(input.verification_level || defaults.verification_level || 'C').trim(),
    alias_group: String(input.alias_group || '').trim(),
    evidence_url: String(input.evidence_url || input.documentation_url || '').trim(),
    last_verified: String(input.last_verified || defaults.last_verified || '').trim()
  };
}
function mergeSources(existing, incoming, defaults = {}) {
  const byDomain = new Map();
  let duplicatesExcluded = 0, invalidExcluded = 0;
  for (const raw of existing || []) {
    const source = normalizeSource(raw, defaults);
    if (!source) { invalidExcluded++; continue; }
    if (byDomain.has(source.domain)) { duplicatesExcluded++; continue; }
    byDomain.set(source.domain, source);
  }
  const initial = byDomain.size;
  const added = [];
  for (const raw of incoming || []) {
    const source = normalizeSource(raw, defaults);
    if (!source) { invalidExcluded++; continue; }
    if (byDomain.has(source.domain)) { duplicatesExcluded++; continue; }
    byDomain.set(source.domain, source);
    added.push(source);
  }
  const sources = [...byDomain.values()].sort((a, b) => a.domain.localeCompare(b.domain));
  return { sources, initial, final: sources.length, added, addedCount: added.length, duplicatesExcluded, invalidExcluded };
}
function sourceStats(sources) {
  const counts = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  const byCountry = {}, byCategory = {}, byLevel = {};
  const seen = new Set(); let duplicates = 0;
  for (const source of sources || []) {
    const domain = canonicalDomain(source.domain);
    if (!domain || seen.has(domain)) { duplicates++; continue; }
    seen.add(domain);
    const c = classify(source);
    for (const k of Object.keys(counts)) if (c[k]) counts[k]++;
    byCountry[source.country_area || ''] = (byCountry[source.country_area || ''] || 0) + 1;
    byCategory[source.category || ''] = (byCategory[source.category || ''] || 0) + 1;
    byLevel[source.verification_level || ''] = (byLevel[source.verification_level || ''] || 0) + 1;
  }
  return { total: seen.size, duplicates, classification: counts, byCountry, byCategory, byLevel };
}
function csvEscape(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
function exportCsv(sources) {
  const head = ['source_id','name','domain','url','country_area','category','access_class','verification_level','status','evidence_url','last_verified'];
  const lines = [head.join(',')];
  for (const s of sources || []) {
    const domain = canonicalDomain(s.domain); if (!domain) continue;
    lines.push([sourceId(domain), s.brand || domain, domain, 'https://' + domain, s.country_area || '',
      s.category || '', accessClass(s), s.verification_level || '', s.status || '',
      s.evidence_url || '', s.last_verified || ''].map(csvEscape).join(','));
  }
  return lines.join('\n') + '\n';
}
function exportJson(sources) {
  return JSON.stringify((sources || []).map(s => {
    const domain = canonicalDomain(s.domain);
    return { source_id: sourceId(domain), name: s.brand || domain, domain, url: 'https://' + domain,
      country_area: s.country_area || '', category: s.category || '', access_class: accessClass(s),
      verification_level: s.verification_level || '', status: s.status || '',
      evidence_url: s.evidence_url || '', last_verified: s.last_verified || '' };
  }), null, 2);
}
module.exports = { canonicalDomain, sourceId, accessClass, classify, normalizeSource, mergeSources, sourceStats, exportCsv, exportJson };
