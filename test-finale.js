// Test difetti finali collaudo live Fase 6 (4aeb58c). Solo locale/fixtures.
const fs = require('fs');
const AI = require('./ai.js'); const SRV = require('./server.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x).slice(0, 400)); } };
const eq = (n, g, w) => ok(n + ' => ' + JSON.stringify(w), JSON.stringify(g) === JSON.stringify(w), g);
const has = (n, t, needle) => eq(n + ' contiene', String(t).includes(needle), true);
const lacks = (n, t, needle) => eq(n + ' non contiene', String(t).includes(needle), false);
const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');

// 1 Assistente frase composta: ricerca + mutuo, non solo mutuo
const multi = AI.assistantReply('cerca trilocale Milano balcone e mutuo', SRV.CITY_COUNTRY);
eq('multi intent', multi.intent, 'multi');
eq('multi intents', multi.intents, ['search', 'mortgage']);
eq('multi filtri citta', multi.filters.city, 'Milano');
eq('multi filtri vani', multi.filters.roomsMin, 3);
ok('multi filtri balcone', multi.filters.features.includes('balcone'), multi.filters);
eq('multi azioni', multi.actions.map(a => a.action), ['#aiForm', '#mutui']);
has('multi dichiara entrambe', multi.reply, 'due richieste');
has('multi dichiara non avvia', multi.reply, 'senza avviare nulla da solo');
const multiCalc = AI.assistantReply('cerca bilocale Roma massimo 250000 e mutuo 200000 al 3% per 20 anni', SRV.CITY_COUNTRY);
eq('multi calc intent', multiCalc.intent, 'multi');
has('multi calc rata dichiarata', multiCalc.reply, '1.109,2');
eq('solo mutuo resta mutuo', AI.assistantReply('Mutuo 200000 al 3% per 20 anni').intent, 'mortgage');
eq('solo ricerca resta ricerca', AI.assistantReply('Trilocale a Milano con balcone', SRV.CITY_COUNTRY).intent, 'search');
has('UI azioni multi', index, 'd.actions.map');
has('UI multi filtri AI', index, "d.intent==='multi'");

// 2 Scheda esterna tour/visita onesta + boilerplate rimosso
has('detail sezione tour', index, 'Tour 360 e visita a distanza');
has('detail tour non fornito', index, 'Tour 360 non fornito');
has('detail esterno verifica originale', index, 'verifica sull’annuncio originale');
has('detail richiedi visita OM', index, 'Richiedi visita a distanza');
has('detail non inventa disponibilita', index, 'disponibilità da verificare');
eq('boilerplate Tour Foto Street View', SRV.cleanListingText('Tour Foto Street View Trilocale luminoso con balcone a Milano'), 'Trilocale luminoso con balcone a Milano');
lacks('boilerplate street view via', SRV.cleanListingText('Foto - Tour Virtuale - Street View - Planimetria Bilocale con terrazzo'), 'Street View');
has('testo utile resta dopo boilerplate', SRV.cleanListingText('Tour Foto Street View Bilocale con terrazzo'), 'Bilocale con terrazzo');

// 3 Aggregati/categoria/agenzia + dedupe, singoli veri restano
const agg = [
  ['80 risultati a Milano', 'https://portale.it/case/milano', 'Milano'],
  ['19 immobili a Verona', 'https://portale.it/verona', 'Verona'],
  ['Agenzie immobiliari a Milano', 'https://portale.it/agenzie/milano', 'Milano'],
  ['Pagina agenzie Verona', 'https://portale.it/agenzie', 'Verona'],
  ['Houses for sale in Osaka', 'https://portale.com/osaka', 'Osaka'],
  ['Vacanze a Milano', 'https://portale.it/vacanze/milano', 'Milano'],
  ['Case in vendita a Molfetta', 'https://portale.it/molfetta', 'Molfetta'],
];
agg.forEach(([title, url, city]) => eq('aggregato fuori: ' + title,
  SRV.isCategoryPage({ title, url, description: city + ' annunci prezzo mq' }, city), true));
eq('singolo vero resta categoria=false',
  SRV.isCategoryPage({ title: 'Trilocale in via Roma 10 a Milano', url: 'https://portale.it/annunci/12345678', description: 'Milano 90 mq 3 locali' }, 'Milano'), false);
eq('singolo Osaka resta',
  SRV.isCategoryPage({ title: '3-Bedroom Apartment for Sale in Namba, Osaka', url: 'https://portale.com/property/123456', description: 'Osaka 80 sqm' }, 'Osaka'), false);
const dup = SRV.dedupeSearchResults([
  { title: 'Trilocale via Roma 10 Milano', url: 'https://a.it/annunci/111?utm=x', priceNum: 300000, image: '', description: 'corta' },
  { title: 'Trilocale via Roma 10 Milano', url: 'https://b.it/annunci/222', priceNum: 300000, image: 'foto.jpg', description: 'descrizione piu lunga con balcone e ascensore' },
  { title: 'Trilocale via Roma 10 Milano', url: 'https://c.it/annunci/333', priceNum: 310000, image: '', description: 'prezzo diverso' },
  { title: 'Bilocale via Roma 12 Milano', url: 'https://a.it/annunci/111', priceNum: 300000, image: '', description: 'url uguale' },
  { title: 'Bilocale via Po 5 Milano', url: 'https://d.it/annunci/444', priceNum: 300000, image: '', description: 'altro singolo stesso prezzo' },
]);
eq('dedupe titolo+prezzo e url simile', dup.length, 3);
ok('dedupe tiene foto', dup.some(r => r.image === 'foto.jpg'), dup);
ok('dedupe prezzo diverso resta', dup.some(r => r.priceNum === 310000), dup);

// 4 Città stretta Isola della Scala / Verona + ignoto dichiarato
eq('Isola della Scala mismatch', SRV.cityMismatch(
  { title: 'Trilocale a Isola della Scala (VR)', description: 'Provincia di Verona, 90 mq' }, 'Verona'), 'isola della scala');
eq('Isola fuori da isListing Verona', SRV.isListing(
  { title: 'Trilocale in vendita a Isola della Scala, provincia di Verona', url: 'https://portale.it/annunci/12345678', description: 'Verona Italia 90 mq 3 locali via Roma' }, 'Verona', 'Italia'), false);
eq('Verona vero resta', SRV.isListing(
  { title: 'Trilocale in via Roma 10 a Verona', url: 'https://portale.it/annunci/87654321', description: 'Verona Italia 90 mq 3 locali' }, 'Verona', 'Italia'), true);
eq('citta confermata', SRV.cityMatchState({ title: 'Trilocale Verona', description: '' }, 'Verona'), 'confermata');
eq('citta ignota dichiarata', SRV.cityMatchState({ title: 'Trilocale luminoso', description: 'Balcone' }, 'Verona'), 'non dichiarata');
has('UI citta non dichiarata', index, 'Città non dichiarata nella fonte');

// 5 Cookie rifiuta chiude banner subito
has('cookie choose chiude banner', index, 'if(banner)banner.hidden=true;}');
lacks('cookie niente secondo clic Chiudi', index, "bt2.textContent='Chiudi'");
has('cookie rifiuto handler', index, "br.onclick=()=>choose('reject-non-technical')");
has('cookie riapri ripristina pulsanti', index, "br2.textContent='Accetto solo tecnici'".replace('br2', 'bt2'));

// 6 Valutazione vs Prezzi basi spiegate, quartili etichettati
has('valutazione base ripuliti', index, 'Base Valutazione OM');
has('valutazione outlier esclusi', index, 'outlier fuori da 1,5×IQR esclusi');
has('valutazione quartili etichettati', index, '25° percentile');
has('prezzi base tutti annunci', index, 'Base Prezzi');
has('prezzi senza ripulizia', index, 'senza ripulizia outlier');
has('prezzi quartili etichettati', index, '75° percentile');
has('basi diverse dichiarate', index, 'basi diverse, numeri non direttamente confrontabili');

// 7 Soggiorni prezzo: estrazione migliore, derivato dichiarato, assente onesto
eq('notte euro parola', SRV.nightlyPrice('Camera accogliente 85 euro a notte, wifi').pricePerNight, 85);
eq('notte nightly', SRV.nightlyPrice('Lovely flat €95 nightly in Milano').pricePerNight, 95);
eq('notte prezzo etichettato', SRV.nightlyPrice('Prezzo: € 110 a notte, colazione inclusa').pricePerNight, 110);
const derived = SRV.nightlyPrice('Soggiorno a Milano €340 per 4 notti, 2 ospiti');
eq('notte derivata totale', derived.pricePerNight, 85);
eq('notte derivata non esplicita', derived.priceExplicit, false);
has('notte derivata dichiarata', derived.priceDerived, 'totale fonte');
eq('notte assente onesto', SRV.nightlyPrice('B&B luminoso a Milano, wifi e colazione').pricePerNight, 0);
eq('extra non e prezzo notte', SRV.nightlyPrice('Pulizie extra €50 a notte').pricePerNight, 0);
has('UI soggiorni priceNote', omapp, 'r.priceNote');
has('UI soggiorni prezzo assente', omapp, 'Prezzo non indicato nella fonte');


// 8 Collaudo conclusivo 6846c7a: hero rosa, Assistente coperto
has('hero foto vera senza banda rosa', index, 'rgba(5,10,20,.42)),image-set(url(/hero-om.webp)');
lacks('hero niente svg skyline', index, 'hero-om.svg');
lacks('servizi niente skyline ripetuta', index, 'om-services.svg');
ok('servizi 9 foto distinte/crop', (index.match(/class="tile">(?:<picture>[\s\S]*?)?<img[^>]+src="\/(service-interior|service-villa|city-molfetta|city-dubai|hero-om|city-milano|city-roma|city-londra)\.(jpg|webp)"/g) || []).length >= 9);
lacks('hero niente overlay rosso .28', index, 'rgba(227,6,19,.28)');
has('hero contenuto sopra sfondo', index, '.hero .in{position:relative;z-index:2}');
has('hero chip cliccabili z-index', index, '.hero .chips button{position:relative;z-index:4;pointer-events:auto');
has('hero chip touch 44px', index, 'min-height:44px;background:rgba(5,10,20,.72)');
has('assistente sopra cookie z130', index, '#omAssistant{z-index:130!important;pointer-events:auto}');
has('assistente inline z130', index, 'id="omAssistant" style="position:fixed;right:14px;bottom:14px;z-index:130;');
has('assistente pannello scroll cliccabile', index, '#omAssistant #asstPanel{position:relative;z-index:3;pointer-events:auto');
has('assistente link cliccabili', index, '#omAssistant #asstPanel a,#omAssistant #asstPanel button{position:relative;z-index:4;pointer-events:auto}');
has('assistente hidden vero', index, '#omAssistant #asstPanel[hidden]{display:none!important}');

// 9 Molfetta aggregati residui esatti + dedupe Sant'Alfonso fonti diverse
[
  ['Molfetta — 80 risultati', 'https://vistocasa.it/molfetta', 'Molfetta'],
  ['Molfetta - 80 risultati', 'https://vistocasa.it/case/molfetta', 'Molfetta'],
  ['Risultati: 80 a Molfetta', 'https://vistocasa.it/molfetta', 'Molfetta'],
  ['Nova Domus Immobiliare', 'https://portale.it/agenzia/nova-domus-immobiliare', 'Molfetta'],
  ['Nova Domus Immobiliare', 'https://novadomus.example/', 'Molfetta'],
  ['Annunci case in vendita a Molfetta', 'https://portale.it/annunci-case-molfetta', 'Molfetta'],
  ['Annunci case in vendita', 'https://portale.it/annunci', 'Molfetta'],
].forEach(([title, url, city]) => eq('aggregato residuo fuori: ' + title,
  SRV.isCategoryPage({ title, url, description: city + ' Italia annunci prezzo mq via' }, city), true));
eq('singolo brand agenzia resta',
  SRV.isCategoryPage({ title: 'Trilocale in via Roma 10 a Molfetta - Nova Domus Immobiliare', url: 'https://portale.it/annunci/12345678', description: 'Molfetta 90 mq 3 locali' }, 'Molfetta'), false);
const dupSA = SRV.dedupeSearchResults([
  { title: "Quadrilocale Sant'Alfonso Molfetta", url: 'https://a.it/annunci/111', priceNum: 200000, roomsNum: 4, sqmNum: 90, image: '', description: 'Molfetta' },
  { title: "Appartamento 4 locali zona Sant'Alfonso, Molfetta", url: 'https://b.it/annunci/222', priceNum: 200000, roomsNum: 4, sqmNum: 90, image: 'foto.jpg', description: 'Molfetta balcone' },
  { title: "Bilocale Sant'Alfonso Molfetta", url: 'https://c.it/annunci/333', priceNum: 120000, roomsNum: 2, sqmNum: 55, image: '', description: 'altro immobile' },
  { title: "Quadrilocale Sant'Alfonso Molfetta", url: 'https://d.it/annunci/444', priceNum: 210000, roomsNum: 4, sqmNum: 95, image: '', description: 'prezzo diverso' },
]);
eq('dedupe Sant Alfonso fonti diverse', dupSA.length, 3);
ok('dedupe Sant Alfonso tiene foto', dupSA.some(r => r.image === 'foto.jpg'), dupSA);

// 10 Verona Isola della Scala varianti formato + generico aggregatore
[
  'Trilocale a Isola della Scala (VR)',
  'Vendita trilocale - Isola della Scala (VR)',
  'Isola della Scala - trilocale in vendita',
  'Appartamento in vendita Isola della Scala, Verona',
  'Trilocale Isola della Scala, provincia di Verona',
  'Casa in vendita a Isola della Scala vicino Verona',
].forEach(title => eq('Isola fuori variante: ' + title,
  SRV.cityMismatch({ title, description: 'Verona Italia 90 mq 3 locali' }, 'Verona'), 'isola della scala'));
eq('Verona vero vicino Isola resta mismatch=false',
  SRV.cityMismatch({ title: 'Trilocale a Verona vicino a Isola della Scala', description: 'Verona via Roma 90 mq' }, 'Verona'), false);
eq('generico aggregatore Verona fuori',
  SRV.isCategoryPage({ title: 'Annunci case in vendita a Verona', url: 'https://aggregatore.it/verona', description: 'Verona annunci' }, 'Verona'), true);
eq('titolo generico Attivita commerciale aggregato fuori',
  SRV.isCategoryPage({ title: 'Attività commerciale a Verona', url: 'https://aggregatore.it/attivita-commerciale-verona', description: 'Verona annunci commerciali' }, 'Verona'), true);

// 11 Milano 3,5 vani: mai 5 locali
eq('3,5 vani roomsNum', SRV.roomsNum('3,5 vani in via Monte di Pietà a Milano, 5 locali, 90 mq'), 3.5);
eq('3,5 vani label', SRV.roomsInfo('Appartamento 3,5 vani via Monte di Pietà Milano').label, '3,5 vani');
eq('3.5 vani punto roomsNum', SRV.roomsNum('3.5 vani Milano'), 3.5);
eq('4 vani interi label', SRV.roomsInfo('4 vani a Milano').label, '4 vani');
eq('trilocale resta 3 locali', SRV.roomsInfo('Trilocale in via Roma a Milano').label, '3 locali');
has('scheda usa rooms label', require('fs').readFileSync(__dirname + '/server.js', 'utf8'), 'rooms:ri.label');

// 12 Aggregato Molfetta titolo-città + foto trovacasa (live f312111)
eq('aggregato Molfetta titolo solo citta',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.it/molfetta', description: '80 risultati Vendita/Affitto Molfetta Centro Ponente' }, 'Molfetta'), true);
eq('aggregato Molfetta pattern in fondo descrizione',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.it/molfetta', description: 'Centro Ponente Levante '.repeat(12) + '80 risultati Vendita/Affitto Molfetta' }, 'Molfetta'), true);
eq('aggregato risultati numero dopo',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.it/molfetta', description: 'Risultati Vendita/Affitto a Molfetta: 80' }, 'Molfetta'), true);
eq('singolo vero risultati generici resta',
  SRV.isCategoryPage({ title: 'Trilocale in via Roma 10 a Molfetta', url: 'https://portale.it/annunci/12345678', description: 'Risultati della ricerca: trilocale in vendita a Molfetta, 90 mq' }, 'Molfetta'), false);
eq('singolo tipologia senza indirizzo resta',
  SRV.isCategoryPage({ title: 'Trilocale luminoso a Molfetta', url: 'https://portale.it/annunci/12345678', description: '80 risultati Vendita/Affitto Molfetta, ma questo annuncio e un trilocale 90 mq' }, 'Molfetta'), false);
// Live 8df950d: parola spezzata "risultat i" + slash spaziato, singolo
// estratto dopo il pattern: aggregato comunque.
eq('aggregato Molfetta risultat i slash spaziato live',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.com/molfetta', description: '80 risultat i Vendita / Affitto Molfetta Centro Ponente - Appartamento 2 vani 60 mq, € 109.000' }, 'Molfetta'), true);
eq('aggregato risultat i titolo citta senza slash',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.com/molfetta', description: '80 risultat i vendita Molfetta Centro' }, 'Molfetta'), true);
eq('aggregato vendit a affitt o spezzati',
  SRV.isCategoryPage({ title: 'Molfetta', url: 'https://vistocasa.com/molfetta', description: '80 risultati Vendit a / Affitt o Molfetta Centro Ponente' }, 'Molfetta'), true);
eq('singolo vero risultat i generico resta',
  SRV.isCategoryPage({ title: 'Appartamento 2 vani 60 mq a Molfetta', url: 'https://portale.it/annunci/12345678', description: 'Risultat i della ricerca: appartamento in vendita a Molfetta Centro Ponente' }, 'Molfetta'), false);
eq('singolo indirizzo pattern spezzato resta',
  SRV.isCategoryPage({ title: 'Bilocale in via Roma 10 a Molfetta', url: 'https://portale.it/annunci/12345678', description: '80 risultat i Vendita / Affitto Molfetta, bilocale 60 mq' }, 'Molfetta'), false);
has('clean text risultat i ricomposto',
  SRV.cleanListingText('80 risultat i Vendita / Affitto Molfetta Centro Ponente', { city: 'Molfetta' }), '80 risultati Vendita/Affitto Molfetta');
has('clean titolo risultat i ricomposto',
  SRV.cleanListingTitle('Risultat i a Molfetta', {}), 'Risultati a Molfetta');

eq('trovacasa data-original lazy',
  SRV.extractPageImage('<img src="/assets/placeholder.png" data-original="/foto/immobile-789.jpg">', 'https://trovacasa.it/annunci/789'),
  'https://trovacasa.it/foto/immobile-789.jpg');
eq('trovacasa data-srcset variante larga',
  SRV.extractPageImage('<img data-srcset="/foto/casa-400.jpg 400w, /foto/casa-1200.jpg 1200w">', 'https://trovacasa.it/annunci/1'),
  'https://trovacasa.it/foto/casa-1200.jpg');
eq('trovacasa JSON imageUrl slash escapati',
  SRV.extractPageImage('<script>{"imageUrl":"https:\\/\\/static.trovacasa.it\\/foto\\/annuncio-55.jpg"}</script>', 'https://trovacasa.it/annunci/55'),
  'https://static.trovacasa.it/foto/annuncio-55.jpg');
eq('trovacasa JSON images oggetti',
  SRV.extractPageImage('<script>{"images":[{"url":"/media/foto-66.jpg"}]}</script>', 'https://trovacasa.it/annunci/66'),
  'https://trovacasa.it/media/foto-66.jpg');
eq('trovacasa background CSS',
  SRV.extractPageImage('<div style="background-image:url(/foto/villa-77.webp)"></div>', 'https://trovacasa.it/annunci/77'),
  'https://trovacasa.it/foto/villa-77.webp');
eq('trovacasa link image_src',
  SRV.extractPageImage('<link rel="image_src" href="/foto/casa-88.jpg">', 'https://trovacasa.it/annunci/88'),
  'https://trovacasa.it/foto/casa-88.jpg');
eq('trovacasa meta itemprop image',
  SRV.extractPageImage('<meta itemprop="image" content="/foto/casa-99.jpg">', 'https://trovacasa.it/annunci/99'),
  'https://trovacasa.it/foto/casa-99.jpg');
eq('pick oggetto imageUrl annidato',
  SRV.pickImageUrl({ thumbnail: { imageUrl: '/foto/casa-111.jpg' } }, 'https://trovacasa.it/annunci/111'),
  'https://trovacasa.it/foto/casa-111.jpg');
eq('pick stringa srcset larga',
  SRV.pickImageUrl('/foto/casa-400.jpg 400w, /foto/casa-1200.jpg 1200w', 'https://trovacasa.it/annunci/1'),
  'https://trovacasa.it/foto/casa-1200.jpg');
eq('nessuna foto trovacasa resta vuota',
  SRV.extractPageImage('<html><body><img src="/assets/logo.png">Nessuna foto</body></html>', 'https://trovacasa.it/annunci/1'), '');

console.log('\n' + pass + ' passati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
