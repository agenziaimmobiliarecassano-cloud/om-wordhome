/* OM Macrofase 13: Professional directory, Market catalog/cart, UX fixes.
   Solo dati inseriti dagli utenti tramite API; nessun catalogo inventato,
   prove del carrello senza acquisti reali senza pagamento e pagamenti reali sempre disabilitati. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cur) => (cur || 'EUR') + ' ' + Number(n || 0).toLocaleString('it-IT', { maximumFractionDigits: 2 });
  const token = () => { try { return localStorage.getItem('omSession') === '1' ? 'cookie' : ''; } catch (e) { return ''; } }; const csrf = () => { try { const m = document.cookie.match(/(?:^|; )om_csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : (sessionStorage.getItem('omCsrf') || ''); } catch (e) { return ''; } };
  async function api(path, opts) {
    opts = opts || {};
    const method = opts.method || 'GET';
    const r = await fetch(path, {
      method, credentials: 'same-origin',
      headers: { 'content-type': 'application/json', ...(csrf() && !['GET','HEAD','OPTIONS'].includes(method) ? { 'x-om-csrf': csrf() } : {}) },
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
  // Stato ricerca Compra/Affitta alla radice: budget min/max, città e
  // nazione separati per modalità, persistiti in sessionStorage (solo
  // filtri non sensibili, sopravvive a ricarica nella stessa scheda) e
  // riflessi in history con hash distinti #ricerca-compra/#ricerca-affitta
  // così indietro/avanti (popstate) ripristinano modalità+budget+città.
  // Prima: stato solo in memoria e hash unico #ricerca -> back e reload
  // perdevano modalità e valori.
  const searchKey = 'omSearchStateV1';
  const blankMode = () => ({ min: '', max: '', city: '', country: '' });
  const searchState = { mode: 'sale', sale: blankMode(), rent: blankMode() };
  try {
    const saved = JSON.parse((window.sessionStorage && window.sessionStorage.getItem(searchKey)) || 'null');
    if (saved && (saved.mode === 'sale' || saved.mode === 'rent')) {
      searchState.mode = saved.mode;
      ['sale', 'rent'].forEach(m => { if (saved[m]) ['min', 'max', 'city', 'country'].forEach(k => { searchState[m][k] = String(saved[m][k] || '').slice(0, 80); }); });
    }
  } catch (e) {}
  let currentMode = searchState.mode;
  const modeHash = m => m === 'rent' ? '#ricerca-affitta' : '#ricerca-compra';
  function hashMode() {
    const h = (window.location && window.location.hash) || '';
    return h === '#ricerca-affitta' ? 'rent' : h === '#ricerca-compra' ? 'sale' : '';
  }
  function persistSearch() {
    searchState.mode = currentMode;
    try { if (window.sessionStorage) window.sessionStorage.setItem(searchKey, JSON.stringify(searchState)); } catch (e) {}
  }
  function captureFields() {
    const st = searchState[currentMode];
    if ($('sBudget')) st.max = $('sBudget').value;
    if ($('sBudgetMin')) st.min = $('sBudgetMin').value;
    if ($('sDove')) st.city = $('sDove').value;
    if ($('sPaese')) st.country = $('sPaese').value;
  }
  function writeFields() {
    const st = searchState[currentMode], ph = currentMode === 'rent' ? '€ / mese' : '€';
    if ($('sBudget')) { $('sBudget').value = st.max; $('sBudget').placeholder = ph; }
    if ($('sBudgetMin')) { $('sBudgetMin').value = st.min; $('sBudgetMin').placeholder = ph; }
    if ($('sDove')) $('sDove').value = st.city;
    if ($('sPaese')) $('sPaese').value = st.country;
  }
  // Messaggio stato sincronizzato con la modalità corrente: gli handler
  // inline di tab/nav lo scrivono al clic, ma indietro/avanti/hash non
  // passano da lì e lasciavano es. "in affitto" mentre era Compra.
  // Aggiorna solo il messaggio di azzeramento, mai risultati reali.
  function syncResetMessage() {
    const lr = $('omLiveResults');
    if (!lr || !/Risultati precedenti azzerati/.test(lr.innerHTML || lr.textContent || '')) return;
    lr.innerHTML = '<p class="lead">Risultati precedenti azzerati: avvia una nuova ricerca ' +
      (currentMode === 'rent' ? 'in affitto' : 'in vendita') + '.</p>';
  }
  function markTabs() {
    const tabs = [...document.querySelectorAll('.tabs button')];
    if (tabs[0]) tabs[0].setAttribute('aria-selected', String(currentMode === 'sale'));
    if (tabs[1]) tabs[1].setAttribute('aria-selected', String(currentMode === 'rent'));
  }
  function tagHistory(push) {
    try {
      if (!window.history) return;
      const url = modeHash(currentMode);
      if (push) window.history.pushState({ omSearch: currentMode }, '', url);
      else window.history.replaceState({ omSearch: currentMode }, '', url);
    } catch (e) {}
  }
  function applyMode(mode, opts) {
    if (mode !== 'sale' && mode !== 'rent') return;
    opts = opts || {};
    captureFields();
    const changed = mode !== currentMode;
    currentMode = mode;
    writeFields(); markTabs(); persistSearch(); syncResetMessage();
    if (opts.push && changed) tagHistory(true);
    else if (opts.replace) tagHistory(false);
  }
  function switchBudgetMode(mode) { applyMode(mode, { push: true }); }
  // Sincronizza e persiste a ogni digitazione nella modalità corrente.
  document.addEventListener('input', e => {
    if (!e.target || ['sBudget', 'sBudgetMin', 'sDove', 'sPaese'].indexOf(e.target.id) < 0) return;
    captureFields(); persistSearch(); tagHistory(false);
  }, true);
  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    const modeEl = e.target.closest('[data-mode]');
    if (modeEl) {
      // Impedisci l'ancora #ricerca generica: l'URL deve distinguere la
      // modalità, altrimenti indietro non può ripristinarla.
      if (e.preventDefault) e.preventDefault();
      switchBudgetMode(modeEl.dataset.mode);
      const r = $('ricerca'); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const tab = e.target.closest('.tabs button');
    if (!tab) return;
    const tabs = [...document.querySelectorAll('.tabs button')];
    const i = tabs.indexOf(tab);
    if (i === 0) switchBudgetMode('sale');
    else if (i === 1) switchBudgetMode('rent');
  }, true);
  // Indietro/avanti: ripristina modalità, budget e città della voce history.
  if (window.addEventListener) {
    window.addEventListener('popstate', e => {
      const mode = (e.state && e.state.omSearch) || hashMode();
      if (mode) { applyMode(mode); if (window.omShowHomeSearch) window.omShowHomeSearch(); markTabs(); }
    });
    window.addEventListener('hashchange', () => {
      const mode = hashMode();
      if (mode && mode !== currentMode) { applyMode(mode); if (window.omShowHomeSearch) window.omShowHomeSearch(); markTabs(); }
    });
  }
  // Avvio/ricarica: hash esplicito vince, altrimenti sessionStorage.
  (function restoreSearch() {
    const fromHash = hashMode();
    const h = (window.location && window.location.hash) || '';
    if (fromHash) currentMode = fromHash;
    writeFields(); markTabs(); persistSearch(); syncResetMessage();
    if (!h || fromHash || h === '#ricerca') {
      if (window.omShowHomeSearch) window.omShowHomeSearch();
      markTabs(); if (h) tagHistory(false); else window.scrollTo(0,0);
    }
  })();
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
    [['q', 'proQ'], ['category', 'proCategory'], ['city', 'proCity'], ['language', 'proLanguage'], ['sort', 'proSort'], ['verifiedOnly', 'proVerified']]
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
  const cart = () => { try { return JSON.parse(sessionStorage.getItem(cartKey) || '[]'); } catch (e) { return []; } };
  const saveCart = c => { try { sessionStorage.setItem(cartKey, JSON.stringify(c)); } catch (e) {} renderCart(); };
  function renderCart() {
    const box = $('marketCart'); if (!box) return;
    const c = cart();
    const total = c.reduce((a, x) => a + x.price * x.qty, 0);
    box.innerHTML = c.length
      ? '<h3>Carrello di prova, nessun pagamento</h3>' + c.map((x, i) =>
           '<p><b>' + esc(x.title) + '</b>' + (x.variant ? ' · ' + esc(x.variant) : '') + ' <label>Quantità <input type="number" min="1" max="' + x.stock + '" value="' + x.qty + '" data-cart-qty="' + i + '" style="width:70px"></label> · ' + esc(money(x.price * x.qty, x.currency)) +
          ' <button type="button" data-cart-del="' + i + '">Rimuovi</button></p>').join('') +
        '<p><b>Totale richiesta: ' + esc(money(total, c[0].currency)) + '</b><br>Pagamenti reali disabilitati: nessun addebito e nessuna conferma commerciale.</p>' +
        '<button type="button" id="marketOrderBtn">Crea ordine di prova</button> <span id="marketOrderOut" aria-live="polite"></span>'
      : '<h3>Carrello di prova, nessun pagamento</h3><p class="lead">Carrello vuoto.</p>';
    box.querySelectorAll('[data-cart-qty]').forEach(inp => inp.onchange = () => { const c2 = cart(); const line = c2[+inp.dataset.cartQty]; if (line) line.qty = Math.max(1, Math.min(line.stock || 1, parseInt(inp.value, 10) || 1)); saveCart(c2); }); box.querySelectorAll('[data-cart-del]').forEach(b => b.onclick = () => { const c2 = cart(); c2.splice(+b.dataset.cartDel, 1); saveCart(c2); });
    const btn = $('marketOrderBtn');
    if (btn) btn.onclick = async () => {
      if (!needAccount()) return;
      try {
        const r = await api('/api/market/orders', { method: 'POST', body: { items: cart().map(x => ({ id: x.id, qty: x.qty, variant: x.variant || '' })) } });
        $('marketOrderOut').textContent = '✅ Richiesta inviata ' + r.order.id + ': ' + r.order.note;
        saveCart([]);
      } catch (err) { $('marketOrderOut').textContent = err.message; }
    };
  }
  async function loadMarket() {
    const box = $('marketResults'); if (!box) return;
    const q = new URLSearchParams();
    [['q', 'marketQ'], ['category', 'marketCategory'], ['city', 'marketCity'], ['kind', 'marketKind'], ['maxPrice', 'marketMaxPrice'], ['minPrice', 'marketMinPrice'], ['condition', 'marketConditionFilter'], ['sort', 'marketSort']]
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
        ((x.variants || []).length ? '<label>Variante <select data-variant="' + esc(x.id) + '">' + x.variants.map(v => '<option>' + esc(v) + '</option>').join('') + '</select></label> ' : '') + '<button type="button" data-add-cart="' + esc(x.id) + '">Aggiungi al carrello</button></div></article>'
      ).join('');
      box.querySelectorAll('[data-add-cart]').forEach(b => b.onclick = () => {
        const item = (d.items || []).find(x => x.id === b.dataset.addCart); if (!item) return;
        const variant = (box.querySelector('[data-variant="' + item.id + '"]') || {}).value || ''; const c = cart(); const line = c.find(x => x.id === item.id && (x.variant || '') === variant);
        if (line) line.qty = Math.min(item.stock, line.qty + 1);
        else c.push({ id: item.id, title: item.title, price: item.price, currency: item.currency, qty: 1, stock: item.stock, variant });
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

// Chiusura blocchi CSP: delega centrale data-om-action (nessun handler inline).
(function(){
  if(window.__omCspDelegation)return; window.__omCspDelegation=true;
  document.addEventListener('click',function(e){
    var el=e.target.closest&&e.target.closest('[data-om-action]'); if(!el)return;
    var a=el.dataset.omAction, arg=el.dataset.omArg||'', role=el.dataset.omRole||'';
    var handled=true, allow=el.dataset.omAllow==='1';
    if(a==='show-bnb'){ if(window.omShowBnb)window.omShowBnb(); }
    else if(a==='open-sell'){ if(window.omOpenSell)window.omOpenSell(); }
    else if(a==='show-invest'){ if(window.omShowInvest)window.omShowInvest(); }
    else if(a==='show-valuta'){ if(window.omShowValuta)window.omShowValuta(); }
    else if(a==='show-mutuo'){ if(window.omShowMutuo)window.omShowMutuo(); }
    else if(a==='open-auth'){ if(window.omOpenAuth)window.omOpenAuth(arg); }
    else if(a==='open-publish'){ if(window.omOpenPublish)window.omOpenPublish(arg||'vendita',role?{role:role}:undefined); }
    else if(a==='toggle-class-render'){ if(window.omToggleClassRender)window.omToggleClassRender(el); }
    else if(a==='toggle-map'){ if(window.toggleOmMap)window.toggleOmMap(); }
    else if(a==='toggle-only-fav'){ window.OMONLYFAV=!window.OMONLYFAV; el.classList.toggle('on',!!window.OMONLYFAV); if(window.omShowReset)window.omShowReset(); }
    else if(a==='save-search'){ if(window.omSaveSearch)window.omSaveSearch(); }
    else if(a==='show-more'){ if(window.omShowMore)window.omShowMore(); }
    else if(a==='clear-compare'){ if(window.omClearCompare)window.omClearCompare(); }
    else if(a==='close-lightbox'){ if(window.omCloseLightbox)window.omCloseLightbox(); }
    else if(a==='lightbox-prev'){ if(window.omOpenLightbox&&window.omGallery)window.omOpenLightbox(window.omGallery.idx-1); }
    else if(a==='lightbox-next'){ if(window.omOpenLightbox&&window.omGallery)window.omOpenLightbox(window.omGallery.idx+1); }
    else if(a==='lightbox-index'){ if(window.omOpenLightbox)window.omOpenLightbox(parseInt(arg,10)||0); }
    else if(a==='mortgage-prefill'){ if(window.omMortgagePrefill)window.omMortgagePrefill(parseFloat(arg)||0); }
    else if(a==='open-detail'){ if(window.omOpenDetail)window.omOpenDetail(arg); }
    else if(a==='close-detail'){ if(window.omCloseDetail)window.omCloseDetail(); }
    else if(a==='near-me'){ if(window.omNearMe)window.omNearMe(); }
    else if(a==='clear-area'){ if(window.omClearArea)window.omClearArea(); }
    else if(a==='thumb-swap'){ var card=el.closest('.omcard'); var ph=card&&card.querySelector('.ph'); if(ph)ph.src=el.src; }
    else handled=false;
    if(handled&&!allow)e.preventDefault();
  });
  document.addEventListener('change',function(e){
    var el=e.target.closest&&e.target.closest('[data-om-change]'); if(!el)return;
    if(el.dataset.omChange==='toggle-compare'&&window.toggleCompare)window.toggleCompare(el);
    if(el.dataset.omChange==='render-reset'&&window.omShowReset)window.omShowReset();
  });
  document.addEventListener('error',function(e){
    var el=e.target; if(!el||!el.dataset||!el.dataset.omImgError)return;
    if(el.dataset.omImgError==='remove'){el.remove();return;}
    if(el.dataset.omImgError==='placeholder'){
      var d=document.createElement('div'); d.className='phPlaceholder';
      var b=document.createElement('b'); b.innerHTML='O<span>M</span>';
      var sm=document.createElement('small'); sm.textContent=el.dataset.omArg||'Foto non disponibile';
      d.appendChild(b); d.appendChild(sm); el.replaceWith(d);
    }
  },true);
})();
