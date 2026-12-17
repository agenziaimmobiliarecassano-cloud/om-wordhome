'use strict';
/* OM Master Assoluto staging: test locali, nessuna rete, nessun DB reale.
   Dati sintetici dichiarati come tali; verifica filtri su dati presenti,
   ignoto escluso+contato, Aste, AI pubblica, valutazione, integrazioni. */
const fs = require('fs');
const path = require('path');
let n = 0, fail = 0;
const ok = (c, label) => { n++; if (!c) { fail++; console.log('FAIL', label); } };
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const M = require('./master-assoluto-core.js');

const FIX = [
  { title: 'Trilocale con ascensore, balcone e terrazzo', description: '3 camere, 2 bagni, riscaldamento autonomo, arredato, planimetria disponibile',
    city: 'Molfetta', zone: 'Centro', country: 'Italia', priceNum: 180000, sqmNum: 100, roomsNum: 3,
    bathsNum: 2, floorNum: 2, energyClass: 'B', condition: 'ristrutturato', furnished: true,
    image: 'https://example.invalid/a.jpg', source: 'portale-a', publisherType: 'agenzia' },
  { title: 'Appartamento senza ascensore da ristrutturare', description: 'senza giardino, non arredato',
    city: 'Molfetta', country: 'Italia', priceNum: 90000, sqmNum: 70, roomsNum: 2, bathsNum: 1,
    floorNum: 0, energyClass: 'G', condition: 'da ristrutturare', furnished: false, source: 'portale-b' },
  { title: 'Villa di lusso con giardino, piscina, garage e cantina all’asta',
    description: 'base d’asta, riscaldamento a pavimento, 4 camere', city: 'Bari', country: 'Italia',
    priceNum: 400000, sqmNum: 250, roomsNum: 6, bathsNum: 3, floorNum: 0, energyClass: 'A2',
    condition: 'nuovo', furnished: null, source: 'aste-portale', publisherType: 'privato',
    image: 'https://example.invalid/v.jpg' },
  { title: 'Capannone industriale con posto auto', description: 'uffici interni, riscaldamento centralizzato',
    city: 'Milano', country: 'Italia', priceNum: 900000, sqmNum: 1200, roomsNum: 4, source: 'portale-c' },
  { title: 'Terreno edificabile', description: 'terreno pianeggiante', city: 'Trani', country: 'Italia',
    priceNum: 60000, sqmNum: 800, source: 'portale-d' },
  { title: 'Ufficio in centro', description: '2 locali, climatizzazione', city: 'Roma', country: 'Italia',
    priceNum: 250000, sqmNum: 60, roomsNum: 2, floorNum: 3, source: 'portale-e' },
].map(M.enrich);

// Enrichment onesto
ok(FIX[0].region === 'Puglia' && FIX[0].province === 'Bari' && FIX[0].geoDerived, 'regione/provincia derivate da città dichiarata');
ok(FIX[0].bedroomsNum === 3 && FIX[0].heating === 'autonomo' && FIX[0].hasFloorplan, 'camere/riscaldamento/planimetria da testo dichiarato');
ok(FIX[1].featureStates.ascensore === false, 'senza ascensore = dichiarato assente');
ok(FIX[1].featureStates.terrazzo === null, 'terrazzo non citato = ignoto, non inventato');
ok(FIX[2].auction && FIX[2].luxury && FIX[2].category === 'villa', 'asta+lusso+villa dichiarati');
ok(FIX[3].category === 'capannone' && FIX[4].category === 'terreno' && FIX[5].category === 'ufficio', 'categorie capannone/terreno/ufficio');
ok(FIX[0].dataCompleteness > FIX[4].dataCompleteness && FIX[4].missingFields.length > 0, 'completezza dati + campi mancanti');

// Filtri: ignoto escluso e contato
let r = M.applyAdvancedFilters(FIX, { features: ['ascensore'] });
ok(r.results.length === 1 && r.excludedKnown === 1 && r.excludedUnknown === 4 && r.unknownByField.ascensore === 4,
  'filtro ascensore: 1 ok, 1 noto escluso, 4 ignoti contati');
r = M.applyAdvancedFilters(FIX, { region: 'Puglia', province: 'Bari' });
ok(r.results.length === 3, 'regione+provincia Puglia/Bari = 3');
r = M.applyAdvancedFilters(FIX, { category: 'ville' });
ok(r.results.length === 1 && r.results[0].category === 'villa', 'categoria ville');
r = M.applyAdvancedFilters(FIX, { category: 'terreni' });
ok(r.results.length === 1, 'categoria terreni');
r = M.applyAdvancedFilters(FIX, { category: 'capannoni' });
ok(r.results.length === 1, 'categoria capannoni');
r = M.applyAdvancedFilters(FIX, { category: 'uffici' });
ok(r.results.length === 1, 'categoria uffici');
r = M.applyAdvancedFilters(FIX, { bedroomsMin: 3, bathsMin: 2, floorMin: 0, floorMax: 2 });
ok(r.results.length === 2, 'camere/bagni/piano combinati');
r = M.applyAdvancedFilters(FIX, { energyMin: 'B' });
ok(r.results.length === 2 && r.excludedUnknown === 3, 'classe energetica min B, ignoti esclusi');
r = M.applyAdvancedFilters(FIX, { heating: 'autonomo' });
ok(r.results.length === 1 && r.unknownByField.riscaldamento === 3, 'riscaldamento autonomo');
r = M.applyAdvancedFilters(FIX, { condition: 'da ristrutturare' });
ok(r.results.length === 1, 'stato da ristrutturare');
r = M.applyAdvancedFilters(FIX, { condition: 'ristrutturato' });
ok(r.results.length === 1 && r.results[0].title.startsWith('Trilocale'), 'ristrutturato non confonde da-ristrutturare');
r = M.applyAdvancedFilters(FIX, { furnished: '1' });
ok(r.results.length === 1, 'arredato dichiarato');
r = M.applyAdvancedFilters(FIX, { publisher: 'privato' });
ok(r.results.length === 1 && r.excludedUnknown === 4, 'privato: portale esterno non = inserzionista');
r = M.applyAdvancedFilters(FIX, { luxury: '1', features: ['giardino', 'garage', 'cantina'] });
ok(r.results.length === 1, 'lusso+giardino+garage+cantina');
r = M.applyAdvancedFilters(FIX, { features: ['terrazzo', 'balcone'] });
ok(r.results.length === 1, 'terrazzo+balcone');
r = M.applyAdvancedFilters(FIX, { features: ['postoAuto'] });
ok(r.results.length === 1, 'posto auto');
r = M.applyAdvancedFilters(FIX, { onlyPhoto: '1' });
ok(r.results.length === 2 && r.excludedUnknown === 4, 'solo con foto');
r = M.applyAdvancedFilters(FIX, { onlyFloorplan: '1' });
ok(r.results.length === 1, 'solo con planimetria dichiarata');
r = M.applyAdvancedFilters(FIX, { mode: 'auction' });
ok(r.results.length === 1 && r.results[0].auction, 'modalità Aste solo schede che dichiarano asta');
r = M.applyAdvancedFilters(FIX, { priceMin: 100000, priceMax: 500000, sqmMin: 90, roomsMin: 3 });
ok(r.results.length === 2, 'prezzo/mq/locali intervalli');
r = M.applyAdvancedFilters(FIX, { country: 'Italia', city: 'Molfetta', zone: 'Centro' });
ok(r.results.length === 1, 'nazione/comune/zona');
r = M.applyAdvancedFilters(FIX, { source: 'om' });
ok(r.results.length === 0, 'fonte OM: nessun OM nel fixture, zero onesto');

// Ordinamento: ignoti in fondo
const sorted = M.sortResults(FIX, 'price-asc');
ok(sorted[0].priceNum === 60000 && sorted[sorted.length - 1].priceNum === 900000, 'sort prezzo crescente');
ok(M.sortResults(FIX, 'completeness')[0].dataCompleteness >= M.sortResults(FIX, 'completeness')[5].dataCompleteness, 'sort completezza');
ok(M.sortResults(FIX, 'rooms-desc')[0].roomsNum === 6, 'sort locali');

// Facets + confronto
const f = M.facets(FIX);
ok(f.auction === 1 && f.luxury === 1 && f.withPhoto === 2 && f.external === 6 && f.om === 0, 'facets OM/esterni/asta/lusso/foto');
const rows = M.compareRows(FIX.slice(0, 2));
ok(rows.some(x => x.label === 'Ascensore' && x.values[1].includes('dichiarato')), 'confronto dichiara assenza nota');
ok(rows.some(x => x.values.includes('non dichiarato')), 'confronto dichiara ignoti');

// Valutazione
const v = M.valuation(FIX, 100, 1);
ok(v.ok && v.estimate > 0 && /OMI/.test(v.note), 'valutazione da comparabili, OMI dichiarato non integrato');
ok(!M.valuation(FIX.slice(0, 2), 100, 1).ok, 'valutazione insufficiente dichiarata, niente invenzione');

// AI pubblica locale
const ai = M.parseAiQuery('trilocale a Molfetta sotto 200.000 con ascensore e balcone, almeno 80 mq, 2 camere, classe B, arredato');
ok(ai.city === 'molfetta' && ai.priceMax === 200000 && ai.roomsMin === 3 && ai.sqmMin === 80 &&
   ai.bedroomsMin === 2 && ai.energyMin === 'B' && ai.features.includes('ascensore'), 'AI parse filtri');
ok(M.parseAiQuery('villa all’asta a Bari con giardino').mode === 'auction', 'AI parse asta');
ok(M.parseAiQuery('affitto bilocale a Roma max 900').mode === 'rent', 'AI parse affitto');

// Integrazione file
const index = rd('index.html'), server = rd('server.js'), app = rd('app.js'),
  omApp = rd('om-app.js'), macro13 = rd('macro13.js'), css = rd('master-assoluto.css'),
  client = rd('master-assoluto.js');
ok(index.includes('data-search-mode="auction"') && index.includes('🔨 Aste'), 'tab Aste in homepage');
ok(index.includes('Trova casa.') && index.includes('master-assoluto.css?v=20261217-v6-filo-rosso'), 'hero + CSS v6 filo rosso collegato');
ok(index.includes('master-assoluto-core.js') && index.includes('master-assoluto.js'), 'script Master collegati');
ok(index.includes('id="omSourceSel"') && index.includes('Solo preferiti') && index.includes('completeness'), 'toolbar fonte/preferiti/sort');
ok(index.includes('id="proSort"') && index.includes('id="marketSort"'), 'sort Professional/Market in UI');
ok(index.includes('id="pbRegion"') && index.includes('id="pbSaleType"'), 'campi dichiarati nel form Pubblica');
ok(server.includes("require('./master-assoluto-core.js')") && server.includes('applyAdvancedFilters'), 'server usa filtri avanzati');
ok(server.includes("'master-assoluto-core.js','master-assoluto.js','master-assoluto.css'"), 'static whitelist Master');
ok(server.includes("['auction','asta'].includes(q.get('mode'))"), 'server modalità auction');
ok(app.includes("require('./master-assoluto-core')") && app.includes('saleType'), 'app campi regione/asta');
ok(app.includes('verifiedOnly') && app.includes('minPrice'), 'API Professional/Market potenziate');
ok(omApp.includes('Soggiorni su OM (') && omApp.includes('portali esterni ('), 'STAY OM/esterni separati');
ok(macro13.includes('toggle-only-fav'), 'toggle solo preferiti');
ok(client.includes('Filtri avanzati ESTATE') && client.includes('non dichiarato'), 'pannello filtri + regola ignoto');
ok(css.includes('--v6-red:#c8102e') && css.includes('--v6-graphite:#23262b') && css.includes('Il filo rosso') && css.includes('Georgia') && !css.includes('--v5-teal'), 'design v6 bianco/rosso/grigio filo rosso');
// Preservazione funzioni esistenti (campione)
for (const id of ['searchForm', 'omStayForm', 'proSearchForm', 'marketSearchForm', 'aiForm', 'valForm',
  'professional', 'market', 'account', 'divisioni', 'servizi', 'contatti'])
  ok(index.includes('id="' + id + '"'), 'funzione preservata #' + id);

console.log((fail ? 'FAIL ' : 'OK ') + (n - fail) + '/' + n + ' test Master Assoluto');
process.exit(fail ? 1 : 0);
