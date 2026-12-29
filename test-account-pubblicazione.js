// Test Fase 0 P0 account + pubblicazione OM.
// Server locale isolato, dati temporanei, finto endpoint email su 127.0.0.1:
// nessun invio reale, nessun account sul live.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('OK  ', name); } else { fail++; console.log('FAIL', name, extra == null ? '' : JSON.stringify(extra)); } };
const eq = (name, got, want) => ok(name + ' => ' + JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want), got);

function sessionFrom(r,j){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get('set-cookie')||''];const cookie=sc.map(x=>String(x).split(';')[0]).filter(Boolean).join('; ');return cookie?{cookie,csrf:j.csrfToken||'',setCookie:sc.join('\n')}:null;}
async function req(base, method, p, body, token) {
  const r = await fetch(base + p, {
    method, headers: Object.assign({ 'content-type': 'application/json', origin: base }, token ? { cookie: token.cookie, 'x-om-csrf': token.csrf } : {}),
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j, session: sessionFrom(r,j) };
}
async function waitHealth(base) {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return {ok:(await r.text())==='ok'}; } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('server non partito: ' + base);
}
async function waitStored(file, predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (predicate(stored)) return stored;
    } catch (e) { lastError = e; }
    await new Promise(r => setTimeout(r, 25));
  }
  throw new Error('dati aggiornati non trovati in ' + file + (lastError ? ': ' + lastError.message : ''));
}
function startServer(port, extraEnv) {
  const dataFile = path.join(os.tmpdir(), 'om-test-' + port + '-' + Date.now() + '.json');
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile,
    SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '', ...extraEnv };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
  return { child, dataFile, log: () => log };
}
const listingBody = {
  operation: 'vendita', type: 'Appartamento', title: 'Trilocale luminoso di prova OM',
  description: 'Descrizione di prova abbastanza lunga per la scheda annuncio OM locale.',
  price: 250000, currency: 'EUR', city: 'Milano', zone: 'Navigli', country: 'Italia',
  sqm: 90, rooms: 3, bathrooms: 1, photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true,
};

(async () => {
  // ---------- Istanza 1: email NON configurata (fallback onesto) ----------
  const s1 = startServer(3321, { OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_EMAIL_FROM: '' });
  const b1 = 'http://127.0.0.1:3321';
  try {
    const health = await waitHealth(b1);
    eq('health ok', health.ok, true);
    const home = await fetch(b1 + '/');
    eq('home HTTP', home.status, 200);
    const homeHtml = await home.text();
    ok('home: form password dimenticata', homeHtml.includes('modalForgotForm'));
    ok('home: form nuova password', homeHtml.includes('modalResetForm'));

    const st = await req(b1, 'GET', '/api/auth/email-status');
    eq('email non configurata dichiarata', st.j.configured, false);
    eq('mittente unico OM', st.j.from, 'info@omhome.it');

    let r = await req(b1, 'POST', '/api/auth/register', { name: 'P', email: 'non-valida', password: 'corta', consent: true });
    eq('registrazione invalida rifiutata', r.status, 400);
    r = await req(b1, 'POST', '/api/auth/register', { name: 'Paolo Prova', email: 'prova1@example.it', password: 'password-prova-1', role: 'privato', consent: false });
    eq('registrazione senza consenso rifiutata', r.status, 400);

    r = await req(b1, 'POST', '/api/auth/register', { name: 'Paolo Prova', email: 'prova1@example.it', password: 'password-prova-1', role: 'privato', consent: true });
    eq('registrazione valida', r.status, 201);
    ok('sessione cookie HttpOnly presente, token assente dal JSON', !!r.session && /om_session=.*HttpOnly/i.test(r.session.setCookie) && !r.j.token && r.j.sessionMode==='httponly-cookie', {session:!!r.session,setCookie:r.session&&r.session.setCookie.replace(/=[^;]+/g,'=***'),token:!!r.j.token,mode:r.j.sessionMode});
    eq('emailVerified false alla registrazione', r.j.user.emailVerified, false);
    eq('invio email dichiarato non attivo (nessun finto invio)', r.j.emailDelivery.sent, false);
    const tok1 = r.session;

    r = await req(b1, 'POST', '/api/auth/register', { name: 'Altro', email: 'prova1@example.it', password: 'password-prova-2', role: 'privato', consent: true });
    eq('email duplicata rifiutata', r.status, 400);

    r = await req(b1, 'POST', '/api/auth/login', { email: 'prova1@example.it', password: 'sbagliata-123' });
    eq('login password sbagliata', r.status, 401);
    r = await req(b1, 'POST', '/api/auth/login', { email: 'inesistente@example.it', password: 'password-prova-1' });
    eq('login email inesistente stesso errore', r.status, 401);
    r = await req(b1, 'POST', '/api/auth/login', { email: 'prova1@example.it', password: 'password-prova-1' });
    eq('login corretto', r.status, 200);
    eq('nome utente in area personale', r.j.user.name, 'Paolo Prova');

    r = await req(b1, 'POST', '/api/listings', listingBody);
    eq('pubblicazione senza login rifiutata', r.status, 401);
    r = await req(b1, 'GET', '/api/my/listings');
    eq('miei annunci senza login rifiutati', r.status, 401);

    // Fallback onesto: email non configurata -> pubblicazione consentita e dichiarata.
    r = await req(b1, 'POST', '/api/listings', listingBody, tok1);
    eq('pubblicazione da loggato (fallback email non attiva)', r.status, 201);
    const annId = r.j.listing.id;
    ok('annuncio con id', !!annId);

    r = await req(b1, 'GET', '/api/listings?city=Milano');
    ok('annuncio visibile pubblicamente', r.j.listings.some(L => L.id === annId));
    ok('annuncio pubblico senza ownerId', r.j.listings.every(L => !('ownerId' in L)));

    r = await req(b1, 'PATCH', '/api/listings/' + annId, { ...listingBody, title: 'Trilocale modificato di prova OM', price: 240000 }, tok1);
    eq('modifica annuncio proprio', r.status, 200);
    eq('titolo modificato', r.j.listing.title, 'Trilocale modificato di prova OM');
    eq('prezzo modificato', r.j.listing.price, 240000);

    r = await req(b1, 'POST', '/api/auth/forgot-password', { email: 'prova1@example.it' });
    eq('forgot senza email configurata: risposta onesta', r.j.emailConfigured, false);
    ok('forgot dichiara nessun invio', /non abbiamo inviato nulla/.test(r.j.message), r.j.message);

    r = await req(b1, 'POST', '/api/auth/resend-verification', {}, tok1);
    eq('reinvio verifica senza servizio: 503 onesto', r.status, 503);

    r = await req(b1, 'POST', '/api/auth/logout', {}, tok1);
    eq('logout', r.status, 200);
    r = await req(b1, 'GET', '/api/me', null, tok1);
    eq('sessione invalidata dopo logout', r.status, 401);

    const stored = await waitStored(s1.dataFile, x => x.users?.[0]?.email === 'prova1@example.it' && x.listings?.some(L => L.id === annId && L.title === 'Trilocale modificato di prova OM') && x.sessions && Object.keys(x.sessions).length > 0);
    ok('password mai in chiaro nello store', !JSON.stringify(stored).includes('password-prova-1'));
    ok('password con hash scrypt + salt', stored.users[0].pwHash.length === 128 && stored.users[0].salt.length === 32);
    ok('token sessione solo hash nello store', Object.keys(stored.sessions).every(k => /^[0-9a-f]{64}$/.test(k)));

    const search = await req(b1, 'GET', '/api/search?city=Milano&country=Italia&mode=sale');
    ok('ricerca locale senza chiavi esterne risponde (0 atteso dichiarato)', search.status === 200 && typeof search.j.count === 'number', search.j.count);
    console.log('INFO ricerca locale Milano count =', search.j.count, '(senza chiavi esterne: 0 dichiarato, nessun risultato inventato)');
  } finally { s1.child.kill(); try { fs.unlinkSync(s1.dataFile); } catch (e) {} }

  // ---------- Istanza 2: email configurata su finto endpoint locale ----------
  const mails = [];
  const mailServer = http.createServer((req2, res) => {
    let body = ''; req2.on('data', c => { body += c; });
    req2.on('end', () => { try { mails.push(JSON.parse(body)); } catch (e) {} res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); });
  });
  await new Promise(r => mailServer.listen(3323, '127.0.0.1', r));
  const s2 = startServer(3322, {
    OM_EMAIL_API_URL: 'http://127.0.0.1:3323/email', OM_EMAIL_API_KEY: 'chiave-test-locale',
    OM_EMAIL_FROM: 'info@omhome.it', OM_PUBLIC_URL: 'http://127.0.0.1:3322',
  });
  const b2 = 'http://127.0.0.1:3322';
  try {
    await waitHealth(b2);
    let r = await req(b2, 'GET', '/api/auth/email-status');
    eq('email configurata dichiarata', r.j.configured, true);

    r = await req(b2, 'POST', '/api/auth/register', { name: 'Maria Prova', email: 'prova2@example.it', password: 'password-prova-9', role: 'privato', consent: true });
    eq('registrazione con email attiva', r.status, 201);
    eq('email di verifica inviata (endpoint locale)', r.j.emailDelivery.sent, true);
    const tok2 = r.session;
    eq('una email catturata', mails.length, 1);
    eq('mittente email', mails[0].from, 'info@omhome.it');
    eq('destinatario email', mails[0].to, 'prova2@example.it');
    const verifyToken = (mails[0].text.match(/verify=([0-9a-f]{64})/) || [])[1];
    ok('link verifica con token', !!verifyToken);

    r = await req(b2, 'POST', '/api/listings', listingBody, tok2);
    eq('pubblicazione bloccata se email non verificata', r.status, 403);
    eq('codice blocco verifica', r.j.code, 'EMAIL_NOT_VERIFIED');

    r = await req(b2, 'POST', '/api/auth/verify-email', { token: 'f'.repeat(64) });
    eq('token verifica falso rifiutato', r.status, 400);
    r = await req(b2, 'POST', '/api/auth/verify-email', { token: verifyToken });
    eq('verifica email con link', r.status, 200);
    r = await req(b2, 'POST', '/api/auth/verify-email', { token: verifyToken });
    eq('token verifica monouso', r.status, 400);

    r = await req(b2, 'GET', '/api/me', null, tok2);
    eq('area personale: email verificata', r.j.user.emailVerified, true);

    r = await req(b2, 'POST', '/api/listings', listingBody, tok2);
    eq('pubblicazione dopo verifica', r.status, 201);
    const ann2 = r.j.listing.id;
    r = await req(b2, 'PATCH', '/api/listings/' + ann2, { status: 'pausa' }, tok2);
    eq('pausa annuncio', r.j.listing.status, 'pausa');
    r = await req(b2, 'GET', '/api/listings?city=Milano');
    ok('annuncio in pausa non pubblico', !r.j.listings.some(L => L.id === ann2));

    // Reset password completo
    r = await req(b2, 'POST', '/api/auth/forgot-password', { email: 'prova2@example.it' });
    eq('forgot con email attiva', r.j.emailConfigured, true);
    eq('email reset catturata', mails.length, 2);
    const resetToken = (mails[1].text.match(/reset=([0-9a-f]{64})/) || [])[1];
    ok('link reset con token', !!resetToken);
    r = await req(b2, 'POST', '/api/auth/reset-password', { token: resetToken, newPassword: 'corta' });
    eq('reset password troppo corta rifiutato', r.status, 400);
    r = await req(b2, 'POST', '/api/auth/reset-password', { token: resetToken, newPassword: 'nuova-password-10' });
    eq('reset password riuscito', r.status, 200);
    r = await req(b2, 'GET', '/api/me', null, tok2);
    eq('sessioni invalidate dopo reset', r.status, 401);
    r = await req(b2, 'POST', '/api/auth/login', { email: 'prova2@example.it', password: 'password-prova-9' });
    eq('vecchia password non funziona più', r.status, 401);
    r = await req(b2, 'POST', '/api/auth/login', { email: 'prova2@example.it', password: 'nuova-password-10' });
    eq('login con nuova password', r.status, 200);
    r = await req(b2, 'POST', '/api/auth/reset-password', { token: resetToken, newPassword: 'altra-password-11' });
    eq('token reset monouso', r.status, 400);

    const stored2 = await waitStored(s2.dataFile, x => x.users?.[0]?.email === 'prova2@example.it' && x.users[0].emailVerified === true && !x.users[0].resetTokenHash && x.listings?.some(L => L.id === ann2 && L.status === 'pausa'));
    ok('token verifica/reset mai in chiaro nello store', !JSON.stringify(stored2).includes(verifyToken) && !JSON.stringify(stored2).includes(resetToken));
  } finally { s2.child.kill(); mailServer.close(); try { fs.unlinkSync(s2.dataFile); } catch (e) {} }

  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST', e); process.exit(1); });
