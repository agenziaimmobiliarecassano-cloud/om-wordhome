// Macrofase 13: dati sintetici isolati, nessuna rete esterna, nessun pagamento.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('OK  ', n); } else { fail++; console.log('FAIL', n, x == null ? '' : JSON.stringify(x)); } };
async function req(base, method, p, body, token, headers) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(token ? { cookie: token, 'x-om-csrf': (String(token).match(/om_csrf=([^;]+)/)||[])[1]||'', host: '127.0.0.1' } : {}), ...(headers || {}) }, body: body ? JSON.stringify(body) : undefined });
  const j=await r.json().catch(() => ({})); const sc=r.headers.get('set-cookie')||''; if(sc) j.__cookie=sc.split(/,(?=\s*om_)/).map(x=>x.trim().split(';')[0]).join('; '); return { status: r.status, j, headers:r.headers };
}
(async () => {
  const AI = require('./ai'), S = require('./server');
  ok('AI vicino mare non vista mare', AI.parseAI('Trilocale a Molfetta vicino al mare con terrazzo', { molfetta: 'Italia' }).features.includes('vicino al mare'));
  ok('AI lingua italiana con "con"', AI.parseAI('Trilocale a Molfetta con terrazzo', { molfetta: 'Italia' }).language === 'it');
  ok('AI terreno', AI.parseAI('Terreno a Molfetta', { molfetta: 'Italia' }).type === 'Terreno');
  ok('assistente ricerca prima di vendita', AI.assistantReply('Cerco un trilocale in vendita a Molfetta sotto 150000 euro', { molfetta: 'Italia' }).intent === 'search');
  const filtered = S.applySearchFilters({ results: [
    { title: 'Appartamento Molfetta', kind: 'residenziale', priceNum: 100000, image: 'https://x.it/a.jpg' },
    { title: 'Negozio commerciale Molfetta', kind: 'commerciale', priceNum: 100000, image: 'https://x.it/b.jpg' },
    { title: 'Terreno edificabile Molfetta', kind: 'terreno', priceNum: 50000 }
  ] }, { type: 'Commerciale', onlyPhoto: '1' });
  ok('filtro commerciale rigoroso+foto', filtered.results.length === 1 && filtered.results[0].kind === 'commerciale', filtered);
  ok('filtro terreno rigoroso', S.applySearchFilters({ results: filtered.results.concat([{ title: 'Terreno Molfetta', kind: 'terreno', priceNum: 1 }]) }, { type: 'Terreno' }).results.length === 1);

  // Regressione live ee09009: mediana con numero pari = media dei due
  // valori centrali (52.500, non 58.000; ~797 €/mq, non 967).
  const commRows = [
    { priceNum: 40000, sqmNum: 100, currency: 'EUR', source: 'test' },
    { priceNum: 47000, sqmNum: 75, currency: 'EUR', source: 'test' },
    { priceNum: 58000, sqmNum: 60, currency: 'EUR', source: 'test' },
    { priceNum: 90000, sqmNum: 50, currency: 'EUR', source: 'test' }
  ];
  const commStats = S.priceStats(commRows, { currency: 'EUR' });
  ok('mediana commerciale pari prezzo 52500', commStats.medianPrice === 52500, commStats);
  ok('mediana commerciale pari eurMq 797', commStats.medianEurMq === 797, commStats);
  const commFiltered = S.applySearchFilters({ results: commRows.map((r, i) => ({ ...r, title: 'Commerciale ' + i, kind: 'commerciale', eurMq: r.priceNum / r.sqmNum })) }, { type: 'Commerciale' });
  ok('mediana filtri pari prezzo 52500', commFiltered.medianPrice === 52500, commFiltered.medianPrice);
  ok('mediana filtri pari eurMq ~797', Math.round(commFiltered.medianEurMq) === 797, commFiltered.medianEurMq);
  const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  ok('mediana homepage media valori centrali', !/Math\.floor\([^)]*length\/2\)/.test(indexHtml));

  // Regressione live ee09009: budget Compra/Affitta separati e ripristinati
  // sia dalle tab sia dai link data-mode (500000 non resta in affitto,
  // 1000 non sovrascrive la vendita).
  const vm = require('vm');
  // Terza correzione cc1df55: TAB/nav PASS ma indietro (hash unico
  // #ricerca) e ricarica (stato solo in memoria) FAIL. Ora hash distinti
  // + history state + sessionStorage. Sequenza esatta richiesta:
  // Compra 100000-250000, Affitta 400-900, ritorni, back/forward, reload.
  function makeDom(store, hash) {
    const els = {
      sBudget: { id: 'sBudget', value: '', placeholder: '€' },
      sBudgetMin: { id: 'sBudgetMin', value: '', placeholder: '€' },
      sDove: { id: 'sDove', value: '' }, sPaese: { id: 'sPaese', value: '' },
      ricerca: { id: 'ricerca', scrollIntoView: () => {} },
      omLiveResults: { id: 'omLiveResults', innerHTML: '' }
    };
    const tabs = [0, 1].map(() => ({ attrs: {}, getAttribute(n) { return this.attrs[n] || null; }, setAttribute(n, v) { this.attrs[n] = v; } }));
    const dom = { els, tabs, clickHandlers: [], inputHandlers: [], popHandlers: [], hashHandlers: [],
      historyStack: [{ state: null, url: hash || '' }], historyIdx: 0 };
    dom.window = {
      sessionStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
      location: { hash: hash || '' }, scrollTo: () => {},
      history: {
        pushState: (state, t, url) => { dom.historyStack = dom.historyStack.slice(0, dom.historyIdx + 1); dom.historyStack.push({ state, url }); dom.historyIdx++; dom.window.location.hash = url; },
        replaceState: (state, t, url) => { dom.historyStack[dom.historyIdx] = { state, url }; dom.window.location.hash = url; }
      },
      addEventListener: (ev, fn) => { if (ev === 'popstate') dom.popHandlers.push(fn); if (ev === 'hashchange') dom.hashHandlers.push(fn); },
      omShowHomeSearch: () => {}
    };
    dom.document = {
      getElementById: id => els[id] || null,
      querySelectorAll: sel => sel === '.tabs button' ? tabs : [],
      addEventListener: (ev, fn) => { if (ev === 'click') dom.clickHandlers.push(fn); if (ev === 'input') dom.inputHandlers.push(fn); }
    };
    dom.localStorage = { getItem: () => null, setItem: () => {} };
    dom.console = console; dom.fetch = fetch; dom.URLSearchParams = URLSearchParams; dom.setTimeout = setTimeout;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'macro13.js'), 'utf8'), dom);
    dom.type = (min, max, city) => { els.sBudgetMin.value = min; els.sBudget.value = max; if (city != null) els.sDove.value = city;
      ['sBudgetMin', 'sBudget', 'sDove'].forEach(id => dom.inputHandlers.forEach(fn => fn({ target: els[id] }))); };
    dom.clickTab = i => dom.clickHandlers.forEach(fn => fn({ target: { closest: sel => sel === '.tabs button' ? tabs[i] : null } }));
    dom.clickMode = mode => dom.clickHandlers.forEach(fn => fn({ preventDefault: () => {}, target: { closest: sel => sel === '[data-mode]' ? { dataset: { mode } } : null } }));
    dom.back = () => { dom.historyIdx--; const e = dom.historyStack[dom.historyIdx]; dom.window.location.hash = e.url; dom.popHandlers.forEach(fn => fn({ state: e.state })); };
    dom.forward = () => { dom.historyIdx++; const e = dom.historyStack[dom.historyIdx]; dom.window.location.hash = e.url; dom.popHandlers.forEach(fn => fn({ state: e.state })); };
    return dom;
  }
  const store = {};
  const d1 = makeDom(store, '#ricerca');
  d1.type('100000', '250000', 'Molfetta');
  ok('fix3 hash compra distinto', d1.window.location.hash === '#ricerca-compra', d1.window.location.hash);
  d1.clickTab(1);
  ok('fix3 TAB Compra 100-250k -> Affitta vuoto hash affitta', d1.els.sBudget.value === '' && d1.window.location.hash === '#ricerca-affitta' && d1.tabs[1].attrs['aria-selected'] === 'true');
  d1.type('400', '900', 'Bisceglie');
  d1.clickTab(0);
  ok('fix3 TAB ritorno Compra 100000-250000 Molfetta', d1.els.sBudgetMin.value === '100000' && d1.els.sBudget.value === '250000' && d1.els.sDove.value === 'Molfetta', d1.els);
  d1.clickTab(1);
  ok('fix3 TAB ritorno Affitta 400-900 Bisceglie', d1.els.sBudgetMin.value === '400' && d1.els.sBudget.value === '900' && d1.els.sDove.value === 'Bisceglie', d1.els);
  d1.back();
  ok('fix3 indietro ripristina Compra+budget+città', d1.els.sBudget.value === '250000' && d1.els.sDove.value === 'Molfetta' && d1.tabs[0].attrs['aria-selected'] === 'true' && d1.window.location.hash === '#ricerca-compra', d1.els);
  d1.forward();
  ok('fix3 avanti ripristina Affitta+budget+città', d1.els.sBudget.value === '900' && d1.els.sDove.value === 'Bisceglie' && d1.tabs[1].attrs['aria-selected'] === 'true', d1.els);
  d1.clickMode('sale');
  ok('fix3 nav sale ripristina 100-250k', d1.els.sBudgetMin.value === '100000' && d1.els.sBudget.value === '250000');
  d1.back();
  ok('fix3 indietro da nav ripristina Affitta 400-900', d1.els.sBudgetMin.value === '400' && d1.els.sBudget.value === '900');
  // Ricarica simulata: nuovo DOM/VM, stesso sessionStorage, hash affitta.
  const d2 = makeDom(store, '#ricerca-affitta');
  ok('fix3 ricarica ripristina Affitta 400-900 Bisceglie', d2.els.sBudgetMin.value === '400' && d2.els.sBudget.value === '900' && d2.els.sDove.value === 'Bisceglie' && d2.tabs[1].attrs['aria-selected'] === 'true', d2.els);
  d2.clickTab(0);
  ok('fix3 dopo ricarica Compra ancora 100-250k', d2.els.sBudgetMin.value === '100000' && d2.els.sBudget.value === '250000' && d2.els.sDove.value === 'Molfetta');
  const d3 = makeDom(store, '');
  ok('fix3 ricarica senza hash da sessionStorage (Compra)', d3.els.sBudget.value === '250000' && d3.tabs[0].attrs['aria-selected'] === 'true', d3.els);
  // Fix4 b1a173a: indietro ripristinava modalità/budget ma il messaggio
  // restava "nuova ricerca in affitto" mentre era Compra. Deve seguire
  // popstate/hash/nav/tab; risultati reali non vanno toccati.
  const dMsg = makeDom({}, '#ricerca');
  const lrMsg = dMsg.els.omLiveResults;
  dMsg.clickMode('rent');
  lrMsg.innerHTML = '<p class="lead">Risultati precedenti azzerati: avvia una nuova ricerca in affitto.</p>';
  dMsg.back();
  ok('fix4 indietro messaggio in vendita (Compra)', /nuova ricerca in vendita/.test(lrMsg.innerHTML) && dMsg.tabs[0].attrs['aria-selected'] === 'true', lrMsg.innerHTML);
  dMsg.forward();
  ok('fix4 avanti messaggio in affitto', /nuova ricerca in affitto/.test(lrMsg.innerHTML) && dMsg.tabs[1].attrs['aria-selected'] === 'true', lrMsg.innerHTML);
  dMsg.window.location.hash = '#ricerca-compra'; dMsg.hashHandlers.forEach(fn => fn());
  ok('fix4 hashchange messaggio in vendita', /nuova ricerca in vendita/.test(lrMsg.innerHTML), lrMsg.innerHTML);
  dMsg.clickTab(1);
  ok('fix4 TAB messaggio in affitto', /nuova ricerca in affitto/.test(lrMsg.innerHTML), lrMsg.innerHTML);
  dMsg.clickMode('sale');
  ok('fix4 nav messaggio in vendita', /nuova ricerca in vendita/.test(lrMsg.innerHTML), lrMsg.innerHTML);
  lrMsg.innerHTML = '<article>Risultato reale</article>'; dMsg.back();
  ok('fix4 popstate non tocca risultati reali', lrMsg.innerHTML === '<article>Risultato reale</article>', lrMsg.innerHTML);
  ok('fix4 tab inline messaggio specifico', indexHtml.includes("? 'in affitto' : 'in vendita'") || indexHtml.includes("?'in affitto':'in vendita'"));
  ok('fix3 sessionStorage solo filtri non sensibili', !/token|password|email/i.test(store.omSearchStateV1 || ''), store.omSearchStateV1);
  ok('index macro13 versionato anti-cache chiusura1', indexHtml.includes('/macro13.js?v=20261225-aiboxhidden2'));
  const swJs = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  ok('sw cache bump chiusura1 + js network-first', swJs.includes('om-v20261225-aiboxhidden2') && swJs.includes("endsWith('.js')"));

  const port = 3341, dataFile = path.join(os.tmpdir(), 'om-m13-' + Date.now() + '.json');
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(port), OM_DATA_FILE: dataFile, SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '', BRAVE_API_KEY: '', TAVILY_API_KEY: '', EXA_API_KEY: '', OM_ADMIN_TOKEN: 'test-admin-only' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const base = 'http://127.0.0.1:' + port;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 200)); }
    const home = await (await fetch(base + '/')).text();
    ok('home professional+market+ruoli', home.includes('id="professional"') && home.includes('id="market"') && home.includes('value="professionista"') && home.includes('value="venditore"'));
    ok('home terreno+scroll margin', home.includes('<option>Terreno</option>') && home.includes('scroll-margin-top'));
    const js = await fetch(base + '/macro13.js?v=20261225-aiboxhidden2'); ok('macro13.js versionato immutable', js.status === 200 && /immutable/.test(js.headers.get('cache-control') || ''), js.headers.get('cache-control'));
    const nf = await fetch(base + '/pagina-inesistente'); ok('404 brandizzata', nf.status === 404 && (await nf.text()).includes('Pagina non trovata'));

    let r = await req(base, 'GET', '/api/professionals'); ok('directory vuota onesta', r.status === 200 && r.j.professionals.length === 0);
    r = await req(base, 'GET', '/api/market'); ok('catalogo vuoto onesto pagamenti off', r.j.items.length === 0 && r.j.paymentsEnabled === false);
    r = await req(base, 'POST', '/api/professionals', {}); ok('pro senza auth 401', r.status === 401);
    r = await req(base, 'POST', '/api/market', {}); ok('market senza auth 401', r.status === 401);
    r = await req(base, 'GET', '/api/admin/overview'); ok('admin senza token 401', r.status === 401);
    r = await req(base, 'GET', '/api/admin/overview', null, null, { 'x-om-admin': 'test-admin-only' }); ok('admin con token', r.status === 200 && r.j.professionals === 0);

    const reg = async (email, role) => (await req(base, 'POST', '/api/auth/register', { name: 'Utente Sintetico', email, password: 'password-sintetica-13', role, consent: true })).j.__cookie;
    const proTok = await reg('pro13@example.it', 'professionista');
    const sellerTok = await reg('seller13@example.it', 'venditore');
    const buyerTok = await reg('buyer13@example.it', 'visitatore');
    ok('ruoli professionista/venditore registrati', !!(proTok && sellerTok && buyerTok));

    const proBody = { name: 'Studio Sintetico', category: 'architetto', headline: 'Architetto sintetico di prova', description: 'Descrizione sintetica abbastanza lunga per il profilo professionale OM.', city: 'Molfetta', languages: ['italiano', 'english'], services: ['ristrutturazioni'], hourlyRate: 50, photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true };
    r = await req(base, 'POST', '/api/professionals', proBody, proTok); ok('crea professionista non verificato', r.status === 201 && r.j.professional.verified === false, r);
    const proId = r.j.professional.id;
    r = await req(base, 'POST', '/api/professionals', proBody, proTok); ok('duplicato professionista 409', r.status === 409);
    r = await req(base, 'GET', '/api/professionals?category=architetto&city=Molfetta&language=english'); ok('ricerca pro filtri', r.j.professionals.length === 1);
    r = await req(base, 'GET', '/api/professionals?category=avvocato'); ok('ricerca pro categoria rigorosa', r.j.professionals.length === 0);
    r = await req(base, 'PATCH', '/api/professionals/' + proId, { headline: 'Titolo altrui non valido' }, buyerTok); ok('IDOR pro bloccato', r.status === 404);
    r = await req(base, 'POST', '/api/quote-requests', { professionalId: proId, text: 'Vorrei un preventivo sintetico per ristrutturazione.' }, buyerTok); ok('preventivo creato', r.status === 201, r);
    const quoteId = r.j.quoteRequest.id;
    r = await req(base, 'GET', '/api/quote-requests', null, proTok); ok('preventivo ricevuto dal pro', r.j.received.length === 1);
    r = await req(base, 'PATCH', '/api/quote-requests/' + quoteId, { status: 'accettata' }, buyerTok); ok('IDOR/transizione preventivo bloccata', r.status === 409);
    r = await req(base, 'PATCH', '/api/quote-requests/' + quoteId, { status: 'accettata' }, proTok); ok('preventivo accettato dal pro', r.j.quoteRequest.status === 'accettata');

    const itemBody = { kind: 'prodotto', category: 'arredamento', title: 'Divano sintetico di prova', description: 'Descrizione sintetica abbastanza lunga per annuncio Market OM.', price: 300, stock: 2, city: 'Molfetta', condition: 'usato', variants: ['grigio'], photos: [], truthful: true, privacyRead: true, marketingConsent: false, consent: true };
    r = await req(base, 'POST', '/api/market', itemBody, sellerTok); ok('crea prodotto market', r.status === 201, r);
    const itemId = r.j.item.id;
    r = await req(base, 'POST', '/api/market', itemBody, sellerTok); ok('duplicato market 409', r.status === 409);
    r = await req(base, 'GET', '/api/market?category=arredamento&city=Molfetta&maxPrice=400'); ok('ricerca market filtri', r.j.items.length === 1);
    r = await req(base, 'GET', '/api/market?maxPrice=100'); ok('ricerca market prezzo rigoroso', r.j.items.length === 0);
    r = await req(base, 'PATCH', '/api/market/' + itemId, { price: 1 }, buyerTok); ok('IDOR market bloccato', r.status === 404);
    r = await req(base, 'POST', '/api/market/orders', { items: [{ id: itemId, qty: 3 }] }, buyerTok); ok('stock insufficiente 409', r.status === 409);
    r = await req(base, 'POST', '/api/market/orders', { items: [{ id: itemId, qty: 1 }] }, sellerTok); ok('auto-ordine bloccato', r.status === 400);
    r = await req(base, 'POST', '/api/market/orders', { items: [{ id: itemId, qty: 2 }] }, buyerTok);
    ok('ordine simulato pagamenti disabilitati', r.status === 201 && r.j.order.status === 'simulato' && r.j.order.paymentStatus === 'disabilitato' && r.j.order.total === 600, r);
    r = await req(base, 'GET', '/api/market/orders', null, buyerTok); ok('ordini buyer isolati', r.j.orders.length === 1);
    r = await req(base, 'GET', '/api/my/professionals', null, proTok); ok('dashboard pro', r.j.professionals.length === 1);
    r = await req(base, 'GET', '/api/my/market', null, sellerTok); ok('dashboard seller', r.j.items.length === 1);
    r = await req(base, 'GET', '/api/me/export', null, buyerTok); ok('export include market/preventivi', r.j.marketOrders.length === 1 && r.j.quoteRequestsSent.length === 1);
    r = await req(base, 'DELETE', '/api/me', { password: 'password-sintetica-13' }, buyerTok); ok('cancellazione account buyer', r.status === 200);
    r = await req(base, 'GET', '/api/quote-requests', null, proTok); ok('cascade preventivi cancellata', r.j.received.length === 0);
    const health = (await req(base, 'GET', '/api/admin/diagnostics', null, null, { 'x-om-admin': 'test-admin-only' })).j.health;
    ok('health conteggi nuove collezioni', health.store.counts.professionals === 1 && health.store.counts.marketListings === 1 && health.store.counts.marketOrders === 0, health.store);
  } finally {
    child.kill(); try { fs.unlinkSync(dataFile); } catch (e) {}
  }
  console.log('\nMacrofase13: ' + pass + ' passati, ' + fail + ' falliti');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
