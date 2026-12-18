const fs=require('fs');const assert=require('assert');
const server=fs.readFileSync('server.js','utf8');const index=fs.readFileSync('index.html','utf8');
for(const slug of ['host','co-host','experiences','luxury','fonti','bb-partner','bb-business']){assert(server.includes("'"+slug+"'"),slug);assert(server.includes("'"+slug+"':["),slug+' page')}
assert(server.includes('12.707 fonti totali'));assert(server.includes('1.366 selezionabili/interrogabili'));assert(server.includes('11.341 disabilitati'));assert(server.includes('API, feed e partnership attive con portali: 0'));assert(server.includes('Obiettivo 10.000 fonti raggiunto nel registro censito'));
assert(server.includes('253 Paesi'));assert(!/prenotazioni confermate finché/.test(server)===false);
assert(index.includes('info@omhome.it'));
const sm=fs.readFileSync('sitemap.xml','utf8');for(const slug of ['bb-partner','bb-business'])assert(sm.includes('https://omhome.it/'+slug),slug+' sitemap');assert(server.includes('OM B&B PARTNER'));assert(server.includes('OM B&B BUSINESS'));console.log('MASTER DEFINITIVO PASS');
