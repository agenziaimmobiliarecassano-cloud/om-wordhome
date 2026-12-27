'use strict';
// Boot rapido: il catalogo 12.707 non deve bloccare require/listen.
// 1) require portal-registry senza decompressione (lazy), warmup esplicito.
// 2) server spawn: prima risposta HTTP rapida, poi health 200 con conteggi.
const assert = require('assert');
const { spawn, execFileSync } = require('child_process');

const out = execFileSync(process.execPath, ['-e', `
  const t = Date.now();
  const r = require('./portal-registry.js');
  const reqMs = Date.now() - t;
  if (r.isLoaded()) { console.error('catalogo caricato al require'); process.exit(2); }
  const light = r.lightStats();
  if (light.total !== 12707 || light.loaded !== false) { console.error('lightStats', light); process.exit(3); }
  const st = r.warmup();
  console.log(JSON.stringify({ reqMs, total: st.total, enabled: st.enabled, disabled: st.disabled, loadMs: st.loadMs }));
`], { cwd: __dirname, encoding: 'utf8' });
const boot = JSON.parse(out.trim().split('\n').pop());
assert(boot.reqMs < 1000, 'require lento: ' + boot.reqMs + 'ms');
assert.strictEqual(boot.total, 12707);
assert.strictEqual(boot.enabled, 1366);
assert.strictEqual(boot.disabled, 11341);
console.log('PASS require lazy', boot.reqMs + 'ms', 'warmup loadMs', boot.loadMs);

(async () => {
  const port = 18777;
  const t0 = Date.now();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', d => log += d);
  child.stderr.on('data', d => log += d);
  try {
    let firstMs = null, health = null, healthMs = null;
    for (let i = 0; i < 200 && !health; i++) {
      try {
        const r = await fetch('http://127.0.0.1:' + port + '/api/health');
        if (firstMs === null) firstMs = Date.now() - t0;
        if (r.status === 200) { health = {ok:(await r.text())==='ok'}; healthMs = Date.now() - t0; }
      } catch (e) { /* non ancora in listen */ }
      if (!health) await new Promise(r => setTimeout(r, 50));
    }
    assert(firstMs !== null && firstMs < 5000, 'prima risposta lenta: ' + firstMs);
    assert(health && health.ok === true, 'health non ok: ' + log);
    assert.strictEqual(require('./server.js').healthDiagnostics().portalRegistry.total, 12707);
    assert.strictEqual(require('./server.js').healthDiagnostics().portalRegistry.enabled, 1366);
    const fonti = await fetch('http://127.0.0.1:' + port + '/fonti');
    assert.strictEqual(fonti.status, 200);
    console.log('PASS server prima risposta', firstMs + 'ms', 'health 200', healthMs + 'ms');
    console.log(log.trim().split('\n').filter(l => l.startsWith('OM ')).join(' | '));
  } finally {
    child.kill();
  }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
