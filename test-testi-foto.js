// Test locali testi sporchi / foto / tipo commerciale — casi audit live
// Milano 2026-12-17 ricostruiti + regressioni. Esegui: node test-testi-foto.js
const fs = require('fs');
const s = require('./server.js');
let pass = 0, fail = 0;
function eq(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + label + ' => ' + JSON.stringify(got) + (ok ? '' : ' (atteso ' + JSON.stringify(want) + ')'));
  ok ? pass++ : fail++;
}
function has(label, text, needle) { eq(label + ' contiene', String(text).includes(needle), true); }
function hasNot(label, text, needle) { eq(label + ' senza', String(text).toLowerCase().includes(String(needle).toLowerCase()), false); }

// --- Testi sporchi: suffissi portale, residui, telefoni, ripetizioni ---
let t = s.cleanListingText('Trilocale luminoso in via Roma 10, Milano Milano, balcone e cantina. Vedi mappa - idealista, N.1 in Italia', { title: 'Trilocale via Roma' });
has('via conservata', t, 'via Roma 10'); hasNot('suffisso idealista', t, 'idealista');
hasNot('vedi mappa', t, 'Vedi mappa'); hasNot('citta ripetuta', t, 'Milano Milano');

t = s.cleanListingText('Bilocale ristrutturato vicino alla metro #vendita #milano. Telefono agenzia 333 123 4567, chiama ora. Servizio erogato tra le 9 e le 18. Tua da 724 €/mese.', {});
has('caratteristica conservata', t, 'vicino alla metro'); hasNot('cancelletto', t, '#');
hasNot('telefono', t, '333'); hasNot('servizio erogato', t, 'Servizio erogato');
hasNot('rata mensile in vendita', t, '724');

t = s.cleanListingTitle("3.5 vani 1'100'000EUR/mese No Number - Casa.it", {});
has('titolo vani conservati', t, '3.5 vani'); hasNot('titolo prezzo/mese', t, 'mese');
hasNot('titolo No Number', t, 'No Number'); hasNot('titolo Casa.it', t, 'Casa.it');

t = s.cleanListingText('Appartamento con soggiorno ampio. Appartamento con soggiorno ampio. Cucina abitabile e due bagni ristr', {});
eq('frase ripetuta una volta', (t.match(/soggiorno ampio/g) || []).length, 1);
hasNot('frammento troncato', t, 'ristr');

t = s.cleanListingText('Trilocale in vendita a Milano Trilocale luminoso con balcone in zona Navigli, terzo piano con ascensore.', { title: 'Trilocale in vendita a Milano' });
hasNot('titolo ripetuto in descrizione', t, 'Trilocale in vendita a Milano');
has('zona conservata', t, 'Navigli');

// Affitto: il mensile e il prezzo vero, non va tolto dal testo.
t = s.cleanListingText('Bilocale in affitto, 1.200 €/mese, spese incluse, vicino alla metro.', { rent: true });
has('affitto mensile conservato', t, '1.200');

// Troncamento a parola intera con ellissi.
t = s.truncateClean('Parola '.repeat(80).trim(), 60);
eq('troncamento lunghezza', t.length <= 61, true); has('troncamento ellissi', t, '…');
eq('testo corto invariato', s.truncateClean('Bilocale luminoso', 420), 'Bilocale luminoso');

// --- Foto: estrazione onesta, mai logo/placeholder/inventata ---
eq('pick array con logo prima', s.pickImageUrl(['https://x.it/logo.png', 'https://x.it/foto/casa.jpg'], 'https://x.it/annuncio/1'), 'https://x.it/foto/casa.jpg');
eq('pick oggetto url', s.pickImageUrl({ url: '/media/foto1.jpg' }, 'https://portale.it/annunci/123'), 'https://portale.it/media/foto1.jpg');
eq('pick placeholder scartato', s.pickImageUrl('https://x.it/no-image.jpg', 'https://x.it/a'), '');
eq('pick vuoto', s.pickImageUrl('', 'https://x.it/a'), '');

let html = '<meta content="https://cdn.portale.it/foto/annuncio-123-1200x800.jpg" property="og:image"><meta property="og:description" content="Trilocale">';
eq('og:image content prima di property', s.extractPageImage(html, 'https://portale.it/annunci/123'), 'https://cdn.portale.it/foto/annuncio-123-1200x800.jpg');
html = '<script type="application/ld+json">{"@type":"RealEstateListing","image":["https://cdn.x.it/media/casa-1.jpg"]}</script>';
eq('json-ld image array', s.extractPageImage(html, 'https://x.it/a/1'), 'https://cdn.x.it/media/casa-1.jpg');
html = '<img src="/assets/logo.svg"><img data-src="/foto/immobile-456.jpg" src="/assets/placeholder.png"><img srcset="/foto/immobile-456-400.jpg 400w, /foto/immobile-456-1200x800.jpg 1200w">';
eq('srcset foto annuncio, no logo', s.extractPageImage(html, 'https://trovacasa.it/annunci/456'), 'https://trovacasa.it/foto/immobile-456-1200x800.jpg');
eq('nessuna foto in pagina', s.extractPageImage('<html><body>Nessuna immagine</body></html>', 'https://x.it/a'), '');

// Placeholder frontend: presente in index e om-app, foto rotta non lascia vuoto.
const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
has('placeholder index', index, 'phPlaceholder'); has('placeholder testo index', index, 'Foto nell');
has('placeholder om-app', omapp, 'phPlaceholder'); has('badge commerciale index', index, 'kindLabel');

// --- Tipo: commerciale declassato di default, primo se richiesto ---
eq('negozio commerciale', s.listingKind('Negozio in vendita via Saccardo', 'Locale commerciale 118 mq', 'https://x.it/annunci/1'), 'commerciale');
eq('trilocale residenziale', s.listingKind('Trilocale via Lomellina', '135 mq, balcone', 'https://x.it/annunci/2'), 'residenziale');
eq('ambiguo vuoto', s.listingKind('Immobile via Roma 10', 'Da vedere', 'https://x.it/annunci/3'), '');
eq('appartamento con ufficio in descrizione', s.listingKind('Appartamento con studio', 'Possibile uso ufficio', 'https://x.it/annunci/4'), 'residenziale');

const cards = [
  { title: 'Negozio via Saccardo', kind: 'commerciale', image: 'a.jpg', priceNum: 354000, sqmNum: 118, roomsNum: 3 },
  { title: 'Trilocale via Lomellina', kind: 'residenziale', image: 'b.jpg', priceNum: 690000, sqmNum: 135, roomsNum: 3 },
  { title: 'Bilocale senza foto', kind: 'residenziale', image: '', priceNum: 200000, sqmNum: 60, roomsNum: 2 },
];
eq('default: residenziale con foto prima, commerciale ultimo',
  s.rankSearchResults(cards, '').map(r => r.title),
  ['Trilocale via Lomellina', 'Bilocale senza foto', 'Negozio via Saccardo']);
eq('tipo Commerciale: commerciale primo',
  s.rankSearchResults(cards, 'Commerciale')[0].title, 'Negozio via Saccardo');
eq('tipo Appartamento: commerciale declassato',
  s.rankSearchResults(cards, 'Appartamento').at(-1).title, 'Negozio via Saccardo');

// --- Due prezzi plausibili: vince solo quello esplicito etichettato ---
eq('prezzo esplicito in descrizione', s.priceInfo('Vendita via San Senatore 5 410.000 €. Prezzo di vendita: 395.000 €, 90 mq').n, 395000);
eq('due prezzi nudi: primo, nessuna scelta a intuito', s.priceInfo('Vendita via San Senatore 5 410.000 €, descrizione 395.000 €, 90 mq').n, 410000);
eq('flag explicit', s.priceInfo('Prezzo: 395.000 €').explicit, true);

// Regressione live 2026-12-17: badge commerciale senza + rompeva renderRes
has('badge commerciale concatenato con +', index, "esc(x.kindLabel)+'</span>':'')+(x.sqm?");
eq('nessuna chiamata stringa badge', index.includes("esc(x.kindLabel)+'</span>':'')(x.sqm?"), false);

console.log('\n' + pass + ' passati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
