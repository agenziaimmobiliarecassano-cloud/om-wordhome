// Test Fase 3 Soggiorni/B&B + Fase 4 fiducia/messaggi/dashboard/Mia casa.
// Locale isolato, finto endpoint email su 127.0.0.1, nessun invio reale.
const fs = require('fs'); const os = require('os'); const path = require('path');
const http = require('http'); const { spawn } = require('child_process');
const app = require('./app.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x)); } };
const eq = (n, g, w) => ok(n + ' => ' + JSON.stringify(w), JSON.stringify(g) === JSON.stringify(w), g);
const has = (n, t, needle) => eq(n + ' contiene', String(t).includes(needle), true);
const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

// Unità: quote stagionale + sconto lungo, iCal, CSV/XML
const L = { price: 100, currency: 'EUR', cleaningFee: 20, touristTaxPerPersonNight: 2,
  seasonalPrices: [{ from: day(10), to: day(20), price: 150 }], longStayDiscounts: [{ minNights: 7, pct: 10 }] };
const q = app.stayQuote(L, day(10), day(17), 2);
eq('quote base stagionale 7x150', q.base, 1050);
eq('quote sconto lungo 10%', q.discount, 105);
eq('quote totale', q.total, 1050 - 105 + 20 + 28);
eq('iCal parse date', app.parseIcsDates('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270112\r\nEND:VEVENT\r\nEND:VCALENDAR'),
  [{ from: '2027-01-10', to: '2027-01-12' }]);
eq('CSV parse quoted', app.parseCsv('titolo,citta,prezzo\n"Trilocale, bello",Milano,300000')[0].titolo, 'Trilocale, bello');
eq('XML parse', app.parseXmlListings('<listings><listing><titolo>Bilocale Roma</titolo><prezzo>200000</prezzo></listing></listings>')[0].titolo, 'Bilocale Roma');
ok('risposte rapide presenti', app.QUICK_REPLIES.length >= 3);

const index = fs.readFileSync(__dirname + '/index.html', 'utf8');
const omapp = fs.readFileSync(__dirname + '/om-app.js', 'utf8');
['stBedrooms', 'accessibilita', 'pbSeasonPrice', 'pbLongPct', 'pbPets', 'omMyHome'].forEach(x => has('UI index ' + x, index, x));
['Dashboard', 'Import annunci agenzia CSV/XML', 'Calendario host', 'Importa date occupate iCal', 'data-reply', 'Verifica telefono', 'Mia casa salvata', 'traduzione automatica non attiva'].forEach(x => has('UI om-app ' + x, omapp, x));

async function req(base, method, p, body, token) {
  const r = await fetch(base + p, { method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { cookie: token, 'x-om-csrf': (String(token).match(/om_csrf=([^;]+)/)||[])[1]||'', host: '127.0.0.1' } : {}),
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch (e) {}
  const sc=r.headers.get('set-cookie')||''; if(sc) j.__cookie=sc.split(/,(?=\s*om_)/).map(x=>x.trim().split(';')[0]).join('; '); return { status: r.status, j, text, headers:r.headers };
}

(async () => {
  const emails = [];
  const mailSrv = http.createServer((rq, rs) => { let b = ''; rq.on('data', c => b += c); rq.on('end', () => { emails.push(JSON.parse(b)); rs.writeHead(200, { 'content-type': 'application/json' }); rs.end('{}'); }); });
  await new Promise(r => mailSrv.listen(0, '127.0.0.1', r));
  const mailPort = mailSrv.address().port;
  const port = 3343, base = 'http://127.0.0.1:' + port;
  const dataFile = path.join(os.tmpdir(), 'om-fase34-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '',
    BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '',
    OM_EMAIL_API_URL: 'http://127.0.0.1:' + mailPort + '/send', OM_EMAIL_API_KEY: 'test-key', OM_EMAIL_FROM: 'info@omhome.it',
    OM_PUBLIC_URL: base };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    let health = null;
    for (let i = 0; i < 50 && !health; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) health = {ok:(await r.text())==='ok'}; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    eq('server health', health && health.ok, true);
    eq('home 200', (await fetch(base + '/')).status, 200);

    const host = await req(base, 'POST', '/api/auth/register', { name: 'Host Prova', email: 'host.fase34@example.it', password: 'password-prova-1', role: 'host', phone: '+39 333 0000000', consent: true });
    ok('host registrato', !!host.j.__cookie, host.status);
    // verifica email dal finto endpoint
    const verifyMail = emails.find(e => /Verifica la tua email/.test(e.subject));
    ok('email verifica catturata locale', !!verifyMail);
    const vtok = (verifyMail.text.match(/verify=([a-f0-9]+)/) || [])[1];
    eq('email verificata', (await req(base, 'POST', '/api/auth/verify-email', { token: vtok })).status, 200);
    // telefono: codice via email registrata, SMS dichiarato non attivo
    const phStart = await req(base, 'POST', '/api/me/phone/start', { phone: '+39 333 0000000' }, host.j.__cookie);
    eq('phone start sms non attivo', phStart.j.smsActive, false);
    const codeMail = emails.filter(e => /Codice verifica telefono/.test(e.subject)).pop();
    const code = (codeMail.text.match(/è: (\d{6})/) || [])[1];
    eq('codice telefono sbagliato rifiutato', (await req(base, 'POST', '/api/me/phone/verify', { code: '000000' }, host.j.__cookie)).status, 400);
    const phOk = await req(base, 'POST', '/api/me/phone/verify', { code }, host.j.__cookie);
    eq('telefono verificato + badge pieno', [phOk.j.user.phoneVerified, phOk.j.user.verified], [true, true]);

    const stayBody = { operation: 'soggiorno', type: 'B&B', title: 'B&B Fase34 Molfetta mare',
      description: 'Soggiorno di prova con descrizione abbastanza lunga per la scheda OM locale Fase 3.',
      price: 100, currency: 'EUR', city: 'Molfetta', zone: 'Centro', country: 'Italia', address: 'Via Segreta 99',
      lat: 41.20123, lng: 16.59456, sqm: 70, rooms: 3, bedrooms: 2, bathrooms: 1, features: ['wifi', 'aria condizionata'],
      cin: 'IT01234567890', maxGuests: 4, beds: 2, cleaningFee: 20, touristTaxPerPersonNight: 2, minNights: 2,
      checkIn: 'dalle 15:00', checkOut: 'entro le 10:00', houseRules: 'No fumo. Animali ammessi su richiesta.',
      cancellation: 'Gratuita fino a 5 giorni prima', petsAllowed: true, accessibility: ['senza barriere', 'ascensore'],
      seasonalPrices: [{ from: day(10), to: day(20), price: 150 }], longStayDiscounts: [{ minNights: 7, pct: 10 }],
      blockedDates: [{ from: day(30), to: day(32) }], photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true };
    const stay = await req(base, 'POST', '/api/listings', stayBody, host.j.__cookie);
    eq('soggiorno pubblicato', stay.status, 201);
    const stayId = stay.j.listing.id;

    const pub = await req(base, 'GET', '/api/listings/' + stayId);
    eq('pubblico niente ownerId/indirizzo', ['ownerId' in pub.j.listing, 'address' in pub.j.listing], [false, false]);
    eq('coordinate approssimate', [pub.j.listing.lat, pub.j.listing.lng], [41.2, 16.59]);
    eq('badge verificato reale', pub.j.listing.ownerVerified, true);
    has('posizione approssimata dichiarata', pub.j.listing.locationNote, 'approssimata');

    // ricerca soggiorni filtri
    const found = await req(base, 'GET', '/api/stays?city=Molfetta&guests=2&bedroomsMin=2&pets=1&freeCancellation=1&accessibility=1&checkIn=' + day(10) + '&checkOut=' + day(17));
    eq('stays filtri trovano OM', found.j.omCount, 1);
    eq('stays quote stagionale/sconto', found.j.results[0].quote.total, 993);
    eq('stays risultato pubblico senza ownerId', 'ownerId' in found.j.results[0].listing, false);
    const notFound = await req(base, 'GET', '/api/stays?city=Molfetta&guests=2&bedroomsMin=3');
    eq('stays camere filtro stretto', notFound.j.omCount, 0);
    const blocked = await req(base, 'GET', '/api/stays?city=Molfetta&guests=2&checkIn=' + day(30) + '&checkOut=' + day(32));
    eq('stays date bloccate escluse', blocked.j.omCount, 0);

    // calendario host + iCal import/export
    const cal = await req(base, 'PATCH', '/api/listings/' + stayId + '/calendar',
      { blockedDates: [{ from: day(40), to: day(42) }], seasonalPrices: [{ from: day(50), to: day(60), price: 180 }], longStayDiscounts: [{ minNights: 14, pct: 20 }] }, host.j.__cookie);
    eq('calendario host salvato', cal.j.seasonalPrices[0].price, 180);
    const icsIn = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:' + day(70).replace(/-/g, '') + '\r\nDTEND;VALUE=DATE:' + day(72).replace(/-/g, '') + '\r\nSUMMARY:Occupato Airbnb\r\nEND:VEVENT\r\nEND:VCALENDAR';
    const imp = await req(base, 'POST', '/api/listings/' + stayId + '/calendar/import', { ics: icsIn }, host.j.__cookie);
    eq('iCal import aggiunto', imp.j.added, 1);
    const imp2 = await req(base, 'POST', '/api/listings/' + stayId + '/calendar/import', { ics: icsIn }, host.j.__cookie);
    eq('iCal import dedupe', imp2.j.added, 0);
    const icsAnon = await req(base, 'GET', '/api/listings/' + stayId + '/calendar.ics'); eq('iCal anonimo negato', icsAnon.status, 401);
    const icsOut = await req(base, 'GET', '/api/listings/' + stayId + '/calendar.ics', null, host.j.__cookie);
    has('iCal export', icsOut.text, 'BEGIN:VCALENDAR');

    // ospite: messaggio, risposta host, prenotazione, conferma, recensione
    const guest = await req(base, 'POST', '/api/auth/register', { name: 'Ospite Prova', email: 'ospite.fase34@example.it', password: 'password-prova-2', role: 'visitatore', consent: true });
    const msg = await req(base, 'POST', '/api/messages', { listingId: stayId, text: 'Buongiorno, il soggiorno è disponibile per le date indicate?' }, guest.j.__cookie);
    eq('messaggio interno inviato', msg.status, 201);
    const hostMsgs = await req(base, 'GET', '/api/messages', null, host.j.__cookie);
    ok('host vede messaggio + risposte rapide', hostMsgs.j.received.length >= 1 && hostMsgs.j.quickReplies.length >= 3);
    const reply = await req(base, 'POST', '/api/messages', { replyToId: hostMsgs.j.received[0].id, text: 'Sì, è disponibile: invii pure la richiesta.' }, host.j.__cookie);
    eq('risposta host in thread', reply.status, 201);
    const guestMsgs = await req(base, 'GET', '/api/messages', null, guest.j.__cookie);
    eq('ospite vede risposta', guestMsgs.j.received.length, 1);
    ok('notifica email messaggio via endpoint locale', emails.some(e => /Messaggio su OM/.test(e.subject)));

    const bk = await req(base, 'POST', '/api/bookings', { listingId: stayId, checkIn: day(10), checkOut: day(12), guests: 2, message: 'Arriviamo nel pomeriggio.' }, guest.j.__cookie);
    eq('prenotazione richiesta', bk.status, 201);
    has('nessun pagamento online dichiarato', bk.j.booking.note, 'I pagamenti online non sono ancora disponibili');
    const revEarly = await req(base, 'POST', '/api/reviews', { bookingId: bk.j.booking.id, stars: 5, text: 'Soggiorno bellissimo, host gentile.' }, guest.j.__cookie);
    eq('recensione prima conferma rifiutata', revEarly.status, 400);
    eq('host conferma', (await req(base, 'PATCH', '/api/bookings/' + bk.j.booking.id, { status: 'confermata' }, host.j.__cookie)).status, 200);
    // MASTER360 P4-6: recensione solo dopo checkout (qui checkout futuro)
    const rev = await req(base, 'POST', '/api/reviews', { bookingId: bk.j.booking.id, stars: 5, text: 'Soggiorno bellissimo, host gentile.' }, guest.j.__cookie);
    eq('recensione prima checkout rifiutata', rev.status, 400);
    has('recensione dopo checkout dichiarato', rev.j.error, 'dopo il check-out');
    const revs = await req(base, 'GET', '/api/reviews?listingId=' + stayId);
    eq('nessuna recensione prematura pubblicata', revs.j.reviews.length, 0);

    // segnalazione con motivo + duplicato automatico
    eq('segnalazione senza motivo rifiutata', (await req(base, 'POST', '/api/listings/' + stayId + '/report', { reason: '' }, guest.j.__cookie)).status, 400);
    eq('segnalazione con motivo', (await req(base, 'POST', '/api/listings/' + stayId + '/report', { reason: 'Foto da verificare' }, guest.j.__cookie)).status, 200);
    const dup = await req(base, 'POST', '/api/listings', stayBody, host.j.__cookie);
    ok('duplicato segnalato automatico', (dup.j.listing.warnings || []).some(w => /duplicato/i.test(w)), dup.j.listing.warnings);

    // dashboard + Mia casa
    const dash = await req(base, 'GET', '/api/my/dashboard', null, host.j.__cookie);
    ok('dashboard aggregati', dash.j.dashboard.listings >= 2 && dash.j.dashboard.messagesReceived >= 1 && dash.j.dashboard.bookingsReceived === 1, dash.j.dashboard);
    const home1 = await req(base, 'POST', '/api/my/homes', { label: 'Casa mia', city: 'Molfetta', zone: 'Centro', sqm: 90,
      estimate: { value: 180000, basis: 'Valutazione OM comparabili locali' }, reminders: [{ title: 'APE', date: day(90) }] }, guest.j.__cookie);
    eq('Mia casa salvata', home1.status, 201);
    const homeBad = await req(base, 'POST', '/api/my/homes', { label: 'Casa x', city: 'Roma', estimate: { value: 0 } }, guest.j.__cookie);
    eq('Mia casa stima inventata rifiutata', homeBad.status, 400);
    const homePatch = await req(base, 'PATCH', '/api/my/homes/' + home1.j.home.id,
      { reminders: [{ title: 'APE', date: day(90), done: true }, { title: 'Caldaia', date: day(120) }] }, guest.j.__cookie);
    eq('Mia casa promemoria aggiornati', homePatch.j.home.reminders.length, 2);

    // import agenzia CSV/XML + validazione/duplicati
    const agency = await req(base, 'POST', '/api/auth/register', { name: 'Agente Fase34', email: 'agenzia.fase34@example.it', password: 'password-prova-3', role: 'agenzia', agencyName: 'Agenzia Fase34', consent: true });
    const aMail = emails.filter(e => e.to === 'agenzia.fase34@example.it' && /Verifica/.test(e.subject)).pop();
    await req(base, 'POST', '/api/auth/verify-email', { token: (aMail.text.match(/verify=([a-f0-9]+)/) || [])[1] });
    const csv = 'titolo,descrizione,prezzo,citta,mq,vani,tipo,operazione\n' +
      'Trilocale Import CSV Milano,Descrizione import abbastanza lunga per annuncio OM.,300000,Milano,90,3,Appartamento,vendita\n' +
      'Trilocale Import CSV Milano,Descrizione import abbastanza lunga per annuncio OM.,300000,Milano,90,3,Appartamento,vendita\n' +
      'X,corta,0,,0,0,Appartamento,vendita';
    const impCsv = await req(base, 'POST', '/api/my/listings/import', { format: 'csv', content: csv, truthful: true, privacyRead: true, marketingConsent: false, consent: true }, agency.j.__cookie);
    eq('import CSV 1 ok 2 errori', [impCsv.j.imported, impCsv.j.errors.length], [1, 2]);
    const xml = '<listings><listing><titolo>Bilocale Import XML Roma</titolo><descrizione>Descrizione import XML abbastanza lunga per OM.</descrizione><prezzo>220000</prezzo><citta>Roma</citta><mq>65</mq><vani>2</vani></listing></listings>';
    const impXml = await req(base, 'POST', '/api/my/listings/import', { format: 'xml', content: xml, truthful: true, privacyRead: true, marketingConsent: false, consent: true }, agency.j.__cookie);
    eq('import XML ok', impXml.j.imported, 1);
    eq('import non agenzia rifiutato', (await req(base, 'POST', '/api/my/listings/import', { format: 'csv', content: csv, truthful: true, privacyRead: true, marketingConsent: false, consent: true }, guest.j.__cookie)).status, 403);
  } finally {
    child.kill(); mailSrv.close();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
