/* OM app frontend: account, pubblicazione, scheda ricerca/notifiche, soggiorni B&B. */window.OM_PUBLISH_3_STEPS={facebookId:'61597810350794',tag:'PUBBLICATO_FB',steps:['Dati','Prezzo e dettagli','Foto, contatti e revisione']};(function(){function init(){var titles=[].slice.call(document.querySelectorAll('h1,h2,h3,div,span')).filter(function(e){return e.children.length===0&&e.textContent.includes('Pubblica il tuo annuncio')});titles.forEach(function(title){var box=title;while(box&&box!==document.body&&!(box.textContent.includes('TITOLO ANNUNCIO')&&box.textContent.includes('PREZZO')&&box.textContent.includes('FOTO')))box=box.parentElement;if(!box||box.dataset.om3)return;var container=box.querySelector('form')||box;box.dataset.om3='1';var step=1;var nav=document.createElement('div');nav.id='om-publish-nav';nav.style.cssText='display:flex;gap:8px;align-items:center;justify-content:space-between;margin:12px 0;font-weight:700';var label=document.createElement('span');var back=document.createElement('button');var next=document.createElement('button');back.type='button';next.type='button';back.textContent='Indietro';next.textContent='Avanti';nav.append(back,label,next);title.after(nav);var groups=[[],[],[]];var cur=0;[].slice.call(box.querySelectorAll('input,select,textarea')).forEach(function(c){if(c.id==='pbPrice')cur=1;if(c.id==='pbPhotos'||c.id==='pbEmail')cur=2;var row=c.closest('label')||c;groups[cur].push(row);var lab=c.id?box.querySelector('label[for="'+c.id+'"]'):null;if(lab)groups[cur].push(lab)});[].slice.call(box.querySelectorAll('button')).forEach(function(b){if((b.textContent||'').toUpperCase().includes('PUBBLICA ANNUNCIO'))groups[2].push(b)});function show(){label.textContent='Passo '+step+' di 3 — '+window.OM_PUBLISH_3_STEPS.steps[step-1];back.disabled=step===1;next.disabled=step===3;groups.forEach(function(g,i){g.forEach(function(el){el.style.display=i===step-1?'':'none'})})}back.onclick=function(){if(step>1){step--;show()}};next.onclick=function(){if(step<3){step++;show()}};show()})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true})})();
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const groupNum = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  // Importi italiani: "1.200" = 1200, "1.200,50" = 1200.5 (mai 1.2).
  const parseItalianAmount = v => {
    let t = String(v == null ? '' : v).trim().replace(/[^0-9.,-]/g, '');
    if (!t) return 0;
    if (t.includes(',')) { const parts = t.split(','); const dec = parts.pop(); t = parts.join('').replace(/\./g, '') + '.' + dec.replace(/\./g, ''); }
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = parseFloat(t); return Number.isFinite(n) ? n : 0;
  };
  const money = (n, cur) => ({ EUR: '€', USD: '$', GBP: '£' }[cur] || cur || '€') + ' ' + groupNum(n);
  let token = localStorage.getItem('omSession') === '1' ? 'cookie' : ''; const readCsrf = () => { const m = document.cookie.match(/(?:^|; )om_csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : (sessionStorage.getItem('omCsrf') || ''); }; let csrfToken = readCsrf();
  let user = null;
  try { user = JSON.parse(localStorage.getItem('omUser') || 'null'); } catch (e) { user = null; }

  async function api(path, opts) {
    opts = opts || {};
    const method = opts.method || 'GET'; if (!['GET','HEAD','OPTIONS'].includes(method)) csrfToken = readCsrf() || csrfToken;
    const r = await fetch(path, {
      method, credentials: 'same-origin',
      headers: Object.assign({ 'content-type': 'application/json' }, csrfToken && !['GET','HEAD','OPTIONS'].includes(method) ? { 'x-om-csrf': csrfToken } : {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined, signal: opts.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Operazione non riuscita, riprova.');
    return j;
  }
  function setAuth(t, u, csrf) {
    // Il token di sessione vive solo nel cookie HttpOnly: in browser restano
    // flag non sensibile, profilo pubblico e CSRF di scheda.
    token = t ? 'cookie' : ''; user = u || null; csrfToken = csrf || csrfToken || '';
    localStorage.removeItem('omToken');
    if (token) { localStorage.setItem('omSession', '1'); localStorage.setItem('omUser', JSON.stringify(user)); if (csrfToken) sessionStorage.setItem('omCsrf', csrfToken); }
    else { localStorage.removeItem('omSession'); localStorage.removeItem('omUser'); sessionStorage.removeItem('omCsrf'); csrfToken = ''; }
    renderAccount();
  }

  // ---------- account ----------
  // Stato unico del dialogo account: da autenticati mai moduli Accedi/Crea
  // account (tab compresi), solo pannello account; da non autenticati i
  // moduli tornano. Forgot/reset da link email restano accessibili.
  function renderAuthDialog(mode) {
    const logged = !!(user && token);
    const accountMode = logged && mode !== 'forgot' && mode !== 'reset';
    const wasAccountMode = !!($('authAccountPanel') && !$('authAccountPanel').hidden);
    if ($('authTabs')) $('authTabs').hidden = logged;
    if ($('authAccountPanel')) $('authAccountPanel').hidden = !accountMode;
    if (accountMode) {
      ['modalRegisterForm','modalLoginForm','modalForgotForm','modalResetForm'].forEach(id => { if ($(id)) $(id).hidden = true; });
      ['mRgPw','mLiPw','mRsPw'].forEach(id => { if ($(id)) $(id).value = ''; });
      if ($('authTitle')) $('authTitle').textContent = 'Il tuo account OMHOME.IT';
      if ($('authSub')) $('authSub').textContent = 'Sei già collegato: usa la tua area personale, Mia casa e il centro notifiche.';
      if ($('authAccountInfo')) $('authAccountInfo').textContent = '👤 ' + (user.name || 'Account') + (user.email ? ' · ' + user.email : '');
    } else if (!logged) {
      if (wasAccountMode && !mode) mode = 'login'; // logout: moduli ripristinati subito
      if ($('authAccountInfo')) $('authAccountInfo').textContent = '';
      if (mode) {
        const reg = mode !== 'login', forgot = mode === 'forgot', reset = mode === 'reset';
        if ($('modalRegisterForm')) $('modalRegisterForm').hidden = !reg || forgot || reset;
        if ($('modalLoginForm')) $('modalLoginForm').hidden = reg || forgot || reset;
        if ($('modalForgotForm')) $('modalForgotForm').hidden = !forgot;
        if ($('modalResetForm')) $('modalResetForm').hidden = !reset;
        if ($('tabCrea')) $('tabCrea').setAttribute('aria-selected', String(reg && !forgot && !reset));
        if ($('tabAccedi')) $('tabAccedi').setAttribute('aria-selected', String(!reg && !forgot && !reset));
        if ($('authTitle')) $('authTitle').textContent = reset ? 'Nuova password OM' : forgot ? 'Password dimenticata' : reg ? 'Crea il tuo account OM' : 'Accedi a OM';
      }
    }
    return accountMode;
  }
  function renderHeaderAuth() {
    const b1 = $('btnCreaAccount'), b2 = $('btnAccedi'); if (!b1 || !b2) return;
    if (user && token) { b1.removeAttribute('data-om-action'); b1.removeAttribute('data-om-arg'); b2.removeAttribute('data-om-action'); b2.removeAttribute('data-om-arg'); b1.textContent = '👤 ' + String(user.name || 'Account').split(' ')[0]; b1.setAttribute('aria-label', 'Vai alla tua area personale OMHOME.IT'); b1.onclick = () => { location.hash = '#account'; }; b2.textContent = 'Esci'; b2.setAttribute('aria-label', 'Esci dal tuo account OMHOME.IT'); b2.onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {} setAuth('', null); }; }
    else { b1.dataset.omAction = 'open-auth'; b1.dataset.omArg = 'register'; b2.dataset.omAction = 'open-auth'; b2.dataset.omArg = 'login'; b1.textContent = 'Crea account'; b1.removeAttribute('aria-label'); b1.onclick = () => openAuth('register'); b2.textContent = 'Accedi'; b2.removeAttribute('aria-label'); b2.onclick = () => openAuth('login'); }
    const logged = !!(user && token);
    document.querySelectorAll('[data-modal-auth]').forEach(b => {
      b.textContent = logged ? 'Logout' : 'Accedi';
      b.setAttribute('aria-label', logged ? 'Esci dal tuo account OM (logout)' : 'Accedi a OM');
    });
    document.querySelectorAll('.authMenuLink').forEach(a => {
      if (!a.dataset.omAuthRole) a.dataset.omAuthRole = a.dataset.omArg === 'register' ? 'register' : 'login';
      const isRegister = a.dataset.omAuthRole === 'register';
      a.textContent = logged ? (isRegister ? '👤 ' + String(user.name || 'Account').split(' ')[0] : 'Esci') : (isRegister ? 'Crea account' : 'Accedi');
      a.href = logged && isRegister ? '#account' : '#ricerca';
      if (logged) { a.removeAttribute('data-om-action'); a.removeAttribute('data-om-arg'); }
      else { a.dataset.omAction = 'open-auth'; a.dataset.omArg = isRegister ? 'register' : 'login'; }
      a.onclick = logged ? async e => {
        if (isRegister) return;
        e.preventDefault();
        try { await api('/api/auth/logout', { method: 'POST' }); } catch (err) {}
        setAuth('', null);
      } : null;
    });
    const contactAuth = $('omContactAuthLink');
    if (contactAuth) contactAuth.textContent = logged ? '🔔 La tua area OMHOME.IT' : '🔔 Crea account / Accedi';
    const myHomeLead = $('omMyHomeLead');
    if (myHomeLead) myHomeLead.textContent = logged
      ? 'Sei collegato al tuo account OMHOME.IT: da qui gestisci scheda “Cosa cerco”, ricerche salvate, preferiti, annunci pubblicati e richieste. Per il valore nel tempo usa la Valutazione OMHOME.IT e conserva il risultato nella tua area personale.'
      : 'Accedi o crea un account OMHOME.IT per salvare la scheda “Cosa cerco”, salvare ricerche e preferiti e gestire annunci pubblicati, preferiti e richieste. Per il valore nel tempo usa la Valutazione OMHOME.IT e conserva il risultato nella tua area personale.';
    renderAuthDialog();
  }
  // Flusso Vendi persistente: ricarica/chiusura scheda non deve perdere
  // né l'intento (registrazione prima, scheda dopo) né i dati compilati.
  // Bozze solo su questo dispositivo (localStorage, 7 giorni); MAI password.
  const SELL_FLOW_KEY = 'omSellFlow';
  // La scheda Vendi È la scheda completa Pubblica annuncio (screenshot):
  // bozza di tutti i campi testo/select, mai file, mai consensi, mai password.
  const SELL_FIELDS = ['pbOp','pbType','pbTitle','pbDesc','pbPrice','pbCurrency','pbCity','pbZone','pbCountry','pbAddress','pbLat','pbLng','pbSqm','pbRooms','pbBedrooms','pbBathrooms','pbFloor','pbEnergy','pbFeatures','pbVideoUrl','pbFloorplanUrl','pbTour360Url','pbVisitUrl','pbCin','pbStayType','pbGuests','pbBeds','pbCleaning','pbTax','pbMinNights','pbCheckIn','pbCheckOut','pbRules','pbCancellation','pbCancellationPolicy','pbBlockFrom','pbBlockTo','pbPets','pbAccessibility','pbSeasonPrice','pbSeasonFrom','pbSeasonTo','pbLongPct','pbLongNights','pbEmail','pbPhone','pbWhatsapp','pbAgency','pbPublisherType','pbCondition','pbFurnished','pbRegion','pbProvince','pbPostal','pbGeoCityId','pbGeoZoneId','pbGeoZoneManual','pbCountryCode','pbGeoExtent','pbHeating','pbSaleType','pbAuctionDate'];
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
    // Soggiorno: il tipo è il tipo struttura (stessa tassonomia della ricerca
    // B&B), non il tipo immobile vendita/affitto.
    if ($('pbTypeWrap')) $('pbTypeWrap').hidden = stay;
    // CIN solo per strutture in Italia.
    const country = ($('pbCountry') && $('pbCountry').value || 'Italia').trim().toLowerCase();
    const cinRequired = stay && ['italia', 'italy', 'it', ''].includes(country);     if ($('pbCinWrap')) $('pbCinWrap').hidden = !cinRequired;     if ($('pbCin')) { $('pbCin').required = cinRequired; $('pbCin').setAttribute('aria-required', cinRequired ? 'true' : 'false'); }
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
  // Uscita modali: back del telefono chiude la finestra (bozza salvata),
  // non abbandona il sito. Una sola entry history per flusso auth->pubblica.
  let modalHistoryPushed = false;
  function pushModalHistory(name) {
    try {
      if (!(history.state && history.state.omModal)) { history.pushState({ omModal: name }, '', location.href); modalHistoryPushed = true; }
    } catch (e) {}
  }
  function popModalHistory(fromPop) {
    // Chiusura manuale: goHome() sostituisce l'entry modale con #ricerca,
    // niente history.back() asincrono che annullerebbe la home. Back fisico:
    // popstate ha gia' lasciato l'entry, qui si chiude solo la finestra.
    modalHistoryPushed = false;
  }
  function goHome() {
    const ric = document.getElementById('ricerca');
    try { history.replaceState(null, '', location.pathname + '#ricerca'); } catch (e) { location.hash = '#ricerca'; }
    if (ric && ric.scrollIntoView) ric.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  function modalBack() {
    // Indietro = back del telefono: popstate chiude la modale e va alla home.
    if (modalHistoryPushed) { try { history.back(); return; } catch (e) {} }
    if ($('publishOverlay') && $('publishOverlay').classList.contains('open')) closePublishHome();
    else closeAuthHome();
  }
  function modalAccount() {
    if ($('publishOverlay') && $('publishOverlay').classList.contains('open')) closePublish();
    else if ($('authOverlay') && $('authOverlay').classList.contains('open')) closeAuth();
    modalHistoryPushed = false;
    if (token) {
      try { history.replaceState(null, '', location.pathname + '#account'); } catch (e) { location.hash = '#account'; }
      const a = document.getElementById('account'); if (a && a.scrollIntoView) a.scrollIntoView();
    } else openAuth('login');
  }
  async function modalAuthToggle() {
    if (user && token) {
      saveSellDraft(); saveAuthDraft();
      try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {}
      setAuth('', null); renderHeaderAuth(); renderAuthDialog('login');
      if ($('publishOverlay') && $('publishOverlay').classList.contains('open')) closePublishHome();
      else closeAuthHome();
    } else {
      if ($('publishOverlay') && $('publishOverlay').classList.contains('open')) { saveSellDraft(); $('publishOverlay').classList.remove('open'); sellFlow.sellOpen = false; }
      openAuth('login');
    }
  }
  function initModalNav(prefix) {
    if ($(prefix + 'Back')) $(prefix + 'Back').onclick = modalBack;
    if ($(prefix + 'HomeBtn')) $(prefix + 'HomeBtn').onclick = prefix === 'publish' ? closePublishHome : closeAuthHome;
    if ($(prefix + 'Account')) $(prefix + 'Account').onclick = modalAccount;
    if ($(prefix + 'Auth')) $(prefix + 'Auth').onclick = modalAuthToggle;
  }
  const AUTH_SUB = 'Crea il tuo account gratis o accedi: pubblichi annunci, salvi la scheda di ricerca e ricevi avvisi sugli immobili adatti a te.';
  let omSavedScrollY=null;
  function openAuth(mode, opts) {
    const ov = $('authOverlay'); if (!ov) return;
    if(!ov.classList.contains('open')) omSavedScrollY=(window.__omPreAuthScrollY!=null?window.__omPreAuthScrollY:(window.__omSavedScrollY!=null?window.__omSavedScrollY:window.scrollY)); window.__omPreAuthScrollY=null;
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
    ov.classList.add('open'); document.body.style.overflow = 'hidden'; pushModalHistory('auth'); renderHeaderAuth();
    const accountMode = renderAuthDialog(mode);
    // PR93: riapplica lo stato dopo eventuali handler secondari/fallback
    // (Menu -> Accedi, delega macro13) che possono riaprire il modulo.
    setTimeout(() => { renderAuthDialog(mode); const f = $(accountMode ? 'authPanelAccount' : reset ? 'mRsPw' : forgot ? 'mFgEmail' : reg ? 'mRgName' : 'mLiEmail'); if (f) f.focus({preventScroll:true}); }, 50);
    setTimeout(() => renderAuthDialog(mode), 300);
  }
  function closeAuth(abandon, fromPop, skipRestore) {
    const ov = $('authOverlay'); const wasOpen = !!(ov && ov.classList.contains('open'));
    if (ov) ov.classList.remove('open'); document.body.style.overflow = '';
    if (abandon !== false) saveAuthDraft();
    sellFlow.authOpen = false;
    if (abandon !== false) pendingSell = false; // chiusura volontaria: niente riapertura a sorpresa
    saveSellFlow();
    if (wasOpen && abandon !== false) popModalHistory(fromPop);
    const savedY=(omSavedScrollY!=null?omSavedScrollY:window.__omSavedScrollY); if (!skipRestore && savedY!=null && abandon!==false) { omSavedScrollY=null; window.__omSavedScrollY=null; try{history.scrollRestoration='manual'}catch(e){} const omRestore=()=>{document.documentElement.scrollLeft=0;document.body.scrollLeft=0;window.scrollTo({top:savedY,left:0,behavior:'instant'})}; omRestore(); requestAnimationFrame(omRestore); setTimeout(omRestore,60); setTimeout(omRestore,180); setTimeout(omRestore,400); } else if (skipRestore) { omSavedScrollY=null; window.__omSavedScrollY=null; }
  }
  function closeAuthHome() { closeAuth(undefined,false,true); goHome(); }
  function initAuthModal() {
    if (!$('authOverlay')) return;
    $('authClose').onclick = function(){closeAuth()};
    if ($('authHome')) $('authHome').onclick = closeAuthHome;
    initModalNav('auth'); renderHeaderAuth();
    if ($('authPanelAccount')) $('authPanelAccount').onclick = modalAccount;
    if ($('authPanelMyHome')) $('authPanelMyHome').onclick = () => { closeAuth(false); try { history.replaceState(null, '', location.pathname + '#mia-casa'); } catch (e) { location.hash = '#mia-casa'; } const m = $('mia-casa'); if (m && m.scrollIntoView) m.scrollIntoView(); };
    if ($('authPanelLogout')) $('authPanelLogout').onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {} setAuth('', null); renderHeaderAuth(); renderAuthDialog('login'); if ($('authSub')) $('authSub').textContent = 'Sei uscito dal tuo account OMHOME.IT: puoi accedere di nuovo o creare un account.'; const f = $('mLiEmail'); if (f) f.focus({preventScroll:true}); };
    $('authOverlay').addEventListener('click', e => { if (e.target === $('authOverlay')) closeAuth(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('authOverlay').classList.contains('open') && !($('publishOverlay') && $('publishOverlay').classList.contains('open'))) closeAuth(); });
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
        const r = await api('/api/auth/register', { method: 'POST', body: { name: $('mRgName').value, email: $('mRgEmail').value, password: $('mRgPw').value, role: $('mRgRole').value, agencyName: $('mRgAgency').value, phone: $('mRgPhone').value, consent: $('mRgConsent').checked, privacyVersion: '2026-12-17.1', termsVersion: '2026-12-17.1', lang: localStorage.getItem('omLang') || 'it' } });
        setAuth('cookie', r.user, r.csrfToken); afterAuth();
      } catch (err) { $('mRgOut').textContent = err.message; }
    };
    $('modalLoginForm').onsubmit = async e => {
      e.preventDefault(); saveAuthDraft(); $('mLiOut').textContent = 'Accesso…';
      try {
        const r = await api('/api/auth/login', { method: 'POST', body: { email: $('mLiEmail').value, password: $('mLiPw').value } });
        setAuth('cookie', r.user, r.csrfToken); afterAuth();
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
        openAuth('login'); if ($('authAccountPanel') && !$('authAccountPanel').hidden && $('authSub')) $('authSub').textContent = r.message; else if ($('mLiOut')) $('mLiOut').textContent = r.message;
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
        .then(r => { openAuth('login'); if (token && $('authSub')) $('authSub').textContent = r.message + ' Sei già dentro: usa la tua area personale OMHOME.IT.'; else if ($('mLiOut')) $('mLiOut').textContent = r.message; if (token) api('/api/me').then(m => { user = m.user; localStorage.setItem('omUser', JSON.stringify(user)); renderAccount(); }).catch(() => {}); })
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
    const role = opts.role || (operation ? (op === 'soggiorno' ? 'host' : 'privato') : (sellFlow.publishRole || (op === 'soggiorno' ? 'host' : 'privato')));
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
    if ($('pbPublisherType') && !editingId) $('pbPublisherType').value =
      ['privato','agenzia','costruttore','host','investitore'].includes(role) ? role : 'privato';
    if ($('pbCountry') && !$('pbCountry').value) $('pbCountry').value = 'Italia';
    sellFlow.sellOpen = true; sellFlow.authOpen = false; saveSellFlow(); saveSellDraft();
    const ao = $('authOverlay'); if (ao) ao.classList.remove('open');
    ov.classList.add('open'); document.body.style.overflow = 'hidden'; pushModalHistory('publish'); renderHeaderAuth();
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
    set('pbPublisherType', L.publisherType || L.ownerRole || 'privato');
    set('pbCondition', L.condition || '');
    set('pbFurnished', L.furnished === true ? '1' : L.furnished === false ? '0' : '');
    set('pbRegion', L.region); set('pbProvince', L.province); set('pbPostal', L.postalCode); set('pbCountryCode', L.countryCode);
    set('pbGeoCityId', L.geo && L.geo.cityId); set('pbGeoZoneId', L.geo && L.geo.zoneId); set('pbGeoZoneManual', L.geo && L.geo.zoneManual ? '1' : ''); set('pbGeoExtent', L.geo && L.geo.extent ? L.geo.extent.join(',') : '');
    if (window.omGeoRefreshLabels) window.omGeoRefreshLabels(); set('pbHeating', L.heating); set('pbSaleType', L.saleType); set('pbAuctionDate', L.auctionDate);
    set('pbVideoUrl', L.videoUrl); set('pbFloorplanUrl', L.floorplanUrl); set('pbTour360Url', L.tour360Url); set('pbVisitUrl', L.visitExternalUrl); if ($('pbRemoteVisit')) $('pbRemoteVisit').checked = L.remoteVisit === true;
    set('pbCin', L.cin); set('pbStayType', L.stayType || ({ 'B&B': 'bnb', Appartamento: 'appartamento', 'Casa vacanza': 'casa', Villa: 'villa', Hotel: 'hotel', Residence: 'residence', Agriturismo: 'agriturismo', Ostello: 'hostel', 'Campeggio / glamping': 'campeggio' }[L.type] || 'bnb')); syncPublishOp(); set('pbGuests', L.maxGuests); set('pbBeds', L.beds);
    set('pbCleaning', L.cleaningFee); set('pbTax', L.touristTaxPerPersonNight);
    set('pbMinNights', L.minNights); set('pbCheckIn', L.checkIn); set('pbCheckOut', L.checkOut);
    set('pbRules', L.houseRules); set('pbCancellation', L.cancellation); set('pbCancellationPolicy', L.cancellationPolicy || 'moderata');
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
  function closePublish(fromPop) {
    const ov = $('publishOverlay'); const wasOpen = !!(ov && ov.classList.contains('open'));
    editingId = '';
    saveSellDraft(); // bozza conservata: riaprendo Vendi/Pubblica i dati ci sono ancora
    if (ov) ov.classList.remove('open'); document.body.style.overflow = '';
    sellFlow.sellOpen = false; saveSellFlow();
    if (wasOpen) popModalHistory(fromPop === true);
  }
  function closePublishHome() { closePublish(); goHome(); }
  function initPublish() {
    const ov = $('publishOverlay'); if (!ov) return;
    if ($('publishClose')) $('publishClose').onclick = closePublishHome;
    if ($('publishHome')) $('publishHome').onclick = closePublishHome;
    initModalNav('publish'); renderHeaderAuth();
    ov.addEventListener('click', e => { if (e.target === ov) closePublishHome(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closePublishHome(); });
    window.addEventListener('popstate', () => {
      if (ov.classList.contains('open')) { closePublish(true); goHome(); }
      else if ($('authOverlay') && $('authOverlay').classList.contains('open')) { closeAuth(undefined, true); goHome(); }
    });
    restoreDraft(SELL_FIELDS, 'sellDraft'); syncPublishOp();
    if ($('pbCountry')) $('pbCountry').addEventListener('input', syncPublishOp);
    watchDraft(SELL_FIELDS, saveSellDraft);
  }
  window.omOpenAuth = openAuth; window.omCloseAuth = closeAuth; window.__omAppReady = true;
  window.omOpenSell = openSell;
  window.omOpenPublish = openPublish;
  window.omSaveSellDraft = saveSellDraft;
  window.omSavePublishDraft = saveSellDraft;
  window.omSaveAuthDraft = saveAuthDraft;
  window.omClosePublishHome = closePublishHome;
  window.omCloseAuthHome = closeAuthHome;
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
      box.innerHTML = '<div class="notif"><b>Ciao ' + esc(user.name) + '</b> · <span class="omAccountEmail">' + esc(user.email) + '</span> · ' + esc(user.role) +
        (user.agencyName ? ' · ' + esc(user.agencyName) : '') +
        (user.emailVerified ? ' · <span class="badge">✅ Email verificata</span>' : ' · <span class="badge">✉️ Email da verificare</span>') +
        ' <button class="btn" id="omLogout" type="button" style="background:#101826">Esci</button> ' +
        '<a class="btn" href="/onboarding" role="button" data-om-action="open-publish" data-om-arg="vendita">📣 Pubblica annuncio</a></div>' +
        (user.emailVerified ? '' :
          '<div class="notif"><b>Verifica la tua email.</b> ' +
          (user.emailConfigured
            ? 'Ti abbiamo scritto da info@omhome.it: apri il link nella email (controlla anche lo spam). Finché non verifichi non puoi pubblicare.'
            : 'La comunicazione via email sarà disponibile quando il servizio sarà attivato, quindi non ti abbiamo inviato nulla: per ora puoi pubblicare lo stesso, la verifica diventerà obbligatoria all’attivazione.') +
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
      const notifBadge = $('omNotifBadge');
      if (notifBadge) { notifBadge.textContent = d.unread ? d.unread + ' non lette' : ''; notifBadge.hidden = !d.unread; }
      const notifReadAll = $('omNotifRead');
      if (notifReadAll) notifReadAll.hidden = !d.unread;
      let bell = document.getElementById('omBellBadge');
      if (!bell) {
        const host = document.querySelector('.authBtns');
        if (host) { bell = document.createElement('a'); bell.id = 'omBellBadge'; bell.href = '#account'; bell.className = 'authBtn'; bell.setAttribute('aria-label', 'Notifiche'); host.appendChild(bell); }
      }
      if (bell) bell.textContent = '🔔' + (d.unread ? ' ' + d.unread : '');
      $('omNotifications').innerHTML = d.notifications.length ? d.notifications.map(n =>
        '<div class="notif' + (n.read ? ' read' : '') + '"><b>' + esc(n.title) + '</b>' + (n.read ? '' : ' <span class="badge">nuova</span>') + '<br>' + esc(n.message) +
        '<br><small>' + new Date(n.createdAt).toLocaleString('it-IT') + ' · ' + esc(n.delivery || 'in-app') + '</small><br>' +
        '<a href="' + esc(n.link || '#account') + '"><b>' + (n.conversationId ? 'Apri conversazione' : 'Vedi scheda') + '</b></a> ' +
        (n.read ? '' : '<button class="btn" type="button" data-notif-read="' + esc(n.id) + '">Segna letta</button> ') +
        '<button class="btn" type="button" data-notif-del="' + esc(n.id) + '">Elimina</button></div>').join('')
        : '<p class="lead">Nessuna notifica per ora: salva una ricerca e OMHOME.IT ti avvisa a ogni nuovo immobile o ribasso adatto.</p>';
      document.querySelectorAll('[data-notif-read]').forEach(b => b.onclick = async () => { await api('/api/notifications/' + b.dataset.notifRead + '/read', { method: 'POST' }); loadNotifications(); });
      document.querySelectorAll('[data-notif-del]').forEach(b => b.onclick = async () => { await api('/api/notifications/' + b.dataset.notifDel, { method: 'DELETE' }); loadNotifications(); });
      if (d.prefs) {
        const set = (id2, v) => { const e = $(id2); if (e) e.checked = !!v; };
        set('pfNewApp', d.prefs.newListings.inApp); set('pfNewEmail', d.prefs.newListings.email);
        set('pfDropApp', d.prefs.priceDrops.inApp); set('pfDropEmail', d.prefs.priceDrops.email);
        set('pfMsgApp', d.prefs.messageReplies.inApp); set('pfMsgEmail', d.prefs.messageReplies.email);
        if ($('pfDigest')) $('pfDigest').value = d.prefs.digest || 'subito';
      }
    } catch (e) { if (/Accedi/.test(e.message)) setAuth('', null); }
  }
  // MASTER360 P4-6 UI: serie 30gg, funnel, thread chat, calendario host.
  const REV_CATS = [['pulizia','Pulizia'],['posizione','Posizione'],['accoglienza','Accoglienza'],['servizi','Servizi'],['qualitaPrezzo','Qualità-prezzo']];
  const catSelects = cls => REV_CATS.map(c => '<label>' + c[1] + ' <select class="' + cls + '" data-cat="' + c[0] + '">' +
    [5,4,3,2,1].map(n => '<option value="' + n + '">' + n + '/5</option>').join('') + '</select></label>').join(' ');
  const readCats = box => { const o = {}; box.querySelectorAll('[data-cat]').forEach(sel => { o[sel.dataset.cat] = sel.value; }); return o; };
  const catText = r => (r && r.categories && Object.keys(r.categories).length)
    ? '<br><small>' + REV_CATS.filter(c => r.categories[c[0]]).map(c => c[1] + ' ' + r.categories[c[0]] + '/5').join(' · ') + '</small>' : '';
  function renderSeries30(dash) {
    if (!dash || !dash.series30) return '';
    const max = Math.max(1, ...dash.series30.map(r => r.totale));
    const bars = dash.series30.map(r => '<div title="' + r.date + ': ' + r.totale + ' eventi (view ' + r.view + ', contatti ' + r.contatto + ', visite ' + r.visita + ', prenotazioni ' + r.prenotazione + ')" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:64px"><div style="background:#e4572e;border-radius:3px 3px 0 0;height:' + Math.max(3, Math.round(r.totale / max * 56)) + 'px"></div></div>').join('');
    const f = dash.funnel30 || {};
    const funnel = (f.stages || []).map(st => '<div><b>' + st.count + '</b>' + esc(st.label) +
      (st.rateFromViewsPct != null && st.stage !== 'views' ? ' (' + String(st.rateFromViewsPct).replace('.', ',') + '% delle view)' : '') + '</div>').join('');
    return '<h3>📈 Ultimi 30 giorni (eventi reali registrati)</h3>' +
      '<div style="display:flex;gap:2px;align-items:flex-end" role="img" aria-label="Serie temporale eventi ultimi 30 giorni">' + bars + '</div>' +
      '<small>' + esc(dash.series30[0].date) + ' → ' + esc(dash.series30[dash.series30.length - 1].date) + ' · view/contatti/visite/prenotazioni dagli eventi OM</small>' +
      '<h3>🔻 Funnel 30 giorni: views → contatti → visite/prenotazioni</h3><div class="stats">' + funnel + '</div>' +
      '<p><button class="btn" type="button" data-exportcsv="listings">⬇️ Export CSV annunci</button> ' +
      '<button class="btn" type="button" data-exportcsv="events" style="background:#101826">⬇️ Export CSV eventi</button></p>';
  }
  function renderThreads(msgs) {
    const threads = msgs.threads || [];
    if (!threads.length) return '<p class="lead">Nessuna conversazione: per scrivere a un inserzionista apri la sua scheda in “Annunci pubblicati su OM” e tocca “✉️ Messaggio tramite OM”.</p>';
    return threads.map(t => '<div class="notif' + (t.unread ? '' : ' read') + '"><b>' + esc(t.listingTitle) + '</b> · con ' + esc(t.otherName || 'utente OM') +
      (t.unread ? ' · <b>' + t.unread + ' non letti</b>' : '') +
      t.messages.map(m => '<br>' + (m.mine ? '🟢 Tu: ' : '💬 ' + esc(m.fromName) + ': ') + esc(m.text) +
        ' <small>' + new Date(m.createdAt).toLocaleString('it-IT') + (m.mine ? '' : (m.read ? ' · letto' : ' · non letto')) + '</small>').join('') +
      '<br>' + (msgs.quickReplies || []).map(q => ' <button class="btn" type="button" data-reply="' + t.messages[t.messages.length - 1].id + '" data-replytext="' + esc(q) + '">' + esc(q) + '</button>').join('') +
      ' <button class="btn" type="button" data-reply="' + t.messages[t.messages.length - 1].id + '" style="background:#101826">✉️ Rispondi</button>' +
      (t.unread ? ' <button class="btn" type="button" data-markread="' + esc(t.threadId) + '">✔️ Segna letti</button>' : '') +
      ' <button class="btn" type="button" data-reportmsg="' + t.messages[t.messages.length - 1].id + '" style="background:#101826">🚩 Segnala</button>' +
      ' <button class="btn" type="button" data-blockuser="' + esc(t.otherId) + '" style="background:#101826">🚫 Blocca utente</button>' +
      '<span id="reply-' + t.messages[t.messages.length - 1].id + '"></span></div>').join('');
  }
  async function renderHostCalendar(listingId, month, box) {
    try {
      const d = await api('/api/listings/' + listingId + '/host-calendar?month=' + encodeURIComponent(month));
      const firstWeekday = (d.days[0].weekday + 6) % 7; // lunedì = 0
      const colors = { disponibile: '#e7f6ec', bloccata: '#f3d9d7', prenotata: '#dbeafe', richiesta: '#fff3cd' };
      const icons = { disponibile: '🟢', bloccata: '🚫', prenotata: '🛏️', richiesta: '⏳' };
      box.innerHTML = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">' +
        ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(x => '<div style="text-align:center"><b>' + x + '</b></div>').join('') +
        Array.from({ length: firstWeekday }).map(() => '<div></div>').join('') +
        d.days.map(day => '<div title="' + day.date + ' · ' + day.status + (day.guestName ? ' · ' + esc(day.guestName) : '') + '" style="background:' + colors[day.status] + ';border:1px solid #d9e0ea;border-radius:8px;padding:5px;min-height:52px">' +
          '<b>' + Number(day.date.slice(8)) + '</b> ' + icons[day.status] + '<br><small>' + money(day.pricePerNight, day.currency) + '/notte' + (day.seasonal ? ' stagionale' : '') +
          (day.guestName ? '<br>' + esc(day.guestName) : '') + '</small></div>').join('') + '</div>' +
        '<small>🟢 disponibile · 🚫 bloccata · 🛏️ prenotata confermata · ⏳ richiesta pendente (scade in 48h) · prezzo/notte in ogni giorno</small>';
    } catch (e) { box.textContent = e.message; }
  }
  let chatPollTimer = null, chatLastPoll = '';
  function startChatPolling() {
    if (chatPollTimer || !token) return;
    chatLastPoll = new Date().toISOString();
    chatPollTimer = setInterval(async () => {
      if (!token || document.hidden) return; // polling leggero: solo scheda visibile
      try {
        const d = await api('/api/messages?since=' + encodeURIComponent(chatLastPoll));
        chatLastPoll = d.polledAt || new Date().toISOString();
        const badge = $('omChatBadge');
        if (badge) badge.textContent = d.unread ? d.unread + ' non letti' : '';
        if (d.received && d.received.length) loadMy();
      } catch (e) {}
    }, 30000);
  }
  async function loadMy() {
    if (!token) return;
    try {
      const [mine, bk, fav, msgs, revs, profs, reqs, dash, homes, visits, team, myRevs, hostReport, myPros, quoteReqs, myMarket, marketOrders] = await Promise.all([api('/api/my/listings'), api('/api/bookings'), api('/api/favorites').catch(() => ({ favorites: [] })), api('/api/messages').catch(() => ({ received: [], sent: [], quickReplies: [] })), api('/api/me/export').then(d => d.reviews || []).catch(() => []), api('/api/search-profiles').catch(() => ({ profiles: [] })), api('/api/service-requests').catch(() => ({ requests: [] })), api('/api/my/dashboard').then(d => d.dashboard).catch(() => null), api('/api/my/homes').then(d => d.homes || []).catch(() => []), api('/api/visits').catch(() => ({ sent: [], received: [] })), api('/api/team').catch(() => ({ sent: [], memberships: [] })), api('/api/my/reviews').catch(() => ({ mine: [], onMyListings: [] })), api('/api/my/host-report').catch(() => null), api('/api/my/professionals').catch(() => ({ professionals: [] })), api('/api/quote-requests').catch(() => ({ sent: [], received: [] })), api('/api/my/market').catch(() => ({ items: [] })), api('/api/market/orders').catch(() => ({ orders: [] }))]);
      myListingsCache = [...(mine.listings || []), ...(mine.shared || [])];
      renderMyHomes(homes);
      $('omMyBox').innerHTML =
        (dash ? '<h3>📊 Dashboard ' + (user.role === 'agenzia' ? 'agenzia' : user.role === 'host' ? 'host' : 'personale') + '</h3><div class="stats">' +
          '<div><b>' + dash.listings + '</b>annunci (' + dash.published + ' online)</div><div><b>' + dash.views + '</b>visualizzazioni</div>' +
          '<div><b>' + dash.messagesReceived + '</b>contatti/messaggi</div><div><b>' + dash.favoritesOnMyListings + '</b>preferiti sui tuoi annunci</div>' +
          '<div><b>' + dash.bookingsReceived + '</b>richieste soggiorno</div><div><b>' + dash.serviceRequests + '</b>richieste OM</div>' +
          '<div><b>' + (dash.drafts || 0) + '</b>bozze non pubbliche</div><div><b>' + (dash.expired || 0) + '</b>scaduti da rinnovare</div>' +
          '<div><b>' + ((dash.eventCounts && dash.eventCounts.view) || 0) + '</b>view registrate</div>' +
          '<div><b>' + ((dash.eventCounts && dash.eventCounts.contatto) || 0) + '</b>contatti registrati</div>' +
          '<div><b>' + ((dash.eventCounts && dash.eventCounts.visita) || 0) + '</b>visite registrate</div>' +
          '<div><b>' + ((dash.eventCounts && dash.eventCounts.prenotazione) || 0) + '</b>prenotazioni registrate</div>' +
          '<div><b>' + ((dash.eventCounts && dash.eventCounts['cambio-prezzo']) || 0) + '</b>cambi prezzo</div>' +
          '<div><b>' + dash.reviewsOnMyListings + '</b>recensioni</div><div><b>' + dash.savedSearches + '</b>ricerche salvate</div></div>' : '') +
        renderSeries30(dash) +
        ((dash && dash.recentEvents && dash.recentEvents.length)
          ? '<h3>🕘 Ultimi eventi sui tuoi annunci</h3>' + dash.recentEvents.slice(0, 10).map(e =>
            '<div class="notif read"><b>' + esc(e.type) + '</b> · ' + esc(e.listingTitle) + '<br><small>' +
            new Date(e.at).toLocaleString('it-IT') + '</small></div>').join('')
          : '') +
        '<div class="toolbar" aria-label="Area personale OM">' +
        '<a class="btn" href="#omMessaggi">✉️ Messaggi (' + msgs.received.length + ')</a>' +
        '<a class="btn" href="#omRecensioni" style="background:#101826">⭐ Recensioni (' + revs.length + ')</a>' +
        '<a class="btn" href="#omPreferiti" style="background:#101826">❤️ Preferiti (' + fav.favorites.length + ')</a>' +
        '<a class="btn" href="#omRicerche" style="background:#101826">🔔 Le mie ricerche (' + (profs.profiles || []).length + ')</a>' +
        '<a class="btn" href="#omMieiAnnunci" style="background:#101826">🏠 I tuoi annunci (' + mine.listings.length + ')</a>' +
         '<a class="btn" href="#omPrenotazioni" style="background:#101826">🛏️ Prenotazioni (' + (bk.received.length + bk.sent.length) + ')</a>' +
        '<a class="btn" href="#omRichieste" style="background:#101826">✉️ Le mie richieste (' + (reqs.requests || []).length + ')</a></div>' +
        '<h3 id="omMieiAnnunci">I tuoi annunci (' + mine.listings.length + ')</h3>' + (mine.listings.map(L =>
          '<div class="notif"><b>' + esc(L.title || 'Bozza senza titolo') + '</b> · ' + esc(L.city) + ' · ' + (L.price ? money(L.price, L.currency) : 'prezzo da inserire') +
          ' · <b>' + esc({ bozza: '💾 Bozza non pubblica', pubblicato: '✅ Pubblicato', pausa: '⏸️ In pausa', scaduto: '⌛ Scaduto' }[L.status] || L.status) + '</b>' +
          ' · ' + esc(L.publisherType || L.ownerRole || 'privato') + ' · ' + (L.views || 0) + ' visite' +
          (L.publishedAt ? '<br><small>Pubblicato il ' + new Date(L.publishedAt).toLocaleDateString('it-IT') +
            (L.expiresAt ? ' · ' + (L.status === 'scaduto' ? 'scaduto il ' : 'scade il ') + new Date(L.expiresAt).toLocaleDateString('it-IT') + ' (90 giorni, rinnovo gratis)' : '') +
            (L.updatedAt ? ' · ultimo aggiornamento ' + new Date(L.updatedAt).toLocaleDateString('it-IT') : '') + '</small>' : '<br><small>Bozza sul server: non visibile agli utenti finché non la pubblichi.</small>') +
          (L.status === 'pubblicato' ? ' <a href="/annuncio/' + L.id + '" target="_blank" rel="noopener"><b>Pagina pubblica</b></a>' : '') +
          ' <button class="btn" type="button" data-edit="' + L.id + '">✏️ Modifica</button>' +
          (L.status === 'bozza' ? ' <button class="btn" type="button" data-publishdraft="' + L.id + '">📣 Pubblica bozza</button>' : '') +
          (L.status === 'pubblicato' || L.status === 'pausa'
            ? ' <button class="btn" type="button" data-pause="' + L.id + '" data-status="' + L.status + '">' + (L.status === 'pausa' ? 'Riattiva' : 'Pausa') + '</button>' : '') +
          (L.status !== 'bozza' ? ' <button class="btn" type="button" data-renew="' + L.id + '">🔄 Rinnova 90 giorni</button>' : '') +
          ' <button class="btn" type="button" data-duplicate="' + L.id + '">📋 Duplica</button>' +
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
        '<h3 id="omMessaggi">✉️ Chat tramite OM <span id="omChatBadge">' + (msgs.unread ? msgs.unread + ' non letti' : '') + '</span></h3>' +
        '<p class="lead">Conversazioni raggruppate per annuncio e utente. Aggiornamento automatico leggero ogni 30 secondi con la scheda visibile.</p>' +
        renderThreads(msgs) +
        ((msgs.blocked && msgs.blocked.length) ? '<p class="lead">🚫 Utenti bloccati: ' + msgs.blocked.map(b => esc(b.name || b.userId) +
          ' <button class="btn" type="button" data-unblockuser="' + esc(b.userId) + '">Sblocca</button>').join(' · ') + '</p>' : '') +
        '<h3 id="omRecensioni">⭐ Le tue recensioni (' + revs.length + ')</h3>' +
        (revs.map(r => '<div class="notif">' + '⭐'.repeat(r.stars) + ' ' + r.stars + '/5 · ' + esc(r.kind || 'soggiorno') + '<br>' + esc(r.text) + catText(r) +
          (r.hostReply ? '<br>↩️ Risposta host: ' + esc(r.hostReply.text) : '') +
          '<br><small>' + new Date(r.createdAt).toLocaleString('it-IT') + '</small></div>').join('') ||
          '<p class="lead">Nessuna recensione ancora: dopo il check-out di un soggiorno confermato trovi qui sotto, nelle prenotazioni inviate, il tasto “⭐ Recensisci soggiorno”. Per un inserzionista: dopo contatto o visita confermata, dalla sua scheda.</p>') +
        '<h3>⭐ Recensioni sui tuoi annunci (' + ((myRevs && myRevs.onMyListings) || []).length + ')</h3>' +
        (((myRevs && myRevs.onMyListings) || []).map(r => '<div class="notif">' + '⭐'.repeat(r.stars) + ' ' + r.stars + '/5 · ' + esc(r.guestName) +
          ' · base verificata: ' + esc(r.verifiedBasis || 'soggiorno') + '<br>' + esc(r.text) + catText(r) +
          (r.hostReply ? '<br>↩️ Tua risposta: ' + esc(r.hostReply.text) : '') +
          '<br><small>' + new Date(r.createdAt).toLocaleString('it-IT') + (r.moderation && r.moderation !== 'pubblicata' ? ' · ' + esc(r.moderation) : '') + '</small>' +
          ' <button class="btn" type="button" data-reviewreply="' + r.id + '">↩️ Rispondi come host</button>' +
          ' <button class="btn" type="button" data-reviewreport="' + r.id + '" style="background:#101826">🚩 Segnala recensione</button><span id="revreply-' + r.id + '"></span></div>').join('') ||
          '<p class="lead">Ancora nessuna recensione sui tuoi annunci.</p>') +
        '<h3 id="omProfessional">🧑‍💼 OM PROFESSIONAL — i tuoi profili (' + (myPros.professionals || []).length + ')</h3>' +
        ((myPros.professionals || []).map(x => '<div class="notif"><b>' + esc(x.name) + '</b> · ' + esc(x.category) + ' · ' + esc(x.city) + ' · ' + (x.verified ? 'verificato OM' : 'non ancora verificato OM') + ' · ' + esc(x.status) + ' <button class="btn" type="button" data-proact="' + x.id + '" data-status="' + (x.status === 'pausa' ? 'pubblicato' : 'pausa') + '">' + (x.status === 'pausa' ? 'Riattiva' : 'Pausa') + '</button> <button class="btn" type="button" data-prodel="' + x.id + '" style="background:#101826">Elimina</button></div>').join('') || '<p class="lead">Nessun profilo professionale: <a href="#professional"><b>crealo nella directory OM</b></a>.</p>') +
        '<h3>📩 Preventivi inviati ' + (quoteReqs.sent || []).length + ' · ricevuti ' + (quoteReqs.received || []).length + '</h3>' +
        (quoteReqs.received || []).map(q => '<div class="notif"><b>' + esc(q.professionalName) + '</b> · ' + esc(q.requesterName) + '<br>' + esc(q.text) + '<br><small>' + esc(q.status) + '</small>' + (q.status === 'inviata' ? ' <button class="btn" type="button" data-quoteact="' + q.id + '" data-status="accettata">Accetta</button> <button class="btn" type="button" data-quoteact="' + q.id + '" data-status="rifiutata" style="background:#101826">Rifiuta</button>' : q.status === 'accettata' ? ' <button class="btn" type="button" data-quoteact="' + q.id + '" data-status="completata">Completa</button>' : '') + '</div>').join('') +
        (quoteReqs.sent || []).map(q => '<div class="notif read"><b>' + esc(q.professionalName) + '</b><br>' + esc(q.text) + '<br><small>' + esc(q.status) + '</small>' + (['inviata','accettata'].includes(q.status) ? ' <button class="btn" type="button" data-quoteact="' + q.id + '" data-status="annullata" style="background:#101826">Annulla</button>' : '') + '</div>').join('') +
        '<h3 id="omMarket">🛒 OM MARKET — i tuoi prodotti/servizi (' + (myMarket.items || []).length + ')</h3>' +
        ((myMarket.items || []).map(x => '<div class="notif"><b>' + esc(x.title) + '</b> · ' + esc(money(x.price, x.currency)) + ' · disponibilità ' + x.stock + ' · ' + esc(x.status) + ' <button class="btn" type="button" data-marketact="' + x.id + '" data-status="' + (x.status === 'pausa' ? 'pubblicato' : 'pausa') + '">' + (x.status === 'pausa' ? 'Riattiva' : 'Pausa') + '</button> <button class="btn" type="button" data-marketdel="' + x.id + '" style="background:#101826">Elimina</button></div>').join('') || '<p class="lead">Nessun prodotto: <a href="#market"><b>pubblica nel catalogo OM</b></a>.</p>') +
        '<h3>🧾 Prove del carrello OM MARKET — acquisti reali non ancora disponibili (' + (marketOrders.orders || []).length + ')</h3>' +
        ((marketOrders.orders || []).map(o => '<div class="notif read"><b>' + esc(o.id) + '</b> · ' + esc(money(o.total, o.currency)) + ' · ' + esc(o.status) + ' · pagamenti ' + esc(o.paymentStatus) + '</div>').join('') || '<p class="lead">Nessun ordine di prova.</p>') +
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
        '<p class="lead">Richieste pendenti: scadono automaticamente dopo 48 ore senza risposta dell’host. I pagamenti online non sono ancora disponibili: nessun addebito viene effettuato: nessun pagamento online, nessun hold, nessun pagamento di prova.</p>' +
        bk.received.map(b => '<div class="notif"><b>' + esc(b.listingTitle) + '</b> · ' + esc(b.name) + ' · ' + b.checkIn + ' → ' + b.checkOut +
          ' · ' + b.guests + ' ospiti · ' + money(b.quote.total, b.quote.currency) + ' · ' + esc(b.email) + ' · <b>' + esc(b.status) + '</b>' +
          (b.status === 'richiesta inviata' && b.expiresAt ? '<br>⏳ Scade il ' + new Date(b.expiresAt).toLocaleString('it-IT') + ' se non rispondi (48h).' : '') +
          '<br><small>' + esc(b.cancellationTerms || '') + '</small>' +
          (b.cancellationOutcome ? '<br><small>Cancellata da ' + esc(b.cancellationOutcome.cancelledBy) + ': rimborso dichiarato ' + b.cancellationOutcome.refundPct + '% (' + money(b.cancellationOutcome.refundAmount, b.cancellationOutcome.currency) + '). ' + esc(b.cancellationOutcome.note) + '</small>' : '') +
          (b.status === 'richiesta inviata' ? ' <button class="btn" type="button" data-bk="' + b.id + '" data-bkstatus="confermata">Conferma</button> <button class="btn" type="button" data-bk="' + b.id + '" data-bkstatus="rifiutata" style="background:#101826">Rifiuta</button>' : '') +
          (b.status === 'confermata' ? ' <button class="btn" type="button" data-bk="' + b.id + '" data-bkstatus="cancellata" style="background:#101826">Cancella come host</button>' : '') + '</div>').join('') +
        bk.sent.map(b => '<div class="notif read"><b>' + esc(b.listingTitle) + '</b> · ' + b.checkIn + ' → ' + b.checkOut + ' · <b>' + esc(b.status) + '</b>' +
          (b.status === 'richiesta inviata' && b.expiresAt ? '<br>⏳ In attesa host: scade il ' + new Date(b.expiresAt).toLocaleString('it-IT') + ' (48h).' : '') +
          '<br><small>' + esc(b.cancellationTerms || '') + '</small>' +
          (b.cancellationOutcome ? '<br><small>Rimborso dichiarato ' + b.cancellationOutcome.refundPct + '% (' + money(b.cancellationOutcome.refundAmount, b.cancellationOutcome.currency) + '). ' + esc(b.cancellationOutcome.note) + '</small>' : '') +
          (['richiesta inviata', 'confermata'].includes(b.status) ? ' <button class="btn" type="button" data-bkcancel="' + b.id + '" style="background:#101826">Cancella prenotazione</button>' : '') +
          (b.status === 'confermata' && b.checkOut <= new Date().toISOString().slice(0, 10)
            ? ' <button class="btn" type="button" data-review="' + b.id + '">⭐ Recensisci soggiorno</button><span id="rev-' + b.id + '"></span>'
            : b.status === 'confermata' ? ' <small>⭐ Recensione disponibile dopo il check-out (' + b.checkOut + ').</small>' : '') + '</div>').join('') +
        (hostReport ? '<h3>💶 Report ricavi confermati e task host</h3><div class="stats">' +
          '<div><b>' + hostReport.revenue.confirmedCount + '</b>prenotazioni confermate</div>' +
          '<div><b>' + hostReport.revenue.upcomingCount + '</b>in arrivo</div>' +
          '<div><b>' + hostReport.revenue.pendingCount + '</b>richieste pendenti</div>' +
          hostReport.revenue.byCurrency.map(c => '<div><b>' + money(c.grossTotal, c.currency) + '</b>ricavi confermati dichiarati (' + c.bookings + ' prenotazioni, ' + c.nights + ' notti)</div>').join('') +
          '</div><p class="lead">' + esc(hostReport.revenue.note) + '</p>' +
          '<h3>🧹 Task check-in / pulizie / risposte</h3>' +
          (hostReport.tasks.map(t => '<div class="notif' + (t.done ? ' read' : '') + '">' +
            (t.type === 'pulizie' ? '🧹' : t.type === 'checkin' ? '🔑' : '⏳') + ' <b>' + esc(t.date) + '</b> · ' + esc(t.label) +
            ' · ' + esc(t.listingTitle) + ' <button class="btn" type="button" data-hosttask="' + esc(t.key) + '" data-done="' + (t.done ? '0' : '1') + '">' +
            (t.done ? '↩️ Riapri' : '✔️ Fatto') + '</button></div>').join('') || '<p class="lead">Nessun task: compaiono da prenotazioni confermate e richieste pendenti.</p>') : '');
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
          '<h3>📅 Calendario host: ' + esc(L.title) + '</h3><div class="notif">' +
          '<label>Mese <input type="month" class="hostCalMonth" data-hostcalmonth="' + L.id + '" value="' + new Date().toISOString().slice(0, 7) + '"></label> ' +
          '<button class="btn" type="button" data-hostcal="' + L.id + '">Mostra calendario mensile</button>' +
          '<div data-hostcalbox="' + L.id + '" style="margin:10px 0">Carico calendario…</div>' +
          'Bloccate: ' + ((L.blockedDates || []).map(d => d.from + '→' + d.to).join(' · ') || 'nessuna') +
          '<br>Stagionali: ' + ((L.seasonalPrices || []).map(d => money(d.price, L.currency) + ' ' + d.from + '→' + d.to).join(' · ') || 'nessuno') +
          '<br>Sconti lunghi: ' + ((L.longStayDiscounts || []).map(d => '-' + d.pct + '% da ' + d.minNights + ' notti').join(' · ') || 'nessuno') +
          '<form class="omform" data-calform="' + L.id + '" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
          '<div class="field"><label>Blocca da</label><input type="date" class="calFrom"></div><div class="field"><label>a</label><input type="date" class="calTo"></div>' +
          '<div class="field"><label>Prezzo stagionale €</label><input class="calSeasonPrice" inputmode="numeric"></div>' +
          '<div class="field"><label>Stagione da</label><input type="date" class="calSeasonFrom"></div><div class="field"><label>Stagione a</label><input type="date" class="calSeasonTo"></div>' +
          '<div class="field"><label>Sconto lungo %</label><input class="calLongPct" inputmode="numeric"></div><div class="field"><label>da notti</label><input class="calLongNights" inputmode="numeric"></div>' +
          '<div class="field"><label>Policy cancellazione</label><select class="calPolicy">' +
          [['flessibile','Flessibile (gratuita fino a 1 giorno prima)'],['moderata','Moderata (gratuita fino a 5 giorni prima)'],['rigida','Rigida (gratuita fino a 14 giorni prima)']]
            .map(o => '<option value="' + o[0] + '"' + ((L.cancellationPolicy || 'moderata') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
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
      document.querySelectorAll('[data-markread]').forEach(btn => btn.onclick = async () => {
        try { await api('/api/messages/read', { method: 'POST', body: { threadId: btn.dataset.markread } }); } catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-reportmsg]').forEach(btn => btn.onclick = async () => {
        const reason = prompt('Perché segnali questa conversazione?');
        if (!reason) return;
        try { const r = await api('/api/messages/report', { method: 'POST', body: { messageId: btn.dataset.reportmsg, reason } }); alert(r.message); }
        catch (e) { alert(e.message); }
      });
      document.querySelectorAll('[data-blockuser]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Bloccare questo utente? Non potrete più scrivervi tramite OM.')) return;
        try { const r = await api('/api/users/block', { method: 'POST', body: { userId: btn.dataset.blockuser } }); alert(r.message); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-unblockuser]').forEach(btn => btn.onclick = async () => {
        try { await api('/api/users/unblock', { method: 'POST', body: { userId: btn.dataset.unblockuser } }); } catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-exportcsv]').forEach(btn => btn.onclick = async () => {
        try {
          const r = await fetch('/api/my/export/' + btn.dataset.exportcsv + '.csv', { credentials: 'same-origin' });
          if (!r.ok) throw new Error('Export non riuscito.');
          const a = document.createElement('a');
          a.href = URL.createObjectURL(await r.blob());
          a.download = 'om-' + (btn.dataset.exportcsv === 'listings' ? 'annunci' : 'eventi') + '.csv'; a.click(); URL.revokeObjectURL(a.href);
        } catch (e) { alert(e.message); }
      });
      document.querySelectorAll('[data-hostcal]').forEach(btn => {
        const box = document.querySelector('[data-hostcalbox="' + btn.dataset.hostcal + '"]');
        const monthInput = document.querySelector('[data-hostcalmonth="' + btn.dataset.hostcal + '"]');
        if (box) renderHostCalendar(btn.dataset.hostcal, monthInput ? monthInput.value : new Date().toISOString().slice(0, 7), box);
        btn.onclick = () => { if (box) renderHostCalendar(btn.dataset.hostcal, monthInput.value, box); };
        if (monthInput) monthInput.onchange = () => { if (box) renderHostCalendar(btn.dataset.hostcal, monthInput.value, box); };
      });
      document.querySelectorAll('[data-hosttask]').forEach(btn => btn.onclick = async () => {
        try { await api('/api/my/host-tasks', { method: 'POST', body: { key: btn.dataset.hosttask, done: btn.dataset.done === '1' } }); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-bkcancel]').forEach(btn => btn.onclick = async () => {
        if (!confirm('Cancellare questa prenotazione secondo la policy dichiarata? OM non ha incassato pagamenti.')) return;
        try { const r = await api('/api/bookings/' + btn.dataset.bkcancel, { method: 'PATCH', body: { status: 'cancellata' } });
          if (r.booking.cancellationOutcome) alert('Cancellata. Rimborso dichiarato ' + r.booking.cancellationOutcome.refundPct + '%. ' + r.booking.cancellationOutcome.note); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-reviewreply]').forEach(btn => btn.onclick = () => {
        const text = prompt('Risposta pubblica come host:');
        if (!text) return;
        api('/api/reviews/' + btn.dataset.reviewreply + '/reply', { method: 'POST', body: { text } })
          .then(() => loadMy()).catch(e => alert(e.message));
      });
      document.querySelectorAll('[data-reviewreport]').forEach(btn => btn.onclick = async () => {
        const reason = prompt('Perché segnali questa recensione?');
        if (!reason) return;
        try { const r = await api('/api/reviews/' + btn.dataset.reviewreport + '/report', { method: 'POST', body: { reason } }); alert(r.message); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      startChatPolling();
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
        try { await api('/api/listings/' + form.dataset.calform + '/calendar', { method: 'PATCH', body: { blockedDates: blocked, seasonalPrices: seasonal, longStayDiscounts: discounts, cancellationPolicy: form.querySelector('.calPolicy') ? form.querySelector('.calPolicy').value : undefined } }); loadMy(); loadStays(); }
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
      document.querySelectorAll('[data-proact],[data-marketact],[data-quoteact]').forEach(btn => btn.onclick = async () => { const kind = btn.dataset.proact ? 'professionals' : btn.dataset.marketact ? 'market' : 'quote-requests'; const idv = btn.dataset.proact || btn.dataset.marketact || btn.dataset.quoteact; try { await api('/api/' + kind + '/' + idv, { method: 'PATCH', body: { status: btn.dataset.status } }); } catch (e) { alert(e.message); } loadMy(); });
      document.querySelectorAll('[data-prodel],[data-marketdel]').forEach(btn => btn.onclick = async () => { if (!confirm('Eliminare definitivamente?')) return; const kind = btn.dataset.prodel ? 'professionals' : 'market'; try { await api('/api/' + kind + '/' + (btn.dataset.prodel || btn.dataset.marketdel), { method: 'DELETE' }); } catch (e) { alert(e.message); } loadMy(); });
      document.querySelectorAll('[data-pause]').forEach(btn => btn.onclick = async () => {
        await api('/api/listings/' + btn.dataset.pause, { method: 'PATCH', body: { status: btn.dataset.status === 'pausa' ? 'pubblicato' : 'pausa' } });
        loadMy(); loadListings(); loadStays();
      });
      document.querySelectorAll('[data-duplicate]').forEach(btn => btn.onclick = async () => {
        try { const r = await api('/api/listings/' + btn.dataset.duplicate + '/duplicate', { method: 'POST' }); alert(r.note); }
        catch (e) { alert(e.message); }
        loadMy();
      });
      document.querySelectorAll('[data-renew]').forEach(btn => btn.onclick = async () => {
        try { const r = await api('/api/listings/' + btn.dataset.renew + '/renew', { method: 'POST' }); alert(r.note); }
        catch (e) { alert(e.message); }
        loadMy(); loadListings(); loadStays();
      });
      document.querySelectorAll('[data-publishdraft]').forEach(btn => btn.onclick = async () => {
        try { const r = await api('/api/listings/' + btn.dataset.publishdraft, { method: 'PATCH', body: { status: 'pubblicato' } }); alert(r.note || 'Bozza pubblicata su OM.'); }
        catch (e) { alert(e.message + ' Apri Modifica, completa i dati e pubblica dalla scheda.'); }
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
        box.innerHTML = ' <select class="revStars"><option value="5">⭐⭐⭐⭐⭐</option><option value="4">⭐⭐⭐⭐</option><option value="3">⭐⭐⭐</option><option value="2">⭐⭐</option><option value="1">⭐</option></select> ' +
          catSelects('revCat') +
          ' <input class="revText" placeholder="Com’è andato il soggiorno?" maxlength="1000"> <button class="btn" type="button" class="revGo">Invia recensione</button> <span class="revOut"></span>';
        box.querySelector('button').onclick = async () => {
          try { await api('/api/reviews', { method: 'POST', body: { bookingId: btn.dataset.review, stars: box.querySelector('.revStars').value, categories: readCats(box), text: box.querySelector('.revText').value } }); box.innerHTML = ' <b>✅ Recensione pubblicata, grazie.</b>'; loadListings(); }
          catch (e) { box.querySelector('.revOut').textContent = e.message; }
        };
      });
      try {
        const pending = sessionStorage.getItem('omAccountTarget');
        if (pending && $(pending)) { sessionStorage.removeItem('omAccountTarget'); setTimeout(() => $(pending).scrollIntoView({ behavior: 'smooth' }), 150); }
      } catch (err) {}
      document.querySelectorAll('[data-del]').forEach(btn => btn.onclick = async () => {
        if (btn.dataset.confirmDel !== '1') { btn.dataset.confirmDel='1'; btn.textContent='Conferma eliminazione'; setTimeout(()=>{btn.dataset.confirmDel='';btn.textContent='Elimina';},8000); return; }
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
        operation: $('prOp').value, name: $('prName') ? $('prName').value : '', city: $('prCity').value, country: $('prCountry') ? $('prCountry').value : '', zone: $('prZone').value, type: $('prType').value,
        budgetMax: $('prBudget').value, budgetMin: $('prBudgetMin') ? $('prBudgetMin').value : '', roomsMin: $('prRooms').value, sqmMin: $('prSqm').value,
        bathroomsMin: $('prBaths') ? $('prBaths').value : '', sqmMax: $('prSqmMax') ? $('prSqmMax').value : '', roomsMax: $('prRoomsMax') ? $('prRoomsMax').value : '', alerts: { newListings: !$('prAlertNew') || $('prAlertNew').checked, priceDrops: !$('prAlertDrop') || $('prAlertDrop').checked }, freeText: $('prFree') ? $('prFree').value : '', frequency: $('prFreq') ? $('prFreq').value : 'subito',
        features: $('prFeatures').value.split(',').map(s => s.trim()).filter(Boolean),
        channel: $('prChannel').value, consent: $('prConsent').checked } });
      out.innerHTML = '<b>Scheda attiva.</b> Immobili già su OM adatti a te: <b>' + r.matchesFound + '</b> (vedi notifiche). ' +
        'Da ora ogni nuovo annuncio corrispondente ti genera una notifica in automatico' +
        ($('prChannel').value === 'email' ? '; avviso via email disponibile solo quando il servizio sarà attivato; fino ad allora resta la notifica in-app e OM te lo dichiara.' :
          $('prChannel').value === 'whatsapp' ? '; WhatsApp automatico non attivo: avviso in-app, nessun messaggio fingendo l’invio.' : '.');
      loadNotifications(); loadMy();
    } catch (err) { out.textContent = err.message; }
  };
  const prefsForm = $('omPrefsForm');
  if (prefsForm) prefsForm.onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/api/me/notification-prefs', { method: 'PATCH', body: {
        newListings: { inApp: $('pfNewApp').checked, email: $('pfNewEmail').checked },
        priceDrops: { inApp: $('pfDropApp').checked, email: $('pfDropEmail').checked },
        messageReplies: { inApp: $('pfMsgApp').checked, email: $('pfMsgEmail').checked },
        digest: $('pfDigest').value } });
      $('omPrefsOut').innerHTML = '<b>Preferenze avvisi salvate.</b>';
    } catch (err) { $('omPrefsOut').textContent = err.message; }
  };
  const nr = $('omNotifRead');
  if (nr) nr.onclick = async () => { await api('/api/notifications/read', { method: 'POST' }); loadNotifications(); };

  // ---------- media: compressione foto, file -> dataURL ----------
  function fileData(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
  function compressPhoto(file) {
    // Niente URL.createObjectURL (blob:): la CSP OM img-src consente
    // 'self' data: https: ma non blob:, quindi Image(blob:) veniva
    // bloccata e risultava sempre "0 foto pronte". FileReader -> data:
    // e' gia' consentito dalla CSP, senza allargarla.
    return fileData(file).then(dataUrl => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.82));
        } catch (e) { rej(new Error('Foto non leggibile: ' + (file.name || 'file') + '. Usa JPEG, PNG o WebP.')); }
      };
      img.onerror = () => rej(new Error('Foto non leggibile: ' + (file.name || 'file') + '. Usa JPEG, PNG o WebP.'));
      img.src = dataUrl;
    }));
  }
  const photoInput = $('pbPhotos');
  if (photoInput) photoInput.onchange = async () => {
    const files = [...photoInput.files].slice(0, 30);
    $('pbPhotoPreview').innerHTML = 'Preparo le foto…';
    const results = await Promise.all(files.map(f => compressPhoto(f).then(u => ({ u })).catch(e => ({ err: e.message }))));
    const urls = results.map(r => r.u).filter(Boolean);
    const failed = results.filter(r => r.err);
    $('pbPhotoPreview').innerHTML = urls.map(u => '<img src="' + u + '" alt="">').join('') +
      '<span class="badge">' + urls.length + ' foto pronte (max 30)' + (photoInput.files.length > 30 ? ': usate solo le prime 30' : '') + '</span>' +
      (failed.length ? '<span class="badge">' + failed.length + ' foto non accettate: ' + esc(failed[0].err) + '</span>' : '');
  };
  const geo = $('pbGeo');
  if (geo) geo.onclick = () => {
    if (!navigator.geolocation) { geo.textContent = 'Posizione non supportata da questo browser'; return; }
    geo.textContent = '📍 Cerco la posizione…';
    navigator.geolocation.getCurrentPosition(async p => {
      $('pbLat').value = p.coords.latitude.toFixed(6); $('pbLng').value = p.coords.longitude.toFixed(6);
      geo.textContent = '📍 Posizione inserita: ' + $('pbLat').value + ', ' + $('pbLng').value;
      try {
        const r = await fetch('/api/geo/reverse?lat=' + $('pbLat').value + '&lng=' + $('pbLng').value).then(x => x.json());
        const g = r && r.result;
        if (g) {
          if (g.city && $('pbCity')) $('pbCity').value = g.city;
          if (g.zone && $('pbZone')) { $('pbZone').value = g.zone; if ($('pbGeoZoneManual')) $('pbGeoZoneManual').value = '1'; }
          if (g.country && $('pbCountry')) $('pbCountry').value = g.country;
          if (g.countryCode && $('pbCountryCode')) $('pbCountryCode').value = g.countryCode;
          if (g.region && $('pbRegion')) $('pbRegion').value = g.region;
          if (g.province && $('pbProvince')) $('pbProvince').value = g.province;
          if (g.postalCode && $('pbPostal')) $('pbPostal').value = g.postalCode;
          if (g.address && $('pbAddress') && !$('pbAddress').value) $('pbAddress').value = g.address;
          syncPublishOp(); if (window.omGeoRefreshLabels) window.omGeoRefreshLabels(); saveSellDraft();
        }
      } catch (e) {}
    }, () => { geo.textContent = '📍 Posizione non autorizzata: scrivi indirizzo o coordinate'; });
  };
  // ---------- geolocalizzazione B&B: autocomplete città/zona ----------
  // Città selezionata da suggerimenti univoci (Photon/OpenStreetMap via
  // /api/geo): Paese, regione, provincia, CAP e coordinate si compilano da
  // soli; le zone proposte sono limitate alla città scelta (bbox + catalogo
  // OM); zona libera salvata come inserimento manuale etichettato.
  (function initGeoAutocomplete() {
    const cityIn = $('pbCity'), zoneIn = $('pbZone');
    if (!cityIn || !zoneIn) return;
    const lang = (document.documentElement.lang || 'it').slice(0, 2);
    const sugBtn = (label, sub) => '<button type="button" role="option" style="display:block;width:100%;text-align:left;background:#fff;border:0;border-bottom:1px solid #eef1f6;padding:12px 14px;min-height:48px;cursor:pointer;font:inherit"><b>' + esc(label) + '</b>' + (sub ? '<br><small>' + esc(sub) + '</small>' : '') + '</button>';
    function showSug(box, items, onPick) {
      if (!box) return;
      if (!items.length) { box.hidden = true; box.innerHTML = ''; return; }
      box.innerHTML = items.map((it, i) => sugBtn(it.label, it.sub)).join('');
      box.hidden = false;
      [...box.querySelectorAll('button')].forEach((b, i) => { b.onclick = () => { box.hidden = true; onPick(items[i].data); }; });
    }
    const hideLater = box => setTimeout(() => { if (box) box.hidden = true; }, 250);
    function refreshLabels() {
      const cs = $('pbCitySel'), zs = $('pbZoneSel');
      if (cs) cs.textContent = $('pbGeoCityId') && $('pbGeoCityId').value ? '✓ Città selezionata: ' + [cityIn.value, $('pbRegion') && $('pbRegion').value, $('pbCountry') && $('pbCountry').value].filter(Boolean).join(', ') : '';
      if (zs) zs.textContent = !zoneIn.value ? '' : ($('pbGeoZoneManual') && $('pbGeoZoneManual').value === '1' ? 'Zona inserita manualmente (non in catalogo)' : '✓ Zona selezionata dai suggerimenti');
    }
    window.omGeoRefreshLabels = refreshLabels;
    function clearCitySelection() {
      ['pbGeoCityId', 'pbGeoExtent', 'pbCountryCode', 'pbGeoZoneId'].forEach(id => { if ($(id)) $(id).value = ''; });
      if ($('pbGeoZoneManual')) $('pbGeoZoneManual').value = zoneIn.value ? '1' : '';
      refreshLabels();
    }
    let cityTimer = null, citySeq = 0;
    cityIn.addEventListener('input', () => {
      clearCitySelection();
      const q = cityIn.value.trim(), seq = ++citySeq;
      clearTimeout(cityTimer);
      if (q.length < 2) { showSug($('pbCitySug'), [], () => {}); return; }
      cityTimer = setTimeout(async () => {
        try {
          const r = await fetch('/api/geo/cities?q=' + encodeURIComponent(q) + '&lang=' + lang).then(x => x.json());
          if (seq !== citySeq) return;
          showSug($('pbCitySug'), (r.results || []).map(c => ({
            label: c.name,
            sub: [c.region, c.province, c.country, c.postalCode, c.fallback ? ((c.source || 'catalogo OM') + ' · dati da completare') : c.id].filter(Boolean).join(' · '),
            data: c,
          })), c => {
            cityIn.value = c.name;
            // Fallback catalogo OM senza paese/regione: non azzerare i
            // campi gia presenti, restano da completare manualmente.
            if (c.country && $('pbCountry')) $('pbCountry').value = c.country;
            if (c.countryCode && $('pbCountryCode')) $('pbCountryCode').value = c.countryCode;
            if (c.region && $('pbRegion')) $('pbRegion').value = c.region;
            if (c.province && $('pbProvince')) $('pbProvince').value = c.province;
            if ($('pbPostal') && c.postalCode) $('pbPostal').value = c.postalCode;
            if ($('pbLat') && c.lat != null) $('pbLat').value = c.lat;
            if ($('pbLng') && c.lng != null) $('pbLng').value = c.lng;
            if ($('pbGeoCityId')) $('pbGeoCityId').value = c.id;
            if ($('pbGeoExtent')) $('pbGeoExtent').value = c.extent ? c.extent.join(',') : '';
            zoneIn.value = ''; if ($('pbGeoZoneId')) $('pbGeoZoneId').value = ''; if ($('pbGeoZoneManual')) $('pbGeoZoneManual').value = '';
            syncPublishOp(); refreshLabels(); saveSellDraft();
            zoneIn.focus();
          });
        } catch (e) { showSug($('pbCitySug'), [], () => {}); }
      }, 300);
    });
    cityIn.addEventListener('blur', () => hideLater($('pbCitySug')));
    let zoneTimer = null, zoneSeq = 0;
    async function loadZones() {
      const q = zoneIn.value.trim(), seq = ++zoneSeq;
      const extent = $('pbGeoExtent') ? $('pbGeoExtent').value : '';
      const params = new URLSearchParams({ q, city: cityIn.value.trim(), countryCode: $('pbCountryCode') ? $('pbCountryCode').value : '', extent, lang });
      try {
        const r = await fetch('/api/geo/zones?' + params).then(x => x.json());
        if (seq !== zoneSeq) return;
        showSug($('pbZoneSug'), (r.results || []).map(z => ({
          label: z.name, sub: [cityIn.value.trim(), z.source].filter(Boolean).join(' · '), data: z,
        })), z => {
          zoneIn.value = z.name;
          if ($('pbGeoZoneId')) $('pbGeoZoneId').value = z.id;
          if ($('pbGeoZoneManual')) $('pbGeoZoneManual').value = '';
          refreshLabels(); saveSellDraft();
        });
      } catch (e) { showSug($('pbZoneSug'), [], () => {}); }
    }
    zoneIn.addEventListener('focus', () => { if (cityIn.value.trim()) loadZones(); });
    zoneIn.addEventListener('input', () => {
      if ($('pbGeoZoneId')) $('pbGeoZoneId').value = '';
      if ($('pbGeoZoneManual')) $('pbGeoZoneManual').value = zoneIn.value.trim() ? '1' : '';
      refreshLabels();
      clearTimeout(zoneTimer); zoneTimer = setTimeout(loadZones, 300);
    });
    zoneIn.addEventListener('blur', () => hideLater($('pbZoneSug')));
    refreshLabels();
  })();
  const opSel = $('pbOp');
  if (opSel) { opSel.onchange = () => { syncPublishOp(); saveSellDraft(); }; syncPublishOp(); }

  // ---------- pubblicazione ----------
  const pub = $('omPublishForm');
  let previewConfirmed = false;
  function showPublishPreview() {
    const box = $('pbPreview'); if (!box) return;
    const v = id => ($(id) ? $(id).value : '');
    const imgs = [...document.querySelectorAll('#pbPhotoPreview img')].map(i => i.src);
    const price = parseItalianAmount(v('pbPrice'));
    box.hidden = false;
    box.innerHTML = '<div class="notif"><b>👁️ Anteprima annuncio (come lo vedranno gli utenti OM)</b>' +
      (imgs.length ? '<div class="thumbs">' + imgs.map(u => '<img src="' + u + '" alt="">').join('') + '</div>' : '<p class="src">Nessuna foto caricata.</p>') +
      '<div class="price">' + esc(v('pbCurrency') || 'EUR') + ' ' + groupNum(price) +
      (v('pbOp') === 'soggiorno' ? ' / notte' : v('pbOp') === 'affitto' ? ' / mese' : '') + '</div>' +
      '<h3>' + esc(v('pbTitle') || 'Titolo da inserire') + '</h3>' +
      '<p>📍 ' + esc([v('pbZone'), v('pbCity'), v('pbCountry')].filter(Boolean).join(', ')) + '</p>' +
      '<p>' + esc(v('pbDesc')) + '</p>' + (v('pbOp') === 'soggiorno' && v('pbCin') ? '<p class="src">CIN: ' + esc(v('pbCin')) + '</p>' : '') + '<p>' +
      (v('pbSqm') ? '<span class="badge">📐 ' + esc(v('pbSqm')) + ' mq</span> ' : '') +
      (v('pbRooms') ? '<span class="badge">🚪 ' + esc(v('pbRooms')) + ' vani</span> ' : '') +
      (v('pbBathrooms') ? '<span class="badge">🛁 ' + esc(v('pbBathrooms')) + ' bagni</span> ' : '') +
      (v('pbEnergy') ? '<span class="badge">⚡ Classe ' + esc(v('pbEnergy')) + '</span> ' : '') +
      (v('pbCondition') ? '<span class="badge">' + esc(v('pbCondition')) + '</span> ' : '') +
      (v('pbFurnished') === '1' ? '<span class="badge">Arredato</span> ' : v('pbFurnished') === '0' ? '<span class="badge">Non arredato</span> ' : '') +
      '<span class="badge">Pubblicato da: ' + esc(v('pbPublisherType') || 'privato') + '</span></p>' +
      '<p class="src">Controlla anteprima, poi premi di nuovo “Pubblica annuncio su OM” per confermare. Online 90 giorni, rinnovabile gratis.</p></div>';
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  async function submitPublish(status) {
    status = status === 'bozza' ? 'bozza' : 'pubblicato';
    const out = $('omPublishOut'); if(!$('pbPrivacyRead')||!$('pbPrivacyRead').checked){out.innerHTML='<b>Devi dichiarare di aver letto l\'informativa privacy.</b>';if($('pbPrivacyRead'))$('pbPrivacyRead').focus();return;} saveSellDraft(); if (status === 'pubblicato' && $('pbOp') && $('pbOp').value === 'soggiorno' && ['italia', 'italy', 'it', ''].includes(($('pbCountry') ? $('pbCountry').value : '').trim().toLowerCase()) && !($('pbCin') && $('pbCin').value.trim())) { out.innerHTML = '<b>CIN obbligatorio</b>: inserisci il Codice Identificativo Nazionale della struttura per pubblicare.'; if ($('pbCin')) $('pbCin').focus(); return; }
    if (!token || !user) {
      out.innerHTML = '<b>Prima registrati o accedi</b>: per pubblicare su OM la registrazione è obbligatoria, così l’annuncio è tuo e puoi gestirlo. I dati compilati restano salvati.';
      pendingSell = true; sellFlow.publishOp = opSel.value;
      sellFlow.publishRole = opSel.value === 'soggiorno' ? 'host' : 'privato';
      sellFlow.sellOpen = false; saveSellFlow(); openAuth('register', { forSell: true }); return;
    }
    if (false) { // pubblicazione in un clic: anteprima automatica già visibile
      showPublishPreview(); previewConfirmed = true;
      out.innerHTML = '<b>Anteprima pronta qui sopra.</b> Se è tutto giusto premi di nuovo <b>Pubblica annuncio su OM</b> per confermare la pubblicazione.';
      return;
    }
    out.textContent = status === 'bozza' ? 'Salvo bozza sul server OM…'
      : editingId ? 'Salvo le modifiche…' : 'Pubblico su OM…';
    try {
      const photos = await Promise.all([...$('pbPhotos').files].slice(0, 30).map(f => compressPhoto(f)));
      const videoData = $('pbVideoFile').files[0] ? await fileData($('pbVideoFile').files[0]) : '';
      const floorplan = $('pbFloorplanFile').files[0] ? await fileData($('pbFloorplanFile').files[0]) : '';
      const blocked = ($('pbBlockFrom').value && $('pbBlockTo').value) ? [{ from: $('pbBlockFrom').value, to: $('pbBlockTo').value }] : [];
      const payload = {
        operation: opSel.value, type: opSel.value === 'soggiorno' ? ($('pbStayType') ? $('pbStayType').value : 'bnb') : $('pbType').value, stayType: opSel.value === 'soggiorno' && $('pbStayType') ? $('pbStayType').value : '', title: $('pbTitle').value, description: $('pbDesc').value,
        price: $('pbPrice').value, currency: $('pbCurrency').value, city: $('pbCity').value, zone: $('pbZone').value,
        country: $('pbCountry').value, countryCode: $('pbCountryCode') ? $('pbCountryCode').value : '', postalCode: $('pbPostal') ? $('pbPostal').value : '',
        geo: { cityId: $('pbGeoCityId') ? $('pbGeoCityId').value : '', zoneId: $('pbGeoZoneId') ? $('pbGeoZoneId').value : '', zoneManual: !!($('pbGeoZoneManual') && $('pbGeoZoneManual').value === '1'), provider: $('pbGeoCityId') && $('pbGeoCityId').value ? 'photon-osm' : 'manuale', extent: $('pbGeoExtent') && $('pbGeoExtent').value ? $('pbGeoExtent').value.split(',').map(Number) : null, selectedAt: new Date().toISOString() },
        address: $('pbAddress').value, lat: $('pbLat').value, lng: $('pbLng').value,
        sqm: $('pbSqm').value, rooms: $('pbRooms').value, bedrooms: $('pbBedrooms').value, bathrooms: $('pbBathrooms').value,
        floor: $('pbFloor').value, energyClass: $('pbEnergy').value,
        condition: $('pbCondition') ? $('pbCondition').value : '',
        furnished: $('pbFurnished') && $('pbFurnished').value ? $('pbFurnished').value === '1' : null,
        publisherType: $('pbPublisherType') ? $('pbPublisherType').value : 'privato',
        region: $('pbRegion') ? $('pbRegion').value : '', province: $('pbProvince') ? $('pbProvince').value : '',
        heating: $('pbHeating') ? $('pbHeating').value : '', saleType: $('pbSaleType') ? $('pbSaleType').value : '',
        auctionDate: $('pbAuctionDate') ? $('pbAuctionDate').value : '',
        status,
        features: $('pbFeatures').value.split(',').map(s => s.trim()).filter(Boolean),
        photos, videoUrl: $('pbVideoUrl').value, videoData, floorplan, floorplanUrl: $('pbFloorplanUrl').value, tour360Url: $('pbTour360Url') ? $('pbTour360Url').value : '', visitExternalUrl: $('pbVisitUrl') ? $('pbVisitUrl').value : '', remoteVisit: $('pbRemoteVisit') ? $('pbRemoteVisit').checked : false,
        cin: opSel.value === 'soggiorno' && ['italia', 'italy', 'it', ''].includes(($('pbCountry').value || '').trim().toLowerCase()) ? $('pbCin').value : '', maxGuests: $('pbGuests').value, beds: $('pbBeds').value, cleaningFee: $('pbCleaning').value,
        touristTaxPerPersonNight: $('pbTax').value, minNights: $('pbMinNights').value,
        checkIn: $('pbCheckIn').value, checkOut: $('pbCheckOut').value, houseRules: $('pbRules').value,
        cancellation: $('pbCancellation').value, cancellationPolicy: $('pbCancellationPolicy') ? $('pbCancellationPolicy').value : 'moderata', blockedDates: blocked,
        petsAllowed: $('pbPets') && $('pbPets').value ? $('pbPets').value === '1' : null,
        accessibility: $('pbAccessibility') ? $('pbAccessibility').value.split(',').map(x => x.trim()).filter(Boolean) : [],
        seasonalPrices: ($('pbSeasonPrice') && $('pbSeasonPrice').value && $('pbSeasonFrom').value && $('pbSeasonTo').value)
          ? [{ price: $('pbSeasonPrice').value, from: $('pbSeasonFrom').value, to: $('pbSeasonTo').value }] : [],
        longStayDiscounts: ($('pbLongPct') && $('pbLongPct').value && $('pbLongNights').value)
          ? [{ pct: $('pbLongPct').value, minNights: $('pbLongNights').value }] : [],
        contactEmail: $('pbEmail').value, contactPhone: $('pbPhone').value, whatsapp: $('pbWhatsapp').value,
        agencyName: $('pbAgency').value, truthful: $('pbTruthful').checked, consent: $('pbConsent').checked, privacyRead: $('pbPrivacyRead') ? $('pbPrivacyRead').checked : false, marketingConsent: $('pbMarketingConsent') ? $('pbMarketingConsent').checked : false, privacyVersion: '2026-12-17.1' };
      if (editingId) { // nessun nuovo file = media attuali conservati dal server
        if (!photos.length) delete payload.photos;
        if (!videoData) delete payload.videoData;
        if (!floorplan) delete payload.floorplan;
        if (!blocked.length) delete payload.blockedDates;
      }
      const r = editingId
        ? await api('/api/listings/' + editingId, { method: 'PATCH', body: payload })
        : await api('/api/listings', { method: 'POST', body: payload });
      if (status === 'bozza') {
        editingId = r.listing.id; previewConfirmed = false;
        out.innerHTML = '<b>💾 Bozza salvata sul server OM (non pubblica):</b> ' + esc(r.listing.title || 'senza titolo') +
          '. La ritrovi in Area personale → I tuoi annunci; quando è pronta premi Pubblica.';
        loadMy(); return;
      }
      out.innerHTML = (editingId ? '<b>✅ Annuncio aggiornato su OM:</b> ' : '<b>✅ Annuncio pubblicato su OM:</b> ') + esc(r.listing.title) + ' · ' + esc(r.listing.city) +
        ' · verifica in corso. ' + esc(r.note || '') + (editingId ? '' : ' Utenti con scheda ricerca corrispondente avvisati: <b>' + r.matchesNotified + '</b>.') +
        ' <a href="/annuncio/' + r.listing.id + '" target="_blank" rel="noopener"><b>Pagina pubblica</b></a> <a href="#annunci-om"><b>Vedilo negli Annunci OM</b></a>';
      editingId = ''; previewConfirmed = false;
      if ($('pbPreview')) $('pbPreview').hidden = true;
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
  }
  if (pub) {
    pub.onsubmit = e => { e.preventDefault(); submitPublish('pubblicato'); };
    pub.addEventListener('input', () => { previewConfirmed = false; });
    if ($('pbPreviewBtn')) $('pbPreviewBtn').onclick = () => { showPublishPreview(); previewConfirmed = true; };
    if ($('pbDraftBtn')) $('pbDraftBtn').onclick = () => submitPublish('bozza');
  }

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
    if (L.operation === 'soggiorno' && !(stayCtx && stayCtx.nights > 0))
      total = '<p><small>Totale soggiorno: scegli check-in e check-out nella ricerca B&amp;B per vedere notti + pulizie + tassa di soggiorno.</small></p>';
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
      (L.photos && L.photos[0] ? '<img class="ph" src="' + L.photos[0] + '" alt="' + esc(L.title) + '" data-om-img-error="placeholder" data-om-arg="Foto non disponibile">' : '<div class="phPlaceholder"><b>O<span>M</span></b><small>Foto non disponibile</small></div>') +
      (L.photos && L.photos.length > 1 ? '<div class="thumbs">' + L.photos.map(p => '<img src="' + p + '" alt="" data-om-action="thumb-swap">').join('') + '</div>' : '') +
      '<div class="bd"><span class="badge">' + opLabel + (L.operation === 'soggiorno' && (stayCtx && stayCtx.stayTypeLabel || L.type) ? ' · ' + esc(stayCtx && stayCtx.stayTypeLabel || L.type) : '') + ' · ' + esc(L.publisherLabel || L.publisherType || L.ownerRole) + (L.agencyName ? ' ' + esc(L.agencyName) : '') + '</span>' +
      '<div class="price">' + price + '</div><h3>' + esc(L.title) + '</h3>' +
      '<p>📍 ' + esc([L.zone, L.city, L.country].filter(Boolean).join(', ')) + (L.locationNote ? ' <small>(' + esc(L.locationNote) + ')</small>' : '') + '</p>' +
      '<p>' + esc(L.description) + '</p>' +
      '<div>' + (L.sqm ? '<span class="badge">📐 ' + L.sqm + ' mq</span>' : '') + (L.rooms ? '<span class="badge">🚪 ' + L.rooms + ' vani</span>' : '') +
      (L.bedrooms ? '<span class="badge">🛏️ ' + L.bedrooms + ' camere</span>' : '') + (L.bathrooms ? '<span class="badge">🚿 ' + L.bathrooms + (L.bathrooms === 1 ? ' bagno' : ' bagni') + '</span>' : '') +
      (L.maxGuests ? '<span class="badge">👥 max ' + L.maxGuests + ' ospiti</span>' : '') + (L.energyClass ? '<span class="badge">⚡ Classe ' + esc(L.energyClass) + '</span>' : '') +
      (L.condition ? '<span class="badge">' + esc(L.condition) + '</span>' : '') +
      (L.furnished === true ? '<span class="badge">Arredato</span>' : L.furnished === false ? '<span class="badge">Non arredato</span>' : '') +
      (L.features || []).map(f => '<span class="badge">' + esc(f) + '</span>').join('') + '</div>' +
      (L.ownerVerified ? '<p><span class="badge">✅ Verificato OM (email + telefono)</span></p>' : '<p class="src">Inserzionista: ' + (L.ownerEmailVerified ? 'email verificata' : 'email non verificata') + ' · ' + (L.ownerPhoneVerified ? 'telefono verificato' : 'telefono non verificato') + '</p>') +
      (L.operation === 'soggiorno' ? '<p>' + (L.checkIn ? '🕒 Check-in ' + esc(L.checkIn) + ' · ' : '') + (L.checkOut ? 'Check-out ' + esc(L.checkOut) + '<br>' : '') +
        (L.houseRules ? '📋 Regole: ' + esc(L.houseRules) + '<br>' : '') +
        '↩️ ' + esc(L.cancellationTerms || ('Cancellazione: ' + (L.cancellation || 'moderata (default OM)'))) + '<br>' +
        (L.cancellation ? '<small>Nota host: ' + esc(L.cancellation) + '</small><br>' : '') +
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
      '<button class="btn" type="button" data-advreview="' + L.id + '">⭐ Recensisci inserzionista</button><div id="advrev-' + L.id + '"></div> ' +
      (L.remoteVisit ? '<button class="btn" type="button" data-visit="' + L.id + '">🎥 Richiedi visita a distanza</button><div id="visit-' + L.id + '"></div> ' : '') +
      '<a class="btn" href="https://wa.me/?text=' + encodeURIComponent('Guarda su OM: ' + L.title + ' ' + location.origin + '/annuncio/' + L.id) + '" target="_blank" rel="noopener">💬 Condividi</a> ' +
      (L.operation === 'soggiorno' ? '<button class="btn" type="button" data-book="' + L.id + '">Richiedi prenotazione</button><div id="book-' + L.id + '"></div>' : '') +
      ((L.priceHistory && L.priceHistory.length > 1)
        ? '<p class="src">📉 Storico prezzo OM: ' + L.priceHistory.map(h =>
            new Date(h.at).toLocaleDateString('it-IT') + ' ' + money(h.price, h.currency || L.currency)).join(' → ') + '</p>' : '') +
      (L.operation === 'vendita' && L.price && (!L.currency || L.currency === 'EUR')
        ? '<p>🏦 Rata mutuo stimata circa <b>' + money(Math.round((L.price * 0.8) * (0.035 / 12) / (1 - Math.pow(1 + 0.035 / 12, -300))), 'EUR') +
          '/mese</b> (anticipo 20%, 25 anni, TAN 3,5% esempio) · <a href="#mutuo" data-mortgage="' + Math.round(L.price) + '"><b>Calcola con prezzo precompilato</b></a></p>' : '') +
      '<p class="src">Pubblicato su OM da ' + esc(L.ownerName) +
      (L.publishedAt ? ' il ' + new Date(L.publishedAt).toLocaleDateString('it-IT') : '') +
      (L.updatedAt ? ' · ultimo aggiornamento ' + new Date(L.updatedAt).toLocaleDateString('it-IT') : '') +
      (L.expiresAt ? ' · online fino al ' + new Date(L.expiresAt).toLocaleDateString('it-IT') : '') +
      ' · ' + esc(L.moderation) +
      ' · <a href="/segnala-annuncio" role="button" data-report="' + L.id + '">Segnala annuncio</a></p></div></article>';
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
    root.querySelectorAll('.omcard').forEach(cardEl => {
      const imgs = [...cardEl.querySelectorAll('img.ph, .thumbs img')];
      const photos = [...new Set(imgs.map(i => i.src).filter(Boolean))];
      imgs.forEach(img => {
        img.style.cursor = 'zoom-in';
        img.title = 'Apri galleria a schermo intero';
        img.onclick = () => {
          const idx = Math.max(0, photos.indexOf(img.src));
          if (window.omOpenLightbox) { window.omGallery = { photos, idx, title: img.alt || 'Foto annuncio OM' }; window.omOpenLightbox(idx); }
          else window.open(img.src, '_blank', 'noopener');
        };
      });
    });
    root.querySelectorAll('[data-mortgage]').forEach(a => a.onclick = e => {
      e.preventDefault();
      if (window.omMortgagePrefill) window.omMortgagePrefill(parseFloat(a.dataset.mortgage));
    });
    root.querySelectorAll('[data-reviews]').forEach(async box => {
      try { const d = await api('/api/reviews?listingId=' + encodeURIComponent(box.dataset.reviews));
        box.innerHTML = d.reviews.map(r => '<p class="src">' + '⭐'.repeat(r.stars) + ' ' + esc(r.text) + ' — ' + esc(r.guestName) +
          ' · base verificata: ' + esc(r.verifiedBasis || 'soggiorno') + catText(r) +
          (r.hostReply ? '<br>↩️ Risposta host: ' + esc(r.hostReply.text) : '') +
          '<br><small>' + esc(r.translationNote || '') + '</small> <a href="/segnala-annuncio" role="button" data-reviewreportpub="' + r.id + '">Segnala recensione</a></p>').join('') +
          (d.categoryAverages && Object.keys(d.categoryAverages).length
            ? '<p class="src">Medie categorie: ' + REV_CATS.filter(c => d.categoryAverages[c[0]]).map(c => c[1] + ' ' + String(d.categoryAverages[c[0]]).replace('.', ',') + '/5').join(' · ') + '</p>' : '');
        box.querySelectorAll('[data-reviewreportpub]').forEach(a => a.onclick = async e => {
          e.preventDefault();
          const reason = prompt('Perché segnali questa recensione?');
          if (!reason) return;
          try { const r = await api('/api/reviews/' + a.dataset.reviewreportpub + '/report', { method: 'POST', body: { reason } }); a.textContent = r.message; }
          catch (err) { a.textContent = err.message; }
        });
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
    root.querySelectorAll('[data-advreview]').forEach(btn => btn.onclick = () => {
      const box = $('advrev-' + btn.dataset.advreview); if (!box) return;
      if (!token) { box.innerHTML = '<p class="lead">Accedi o crea un account gratis: puoi recensire l’inserzionista dopo un contatto tramite OM o una visita confermata.</p>'; if (window.omOpenAuth) window.omOpenAuth('register'); return; }
      box.innerHTML = '<form class="omform" style="grid-template-columns:1fr;box-shadow:none;padding:10px 0">' +
        '<div class="field"><label>Valutazione inserzionista (solo dopo contatto o visita verificata)</label>' +
        '<select class="advStars"><option value="5">⭐⭐⭐⭐⭐</option><option value="4">⭐⭐⭐⭐</option><option value="3">⭐⭐⭐</option><option value="2">⭐⭐</option><option value="1">⭐</option></select> ' + catSelects('advCat') + '</div>' +
        '<div class="field"><label>Recensione</label><textarea class="advText" rows="3" maxlength="1000" placeholder="Com’è andata con l’inserzionista?"></textarea></div>' +
        '<button class="go" type="submit" style="padding:13px">Invia recensione inserzionista</button><div class="advOut" aria-live="polite"></div></form>';
      box.querySelector('form').onsubmit = async e => {
        e.preventDefault(); const out = box.querySelector('.advOut'); out.textContent = 'Invio…';
        try { await api('/api/reviews/advertiser', { method: 'POST', body: { listingId: btn.dataset.advreview,
          stars: box.querySelector('.advStars').value, categories: readCats(box), text: box.querySelector('.advText').value } });
          out.innerHTML = '<b>✅ Recensione inserzionista pubblicata, grazie.</b>'; loadListings(); }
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
        '<p class="lead">La richiesta scade automaticamente dopo 48 ore senza risposta dell’host. I pagamenti online non sono ancora disponibili: nessun addebito viene effettuato: nessun pagamento online, nessun hold.</p>' +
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
        : '<p class="lead emptyState">Ancora nessun annuncio OM con questi filtri. <a href="/onboarding" role="button" data-om-action="open-publish" data-om-arg="vendita"><b>Pubblica tu il primo, gratis.</b></a></p>';
      bindCards(box);
    } catch (e) { box.innerHTML = '<p class="lead">Annunci OM non caricati: riprova tra poco.</p>'; }
  }
  function externalStayCard(r, ctx) {
    const price = r.pricePerNight ? '<div class="price">' + money(r.pricePerNight, r.currency) + ' / notte</div><p class="src">' + esc(r.priceNote || 'Prezzo a notte indicato nella fonte: verifica sul sito originale.') + '</p>'
      : '<div class="price">Prezzo non indicato nella fonte</div><p class="src">' + esc(r.priceNote || 'Prezzo non indicato nella fonte: verifica prezzo e disponibilità sul sito originale.') + '</p>';
    const total = (ctx.nights > 0 && r.totalEstimate)
      ? '<p><b>Totale stimato ' + ctx.nights + ' notti: ' + money(r.totalEstimate, r.currency) + '</b>' +
        '<br><small>' + esc(r.totalNote || 'pulizie, tasse e disponibilità da verificare sul sito originale') + '</small></p>'
      : '<p><small>' + esc(r.totalNote || 'Totale non indicato nella fonte: verifica sul sito originale.') + '</small></p>';
    return '<article class="omcard">' +
      (r.image ? '<img class="ph" src="' + esc(r.image) + '" alt="' + esc(r.title) + '" loading="lazy" data-om-img-error="placeholder" data-om-arg="Foto nell’annuncio originale">' : '<div class="phPlaceholder"><b>O<span>M</span></b><small>Foto nell’annuncio originale</small></div>') +
      '<div class="bd"><span class="badge">🌍 ' + esc(r.source) + '</span>' +
      (r.stayTypeLabel ? '<span class="badge">' + esc(r.stayTypeLabel) + '</span>' : '') +
      (r.rating ? '<span class="badge">⭐ ' + String(r.rating).replace('.', ',') + '</span>' : '<span class="badge">⭐ valutazione non indicata</span>') +
      (r.distanceKm != null ? '<span class="badge">📍 ' + String(r.distanceKm).replace('.', ',') + ' km dal centro (fonte)</span>' : '<span class="badge">📍 distanza non indicata</span>') +
      (r.maxGuests ? '<span class="badge">👥 max ' + r.maxGuests + ' ospiti</span>' : '') + (r.bedrooms ? '<span class="badge">🛏️ ' + r.bedrooms + ' camere</span>' : '') + ((r.unknownFilters && r.unknownFilters.length) ? '<span class="badge">⚠️ Da verificare: ' + esc(r.unknownFilters.join(', ')) + '</span>' : '') +
      price + '<h3>' + esc(r.title) + '</h3>' +
      (r.description ? '<p>' + esc(r.description) + '</p>' : '') + total +
      '<p class="acts" style="margin-top:10px"><a class="btn" href="' + esc(r.url) + '" target="_blank" rel="noopener">Vedi e prenota su ' + esc(r.source) + '</a> ' +
      '<a href="https://wa.me/?text=' + encodeURIComponent('Guarda questo soggiorno su OM: ' + r.title + ' ' + r.url) + '" target="_blank" rel="noopener">💬 Condividi</a></p>' +
      '<p class="src">Annuncio esterno reale · fonte ' + esc(r.source) + ((r.alsoSources&&r.alsoSources.length)?' · stessa struttura anche su '+esc(r.alsoSources.join(', ')):'') + ' · prezzo e disponibilità da verificare sul sito originale</p></div></article>';
  }

  function applyStayAlternative(action){
    const iso=d=>d.toISOString().slice(0,10);
    if(action==='shift-dates-7'&&$('stIn').value&&$('stOut').value){$('stIn').value=iso(new Date(Date.parse($('stIn').value)+7*86400000));$('stOut').value=iso(new Date(Date.parse($('stOut').value)+7*86400000));}
    else if(action==='edit-destination'){if($('stProvince'))$('stProvince').value='';if($('stRegion'))$('stRegion').value='';$('stCity').focus();$('stCity').select();return;}
    else if(action==='increase-budget'){const n=parseItalianAmount($('stBudget').value);$('stBudget').value=n?String(Math.ceil(n*1.25)):'';}
    else if(action==='edit-budget'){$('stBudget').focus();return;}
    else if(action==='clear-type'){if($('stType'))$('stType').value='';}
    else if(action==='clear-services'){document.querySelectorAll('#stAmenities input:checked').forEach(x=>x.checked=false);}
    loadStays();
  }
  async function loadStays(opts) { const omScroll=!!(opts&&opts.scroll);
    const box = $('omStays'), head = $('omStaysHead'); if (!box) return;
    const city = $('stCity').value.trim();
    const adults = parseInt(($('stAdults') || {}).value) || 2, children = parseInt(($('stChildren') || {}).value) || 0;
    const guests = adults + children; if ($('stGuests')) $('stGuests').value = guests;
    const checkIn = $('stIn').value, checkOut = $('stOut').value, budget = $('stBudget').value.trim();
    const q = new URLSearchParams({ guests: String(guests), adults: String(adults), children: String(children) });
    if (city) q.set('city', city);
    const budgetNum = parseItalianAmount(budget); if (budgetNum) q.set('budgetMax', String(budgetNum));
    if ($('stBudgetMin') && $('stBudgetMin').value.trim()) { const bm = parseItalianAmount($('stBudgetMin').value); if (bm) q.set('budgetMin', String(bm)); }
    if ($('stRegion') && $('stRegion').value.trim()) q.set('region', $('stRegion').value.trim());
    if ($('stProvince') && $('stProvince').value.trim()) q.set('province', $('stProvince').value.trim());
    if ($('stCountry') && $('stCountry').value.trim()) q.set('country', $('stCountry').value.trim());
    if ($('stRatingMin') && $('stRatingMin').value) q.set('ratingMin', $('stRatingMin').value);
    if ($('stDistanceMax') && $('stDistanceMax').value.trim()) { const dm = parseItalianAmount($('stDistanceMax').value); if (dm) q.set('distanceMaxKm', String(dm)); }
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
    box.innerHTML = ''; if (omScroll && head) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const d = await api('/api/stays?' + q, { signal: AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined });
      const nights = d.nights || 0;
      const portalBtns = (d.portalLinks || []).map(l =>
        '<a class="btn" style="background:#101826" href="' + esc(l.url) + '" target="_blank" rel="noopener">Cerca su ' + esc(l.name) + '</a>').join(' ');
      if (head) head.innerHTML = city
        ? '<p class="lead"><b>' + d.count + ' soggiorni per ' + esc(d.city) + '</b> (' + d.omCount + ' su OM · ' +
          d.externalCount + ' da ' + Math.max(0, (d.sources || []).length - (d.omCount ? 1 : 0)) + ' portali esterni)' +
          (nights ? ' · ' + nights + ' notti · ' + adults + ' adulti' + (children ? ' + ' + children + ' bambini' : '') : '') + '<br><small>' + esc(d.note) + (d.sortNote ? ' ' + esc(d.sortNote) : '') + '</small></p>' +
          (portalBtns ? '<p class="acts">' + portalBtns + '</p>' : '')
        : '<p class="lead">' + esc(d.note) + '</p>';
      const omStays = d.results.filter(r => r.kind === 'om');
      const extStays = d.results.filter(r => r.kind !== 'om');
      box.innerHTML = d.results.length ?
        (omStays.length ? '<h3 class="omStayGroup">🏠 Soggiorni su OM (' + omStays.length + ')<small>Totale dichiarato da OM (notti + pulizie + tassa di soggiorno); richiesta diretta all’host, nessun pagamento online su OM per ora.</small></h3>' +
          omStays.map(r => card(r.listing, { nights, guests, checkIn: d.checkIn, stayTypeLabel: r.stayTypeLabel, rating: r.rating, distanceKm: r.distanceKm })).join('') :
          '<h3 class="omStayGroup">🏠 Soggiorni su OM (0)<small>Nessuna struttura OM pubblicata per questa ricerca: OM non inventa soggiorni.</small></h3>') +
        (extStays.length ? '<h3 class="omStayGroup">🌐 Soggiorni da portali esterni (' + extStays.length + ')<small>Fonte dichiarata in scheda: prezzo, date e disponibilità vanno confermati sul portale originale.</small></h3>' +
          extStays.map(r => externalStayCard(r, { nights, guests })).join('') : '')
        : (city ? '<p class="lead">' + esc(d.note || ('Nessuna scheda soggiorno utilizzabile restituita dalle fonti per ' + city + ': non significa che non esistano soggiorni; prova i portali qui sopra o un’altra destinazione.')) + '</p>' + ((d.alternatives||[]).length ? '<div class="lead"><b>Alternative applicabili:</b><p class="acts">' + d.alternatives.map(a=>'<button type="button" class="btn" data-stay-alt="'+esc(a.action||a.kind)+'" title="'+esc(a.change)+'">'+esc(a.label)+'</button>').join(' ') + '</p><ul>' + d.alternatives.map(a=>'<li><b>'+esc(a.label)+'</b> — '+esc(a.change)+'</li>').join('') + '</ul></div>' : '') + '<p class="lead">Sei un host? <a href="/onboarding" role="button" data-om-action="open-publish" data-om-arg="soggiorno" data-om-role="host"><b>Pubblica il tuo B&amp;B gratis su OM.</b></a></p>' : '');
      box.querySelectorAll('[data-stay-alt]').forEach(b=>b.onclick=()=>applyStayAlternative(b.dataset.stayAlt));
      bindCards(box);
    } catch (e) {
      if (head) { head.innerHTML = '<p class="lead"><b>Ricerca soggiorni non riuscita:</b> ' + esc(e.message) + ' Riprova tra poco.</p>'; if (omScroll) head.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      box.innerHTML = '<p class="lead"><b>Ricerca soggiorni non riuscita:</b> ' + esc(e.message) + ' Riprova tra poco.</p>';
    }
  }
  const lg = $('omListGo'); if (lg) lg.onclick = loadListings;
  if ($('omListCity')) $('omListCity').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); loadListings(); } });
  if ($('omListOp')) $('omListOp').addEventListener('change', loadListings);
  // Validazione unica per invio e chip destinazione: le chip non bypassano
  // più date/destinazione. Errori visibili vicino ai risultati + scroll lì.
  function staySearchError(msg, focusId) {
    const html = '<p class="lead"><b>' + esc(msg) + '</b></p>';
    if ($('omStaysHead')) $('omStaysHead').innerHTML = html;
    if ($('omStays')) $('omStays').innerHTML = html;
    const head = $('omStaysHead'); if (head) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusId && $(focusId)) $(focusId).focus();
    return false;
  }
  function validateStaySearch() {
    if (!$('stCity').value.trim())
      return staySearchError('Destinazione obbligatoria: scrivi dove vuoi soggiornare (es. Roma, Milano, Dubai) oppure tocca una destinazione qui sotto.', 'stCity');
    const ci = $('stIn').value, co = $('stOut').value;
    const todayIso = new Date().toLocaleDateString('en-CA');
    if ((ci && !co) || (!ci && co) || (ci && co && co <= ci) || (ci && ci < todayIso))
      return staySearchError('Date non valide: scegli check-in da oggi in poi e check-out dopo il check-in.', 'stIn');
    return true;
  }
  function runStaySearch() {
    if (!validateStaySearch()) return false;
    loadStays({scroll:true}); // scroll solo su azione utente
    return true;
  }
  const sf = $('omStayForm');
  if (sf) sf.onsubmit = e => { e.preventDefault(); runStaySearch(); };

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
    else if (panel) { panel.hidden = false; if (btn) btn.setAttribute('aria-expanded', 'true'); const q = $('asstQ'); if (q) q.focus(); }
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
    if (chips) ['Roma', 'Milano', 'Venezia', 'Firenze', 'Napoli', 'Dubai', 'Londra', 'Parigi', 'Barcellona'].forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c;
      b.onclick = () => { $('stCity').value = c; runStaySearch(); };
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
        ' · ' + g.listings + (g.listings === 1 ? ' annuncio' : ' annunci') + ' su OM' + (g.operations.length ? ' (' + g.operations.map(esc).join(', ') + ')' : ' · account agenzia registrato, nessun annuncio pubblicato ancora') + (g.profileComplete === false ? ' · profilo in completamento' : '') +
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
  renderAccount(); (function(){var done=false;function go(){if(done)return;done=true;loadListings();loadStays();loadAgencies();} if('requestIdleCallback' in window)requestIdleCallback(go,{timeout:2500});else setTimeout(go,600);})();
  (async () => {
    localStorage.removeItem('omToken'); // Bearer legacy rimosso: solo cookie HttpOnly
    try {
      if (token) { const r = await api('/api/me'); user = r.user; localStorage.setItem('omUser', JSON.stringify(user)); renderAccount(); }
    } catch (e) { saveSellDraft(); setAuth('', null); if (sellFlow.sellOpen || sellFlow.pending) { pendingSell = true; sellFlow.sellOpen = false; saveSellFlow(); openAuth('register', { forSell: true }); } }
  })();
})();

/* OM_FLOORPLAN_OVERLAY_20261222 */
(function(){function open(src){if(!src)return;var o=document.createElement('div');o.setAttribute('role','dialog');o.setAttribute('aria-label','Planimetria');o.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:16px';o.innerHTML='<button type="button" aria-label="Chiudi planimetria" style="position:absolute;top:14px;right:14px;width:44px;height:44px;border-radius:50%;border:0;font-size:24px;cursor:pointer">×</button><img alt="Planimetria immobile" style="max-width:100%;max-height:92vh;object-fit:contain;background:#fff;border-radius:8px">';o.querySelector('img').src=src;function close(){o.remove();document.removeEventListener('keydown',esc)}function esc(e){if(e.key==='Escape')close()}o.addEventListener('click',function(e){if(e.target===o||e.target.tagName==='BUTTON')close()});document.addEventListener('keydown',esc);document.body.appendChild(o)}document.addEventListener('click',function(e){var b=e.target.closest('[data-floorplan-src]');if(b){e.preventDefault();open(b.getAttribute('data-floorplan-src'));return}var l=e.target.closest('a[href^="data:image"]');if(l&&(l.getAttribute('href')||'').indexOf('data:')===0){e.preventDefault();open(l.getAttribute('href'))}});})();
