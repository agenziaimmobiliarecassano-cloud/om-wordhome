const fs=require('fs'),assert=require('assert');
const files=['server.js','index.html','landing-strutture.js','guide-content.js'];
const all=files.map(f=>fs.readFileSync(f,'utf8')).join('\n');
for(const bad of ['6 mesi gratuiti','6 months free','annunci illimitati','unlimited listings','senza esclusiva','no exclusivity','senza obbligo di rinnovo','no obligation to renew','pubblica gratis','Publish free','zero esclusiva','nessun obbligo di esclusiva','esclusiva richiesta','exclusivité','exclusividad'])
  assert(!all.toLowerCase().includes(bad.toLowerCase()),'offerta non conforme: '+bad);
assert(all.includes('Pubblicazione gratuita durante la fase di lancio di OMHOME'),'formula IT mancante');
assert(all.includes('Free publication during the OMHOME launch phase'),'formula EN mancante');
const server=fs.readFileSync('server.js','utf8');
for(const d of ['OM ESTATE — Case in vendita e in affitto','OM STAY — B&B, hotel e case vacanza','OM PROFESSIONAL — Professionisti e imprese per la casa','OM MARKET — Prodotti e servizi per la casa'])
  assert(server.includes(d),'divisione IT mancante: '+d);
assert(server.includes('xmlns:xhtml'),'sitemap hreflang namespace mancante');
assert(server.includes("'/en/owners':[['it','/proprietari']"),'sitemap hreflang owners mancante');
console.log('test-offerta-lancio-seo PASS');
