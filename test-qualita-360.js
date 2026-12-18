const assert=require('assert');const fs=require('fs');const S=require('./server.js');
assert.strictEqual(S.cityMismatch({title:'Flat on London Street, Edinburgh'},'Londra'),false); // comportamento ripristinato f9108f7
assert.strictEqual(S.isStayListing({title:'Trilocale in vendita a Roma',url:'https://example.it/vendita/roma/123456',description:'Appartamento in vendita'},'Roma','Italia'),false);
assert.strictEqual(S.isStayListing({title:'B&B Centro Roma',url:'https://www.bed-and-breakfast.it/it/roma/bb-centro/12345',description:'Bed and breakfast a Roma, prezzo a notte'},'Roma','Italia'),true);
for(const f of ['index.html','om-app.js']){const s=fs.readFileSync(f,'utf8');assert(!s.includes('href="#"'),f+' href vuoto');}
const sm=S.sitemapXml();for(const x of ['come-funziona','faq','contatti','segnala-annuncio','chi-siamo','blog','stato'])assert(sm.includes('/'+x),x);
console.log('qualita-360 ok');
