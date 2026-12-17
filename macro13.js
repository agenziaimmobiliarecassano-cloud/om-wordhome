/* OM Macrofase 13: Professional directory, Market catalog/cart, UX fixes.
   Solo dati inseriti dagli utenti tramite API; nessun catalogo inventato,
   ordini simulati e pagamenti reali sempre disabilitati. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cur) => (cur || 'EUR') + ' ' + Number(n || 0).toLocaleString('it-IT', { maximumFractionDigits: 2 });
  const token = () => { try { return localStorage.getItem('omToken') || ''; } catch (e) { return ''; } };
  async function api(path, opts) {
    opts = opts || {};
    const r = await fetch(path, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', ...(token() ? { authorization: 'Bearer ' + token() } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('Errore ' + r.status));
    return j;
  }
  function needAccount() {
    if (token()) return true;
    if (window.omOpenAuth) window.omOpenAuth('register');
    return false;
  }
  const split = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
  async function photosOf(input) {
    const files = [...((input && input.files) || [])].slice(0, 12);
    const out = [];
    for (const f of files) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 900000) throw new Error('Foto non valida o troppo pesante: usa JPG/PNG/WebP sotto 900 KB.');
      out.push(await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }));
    }
    return out;
  }

  // UX: ancore non coperte, Ricerca AI raggiungibile da ogni tab, budget
  // differenziato vendita/affitto e contatore preferiti coerente.
  document.querySelectorAll('a[href="#aiForm"],a[href="#ricerca-ai"]').forEach(a => a.addEventListener('click', () => {
    const tab = document.querySelector('[data-tab="compra"],[data-mode="sale"]');
    if (tab) tab.click();
  }));
  // Budget min/max separati per Compra e Affitta: cambiando modalità si
  // salva il valore della modalità precedente e si ripristina quello della
  // nuova (mai trascinare 500.000 in affitto né 1.000 in vendita).
  const budgets = { sale: { min: '', max: '' }, rent: { min: '', max: '' } };
  let currentMode = 'sale';
  function selectedTabMode() {
    const tabs = [...document.querySelectorAll('.tabs button')];
    const i = tabs.findIndex(b => b.getAttribute && b.getAttribute('aria-selected') === 'true');
    return i === 0 ? 'sale' : i === 1 ? 'rent' : '';
  }
  function switchBudgetMode(mode) {
    if (mode !== 'sale' && mode !== 'rent') return;
    const budget = $('sBudget'), min = $('sBudgetMin');
    const prev = selectedTabMode() || currentMode;
    if (budget) budgets[prev].max = budget.value;
    if (min) budgets[prev].min = min.value;
    if (budget) { budget.value = budgets[mode].max; budget.placeholder = mode === 'rent' ? '€ / mese' : '€'; }
    if (min) { min.value = budgets[mode].min; min.placeholder = mode === 'rent' ? '€ / mese' : '€'; }
    currentMode = mode;
  }
  // Sincronizza lo stato a ogni digitazione nella modalità selezionata:
  // così il ripristino non dipende dall'ordine click/aria-selected.
  document.addEventListener('input', e => {
    if (!e.target || (e.target.id !== 'sBudget' && e.target.id !== 'sBudgetMin')) return;
    const mode = selectedTabMode() || currentMode;
    currentMode = mode;
    if ($('sBudget')) budgets[mode].max = $('sBudget').value;
    if ($('sBudgetMin')) budgets[mode].min = $('sBudgetMin').value;
  }, true);
  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    const modeEl = e.target.closest('[data-mode]');
    if (modeEl) { switchBudgetMode(modeEl.dataset.mode); return; }
    const tab = e.target.closest('.tabs button');
    if (!tab) return;
    const tabs = [...document.querySelectorAll('.tabs button')];
    const i = tabs.indexOf(tab);
    if (i === 0) switchBudgetMode('sale');
    else if (i === 1) switchBudgetMode('rent');
  }, true);
  function syncFavCount() {
    let favs = [];
    try { favs = JSON.parse(localStorage.getItem('omFavs') || '[]'); } catch (e) {}
    document.querySelectorAll('[data-fav-count],#favCount,.favCount').forEach(el => {
      el.textContent = favs.length + (favs.length === 1 ? ' preferito salvato' : ' preferiti salvati');
    });
  }
  document.addEventListener('click', () => setTimeout(syncFavCount, 50));
  syncFavCount();

  // ---------- OM PROFESSIONAL ----------
  async function loadProfessionals() {
    const box = $('proResults'); if (!box) return;
    const q = new URLSearchParams();
    [['q', 'proQ'], ['category', 'proCategory'], ['city', 'proCity'], ['language', 'proLanguage']]
      .forEach(([k, id]) => { if ($(id) && $(id).value.trim()) q.set(k, $(id).value.trim()); });
    box.innerHTML = '<p class="lead">Caricamento professionisti OM…</p>';
    try {
      const d = await api('/api/professionals?' + q);
      box.innerHTML = '<p class="lead">' + esc(d.note) + '</p>' + (d.professionals || []).map(x =>
        '<article class="card"><div class="bd">' +
        ((x.photos && x.photos[0]) ? '<img class="ph" src="' + x.photos[0] + '" alt="' + esc(x.name) + '">' : '') +
        '<h3>' + esc(x.name) + '</h3><p><b>' + esc(x.headline) + '</b><br>' + esc(x.category) + ' · ' + esc(x.city) + (x.zone ? ' · ' + esc(x.zone) : '') + '</p>' +
        '<p>' + esc(x.description) + '</p>' +
        '<p class="src">' + (x.verified ? '✅ Verificato OM' : '⏳ Non ancora verificato OM') +
        ((x.languages || []).length ? ' · Lingue: ' + esc(x.languages.join(', ')) : '') +
        ((x.services || []).length ? '<br>Servizi: ' + esc(x.services.join(', ')) : '') +
        (x.hourlyRate ? '<br>Tariffa indicativa: ' + esc(money(x.hourlyRate, x.currency)) + '/ora' : '') + '</p>' +
        '<form class="quoteForm" data-pro="' + esc(x.id) + '"><label>Richiedi preventivo<textarea required minlength="10" maxlength="2000" placeholder="Descrivi lavoro, città e tempi"></textarea></label>' +
        '<button type="submit">Invia richiesta preventivo</button><span aria-live="polite"></span></form></div></article>'
      ).join('');
      box.querySelectorAll('.quoteForm').forEach(f => f.onsubmit = async e => {
        e.preventDefault(); if (!needAccount()) return;
        const out = f.querySelector('span');
        try {
          const r = await api('/api/quote-requests', { method: 'POST', body: { professionalId: f.dataset.pro, text: f.querySelector('textarea').value } });
          out.textContent = ' ✅ ' + r.note;
        } catch (err) { out.textContent = ' ' + err.message; }
      });
    } catch (e) { box.innerHTML = '<p class="lead">Directory non disponibile: ' + esc(e.message) + '</p>'; }
  }
  if ($('proSearchForm')) $('proSearchForm').onsubmit = e => { e.preventDefault(); loadProfessionals(); };
  if ($('proCreateForm')) $('proCreateForm').onsubmit = async e => {
    e.preventDefault(); if (!needAccount()) return;
    const out = $('proCreateOut');
    try {
      const r = await api('/api/professionals', { method: 'POST', body: {
        name: $('proName').value, category: $('proCreateCategory').value, headline: $('proHeadline').value,
        description: $('proDescription').value, city: $('proCreateCity').value, zone: $('proZone').value,
        languages: split($('proLanguages').value), services: split($('proServices').value),
        hourlyRate: $('proRate').value, photos: await photosOf($('proPhotos')),
        truthful: $('proTruthful').checked, consent: $('proConsent').checked
      } });
      out.textContent = '✅ ' + r.note; loadProfessionals();
    } catch (err) { out.textContent = err.message; }
  };

  // ---------- OM MARKET ----------
  const cartKey = 'omMarketCart';
  const cart = () => { try { return JSON.parse(localStorage.getItem(cartKey) || '[]'); } catch (e) { return []; } };
  const saveCart = c => { try { localStorage.setItem(cartKey, JSON.stringify(c)); } catch (e) {} renderCart(); };
  function renderCart() {
    const box = $('marketCart'); if (!box) return;
    const c = cart();
    const total = c.reduce((a, x) => a + x.price * x.qty, 0);
    box.innerHTML = c.length
      ? '<h3>Carrello simulato</h3>' + c.map((x, i) =>
          '<p><b>' + esc(x.title) + '</b> × ' + x.qty + ' · ' + esc(money(x.price * x.qty, x.currency)) +
          ' <button type="button" data-cart-del="' + i + '">Rimuovi</button></p>').join('') +
        '<p><b>Totale simulato: ' + esc(money(total, c[0].currency)) + '</b><br>Pagamenti reali disabilitati: nessun addebito e nessuna conferma commerciale.</p>' +
        '<button type="button" id="marketOrderBtn">Crea ordine di prova</button> <span id="marketOrderOut" aria-live="polite"></span>'
      : '<h3>Carrello simulato</h3><p class="lead">Carrello vuoto.</p>';
    box.querySelectorAll('[data-cart-del]').forEach(b => b.onclick = () => { const c2 = cart(); c2.splice(+b.dataset.cartDel, 1); saveCart(c2); });
    const btn = $('marketOrderBtn');
    if (btn) btn.onclick = async () => {
      if (!needAccount()) return;
      try {
        const r = await api('/api/market/orders', { method: 'POST', body: { items: cart().map(x => ({ id: x.id, qty: x.qty, variant: x.variant || '' })) } });
        $('marketOrderOut').textContent = '✅ Ordine simulato ' + r.order.id + ': ' + r.order.note;
        saveCart([]);
      } catch (err) { $('marketOrderOut').textContent = err.message; }
    };
  }
  async function loadMarket() {
    const box = $('marketResults'); if (!box) return;
    const q = new URLSearchParams();
    [['q', 'marketQ'], ['category', 'marketCategory'], ['city', 'marketCity'], ['kind', 'marketKind'], ['maxPrice', 'marketMaxPrice']]
      .forEach(([k, id]) => { if ($(id) && $(id).value.trim()) q.set(k, $(id).value.trim()); });
    box.innerHTML = '<p class="lead">Caricamento catalogo OM…</p>';
    try {
      const d = await api('/api/market?' + q);
      box.innerHTML = '<p class="lead">' + esc(d.note) + '</p>' + (d.items || []).map(x =>
        '<article class="card"><div class="bd">' +
        ((x.photos && x.photos[0]) ? '<img class="ph" src="' + x.photos[0] + '" alt="' + esc(x.title) + '">' : '') +
        '<h3>' + esc(x.title) + '</h3><p><b>' + esc(money(x.price, x.currency)) + '</b> · ' + esc(x.kind) + ' · ' + esc(x.category) + '<br>' +
        esc(x.city) + ' · venditore ' + esc(x.sellerName) + ' · disponibilità ' + x.stock + '</p><p>' + esc(x.description) + '</p>' +
        '<p class="src">Condizione: ' + esc(x.condition) + ((x.variants || []).length ? ' · Varianti: ' + esc(x.variants.join(', ')) : '') +
        (x.delivery ? '<br>Consegna dichiarata: ' + esc(x.delivery) : '') + (x.returns ? '<br>Resi dichiarati: ' + esc(x.returns) : '') + '</p>' +
        '<button type="button" data-add-cart="' + esc(x.id) + '">Aggiungi al carrello simulato</button></div></article>'
      ).join('');
      box.querySelectorAll('[data-add-cart]').forEach(b => b.onclick = () => {
        const item = (d.items || []).find(x => x.id === b.dataset.addCart); if (!item) return;
        const c = cart(); const line = c.find(x => x.id === item.id);
        if (line) line.qty = Math.min(item.stock, line.qty + 1);
        else c.push({ id: item.id, title: item.title, price: item.price, currency: item.currency, qty: 1 });
        saveCart(c);
      });
    } catch (e) { box.innerHTML = '<p class="lead">Catalogo non disponibile: ' + esc(e.message) + '</p>'; }
  }
  if ($('marketSearchForm')) $('marketSearchForm').onsubmit = e => { e.preventDefault(); loadMarket(); };
  if ($('marketCreateForm')) $('marketCreateForm').onsubmit = async e => {
    e.preventDefault(); if (!needAccount()) return;
    const out = $('marketCreateOut');
    try {
      const r = await api('/api/market', { method: 'POST', body: {
        kind: $('marketKindCreate').value, category: $('marketCategoryCreate').value,
        title: $('marketTitle').value, description: $('marketDescription').value,
        price: $('marketPrice').value, stock: $('marketStock').value, city: $('marketCreateCity').value,
        condition: $('marketCondition').value, variants: split($('marketVariants').value),
        delivery: $('marketDelivery').value, returns: $('marketReturns').value,
        photos: await photosOf($('marketPhotos')),
        truthful: $('marketTruthful').checked, consent: $('marketConsent').checked
      } });
      out.textContent = '✅ ' + r.note; loadMarket();
    } catch (err) { out.textContent = err.message; }
  };
  renderCart();
  if ($('proResults')) loadProfessionals();
  if ($('marketResults')) loadMarket();
})();
