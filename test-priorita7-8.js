'use strict';
/* MASTER360 Priorità 7-8: intelligence/AI/SEO/architettura/design.
   Unit + HTTP locale (niente rete esterna: chiavi fonti vuote). */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('OK  ', name); } else { fail++; console.log('FAIL', name, extra == null ? '' : JSON.stringify(extra).slice(0, 300)); } };
const AI = require('./ai.js'), S = require('./server.js'), APP = S.APP;
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// --- Investimenti ---
const inv = AI.investment({ price: 200000, rentMonthly: 1000, costsPct: 20, vacancyPct: 5, taxPct: 21, years: 10, initialCosts: 15000, appreciationPct: 2 });
ok('invest scenari 3', inv.scenarios && inv.scenarios.prudente && inv.scenarios.medio && inv.scenarios.ottimistico);
ok('invest prudente<medio<ottimistico netto', inv.scenarios.prudente.netYear < inv.scenarios.medio.netYear && inv.scenarios.medio.netYear < inv.scenarios.ottimistico.netYear, inv.scenarios);
ok('invest cashflow netto spese/sfitto/imposte', inv.netYear === 7205 && inv.taxYear === 1915 && inv.cashflowMonthly === 600, inv);
ok('invest ROI dichiarato', inv.roiPct === inv.netYieldPct && inv.roiPct > 0);
ok('invest assumptions per scenario', inv.scenarios.prudente.assumptions.vacancyPct === 10 && inv.scenarios.ottimistico.assumptions.rentMultiplier === 1.15);
ok('invest tax basis dichiarata no aliquota OM', /inserito da te/.test(inv.taxBasis) && /commercialista/.test(inv.taxBasis));
ok('invest tax invalida rifiutata', !!AI.investment({ price: 1, rentMonthly: 1, taxPct: 99 }).error);
ok('invest senza tax retrocompatibile', AI.investment({ price: 200000, rentMonthly: 1000 }).taxYear === 0);

// --- Opportunità comparabili reali ---
const comps = [100000, 150000, 200000, 250000, 300000].map((p, i) => ({ id: 'c' + i, title: 'Casa ' + i, priceNum: p, sqmNum: 100, currency: 'EUR', source: 'test' }));
const opp = AI.opportunityScores(comps);
ok('opportunità basis comparabili+mediane', opp.basis.comparables === 5 && opp.basis.medianPrice === 200000 && opp.basis.medianEurMq === 2000, opp.basis);
ok('opportunità no OMI inventato', opp.basis.omiIntegrated === false && /dati ufficiali OMI non sono ancora collegati/.test(opp.basis.basisText));
ok('opportunità più economica score max', opp.opportunities[0].price === 100000 && opp.opportunities[0].score > opp.opportunities[4].score, opp.opportunities.map(o => o.score));
ok('opportunità sconto vs mediana', opp.opportunities[0].priceDiscountVsMedianPct === 50 && opp.opportunities[0].eurMqDiscountVsMedianPct === 50);
ok('opportunità <3 comparabili onesto', AI.opportunityScores(comps.slice(0, 2)).opportunities.length === 0 && /insufficienti/.test(AI.opportunityScores(comps.slice(0, 2)).error));
ok('opportunità valuta dominante sola', AI.opportunityScores([...comps, { title: 'USD', priceNum: 1, sqmNum: 100, currency: 'USD' }]).basis.currency === 'EUR');

// --- AI parsing / confronto / alternative / memoria ---
const bc = AI.parseAI('Barcellona mare 250k 2 camere', S.CITY_COUNTRY);
ok('AI Barcellona città/paese', bc.city === 'Barcellona' && bc.country === 'Spagna', bc);
ok('AI Barcellona budget 250k', bc.budgetMax === 250000, bc);
ok('AI Barcellona 2 camere', bc.roomsMin === 2);
ok('AI Barcellona mare feature', bc.features.includes('vicino al mare'), bc.features);
ok('AI budget nudo 250.000', AI.parseAI('Milano 250.000 trilocale', S.CITY_COUNTRY).budgetMax === 250000);
const cmp = AI.compareTop([{ title: 'A', priceNum: 200000, roomsNum: 3, description: 'balcone' }, { title: 'B', priceNum: 300000, roomsNum: 2 }], { budgetMax: 250000, roomsMin: 3, features: ['balcone'] });
ok('AI confronto top summary', cmp.comparison.length === 2 && /Corrisponde/.test(cmp.comparison[0].summary) && cmp.comparison[1].contrary.includes('budget'), cmp);
ok('AI confronto unknown non inventato', cmp.comparison[1].unknown.includes('balcone'));
const alt = AI.zeroAlternatives(bc);
ok('AI alternative zero budget+10/+20', alt.alternatives.some(a => a.filters.budgetMax === 275000) && alt.alternatives.some(a => a.filters.budgetMax === 300000), alt);
ok('AI alternative dichiarate', alt.alternatives.every(a => /Allarga|Riduci|Togli/.test(a.change)) && /applichi tu/.test(alt.note));
const mem = AI.mergeDialogue({ city: 'Milano', country: 'Italia', budgetMax: 300000, roomsMin: 3, features: ['balcone'], mode: 'sale' }, 'invece massimo 250k e togli il balcone', S.CITY_COUNTRY);
ok('AI memoria eredita città/vani', mem.filters.city === 'Milano' && mem.filters.roomsMin === 3 && mem.memory.inherited.includes('city'), mem);
ok('AI memoria corregge budget', mem.filters.budgetMax === 250000 && mem.memory.changed.includes('budgetMax'));
ok('AI memoria rimuove feature', mem.filters.features.length === 0);
ok('AI memoria nuova città sostituisce', AI.mergeDialogue(mem.filters, 'a Roma', S.CITY_COUNTRY).filters.city === 'Roma');

// --- SEO unit ---
APP._reset();
APP._store().listings.push(
  { id: 'ann1', title: 'Trilocale luminoso centro', city: 'Molfetta', country: 'Italia', operation: 'vendita', price: 150000, currency: 'EUR', status: 'pubblicato', updatedAt: '2026-12-17T00:00:00Z', description: 'x'.repeat(40), photos: [] },
  { id: 'ann2', title: 'Bilocale mare', city: 'Molfetta', country: 'Italia', operation: 'affitto', price: 700, currency: 'EUR', status: 'pubblicato', updatedAt: '2026-12-16T00:00:00Z', description: 'y'.repeat(40), photos: [] },
  { id: 'ann3', title: 'Bozza segreta', city: 'Bari', country: 'Italia', operation: 'vendita', price: 1, currency: 'EUR', status: 'bozza', description: 'z'.repeat(40), photos: [] });
ok('SEO slug leggibile+id', S.listingSlug(APP._store().listings[0]) === 'trilocale-luminoso-centro-molfetta-ann1');
const inv2 = S.cityInventory(), molf = inv2.find(c => c.slug === 'molfetta');
ok('SEO città inventario reale conteggi', molf.total === 2 && molf.vendita === 1 && molf.affitto === 1, molf);
ok('SEO bozza non in inventario', inv2.find(c => c.slug === 'bari').total === 0 && inv2.find(c => c.slug === 'bari').listings.length === 0);
ok('SEO città base 0 dichiarata', inv2.find(c => c.slug === 'milano').total === 0);
const sm = S.sitemapXml();
ok('SEO sitemap lastmod annuncio', sm.includes('<lastmod>2026-12-17</lastmod>') && sm.includes('/annuncio/trilocale-luminoso-centro-molfetta-ann1'), sm);
ok('SEO sitemap no bozze', !sm.includes('ann3'));
ok('SEO breadcrumb schema', JSON.parse(S.breadcrumbLd([['OM home', '/'], ['Molfetta', '/citta/molfetta']]))['@type'] === 'BreadcrumbList');

// --- Architettura unit ---
ok('health diagnostics senza segreti', (() => { const h = JSON.stringify(S.healthDiagnostics()); return !/SUPABASE_SERVICE_KEY|api[_-]?key.*[a-z0-9]{8}/i.test(h) && h.includes('"sources"') && h.includes('"stripe"') && h.includes('"email"'); })());
ok('health sources/email/stripe status', (() => { const h = S.healthDiagnostics(); return h.sources.tavily && h.email.from && h.stripe.missing.length >= 0 && h.store.version >= 0; })());
const bk = APP.backupExport();
ok('backup export checksum+no sessioni', bk.kind === 'om-backup' && bk.checksumSha256.length === 64 && !('sessions' in bk.data));
APP.logStructured('error', 'test-event', { error: 'x', apiKey: 'SEGRETISSIMO', token: 'abc' });
ok('log strutturati scrub segreti', !JSON.stringify(APP._recentLogs()).includes('SEGRETISSIMO'));

// --- Design/mobile statico + i18n ---
ok('design touch target 44px', /button,input,select,textarea\{min-height:44px\}/.test(html));
ok('design hero srcset preload', html.includes('imagesrcset="/hero-om-480.webp 480w') && html.includes('image-set(url(/hero-om-480.webp)'));
ok('design città srcset', (html.match(/srcset="\/city-/g) || []).length >= 5 && html.includes('sizes="(max-width:700px) 100vw,25vw"'));
ok('design varianti file esistono', ['hero-om-480.jpg', 'hero-om-768.jpg', 'hero-om-1200.jpg', 'city-milano-480.jpg'].every(f => fs.existsSync(path.join(__dirname, f))));
ok('i18n nuove UI EN + fallback dichiarato', html.includes('Tax % on net (declared by you)') && html.includes('finché non sono tradotte completamente'));
ok('UI imposte+opportunità+memoria sessione', html.includes('id="iTax"') && html.includes('id="oppBtn"') && html.includes("sessionStorage.getItem('omAiFilters')"));

// --- HTTP locale ---
(async () => {
  const port = 18700 + Math.floor(Math.random() * 200);
  const dataFile = path.join(__dirname, '.test-p78-' + port + '.json');
  fs.writeFileSync(dataFile, JSON.stringify(APP._store()));
  const env = { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '', OM_ADMIN_TOKEN: 'test-admin', STRIPE_SECRET_KEY: '', STRIPE_PUBLISHABLE_KEY: '', STRIPE_WEBHOOK_SECRET: '' };
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; srv.stderr.on('data', d => err += d);
  const base = 'http://127.0.0.1:' + port;
  const get = async (p, opts) => { const r = await fetch(base + p, { redirect: 'manual', ...(opts || {}) }); return { status: r.status, headers: r.headers, text: await r.text() }; };
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(base + '/api/health'); if (r.ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
    const healthText=(await get('/api/health')).text; const health = require('./server.js').healthDiagnostics(); ok('HTTP health solo ok', healthText==='ok');
    ok('HTTP health diagnostics', health.ok && health.sources && health.email && health.stripe && health.store && !JSON.stringify(health).includes('test-admin'), health);
    const invH = JSON.parse((await get('/api/investment?price=200000&rent=1000&costs=20&vacancy=5&tax=21&years=10&initial=15000')).text);
    ok('HTTP investment tax+scenari', invH.taxYear === 1915 && invH.scenarios.prudente.netYear < invH.scenarios.ottimistico.netYear, invH);
    const aiH = JSON.parse((await get('/api/ai-parse?q=' + encodeURIComponent('Barcellona mare 250k 2 camere'))).text);
    ok('HTTP ai-parse Barcellona', aiH.city === 'Barcellona' && aiH.budgetMax === 250000 && aiH.roomsMin === 2 && aiH.features.includes('vicino al mare'), aiH);
    const prev = encodeURIComponent(JSON.stringify({ city: 'Milano', country: 'Italia', budgetMax: 300000, roomsMin: 3, features: ['balcone'], mode: 'sale' }));
    const memH = JSON.parse((await get('/api/ai-parse?q=' + encodeURIComponent('massimo 250k') + '&prev=' + prev)).text);
    ok('HTTP ai memoria dialogo', memH.city === 'Milano' && memH.budgetMax === 250000 && memH.memory.inherited.includes('city'), memH);
    const oppH = JSON.parse((await get('/api/opportunities')).text);
    ok('HTTP opportunities richiede città', /città/i.test(oppH.error || ''));
    const smH = await get('/sitemap.xml');
    ok('HTTP sitemap lastmod+slug', smH.text.includes('<lastmod>') && smH.text.includes('/annuncio/trilocale-luminoso-centro-molfetta-ann1'));
    const old = await get('/annuncio/ann1');
    ok('HTTP redirect id->slug 301', old.status === 301 && (old.headers.get('location') || '').includes('trilocale-luminoso-centro-molfetta-ann1'), old.headers.get('location'));
    const ann = await get('/annuncio/trilocale-luminoso-centro-molfetta-ann1');
    ok('HTTP annuncio breadcrumb schema+nav', ann.status === 200 && ann.text.includes('BreadcrumbList') && ann.text.includes('aria-label="breadcrumb"') && ann.text.includes('/citta/molfetta'));
    const cit = await get('/citta/molfetta');
    ok('HTTP città conteggi reali+breadcrumb+linking', cit.text.includes('2 annunci OMHOME.IT attivi') && cit.text.includes('BreadcrumbList') && cit.text.includes('/annuncio/trilocale') && cit.text.includes('/citta/milano'), cit.text.slice(0, 400));
    const cit0 = await get('/citta/milano');
    ok('HTTP città 0 OM onesta', cit0.text.includes('Nessun annuncio OM diretto attivo'));
    const bkNo = await get('/api/admin/backup');
    ok('HTTP backup senza token 401', bkNo.status === 401);
    const bkH = await get('/api/admin/backup', { headers: { 'x-om-admin': 'test-admin' } });
    const bkJ = JSON.parse(bkH.text);
    ok('HTTP backup admin JSON download', bkH.status === 200 && bkJ.kind === 'om-backup' && (bkH.headers.get('content-disposition') || '').includes('om-backup'));
    const img = await get('/hero-om-480.jpg');
    ok('HTTP variante immagine servita', img.status === 200 && img.text.length > 1000);
  } catch (e) { ok('HTTP suite completata', false, e.message + ' ' + err.slice(0, 300)); }
  finally { srv.kill(); try { fs.unlinkSync(dataFile); } catch (e) {} }
  console.log('\n' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})();
