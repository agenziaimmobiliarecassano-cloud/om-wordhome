// Test layout header OM (struttura + CSS): node test-layout.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omApp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
let pass = 0, fail = 0;
function ok(name, cond) { console.log((cond ? 'OK   ' : 'FAIL ') + name); cond ? pass++ : fail++; }

// Header: elementi e listener invariati
for (const id of ['mainNav', 'menuBtn', 'btnCreaAccount', 'btnAccedi', 'langSel', 'authOverlay', 'modalRegisterForm', 'modalLoginForm'])
  ok('id presente: ' + id, html.includes('id="' + id + '"'));
ok('Crea account apre register', html.includes('data-om-action="open-auth" data-om-arg="register"'));
ok('Accedi apre login', html.includes('data-om-action="open-auth" data-om-arg="login"'));
ok('Pubblica annuncio in header', /class="pub"[^>]*data-open-publish/.test(html));
ok('social Instagram+Facebook in header', (html.match(/class="soc"/g) || []).length === 2);
for (const t of ['Compra', 'Affitta', 'Soggiorni', 'Pubblica', 'Proprietari', 'Servizi', 'Contatti'])
  ok('voce nav: ' + t, new RegExp('<nav id="mainNav"[^>]*>[\\s\\S]*?>' + t.replace('&amp;', '&amp;') + '<').test(html));
for (const t of ['🏠 Compra', '🔑 Affitta', '📣 Pubblica', '🛏️ Prenota B&amp;B', '📈 Investi', '📊 Valutazione OM', '🏦 Mutuo'])
  ok('tab presente: ' + t, html.includes(t));

// CSS header compatto
ok('nav desktop riga intera, no wrap, scroll orizzontale', /nav\{order:10;flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto/.test(html));
ok('bar desktop wrap controllato (2 righe)', /\.bar\{flex-wrap:wrap;row-gap:0/.test(html));
ok('desktop social+pubblica visibili, menu nascosto', /@media\(min-width:981px\)\{\.soc\{display:block\}\.pub\{display:block\}\.menuBtn\{display:none!important\}\}/.test(html));
ok('mobile header non sticky', /@media\(max-width:980px\)\{\s*\.topbar\{position:static\}/.test(html));
ok('mobile menu apribile (nav.open, handler unico)', /nav\.open\{display:flex\}/.test(html) && html.includes("n.classList.toggle('open',open)") && !html.includes('menuBtn.onclick'));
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

// Uscita form Pubblica mobile: barra sticky sempre visibile, home, back, Esc
ok('publish: barra superiore sticky', /\.modalTop\{flex-wrap:wrap;position:sticky;top:-28px;z-index:30/.test(html));
ok('publish: Torna alla home con logo', html.includes('id="publishHome"') && html.includes('← Torna alla home'));
ok('publish: X sticky 48px aria bozza', /\.modalTop \.authClose\{position:static[^}]*width:48px;height:48px/.test(html) && html.includes('aria-label="Chiudi il form Pubblica annuncio e torna alla home, bozza conservata"'));
ok('auth: Torna alla home + X aria', html.includes('id="authHome"') && html.includes('aria-label="Chiudi e torna alla home"'));
ok('logo header torna alla home aria', html.includes('aria-label="OMHOME.IT — Torna alla home"'));
ok('back chiude publish/auth via popstate', omApp.includes("window.addEventListener('popstate'") && omApp.includes('closePublish(true)') && omApp.includes('closeAuth(undefined, true)'));
ok('apertura modale pushState', omApp.includes("history.pushState({ omModal: name }") && omApp.includes("pushModalHistory('publish')") && omApp.includes("pushModalHistory('auth')"));
ok('Esc chiude solo modale aperta', omApp.includes("e.key === 'Escape' && ov.classList.contains('open')") && omApp.includes("!($('publishOverlay') && $('publishOverlay').classList.contains('open'))"));
ok('chiusura salva bozza prima di uscire', /function closePublish[\s\S]*?saveSellDraft\(\);[\s\S]*?classList\.remove\('open'\)/.test(omApp));
ok('home sostituisce entry modale', omApp.includes("history.replaceState(null, '', location.pathname + '#ricerca')"));

ok('modal nav Indietro/Home/Area/Accedi publish+auth', ['publishBack','publishHomeBtn','publishAccount','publishAuth','authBack','authHomeBtn','authAccount','authAuth'].every(id => html.includes('id="' + id + '"')) && (html.match(/class="modalNav"/g) || []).length === 2);
ok('modal nav sticky dentro barra, 4 colonne 44px', /\.modalNav\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);[^}]*flex:1 1 100%;order:3\}/.test(html) && /\.modalNav button\{min-height:44px/.test(html));
ok('Logout se loggato Accedi se no', omApp.includes("b.textContent = logged ? 'Logout' : 'Accedi'") && omApp.includes("api('/api/auth/logout'"));
ok('Indietro usa history back modale', omApp.includes('function modalBack()') && omApp.includes('if (modalHistoryPushed)'));
ok('Area personale chiude salvando bozza', omApp.includes('function modalAccount()') && omApp.includes("location.pathname + '#account'"));

// Mobile live a0f279e/3e670d7: assistente, etichette/focus, account, icona, lingua
ok('assistente dentro viewport con safe-area', html.includes('#omAssistant{right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));left:auto;max-width:calc(100vw - 20px)'));
ok('pannello assistente larghezza mobile contenuta', html.includes('#omAssistant #asstPanel{width:calc(100vw - 20px);max-height:min(68dvh,560px)}'));
ok('assistente X + aria-expanded + Esc', html.includes('id="asstClose"') && html.includes('aria-label="Chiudi Assistente OMHOME.IT"') && html.includes("asstBtn.setAttribute('aria-expanded'") && html.includes("e.key==='Escape'&&!asstPanel.hidden"));
ok('etichette lunghe vanno a capo', html.includes('.field label{overflow-wrap:anywhere;hyphens:auto}') && html.includes('.modalNav button{white-space:normal;line-height:1.15}'));
ok('focus non tagliato nei controlli mobile', html.includes('.pwToggle:focus-visible,.modalNav button:focus-visible,.authTabs button:focus-visible,.tabs button:focus-visible{outline:3px solid #D90429;outline-offset:-3px}'));
ok('campi account bordo/focus coerenti', html.includes('.authForm .field,.omform .field{border:1.5px solid #d9e0ea;border-radius:13px;background:#fff}') && html.includes('box-shadow:inset 0 0 0 2px rgba(217,4,41,.16)'));
ok('Mostra password dentro campo, non sotto', html.includes('.authForm .field:has(.pwToggle){padding-right:112px}') && html.includes('.pwToggle{position:absolute;right:8px;top:50%'));
ok('icona Area personale SVG in entrambe le modali', (html.match(/class="modalNavIcon"/g) || []).length === 2 && !html.includes('👤 Area personale'));
ok('lingua mobile codice breve, desktop nome intero', html.includes('data-short="IT" data-full="IT Italiano"') && html.includes("window.matchMedia('(max-width:700px)')") && html.includes('o.textContent=short?o.dataset.short:o.dataset.full'));
ok('nessuno scroll orizzontale pagina', html.includes('html,body{max-width:100%;overflow-x:clip}'));

console.log('\n' + pass + ' passati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
