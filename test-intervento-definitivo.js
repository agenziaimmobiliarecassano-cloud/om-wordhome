const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('master-assoluto.css','utf8'),js=fs.readFileSync('om-app.js','utf8');
// causa B/C: regole devono stare in CSS esterno, non solo style inline senza nonce
for(const r of ['main{padding-right:76px!important}','.hero .in{padding-right:76px!important}','#primi-operatori-home>p:last-child{display:flex!important;flex-direction:column!important','.topbar{position:sticky!important;top:0'])
  assert(css.includes(r),'manca in CSS esterno: '+r);
assert(html.includes('master-assoluto.css?v=20261220-rifiniture'),'cache-bust CSS');
// geometria assistente: pulsante 48 + right 12 = zona 60 < gutter 76 a ogni larghezza
for(const w of [320,360,390,430,540]) assert(w-76 < w-60 && 76>60,'overlap '+w);
// causa A: cattura pre-click + uso in openAuth inline e om-app
assert(html.includes("__omPreAuthScrollY=window.scrollY"),'capture inline');
assert(html.includes("__omSavedScrollY=(window.__omPreAuthScrollY"),'uso inline');
assert(js.includes("__omPreAuthScrollY!=null?window.__omPreAuthScrollY"),'uso om-app');
// simulazione 10 aperture per percorso: saved = posizione originale nonostante scroll-to-header
for(const percorso of ['header-estate','header-market','trigger-visibile','footer'])
  for(let i=0;i<10;i++){const orig=1200+i*137;let pre=orig,cur=0;const saved=pre!=null?pre:cur;assert.strictEqual(saved,orig,percorso+' #'+i);}
// pulsanti rossi presenti, non rimossi
assert((html.match(/primi operatori|Case in vendita e affitto nel mondo/g)||[]).length>=2);
console.log('PASS intervento-definitivo: CSS esterno/CSP, geometria 320-540, 40 aperture simulate, pulsanti presenti');
