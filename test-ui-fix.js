'use strict';
const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const sw=fs.readFileSync(__dirname+'/sw.js','utf8');
const S=require('./server.js');
let n=0;const ok=(name,cond)=>{assert(cond,name);n++;console.log('ok -',name)};
// chip hero leggibili: testo scuro su fondo bianco / bianco su fondo scuro opaco
ok('chip trust contrasto',/\.heroTrust span\{color:var\(--om-ink\);background:#fff/.test(html));
ok('chip hero contrasto',/\.hero \.chips button\{color:#fff;background:rgba\(5,10,20,\.88\)/.test(html));
// assistente non copre footer/contenuti: spazio riservato + cookie spostato
ok('spazio footer assistente',/footer\{padding-bottom:calc\(104px/.test(html)&&/body\{padding-bottom:calc\(84px/.test(html));
ok('cookie non sotto assistente',/\.cookieBanner\{right:calc\(196px/.test(html)&&/bottom:calc\(72px/.test(html));
// ordine: professional/market/onboarding prima di legali/contatti/footer
const pos=id=>html.indexOf('id="'+id+'"');
ok('ordine sezioni prima footer',pos('professional')<pos('chi-siamo')&&pos('market')<pos('chi-siamo')&&pos('onboarding')<pos('chi-siamo')&&pos('onboarding')<html.indexOf('<footer'));
// una sola Come funziona
ok('come funziona unica',(html.match(/id="come-funziona"/g)||[]).length===1&&!html.includes('id="cerca"')&&!html.includes('<h2>Come funziona OM</h2>'));
// checkbox consenso normale, non 100%
ok('checkbox 20px',/input\[type="checkbox"\][^{]*\{width:20px!important;height:20px/.test(html)&&/#m14Consent\{width:20px!important/.test(html));
// aMolfetta e varianti incollate
ok('aMolfetta separato',S.cleanListingTitle('Trilocale aMolfetta vicino al mare')==='Trilocale a Molfetta vicino al mare');
ok('venditaaMolfetta separato',S.cleanListingTitle('Trilocale in venditaaMolfetta, centro')==='Trilocale in vendita a Molfetta, centro');
ok('descrizione aMolfetta',!S.cleanListingText('Casa aMolfetta centro, luminosa.').includes('aMolfetta'));
// cache bump coerente
ok('cache uifix',sw.includes('om-v20261225-aiboxhidden2')&&html.includes('macro13.js?v=20261225-aiboxhidden2')&&!html.includes('masterfinal1'));
console.log('UI fix:',n,'passati');
