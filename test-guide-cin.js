const fs=require('fs');
const files=['guide-content.js','seo-content.js','server.js','index.html'];
let bad=[];
for(const f of files){const s=fs.readFileSync(f,'utf8');if(s.includes('prima della richiesta del CIN'))bad.push(f);}
if(bad.length){console.error('Testo vietato ricomparso in',bad.join(','));process.exit(1);}
const g=require('./guide-content')['/aprire-bnb-in-puglia'].html;
for(const t of ["Per ottenere il CIN non è necessario avere prima il codice regionale","sentenza 163/2026","Il CIN sostituisce il codice regionale? No, sono due codici distinti. Il codice regionale non è più un requisito preliminare per chiedere il CIN."]){if(!g.includes(t)){console.error('Manca',t);process.exit(1);}}
console.log('test-guide-cin OK');
