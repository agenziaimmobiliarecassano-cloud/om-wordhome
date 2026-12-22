const {spawn}=require("child_process");const assert=require("assert");
(async()=>{const srv=spawn("node",["server.js"],{env:{...process.env,PORT:"3221"},stdio:"pipe"});
try{for(let i=0;i<40;i++){try{await fetch("http://127.0.0.1:3221/puglia");break;}catch(e){await new Promise(r=>setTimeout(r,500));}}
const urls=["/puglia","/puglia/vendita","/puglia/bb-case-vacanza"];const html=[];
for(const u of urls){const r=await fetch("http://127.0.0.1:3221"+u);const t=await r.text();assert.equal(r.status,200,u);assert(t.includes("<h1"),u+" h1");assert(t.includes("canonical")&&t.includes(u),u+" canonical");html.push(t);console.log("OK",u,r.status);}
const titles=html.map(h=>(h.match(/<title>([^<]+)/)||[])[1]);assert.equal(new Set(titles).size,3,"title unici "+titles);
assert(html[0].includes('/puglia/vendita')&&html[0].includes('/puglia/bb-case-vacanza'),"hub collega entrambe");
assert(html[1].includes('Vedi gli immobili in vendita')&&!html[1].includes('Vedi i soggiorni disponibili'),"vendita intent acquisto");
assert(html[2].includes('Vedi i soggiorni disponibili')&&!html[2].includes('Vedi gli immobili in vendita'),"bb intent soggiorno");
const sm=await (await fetch("http://127.0.0.1:3221/sitemap.xml")).text();for(const u of urls)assert(sm.includes(u),"sitemap "+u);
const red=await fetch("http://127.0.0.1:3221/puglia/",{redirect:"manual"});assert([301,302,308].includes(red.status),"redirect slash "+red.status);
console.log("test-puglia-seo: PASS");}finally{srv.kill();}})().catch(e=>{console.error(e);process.exit(1);});
