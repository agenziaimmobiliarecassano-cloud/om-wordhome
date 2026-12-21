const fs=require('fs'),assert=require('assert');
const index=fs.readFileSync('index.html','utf8'),server=fs.readFileSync('server.js','utf8');
assert(!index.includes("?lang='+lang"),'canonical must not use ?lang=');
assert(index.includes("['en','fr','de','es'].includes(lang)?lang:''"),'canonical must use language routes');
for(const l of ['it','en','fr','de','es'])assert(server.includes(`hreflang="${l}"`),'missing hreflang '+l);
assert(server.includes(`hreflang="fr" href="'+BASE_URL+'/fr"`),'en page must link fr');
assert(server.includes(`hreflang="de" href="'+BASE_URL+'/de"`),'en page must link de');
assert(server.includes(`hreflang="es" href="'+BASE_URL+'/es"`),'en page must link es');
console.log('SEO canonical/hreflang OK');
