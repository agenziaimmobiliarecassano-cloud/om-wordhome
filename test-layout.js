// Test layout header OM (struttura + CSS): node test-layout.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omApp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
let pass = 0, fail = 0;
function ok(name, cond) { console.log((cond ? 'OK   ' : 'FAIL ') + name); cond ? pass++ : fail++; }

// Header: elementi e listener invariati
for (const id of ['mainNav', 'menuBtn', 'btnCreaAccount', 'btnAccedi', 'langSel', 'authOverlay', 'modalRegisterForm', 'modalLoginForm'])
  ok('id presente: ' + id, html.includes('id="' + id + '"'));
ok('Crea account apre register', html.includes("window.omOpenAuth?window.omOpenAuth('register')"));
ok('Accedi apre login', html.includes("window.omOpenAuth?window.omOpenAuth('login')"));
ok('Pubblica annuncio in header', /class="pub"[^>]*data-open-publish/.test(html));
ok('social Instagram+Facebook in header', (html.match(/class="soc"/g) || []).length === 2);
for (const t of ['Compra', 'Affitta', 'Pubblica', 'Prenota B&amp;B', 'Investi', 'Valutazione OM', 'Mutuo', 'Servizi', 'Contatta OM'])
  ok('voce nav: ' + t, new RegExp('<nav id="mainNav"[^>]*>[\\s\\S]*?>' + t.replace('&amp;', '&amp;') + '<').test(html));
for (const t of ['🏠 Compra', '🔑 Affitta', '📣 Pubblica', '🛏️ Prenota B&amp;B', '📈 Investi', '📊 Valutazione OM', '🏦 Mutuo'])
  ok('tab presente: ' + t, html.includes(t));

// CSS header compatto
ok('nav desktop riga intera, no wrap, scroll orizzontale', /nav\{order:10;flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto/.test(html));
ok('bar desktop wrap controllato (2 righe)', /\.bar\{flex-wrap:wrap;row-gap:0/.test(html));
ok('desktop social+pubblica visibili, menu nascosto', /@media\(min-width:981px\)\{\.soc\{display:block\}\.pub\{display:block\}\.menuBtn\{display:none!important\}\}/.test(html));
ok('mobile header non sticky', /@media\(max-width:980px\)\{\s*\.topbar\{position:static\}/.test(html));
ok('mobile menu apribile (nav.open)', /nav\.open\{display:flex\}/.test(html) && html.includes("classList.toggle('open')"));
ok('mobile auth 2 colonne 44px', /@media\(max-width:700px\)[\s\S]*?\.authBtns\{order:4;flex:1 1 100%;width:100%;display:grid;grid-template-columns:1fr 1fr/.test(html) && /\.authBtn\{width:100%;min-height:44px\}/.test(html));
ok('mobile pubblica+social visibili', /@media\(max-width:980px\)[\s\S]*?\.pub\{order:5;display:block/.test(html) && /@media\(max-width:980px\)[\s\S]*?\.soc\{order:6;display:block/.test(html));
ok('scroll-margin desktop 118 / mobile 16', html.includes('#ricerca{scroll-margin-top:118px}') && /@media\(max-width:980px\)[\s\S]*?#ricerca\{scroll-margin-top:16px\}/.test(html));

// Correzioni minori
ok('consenso checkbox affiancato al testo', /label\.check\{display:flex;gap:10px;align-items:flex-start/.test(html) && /label\.check input\[type=checkbox\]\{width:19px;height:19px;flex:0 0 auto/.test(html));
ok('confronta checkbox+etichetta inline-flex', html.includes('class="compareLbl"') && /\.compareLbl\{display:inline-flex;gap:6px;align-items:center/.test(html));
const quick = html.split('<div class="quick">')[1].split('</div>')[0];
ok('quick: una sola scheda Pubblica', (quick.match(/Pubblica/g) || []).length === 1);
ok('Ricerca AI OM: badge distanziato, niente OMAI', /#aiForm label\[for=aiQ\] \.badge\{margin-left:8px/.test(html) && !html.includes('OMAI'));
ok('sezioni vuote compatte (emptyState)', html.includes('.emptyState{') && (omApp.match(/lead emptyState/g) || []).length === 2);

console.log('\n' + pass + ' passati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
