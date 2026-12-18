const fs=require('fs');const assert=require('assert');
const server=fs.readFileSync('server.js','utf8');const index=fs.readFileSync('index.html','utf8');
for(const slug of ['host','co-host','experiences','luxury','fonti','bb-partner','bb-business']){assert(server.includes("'"+slug+"'"),slug);assert(server.includes("'"+slug+"':["),slug+' page')}
assert(server.includes('1.822 domini'));assert(server.includes('API, feed e partnership attive con portali sono zero'));
assert(server.includes('253 Paesi'));assert(!/prenotazioni confermate finché/.test(server)===false);
assert(index.includes('info@omhome.it'));
const sm=fs.readFileSync('sitemap.xml','utf8');for(const slug of ['bb-partner','bb-business'])assert(sm.includes('https://omhome.it/'+slug),slug+' sitemap');assert(server.includes('OM B&B PARTNER'));assert(server.includes('OM B&B BUSINESS'));console.log('MASTER DEFINITIVO PASS');
