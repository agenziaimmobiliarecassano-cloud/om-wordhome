'use strict';
// Pagina inglese /en in staging: contenuto onesto, SEO, CTA, sitemap.
const assert = require('assert');
const { spawn } = require('child_process');
let n = 0;
const ok = (c, m) => { assert(c, m); n++; console.log('PASS', m); };

(async () => {
  const port = 18791;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', d => log += d);
  child.stderr.on('data', d => log += d);
  try {
    let health = null;
    for (let i = 0; i < 200 && !health; i++) {
      try {
        const r = await fetch('http://127.0.0.1:' + port + '/api/health');
        if (r.status === 200) health = {ok:(await r.text())==='ok'};
      } catch (e) { /* non ancora in listen */ }
      if (!health) await new Promise(r => setTimeout(r, 50));
    }
    assert(health && health.ok === true, 'health non ok: ' + log);

    const res = await fetch('http://127.0.0.1:' + port + '/en');
    const html = await res.text();
    ok(res.status === 200, '/en 200');
    ok(html.includes('<html lang="en">'), 'lang en');
    ok(html.includes('<title>OMHOME.IT \u2014 Homes and stays worldwide, with sources shown</title>'), 'title');
    ok(html.includes('<h1>OMHOME.IT \u2014 Homes and stays worldwide, with sources shown</h1>'), 'H1');
    ok(html.includes('rel="canonical" href="https://omhome.it/en"'), 'canonical /en');
    ok(html.includes('hreflang="en" href="https://omhome.it/en"'), 'hreflang en');
    ok(html.includes('hreflang="it" href="https://omhome.it/"'), 'hreflang it');
    ok(html.includes('hreflang="x-default" href="https://omhome.it/"'), 'hreflang x-default');
    ok(html.includes('name="robots" content="index,follow'), 'robots index,follow');
    ok(html.includes('property="og:locale" content="en_US"'), 'og locale en_US');
    ok(html.includes('property="og:url" content="https://omhome.it/en"'), 'og url');
    ok(html.includes('"@type":"WebPage"') && html.includes('"inLanguage":"en"'), 'JSON-LD WebPage en');
    ok(html.includes('/ga4.js'), 'ga4 script (consent-gated in ga4.js)');
    ok(/controlled launch/i.test(html), 'testo onesto: controlled launch');
    ok(/\d+ direct OMHOME.IT listings currently published/.test(html), 'conteggio dinamico inventario diretto');
    ok(html.includes('invents no listings, prices or availability'), 'nessun inventario inventato');
    ok(html.includes('not confirmed bookings'), 'nessuna promessa prenotazioni confermate');
    ok(html.includes('No online payment is active'), 'nessuna promessa pagamenti');
    ok(html.includes('href="/strutture"'), 'CTA /strutture');
    ok(html.includes('href="/onboarding"'), 'CTA /onboarding');
    ok(html.includes('href="/estate"') && html.includes('href="/stay"') &&
       html.includes('href="/professional"') && html.includes('href="/market"'), 'link divisioni');
    ok(!/book now|pay now|guaranteed availability/i.test(html), 'nessuna promessa commerciale');

    const sm = await fetch('http://127.0.0.1:' + port + '/sitemap.xml');
    const xml = await sm.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    ok(sm.status === 200, 'sitemap 200');
    ok(locs.includes('https://omhome.it/en'), 'sitemap contiene /en');
    ok(locs.length >= 48, 'sitemap almeno 101 URL: ' + locs.length);
    ok(new Set(locs).size === locs.length, 'sitemap senza duplicati');
    console.log('EN TESTS', n, 'PASS');
  } finally {
    child.kill();
  }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
