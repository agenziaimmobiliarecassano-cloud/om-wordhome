'use strict';
/* OM Master Assoluto — nucleo filtri ESTATE (staging, budget 0).
   Regola non negoziabile: un filtro attivo su un dato NON dichiarato
   esclude l'annuncio e lo conta come "ignoto" (unknownByField).
   OM non inventa mai caratteristiche: true = dichiarato presente,
   false = dichiarato assente, null = non dichiarato nella fonte.
   UMD: usato dal server (require) e dal browser (window.OMMaster). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OMMaster = api;
})(typeof self !== 'undefined' ? self : this, function () {

  const norm = s => String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019\u2018`]/g, "'").replace(/\s+/g, ' ').trim();
  const textOf = r => norm([r.title, r.description, r.type, r.kindLabel,
    Array.isArray(r.features) ? r.features.join(' ') : r.features].filter(Boolean).join(' '));

  /* Geografia derivata deterministicamente dalla città dichiarata
     (fatto geografico, non dato dell'annuncio): etichettata geoDerived. */
  const CITY_GEO = {
    molfetta: ['Puglia', 'Bari'], bisceglie: ['Puglia', 'Barletta-Andria-Trani'],
    bari: ['Puglia', 'Bari'], trani: ['Puglia', 'Barletta-Andria-Trani'],
    bitonto: ['Puglia', 'Bari'], giovinazzo: ['Puglia', 'Bari'],
    terlizzi: ['Puglia', 'Bari'], ruvo: ['Puglia', 'Bari'], corato: ['Puglia', 'Bari'],
    lecce: ['Puglia', 'Lecce'], brindisi: ['Puglia', 'Brindisi'],
    taranto: ['Puglia', 'Taranto'], foggia: ['Puglia', 'Foggia'],
    milano: ['Lombardia', 'Milano'], monza: ['Lombardia', 'Monza e della Brianza'],
    bergamo: ['Lombardia', 'Bergamo'], brescia: ['Lombardia', 'Brescia'],
    como: ['Lombardia', 'Como'], varese: ['Lombardia', 'Varese'],
    roma: ['Lazio', 'Roma'], latina: ['Lazio', 'Latina'],
    napoli: ['Campania', 'Napoli'], salerno: ['Campania', 'Salerno'],
    torino: ['Piemonte', 'Torino'], novara: ['Piemonte', 'Novara'],
    firenze: ['Toscana', 'Firenze'], livorno: ['Toscana', 'Livorno'],
    venezia: ['Veneto', 'Venezia'], verona: ['Veneto', 'Verona'],
    padova: ['Veneto', 'Padova'], vicenza: ['Veneto', 'Vicenza'],
    genova: ['Liguria', 'Genova'], bologna: ['Emilia-Romagna', 'Bologna'],
    parma: ['Emilia-Romagna', 'Parma'], modena: ['Emilia-Romagna', 'Modena'],
    rimini: ['Emilia-Romagna', 'Rimini'], palermo: ['Sicilia', 'Palermo'],
    catania: ['Sicilia', 'Catania'], siracusa: ['Sicilia', 'Siracusa'],
    cagliari: ['Sardegna', 'Cagliari'], sassari: ['Sardegna', 'Sassari'],
    perugia: ['Umbria', 'Perugia'], ancona: ['Marche', 'Ancona'],
    pescara: ['Abruzzo', 'Pescara'], trento: ['Trentino-Alto Adige', 'Trento'],
    bolzano: ['Trentino-Alto Adige', 'Bolzano'], trieste: ['Friuli-Venezia Giulia', 'Trieste'],
    udine: ['Friuli-Venezia Giulia', 'Udine'], aosta: ["Valle d'Aosta", 'Aosta'],
    potenza: ['Basilicata', 'Potenza'], catanzaro: ['Calabria', 'Catanzaro'],
    reggio: ['Emilia-Romagna', 'Reggio Emilia'],
  };

  /* Caratteristiche: regex positiva + negazione esplicita. */
  const FEATURES = {
    ascensore: { label: 'Ascensore', re: /\bascensore\b|\belevator\b|\blift\b/ },
    giardino: { label: 'Giardino', re: /\bgiardino\b|\bgarden\b/ },
    terrazzo: { label: 'Terrazzo', re: /\bterrazz[oi]\b|\bterrace\b/ },
    balcone: { label: 'Balcone', re: /\bbalcon[ei]\b|\bbalcony\b/ },
    garage: { label: 'Garage / box', re: /\bgarage\b|\bbox\b|\bautorimessa\b/ },
    postoAuto: { label: 'Posto auto', re: /posto auto|posti auto|parcheggio|parking/ },
    cantina: { label: 'Cantina', re: /\bcantina\b|\bcellar\b/ },
    piscina: { label: 'Piscina', re: /\bpiscina\b|\bpool\b/ },
    climatizzazione: { label: 'Climatizzazione', re: /climatizz|aria condizionata|air conditioning/ },
    vistaMare: { label: 'Vista mare', re: /vista mare|sea view|fronte mare/ },
  };
  const NEG = '(?:senza|privo di|priva di|assenza di|no|non ha|non dispone di)\\s+(?:un\\s+|una\\s+|il\\s+|la\\s+)?';

  function featureState(r, key) {
    const def = FEATURES[key]; if (!def) return null;
    if (typeof r[key] === 'boolean') return r[key];
    if (r.featureStates && typeof r.featureStates[key] === 'boolean') return r.featureStates[key];
    const feats = Array.isArray(r.features) ? r.features.map(norm) : [];
    if (feats.some(f => def.re.test(f))) return true;
    const t = textOf(r);
    if (new RegExp(NEG + '(?:' + def.re.source + ')').test(t)) return false;
    if (def.re.test(t)) return true;
    return null; // non dichiarato: mai inventato
  }

  function heatingOf(r) {
    if (r.heating) return norm(r.heating);
    const t = textOf(r);
    if (/senza riscaldamento|privo di riscaldamento/.test(t)) return 'assente';
    if (/riscaldamento a pavimento|pavimento radiante|underfloor heating/.test(t)) return 'pavimento';
    if (/pompa di calore|heat pump/.test(t)) return 'pompa di calore';
    if (/riscaldamento autonomo|autonomo/.test(t) && /riscaldamento|caldaia/.test(t)) return 'autonomo';
    if (/riscaldamento centralizzato|centralizzato/.test(t) && /riscaldamento/.test(t)) return 'centralizzato';
    if (/teleriscaldamento/.test(t)) return 'teleriscaldamento';
    if (/riscaldamento|heating|caldaia/.test(t)) return 'presente (tipo non dichiarato)';
    return '';
  }

  function bedroomsOf(r) {
    const v = r.bedroomsNum != null ? r.bedroomsNum : r.bedrooms;
    if (v != null && +v > 0) return +v;
    const t = textOf(r);
    const m = t.match(/\b(\d{1,2})\s*(?:camere da letto|camere|bedrooms?|beds?\b)/)
      || t.match(/\bcamere\s*[:=]\s*(\d{1,2})\b/);
    const n = m ? parseInt(m[1], 10) : 0;
    return n >= 1 && n <= 30 ? n : null;
  }

  const CATEGORIES = [
    ['terreno', /\bterren[oi]\b|\bland plot\b/],
    ['capannone', /\bcapannon[ei]\b|\bwarehouse\b/],
    ['ufficio', /\b(uffici|ufficio|office|offices)\b/],
    ['negozio', /\b(negozi|negozio|locale commerciale|locali commerciali|retail|showroom)\b/],
    ['magazzino', /\bmagazzin[oi]\b|\bdeposito\b/],
    ['villa', /\b(villa|villetta|ville)\b/],
    ['attico', /\battico\b|\bpenthouse\b/],
    ['appartamento', /\b(appartamento|bilocale|trilocale|quadrilocale|monolocale|loft|apartment|flat|condo|studio)\b/],
    ['casa', /\b(casa indipendente|casa|cottage|townhouse|duplex|house)\b/],
    ['commerciale', /\bcommerciale\b|\bcommercial\b/],
    ['industriale', /\bindustriale\b|\bindustrial\b/],
  ];
  function categoryOf(r) {
    if (r.category) return norm(r.category);
    const t = norm([r.type, r.title].filter(Boolean).join(' '));
    for (const [name, re] of CATEGORIES) if (re.test(t)) return name;
    if (r.kind === 'terreno') return 'terreno';
    if (r.kind === 'commerciale') return 'commerciale';
    if (r.kind === 'residenziale') return 'appartamento';
    return '';
  }
  const isLuxury = r => r.luxury === true || /\blusso\b|\bluxury\b|prestigio|prestige/.test(textOf(r));
  const isAuction = r => norm(r.saleType) === 'asta' || r.auction === true
    || /\ball['\s]?asta\b|\basta (giudiziaria|immobiliare)\b|\bbase d['\s]?asta\b|\bprezzo base\b|\bauction\b|\bin asta\b/.test(textOf(r));
  function publisherOf(r) {
    const p = norm(r.publisherType || r.publisher || '');
    if (/agenzia|agency|agente/.test(p)) return 'agenzia';
    if (/privato|private|proprietario|owner/.test(p)) return 'privato';
    const t = textOf(r);
    if (/venditore privato|privato vende|no agenzie|agenzie astenersi/.test(t)) return 'privato';
    return ''; // portale esterno != inserzionista: ignoto, dichiarato tale
  }
  const hasPhoto = r => [r.image, ...(r.photos || [])]
    .some(x => x && !/placeholder|no[-_ ]?image|logo|icon/i.test(String(x)));
  const hasFloorplan = r => !!(r.hasFloorplan || r.floorplan || r.floorplanUrl)
    || /planimetria (presente|disponibile|allegata)|floor ?plan/.test(textOf(r));

  const ENERGY_RANK = { A4: 10, A3: 9, A2: 8, A1: 7, A: 6, B: 5, C: 4, D: 3, E: 2, F: 1, G: 0 };

  function enrich(r) {
    const city = r.city || '', geo = CITY_GEO[norm(city)] || null;
    const states = {};
    for (const k of Object.keys(FEATURES)) states[k] = featureState(r, k);
    const out = Object.assign({}, r, {
      bedroomsNum: bedroomsOf(r),
      category: categoryOf(r),
      luxury: isLuxury(r),
      auction: isAuction(r),
      saleType: isAuction(r) ? 'asta' : (norm(r.saleType) || ''),
      publisherCategory: publisherOf(r),
      heating: heatingOf(r),
      region: r.region || (geo ? geo[0] : ''),
      province: r.province || (geo ? geo[1] : ''),
      geoDerived: !r.region && !!geo,
      hasPhoto: hasPhoto(r),
      hasFloorplan: hasFloorplan(r),
      featureStates: states,
      isOm: !!r.omListingId,
    });
    const fields = {
      prezzo: !!r.priceNum, mq: !!r.sqmNum, locali: !!r.roomsNum,
      camere: out.bedroomsNum != null, bagni: r.bathsNum != null,
      piano: r.floorNum != null, energia: !!r.energyClass,
      riscaldamento: !!out.heating, stato: !!r.condition,
      arredato: r.furnished != null, foto: out.hasPhoto,
      planimetria: out.hasFloorplan, inserzionista: !!out.publisherCategory,
      regione: !!out.region, provincia: !!out.province,
    };
    const known = Object.values(fields).filter(Boolean).length;
    out.dataCompleteness = Math.round(100 * known / Object.keys(fields).length);
    out.missingFields = Object.keys(fields).filter(k => !fields[k]);
    return out;
  }

  /* Filtri avanzati: ogni check ritorna ok | known (escluso, dato noto
     non compatibile) | unknown (escluso, dato non dichiarato). */
  function applyAdvancedFilters(results, f) {
    f = f || {};
    const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return n > 0 ? n : null; };
    const F = {
      country: norm(f.country), region: norm(f.region), province: norm(f.province),
      city: norm(f.city), zone: norm(f.zone), category: norm(f.category || f.type),
      priceMin: num(f.priceMin), priceMax: num(f.priceMax || f.budgetMax),
      sqmMin: num(f.sqmMin), sqmMax: num(f.sqmMax),
      roomsMin: num(f.roomsMin), roomsMax: num(f.roomsMax),
      bedroomsMin: num(f.bedroomsMin), bedroomsMax: num(f.bedroomsMax),
      bathsMin: num(f.bathsMin), bathsMax: num(f.bathsMax),
      floorMin: f.floorMin === '' || f.floorMin == null ? null : parseInt(f.floorMin, 10),
      floorMax: f.floorMax === '' || f.floorMax == null ? null : parseInt(f.floorMax, 10),
      floor: String(f.floor || ''),
      energyClass: String(f.energyClass || '').toUpperCase(),
      energyMin: String(f.energyMin || '').toUpperCase(),
      heating: norm(f.heating), condition: norm(f.condition),
      furnished: String(f.furnished == null ? '' : f.furnished),
      publisher: norm(f.publisher || f.publisherType),
      source: norm(f.source), // om | esterni
      luxury: f.luxury === true || f.luxury === '1',
      auctionOnly: f.auctionOnly === true || f.auctionOnly === '1' || norm(f.mode) === 'auction' || norm(f.mode) === 'asta',
      onlyPhoto: f.onlyPhoto === true || f.onlyPhoto === '1',
      onlyFloorplan: f.onlyFloorplan === true || f.onlyFloorplan === '1',
      features: Array.isArray(f.features) ? f.features
        : String(f.features || f.feature || '').split(',').map(s => s.trim()).filter(Boolean),
    };
    const range = (v, min, max, allowZero) => {
      if (min == null && max == null) return 'ok';
      if (v == null || (v === 0 && !allowZero)) return 'unknown';
      if (min != null && v < min) return 'known';
      if (max != null && v > max) return 'known';
      return 'ok';
    };
    const eq = (v, want) => !want ? 'ok' : (!v ? 'unknown' : (norm(v).includes(want) ? 'ok' : 'known'));
    let excludedUnknown = 0, excludedKnown = 0;
    const unknownByField = {};
    const kept = [];
    for (const raw of results || []) {
      const r = raw.featureStates ? raw : enrich(raw);
      const checks = [];
      const add = (field, res) => checks.push([field, res]);
      add('nazione', eq(r.country, F.country));
      add('regione', eq(r.region, F.region));
      add('provincia', eq(r.province, F.province));
      add('comune', eq(r.city, F.city));
      add('zona', F.zone ? (norm(r.zone).includes(F.zone) || textOf(r).includes(F.zone) ? 'ok' : 'known') : 'ok');
      if (F.category) {
        const want = F.category.replace(/[ie]$/, ''); // ville->vill, terreni->terren (prefisso)
        const catOk = r.category && (r.category.startsWith(want) || F.category.startsWith(r.category));
        add('tipo', !r.category ? 'unknown' : (catOk ? 'ok' : 'known'));
      }
      add('prezzo', range(r.priceNum || null, F.priceMin, F.priceMax));
      add('mq', range(r.sqmNum || null, F.sqmMin, F.sqmMax));
      add('locali', range(r.roomsNum || null, F.roomsMin, F.roomsMax));
      add('camere', range(r.bedroomsNum, F.bedroomsMin, F.bedroomsMax));
      add('bagni', range(r.bathsNum == null ? null : r.bathsNum, F.bathsMin, F.bathsMax, true));
      add('piano', range(r.floorNum, F.floorMin, F.floorMax, true));
      if (F.floor === 'terra') add('piano', r.floorNum == null ? 'unknown' : r.floorNum === 0 ? 'ok' : 'known');
      if (F.floor === 'alto') add('piano', r.floorNum == null ? 'unknown' : r.floorNum >= 3 ? 'ok' : 'known');
      if (/^\d+$/.test(F.floor)) add('piano', r.floorNum == null ? 'unknown' : r.floorNum === +F.floor ? 'ok' : 'known');
      if (F.energyClass) add('energia', !r.energyClass ? 'unknown'
        : String(r.energyClass).toUpperCase() === F.energyClass ? 'ok' : 'known');
      if (F.energyMin && ENERGY_RANK[F.energyMin] != null) add('energia', !r.energyClass ? 'unknown'
        : (ENERGY_RANK[String(r.energyClass).toUpperCase()] >= ENERGY_RANK[F.energyMin] ? 'ok' : 'known'));
      if (F.heating) add('riscaldamento', !r.heating ? 'unknown'
        : F.heating === 'qualsiasi' ? (r.heating === 'assente' ? 'known' : 'ok')
        : norm(r.heating).includes(F.heating) ? 'ok' : 'known');
      if (F.condition) {
        const c = norm(r.condition);
        const match = F.condition === 'nuova' || F.condition === 'nuovo'
          ? /nuovo|nuova costruzione|in costruzione/.test(c)
          : F.condition === 'ristrutturata' || F.condition === 'ristrutturato'
            ? /ristrutturato/.test(c) && !/da ristrutturare/.test(c)
            : c.includes(F.condition);
        add('stato', !c ? 'unknown' : match ? 'ok' : 'known');
      }
      if (F.furnished === '1' || F.furnished === 'true') add('arredato', r.furnished == null ? 'unknown' : r.furnished === true ? 'ok' : 'known');
      if (F.furnished === '0' || F.furnished === 'false') add('arredato', r.furnished == null ? 'unknown' : r.furnished === false ? 'ok' : 'known');
      if (F.publisher) add('inserzionista', !r.publisherCategory ? 'unknown'
        : r.publisherCategory === F.publisher ? 'ok' : 'known');
      if (F.source === 'om') add('fonte', r.isOm ? 'ok' : 'known');
      if (F.source === 'esterni' || F.source === 'external') add('fonte', r.isOm ? 'known' : 'ok');
      if (F.luxury) add('lusso', r.luxury ? 'ok' : 'known');
      if (F.auctionOnly) add('asta', r.auction ? 'ok' : 'known');
      if (F.onlyPhoto) add('foto', r.hasPhoto ? 'ok' : 'unknown');
      if (F.onlyFloorplan) add('planimetria', r.hasFloorplan ? 'ok' : 'unknown');
      for (const key of F.features) {
        if (!FEATURES[key]) continue;
        const st = r.featureStates[key];
        add(FEATURES[key].label.toLowerCase(), st === true ? 'ok' : st === false ? 'known' : 'unknown');
      }
      const unk = checks.filter(c => c[1] === 'unknown');
      if (unk.length) {
        excludedUnknown++;
        for (const [field] of unk) unknownByField[field] = (unknownByField[field] || 0) + 1;
        continue;
      }
      if (checks.some(c => c[1] === 'known')) { excludedKnown++; continue; }
      kept.push(r);
    }
    return { results: kept, excludedUnknown, excludedKnown, unknownByField, filters: F };
  }

  function sortResults(results, sort) {
    const val = (r, k) => k === 'price' ? (r.priceNum || null)
      : k === 'sqm' ? (r.sqmNum || null)
      : k === 'eurMq' ? ((r.priceNum && r.sqmNum) ? r.priceNum / r.sqmNum : null)
      : k === 'rooms' ? (r.roomsNum || null)
      : k === 'date' ? (r.publishedAt ? Date.parse(r.publishedAt) : null)
      : k === 'completeness' ? (r.dataCompleteness != null ? r.dataCompleteness : null) : null;
    const by = (k, dir) => (a, b) => {
      const va = val(a, k), vb = val(b, k);
      if (va == null && vb == null) return (b.isOm ? 1 : 0) - (a.isOm ? 1 : 0);
      if (va == null) return 1; if (vb == null) return -1; // ignoti sempre in fondo
      return dir * (va - vb) || ((b.isOm ? 1 : 0) - (a.isOm ? 1 : 0));
    };
    const SORTS = {
      'price-asc': by('price', 1), pAsc: by('price', 1),
      'price-desc': by('price', -1), pDesc: by('price', -1),
      'sqm-asc': by('sqm', 1), 'sqm-desc': by('sqm', -1), mq: by('sqm', -1),
      'eurMq-asc': by('eurMq', 1), eurMq: by('eurMq', 1), 'eurMq-desc': by('eurMq', -1),
      'rooms-desc': by('rooms', -1), 'rooms-asc': by('rooms', 1),
      'date-desc': by('date', -1), newest: by('date', -1), 'date-asc': by('date', 1),
      completeness: by('completeness', -1),
    };
    const arr = [...(results || [])];
    if (SORTS[sort]) arr.sort(SORTS[sort]);
    else arr.sort((a, b) => ((b.isOm ? 1 : 0) - (a.isOm ? 1 : 0))
      || ((b.dataCompleteness || 0) - (a.dataCompleteness || 0))); // OM prima, poi dati più completi
    return arr;
  }

  function facets(results) {
    const count = fn => { const m = {}; for (const r of results || []) { const k = fn(r); if (k) m[k] = (m[k] || 0) + 1; } return m; };
    const feat = {};
    for (const k of Object.keys(FEATURES))
      feat[k] = (results || []).filter(r => (r.featureStates || {})[k] === true).length;
    return {
      category: count(r => r.category), condition: count(r => norm(r.condition)),
      energyClass: count(r => String(r.energyClass || '').toUpperCase()),
      publisher: count(r => r.publisherCategory), region: count(r => r.region),
      province: count(r => r.province), features: feat,
      om: (results || []).filter(r => r.isOm).length,
      external: (results || []).filter(r => !r.isOm).length,
      auction: (results || []).filter(r => r.auction).length,
      luxury: (results || []).filter(r => r.luxury).length,
      withPhoto: (results || []).filter(r => r.hasPhoto).length,
      withFloorplan: (results || []).filter(r => r.hasFloorplan).length,
    };
  }

  /* Confronto fino a 4 schede: righe etichettate, "non dichiarato" esplicito. */
  function compareRows(list) {
    const ND = 'non dichiarato';
    const rows = [
      ['Prezzo', r => r.price || ND], ['€/mq', r => (r.priceNum && r.sqmNum) ? Math.round(r.priceNum / r.sqmNum) : ND],
      ['Mq', r => r.sqmNum || ND], ['Locali', r => r.roomsNum || ND],
      ['Camere', r => r.bedroomsNum != null ? r.bedroomsNum : ND],
      ['Bagni', r => r.bathsNum != null ? r.bathsNum : ND],
      ['Piano', r => r.floorNum != null ? (r.floorNum === 0 ? 'terra' : r.floorNum) : ND],
      ['Classe energetica', r => r.energyClass || ND],
      ['Riscaldamento', r => r.heating || ND], ['Stato', r => r.condition || ND],
      ['Arredato', r => r.furnished == null ? ND : r.furnished ? 'sì' : 'no'],
      ['Tipo', r => r.category || ND], ['Inserzionista', r => r.publisherCategory || ND],
      ['Foto', r => r.hasPhoto ? 'sì' : ND], ['Planimetria', r => r.hasFloorplan ? 'sì' : ND],
      ['Completezza dati', r => (r.dataCompleteness != null ? r.dataCompleteness + '%' : ND)],
      ['Fonte', r => r.source || ND],
    ];
    for (const k of Object.keys(FEATURES))
      rows.push([FEATURES[k].label, r => { const s = (r.featureStates || {})[k]; return s === true ? 'sì' : s === false ? 'no (dichiarato)' : ND; }]);
    return rows.map(([label, fn]) => ({ label, values: (list || []).slice(0, 4).map(fn) }));
  }

  /* Valutazione pubblica: mediana robusta dei comparabili reali,
     outlier IQR esclusi, dichiarato insufficiente sotto 3 comparabili.
     Nessun dato OMI: dichiarato, mai fingere. */
  function valuation(results, sqm, conditionFactor) {
    const vals = (results || []).filter(r => r.priceNum && r.sqmNum)
      .map(r => r.priceNum / r.sqmNum).filter(x => x > 100 && x < 100000).sort((a, b) => a - b);
    if (!(sqm >= 10 && sqm <= 5000)) return { ok: false, reason: 'Superficie non valida (10–5.000 mq).', comparables: vals.length };
    if (vals.length < 3) return { ok: false, comparables: vals.length,
      reason: 'Comparabili reali insufficienti (' + vals.length + '): OM non inventa valori. La valutazione non utilizza ancora i dati ufficiali OMI.' };
    const q = p => vals[Math.min(vals.length - 1, Math.floor(vals.length * p))];
    const q1 = q(.25), q3 = q(.75), iqr = q3 - q1;
    const clean = vals.filter(x => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
    const use = clean.length >= 3 ? clean : vals;
    const med = use.length % 2 ? use[(use.length - 1) / 2] : (use[use.length / 2 - 1] + use[use.length / 2]) / 2;
    const f = conditionFactor > 0 ? conditionFactor : 1;
    return { ok: true, comparables: vals.length, usedComparables: use.length,
      outliersExcluded: vals.length - use.length, medianEurMq: Math.round(med),
      estimate: Math.round(med * sqm * f),
      low: Math.round(use[Math.floor(use.length * .25)] * sqm * f),
      high: Math.round(use[Math.floor(use.length * .75)] * sqm * f),
      note: 'Stima indicativa da comparabili reali ripuliti (IQR), non perizia. La valutazione non utilizza ancora i dati ufficiali OMI.' };
  }

  /* AI pubblica a regole (dichiarata, nessun LLM, nessun dato fuori):
     linguaggio naturale -> filtri modificabili + spiegazione. */
  function parseAiQuery(text, knownCities) {
    const t = norm(text), out = { features: [] }, why = [];
    if (/\basta\b|all'asta|giudiziaria/.test(t)) { out.mode = 'auction'; why.push('modalità: Aste'); }
    else if (/affitt|rent/.test(t)) { out.mode = 'rent'; why.push('modalità: Affitta'); }
    else { out.mode = 'sale'; }
    const cities = (knownCities || Object.keys(CITY_GEO).concat(['milano', 'roma', 'londra', 'dubai', 'napoli', 'torino', 'firenze', 'venezia', 'bologna', 'genova', 'palermo', 'parigi', 'berlino', 'madrid', 'barcellona', 'lisbona', 'amsterdam', 'vienna', 'tokyo', 'new york', 'miami']))
      .map(norm).sort((a, b) => b.length - a.length);
    const city = cities.find(c => new RegExp('\\b' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t));
    if (city) { out.city = city; why.push('città: ' + city); }
    const money = t.match(/(?:sotto|max(?:imo)?|entro|budget|fino a)\s*(?:€|eur)?\s*([\d.,]+)\s*(k|mila|milioni|mln)?/);
    if (money) {
      let n = parseFloat(money[1].replace(/\./g, '').replace(',', '.'));
      if (/k|mila/.test(money[2] || '')) n *= 1000;
      if (/milioni|mln/.test(money[2] || '')) n *= 1000000;
      if (n > 0) { out.priceMax = Math.round(n); why.push('prezzo max: ' + out.priceMax); }
    }
    const roomsWord = { monolocale: 1, bilocale: 2, trilocale: 3, quadrilocale: 4, pentalocale: 5 };
    for (const [w, n] of Object.entries(roomsWord)) if (t.includes(w)) { out.roomsMin = n; why.push('locali min: ' + n); }
    const rm = t.match(/\b(\d{1,2})\s*(?:locali|vani)\b/); if (rm) { out.roomsMin = +rm[1]; why.push('locali min: ' + rm[1]); }
    const bm = t.match(/\b(\d{1,2})\s*(?:camere|bedrooms?)\b/); if (bm) { out.bedroomsMin = +bm[1]; why.push('camere min: ' + bm[1]); }
    const sm = t.match(/(?:almeno|minimo|min\.?)\s*(\d{2,4})\s*(?:mq|m2|metri)/) || t.match(/\b(\d{2,4})\s*(?:mq|m2)\b/);
    if (sm) { out.sqmMin = +sm[1]; why.push('mq min: ' + sm[1]); }
    const bath = t.match(/\b(\d)\s*bagni\b/); if (bath) { out.bathsMin = +bath[1]; why.push('bagni min: ' + bath[1]); }
    for (const [name] of CATEGORIES) if (new RegExp('\\b' + name).test(t)) { out.category = name; why.push('tipo: ' + name); break; }
    if (/\blusso\b|luxury/.test(t)) { out.luxury = true; why.push('lusso'); }
    if (/da ristrutturare/.test(t)) { out.condition = 'da ristrutturare'; why.push('stato: da ristrutturare'); }
    else if (/ristrutturat/.test(t)) { out.condition = 'ristrutturato'; why.push('stato: ristrutturato'); }
    else if (/nuova costruzione|\bnuovo\b/.test(t)) { out.condition = 'nuovo'; why.push('stato: nuovo'); }
    if (/\barredat/.test(t)) { out.furnished = '1'; why.push('arredato'); }
    const en = t.match(/classe\s*(a[1-4]?|b|c|d|e|f|g)\b/);
    if (en) { out.energyMin = en[1].toUpperCase(); why.push('classe energetica min: ' + out.energyMin); }
    for (const k of Object.keys(FEATURES)) if (FEATURES[k].re.test(t)) { out.features.push(k); why.push(FEATURES[k].label.toLowerCase()); }
    if (/planimetria/.test(t)) { out.onlyFloorplan = true; why.push('con planimetria dichiarata'); }
    if (/con foto|solo foto/.test(t)) { out.onlyPhoto = true; why.push('solo con foto'); }
    if (/privato/.test(t)) { out.publisher = 'privato'; why.push('inserzionista: privato'); }
    if (/agenzia/.test(t) && !/no agenzie/.test(t)) { out.publisher = 'agenzia'; why.push('inserzionista: agenzia'); }
    out.explanation = why;
    return out;
  }

  return { norm, FEATURES, CITY_GEO, ENERGY_RANK, featureState, heatingOf, bedroomsOf,
    categoryOf, enrich, applyAdvancedFilters, sortResults, facets, compareRows,
    valuation, parseAiQuery };
});
