// OM app frontend: account, pubblicazione, scheda ricerca/notifiche, soggiorni B&B.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const groupNum = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const money = (n, cur) => ({ EUR: '€', USD: '$', GBP: '£' }[cur] || cur || '€') + ' ' + groupNum(n);
  let token = localStorage.getItem('omToken') || '';
  let user = null;
  try { user = JSON.parse(localStorage.getItem('omUser') || 'null'); } catch (e) { user = null; }

  async function api(path, opts) {
    opts = opts || {};
    const r = await fetch(path, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined, signal: opts.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Operazione non riuscita, riprova.');
    return j;
  }
  function setAuth(t, u) {
    token = t || ''; user = u || null;
    if (token) { localStorage.setItem('omToken', token); localStorage.setItem('omUser', JSON.stringify(user)); }
    else { localStorage.removeItem('omToken'); localStorage.removeItem('omUser'); }
    renderAccount();
  }

  // ---------- account ----------
  function renderHeaderAuth() {
    const b1 = $('btnCreaAccount'), b2 = $('btnAccedi'); if (!b1 || !b2) return;
    if (user && token) { b1.textContent = '👤 ' + String(user.name || 'Account').split(' ')[0]; b1.onclick = () => { location.hash = '#account'; }; b2.textContent = 'Esci'; b2.onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {} setAuth('', null); }; }
    else { b1.textContent = 'Crea account'; b1.onclick = () => openAuth('register'); b2.textContent = 'Accedi'; b2.onclick = () => openAuth('login'); }
  }
  // Flusso Vendi persistente: ricarica/chiusura scheda non deve perdere
  // né l'intento (registrazione prima, scheda dopo) né i dati compilati.
  // Bozze solo su questo dispositivo (localStorage, 7 giorni); MAI password.
  const SELL_FLOW_KEY = 'omSellFlow';
  // La scheda Vendi È la scheda completa Pubblica annuncio (screenshot):
  // bozza di tutti i campi testo/select, mai file, mai consensi, mai password.
  const SELL_FIELDS = ['pbOp','pbType','pbTitle','pbDesc','pbPrice','pbCurrency','pbCity','pbZone','pbCountry','pbAddress','pbLat','pbLng','pbSqm','pbRooms','pbBedrooms','pbBathrooms','pbFloor','pbEnergy','pbFeatures','pbVideoUrl','pbFloorplanUrl','pbTour360Url','pbVisitUrl','pbCin','pbGuests','pbBeds','pbCleaning','pbTax','pbMinNights','pbCheckIn','pbCheckOut','pbRules','pbCancellation','pbBlockFrom','pbBlockTo','pbPets','pbAccessibility','pbSeasonPrice','pbSeasonFrom','pbSeasonTo','pbLongPct','pbLongNights','pbEmail','pbPhone','pbWhatsapp','pbAgency'];
  const OLD_SELL_MAP = { sdType:'pbType', sdCity:'pbCity', sdZone:'pbZone', sdCountry:'pbCountry', sdSqm:'pbSqm', sdRooms:'pbRooms', sdPrice:'pbPrice', sdPhone:'pbPhone', sdMessage:'pbDesc' };
  const AUTH_FIELDS = ['mRgName','mRgEmail','mRgRole','mRgAgency','mRgPhone','mLiEmail'];
  function loadSellFlow() {
    let f = {};
    try { f = JSON.parse(localStorage.getItem(SELL_FLOW_KEY) || '{}') || {}; } catch (e) { f = {}; }
    // Migrazione dal vecchio flag in sessionStorage.
    try { if (!f.pending && sessionStorage.getItem('omAfterAuth') === 'sell') f.pending = true; } catch (e) {}
    if (f.updatedAt && Date.now() - f.updatedAt > 7 * 86400000) f = {};
    // Migrazione bozza vecchia scheda Vendi -> campi Pubblica annuncio.
    if (f.sellDraft) Object.keys(OLD_SELL_MAP).forEach(k => {
      if (f.sellDraft[k] != null && f.sellDraft[OLD_SELL_MAP[k]] == null) f.sellDraft[OLD_SELL_MAP[k]] = f.sellDraft[k];
      delete f.sellDraft[k];
    });
    return f;
  }
  let sellFlow = loadSellFlow();
  let pendingSell = !!sellFlow.pending;
  function saveSellFlow() {
    sellFlow.pending = pendingSell; sellFlow.updatedAt = Date.now();
    try {
      localStorage.setItem(SELL_FLOW_KEY, JSON.stringify(sellFlow));
      if (pendingSell) localStorage.setItem('omAfterAuth', 'sell'); else localStorage.removeItem('omAfterAuth');
      sessionStorage.removeItem('omAfterAuth');
    } catch (e) {}
  }
  function saveDraft(fields, key) {
    const d = {};
    fields.forEach(id => { const el = $(id); if (el && el.value) d[id] = el.value; });
    if (Object.keys(d).length) sellFlow[key] = d; else delete sellFlow[key];
    saveSellFlow();
  }
  const saveSellDraft = () => saveDraft(SELL_FIELDS, 'sellDraft');
  const saveAuthDraft = () => saveDraft(AUTH_FIELDS, 'authDraft');
  function restoreDraft(fields, key) {
    const d = sellFlow[key] || {};
    fields.forEach(id => { const el = $(id); if (el && d[id] != null && d[id] !== '') el.value = d[id]; });
    return Object.keys(d).length > 0;
  }
  function watchDraft(fields, save) {
    fields.forEach(id => { const el = $(id); if (el && el.addEventListener) { el.addEventListener('input', save); el.addEventListener('change', save); } });
  }
  function syncPublishOp() {
    const sel = $('pbOp'); if (!sel) return;
    const stay = sel.value === 'soggiorno';
    if ($('pbStayFields')) $('pbStayFields').hidden = !stay;
    if ($('pbPriceLabel')) $('pbPriceLabel').textContent = stay ? 'Prezzo a notte €' : (sel.value === 'affitto' ? 'Canone mensile €' : 'Prezzo €');
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    const saveOpenDrafts = () => {
      if ($('authOverlay') && $('authOverlay').classList.contains('open')) saveAuthDraft();
      if ($('publishOverlay') && $('publishOverlay').classList.contains('open')) saveSellDraft();
    };
    window.addEventListener('beforeunload', saveOpenDrafts);
    window.addEventListener('pagehide', saveOpenDrafts);
  }
  const AUTH_SUB = 'Crea il tuo account gratis o accedi: pubblichi annunci, salvi la scheda di ricerca e ricevi avvisi sugli immobili adatti a te.';
  function openAuth(mode, opts) {
    const ov = $('authOverlay'); if (!ov) return;
    const reg = mode !== 'login';
    // Un'apertura generica (tasti in testata) non cancella un Vendi in corso:
    // dopo la registrazione si va comunque alla scheda. Chiude = abbandona.
    if (opts && opts.forSell) pendingSell = true;
    sellFlow.authOpen = true; sellFlow.authMode = mode === 'login' ? 'login' : 'register'; sellFlow.sellOpen = false;
    const so = $('publishOverlay'); if (so) so.classList.remove('open'); // registrazione prima: scheda mai sopra/sotto
    restoreDraft(AUTH_FIELDS, 'authDraft');
    saveSellFlow();
    if ($('authSub')) $('authSub').innerHTML = pendingSell
      ? '<b>Per pubblicare su OM devi prima registrarti (gratis)</b> o accedere: appena fatto si apre subito la scheda completa Pubblica annuncio da compilare.'
      : AUTH_SUB;
    if (pendingSell && reg && $('mRgRole')) { $('mRgRole').value = sellFlow.publishRole || 'privato'; if ($('mRgAgencyWrap')) $('mRgAgencyWrap').hidden = $('mRgRole').value !== 'agenzia'; }
    const forgot = mode === 'forgot', reset = mode === 'reset';
    $('modalRegisterForm').hidden = !reg || forgot || reset; $('modalLoginForm').hidden = reg || forgot || reset;
    if ($('modalForgotForm')) $('modalForgotForm').hidden = !forgot;
    if ($('modalResetForm')) $('modalResetForm').hidden = !reset;
    $('tabCrea').setAttribute('aria-selected', String(reg && !forgot && !reset)); $('tabAccedi').setAttribute('aria-selected', String(!reg && !forgot && !reset));
    $('authTitle').textContent = reset ? 'Nuova password OM' : forgot ? 'Password dimenticata' : reg ? 'Crea il tuo account OM' : 'Accedi a OM';
    ov.classList.add('open'); document.body.style.overflow = 'hidden';
    setTimeout(() => { const f = $(reset ? 'mRsPw' : forgot ? 'mFgEmail' : reg ? 'mRgName' : 'mLiEmail'); if (f) f.focus(); }, 50);
  }
  function closeAuth(abandon) {
    const ov = $('authOverlay'); if (ov) ov.classList.remove('open'); document.body.style.overflow = '';
    if (abandon !== false) saveAuthDraft();
    sellFlow.authOpen = false;
    if (abandon !== false) pendingSell = false; // chiusura volontaria: niente riapertura a sorpresa
    saveSellFlow();
  }
  function initAuthModal() {
    if (!$('authOverlay')) return;
    $('authClose').onclick = closeAuth;
    $('authOverlay').addEventListener('click', e => { if (e.target === $('authOverlay')) closeAuth(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAuth(); });
    $('tabCrea').onclick = () => openAuth('register', { forSell: pendingSell });
    $('tabAccedi').onclick = () => openAuth('login', { forSell: pendingSell });
    document.querySelectorAll('[data-auth-switch]').forEach(b => b.onclick = () => openAuth(b.dataset.authSwitch, { forSell: pendingSell }));
    $('mRgRole').onchange = () => { $('mRgAgencyWrap').hidden = $('mRgRole').value !== 'agenzia'; saveAuthDraft(); };
    restoreDraft(AUTH_FIELDS, 'authDraft');
    if ($('mRgAgencyWrap') && $('mRgRole')) $('mRgAgencyWrap').hidden = $('mRgRole').value !== 'agenzia';
    watchDraft(AUTH_FIELDS, saveAuthDraft);
    $('modalRegisterForm').onsubmit = async e => {
      e.preventDefault(); saveAuthDraft(); $('mRgOut').textContent = 'Creo l’account…';
      try {
        const r = await api('/api/auth/register', { method: 'POST', body: { name: $('mRgName').value, email: $('mRgEmail').value, password: $('mRgPw').value, role: $('mRgRole').value, agencyName: $('mRgAgency').value, phone: $('mRgPhone').value, consent: $('mRgConsent').checked, lang: localStorage.getItem('omLang') || 'it' } });
        setAuth(r.token, r.user); afterAuth();
      } catch (err) { $('mRgOut').textContent = err.message; }
    };
    $('modalLoginForm').onsubmit = async e => {
      e.preventDefault(); saveAuthDraft(); $('mLiOut').textContent = 'Accesso…';
      try {
        const r = await api('/api/auth/login', { method: 'POST', body: { email: $('mLiEmail').value, password: $('mLiPw').value } });
        setAuth(r.token, r.user); afterAuth();
      } catch (err) { $('mLiOut').textContent = err.message; }
    };
    if ($('mForgotLink')) $('mForgotLink').onclick = () => { if ($('mFgEmail') && $('mLiEmail')) $('mFgEmail').value = $('mLiEmail').value; openAuth('forgot', { forSell: pendingSell }); };
    if ($('modalForgotForm')) $('modalForgotForm').onsubmit = async e => {
      e.preventDefault(); $('mFgOut').textContent = 'Invio in corso…';
      try {
        const r = await api('/api/auth/forgot-password', { method: 'POST', body: { email: $('mFgEmail').value } });
        $('mFgOut').textContent = r.message;
      } catch (err) { $('mFgOut').textContent = err.message; }
    };
    if ($('modalResetForm')) $('modalResetForm').onsubmit = async e => {
      e.preventDefault(); $('mRsOut').textContent = 'Salvo la nuova password…';
      try {
        const r = await api('/api/auth/reset-password', { method: 'POST', body: { token: window.__omResetToken || '', newPassword: $('mRsPw').value } });
        window.__omResetToken = ''; $('mRsPw').value = '';
        openAuth('login'); if ($('mLiOut')) $('mLiOut').textContent = r.message;
      } catch (err) { $('mRsOut').textContent = err.message; }
    };
    renderHeaderAuth();
  }
  // Link email: ?verify=... conferma la casella, ?reset=... apre la nuova password.
  (function emailLinks() {
    try {
      const q = new URLSearchParams(location.search);
      const verify = q.get('verify'), reset = q.get('reset');
      if (!verify && !reset) return;
      history.replaceState(null, '', location.pathname + location.hash);
      if (reset) { window.__omResetToken = reset; openAuth('reset'); return; }
      api('/api/auth/verify-email', { method: 'POST', body: { token: verify } })
        .then(r => { openAuth(token ? 'login' : 'login'); if ($('mLiOut')) $('mLiOut').textContent = r.message + (token ? ' Sei già dentro: chiudi e usa la tua area OM.' : ''); if (token) api('/api/me').then(m => { user = m.user; localStorage.setItem('omUser', JSON.stringify(user)); renderAccount(); }).catch(() => {}); })
        .catch(err => { openAuth('login'); if ($('mLiOut')) $('mLiOut').textContent = err.message; });
    } catch (e) {}
  })();
  function afterAuth() {
    const goSell = pendingSell || !!sellFlow.pending;
    pendingSell = false;
    delete sellFlow.authDraft; // account fatto: bozza registrazione non serve più
    if ($('mRgPw')) $('mRgPw').value = ''; if ($('mLiPw')) $('mLiPw').value = '';
    closeAuth(false); pendingSell = false; saveSellFlow();
    if (goSell) openPublish(sellFlow.publishOp || 'vendita', { role: sellFlow.publishRole }); else location.hash = '#account';
  }
  // ---------- Vendi/Pubblica: scheda completa Pubblica annuncio in finestra ----------
  // Clic su Vendi (filtro ricerca, menu, riquadri) apre QUESTA scheda con
  // Pubblico=Vendita. Registrazione obbligatoria prima, mai sezione in pagina.
  function openPublish(operation, opts) {
    opts = opts || {};
    const op = operation || sellFlow.publishOp || 'vendita';
    const role = opts.role || sellFlow.publishRole || (op === 'soggiorno' ? 'host' : 'privato');
    sellFlow.publishOp = op; sellFlow.publishRole = role;
    if (!token) { pendingSell = true; saveSellFlow(); openAuth('register', { forSell: true }); return false; }
    if (!user) { // token presente ma profilo non ancora caricato (ricarica)
      pendingSell = true; saveSellFlow();
      api('/api/me').then(r => { user = r.user; try { localStorage.setItem('omUser', JSON.stringify(user)); } catch (e) {} pendingSell = false; openPublish(op, { role }); })
        .catch(() => { setAuth('', null); openAuth('register', { forSell: true }); });
      return false;
    }
    pendingSell = false;
    const ov = $('publishOverlay'); if (!ov) return false;
    if (!editingId && $('publishTitle')) $('publishTitle').textContent = '📣 Pubblica il tuo annuncio su OM';
    restoreDraft(SELL_FIELDS, 'sellDraft');
    if ($('pbOp')) $('pbOp').value = op; // Vendi forza Vendita, B&B forza Soggiorno
    syncPublishOp();
    if ($('pbEmail') && !$('pbEmail').value) $('pbEmail').value = user.email || '';
    if ($('pbPhone') && !$('pbPhone').value) $('pbPhone').value = user.phone || '';
    if ($('pbWhatsapp') && !$('pbWhatsapp').value) $('pbWhatsapp').value = user.phone || '';
    if ($('pbAgency') && !$('pbAgency').value) $('pbAgency').value = user.agencyName || '';
    if ($('pbCountry') && !$('pbCountry').value) $('pbCountry').value = 'Italia';
    sellFlow.sellOpen = true; sellFlow.authOpen = false; saveSellFlow(); saveSellDraft();
    const ao = $('authOverlay'); if (ao) ao.classList.remove('open');
    ov.classList.add('open'); document.body.style.overflow = 'hidden';
    setTimeout(() => { const f = $('pbTitle'); if (f) f.focus(); }, 50);
    return false;
  }
  function openSell() { return openPublish('vendita', { role: 'privato' }); }
  let editingId = '';
  let myListingsCache = [];
  function openEditListing(L) {
    if (!L) return false;
    if (!openPublish(L.operation || 'vendita', { role: L.ownerRole || 'privato' }) && !token) return false;
    editingId = L.id;
    const set = (id, v) => { if ($(id)) $(id).value = v == null ? '' : v; };
    set('pbOp', L.operation); syncPublishOp();
    set('pbType', L.type); set('pbTitle', L.title); set('pbDesc', L.description);
    set('pbPrice', L.price); set('pbCurrency', L.currency || 'EUR'); set('pbCity', L.city);
    set('pbZone', L.zone); set('pbCountry', L.country || 'Italia'); set('pbAddress', L.address);
    set('pbLat', L.lat); set('pbLng', L.lng); set('pbSqm', L.sqm); set('pbRooms', L.rooms);
    set('pbBedrooms', L.bedrooms); set('pbBathrooms', L.bathrooms); set('pbFloor', L.floor);
    set('pbEnergy', L.energyClass); set('pbFeatures', (L.features || []).join(', '));
    set('pbVideoUrl', L.videoUrl); set('pbFloorplanUrl', L.floorplanUrl); set('pbTour360Url', L.tour360Url); set('pbVisitUrl', L.visitExternalUrl); if ($('pbRemoteVisit')) $('pbRemoteVisit').checked = L.remoteVisit === true;
    set('pbCin', L.cin); set('pbGuests', L.maxGuests); set('pbBeds', L.beds);
    set('pbCleaning', L.cleaningFee); set('pbTax', L.touristTaxPerPersonNight);
    set('pbMinNights', L.minNights); set('pbCheckIn', L.checkIn); set('pbCheckOut', L.checkOut);
    set('pbRules', L.houseRules); set('pbCancellation', L.cancellation);
    set('pbPets', L.petsAllowed === true ? '1' : L.petsAllowed === false ? '0' : '');
    set('pbAccessibility', (L.accessibility || []).join(', '));
    const season = (L.seasonalPrices || [])[0] || {}; set('pbSeasonPrice', season.price); set('pbSeasonFrom', season.from); set('pbSeasonTo', season.to);
    const disc = (L.longStayDiscounts || [])[0] || {}; set('pbLongPct', disc.pct); set('pbLongNights', disc.minNights);
    set('pbEmail', L.contactEmail); set('pbPhone', L.contactPhone); set('pbWhatsapp', L.whatsapp);
    set('pbAgency', L.agencyName);
    if ($('pbTruthful')) $('pbTruthful').checked = false;
    if ($('pbConsent')) $('pbConsent').checked = false;
    if ($('publishTitle')) $('publishTitle').textContent = '✏️ Modifica il tuo annuncio OM';
    if ($('pbPhotoPreview')) $('pbPhotoPreview').innerHTML = (L.photos || []).map(u => '<img src="' + u + '" alt="">').join('') +
      '<span class="badge">' + (L.photos || []).length + ' foto attuali: carica nuove foto solo se vuoi sostituirle</span>';
    if ($('omPublishOut')) $('omPublishOut').innerHTML = '<b>Stai modificando:</b> ' + esc(L.title) + '. Conferma dichiarazioni e consensi, poi salva: foto, video e planimetria attuali restano se non carichi nuovi file.';
    return false;
  }
  window.omOpenEditListing = openEditListing;
  function closePublish() {
    editingId = '';
    saveSellDraft(); // bozza conservata: riaprendo Vendi/Pubblica i dati ci sono ancora
    const ov = $('publishOverlay'); if (ov) ov.classList.remove('open'); document.body.style.overflow = '';
    sellFlow.sellOpen = false; saveSellFlow();
  }
  function initPublish() {
    const ov = $('publishOverlay'); if (!ov) return;
    if ($('publishClose')) $('publishClose').onclick = closePublish;
    ov.addEventListener('click', e => { if (e.target === ov) closePublish(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePublish(); });
    restoreDraft(SELL_FIELDS, 'sellDraft'); syncPublishOp();
    watchDraft(SELL_FIELDS, saveSellDraft);
  }
  window.omOpenAuth = openAuth;
  window.omOpenSell = openSell;
  window.omOpenPublish = openPublish;
  window.omSaveSellDraft = saveSellDraft;
  window.omSavePublishDraft = saveSellDraft;
  window.omSaveAuthDraft = saveAuthDraft;
  initAuthModal();
  initPublish();
  // Ricarica a metà flusso: si riprende da dove si era.
  // Sloggato -> registrazione prima (dati ripristinati); loggato -> scheda.
  (function resumeSellFlow() {
    if (sellFlow.sellOpen || sellFlow.pending) {
      if (token) openPublish(sellFlow.publishOp || 'vendita', { role: sellFlow.publishRole });
      else if (sellFlow.pending || sellFlow.authOpen) openAuth(sellFlow.authMode === 'login' ? 'login' : 'register', { forSell: true });
    } else if (sellFlow.authOpen && !token) {
      openAuth(sellFlow.authMode === 'login' ? 'login' : 'register');
    }
  })();
  // I link all'area personale non portano a una sezione duplicata:
  // da sloggati aprono la finestra dei tasti in testata, da loggati scorrono all'area.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href="#account"]');
    if (!a) return;
    const target = a.dataset.accountTarget || '';
    if (user && token) {
      if (target && $(target)) { e.preventDefault(); $(target).scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    e.preventDefault();
    if (target) { try { sessionStorage.setItem('omAccountTarget', target); } catch (err) {} }
    openAuth(/accedi/i.test(a.textContent) && !/crea|registr/i.test(a.textContent) ? 'login' : 'register');
  });
  function renderAccount() {
    renderHeaderAuth();
    const box = $('omAccountBox'); if (!box) return;
    const section = $('account');
    if (user && token) {
      if (section) section.hidden = false;
      box.innerHTML = '<div class="notif"><b>Ciao ' + esc(user.name) + '</b> · ' + esc(user.email) + ' · ' + esc(user.role) +
        (user.agencyName ? ' · ' + esc(user.agencyName) : '') +
        (user.emailVerified ? ' · <span class="badge">✅ Email verificata</span>' : ' · <span class="badge">✉️ Email da verificare</span>') +
        ' <button class="btn" id="omLogout" type="button" style="background:#101826">Esci</button> ' +
        '<a class="btn" href="#" onclick="return window.omOpenPublish?window.omOpenPublish(\'vendita\'):false">📣 Pubblica annuncio</a></div>' +
        (user.emailVerified ? '' :
          '<div class="notif"><b>Verifica la tua email.</b> ' +
          (user.emailConfigured
            ? 'Ti abbiamo scritto da agenziaimmobiliarecassano@gmail.com: apri il link nella email (controlla anche lo spam). Finché non verifichi non puoi pubblicare.'
            : 'L’invio email automatico OM non è ancora attivo, quindi non ti abbiamo inviato nulla: per ora puoi pubblicare lo stesso, la verifica diventerà obbligatoria all’attivazione.') +
          ' <button class="btn" type="button" id="omResendVerify">Reinvia email di verifica</button> <span id="omResendOut" aria-live="polite"></span></div>') +
        '<div class="notif"><b>Verifica telefono</b> ' + (user.phoneVerified ? '<span class="badge">✅ Telefono verificato</span>' : '<span class="badge">Telefono non verificato</span>') +
        ' <input id="omPhone" placeholder="+39 …" value="' + esc(user.phone || '') + '" style="padding:10px;border:1.5px solid #d9e0ea;border-radius:10px"> ' +
        '<button class="btn" type="button" id="omPhoneStart">Invia codice</button> ' +
        '<input id="omPhoneCode" inputmode="numeric" placeholder="Codice 6 cifre" style="padding:10px;border:1.5px solid #d9e0ea;border-radius:10px"> ' +
        '<button class="btn" type="button" id="omPhoneVerify" style="background:#101826">Verifica</button> <span id="omPhoneOut" aria-live="polite"></span>' +
        '<br><small>SMS non attivo su OM senza servizio SMS: il codice arriva alla tua email registrata. Badge “Verificato OM” solo con email + telefono verificati.</small></div>' +
        '<div class="notif"><b>Cambia password</b> ' +
        '<input id="omPwCurrent" type="password" autocomplete="current-password" placeholder="Password attuale" style="padding:10px;border:1.5px solid #d9e0ea;border-radius:10px"> ' +
        '<input id="omPwNew" type="password" autocomplete="new-password" placeholder="Nuova password (min 8)" style="padding:10px;border:1.5px solid #d9e0ea;border-radius:10px"> ' +
        '<button class="btn" type="button" id="omPwChange" style="background:#101826">Salva nuova password</button> <span id="omPwOut" aria-live="polite"></span></div>';
      $('omLogout').onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {} setAuth('', null); };
      const rv = $('omResendVerify');
      if (rv) rv.onclick = async () => {
        $('omResendOut').textContent = 'Invio…';
        try { const r = await api('/api/auth/resend-verification', { method: 'POST' }); $('omResendOut').textContent = r.message; }
        catch (err) { $('omResendOut').textContent = err.message; }
      };
      const phS = $('omPhoneStart'); if (phS) phS.onclick = async () => { $('omPhoneOut').textContent = 'Invio…';
        try { const r = await api('/api/me/phone/start', { method: 'POST', body: { phone: $('omPhone').value } }); $('omPhoneOut').textContent = r.message; }
        catch (err) { $('omPhoneOut').textContent = err.message; } };
      const phV = $('omPhoneVerify'); if (phV) phV.onclick = async () => {
        try { const r = await api('/api/me/phone/verify', { method: 'POST', body: { code: $('omPhoneCode').value } }); user = r.user; localStorage.setItem('omUser', JSON.stringify(user)); renderAccount(); }
        catch (err) { $('omPhoneOut').textContent = err.message; } };
      const pc = $('omPwChange');
      if (pc) pc.onclick = async () => {
        $('omPwOut').textContent = 'Salvo…';
        try {
          const r = await api('/api/me/password', { method: 'POST', body: { currentPassword: $('omPwCurrent').value, newPassword: $('omPwNew').value } });
          $('omPwOut').textContent = r.note; setAuth('', null); openAuth('login');
        } catch (err) { $('omPwOut').textContent = err.message; }
      };
      $('omProfileBox').hidden = false;
      if ($('pbEmail') && !$('pbEmail').value) $('pbEmail').value = user.email;
      if ($('pbPhone') && !$('pbPhone').value) $('pbPhone').value = user.phone || '';
      loadNotifications(); loadMy();
      try { const pendingTeam = sessionStorage.getItem('omTeamInvite');
        if (pendingTeam) { sessionStorage.removeItem('omTeamInvite');
          api('/api/team/accept', { method: 'POST', body: { token: pendingTeam } }).then(r => { alert(r.note); loadMy(); }).catch(e => alert(e.message)); }
      } catch (e) {}
    } else {
      // Nessun modulo account duplicato in pagina: registrazione e accesso
      // stanno solo nei tasti in testata (finestra centrale). L'area personale
      // compare solo dopo l'accesso, con scheda ricerca, avvisi e annunci.
      if (section) section.hidden = true;
      box.innerHTML = '';
      if ($('omProfileBox')) $('omProfileBox').hidden = true;
    }
  }

  // ---------- notifiche / scheda ricerca ----------
  async function loadNotifications() {
    if (!token) return;
    try {
      const d = await api('/api/notifications');
      $('omNotifBadge').textContent = d.unread ? d.unread + ' nuove' : '';
      $('omNotifications').innerHTML = d.notifications.length ? d.notifications.map(n =>
        '<div class="notif' + (n.read ? ' read' : '') + '"><b>' + esc(n.title) + '</b><br>' + esc(n.message) +
        '<br><small>' + new Date(n.createdAt).toLocaleString('it-IT') + ' · ' + esc(n.delivery) + '</small> ' +
        '<a href="#annunci-om"><b>Vedi annuncio</b></a></div>').join('')
        : '<p class="lead">Nessuna notifica per ora: compila la scheda ricerca e OM ti avvisa a ogni nuovo immobile adatto.</p>';
    } catch (e) { if (/Accedi/.test(e.message)) setAuth('', null); }
  }
  async function loadMy() {
    if (!token) return;
    try {
      const [mine, bk, fav, msgs, revs, profs, reqs, dash, homes, visits, team] = await Promise.all([api('/api/my/listings'), api('/api/bookings'), api('/api/favorites').catch(() => ({ favorites: [] })), api('/api/messages').catch(() => ({ received: [], sent: [], quickReplies: [] })), api('/api/me/export').then(d => d.reviews || []).catch(() => []), api('/api/search-profiles').catch(() => ({ profiles: [] })), api('/api/service-requests').catch(() => ({ requests: [] })), api('/api/my/dashboard').then(d => d.dashboard).catch(() => null), api('/api/my/homes').then(d => d.homes || []).catch(() => []), api('/api/visits').catch(() => ({ sent: [], received: [] })), api('/api/team').catch(() => ({ sent: [], memberships: [] }))]);
      myListingsCache = [...(mine.listings || []), ...(mine.shared || [])];
      renderMyHomes(homes);
      $('omMyBox').innerHTML =
        (dash ? '<h3>📊 Dashboard ' + (user.role === 'agenzia' ? 'agenzia' : user.role === 'host' ? 'host' : 'personale') + '</h3><div class="stats">' +
          '<div><b>' + dash.listings + '</b>annunci (' + dash.published + ' online)</div><div><b>' + dash.views + '</b>visualizzazioni</div>' +
          '<div><b>' + dash.messagesReceived + '</b>contatti/messaggi</div><div><b>' + dash.favoritesOnMyListings + '</b>preferiti sui tuoi annunci</div>' +
          '<div><b>' + dash.bookingsReceived + '</b>richieste soggiorno</div><div><b>' + dash.serviceRequests + '</b>richieste OM</div>' +
          '<div><b>' + dash.reviewsOnMyListings + '</b>recensioni</div><div><b>' + dash.savedSearches + '</b>ricerche salvate</div></div>' : '') +
        '<div class="toolbar" aria-label="Area personale OM">' +
        '<a class="btn" href="#omMessaggi">✉️ Messaggi (' + msgs.received.length + ')</a>' +
        '<a class="btn" href="#omRecensioni" style="background:#101826">⭐ Recensioni (' + revs.length + ')</a>' +
        '<a class="btn" href="#omPreferiti" style="background:#101826">❤️ Preferiti (' + fav.favorites.length + ')</a>' +
        '<a class="btn" href="#omRicerche" style="background:#101826">🔔 Le mie ricerche (' + (profs.profiles || []).length + ')</a>' +
        '<a class="btn" href="#omMieiAnnunci" style="background:#101826">🏠 I tuoi annunci (' + mine.listings.length + ')</a>' +
         '<a class="btn" href="#omPrenotazioni" style="background:#101826">🛏️ Prenotazioni (' + (bk.received.length + bk.sent.length) + ')</a>' +
        '<a class="btn" href="#omRichieste" style="background:#101826">✉️ Le mie richieste (' + (reqs.requests || []).length + ')</a></div>' +
        '<h3 id="omMieiAnnunci">I tuoi annunci (' + mine.listings.length + ')</h3>' + (mine.listings.map(L =>
          '<div class="notif"><b>' + esc(L.title) + '</b> · ' + esc(L.city) + ' · ' + money(L.price, L.currency) + ' · ' + esc(L.status) + ' · ' + (L.views || 0) + ' visite' +
          ' <a href="/annuncio/' + L.id + '" target="_blank" rel="noopener"><b>Pagina pubblica</b></a>' +
          ' <button class="btn" type="button" data-edit="' + L.id + '">✏️ Modifica</button>' +
          ' <button class="btn" type="button" data-pause="' + L.id + '" data-status="' + L.status + '">' + (L.status === 'pausa' ? 'Riattiva' : 'Pausa') + '</button>' +
          ' <button class="btn" type="button" data-del="' + L.id + '" style="background:#101826">Elimina</button>' +
          (L.operation === 'soggiorno' ? ' <a class="btn" href="/api/listings/' + L.id + '/calendar.ics">📅 Calendario iCal</a>' : '') + '</div>').join('') || '<p class="lead">Nessun annuncio pubblicato.</p>') +
        ((mine.shared && mine.shared.length) ? '<h3>👥 Annunci condivisi con te (' + mine.shared.length + ')</h3>' + mine.shared.map(L =>
          '<div class="notif"><b>' + esc(L.title) + '</b> · ' + esc(L.city) + ' · permessi: ' + esc([...new Set(L.sharedAccess || [])].join(', ')) +
          ' <a href="/annuncio/' + L.id + '" target="_blank" rel="noopener"><b>Pagina pubblica</b></a>' +
          ((L.sharedAccess || []).includes('edit') ? ' <button class="btn" type="button" data-edit-shared="' + L.id + '">✏️ Modifica</button>' : '') + '</div>').join('') : '') +
        '<h3 id="omVisite">🎥 Visite a distanza (ricevute ' + visits.received.length + ' · inviate ' + visits.sent.length + ')</h3>' +
        visits.received.map(v => '<div class="notif"><b>' + esc(v.listingTitle) + '</b> · ' + esc(v.requesterName) + ' · ' + new Date(v.scheduledAt).toLocaleString('it-IT') +
          ' · ' + v.durationMin + ' min · ' + esc(v.status) + ' · <a href="' + esc(v.roomPath) + '" target="_blank" rel="noopener"><b>Pagina visita OM</b></a>' +
          (v.status === 'richiesta' ? ' <input placeholder="Link stanza video https (facoltativo)" data-visitlink="' + v.id + '" style="padding:9px;border:1.5px solid #d9e0ea;border-radius:10px;min-width:220px"> <button class="btn" type="button" data-visitact="' + v.id + '" data-visitstatus="confermata">Conferma visita</button> <button class="btn" type="button" data-visitact="' + v.id + '" data-visitstatus="rifiutata" style="background:#101826">Rifiuta</button>' : '') + '</div>').join('') +
        visits.sent.map(v => '<div class="notif read"><b>' + esc(v.listingTitle) + '</b> · ' + new Date(v.scheduledAt).toLocaleString('it-IT') + ' · ' + esc(v.status) +
          ' · <a href="' + esc(v.roomPath) + '" target="_blank" rel="noopener"><b>Pagina visita OM</b></a>' +
          (v.status === 'richiesta' || v.status === 'confermata' ? ' <button class="btn" type="button" data-visitact="' + v.id + '" data-visitstatus="annullata" style="background:#101826">Annulla</button>' : '') + '</div>').join('') +
        ((visits.received.length + visits.sent.length) ? '' : '<p class="lead">Nessuna visita a distanza: sulle schede con 🎥 puoi richiederla.</p>') +
        '<h3 id="omSquadra">👥 Squadra / co-host</h3>' +
        '<form id="omTeamForm" class="omform" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">' +
        '<div class="field"><label>Email collaboratore</label><input id="teamEmail" type="email" required></div>' +
        '<div class="field"><label>Ruolo</label><select id="teamRole"><option value="cohost">Co-host (modifica, calendario, prenotazioni, visite)</option><option value="collaboratore">Collaboratore (modifica, visite)</option><option value="sola-lettura">Sola lettura</option></select></div>' +
        '<div class="field"><label>Annuncio (vuoto = tutti i miei)</label><select id="teamListing"><option value="">Tutti i miei annunci</option>' +
        mine.listings.map(L => '<option value="' + L.id + '">' + esc(L.title) + '</option>').join('') + '</select></div>' +
        '<button class="go" type="submit">Invita in squadra</button><div id="teamOut" aria-live="polite"></div></form>' +
        team.sent.map(t => '<div class="notif"><b>' + esc(t.email) + '</b> · ' + esc(t.role) + ' · ' + esc(t.listingTitle) + ' · permessi ' + esc(t.permissions.join(', ')) + ' · ' + esc(t.status) +
          (t.status !== 'revocato' ? ' <button class="btn" type="button" data-teamrevoke="' + t.id + '" style="background:#101826">Revoca</button>' : '') + '</div>').join('') +
        team.memberships.map(t => '<div class="notif read">Sei <b>' + esc(t.role) + '</b> per ' + esc(t.listingTitle) + ' · permessi ' + esc(t.permissions.join(', ')) + '</div>').join('') +
        '<h3 id="omMessaggi">✉️ Messaggi tramite OM (' + msgs.received.length + ' ricevuti · ' + msgs.sent.length + ' inviati)</h3>' +
        (msgs.received.map(m => '<div class="notif"><b>' + esc(m.listingTitle) + '</b> · ' + esc(m.fromName) + '<br>' + esc(m.text) + '<br><small>' + new Date(m.createdAt).toLocaleString('it-IT') + '</small>' + (msgs.quickReplies || []).map(q => ' <button class="btn" type="button" data-reply="' + m.id + '" data-replytext="' + esc(q) + '">' + esc(q) + '</button>').join('') + ' <button class="btn" type="button" data-reply="' + m.id + '" style="background:#101826">✉️ Rispondi</button><span id="reply-' + m.id + '"></span></div>').join('') || '<p class="lead">Nessun messaggio ricevuto. Per scrivere a un inserzionista apri la sua scheda in “Annunci pubblicati su OM” e tocca “✉️ Messaggio tramite OM”.</p>') +
        (msgs.sent.length ? '<p class="lead">Inviati da te:</p>' + msgs.sent.map(m => '<div class="notif read"><b>' + esc(m.listingTitle) + '</b><br>' + esc(m.text) + '<br><small>' + new Date(m.createdAt).toLocaleString('it-IT') + '</small></div>').join('') : '') +
        '<h3 id="omRecensioni">⭐ Le tue recensioni (' + revs.length + ')</h3>' +
        (revs.map(r => '<div class="notif">' + '⭐'.repeat(r.stars) + ' ' + r.stars + '/5<br>' + esc(r.text) + '<br><small>' + new Date(r.createdAt).toLocaleString('it-IT') + '</small></div>').join('') || '<p class="lead">Nessuna recensione ancora: dopo una prenotazione B&amp;B confermata trovi qui sotto, nelle prenotazioni inviate, il tasto “⭐ Recensisci soggiorno”.</p>') +
        '<p><button class="btn" type="button" id="omExport" style="background:#101826">⬇️ Esporta i miei dati OM (GDPR)</button></p>' +
        '<h3 id="omRicerche">🔔 Le mie ricerche salvate (' + (profs.profiles || []).length + ')</h3>' + ((profs.profiles || []).map(pr =>
          '<div class="notif' + (pr.active ? '' : ' read') + '"><b>' + esc(pr.operation) + ' · ' + esc(pr.city) + (pr.zone ? ' · ' + esc(pr.zone) : '') + '</b>' +
          (pr.type ? ' · ' + esc(pr.type) : '') + (pr.budgetMax ? ' · max € ' + Number(pr.budgetMax).toLocaleString('it-IT') : '') +
          (pr.roomsMin ? ' · vani min ' + pr.roomsMin : '') + (pr.sqmMin ? ' · mq min ' + pr.sqmMin : '') +
          '<br><label>Frequenza <select data-proffreq="' + pr.id + '">' +
          ['subito', 'giornaliera', 'settimanale'].map(f => '<option value="' + f + '"' + (pr.frequency === f ? ' selected' : '') + '>' + f + '</option>').join('') + '</select></label> ' +
          '<label>Canale <select data-profchan="' + pr.id + '">' +
          [['app', 'Notifica su OM'], ['email', 'Email'], ['whatsapp', 'WhatsApp']].map(c => '<option value="' + c[0] + '"' + (pr.channel === c[0] ? ' selected' : '') + '>' + c[1] + '</option>').join('') + '</select></label> ' +
          '<button class="btn" type="button" data-profactive="' + pr.id + '" data-active="' + (pr.active ? '1' : '0') + '">' + (pr.active ? '⏸️ Disattiva avvisi' : '▶️ Riattiva avvisi') + '</button> ' +
          '<button class="btn" type="button" data-profdel="' + pr.id + '" style="background:#101826">Elimina ricerca</button>' +
          (pr.pendingAlerts ? '<br><small>' + pr.pendingAlerts + ' avvisi in attesa secondo la frequenza scelta.</small>' : '') + '</div>').join('') ||
          '<p class="lead">Nessuna ricerca salvata: usa “Salva ricerca” nei risultati o compila la scheda qui sopra.</p>') +
        '<h3 id="omPreferiti">❤️ Preferiti (' + fav.favorites.length + ')</h3>' + (fav.favorites.map(f =>
          '<div class="notif"><a href="' + esc(f.url) + '" target="_blank" rel="noopener"><b>' + esc(f.title) + '</b></a>' + (f.city ? ' · ' + esc(f.city) : '') +
          ' <button class="btn" type="button" data-favdel="' + f.id + '" style="background:#101826">Rimuovi</button></div>').join('') || '<p class="lead">Nessun preferito salvato.</p>') +
        '<h3 id="omRichieste">✉️ Le mie richieste OM (' + (reqs.requests || []).length + ')</h3>' +
        ((reqs.requests || []).map(r => '<div class="notif"><b>' + esc(r.code) + ' · ' + esc(r.serviceLabel) + '</b>' + (r.city ? ' · ' + esc(r.city) : '') + '<br>' + esc(r.message) + '<br><small>' + new Date(r.createdAt).toLocaleString('it-IT') + ' · ' + esc(r.status) + (r.emailDelivery ? ' · ' + esc(r.emailDelivery) : '') + '</small></div>').join('') ||
          '<p class="lead">Nessuna richiesta salvata: usa Vendi, Investi, Mutuo o Richiedi un servizio OM.</p>') +
        '<h3 id="omPrenotazioni">🛏️ Richieste soggiorno ricevute (' + bk.received.length + ') · inviate (' + bk.sent.length + ')</h3>' +
        bk.received.map(b => '<div class="notif"><b>' + esc(b.listingTitle) + '</b> · ' + esc(b.name) + ' · ' + b.checkIn + ' → ' + b.checkOut +
          ' · ' + b.guests + ' ospiti · ' + money(b.quote.total, b.quote.currency) + ' · ' + esc(b.email) + ' · ' + esc(b.status) +
          (b.status === 'richiesta inviata' ? ' <button class="btn" type="button" data-bk="' + b.id + '" data-bkstatus="confermata">Conferma</button> <button class="btn" type="button" data-bk="' + b.id + '" data-bkstatus="rifiutata" style="background:#101826">Rifiuta</button>' : '') + '</div>').join('') +
        bk.sent.map(b => '<div class="notif read"><b>' + esc(b.listingTitle) + '</b> · ' + b.checkIn + ' → ' + b.checkOut + ' · ' + esc(b.status) +
          (b.status === 'confermata' ? ' <button class="btn" type="button" data-review="' + b.id + '">⭐ Recensisci soggiorno</button><span id="rev-' + b.id + '"></span>' : '') + '</div>').join('');
      $('omMyBox').innerHTML +=
        '<h3>🏠 Mia casa salvata (' + homes.length + ')</h3>' + (homes.map(h => '<div class="notif"><b>' + esc(h.label) + '</b> · ' + esc(h.city) + (h.zone ? ' · ' + esc(h.zone) : '') +
          (h.estimate ? '<br>Stima salvata: <b>' + money(h.estimate.value, 'EUR') + '</b>' + (h.estimate.basis ? ' · ' + esc(h.estimate.basis) : '') + ' · ' + new Date(h.estimate.at).toLocaleDateString('it-IT') : '<br>Nessuna stima salvata: usa Valutazione OM, OM non inventa valori.') +
          (h.reminders || []).map(r => '<br>⏰ ' + esc(r.date) + ' · ' + esc(r.title) + (r.done ? ' ✅' : '')).join('') +
          ' <button class="btn" type="button" data-homedel="' + h.id + '" style="background:#101826">Elimina</button></div>').join('') || '<p class="lead">Nessuna casa salvata: aggiungila qui sotto.</p>') +
        '<form id="omHomeForm" class="omform" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">' +
        '<div class="field"><label>Nome casa</label><input id="mhLabel" placeholder="Casa mia" required></div>' +
        '<div class="field"><label>Città</label><input id="mhCity" required></div><div class="field"><label>Zona</label><input id="mhZone"></div>' +
        '<div class="field"><label>Mq</label><input id="mhSqm" inputmode="numeric"></div>' +
        '<div class="field"><label>Stima € (da Valutazione OM)</label><input id="mhEstimate" inputmode="numeric" placeholder="Lascia vuoto se non calcolata"></div>' +
        '<div class="field"><label>Base stima</label><input id="mhBasis" placeholder="Comparabili OM, data…"></div>' +
        '<div class="field"><label>Promemoria</label><input id="mhRemTitle" placeholder="APE, revisione caldaia…"></div>' +
        '<div class="field"><label>Data promemoria</label><input id="mhRemDate" type="date"></div>' +
        '<button class="go" type="submit">Salva Mia casa</button><div id="mhOut" aria-live="polite"></div></form>' +
        (user.role === 'agenzia' ? '<h3>⬆️ Import annunci agenzia CSV/XML</h3><p class="lead">Colonne/tag: title/titolo, description/descrizione, price/prezzo, city/città, zone, sqm/mq, rooms/vani, type/tipo, operation/operazione. Max 50, duplicati saltati, errori riga per riga.</p>' +
          '<form id="omImportForm" class="omform" style="grid-template-columns:1fr"><div class="field"><label>Formato</label><select id="impFormat"><option value="csv">CSV</option><option value="xml">XML</option></select></div>' +
          '<div class="field"><label>File</label><input id="impFile" type="file" accept=".csv,.xml,text/csv,text/xml"></div>' +
          '<div class="field"><label>oppure incolla contenuto</label><textarea id="impContent" rows="5"></textarea></div>' +
          '<label class="check"><input type="checkbox" id="impTruthful"> Dichiaro annunci veri e pubblicabili</label>' +
          '<label class="check"><input type="checkbox" id="impConsent"> Consenso privacy</label>' +
          '<button class="go" type="submit">Importa annunci</button><div id="impOut" aria-live="polite"></div></form>' : '') +
        mine.listings.filter(L => L.operation === 'soggiorno').map(L =>
          '<h3>📅 Calendario host: ' + esc(L.title) + '</h3><div class="notif">Bloccate: ' + ((L.blockedDates || []).map(d => d.from + '→' + d.to).join(' · ') || 'nessuna') +
          '<br>Stagionali: ' + ((L.seasonalPrices || []).map(d => money(d.price, L.currency) + ' ' + d.from + '→' + d.to).join(' · ') || 'nessuno') +
          '<br>Sconti lunghi: ' + ((L.longStayDiscounts || []).map(d => '-' + d.pct + '% da ' + d.minNights + ' notti').join(' · ') || 'nessuno') +
          '<form class="omform" data-calform="' + L.id + '" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
          '<div class="field"><label>Blocca da</label><input type="date" class="calFrom"></div><div class="field"><label>a</label><input type="date" class="calTo"></div>' +
          '<div class="field"><label>Prezzo stagionale €</label><input class="calSeasonPrice" inputmode="numeric"></div>' +
          '<div class="field"><label>Stagione da</label><input type="date" class="calSeasonFrom"></div><div class="field"><label>Stagione a</label><input type="date" class="calSeasonTo"></div>' +
          '<div class="field"><label>Sconto lungo %</label><input class="calLongPct" inputmode="numeric"></div><div class="field"><label>da notti</label><input class="calLongNights" inputmode="numeric"></div>' +
          '<button class="go" type="submit">Salva calendario/prezzi</button></form>' +
          '<form class="omform" data-icalform="' + L.id + '" style="grid-template-columns:1fr"><div class="field"><label>Import iCal Airbnb/Booking (incolla .ics)</label><textarea class="icalText" rows="4" placeholder="BEGIN:VCALENDAR…"></textarea></div>' +
          '<button class="go" type="submit">Importa date occupate iCal</button><div class="icalOut" aria-live="polite"></div></form>' +
          ' <a class="btn" href="/api/listings/' + L.id + '/calendar.ics">⬇️ Esporta iCal OM</a></div>').join('');
      document.querySelectorAll('[data-reply]').forEach(btn => btn.onclick = async () => {
        const preset = btn.dataset.replytext || '';
        const text = preset || prompt('Risposta tramite OM:');
        if (!text) return;
        try { await api('/api/messages', { method: 'POST', body: { replyToId: btn.dataset.reply, text } }); loadMy(); }
        catch (err) { alert(err.message); }
      });
      document.querySelectorAll('[data-homedel]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Eliminare questa casa salvata?')) return;
        await api('/api/my/homes/' + btn.dataset.homedel, { method: 'DELETE' }); loadMy();
      });
      const hf = $('omHomeForm'); if (hf) hf.onsubmit = async e => { e.preventDefault();
        try { await api('/api/my/homes', { method: 'POST', body: { label: $('mhLabel').value, city: $('mhCity').value, zone: $('mhZone').value, sqm: $('mhSqm').value,
          estimate: $('mhEstimate').value ? { value: $('mhEstimate').value, basis: $('mhBasis').value } : null,
          reminders: ($('mhRemTitle').value && $('mhRemDate').value) ? [{ title: $('mhRemTitle').value, date: $('mhRemDate').value }] : [] } }); loadMy(); }
        catch (err) { $('mhOut').textContent = err.message; } };
      const imp = $('omImportForm'); if (imp) imp.onsubmit = async e => { e.preventDefault();
        let content = $('impContent').value;
        if ($('impFile').files[0]) content = await $('impFile').files[0].text();
        try { const r = await api('/api/my/listings/import', { method: 'POST', body: { format: $('impFormat').value, content, truthful: $('impTruthful').checked, consent: $('impConsent').checked } });
          $('impOut').innerHTML = '<b>Importati ' + r.imported + '</b>' + (r.errors.length ? '<br>Errori: ' + r.errors.map(x => 'riga ' + x.row + ': ' + esc(x.error)).join('<br>') : ''); loadMy(); loadListings(); }
        catch (err) { $('impOut').textContent = err.message; } };
      document.querySelectorAll('[data-calform]').forEach(form => form.onsubmit = async e => { e.preventDefault();
        const L = myListingsCache.find(x => x.id === form.dataset.calform) || {};
        const blocked = [...(L.blockedDates || [])];
        const from = form.querySelector('.calFrom').value, to = form.querySelector('.calTo').value;
        if (from && to) blocked.push({ from, to });
        const sp = form.querySelector('.calSeasonPrice').value;
        const seasonal = sp ? [{ price: sp, from: form.querySelector('.calSeasonFrom').value, to: form.querySelector('.calSeasonTo').value }] : (L.seasonalPrices || []);
        const pct = form.querySelector('.calLongPct').value;
        const discounts = pct ? [{ pct, minNights: form.querySelector('.calLongNights').value }] : (L.longStayDiscounts || []);
        try { await api('/api/listings/' + form.dataset.calform + '/calendar', { method: 'PATCH', body: { blockedDates: blocked, seasonalPrices: seasonal, longStayDiscounts: discounts } }); loadMy(); loadStays(); }
        catch (err) { alert(err.message); } });
      document.querySelectorAll('[data-icalform]').forEach(form => form.onsubmit = async e => { e.preventDefault();
        try { const r = await api('/api/listings/' + form.dataset.icalform + '/calendar/import', { method: 'POST', body: { ics: form.querySelector('.icalText').value } });
          form.querySelector('.icalOut').textContent = 'Importate ' + r.added + ' nuove date occupate.'; loadMy(); }
        catch (err) { form.querySelector('.icalOut').textContent = err.message; } });
      document.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => {
        openEditListing(myListingsCache.find(L => L.id === btn.dataset.edit));
      });
      document.querySelectorAll('[data-edit-shared]').forEach(btn => btn.onclick = () => {
        openEditListing(myListingsCache.find(L => L.id === btn.dataset.editShared));
      });
      document.querySelectorAll('[data-visitact]').forEach(btn => btn.onclick = async () => {
        const link = document.querySelector('[data-visitlink="' + btn.dataset.visitact + '"]');
        try { await api('/api/visits/' + btn.dataset.visitact, { method: 'PATCH', body: { status: btn.dataset.visitstatus, externalUrl: link ? link.value : undefined } }); }
        catch (e) { alert(e.message); }
        loadMy(); loadNotifications();
      });
      const tf = $('omTeamForm'); if (tf) tf.onsubmit = async e => { e.preventDefault();
        try { const r = await api('/api/team/invites', { method: 'POST', body: { email: $('teamEmail').value, role: $('teamRole').value, listingId: $('teamListing').value } });
          $('teamOut').innerHTML = '<b>' + esc(r.note) + '</b>' + (r.emailDelivery && r.emailDelivery.sent ? '' : '<br>Link invito da condividere: <b>' + esc(location.origin + r.acceptPath) + '</b>');
          loadMy();
        } catch (err) { $('teamOut').textContent = err.message; } };
      document.querySelectorAll('[data-teamrevoke]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Revocare questo accesso squadra?')) return;
        await api('/api/team/invites/' + btn.dataset.teamrevoke, { method: 'DELETE' }); loadMy();
      });
      document.querySelectorAll('[data-pause]').forEach(btn => btn.onclick = async () => {
        await api('/api/listings/' + btn.dataset.pause, { method: 'PATCH', body: { status: btn.dataset.status === 'pausa' ? 'pubblicato' : 'pausa' } });
        loadMy(); loadListings(); loadStays();
      });
      document.querySelectorAll('[data-favdel]').forEach(btn => btn.onclick = async () => {
        await api('/api/favorites/' + btn.dataset.favdel, { method: 'DELETE' }); loadMy();
      });
      document.querySelectorAll('[data-proffreq]').forEach(sel => sel.onchange = async () => {
        await api('/api/search-profiles/' + sel.dataset.proffreq, { method: 'PATCH', body: { frequency: sel.value } }); loadMy();
      });
      document.querySelectorAll('[data-profchan]').forEach(sel => sel.onchange = async () => {
        await api('/api/search-profiles/' + sel.dataset.profchan, { method: 'PATCH', body: { channel: sel.value } }); loadMy();
      });
      document.querySelectorAll('[data-profactive]').forEach(btn => btn.onclick = async () => {
        await api('/api/search-profiles/' + btn.dataset.profactive, { method: 'PATCH', body: { active: btn.dataset.active !== '1' } }); loadMy();
      });
      document.querySelectorAll('[data-profdel]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Eliminare questa ricerca salvata?')) return;
        await api('/api/search-profiles/' + btn.dataset.profdel, { method: 'DELETE' }); loadMy();
      });
      document.querySelectorAll('[data-bk]').forEach(btn => btn.onclick = async () => {
        try { await api('/api/bookings/' + btn.dataset.bk, { method: 'PATCH', body: { status: btn.dataset.bkstatus } }); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      const ex = $('omExport'); if (ex) ex.onclick = async () => {
        const d = await api('/api/me/export');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
        a.download = 'om-i-miei-dati.json'; a.click(); URL.revokeObjectURL(a.href);
      };
      document.querySelectorAll('[data-review]').forEach(btn => btn.onclick = () => {
        const box = $('rev-' + btn.dataset.review); if (!box) return;
        box.innerHTML = ' <select class="revStars"><option value="5">⭐⭐⭐⭐⭐</option><option value="4">⭐⭐⭐⭐</option><option value="3">⭐⭐⭐</option><option value="2">⭐⭐</option><option value="1">⭐</option></select>' +
          ' <input class="revText" placeholder="Com’è andato il soggiorno?" maxlength="1000"> <button class="btn" type="button" class="revGo">Invia recensione</button> <span class="revOut"></span>';
        box.querySelector('button').onclick = async () => {
          try { await api('/api/reviews', { method: 'POST', body: { bookingId: btn.dataset.review, stars: box.querySelector('.revStars').value, text: box.querySelector('.revText').value } }); box.innerHTML = ' <b>✅ Recensione pubblicata, grazie.</b>'; loadListings(); }
          catch (e) { box.querySelector('.revOut').textContent = e.message; }
        };
      });
      try {
        const pending = sessionStorage.getItem('omAccountTarget');
        if (pending && $(pending)) { sessionStorage.removeItem('omAccountTarget'); setTimeout(() => $(pending).scrollIntoView({ behavior: 'smooth' }), 150); }
      } catch (err) {}
      document.querySelectorAll('[data-del]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Eliminare questo annuncio da OM?')) return;
        await api('/api/listings/' + btn.dataset.del, { method: 'DELETE' });
        loadMy(); loadListings(); loadStays();
      });
    } catch (e) {}
  }
  const pf = $('omProfileForm');
  if (pf) pf.onsubmit = async e => {
    e.preventDefault();
    const out = $('omProfileOut'); out.textContent = 'Salvo la scheda e cerco subito gli immobili adatti…';
    try {
      const r = await api('/api/search-profiles', { method: 'POST', body: {
        operation: $('prOp').value, city: $('prCity').value, zone: $('prZone').value, type: $('prType').value,
        budgetMax: $('prBudget').value, budgetMin: $('prBudgetMin') ? $('prBudgetMin').value : '', roomsMin: $('prRooms').value, sqmMin: $('prSqm').value,
        bathroomsMin: $('prBaths') ? $('prBaths').value : '', freeText: $('prFree') ? $('prFree').value : '', frequency: $('prFreq') ? $('prFreq').value : 'subito',
        features: $('prFeatures').value.split(',').map(s => s.trim()).filter(Boolean),
        channel: $('prChannel').value, consent: $('prConsent').checked } });
      out.innerHTML = '<b>Scheda attiva.</b> Immobili già su OM adatti a te: <b>' + r.matchesFound + '</b> (vedi notifiche). ' +
        'Da ora ogni nuovo annuncio corrispondente ti genera una notifica in automatico' +
        ($('prChannel').value === 'email' ? '; avviso email solo se il servizio email OM è attivo, altrimenti resta la notifica in-app e OM te lo dichiara.' :
          $('prChannel').value === 'whatsapp' ? '; WhatsApp automatico non attivo: avviso in-app, nessun messaggio fingendo l’invio.' : '.');
      loadNotifications(); loadMy();
    } catch (err) { out.textContent = err.message; }
  };
  const nr = $('omNotifRead');
  if (nr) nr.onclick = async () => { await api('/api/notifications/read', { method: 'POST' }); loadNotifications(); };

  // ---------- media: compressione foto, file -> dataURL ----------
  function fileData(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
  function compressPhoto(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }
  const photoInput = $('pbPhotos');
  if (photoInput) photoInput.onchange = async () => {
    const files = [...photoInput.files].slice(0, 20);
    $('pbPhotoPreview').innerHTML = 'Preparo le foto…';
    const urls = await Promise.all(files.map(f => compressPhoto(f).catch(() => '')));
    $('pbPhotoPreview').innerHTML = urls.filter(Boolean).map(u => '<img src="' + u + '" alt="">').join('') +
      '<span class="badge">' + urls.filter(Boolean).length + ' foto pronte</span>';
  };
  const geo = $('pbGeo');
  if (geo) geo.onclick = () => {
    if (!navigator.geolocation) { geo.textContent = 'Posizione non supportata da questo browser'; return; }
    geo.textContent = '📍 Cerco la posizione…';
    navigator.geolocation.getCurrentPosition(p => {
      $('pbLat').value = p.coords.latitude.toFixed(6); $('pbLng').value = p.coords.longitude.toFixed(6);
      geo.textContent = '📍 Posizione inserita: ' + $('pbLat').value + ', ' + $('pbLng').value;
    }, () => { geo.textContent = '📍 Posizione non autorizzata: scrivi indirizzo o coordinate'; });
  };
  const opSel = $('pbOp');
  if (opSel) { opSel.onchange = () => { syncPublishOp(); saveSellDraft(); }; syncPublishOp(); }

  // ---------- pubblicazione ----------
  const pub = $('omPublishForm');
  if (pub) pub.onsubmit = async e => {
    e.preventDefault();
    const out = $('omPublishOut');
    saveSellDraft();
    if (!token || !user) {
      out.innerHTML = '<b>Prima registrati o accedi</b>: per pubblicare su OM la registrazione è obbligatoria, così l’annuncio è tuo e puoi gestirlo. I dati compilati restano salvati.';
      pendingSell = true; sellFlow.publishOp = opSel.value;
      sellFlow.publishRole = opSel.value === 'soggiorno' ? 'host' : 'privato';
      sellFlow.sellOpen = false; saveSellFlow(); openAuth('register', { forSell: true }); return;
    }
    out.textContent = editingId ? 'Salvo le modifiche…' : 'Pubblico su OM…';
    try {
      const photos = await Promise.all([...$('pbPhotos').files].slice(0, 20).map(f => compressPhoto(f)));
      const videoData = $('pbVideoFile').files[0] ? await fileData($('pbVideoFile').files[0]) : '';
      const floorplan = $('pbFloorplanFile').files[0] ? await fileData($('pbFloorplanFile').files[0]) : '';
      const blocked = ($('pbBlockFrom').value && $('pbBlockTo').value) ? [{ from: $('pbBlockFrom').value, to: $('pbBlockTo').value }] : [];
      const payload = {
        operation: opSel.value, type: $('pbType').value, title: $('pbTitle').value, description: $('pbDesc').value,
        price: $('pbPrice').value, currency: $('pbCurrency').value, city: $('pbCity').value, zone: $('pbZone').value,
        country: $('pbCountry').value, address: $('pbAddress').value, lat: $('pbLat').value, lng: $('pbLng').value,
        sqm: $('pbSqm').value, rooms: $('pbRooms').value, bedrooms: $('pbBedrooms').value, bathrooms: $('pbBathrooms').value,
        floor: $('pbFloor').value, energyClass: $('pbEnergy').value,
        features: $('pbFeatures').value.split(',').map(s => s.trim()).filter(Boolean),
        photos, videoUrl: $('pbVideoUrl').value, videoData, floorplan, floorplanUrl: $('pbFloorplanUrl').value, tour360Url: $('pbTour360Url') ? $('pbTour360Url').value : '', visitExternalUrl: $('pbVisitUrl') ? $('pbVisitUrl').value : '', remoteVisit: $('pbRemoteVisit') ? $('pbRemoteVisit').checked : false,
        cin: $('pbCin').value, maxGuests: $('pbGuests').value, beds: $('pbBeds').value, cleaningFee: $('pbCleaning').value,
        touristTaxPerPersonNight: $('pbTax').value, minNights: $('pbMinNights').value,
        checkIn: $('pbCheckIn').value, checkOut: $('pbCheckOut').value, houseRules: $('pbRules').value,
        cancellation: $('pbCancellation').value, blockedDates: blocked,
        petsAllowed: $('pbPets') && $('pbPets').value ? $('pbPets').value === '1' : null,
        accessibility: $('pbAccessibility') ? $('pbAccessibility').value.split(',').map(x => x.trim()).filter(Boolean) : [],
        seasonalPrices: ($('pbSeasonPrice') && $('pbSeasonPrice').value && $('pbSeasonFrom').value && $('pbSeasonTo').value)
          ? [{ price: $('pbSeasonPrice').value, from: $('pbSeasonFrom').value, to: $('pbSeasonTo').value }] : [],
        longStayDiscounts: ($('pbLongPct') && $('pbLongPct').value && $('pbLongNights').value)
          ? [{ pct: $('pbLongPct').value, minNights: $('pbLongNights').value }] : [],
        contactEmail: $('pbEmail').value, contactPhone: $('pbPhone').value, whatsapp: $('pbWhatsapp').value,
        agencyName: $('pbAgency').value, truthful: $('pbTruthful').checked, consent: $('pbConsent').checked };
      if (editingId) { // nessun nuovo file = media attuali conservati dal server
        if (!photos.length) delete payload.photos;
        if (!videoData) delete payload.videoData;
        if (!floorplan) delete payload.floorplan;
        if (!blocked.length) delete payload.blockedDates;
      }
      const r = editingId
        ? await api('/api/listings/' + editingId, { method: 'PATCH', body: payload })
        : await api('/api/listings', { method: 'POST', body: payload });
      out.innerHTML = (editingId ? '<b>✅ Annuncio aggiornato su OM:</b> ' : '<b>✅ Annuncio pubblicato su OM:</b> ') + esc(r.listing.title) + ' · ' + esc(r.listing.city) +
        ' · verifica in corso.' + (editingId ? '' : ' Utenti con scheda ricerca corrispondente avvisati: <b>' + r.matchesNotified + '</b>.') +
        ' <a href="/annuncio/' + r.listing.id + '" target="_blank" rel="noopener"><b>Pagina pubblica</b></a> <a href="#annunci-om"><b>Vedilo negli Annunci OM</b></a>';
      editingId = '';
      loadListings(); loadStays(); loadMy();
      delete sellFlow.sellDraft; sellFlow.sellOpen = false; pendingSell = false; saveSellFlow();
      const doneOp = opSel.value; pub.reset();
      if ($('pbOp')) $('pbOp').value = doneOp; syncPublishOp();
      if ($('pbCountry')) $('pbCountry').value = 'Italia';
      if ($('pbEmail')) $('pbEmail').value = user.email || '';
      if ($('pbPhone')) $('pbPhone').value = user.phone || '';
    } catch (err) {
      out.textContent = err.message;
      if (/registr|Accedi|Sessione/i.test(err.message)) { saveSellDraft(); setAuth('', null); pendingSell = true; sellFlow.publishOp = opSel.value; sellFlow.sellOpen = false; saveSellFlow(); openAuth('register', { forSell: true }); }
    }
  };

  // ---------- schede annuncio / soggiorno ----------
  function videoEmbed(L) {
    if (L.videoData) return '<video controls style="width:100%" src="' + L.videoData + '"></video>';
    if (!L.videoUrl) return '';
    const yt = L.videoUrl.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    if (yt) return '<iframe title="Video annuncio" style="width:100%;aspect-ratio:16/9;border:0" src="https://www.youtube-nocookie.com/embed/' + yt[1] + '" allowfullscreen loading="lazy"></iframe>';
    return '<p><a class="btn" style="background:#101826" href="' + esc(L.videoUrl) + '" target="_blank" rel="noopener">🎬 Guarda il video</a></p>';
  }
  function card(L, stayCtx) {
    const opLabel = { vendita: 'Vendita', affitto: 'Affitto', soggiorno: 'Soggiorno B&B' }[L.operation];
    const price = money(L.price, L.currency) + (L.operation === 'soggiorno' ? ' / notte' : L.operation === 'affitto' ? ' / mese' : '');
    let total = '';
    if (stayCtx && stayCtx.nights > 0) {
      let base = 0;
      for (let i = 0; i < stayCtx.nights; i++) { const day = new Date(Date.parse(stayCtx.checkIn) + i * 86400000).toISOString().slice(0, 10);
        const season = (L.seasonalPrices || []).find(d => day >= d.from && day <= d.to); base += season ? season.price : L.price; }
      const disc = (L.longStayDiscounts || []).filter(d => stayCtx.nights >= d.minNights).sort((a, b) => b.pct - a.pct)[0];
      const discount = disc ? Math.round(base * disc.pct / 100) : 0;
      const t = base - discount + (L.cleaningFee || 0) + stayCtx.nights * stayCtx.guests * (L.touristTaxPerPersonNight || 0);
      total = '<p><b>Totale ' + stayCtx.nights + ' notti, ' + stayCtx.guests + ' ospiti: ' + money(t, L.currency) + '</b>' +
        '<br><small>notti ' + money(base, L.currency) + (discount ? ' − sconto lungo ' + money(discount, L.currency) : '') + ' + pulizie ' + money(L.cleaningFee || 0, L.currency) +
        ' + tassa soggiorno ' + money(stayCtx.nights * stayCtx.guests * (L.touristTaxPerPersonNight || 0), L.currency) + ' · nessun pagamento online su OM</small></p>';
    }
    const wa = (L.whatsapp || '').replace(/[^0-9]/g, '');
    return '<article class="omcard">' +
      (L.photos && L.photos[0] ? '<img class="ph" src="' + L.photos[0] + '" alt="' + esc(L.title) + '" onerror="this.outerHTML=\'<div class=&quot;phPlaceholder&quot;><b>O<span>M</span></b><small>Foto non disponibile</small></div>\'">' : '<div class="phPlaceholder"><b>O<span>M</span></b><small>Foto non disponibile</small></div>') +
      (L.photos && L.photos.length > 1 ? '<div class="thumbs">' + L.photos.map(p => '<img src="' + p + '" alt="" onclick="this.closest(\'.omcard\').querySelector(\'.ph\').src=this.src">').join('') + '</div>' : '') +
      '<div class="bd"><span class="badge">' + opLabel + ' · ' + esc(L.ownerRole) + (L.agencyName ? ' ' + esc(L.agencyName) : '') + '</span>' +
      '<div class="price">' + price + '</div><h3>' + esc(L.title) + '</h3>' +
      '<p>📍 ' + esc([L.zone, L.city, L.country].filter(Boolean).join(', ')) + (L.locationNote ? ' <small>(' + esc(L.locationNote) + ')</small>' : '') + '</p>' +
      '<p>' + esc(L.description) + '</p>' +
      '<div>' + (L.sqm ? '<span class="badge">📐 ' + L.sqm + ' mq</span>' : '') + (L.rooms ? '<span class="badge">🚪 ' + L.rooms + ' vani</span>' : '') +
      (L.bedrooms ? '<span class="badge">🛏️ ' + L.bedrooms + ' camere</span>' : '') + (L.bathrooms ? '<span class="badge">🚿 ' + L.bathrooms + (L.bathrooms === 1 ? ' bagno' : ' bagni') + '</span>' : '') +
      (L.maxGuests ? '<span class="badge">👥 max ' + L.maxGuests + ' ospiti</span>' : '') + (L.energyClass ? '<span class="badge">⚡ ' + esc(L.energyClass) + '</span>' : '') +
      (L.features || []).map(f => '<span class="badge">' + esc(f) + '</span>').join('') + '</div>' +
      (L.ownerVerified ? '<p><span class="badge">✅ Verificato OM (email + telefono)</span></p>' : '<p class="src">Inserzionista: ' + (L.ownerEmailVerified ? 'email verificata' : 'email non verificata') + ' · ' + (L.ownerPhoneVerified ? 'telefono verificato' : 'telefono non verificato') + '</p>') +
      (L.operation === 'soggiorno' ? '<p>' + (L.checkIn ? '🕒 Check-in ' + esc(L.checkIn) + ' · ' : '') + (L.checkOut ? 'Check-out ' + esc(L.checkOut) + '<br>' : '') +
        (L.houseRules ? '📋 Regole: ' + esc(L.houseRules) + '<br>' : '') + (L.cancellation ? '↩️ Cancellazione: ' + esc(L.cancellation) + '<br>' : '') +
        (L.petsAllowed === true ? '🐾 Animali ammessi<br>' : L.petsAllowed === false ? '🐾 Animali non ammessi<br>' : '') +
        ((L.accessibility || []).length ? '♿ Accessibilità: ' + esc(L.accessibility.join(', ')) + '<br>' : '') +
        ((L.seasonalPrices || []).length ? '📅 Prezzi stagionali: ' + L.seasonalPrices.map(d => money(d.price, L.currency) + '/notte ' + d.from + '→' + d.to).join(' · ') + '<br>' : '') +
        ((L.longStayDiscounts || []).length ? '💸 Sconti lunghi: ' + L.longStayDiscounts.map(d => '-' + d.pct + '% da ' + d.minNights + ' notti').join(' · ') + '<br>' : '') +
        ((L.blockedDates || []).length ? '🚫 Date non disponibili: ' + L.blockedDates.slice(0, 6).map(d => d.from + '→' + d.to).join(' · ') : '📅 Calendario: nessuna data bloccata dichiarata') + '</p>' : '') +
      (L.cin ? '<p class="src">CIN: ' + esc(L.cin) + '</p>' : '') +
      (L.reviewsCount ? '<p class="src">⭐ ' + String(L.ratingAvg).replace('.', ',') + '/5 · ' + L.reviewsCount + ' recensioni da soggiorni confermati OM · traduzione automatica non attiva, testo originale</p><div data-reviews="' + L.id + '"></div>' : '') + total + videoEmbed(L) +
      '<p class="acts" style="margin-top:10px">' +
      '<a href="' + esc(L.mapUrl) + '" target="_blank" rel="noopener">🗺️ Posizione</a>' +
      ((L.floorplan || L.floorplanUrl) ? '<a href="' + esc(L.floorplan || L.floorplanUrl) + '" target="_blank" rel="noopener">📐 Planimetria</a>' : '') +
      (L.tour360Url ? '<a href="' + esc(L.tour360Url) + '" target="_blank" rel="noopener">🧭 Tour 360</a>' : '<span class="src">🧭 Tour 360 non fornito</span>') +
      (wa ? '<a href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Ciao, ho visto su OM: ' + L.title) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' : '') +
      (L.contactEmail ? '<a href="mailto:' + esc(L.contactEmail) + '?subject=' + encodeURIComponent('OM: ' + L.title) + '">✉️ Email</a>' : '<a href="#richiesta-servizio">✉️ Richiesta a OM</a>') + '</p>' +
      '<button class="btn" type="button" data-msg="' + L.id + '" style="background:#101826">✉️ Messaggio tramite OM</button><div id="msg-' + L.id + '"></div> ' +
      (L.remoteVisit ? '<button class="btn" type="button" data-visit="' + L.id + '">🎥 Richiedi visita a distanza</button><div id="visit-' + L.id + '"></div> ' : '') +
      '<a class="btn" href="https://wa.me/?text=' + encodeURIComponent('Guarda su OM: ' + L.title + ' ' + location.origin + '/annuncio/' + L.id) + '" target="_blank" rel="noopener">💬 Condividi</a> ' +
      (L.operation === 'soggiorno' ? '<button class="btn" type="button" data-book="' + L.id + '">Richiedi prenotazione</button><div id="book-' + L.id + '"></div>' : '') +
      '<p class="src">Pubblicato su OM da ' + esc(L.ownerName) + ' · ' + esc(L.moderation) +
      ' · <a href="#" data-report="' + L.id + '">Segnala annuncio</a></p></div></article>';
  }
  function renderMyHomes(homes) {
    const box = $('omMyHome'); if (!box) return;
    if (!token) { box.innerHTML = '<p class="lead">Accedi per salvare la tua casa, la stima calcolata con Valutazione OM e i promemoria (APE, caldaia, scadenze).</p>'; return; }
    box.innerHTML = (homes && homes.length) ? homes.map(h => '<div class="notif"><b>🏠 ' + esc(h.label) + '</b> · ' + esc(h.city) + (h.zone ? ' · ' + esc(h.zone) : '') +
      (h.estimate ? '<br>Stima salvata <b>' + money(h.estimate.value, 'EUR') + '</b>' + (h.estimate.basis ? ' · ' + esc(h.estimate.basis) : '') : '<br>Nessuna stima salvata.') +
      (h.reminders || []).filter(r => !r.done).map(r => '<br>⏰ ' + esc(r.date) + ' · ' + esc(r.title)).join('') + '</div>').join('')
      : '<p class="lead">Nessuna casa salvata: aggiungila dalla tua area OM qui sotto.</p>';
  }
  function bindCards(root) {
    root.querySelectorAll('[data-reviews]').forEach(async box => {
      try { const d = await api('/api/reviews?listingId=' + encodeURIComponent(box.dataset.reviews));
        box.innerHTML = d.reviews.map(r => '<p class="src">' + '⭐'.repeat(r.stars) + ' ' + esc(r.text) + ' — ' + esc(r.guestName) + '<br><small>' + esc(r.translationNote || '') + '</small></p>').join('');
      } catch (e) {}
    });
    root.querySelectorAll('[data-msg]').forEach(btn => btn.onclick = () => {
      const box = $('msg-' + btn.dataset.msg); if (!box) return;
      if (!token) { box.innerHTML = '<p class="lead">Accedi o crea un account gratis per scrivere tramite OM.</p>'; if (window.omOpenAuth) window.omOpenAuth('register'); return; }
      box.innerHTML = '<form class="omform" style="grid-template-columns:1fr;box-shadow:none;padding:10px 0">' +
        '<div class="field"><label>Messaggio all’inserzionista (tramite OM)</label><textarea class="msgText" rows="3" maxlength="2000" placeholder="Buongiorno, l’immobile è ancora disponibile? Vorrei informazioni su…"></textarea></div>' +
        '<button class="go" type="submit" style="padding:13px">Invia tramite OM</button><div class="msgOut" aria-live="polite"></div></form>';
      box.querySelector('form').onsubmit = async e => {
        e.preventDefault();
        const out = box.querySelector('.msgOut'); out.textContent = 'Invio…';
        try { const r = await api('/api/messages', { method: 'POST', body: { listingId: btn.dataset.msg, text: box.querySelector('.msgText').value } }); out.innerHTML = '<b>✅ ' + esc(r.note) + '</b>'; }
        catch (err) { out.textContent = err.message; }
      };
    });
    root.querySelectorAll('[data-visit]').forEach(btn => btn.onclick = () => {
      const box = $('visit-' + btn.dataset.visit); if (!box) return;
      if (!token) { box.innerHTML = '<p class="lead">Accedi o crea un account gratis per richiedere la visita a distanza.</p>'; if (window.omOpenAuth) window.omOpenAuth('register'); return; }
      box.innerHTML = '<form class="omform" style="grid-template-columns:1fr;box-shadow:none;padding:10px 0">' +
        '<div class="field"><label>Data e ora visita video</label><input type="datetime-local" class="visWhen" required></div>' +
        '<div class="field"><label>Durata minuti</label><input class="visDur" inputmode="numeric" value="30"></div>' +
        '<div class="field"><label>Partecipanti (separati da virgola)</label><input class="visPart" placeholder="Nome, email…"></div>' +
        '<div class="field"><label>Nota</label><input class="visNote" placeholder="Vorrei vedere anche balcone e vista"></div>' +
        '<button class="go" type="submit" style="padding:13px">Invia richiesta visita</button><div class="visOut" aria-live="polite"></div></form>';
      box.querySelector('form').onsubmit = async e => {
        e.preventDefault(); const out = box.querySelector('.visOut'); out.textContent = 'Invio…';
        try { const r = await api('/api/visits', { method: 'POST', body: { listingId: btn.dataset.visit,
          scheduledAt: new Date(box.querySelector('.visWhen').value).toISOString(), durationMin: box.querySelector('.visDur').value,
          participants: box.querySelector('.visPart').value.split(',').map(x => x.trim()).filter(Boolean), note: box.querySelector('.visNote').value } });
          out.innerHTML = '<b>✅ ' + esc(r.note) + '</b><br>Codice ' + esc(r.visit.code) + ' · <a href="' + esc(r.visit.roomPath) + '" target="_blank" rel="noopener"><b>Pagina visita OM</b></a>';
          loadMy();
        } catch (err) { out.textContent = err.message; }
      };
    });
    root.querySelectorAll('[data-report]').forEach(a => a.onclick = async e => {
      e.preventDefault();
      const reason = prompt('Perché segnali questo annuncio? (es. foto non vere, prezzo falso, duplicato)');
      if (!reason) return;
      try { const r = await api('/api/listings/' + a.dataset.report + '/report', { method: 'POST', body: { reason } }); a.textContent = r.message; } catch (err) { a.textContent = err.message; }
    });
    root.querySelectorAll('[data-book]').forEach(btn => btn.onclick = () => {
      const box = $('book-' + btn.dataset.book);
      const d = id => ($(id) ? $(id).value : '');
      box.innerHTML = '<form class="omform" style="grid-template-columns:1fr;box-shadow:none;padding:10px 0">' +
        '<div class="field"><label>Check-in</label><input type="date" class="bkIn" value="' + esc(d('stIn')) + '" required></div>' +
        '<div class="field"><label>Check-out</label><input type="date" class="bkOut" value="' + esc(d('stOut')) + '" required></div>' +
        '<div class="field"><label>Ospiti</label><input class="bkGuests" inputmode="numeric" value="' + esc(d('stGuests') || '2') + '"></div>' +
        '<div class="field"><label>Nome</label><input class="bkName" value="' + esc(user ? user.name : '') + '" required></div>' +
        '<div class="field"><label>Email</label><input class="bkEmail" type="email" value="' + esc(user ? user.email : '') + '" required></div>' +
        '<div class="field"><label>Telefono</label><input class="bkPhone"></div>' +
        '<div class="field"><label>Messaggio all’host</label><input class="bkMsg" placeholder="Arriviamo nel pomeriggio…"></div>' +
        '<button class="go" type="submit" style="padding:13px">Invia richiesta all’host</button><div class="bkOut" aria-live="polite"></div></form>';
      box.querySelector('form').onsubmit = async e => {
        e.preventDefault();
        const out = box.querySelector('.bkOut'); out.textContent = 'Invio richiesta…';
        try {
          const r = await api('/api/bookings', { method: 'POST', body: {
            listingId: btn.dataset.book, checkIn: box.querySelector('.bkIn').value, checkOut: box.querySelector('.bkOut').value,
            guests: box.querySelector('.bkGuests').value, name: box.querySelector('.bkName').value,
            email: box.querySelector('.bkEmail').value, phone: box.querySelector('.bkPhone').value, message: box.querySelector('.bkMsg').value } });
          out.innerHTML = '<b>✅ Richiesta inviata all’host.</b> ' + r.booking.quote.nights + ' notti · totale stimato <b>' +
            money(r.booking.quote.total, r.booking.quote.currency) + '</b>. ' + esc(r.booking.note);
          loadMy();
        } catch (err) { out.textContent = err.message; }
      };
    });
  }
  async function loadListings() {
    const box = $('omListings'); if (!box) return;
    try {
      const q = new URLSearchParams();
      if ($('omListOp').value) q.set('operation', $('omListOp').value);
      if ($('omListCity').value.trim()) q.set('city', $('omListCity').value.trim());
      const d = await api('/api/listings?' + q);
      box.innerHTML = d.listings.length ? d.listings.map(L => card(L)).join('')
        : '<p class="lead emptyState">Ancora nessun annuncio OM con questi filtri. <a href="#" onclick="return window.omOpenPublish?window.omOpenPublish(\'vendita\'):false"><b>Pubblica tu il primo, gratis.</b></a></p>';
      bindCards(box);
    } catch (e) { box.innerHTML = '<p class="lead">Annunci OM non caricati: riprova tra poco.</p>'; }
  }
  function externalStayCard(r, ctx) {
    const price = r.pricePerNight ? '<div class="price">' + money(r.pricePerNight, r.currency) + ' / notte</div><p class="src">' + esc(r.priceNote || 'Prezzo a notte indicato nella fonte: verifica sul sito originale.') + '</p>'
      : '<div class="price">Prezzo non indicato nella fonte</div><p class="src">' + esc(r.priceNote || 'Prezzo non indicato nella fonte: verifica prezzo e disponibilità sul sito originale.') + '</p>';
    const total = (ctx.nights > 0 && r.totalEstimate)
      ? '<p><b>Totale stimato ' + ctx.nights + ' notti: ' + money(r.totalEstimate, r.currency) + '</b>' +
        '<br><small>pulizie, tasse e disponibilità da verificare sul sito originale</small></p>' : '';
    return '<article class="omcard">' +
      (r.image ? '<img class="ph" src="' + esc(r.image) + '" alt="' + esc(r.title) + '" loading="lazy" onerror="this.outerHTML=\'<div class=&quot;phPlaceholder&quot;><b>O<span>M</span></b><small>Foto nell’annuncio originale</small></div>\'">' : '<div class="phPlaceholder"><b>O<span>M</span></b><small>Foto nell’annuncio originale</small></div>') +
      '<div class="bd"><span class="badge">🌍 ' + esc(r.source) + '</span>' +
      (r.rating ? '<span class="badge">⭐ ' + String(r.rating).replace('.', ',') + '</span>' : '') +
      (r.maxGuests ? '<span class="badge">👥 max ' + r.maxGuests + ' ospiti</span>' : '') + (r.bedrooms ? '<span class="badge">🛏️ ' + r.bedrooms + ' camere</span>' : '') + ((r.unknownFilters && r.unknownFilters.length) ? '<span class="badge">⚠️ Da verificare: ' + esc(r.unknownFilters.join(', ')) + '</span>' : '') +
      price + '<h3>' + esc(r.title) + '</h3>' +
      (r.description ? '<p>' + esc(r.description) + '</p>' : '') + total +
      '<p class="acts" style="margin-top:10px"><a class="btn" href="' + esc(r.url) + '" target="_blank" rel="noopener">Vedi e prenota su ' + esc(r.source) + '</a> ' +
      '<a href="https://wa.me/?text=' + encodeURIComponent('Guarda questo soggiorno su OM: ' + r.title + ' ' + r.url) + '" target="_blank" rel="noopener">💬 Condividi</a></p>' +
      '<p class="src">Annuncio esterno reale · fonte ' + esc(r.source) + ' · prezzo e disponibilità da verificare sul sito originale</p></div></article>';
  }
  async function loadStays() {
    const box = $('omStays'), head = $('omStaysHead'); if (!box) return;
    const city = $('stCity').value.trim(), guests = (parseInt(($('stAdults')||{}).value)||2) + (parseInt(($('stChildren')||{}).value)||0); if($('stGuests'))$('stGuests').value=guests;
    const checkIn = $('stIn').value, checkOut = $('stOut').value, budget = $('stBudget').value.trim();
    const q = new URLSearchParams({ guests: String(guests) });
    if (city) q.set('city', city);
    const budgetNum=budget.replace(/[^0-9.,]/g,'').replace(',','.'); if (budgetNum) q.set('budgetMax', budgetNum);
    if ($('stType') && $('stType').value) q.set('type', $('stType').value);
    if ($('stSort') && $('stSort').value) q.set('sort', $('stSort').value);
    if ($('stBedrooms') && $('stBedrooms').value) q.set('bedroomsMin', $('stBedrooms').value);
    const amVals = [...document.querySelectorAll('#stAmenities input:checked')].map(x => x.value);
    if (amVals.includes('animali')) q.set('pets', '1');
    if (amVals.includes('cancellazione gratuita')) q.set('freeCancellation', '1');
    if (amVals.includes('accessibilita')) q.set('accessibility', '1');
    const am=[...document.querySelectorAll('#stAmenities input:checked')].map(x=>x.value); if(am.length)q.set('amenities',am.join(','));
    if (checkIn && checkOut) { q.set('checkIn', checkIn); q.set('checkOut', checkOut); }
    if (head) head.innerHTML = '<div class="load"><i></i></div><p class="lead">OM confronta soggiorni OM, Airbnb, Booking, Vrbo e altri portali' +
      (city ? ' a <b>' + esc(city) + '</b>' : '') + '…</p>';
    box.innerHTML = ''; if (head) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const d = await api('/api/stays?' + q, { signal: AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined });
      const nights = d.nights || 0;
      const portalBtns = (d.portalLinks || []).map(l =>
        '<a class="btn" style="background:#101826" href="' + esc(l.url) + '" target="_blank" rel="noopener">Cerca su ' + esc(l.name) + '</a>').join(' ');
      if (head) head.innerHTML = city
        ? '<p class="lead"><b>' + d.count + ' soggiorni per ' + esc(d.city) + '</b> (' + d.omCount + ' su OM · ' +
          d.externalCount + ' da ' + Math.max(0, (d.sources || []).length - (d.omCount ? 1 : 0)) + ' portali esterni)' +
          (nights ? ' · ' + nights + ' notti · ' + guests + ' ospiti' : '') + '<br><small>' + esc(d.note) + '</small></p>' +
          (portalBtns ? '<p class="acts">' + portalBtns + '</p>' : '')
        : '<p class="lead">' + esc(d.note) + '</p>';
      box.innerHTML = d.results.length ? d.results.map(r => r.kind === 'om'
        ? card(r.listing, nights > 0 ? { nights, guests, checkIn: d.checkIn } : null)
        : externalStayCard(r, { nights, guests })).join('')
        : (city ? '<p class="lead">' + esc(d.note || ('Nessuna scheda soggiorno utilizzabile restituita dalle fonti per ' + city + ': non significa che non esistano soggiorni; prova i portali qui sopra o un’altra destinazione.')) + ' Sei un host? <a href="#" onclick="return window.omOpenPublish?window.omOpenPublish(\'soggiorno\',{role:\'host\'}):false"><b>Pubblica il tuo B&amp;B gratis su OM.</b></a></p>' : '');
      bindCards(box);
    } catch (e) {
      if (head) head.innerHTML = '';
      box.innerHTML = '<p class="lead"><b>Ricerca soggiorni non riuscita:</b> ' + esc(e.message) + ' Riprova tra poco.</p>';
    }
  }
  const lg = $('omListGo'); if (lg) lg.onclick = loadListings;
  if ($('omListCity')) $('omListCity').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); loadListings(); } });
  if ($('omListOp')) $('omListOp').addEventListener('change', loadListings);
  const sf = $('omStayForm');
  if (sf) sf.onsubmit = e => {
    e.preventDefault();
    const ci = $('stIn').value, co = $('stOut').value;
    const todayIso=new Date().toLocaleDateString('en-CA'); if ((ci && !co) || (!ci && co) || (ci && co && co <= ci) || (ci && ci < todayIso)) {
      $('omStays').innerHTML = '<p class="lead"><b>Date non valide:</b> scegli check-in da oggi in poi e check-out dopo il check-in.</p>';
      return;
    }
    if (!$('stCity').value.trim()) {
      $('omStaysHead').innerHTML = '<p class="lead"><b>Scrivi la destinazione</b> (es. Roma, Molfetta, Dubai) oppure tocca una destinazione qui sopra.</p>';
      $('stCity').focus(); return;
    }
    loadStays();
    const bp=$('bnbPanel')||$('ricerca'); if(bp)bp.scrollIntoView({ behavior: 'smooth' });
  };

  // ---------- servizi OM: preset + modulo richiesta ----------
  document.querySelectorAll('[data-service]').forEach(a => a.addEventListener('click', () => {
    if ($('svService')) $('svService').value = a.dataset.service;
    if (user) { if (!$('svName').value) $('svName').value = user.name; if (!$('svEmail').value) $('svEmail').value = user.email; if (!$('svPhone').value) $('svPhone').value = user.phone || ''; }
  }));
  document.querySelectorAll('[data-publish-op]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    openPublish(a.dataset.publishOp, { role: a.dataset.publishOp === 'soggiorno' ? 'host' : 'privato' });
  }));
  document.querySelectorAll('[data-search-type]').forEach(b => b.addEventListener('click', () => {
    if ($('sTipo')) $('sTipo').value = b.dataset.searchType;
    const r = $('ricerca'); if (r) r.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => { if ($('sDove')) $('sDove').focus(); }, 500);
  }));
  document.querySelectorAll('[data-open-assistant]').forEach(b => b.addEventListener('click', () => {
    const btn = $('asstBtn'), panel = $('asstPanel');
    if (panel && panel.hidden && btn) btn.click();
    else if (panel) panel.hidden = false;
  }));
  const svf = $('omServiceForm');
  if (svf) svf.onsubmit = async e => {
    e.preventDefault();
    const out = $('omServiceOut');
    if ($('svService').value === 'vendi' && !token) {
      out.innerHTML = '<b>Per vendere con OM devi prima registrarti (gratis)</b> o accedere: poi si apre la scheda completa Pubblica annuncio.';
      openAuth('register', { forSell: true }); return;
    }
    out.textContent = 'Invio richiesta a OM…';
    try {
      const r = await api('/api/service-requests', { method: 'POST', body: {
        service: $('svService').value, name: $('svName').value, email: $('svEmail').value,
        phone: $('svPhone').value, city: $('svCity').value, country: $('svCountry').value,
        message: (($('svDetails') && $('svDetails').value.trim()) ? $('svDetails').value.trim() + '\n\n' : '') + $('svMessage').value, consent: $('svConsent').checked } });
      out.innerHTML = '<b>✅ Richiesta ricevuta da OM.</b> Codice <b>' + esc(r.request.code) + '</b> · ' +
        esc(r.request.serviceLabel) + (r.request.city ? ' · ' + esc(r.request.city) : '') +
        '. ' + esc(r.request.emailDelivery || 'Richiesta salvata su OM') + '. Conserva il codice.' + (token ? ' La trovi in Area personale → Le mie richieste.' : '');
      svf.reset();
    } catch (err) { out.textContent = err.message; }
  };

  (function initStays() {
    const chips = $('stChips');
    if (chips) ['Roma', 'Milano', 'Molfetta', 'Venezia', 'Firenze', 'Napoli', 'Dubai', 'Londra', 'Parigi', 'Barcellona'].forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c;
      b.onclick = () => { $('stCity').value = c; loadStays(); };
      chips.appendChild(b);
    });
    const today = new Date(), iso = d => d.toISOString().slice(0, 10);
    if ($('stIn')) { $('stIn').min = iso(today); if (!$('stIn').value) $('stIn').value = iso(new Date(today.getTime() + 7 * 86400000)); }
    if ($('stOut') && !$('stOut').value) $('stOut').value = iso(new Date(today.getTime() + 9 * 86400000));
    if ($('stOut')) $('stOut').min = iso(new Date(today.getTime() + 86400000));
    if ($('stIn')) $('stIn').onchange = () => {
      if (!$('stIn').value) return;
      const next = new Date(Date.parse($('stIn').value) + 86400000);
      $('stOut').min = iso(next);
      if (!$('stOut').value || $('stOut').value <= $('stIn').value) $('stOut').value = iso(new Date(Date.parse($('stIn').value) + 2 * 86400000));
    };
  })();
  async function loadAgencies() {
    const box = $('omAgencies'); if (!box) return;
    try {
      const d = await api('/api/agencies');
      box.innerHTML = d.agencies.length ? d.agencies.map(g =>
        '<div class="notif"><b>🤝 ' + esc(g.agencyName) + '</b>' + ([g.city, g.country].filter(Boolean).length ? ' · ' + esc([g.city, g.country].filter(Boolean).join(', ')) : '') +
        ' · ' + g.listings + (g.listings === 1 ? ' annuncio' : ' annunci') + ' su OM' + (g.operations.length ? ' (' + g.operations.map(esc).join(', ') + ')' : ' · account agenzia registrato, nessun annuncio pubblicato ancora') +
        ((g.listingItems || []).length ? '<br>' + g.listingItems.slice(0, 6).map(L => '<a href="' + esc(L.url) + '"><b>' + esc(L.title) + '</b></a> · ' + esc(L.city) + ' · ' + money(L.price, L.currency)).join('<br>') : '') +
        '<br><a href="#richiesta-servizio" data-service="agenzia-partner"><b>Contatta tramite OM</b></a></div>').join('')
        : '<p class="lead emptyState">Ancora nessuna agenzia registrata su OM: la prima può essere la tua. Iscriviti con il modulo qui sotto o pubblica come agenzia.</p>';
    } catch (e) { box.innerHTML = ''; }
  }
  (async function acceptTeamInvite() {
    const t = new URLSearchParams(location.search).get('team');
    if (!t) return;
    if (!token) { try { sessionStorage.setItem('omTeamInvite', t); } catch (e) {} openAuth('register'); return; }
    try { const r = await api('/api/team/accept', { method: 'POST', body: { token: t } }); alert(r.note); history.replaceState(null, '', location.pathname); }
    catch (e) { alert(e.message); }
  })();
  renderAccount(); loadListings(); loadStays(); loadAgencies();
  if (token) api('/api/me').then(r => { user = r.user; localStorage.setItem('omUser', JSON.stringify(user)); renderAccount(); }).catch(() => { saveSellDraft(); setAuth('', null); if (sellFlow.sellOpen || sellFlow.pending) { pendingSell = true; sellFlow.sellOpen = false; saveSellFlow(); openAuth('register', { forSell: true }); } });
})();
