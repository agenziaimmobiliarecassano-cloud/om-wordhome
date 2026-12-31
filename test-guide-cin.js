const fs=require('fs');
const files=['guide-content.js','seo-content.js','server.js','index.html'];
let bad=[];
for(const f of files){const s=fs.readFileSync(f,'utf8');if(s.includes('prima della richiesta del CIN'))bad.push(f);}
if(bad.length){console.error('Testo vietato ricomparso in',bad.join(','));process.exit(1);}
const guides=require('./guide-content');
const b=guides['/aprire-bnb-in-puglia'].html;
const v=guides['/vendere-casa-da-privato-molfetta-bisceglie'].html;
const e=require('./seo-content')['/en/buy-property-puglia'].html;
const required=[
 [b,"Per ottenere il CIN non è necessario avere prima il codice regionale"],
 [b,"sentenza n. 163/2026"],
 [b,"chiusura non inferiori a quindici giorni consecutivi"],
 [b,"entro le sei ore successive all&#x27;arrivo"],
 [b,"non si applicano automaticamente ai B&amp;B"],
 [v,"registrato entro 30 giorni"],
 [v,"imposta proporzionale dello 0,5%"],
 [v,"caparra penitenziale"],
 [v,"all&#x27;avvio delle trattative"],
 [e,"Buying a property does not automatically grant a residence permit"],
 [e,"elective residency visa"],
 [e,"EU citizens and non-EU citizens are not in the same position"],
];
for(const [html,t] of required){if(!html.includes(t)){console.error('Manca',t);process.exit(1);}}
console.log('test-guide-cin OK');
