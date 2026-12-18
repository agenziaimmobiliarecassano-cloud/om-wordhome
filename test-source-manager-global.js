'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const SM = require('./source-manager');
const REG = require('./portal-registry');
let pass = 0;
const ok = (name, cond) => { assert(cond, name); pass++; console.log('OK', name); };

ok('dominio canonico www/https', SM.canonicalDomain('https://www.Example.com/path') === 'example.com');
ok('dominio invalido scartato', SM.canonicalDomain('non un dominio') === '');
const merged = SM.mergeSources(
  [{domain:'example.com',brand:'Example',country_area:'Italia',category:'generalista',verification_level:'B'}],
  [{domain:'www.example.com'},{domain:'new-example.org',brand:'New',country_area:'Francia',category:'stay_hotel'}]);
ok('merge idempotente duplicati', merged.final === 2 && merged.addedCount === 1 && merged.duplicatesExcluded === 1);
const again = SM.mergeSources(merged.sources, merged.sources);
ok('riesecuzione senza duplicati', again.final === 2 && again.addedCount === 0);
const stats = SM.sourceStats(REG.PORTALS);
ok('registro reale unico', stats.total === REG.PORTALS.length && stats.duplicates === 0);
ok('classificazione D selezionabili', stats.classification.D === REG.PORTALS.filter(REG.isEnabled).length);
ok('nessuna API/feed attiva dichiarata', stats.classification.E === 0);
ok('export CSV completo', SM.exportCsv(REG.PORTALS).trim().split('\n').length === REG.PORTALS.length + 1);
ok('export JSON completo', JSON.parse(SM.exportJson(REG.PORTALS)).length === REG.PORTALS.length);
ok('registro reale oltre 10.000 fonti uniche', stats.total >= 10000 && stats.duplicates === 0);
const IMP = require('./import-wikidata-sources');
ok('root dominio sottodomini/sezioni collassati', IMP.rootDomain('www3.hilton.com') === 'hilton.com' && IMP.rootDomain('hotel.example.co.uk') === 'example.co.uk');
ok('piattaforme condivise escluse', IMP.isBlocked('x.wordpress.com') && IMP.isBlocked('facebook.com') && !IMP.isBlocked('hotel-example.com'));
const grouped = IMP.groupRows([
  {kind:'hotel',item:'https://www.wikidata.org/entity/Q1',label:'Hotel Uno',website:'https://www.hotel-uno.example.com/rooms',country:'Italia'},
  {kind:'hotel',item:'https://www.wikidata.org/entity/Q2',label:'Hotel Uno Annex',website:'https://booking.hotel-uno.example.com/',country:'Italia'},
  {kind:'estate',item:'https://www.wikidata.org/entity/Q3',label:'Agenzia Due',website:'https://agenzia-due.example.it',country:'Italia'}
]);
ok('groupRows deduplica per dominio registrabile', grouped.sources.length === 2);
const mergedOnce = IMP.mergeIntoRegistry(REG.PORTALS, grouped.sources);
const mergedTwice = IMP.mergeIntoRegistry(mergedOnce.portals, grouped.sources);
ok('import Wikidata idempotente', mergedTwice.added.length === 0 && mergedTwice.portals.length === mergedOnce.portals.length);

// Prestazioni con 10.000 fonti SINTETICHE etichettate: non sono portali reali.
const synthetic = Array.from({length:10000}, (_,i)=>({
  domain:`synthetic-${i}.example.com`, brand:`Synthetic ${i}`,
  country_area:i%2?'Italia':'Francia', category:i%3?'generalista':'stay_hotel',
  verification_level:i%4?'B':'C', status:'synthetic-performance-only'
}));
const t0 = Date.now();
const synthMerged = SM.mergeSources([], synthetic);
const synthStats = SM.sourceStats(synthMerged.sources);
const elapsed = Date.now() - t0;
ok('10.000 sintetiche deduplicate', synthMerged.final === 10000 && synthStats.total === 10000);
ok('prestazioni 10.000 sintetiche sotto 2s', elapsed < 2000);
console.log(`GLOBAL SOURCE MANAGER ${pass} PASS 0 FAIL; synthetic10000Ms=${elapsed}; real=${stats.total}; D=${stats.classification.D}; E=${stats.classification.E}`);
