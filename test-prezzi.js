// Test locali prezzi/locali/mq — casi audit live Milano 2026-12-17
// ricostruiti in modo plausibile + regressioni. Esegui: node test-prezzi.js
const s = require('./server.js');
let pass = 0, fail = 0;
function eq(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + label + ' => ' + JSON.stringify(got) + (ok ? '' : ' (atteso ' + JSON.stringify(want) + ')'));
  ok ? pass++ : fail++;
}
const price = (t, o) => s.priceInfo(t, o).n;

// --- Audit: civico fuso nel prezzo (schede trovacasa Milano) ---
eq('Rasori 12 + 460.000', price('Appartamento in vendita Via Giovanni Rasori 12 460.000 € 3 locali 100 mq'), 460000);
eq('civico 21 + 115.000', price('Vendita Via Esempio 21 115.000 €'), 115000);
eq('civico 309 + 125.000', price('Vendita Via Esempio 309 125.000 €'), 125000);
eq('civico 217 + 130.000', price('Vendita Via Esempio 217 130.000 €'), 130000);
eq('civico+prezzo senza valuta, contesto EUR', price('EUR Via Giovanni Rasori 12 460.000'), 460000);
eq('prezzo prima del civico', price('Prezzo 460.000 € Via Giovanni Rasori 12'), 460000);

// --- Regressioni prezzi normali ---
eq('italiano intero 218.000', price('Vendita appartamento Milano € 218.000 3 locali 90 mq'), 218000);
eq('218.000 seguito da locali', price('€ 218.000 3 locali'), 218000);
eq('AED grande virgole', price('Villa Dubai AED 58,000,000 5 bedrooms'), 58000000);
eq('AED senza valuta accanto, contesto', price('58,000,000 - Property Finder AED'), 58000000);
eq('affitto mensile', price('Affitto Milano 1.200 €/mese 2 locali 60 mq', { rent: true }), 1200);
eq('mensile escluso in vendita', price('Vendita Milano 1.100.000 €/mese'), 0);
eq('apostrofo migliaia, mensile escluso in vendita', price("Vendita Milano 1'100'000EUR/mese"), 0);
eq('apostrofo migliaia vendita', price("Vendita Milano 1'100'000 EUR"), 1100000);
eq('euro/mq escluso, totale preso', price('Prezzo 3.884 €/mq totale 388.400 € 100 mq'), 388400);
eq('spese e rata escluse', price('Vendita Milano 395.000 € spese condominiali 200 € rata mutuo 900 €'), 395000);
eq('sotto soglia vendita = assente', price('Vendita Milano 9.500 €'), 0);
eq('spazi con valuta prima', price('€ 460 000'), 460000);
eq('spazi AED valuta prima', price('AED 1 250 000'), 1250000);
eq('spazi con etichetta prezzo', price('Prezzo: 460 000 €'), 460000);
eq('spazi 460 000 euro', price('Vendita Milano 460 000 €'), 460000);
eq('spazi ambigui senza contesto = assente', price('Vendita Milano 1 250 000 €'), 0);
eq('mila', price('Vendita Milano 460 mila €'), 460000);

// --- Locali ---
eq('trilocale + 1 locali concatenato', s.roomsNum('Trilocale in vendita Milano 135 mq 1 locali'), 3);
eq('tri-locale', s.roomsNum('tri-locale 135 mq 1 locali'), 3);
eq('bilocale + 1 locali', s.roomsNum('Bilocale Milano 80 mq 1 locali'), 2);
eq('villa 7 locali, monolocale in descrizione', s.roomsNum('Villa Milano 266 mq 7 locali con dependance monolocale'), 7);
eq('espliciti in conflitto = assente', s.roomsNum('Villa 266 mq 1 locali 7 locali'), 0);
eq('etichetta locali: 7', s.roomsNum('Villa 266 mq locali: 7'), 7);
eq('tre locali in lettere', s.roomsNum('Appartamento tre locali 90 mq'), 3);
eq('2 camere', s.roomsNum('Appartamento 90 mq 2 camere 1 bagno'), 2);
eq('monolocale', s.roomsNum('Monolocale Milano 35 mq'), 1);
eq('nessun dato locali', s.roomsNum('Appartamento Milano 90 mq'), 0);

// --- Mq ---
eq('villa 1 337 mq concatenato', s.sqmNum('Villa Milano 1 337 mq 7 locali'), 337);
eq('negozio 1 118 mq concatenato', s.sqmNum('Negozio Milano 1 118 mq'), 118);
eq('3 103 mq locali+mq', s.sqmNum('Appartamento Milano 3 103 mq'), 103);
eq('3103 mq trilocale', s.sqmNum('Trilocale Milano 3103 mq'), 103);
eq('1337 e 337 in conflitto', s.sqmNum('Villa Milano 1337 mq superficie 337 mq'), 337);
eq('villa 337 mq normale', s.sqmNum('Villa Milano 337 mq 7 locali'), 337);
eq('villa 1.337 mq con punto', s.sqmNum('Villa Milano 1.337 mq'), 1337);
eq('superficie etichetta spazi', s.sqmNum('Villa Milano superficie: 1 337 mq'), 1337);
eq('ft2 convertiti', s.sqmNum('Casa 1,821 ft2 3 bedrooms'), 169);
eq('balcone escluso', s.sqmNum('Appartamento 90 mq balcone 12 mq'), 90);
eq('trilocale 135 mq', s.sqmNum('Trilocale Milano 135 mq'), 135);

console.log('\n' + pass + ' passati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
