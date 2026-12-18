'use strict';
const assert=require('assert');
const R=require('./portal-registry.js');
const S=require('./server.js');
(async()=>{
 const stats=R.registryStats();
 assert.strictEqual(stats.total,12707);
 assert.strictEqual(stats.enabled,1366);
 assert.strictEqual(stats.disabled,11341);
 assert.strictEqual(new Set(R.PORTALS.map(p=>R.domainOf(p.domain))).size,12707);
 for(const input of [
  {country:'Italia'}, {country:'Italia',mode:'rent'}, {country:'Italia',mode:'auction'},
  {country:'Regno Unito'}, {country:'Stati Uniti',type:'commerciale'},
  {country:'Italia',intent:'stay'}, {country:'Giappone'}, {country:'Emirati Arabi Uniti'}
 ]){
  const plan=R.planPortals(input);
  assert(plan.selected.length>=6&&plan.selected.length<=10,JSON.stringify(input)+' selected '+plan.selected.length);
  assert(plan.selected.every(p=>p.verificationLevel!=='C'),'C attivo '+JSON.stringify(input));
  const aliases=plan.selected.map(p=>R.norm(p.aliasGroup)).filter(Boolean);
  assert.strictEqual(new Set(aliases).size,aliases.length,'alias duplicato '+JSON.stringify(input));
  const domains=plan.selected.map(p=>p.domain);
  assert.strictEqual(new Set(domains).size,domains.length,'dominio duplicato');
  assert(plan.fallback.every(p=>!domains.includes(p.domain)),'fallback sovrapposto');
 }
 const italy=R.planPortals({country:'Italia'}).selected.map(p=>p.domain);
 assert.deepStrictEqual(italy,['immobiliare.it','idealista.it','casa.it','wikicasa.it','tecnocasa.it','gabetti.it','subito.it','trovacasa.it','123case.it','attico.it']);
 const stay=R.planPortals({country:'Italia',intent:'stay'}).selected.map(p=>p.domain);
 assert(stay.includes('booking.com')&&stay.includes('airbnb.com'));
 assert.strictEqual(S.stayQueries('Roma','Italia','bnb').length,5);
 assert(S.stayQueries('Roma','Italia','bnb').some(q=>q.includes('site:booking.com')));
 const dedup=S.dedupeSearchResults([
  {title:'Trilocale Via Roma 10 Milano',url:'https://immobiliare.it/annunci/123456',priceNum:300000,roomsNum:3,sqmNum:90,source:'immobiliare.it',sourceDomain:'immobiliare.it',originalUrl:'https://immobiliare.it/annunci/123456',description:'Trilocale Via Roma 10 Milano 90 mq'},
  {title:'Trilocale Via Roma 10 Milano',url:'https://idealista.it/immobile/123456',priceNum:300000,roomsNum:3,sqmNum:90,source:'idealista.it',sourceDomain:'idealista.it',originalUrl:'https://idealista.it/immobile/123456',description:'Trilocale Via Roma 10 Milano 90 mq con foto',image:'x'}
 ]);
 assert.strictEqual(dedup.length,1);
 assert.strictEqual(dedup[0].originalUrls.length,2);
 assert(dedup[0].alsoSources.length>=1);
 const publicTexts=['server.js','index.html','live-search.js'].map(f=>require('fs').readFileSync(f,'utf8')).join('\n');
 for(const required of ["srcTotal+' fonti totali",'1.366 selezionabili/interrogabili','11.341 disabilitati','API, feed e partnership attive con portali: 0','copertura operativa dimostrata: Italia e Regno Unito (UK)','Obiettivo 10.000 fonti raggiunto nel registro censito']) assert(publicTexts.includes(required),'testo pubblico mancante: '+required);
 for(const forbidden of ['1.822','1822 fonti','1.259','1259 fonti','1.929','563 disabilitati','Obiettivo 10.000 fonti: non raggiunto','migliaia di portali','Confronto i portali del mondo']) assert(!publicTexts.includes(forbidden),'conteggio pubblico obsoleto: '+forbidden);
 const health=S.healthDiagnostics();
 assert.strictEqual(health.portalRegistry.total,12707);
 assert.strictEqual(health.portalRegistry.enabled,1366);
 assert.strictEqual(health.portalRegistry.storage,'gzip-base64-chunks');
 assert(publicTexts.includes('/api/sources/export.csv')&&publicTexts.includes('/api/sources/export.json'),'export catalogo non collegato');
 console.log('test-portal-registry OK',stats,italy,stay);
})().catch(e=>{console.error(e);process.exit(1)});
