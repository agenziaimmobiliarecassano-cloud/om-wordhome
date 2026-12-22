const fs=require('fs');const idx=fs.readFileSync('index.html','utf8'),srv=fs.readFileSync('server.js','utf8');let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++};
ok(idx.includes('portale immobiliare internazionale per cercare, confrontare e pubblicare'),'definizione IT ufficiale');
ok(idx.includes('international real estate portal for discovering, comparing and publishing'),'definizione EN schema');
ok(!/portale immobiliare italiano|Italian real estate portal|piattaforma immobiliare italiana/i.test(idx+srv),'nessuna definizione solo italiana');
for(const k of ['properties for sale worldwide','houses for sale abroad','case in vendita nel mondo','portail immobilier international','internationales Immobilienportal','portal inmobiliario internacional'])ok((idx+srv).toLowerCase().includes(k.toLowerCase()),'keyword '+k);
for(const d of ['Real Estate Worldwide','International Accommodation & Holiday Rentals','International Real Estate Professionals','Property Services & Marketplace'])ok(srv.includes(d),'divisione '+d);
for(const h of ['hreflang="en"','hreflang="fr"','hreflang="de"','hreflang="es"','rel="canonical"'])ok(idx.includes(h),'home '+h);
process.exit(f?1:0);
