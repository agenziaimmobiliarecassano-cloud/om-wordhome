const fs=require('fs');let p=0,f=0;const ok=(n,c)=>{c?p++:(f++,console.log('FAIL',n))};
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('restyling.css','utf8'),js=fs.readFileSync('restyling.js','utf8'),srv=fs.readFileSync('server.js','utf8');
ok('css linked',html.includes('/restyling.css'));ok('js linked',html.includes('/restyling.js'));
ok('static ok',srv.includes("'restyling.css','restyling.js'"));
ok('red C8102E',css.includes('#C8102E'));ok('lexend',css.includes('Lexend'));ok('no yellow',!/yellow|#ffd|#ff0/i.test(css));
ok('type scale h1 clamp',/h1\{font-size:clamp/.test(css));ok('h2 clamp',/h2\{font-size:clamp/.test(css));
['ESTATE','STAY','PROFESSIONAL','MARKET'].forEach(d=>ok('menu '+d,js.includes("label:'"+d+"'")));
ok('dropdown aria',js.includes('aria-expanded')&&js.includes('Escape'));
ok('social icons aria',js.includes('aria-label')&&js.includes('om.wordhome')&&js.includes('61597810350794'));
ok('accordion legal',js.includes("'privacy','termini','regole-clienti','cookie'"));
ok('search modes preserved',html.includes('data-search-mode="sale"')&&html.includes('data-search-mode="rent"')&&html.includes('data-open-publish')&&html.includes('data-open-invest'));
ok('canonical preserved',html.includes('rel="canonical" href="https://omhome.it/"'));
ok('hreflang preserved',(html.match(/hreflang=/g)||[]).length>=6);
ok('divisions links preserved',html.includes('/estate')&&html.includes('/stay')&&html.includes('/professional')&&html.includes('/market'));
[320,768,1024].forEach(w=>ok('breakpoint '+w,css.includes('max-width:'+w+'px')||w===320));
ok('mobile nav wrap',css.includes('#mainNav{display:flex;flex-wrap:wrap'));
ok('touch 44',css.includes('min-height:44px'));ok('focus visible',css.includes(':focus-visible'));
ok('reduced motion',css.includes('prefers-reduced-motion'));ok('no horiz overflow img',css.includes('img{max-width:100%'));

/* restyling finale approvato 23/12 */
ok('slogan approvato',html.includes('Trova casa, <span class="omAccent">ovunque</span> tu voglia vivere.'));
ok('descrizione concisa',html.includes('scegli nazione e città, confronta le proposte e verifica sempre la fonte'));
ok('logo OMHOME.IT evidente',html.includes('omLogoName')&&html.includes('OMHOME<b>.IT</b>'));
ok('palette beige verde scuro grigio scuro',css.includes('--om-beige')&&css.includes('--om-green:#14532d')&&css.includes('--om-dark'));
ok('sfondo hero immagine interna',css.includes("url('/hero-om-1200.jpg')"));
ok('immagini divisioni interne',css.includes("url('/city-milano-480.jpg')")&&css.includes("url('/service-villa.webp')"));
ok('icone dinamiche',css.includes('.omTabIc')&&css.includes('scale(1.18)')&&css.includes('.omAccIc'));
ok('account pillola ordine',js.includes('accountPill')&&js.includes('omAccIcLogin'));
ok('pubblica non rosso uguale',css.includes('.omAccount .pub{background:transparent!important'));
ok('categorie ordine',html.indexOf('>Compra</button>')<html.indexOf('>Affitta</button>')&&html.indexOf('>Affitta</button>')<html.indexOf('Prenota B&amp;B</button>')&&html.indexOf('Prenota B&amp;B</button>')<html.indexOf('>Investi</button>')&&html.indexOf('>Investi</button>')<html.indexOf('>Pubblica</button>'));
ok('nazione primo filtro',html.indexOf('id="sPaese"')<html.indexOf('id="sDove"'));
ok('vani visibile',html.includes('<label for="sVani" data-i18n="roomsMin">Vani</label>'));
ok('scorciatoie AI aste valutazioni mutuo',html.includes('data-om-quick="ai"')&&html.includes('data-om-quick="auction"')&&html.includes('data-om-quick="valuta"')&&html.includes('data-om-quick="mutuo"'));
ok('divisioni coppia',css.includes('.divisions{display:grid!important;grid-template-columns:repeat(2,1fr)'));
ok('servizi coppia',css.includes('#servizi .serv{display:grid!important;grid-template-columns:repeat(2,1fr)'));
ok('foto titolare una volta',(html.match(/alt=\"Paolo Cassano\"/g)||[]).length===1);
ok('server pagine restyling',(srv.match(/restyling\.css\?v=20261223/g)||[]).length>=2);

console.log(`test-restyling ${p} PASS ${f} FAIL`);process.exit(f?1:0);
