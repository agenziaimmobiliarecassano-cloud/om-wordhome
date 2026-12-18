'use strict';
// Registro candidati OM: ricerca esterna multi-fonte, nessun feed ufficiale.
// Default operativo: solo livelli A/A-/B. Il livello C resta censito ma
// disattivato finche non viene riverificato singolarmente.
// Caricamento LAZY: al require si legge solo il manifest (1,2 KB); i chunk
// gzip/base64 (12.707 fonti, ~5 MB JSON) vengono decompressi e verificati
// (conteggio + SHA-256) al primo uso o con warmup() dopo il listen(), cosi
// l'avvio su Render lega subito la porta e non va in timeout in Deploying.
// Se esistono solo puntatori senza chunk, l'errore e esplicito al primo uso:
// mai un registro vuoto silenzioso.
const fs = require('fs');
const path = require('path');
const MANIFEST_PATH = path.join(__dirname, 'data', 'portal-registry', 'manifest.json');
let MANIFEST = null;
try { MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')); } catch (e) { MANIFEST = null; }
const LOADED = MANIFEST
  ? { storage: 'gzip-base64-chunks', chunks: (MANIFEST.parts || []).length, rawSha256: MANIFEST.rawSha256 || '', loaded: false, loadMs: null }
  : { storage: 'legacy-json', chunks: 0, rawSha256: '', loaded: false, loadMs: null };
let REGISTRY = null;
let PORTALS = [];
let byDomain = new Map();
let ENABLED_META = [];
let ALL_META = null;
let ENABLED_COUNT = 0;
let STATS_CACHE = null;
const ENABLED_LEVELS = new Set(['A', 'A-', 'B']);
function ensureLoaded() {
  if (REGISTRY) return REGISTRY;
  const t0 = Date.now();
  if (MANIFEST) {
    REGISTRY = require('./build-source-chunks').readChunks(__dirname).registry;
  } else {
    const legacy = require('./portal-registry.json');
    if (!Array.isArray(legacy.portals) || !legacy.portals.length) {
      throw new Error('Registro fonti OM assente: mancano i chunk data/portal-registry/ e portal-registry.json e solo un puntatore.');
    }
    REGISTRY = legacy;
  }
  PORTALS = Array.isArray(REGISTRY.portals) ? REGISTRY.portals : [];
  byDomain = new Map();
  for (const portal of PORTALS) {
    const domain = domainOf(portal.domain);
    if (domain && !byDomain.has(domain)) byDomain.set(domain, portal);
  }
  // Metadati planner solo per le fonti abilitate (1.366): le 11.341
  // disabilitate non servono alla ricerca e non devono rallentare il boot.
  ENABLED_META = PORTALS.filter(isEnabled).map(metaFor);
  ENABLED_COUNT = ENABLED_META.length;
  LOADED.loaded = true;
  LOADED.loadMs = Date.now() - t0;
  return REGISTRY;
}
function warmup() { ensureLoaded(); return registryStats(); }
function isLoaded() { return !!REGISTRY; }
function lightStats() {
  // Conteggi dal manifest senza decomprimere il catalogo: per health in avvio.
  if (REGISTRY) return registryStats();
  return { version: (MANIFEST && MANIFEST.version) || '', total: (MANIFEST && MANIFEST.count) || 0,
    storage: LOADED.storage, chunks: LOADED.chunks, loaded: false };
}

const norm = s => String(s || '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
const domainOf = value => {
  let d = String(value || '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '').replace(/\.$/, '');
  return d;
};

// Chiavi canoniche: il CSV nasce da ricerche per area e contiene nomi
// italiani, inglesi, codici e aree. Il planner confronta solo chiavi
// canoniche, senza inventare copertura per Paesi non censiti.
const COUNTRY_ALIASES = {
  italia:'italia', italy:'italia', it:'italia',
  francia:'francia', france:'francia', fr:'francia',
  spagna:'spagna', spain:'spagna', es:'spagna',
  germania:'germania', germany:'germania', de:'germania',
  portogallo:'portogallo', portugal:'portogallo', pt:'portogallo',
  'regno unito':'regno unito', 'united kingdom':'regno unito', uk:'regno unito', gb:'regno unito',
  irlanda:'irlanda', ireland:'irlanda', ie:'irlanda',
  'paesi bassi':'paesi bassi', olanda:'paesi bassi', netherlands:'paesi bassi', nl:'paesi bassi',
  belgio:'belgio', belgium:'belgio', be:'belgio',
  austria:'austria', at:'austria', svizzera:'svizzera', switzerland:'svizzera', ch:'svizzera',
  polonia:'polonia', poland:'polonia', pl:'polonia',
  'repubblica ceca':'repubblica ceca', cechia:'repubblica ceca', czechia:'repubblica ceca', 'czech republic':'repubblica ceca', cz:'repubblica ceca',
  ungheria:'ungheria', hungary:'ungheria', hu:'ungheria',
  romania:'romania', ro:'romania', bulgaria:'bulgaria', bg:'bulgaria',
  croazia:'croazia', croatia:'croazia', hr:'croazia', serbia:'serbia', rs:'serbia',
  grecia:'grecia', greece:'grecia', gr:'grecia', turchia:'turchia', turkey:'turchia', turkiye:'turchia', tr:'turchia',
  russia:'russia', ru:'russia', ucraina:'ucraina', ukraine:'ucraina', ua:'ucraina',
  bielorussia:'bielorussia', belarus:'bielorussia', by:'bielorussia',
  svezia:'svezia', sweden:'svezia', se:'svezia', norvegia:'norvegia', norway:'norvegia', no:'norvegia',
  danimarca:'danimarca', denmark:'danimarca', dk:'danimarca', finlandia:'finlandia', finland:'finlandia', fi:'finlandia',
  islanda:'islanda', iceland:'islanda', is:'islanda',
  lettonia:'lettonia', latvia:'lettonia', lv:'lettonia', lituania:'lituania', lithuania:'lituania', lt:'lituania',
  estonia:'estonia', ee:'estonia', slovacchia:'slovacchia', slovakia:'slovacchia', sk:'slovacchia',
  slovenia:'slovenia', si:'slovenia', bosnia:'bosnia', 'bosnia ed erzegovina':'bosnia', ba:'bosnia',
  'macedonia del nord':'macedonia del nord', 'north macedonia':'macedonia del nord', mk:'macedonia del nord',
  albania:'albania', al:'albania', cipro:'cipro', cyprus:'cipro', cy:'cipro', malta:'malta', mt:'malta',
  lussemburgo:'lussemburgo', luxembourg:'lussemburgo', lu:'lussemburgo',
  georgia:'georgia', ge:'georgia', kazakistan:'kazakistan', kazakhstan:'kazakistan', kz:'kazakistan',
  azerbaigian:'azerbaigian', azerbaijan:'azerbaigian', az:'azerbaigian',
  'emirati arabi uniti':'emirati arabi uniti', emirati:'emirati arabi uniti', uae:'emirati arabi uniti', ae:'emirati arabi uniti',
  qatar:'qatar', qa:'qatar', 'arabia saudita':'arabia saudita', 'saudi arabia':'arabia saudita', sa:'arabia saudita',
  kuwait:'kuwait', kw:'kuwait', oman:'oman', om:'oman', bahrein:'bahrein', bahrain:'bahrein', bh:'bahrein',
  giordania:'giordania', jordan:'giordania', jo:'giordania', libano:'libano', lebanon:'libano', lb:'libano',
  israele:'israele', israel:'israele', il:'israele', egitto:'egitto', egypt:'egitto', eg:'egitto',
  marocco:'marocco', morocco:'marocco', ma:'marocco', tunisia:'tunisia', tn:'tunisia', algeria:'algeria', dz:'algeria',
  nigeria:'nigeria', ng:'nigeria', ghana:'ghana', gh:'ghana', kenya:'kenya', ke:'kenya',
  sudafrica:'sudafrica', 'south africa':'sudafrica', za:'sudafrica',
  giappone:'giappone', japan:'giappone', jp:'giappone',
  'corea del sud':'corea del sud', 'south korea':'corea del sud', kr:'corea del sud',
  cina:'cina', china:'cina', cn:'cina', 'hong kong':'hong kong', hk:'hong kong', taiwan:'taiwan', tw:'taiwan',
  thailandia:'thailandia', thailand:'thailandia', th:'thailandia', vietnam:'vietnam', vn:'vietnam',
  indonesia:'indonesia', id:'indonesia', malaysia:'malaysia', my:'malaysia', singapore:'singapore', sg:'singapore',
  filippine:'filippine', philippines:'filippine', ph:'filippine', india:'india', in:'india',
  pakistan:'pakistan', pk:'pakistan', bangladesh:'bangladesh', bd:'bangladesh',
  'sri lanka':'sri lanka', lk:'sri lanka', nepal:'nepal', np:'nepal', iran:'iran', ir:'iran', iraq:'iraq', iq:'iraq',
  australia:'australia', au:'australia', 'nuova zelanda':'nuova zelanda', 'new zealand':'nuova zelanda', nz:'nuova zelanda',
  'stati uniti':'stati uniti', 'united states':'stati uniti', usa:'stati uniti', us:'stati uniti',
  canada:'canada', ca:'canada', messico:'messico', mexico:'messico', mx:'messico',
  brasile:'brasile', brazil:'brasile', br:'brasile', argentina:'argentina', ar:'argentina',
  cile:'cile', chile:'cile', cl:'cile', peru:'peru', pe:'peru', colombia:'colombia', co:'colombia',
  ecuador:'ecuador', ec:'ecuador', venezuela:'venezuela', ve:'venezuela', uruguay:'uruguay', uy:'uruguay',
  paraguay:'paraguay', py:'paraguay', bolivia:'bolivia', bo:'bolivia', 'costa rica':'costa rica', cr:'costa rica',
  panama:'panama', pa:'panama', cuba:'cuba', cu:'cuba',
  'repubblica dominicana':'repubblica dominicana', 'dominican republic':'repubblica dominicana', do:'repubblica dominicana',
  'porto rico':'porto rico', 'puerto rico':'porto rico', pr:'porto rico', giamaica:'giamaica', jamaica:'giamaica', jm:'giamaica',
  globale:'globale', global:'globale', europa:'europa', europe:'europa', africa:'africa',
  'medio oriente':'medio oriente', 'middle east':'medio oriente'
};
const canonicalCountry = value => {
  const key = norm(value);
  if (!key) return '';
  if (COUNTRY_ALIASES[key]) return COUNTRY_ALIASES[key];
  // Aree composte del CSV (es. globale/Italia): resta una chiave testuale
  // stabile; il match paese sotto gestisce separatamente i componenti.
  return key;
};
const countryKeys = value => String(value || '').split(/[\/,+]/)
  .map(canonicalCountry).filter(Boolean);

const isStayCategory = category => /(^|[^a-z])stay([^a-z]|$)|case vacanza|vacanze|hotel|hostel|ostell|camping|glamping|coliving|home swap|homestay|safari|agriturismo/i.test(norm(category));
const isAggregator = portal => /aggregator|aggregatore|metasearch|meta search/i.test(norm(portal.category));
const isEnabled = portal => ENABLED_LEVELS.has(String(portal.verification_level || '').trim());

function portalForHost(hostname) {
  ensureLoaded();
  const host = domainOf(hostname);
  if (!host) return null;
  if (byDomain.has(host)) return byDomain.get(host);
  const parts = host.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (byDomain.has(parent)) return byDomain.get(parent);
  }
  return null;
}
const isEnabledHost = hostname => {
  const portal = portalForHost(hostname);
  return !!(portal && isEnabled(portal));
};

function intentOf(input) {
  const raw = norm([input && input.intent, input && input.mode, input && input.type,
    input && input.category].filter(Boolean).join(' '));
  if (/stay|soggiorn|vacanz|hotel|bnb|b and b|hostel|ostell|camping|glamping|agriturismo/.test(raw)) return 'stay';
  if (/asta|auction|giudiziar|liquidazion/.test(raw)) return 'aste';
  if (/commercial|industri|ufficio|negozio|capannone|retail|office|warehouse/.test(raw)) return 'commerciale';
  if (/terreno|land|plot/.test(raw)) return 'terreni';
  if (/luxury|lusso|prestigio|premium/.test(raw)) return 'luxury';
  if (/nuove costruzioni|new build|developer|cantiere/.test(raw)) return 'nuove-costruzioni';
  if (/affitto|rent|rental|stanze|room/.test(raw)) return 'affitti';
  return 'generalista';
}
function categoryScore(portal, intent) {
  const c = norm(portal.category);
  const stay = isStayCategory(c);
  if (intent === 'stay') {
    if (!stay) return -100;
    if (/stay|case vacanza|vacanze|hotel|hostel|camping|agriturismo/.test(c)) return 45;
    return 25;
  }
  if (stay) return -100;
  let score = 0;
  if (/generalista|generalist|portale nazionale|portale regionale|classifieds/.test(c)) score += intent === 'generalista' ? 34 : 12;
  if (/rete|franchising|brokerage/.test(c)) score += 24;
  if (intent === 'aste' && /aste|auction|giudiziar|liquidazion/.test(c)) score += 75;
  if (intent === 'commerciale' && /commercial|industri|retail|office|warehouse/.test(c)) score += 75;
  if (intent === 'terreni' && /terreni|land|rural/.test(c)) score += 75;
  if (intent === 'luxury' && /luxury|lusso|premium/.test(c)) score += 75;
  if (intent === 'nuove-costruzioni' && /nuove costruzioni|new builds|developer/.test(c)) score += 75;
  if (intent === 'affitti' && /affitti|rentals|stanze|rooms/.test(c)) score += 50;
  if (intent !== 'aste' && /aste|auction/.test(c)) score -= 35;
  if (intent !== 'commerciale' && /commerciale|commercial/.test(c) && !/generalista/.test(c)) score -= 18;
  if (isAggregator(portal)) score -= 28; // fallback, non prima ondata
  return score;
}
const DOMAIN_PRIORITY = {
  'immobiliare.it':18,'idealista.it':16,'casa.it':14,'wikicasa.it':10,'tecnocasa.it':8,'gabetti.it':6,
  'booking.com':22,'airbnb.com':20,'vrbo.com':16,'expedia.com':14,'hotels.com':12,
  'agriturismo.it':18,'bed-and-breakfast.it':16,'rightmove.co.uk':18,'zoopla.co.uk':16,
  'zillow.com':18,'realtor.com':16,'redfin.com':14,'trulia.com':12,'homes.com':10
};
function baseScore(portal) {
  let score = 0;
  if (portal.verification_level === 'A') score += 50;
  else if (portal.verification_level === 'A-') score += 44;
  else if (portal.verification_level === 'B') score += 30;
  if (portal.status === 'attuale' || portal.status === 'attuale-stay') score += 25;
  else if (portal.status === 'candidato-80') score += 10;
  score += DOMAIN_PRIORITY[domainOf(portal.domain)] || 0;
  const notesPriority = /priorita p1/i.test(norm(portal.notes || ''));
  if (notesPriority) score += 6;
  return score;
}

// Metadati precalcolati una sola volta per le fonti abilitate: con oltre
// 10.000 fonti il planner non deve rinormalizzare a ogni ricerca, ma le
// disabilitate non devono neppure essere precalcolate al boot.
const INTENTS = ['generalista', 'stay', 'aste', 'commerciale', 'terreni', 'luxury', 'nuove-costruzioni', 'affitti'];
function metaFor(portal) {
  const keys = countryKeys(portal.country_area);
  return {
    portal, domain: domainOf(portal.domain), keys,
    broad: keys.some(k => ['globale', 'europa', 'africa', 'medio oriente'].includes(k)),
    aggregator: isAggregator(portal), enabled: isEnabled(portal),
    alias: norm(portal.alias_group), base: baseScore(portal),
    cat: Object.fromEntries(INTENTS.map(intent => [intent, categoryScore(portal, intent)]))
  };
}
function allMeta() {
  ensureLoaded();
  if (!ALL_META) ALL_META = PORTALS.map(metaFor);
  return ALL_META;
}

// Seleziona 6-10 fonti pertinenti. Le fonti locali vengono prima; globale /
// Europa / aggregatori entrano solo per completare il minimo o come fallback
// esplicito. Una sola variante per alias_group nella stessa ondata.
function planPortals(input) {
  ensureLoaded();
  input = input || {};
  const intent = intentOf(input);
  const country = canonicalCountry(input.country || '');
  const min = Math.max(1, Math.min(10, Number(input.min) || 6));
  const max = Math.max(min, Math.min(10, Number(input.max) || 10));
  const includeDisabled = input.includeDisabled === true;
  const excluded = new Set((input.excludeDomains || []).map(domainOf));
  const candidates = [];
  for (const meta of (includeDisabled ? allMeta() : ENABLED_META)) {
    const { portal, domain } = meta;
    if (!domain || excluded.has(domain)) continue;
    if (!includeDisabled && !meta.enabled) continue;
    const cat = meta.cat[intent];
    if (cat <= -100) continue;
    const local = !!country && meta.keys.includes(country);
    if (country && !local && !meta.broad) continue;
    if (!country && intent !== 'stay' && !meta.broad) continue;
    candidates.push({
      ...portal, domain, _local: local, _broad: meta.broad,
      _aggregator: meta.aggregator, _alias: meta.alias,
      _score: meta.base + cat + (local ? 80 : meta.broad ? 5 : 0)
    });
  }
  candidates.sort((a, b) => b._score - a._score || a.domain.localeCompare(b.domain));

  const selected = [], fallback = [], usedAlias = new Set(), usedDomain = new Set();
  const take = (portal, bucket) => {
    const alias = portal._alias;
    if (usedDomain.has(portal.domain)) return false;
    if (alias && usedAlias.has(alias)) return false;
    usedDomain.add(portal.domain);
    if (alias) usedAlias.add(alias);
    bucket.push(portal);
    return true;
  };
  // Prima ondata: locali non aggregatori. Per STAY i globali noti sono
  // pertinenti anche senza Paese locale; restano comunque max 10.
  for (const portal of candidates) {
    if (selected.length >= max) break;
    if (portal._aggregator) continue;
    if (country && !portal._local && selected.length >= min) continue;
    if (!country && intent !== 'stay' && !portal._broad) continue;
    take(portal, selected);
  }
  // Completa il minimo con broad/aggregatori solo se servono.
  if (selected.length < min) {
    for (const portal of candidates) {
      if (selected.length >= min) break;
      take(portal, selected);
    }
  }
  // Fallback separato: prossime fonti non selezionate, alias non ripetuti
  // rispetto alla prima ondata. Non viene interrogato automaticamente se
  // la prima ondata produce abbastanza schede uniche.
  for (const portal of candidates) {
    if (fallback.length >= 6) break;
    if (usedDomain.has(portal.domain)) continue;
    const alias = portal._alias;
    if (alias && usedAlias.has(alias)) continue;
    fallback.push(portal);
    usedDomain.add(portal.domain);
    if (alias) usedAlias.add(alias);
  }
  const clean = p => ({
    domain: p.domain, brand: p.brand || p.domain, countryArea: p.country_area || '',
    category: p.category || '', status: p.status || '',
    verificationLevel: p.verification_level || '', aliasGroup: p.alias_group || '',
    aggregator: !!p._aggregator, local: !!p._local
  });
  return {
    version: REGISTRY.version || '', intent, country: input.country || '',
    canonicalCountry: country, registryCount: PORTALS.length,
    enabledCount: ENABLED_COUNT,
    disabledCount: PORTALS.length - ENABLED_COUNT,
    selected: selected.map(clean), fallback: fallback.map(clean),
    note: 'Ricerca esterna multi-fonte con fonte e link originale; nessun feed ufficiale dichiarato.'
  };
}

function registryStats() {
  ensureLoaded();
  if (STATS_CACHE) return STATS_CACHE;
  const byLevel = {}, byStatus = {};
  for (const p of PORTALS) {
    byLevel[p.verification_level] = (byLevel[p.verification_level] || 0) + 1;
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  }
  STATS_CACHE = {
    version: REGISTRY.version || '', total: PORTALS.length,
    storage: LOADED.storage, chunks: LOADED.chunks, loaded: true, loadMs: LOADED.loadMs,
    enabled: ENABLED_COUNT,
    disabled: PORTALS.length - ENABLED_COUNT,
    byLevel, byStatus,
    aliasGroups: new Set(PORTALS.map(p => norm(p.alias_group)).filter(Boolean)).size,
    note: 'Registro candidati; attivazione predefinita solo A/A-/B, C disattivato. Nessun feed ufficiale.'
  };
  return STATS_CACHE;
}

module.exports = {
  get PORTALS() { ensureLoaded(); return PORTALS; },
  get REGISTRY() { return ensureLoaded(); },
  REGISTRY_STORAGE: LOADED, ENABLED_LEVELS, norm, domainOf, canonicalCountry, countryKeys,
  isStayCategory, isAggregator, isEnabled, portalForHost, isEnabledHost,
  intentOf, planPortals, registryStats, warmup, isLoaded, lightStats, ensureLoaded
};
