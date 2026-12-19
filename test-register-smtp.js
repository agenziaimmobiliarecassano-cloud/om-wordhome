// Register.it SMTP provider: fake SMTP locale, nessuna email reale/credenziale.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const { spawn } = require('child_process');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('PASS', n); };
async function req(base, method, p, body) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const tx = await r.text(); let j = null; try { j = JSON.parse(tx); } catch {}
  return { status: r.status, tx, j };
}
async function wait(base) { for (let i = 0; i < 80; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 250)); } throw Error('server non pronto'); }
(async () => {
  const lines = []; let dataMode = false, data = '';
  const fake = net.createServer(sock => {
    sock.setEncoding('utf8'); sock.write('220 fake ESMTP\r\n');
    let buf = '';
    sock.on('data', chunk => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, idx); buf = buf.slice(idx + 2);
        if (dataMode) {
          if (line === '.') { dataMode = false; sock.write('250 OK queued\r\n'); }
          else data += line + '\n';
          continue;
        }
        lines.push(line);
        if (line.startsWith('EHLO')) sock.write('250-fake\r\n250 AUTH LOGIN\r\n');
        else if (line === 'AUTH LOGIN') sock.write('334 VXNlcm5hbWU6\r\n');
        else if (line === Buffer.from('info@omhome.it').toString('base64')) sock.write('334 UGFzc3dvcmQ6\r\n');
        else if (line === Buffer.from('password-test-locale').toString('base64')) sock.write('235 authenticated\r\n');
        else if (line.startsWith('MAIL FROM:')) sock.write('250 OK\r\n');
        else if (line.startsWith('RCPT TO:')) sock.write('250 OK\r\n');
        else if (line === 'DATA') { dataMode = true; sock.write('354 End data with <CR><LF>.<CR><LF>\r\n'); }
        else if (line === 'QUIT') sock.write('221 Bye\r\n');
        else sock.write('500 unknown\r\n');
      }
    });
  });
  await new Promise(r => fake.listen(0, '127.0.0.1', r));
  const smtpPort = fake.address().port;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-register-smtp-')), dataFile = path.join(dir, 'data.json');
  const port = 3407, base = 'http://127.0.0.1:' + port;
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '',
    OM_EMAIL_PROVIDER: 'register', OM_EMAIL_FROM: 'info@omhome.it', OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '',
    OM_SMTP_HOST: '127.0.0.1', OM_SMTP_PORT: String(smtpPort), OM_SMTP_SECURE: 'false',
    OM_SMTP_USER: 'info@omhome.it', OM_SMTP_PASSWORD: 'password-test-locale',
    OM_PUBLIC_URL: base, BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; child.stdout.on('data', d => log += d); child.stderr.on('data', d => log += d);
  try {
    await wait(base);
    let r = await req(base, 'GET', '/api/auth/email-status');
    ok('email-status register-smtp configurata', r.j.configured === true && r.j.provider === 'register-smtp' && r.j.from === 'info@omhome.it');
    ok('nessun segreto in email-status', !JSON.stringify(r.j).includes('password-test-locale'));
    r = await req(base, 'POST', '/api/strutture/opt-in', { structureName: 'B&B SMTP Test', structureType: 'bnb', city: 'Roma', email: 'smtp.test@example.it', privacyAck: true, marketingConsent: true });
    ok('opt-in invia conferma via SMTP', r.status === 201 && r.j.emailDelivery === 'sent');
    ok('AUTH LOGIN e envelope corretti', lines.includes('MAIL FROM:<info@omhome.it>') && lines.includes('RCPT TO:<smtp.test@example.it>'));
    const decoded = data.split('\n').filter(l => /^[A-Za-z0-9+/=]{20,}$/.test(l.trim()))
      .map(l => Buffer.from(l.trim(), 'base64').toString('utf8')).join('');
    const confirm = (decoded.match(/\/strutture\/conferma\?token=([A-Za-z0-9_-]+)/) || [])[1];
    const unsub = (decoded.match(/\/strutture\/disiscrizione\?token=([A-Za-z0-9_-]+)/) || [])[1];
    ok('MIME con link conferma/disiscrizione', !!confirm && !!unsub && data.includes('multipart/alternative'));
    r = await req(base, 'POST', '/api/strutture/confirm', { token: confirm });
    ok('double opt-in confermato', r.status === 200 && r.j.status === 'confirmed');
    r = await req(base, 'POST', '/api/strutture/unsubscribe', { token: unsub });
    ok('revoca funzionante', r.status === 200 && r.j.status === 'unsubscribed');
    ok('password mai nei log', !log.includes('password-test-locale'));
    console.log('REGISTER SMTP PASS', pass);
  } finally { child.kill('SIGTERM'); fake.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
