// Test invio email Sender transactional OM: finto server Sender su
// 127.0.0.1 cattura header/body. Nessun token reale, nessun invio reale.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('OK  ', name); } else { fail++; console.log('FAIL', name, extra == null ? '' : JSON.stringify(extra)); } };
const eq = (name, got, want) => ok(name + ' => ' + JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want), got);

async function req(base, method, p, body) {
  const r = await fetch(base + p, {
    method, headers: { 'content-type': 'application/json', origin: base },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}
async function waitHealth(base) {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('server non partito: ' + base);
}
function assertSenderMail(label, mail, toEmail) {
  ok(label + ': catturata', !!mail);
  if (!mail) return;
  eq(label + ': Authorization Bearer', mail.headers.authorization, 'Bearer token-sender-test-locale');
  ok(label + ': nessun api-key Brevo', !mail.headers['api-key'], mail.headers['api-key']);
  ok(label + ': nessun x-api-key generico', !mail.headers['x-api-key'], mail.headers['x-api-key']);
  eq(label + ': accept json', mail.headers.accept, 'application/json');
  eq(label + ': content-type json', mail.headers['content-type'], 'application/json');
  eq(label + ': from OM HOME', mail.body.from, { email: 'info@omhome.it', name: 'OM HOME' });
  eq(label + ': to formato Sender', mail.body.to, { email: toEmail });
  ok(label + ': subject presente', typeof mail.body.subject === 'string' && mail.body.subject.length > 3, mail.body.subject);
  ok(label + ': text presente', typeof mail.body.text === 'string' && mail.body.text.length > 20);
  ok(label + ': html presente', typeof mail.body.html === 'string' && mail.body.html.includes('<html'));
  ok(label + ': niente campi Brevo/generici', !('sender' in mail.body) && !('textContent' in mail.body), Object.keys(mail.body));
}

(async () => {
  const app = require('./app.js');
  const saved = { ...process.env };
  const setEnv = e => { for (const k of ['OM_EMAIL_API_URL', 'OM_EMAIL_API_KEY', 'OM_EMAIL_FROM', 'OM_EMAIL_PROVIDER']) delete process.env[k]; Object.assign(process.env, e); };

  setEnv({ OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  let cfg = app.emailConfig();
  eq('provider=sender senza URL => provider sender', cfg.provider, 'sender');
  eq('provider=sender senza URL => endpoint canonico', cfg.url, 'https://api.sender.net/v2/message/send');
  eq('provider=sender con chiave+from validi => configurata', cfg.configured, true);
  eq('provider=sender nome mittente', cfg.fromName, 'OM HOME');

  setEnv({ OM_EMAIL_API_URL: 'https://api.sender.net/v2/message/send', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  cfg = app.emailConfig();
  eq('URL api.sender.net => provider sender', cfg.provider, 'sender');
  eq('URL api.sender.net => endpoint canonico', cfg.url, 'https://api.sender.net/v2/message/send');
  eq('URL api.sender.net => configurata', cfg.configured, true);

  setEnv({ OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_FROM: 'info@omhome.it' });
  eq('sender senza chiave => non configurata', app.emailConfig().configured, false);
  setEnv({ OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_API_KEY: '   ', OM_EMAIL_FROM: 'info@omhome.it' });
  eq('sender chiave vuota/spazi => non configurata', app.emailConfig().configured, false);
  setEnv({ OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_API_KEY: 'k' });
  eq('sender senza from esplicito => non configurata', app.emailConfig().configured, false);
  setEnv({ OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'altro@example.it' });
  eq('sender from diverso da OM => non configurata', app.emailConfig().configured, false);

  setEnv({ OM_EMAIL_PROVIDER: 'brevo', OM_EMAIL_API_KEY: 'k', OM_EMAIL_FROM: 'info@omhome.it' });
  cfg = app.emailConfig();
  eq('Brevo mantenuto', cfg.provider, 'brevo');
  eq('Brevo endpoint mantenuto', cfg.url, 'https://api.brevo.com/v3/smtp/email');
  eq('Brevo configurata mantenuta', cfg.configured, true);
  process.env = saved;

  const mails = [];
  const fakeSender = http.createServer((req2, res) => {
    let body = ''; req2.on('data', c => { body += c; });
    req2.on('end', () => {
      let parsed = {}; try { parsed = JSON.parse(body); } catch (e) {}
      mails.push({ method: req2.method, url: req2.url, headers: req2.headers, body: parsed });
      res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"message":"fake-local"}');
    });
  });
  await new Promise(r => fakeSender.listen(3353, '127.0.0.1', r));

  const dataFile = path.join(os.tmpdir(), 'om-test-sender-' + Date.now() + '.json');
  const env = { ...process.env, PORT: '3351', OM_DATA_FILE: dataFile,
    SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '',
    OM_EMAIL_PROVIDER: 'sender', OM_EMAIL_API_URL: 'http://127.0.0.1:3353/v2/message/send',
    OM_EMAIL_API_KEY: 'token-sender-test-locale', OM_EMAIL_FROM: 'info@omhome.it',
    OM_PUBLIC_URL: 'http://127.0.0.1:3351' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const base = 'http://127.0.0.1:3351';
  try {
    await waitHealth(base);
    let r = await req(base, 'GET', '/api/auth/email-status');
    eq('email-status configurata', r.j.configured, true);
    eq('email-status provider sender', r.j.provider, 'sender');
    eq('email-status mittente unico', r.j.from, 'info@omhome.it');

    r = await req(base, 'POST', '/api/strutture/opt-in', {
      structureName: 'Hotel Sender Test', structureType: 'hotel', city: 'Milano',
      email: 'hotel.sender@example.it', privacyAck: true, marketingConsent: true,
    });
    eq('opt-in strutture creato pending', r.status, 201);
    eq('opt-in emailConfigured Sender', r.j.emailConfigured, true);
    eq('opt-in conferma inviata via Sender fake', r.j.emailDelivery, 'sent');
    eq('conferma utente e notifica gestore Sender catturate', mails.length, 2);
    eq('POST al path Sender', mails[0].method + ' ' + mails[0].url, 'POST /v2/message/send');
    assertSenderMail('conferma strutture', mails[0], 'hotel.sender@example.it');
    ok('link conferma in text', /\/strutture\/conferma\?token=[a-f0-9]{64}/.test(mails[0].body.text));
    ok('link conferma in html', /\/strutture\/conferma\?token=[a-f0-9]{64}/.test(mails[0].body.html));
    ok('link disiscrizione in text', /\/strutture\/disiscrizione\?token=[a-f0-9]{64}/.test(mails[0].body.text));
  } finally {
    child.kill(); fakeSender.close();
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }

  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST', e); process.exit(1); });
