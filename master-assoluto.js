'use strict';
/* OM Master Assoluto staging — potenziamenti client (budget 0).
   Non rimuove nulla: aggiunge filtri avanzati ESTATE, chip rapide,
   anteprima AI pubblica locale, badge dati dichiarati, confronto esteso.
   I filtri viaggiano verso /api/search (server) e sono riapplicati in
   locale sui risultati: dato non dichiarato = escluso e contato. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = window.OMMaster;
  window.OMADV = window.OMADV || {};

  /* ---------- Badge scheda: solo dati dichiarati ---------- */
  window.omMasterBadges = function (x) {
    if (!M) return '';
    const r = x.featureStates ? x : M.enrich(x);
    const b = [];
    if (r.auction) b.push('<span class="badge">🔨 Asta dichiarata</span>');
    if (r.category) b.push('<span class="badge">' + esc(r.category) + '</span>');
    if (r.bedroomsNum != null) b.push('<span class="badge">🛏️ ' + r.bedroomsNum + ' camere</span>');
    if (r.heating) b.push('<span class="badge">🔥 Riscaldamento: ' + esc(r.heating) + '</span>');
    if (r.region) b.push('<span class="badge">📍 ' + esc(r.region) + (r.province ? ' · ' + esc(r.province) : '') + '</span>');
    if (r.publisherCategory) b.push('<span class="badge">Inserzionista: ' + esc(r.publisherCategory) + '</span>');
    else if (!r.isOm) b.push('<span class="badge">Inserzionista non dichiarato dalla fonte</span>');
    if (r.hasFloorplan) b.push('<span class="badge">📐 Planimetria dichiarata</span>');
    if (r.luxury) b.push('<span class="badge">💎 Lusso dichiarato</span>');
    b.push('<span class="badge" title="Campi dichiarati nella fonte: ' +
      esc((r.missingFields || []).length ? 'mancano ' + r.missingFields.join(', ') : 'tutti presenti') +
      '">Dati dichiarati ' + r.dataCompleteness + '%</span>');
    return b.join(' ');
  };

  /* ---------- Filtri avanzati ESTATE nel form di ricerca ---------- */
  const form = $('searchForm');
  if (form && M && !$('omAdvPanel')) {
    const feat = Object.entries(M.FEATURES).map(([k, d]) =>
      '<label><input type="checkbox" data-adv-feat="' + k + '"> ' + d.label + '</label>').join('');
    const panel = document.createElement('details');
    panel.className = 'omAdv'; panel.id = 'omAdvPanel';
    panel.innerHTML = '<summary>🎛️ Filtri avanzati ESTATE <span id="omAdvCount" class="badge" hidden></span></summary>' +
      '<div class="omAdvGrid">' +
      '<div class="field"><label for="advRegion">Regione</label><input id="advRegion" placeholder="Puglia, Lombardia…"></div>' +
      '<div class="field"><label for="advProvince">Provincia</label><input id="advProvince" placeholder="Bari, Milano…"></div>' +
      '<div class="field"><label for="advCategory">Categoria</label><select id="advCategory"><option value="">Tutte</option>' +
      ['appartamento', 'villa', 'attico', 'casa', 'terreno', 'ufficio', 'capannone', 'negozio', 'magazzino', 'commerciale', 'industriale']
        .map(c => '<option value="' + c + '">' + c[0].toUpperCase() + c.slice(1) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="advBedMin">Camere min</label><input id="advBedMin" inputmode="numeric" placeholder="2"></div>' +
      '<div class="field"><label for="advBedMax">Camere max</label><input id="advBedMax" inputmode="numeric" placeholder="4"></div>' +
      '<div class="field"><label for="advFloorMin">Piano min</label><input id="advFloorMin" inputmode="numeric" placeholder="0 = terra"></div>' +
      '<div class="field"><label for="advFloorMax">Piano max</label><input id="advFloorMax" inputmode="numeric" placeholder="5"></div>' +
      '<div class="field"><label for="advEnergyMin">Classe energetica min</label><select id="advEnergyMin"><option value="">Qualsiasi</option>' +
      ['A4', 'A3', 'A2', 'A1', 'A', 'B', 'C', 'D', 'E'].map(c => '<option>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="advHeating">Riscaldamento</label><select id="advHeating"><option value="">Qualsiasi</option>' +
      '<option value="qualsiasi">Presente (tipo dichiarato)</option><option>autonomo</option><option>centralizzato</option>' +
      '<option>pavimento</option><option value="pompa di calore">Pompa di calore</option><option>teleriscaldamento</option>' +
      '<option value="assente">Assente (dichiarato)</option></select></div>' +
      '<div class="field"><label for="advCondition">Stato</label><select id="advCondition"><option value="">Qualsiasi</option>' +
      '<option value="nuovo">Nuova costruzione / nuovo</option><option value="ristrutturato">Ristrutturato</option>' +
      '<option value="da ristrutturare">Da ristrutturare</option><option value="buono">Buono stato</option>' +
      '<option value="in costruzione">In costruzione</option></select></div>' +
      '<div class="field"><label for="advFurnished">Arredato</label><select id="advFurnished"><option value="">Qualsiasi</option>' +
      '<option value="1">Arredato</option><option value="0">Non arredato</option></select></div>' +
      '<div class="field"><label for="advPublisher">Inserzionista</label><select id="advPublisher"><option value="">Agenzia o privato</option>' +
      '<option value="agenzia">Solo agenzia</option><option value="privato">Solo privato</option></select></div>' +
      '<div class="field"><label for="advSource">Fonte</label><select id="advSource"><option value="">OM + esterni separati</option>' +
      '<option value="om">Solo annunci OM</option><option value="esterni">Solo portali esterni</option></select></div>' +
      '<div class="omAdvFeat" role="group" aria-label="Caratteristiche dichiarate">' + feat +
      '<label><input type="checkbox" id="advLuxury"> 💎 Lusso</label>' +
      '<label><input type="checkbox" id="advOnlyPhoto"> 📷 Solo con foto</label>' +
      '<label><input type="checkbox" id="advOnlyFloorplan"> 📐 Solo con planimetria</label></div>' +
      '<p class="omAdvNote"><b>Regola OM:</b> ogni filtro attivo mostra solo annunci in cui quel dato è ' +
      '<b>dichiarato</b> nella fonte. Se il dato manca, l’annuncio viene escluso e contato nei risultati ' +
      'come “non dichiarato”: OM non inventa caratteristiche. Regione/provincia possono essere derivate ' +
      'dalla città dichiarata (geografia), mai da supposizioni sull’immobile.</p>' +
      '<div><button type="button" class="btn" id="advReset" style="background:#5d6a64">Azzera filtri avanzati</button></div>' +
      '</div>';
    form.appendChild(panel);

    const collect = () => {
      const v = id => ($(id) || {}).value ? String($(id).value).trim() : '';
      const feats = [...panel.querySelectorAll('[data-adv-feat]:checked')].map(x => x.dataset.advFeat);
      window.OMADV = {
        region: v('advRegion'), province: v('advProvince'), category: v('advCategory'),
        bedroomsMin: v('advBedMin'), bedroomsMax: v('advBedMax'),
        floorMin: v('advFloorMin'), floorMax: v('advFloorMax'),
        energyMin: v('advEnergyMin'), heating: v('advHeating'), condition: v('advCondition'),
        furnished: v('advFurnished'), publisher: v('advPublisher'), source: v('advSource'),
        features: feats.join(','),
        luxury: $('advLuxury').checked ? '1' : '',
        onlyPhoto: $('advOnlyPhoto').checked ? '1' : '',
        onlyFloorplan: $('advOnlyFloorplan').checked ? '1' : '',
      };
      const n = Object.values(window.OMADV).filter(Boolean).length;
      const badge = $('omAdvCount');
      badge.hidden = !n; badge.textContent = n ? n + ' attivi' : '';
      return window.OMADV;
    };
    panel.addEventListener('change', collect);
    panel.addEventListener('input', collect);
    form.addEventListener('submit', collect, true);
    $('advReset').addEventListener('click', () => {
      panel.querySelectorAll('input,select').forEach(el => { if (el.type === 'checkbox') el.checked = false; else el.value = ''; });
      collect();
    });
    window.omAdvCollect = collect;
    window.omAdvSet = function (f) {
      const set = (id, val) => { if ($(id) && val != null && val !== '') $(id).value = val; };
      set('advRegion', f.region); set('advProvince', f.province); set('advCategory', f.category);
      set('advBedMin', f.bedroomsMin); set('advBedMax', f.bedroomsMax);
      set('advEnergyMin', f.energyMin); set('advHeating', f.heating);
      set('advCondition', f.condition); set('advFurnished', f.furnished);
      set('advPublisher', f.publisher);
      (f.features || []).forEach(k => {
        const cb = panel.querySelector('[data-adv-feat="' + k + '"]'); if (cb) cb.checked = true;
      });
      if (f.luxury) $('advLuxury').checked = true;
      if (f.onlyPhoto) $('advOnlyPhoto').checked = true;
      if (f.onlyFloorplan) $('advOnlyFloorplan').checked = true;
      panel.open = true; collect();
    };
  }

  /* ---------- Chip rapide v5 sotto la ricerca ---------- */
  const heroIn = document.querySelector('.hero .in');
  if (heroIn && form && !$('omQuickChips')) {
    const row = document.createElement('div');
    row.className = 'omQuickChips'; row.id = 'omQuickChips';
    row.innerHTML = '<b>Cerca subito:</b>' +
      ['Molfetta', 'Milano', 'Roma', 'Londra', 'Dubai'].map(c =>
        '<button type="button" data-quick-city="' + c + '">' + c + '</button>').join('') +
      '<button type="button" data-quick="giardino">Case con giardino</button>' +
      '<button type="button" data-quick="aste">🔨 Aste</button>' +
      '<button type="button" data-quick="lusso">💎 Lusso</button>';
    form.insertAdjacentElement('afterend', row);
    row.addEventListener('click', e => {
      const cityBtn = e.target.closest('[data-quick-city]');
      const q = e.target.closest('[data-quick]');
      if (cityBtn) { $('sDove').value = cityBtn.dataset.quickCity; form.requestSubmit(); return; }
      if (!q) return;
      if (q.dataset.quick === 'aste') {
        const tab = document.querySelector('[data-search-mode="auction"]');
        if (tab) tab.click();
      }
      if (q.dataset.quick === 'giardino' && window.omAdvSet) window.omAdvSet({ features: ['giardino'] });
      if (q.dataset.quick === 'lusso' && window.omAdvSet) window.omAdvSet({ luxury: true });
      if (!$('sDove').value.trim()) $('sDove').value = 'Molfetta';
      form.requestSubmit();
    });
  }

  /* ---------- AI pubblica: anteprima locale + applica filtri ---------- */
  const aiQ = $('aiQ'), aiForm = $('aiForm');
  if (aiQ && aiForm && M && !$('omAiPreview')) {
    const box = document.createElement('div');
    box.id = 'omAiPreview'; box.className = 'omAiPreview'; box.setAttribute('aria-live', 'polite');
    aiForm.appendChild(box);
    let last = null;
    aiQ.addEventListener('input', () => {
      const t = aiQ.value.trim();
      if (t.length < 8) { box.innerHTML = ''; last = null; return; }
      last = M.parseAiQuery(t);
      box.innerHTML = last.explanation.length
        ? '🧠 <b>Capito (anteprima locale, nessun dato inviato):</b> ' +
          last.explanation.map(x => '<span class="badge">' + esc(x) + '</span>').join(' ') +
          ' <button type="button" class="btn" id="omAiApply">Applica alla ricerca</button>'
        : '🧠 Scrivi città, budget, locali o caratteristiche: OM li trasforma in filtri modificabili.';
      const btn = $('omAiApply');
      if (btn) btn.addEventListener('click', () => {
        if (!last) return;
        if (last.city) $('sDove').value = last.city[0].toUpperCase() + last.city.slice(1);
        if (last.priceMax) $('sBudget').value = last.priceMax;
        if (last.roomsMin) $('sVani').value = last.roomsMin;
        if (last.sqmMin) $('sMq').value = last.sqmMin;
        const tab = document.querySelector('[data-search-mode="' +
          (last.mode === 'auction' ? 'auction' : last.mode === 'rent' ? 'rent' : 'sale') + '"]');
        if (tab) tab.click();
        if (window.omAdvSet) window.omAdvSet(last);
        if (window.omShowHomeSearch) window.omShowHomeSearch();
        form.requestSubmit();
      });
    });
  }

  /* ---------- Confronto esteso (righe dati dichiarati) ---------- */
  if (M && window.toggleCompare && !window.__omMasterCompare) {
    window.__omMasterCompare = true;
    const orig = window.toggleCompare;
    window.toggleCompare = function (cb) {
      orig(cb);
      const box = $('omCompare');
      if (!box || !(window.OMCOMPARE || []).length) return;
      const list = window.OMCOMPARE.map(x => x.featureStates ? x : M.enrich(x));
      const rows = M.compareRows(list).map(r =>
        '<tr><th>' + esc(r.label) + '</th>' + r.values.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('');
      box.insertAdjacentHTML('beforeend',
        '<div class="compareBar" style="margin-top:10px"><h3>Dati dichiarati a confronto</h3>' +
        '<p style="color:#dbe7e0">“non dichiarato” = la fonte non lo indica: OM non lo stima.</p>' +
        '<table>' + rows + '</table></div>');
    };
  }
})();
