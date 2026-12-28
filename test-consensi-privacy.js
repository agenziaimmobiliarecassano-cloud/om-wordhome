const fs=require('fs');const h=fs.readFileSync('index.html','utf8'),a=fs.readFileSync('app.js','utf8');
for(const t of ['pbPrivacyRead','pbMarketingConsent','m14PrivacyRead','m14MarketingConsent','Ho letto','Acconsento a ricevere via email comunicazioni promozionali di OM Home','href="/privacy"'])if(!h.includes(t))throw Error('manca '+t);
if(/id="(pb|m14)(PrivacyRead|MarketingConsent)"[^>]*checked/.test(h))throw Error('preselezionata');
for(const t of ['privacyRead!==true','marketingConsent:b.marketingConsent===true','privacyVersion:PRIVACY_VERSION','consentRecords'])if(!a.includes(t))throw Error('server manca '+t);
console.log('test-consensi-privacy OK');
