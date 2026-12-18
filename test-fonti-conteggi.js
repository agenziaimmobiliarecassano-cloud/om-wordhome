'use strict';
// /fonti, /stato, /come-funziona: conteggi dinamici dal registro
// (12.707 totali / 1.366 selezionabili / 11.341 disabilitati), mai i vecchi
// 1.929/563, e niente cache lunga che mostri totali stale dopo un deploy.
const assert = require('assert');
const { spawn } = require('child_process');
(async () => {
  const port = 18778;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', d => log += d);
  child.stderr.on('data', d => log += d);
  try {
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++) {
      try {
        const r = await fetch('http://127.0.0.1:' + port + '/api/health');
        if (r.status === 200) ready = true;
      } catch (e) { /* non ancora in listen */ }
      if (!ready) await new Promise(r => setTimeout(r, 50));
    }
    assert(ready, 'server non pronto: ' + log);
    for (const slug of ['fonti', 'stato', 'come-funziona']) {
      const r = await fetch('http://127.0.0.1:' + port + '/' + slug);
      assert.strictEqual(r.status, 200, slug);
      assert(/no-cache/.test(r.headers.get('cache-control') || ''), slug + ' cache-control: ' + r.headers.get('cache-control'));
      const html = await r.text();
      for (const ok of ['12.707', '1.366', '11.341']) assert(html.includes(ok), slug + ' manca ' + ok);
      for (const bad of ['1.929', '1.822', '563 disabilitati']) assert(!html.includes(bad), slug + ' conteggio obsoleto ' + bad);
      console.log('PASS /' + slug + ' 12.707/1.366/11.341 no-cache');
    }
    console.log('test-fonti-conteggi OK');
  } finally {
    child.kill();
  }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
