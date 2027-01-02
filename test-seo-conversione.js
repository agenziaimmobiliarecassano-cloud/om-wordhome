// SEO tecnico / internal linking / conversione: meta completi, schema FAQ
// coerente col visibile, link strutture/B&B/pubblica, sitemap. Nessun
// controllo su ricerca/filtri (area protetta, non toccata da questo cambio).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('PASS', n); };
const ldJson = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
async function wait(base) { for (let i = 0; i < 80; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 250)); } throw Error('server non pronto'); }
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-seo-')), port = 3398, base = 'http://127.0.0.1:' + port;
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: path.join(dir, 'data.json'), SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', OM_EMAIL_API_URL: '', OM_EMAIL_API_KEY: '', OM_EMAIL_FROM: '', OM_EMAIL_PROVIDER: '', OM_PUBLIC_URL: 'https://omhome.it', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '' };
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await wait(base);
    const get = async p => { const r = await fetch(base + p); return { status: r.status, tx: await r.text() }; };

    let r = await get('/');
    ok('home linka strutture/B&B/host', r.status === 200 && r.tx.includes('href="/strutture"') && r.tx.includes('href="/bb-partner"') && r.tx.includes('href="/bb-business"') && r.tx.includes('href="/host"'));

    r = await get('/strutture');
    ok('landing twitter/og completi', r.tx.includes('name="twitter:title"') && r.tx.includes('name="twitter:image"') && r.tx.includes('property="og:image:alt"') && r.tx.includes('rel="preload" as="image" href="/service-villa.jpg"'));
    const graph = ldJson(r.tx)[0]['@graph'];
    const faq = graph.find(x => x['@type'] === 'FAQPage');
    ok('landing FAQ schema 4 domande visibili', faq && faq.mainEntity.length === 4 && faq.mainEntity.every(q => r.tx.includes(q.name)) && graph.some(x => x['@type'] === 'BreadcrumbList'));
    ok('landing link interni B&B/stay/blog CIN', r.tx.includes('href="/bb-partner"') && r.tx.includes('href="/bb-business"') && r.tx.includes('href="/stay"') && r.tx.includes('href="/blog/pubblicare-bnb-italia-cin"') && r.tx.includes('href="/onboarding"'));
    ok('landing consensi invariati non preselezionati', r.tx.includes('id="marketingConsent"') && !r.tx.includes('id="marketingConsent" type="checkbox" checked') && r.tx.includes('Pagamenti e prenotazioni confermate online non sono attivi'));

    for (const p of ['/host', '/bb-partner', '/bb-business', '/come-funziona', '/blog/pubblicare-bnb-italia-cin', '/chi-siamo']) {
      r = await get(p);
      ok(p + ' meta completi + link strutture', r.status === 200 && r.tx.includes('name="robots" content="index,follow') && r.tx.includes('property="og:locale"') && r.tx.includes('name="twitter:title"') && r.tx.includes('name="twitter:image"') && r.tx.includes('href="/strutture"') && r.tx.includes('href="/onboarding"'));
      ok(p + ' schema WebPage/Article valido', ldJson(r.tx).some(x => ['WebPage', 'Article'].includes(x['@type'])));
    }

    r = await get('/faq');
    const faqPage = ldJson(r.tx).find(x => x['@type'] === 'FAQPage');
    ok('faq schema coerente col visibile (4)', faqPage && faqPage.mainEntity.length === 4 && faqPage.mainEntity.every(q => r.tx.includes(q.name)));
    ok('faq CTA pubblica/strutture', r.tx.includes('href="/onboarding"') && r.tx.includes('href="/strutture"'));

    for (const p of ['/stay', '/estate', '/onboarding', '/primi-operatori']) {
      r = await get(p);
      ok(p + ' link strutture/B&B', r.status === 200 && r.tx.includes('href="/strutture"') && r.tx.includes('href="/bb-partner"'));
    }
    r = await get('/stay');
    ok('stay meta descrittiva', r.tx.includes('OM STAY — B&B, hotel e case vacanza') && r.tx.includes('pubblica la struttura'));

    r = await get('/sitemap.xml');
    ok('sitemap strutture/B&B senza duplicati (onboarding noindex fuori)', ['/strutture', '/bb-partner', '/bb-business', '/primi-operatori'].every(p => r.tx.includes('https://omhome.it' + p)) && !r.tx.includes('https://omhome.it/onboarding') && new Set([...r.tx.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])).size === [...r.tx.matchAll(/<loc>/g)].length);

    console.log('SEO conversione: ' + pass + ' passati');
  } finally { child.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
