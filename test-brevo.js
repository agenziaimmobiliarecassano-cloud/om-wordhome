// Test invio email Brevo OM: finto server Brevo su 127.0.0.1 cattura
// header/body. Nessuna chiave reale, nessun invio reale, nessun push.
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
  const j=await r.json().catch(()=>({})); return { status:r.status,j,session:sessionFrom(r,j) };
}
async function waitHealth(base) {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('server non partito: ' + base);
}
const listingBody = {
  operation: 'vendita', type: 'Appartamento', title: 'Trilocale prova Brevo OM',
  description: 'Descrizione di prova abbastanza lunga per la scheda annuncio OM locale.',
  price: 250000, currency: 'EUR', city: 'Milano', zone: 'Navigli', country: 'Italia',
  sqm: 90, rooms: 3, bathrooms: 1, photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true,
};
function assertBrevoMail(label, mail, toEmail) {
  ok(label + ': catturata', !!mail);
  if (!mail) return;
  eq(label + ': header api-key', mail.headers['api-key'], 'chiave-brevo-test-locale');
  ok(label + ': nessun Authorization Bearer', !mail.headers.authorization, mail.headers.authorization);
  ok(label + ': nessun x-api-key generico', !mail.headers['x-api-key'], mail.headers['x-api-key']);
  eq(label + ': content-type json', mail.headers['content-type'], 'application/json');
  eq(label + ': sender solo OM', mail.body.sender, { email: 'info@omhome.it', name: 'OM HOME' });
  ok(label + ': htmlContent presente', typeof mail.body.htmlContent === 'string' && mail.body.htmlContent.includes('<html'));
  eq(label + ': to formato Brevo', mail.body.to, [{ email: toEmail }]);
  ok(label + ': subject presente', typeof mail.body.subject === 'string' && mail.body.subject.length > 3, mail.body.subject);
  ok(label + ': textContent presente', typeof mail.body.textContent === 'string' && mail.body.textContent.length > 20);
  ok(label + ': niente campi generici from/text', !('from' in mail.body) && !('text' in mail.body), Object.keys(mail.body));
}

(async () => {
  // Configurazione: rilevamento Brevo da URL e da provider, endpoint canonico,
  // mittente diverso rifiutato. emailConfig legge le env a ogni chiamata.
  const app = require('./app.js');
  const saved = { ...process.env };
  const setEnv = e => { for (const k of ['OM_EMAIL_API_URL', 'OM_EMAIL_API_KEY', 'OM_EMAIL_FROM', 'OM_EMAIL_PROVIDER']) delete process.env[k]; Object.assign(process.env, e); };
  setEnv({ OM_EMAIL_API_URL: 'https://api.brevo.com/v3/smtp/email', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  let cfg = app.emailConfig();
  eq('URL brevo.com => provider brevo', cfg.provider, 'brevo');
  eq('URL brevo.com => endpoint canonico', cfg.url, 'https://api.brevo.com/v3/smtp/email');
  eq('URL brevo.com => configurata', cfg.configured, true);
  setEnv({ OM_EMAIL_PROVIDER: 'brevo', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  cfg = app.emailConfig();
  eq('provider=brevo senza URL => endpoint canonico', cfg.url, 'https://api.brevo.com/v3/smtp/email');
  eq('provider=brevo senza URL => configurata', cfg.configured, true);
  setEnv({ OM_EMAIL_PROVIDER: 'brevo', OM_EMAIL_API_KEY: 'k' });
  eq('Brevo senza mittente esplicito => non configurata', app.emailConfig().configured, false);
  setEnv({ OM_EMAIL_PROVIDER: 'brevo', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'altro@example.it' });
  eq('mittente diverso da OM => non configurata', app.emailConfig().configured, false);
  setEnv({ OM_EMAIL_API_URL: 'https://example.it/email', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  cfg = app.emailConfig();
  eq('URL non Brevo => fallback generico', cfg.provider, 'generic');
  eq('fallback generico mantiene URL', cfg.url, 'https://example.it/email');
  process.env = saved;

  // Flusso completo su finto Brevo locale.
  const mails = [];
  const fakeBrevo = http.createServer((req2, res) => {
    let body = ''; req2.on('data', c => { body += c; });
    req2.on('end', () => {
      let parsed = {}; try { parsed = JSON.parse(body); } catch (e) {}
      mails.push({ method: req2.method, url: req2.url, headers: req2.headers, body: parsed });
      res.writeHead(201, { 'content-type': 'application/json' }); res.end('{"messageId":"fake-local"}');
    });
  });
  await new Promise(r => fakeBrevo.listen(3343, '127.0.0.1', r));

  const dataFile = path.join(os.tmpdir(), 'om-test-brevo-' + Date.now() + '.json');
  const env = { ...process.env, PORT: '3341', OM_DATA_FILE: dataFile,
    SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '',
    OM_EMAIL_PROVIDER: 'brevo', OM_EMAIL_API_URL: 'http://127.0.0.1:3343/v3/smtp/email',
    OM_EMAIL_API_KEY: 'chiave-brevo-test-locale', OM_EMAIL_FROM: 'info@omhome.it',
    OM_PUBLIC_URL: 'http://127.0.0.1:3341' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const base = 'http://127.0.0.1:3341';
  try {
    await waitHealth(base);
    let r = await req(base, 'GET', '/api/auth/email-status');
    eq('email-status configurata', r.j.configured, true);
    eq('email-status provider brevo', r.j.provider, 'brevo');
    eq('email-status mittente unico', r.j.from, 'info@omhome.it');

    r = await req(base, 'POST', '/api/auth/register', { name: 'Brevo Prova', email: 'brevo-prova@example.it', password: 'password-brevo-1', role: 'privato', consent: true });
    eq('registrazione', r.status, 201);
    eq('email verifica inviata via Brevo', r.j.emailDelivery.sent, true);
    const tok = r.session;
    eq('una email catturata', mails.length, 1);
    eq('POST al path Brevo', mails[0].method + ' ' + mails[0].url, 'POST /v3/smtp/email');
    assertBrevoMail('verifica', mails[0], 'brevo-prova@example.it');
    const verifyToken = (mails[0].body.textContent.match(/verify=([0-9a-f]{64})/) || [])[1];
    ok('link verifica in textContent', !!verifyToken);

    r = await req(base, 'POST', '/api/listings', listingBody, tok);
    eq('pubblicazione bloccata non verificato', r.status, 403);
    eq('codice EMAIL_NOT_VERIFIED', r.j.code, 'EMAIL_NOT_VERIFIED');

    r = await req(base, 'POST', '/api/auth/verify-email', { token: verifyToken });
    eq('verifica email', r.status, 200);
    r = await req(base, 'POST', '/api/listings', listingBody, tok);
    eq('pubblicazione dopo verifica', r.status, 201);

    r = await req(base, 'POST', '/api/auth/forgot-password', { email: 'brevo-prova@example.it' });
    eq('forgot emailConfigured', r.j.emailConfigured, true);
    eq('email reset catturata', mails.length, 2);
    assertBrevoMail('reset', mails[1], 'brevo-prova@example.it');
    const resetToken = (mails[1].body.textContent.match(/reset=([0-9a-f]{64})/) || [])[1];
    ok('link reset in textContent', !!resetToken);
    r = await req(base, 'POST', '/api/auth/reset-password', { token: resetToken, newPassword: 'nuova-password-brevo' });
    eq('reset password', r.status, 200);

    r = await req(base, 'POST', '/api/contact', { name: 'Brevo Prova', email: 'brevo-prova@example.it', subject: 'Prova contatto Brevo', message: 'Messaggio di prova per il modulo contatti OM.', consent: true });
    eq('contatto creato', r.status, 201);
    eq('contatto: email a OM + conferma utente', mails.length, 4);
    assertBrevoMail('contatto a OM', mails[2], 'info@omhome.it');
    assertBrevoMail('contatto conferma utente', mails[3], 'brevo-prova@example.it');
    ok('contatto dichiara invio', /email inviata a OM/.test((r.j.contact && r.j.contact.emailDelivery) || ''), r.j.contact && r.j.contact.emailDelivery);
  } finally {
    child.kill(); fakeBrevo.close();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }

  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST', e); process.exit(1); });
