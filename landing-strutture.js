// Landing pubblica OM HOME per strutture ricettive: opt-in volontario,
// nessun inventario o risultato inventato, nessuna promessa di prenotazioni.
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function landingHtml({ nonce, emailConfigured }) {
  const emailNote = emailConfigured
    ? 'Dopo l’iscrizione riceverai un’email di conferma: il consenso diventa attivo solo quando confermi dal link (double opt-in).'
    : 'L’email automatica di conferma non è ancora attiva: la richiesta viene registrata come “in attesa” e nessun consenso marketing viene considerato attivo finché la conferma non sarà completata.';
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OM HOME per strutture ricettive — pubblicazione gratuita</title>
<meta name="description" content="Hotel, B&B, agriturismi e case vacanza: scopri OM HOME, pubblicazione gratuita, zero esclusiva, richieste dirette e controllo totale di prezzi e disponibilità.">
<link rel="canonical" href="https://omhome.it/strutture">
<link rel="alternate" hreflang="it" href="https://omhome.it/strutture">
<link rel="alternate" hreflang="x-default" href="https://omhome.it/strutture">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="OM HOME">
<meta property="og:locale" content="it_IT">
<meta property="og:url" content="https://omhome.it/strutture">
<meta property="og:title" content="E se la tua struttura fosse già davanti al mondo?">
<meta property="og:description" content="Pubblicazione gratuita su OM HOME. Zero costi di inserimento. Zero esclusiva.">
<meta property="og:image" content="https://omhome.it/service-villa.jpg">
<meta property="og:image:alt" content="Struttura ricettiva su OM HOME">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="OM HOME per strutture ricettive — pubblicazione gratuita">
<meta name="twitter:description" content="Pubblicazione gratuita, zero esclusiva, richieste dirette e controllo totale di prezzi e disponibilità.">
<meta name="twitter:image" content="https://omhome.it/service-villa.jpg">
<meta name="twitter:image:alt" content="Struttura ricettiva su OM HOME">
<meta name="theme-color" content="#d90429">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" as="image" href="/service-villa.jpg">
<link rel="icon" href="/icon-192.png" sizes="192x192">
<style nonce="${esc(nonce)}">
:root{--red:#d90429;--ink:#111827;--muted:#5b6472;--line:#e5e7eb;--soft:#f8f9fa;--green:#087f5b}
*{box-sizing:border-box}body{margin:0;font-family:Lexend,Arial,sans-serif;color:var(--ink);background:#fff;line-height:1.55}
a{color:var(--red)} .wrap{max-width:1180px;margin:auto;padding:0 20px}
header{position:sticky;top:0;background:rgba(255,255,255,.96);border-bottom:1px solid var(--line);z-index:5}
.nav{min-height:68px;display:flex;align-items:center;justify-content:space-between;gap:18px}
.logo{font-size:28px;font-weight:950;letter-spacing:-.04em;color:var(--ink);text-decoration:none}.logo b{color:var(--red)}
.navlinks{display:flex;gap:18px;align-items:center;font-weight:750}.navlinks a{color:var(--ink);text-decoration:none}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:42px;align-items:center;padding:64px 0 52px}
.eyebrow{display:inline-block;background:#fff1f3;color:var(--red);border:1px solid #ffd3da;border-radius:999px;padding:7px 12px;font-weight:900}
h1{font-size:clamp(42px,6vw,76px);line-height:.98;letter-spacing:-.055em;margin:20px 0}
h1 .free{color:var(--red)} .lead{font-size:21px;color:#374151;max-width:680px}
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:14px 24px;border-radius:999px;background:var(--red);color:#fff!important;text-decoration:none;font-weight:950;border:0;cursor:pointer;font-size:16px}
.cta.secondary{background:var(--ink)} .actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px}
.proof{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:30px}.proof div{border:1px solid var(--line);border-radius:18px;padding:16px;background:var(--soft)}
.proof strong{display:block;font-size:28px;color:var(--red)} .heroimg{width:100%;height:620px;object-fit:cover;border-radius:32px;box-shadow:0 24px 70px rgba(0,0,0,.18)}
section{padding:58px 0}.soft{background:var(--soft)} h2{font-size:clamp(32px,4vw,50px);line-height:1.05;letter-spacing:-.04em;margin:0 0 16px}
.sub{font-size:18px;color:var(--muted);max-width:780px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:30px}
.card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:24px}.card h3{margin:0 0 8px;font-size:21px}.card p{margin:0;color:var(--muted)}
.bigfree{background:var(--ink);color:#fff;border-radius:30px;padding:38px;display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center}
.bigfree h2{margin:0}.bigfree p{color:#d1d5db}.zero{font-size:clamp(64px,10vw,120px);font-weight:950;color:#fff;line-height:.9}.zero span{color:#ff4d6d}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:18px;overflow:hidden;margin-top:24px}th,td{padding:16px;border-bottom:1px solid var(--line);text-align:left}th{background:var(--ink);color:#fff}td:last-child{font-weight:900;color:var(--green)}
.note{font-size:14px;color:var(--muted)} .formgrid{display:grid;grid-template-columns:.9fr 1.1fr;gap:42px;align-items:start}
form{background:#fff;border:1px solid var(--line);border-radius:26px;padding:28px;box-shadow:0 18px 50px rgba(0,0,0,.08)}
label{display:block;font-weight:800;margin:16px 0 7px}input,select{width:100%;min-height:50px;border:1px solid #cfd4dc;border-radius:13px;padding:12px 14px;font:inherit;background:#fff}
.check{display:grid;grid-template-columns:22px 1fr;gap:10px;align-items:start;font-weight:500;margin:18px 0}.check input{width:20px;min-height:20px;margin-top:3px}
.hp{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}
#formStatus{margin-top:16px;padding:14px;border-radius:14px;display:none}#formStatus.ok{display:block;background:#e6fcf5;color:#075e45}#formStatus.err{display:block;background:#fff1f3;color:#9f1239}
footer{background:var(--ink);color:#d1d5db;padding:34px 0}footer a{color:#fff}
@media(max-width:860px){.hero,.formgrid,.bigfree{grid-template-columns:1fr}.hero{padding-top:38px}.heroimg{height:380px}.grid,.proof{grid-template-columns:1fr}.navlinks a:not(.cta){display:none}.bigfree{padding:28px}}
</style>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"OM HOME per strutture ricettive","url":"https://omhome.it/strutture","inLanguage":"it","description":"Pubblicazione gratuita per strutture ricettive su OM HOME, zero esclusiva e richieste dirette.","isPartOf":{"@type":"WebSite","name":"OM — si pronuncia home","url":"https://omhome.it/"}},{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"OM home","item":"https://omhome.it/"},{"@type":"ListItem","position":2,"name":"Strutture ricettive","item":"https://omhome.it/strutture"}]},{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Pubblicare la mia struttura costa?","acceptedAnswer":{"@type":"Answer","text":"No: la pubblicazione iniziale su OM HOME è gratuita (0 €) e senza esclusiva. Eventuali servizi futuri a pagamento saranno dichiarati prima, mai attivati a sorpresa."}},{"@type":"Question","name":"Devo lasciare gli altri portali?","acceptedAnswer":{"@type":"Answer","text":"No: OM HOME si aggiunge ai canali che già usi. Continui a gestire prezzi, disponibilità e regole come preferisci."}},{"@type":"Question","name":"Le richieste sono prenotazioni confermate?","acceptedAnswer":{"@type":"Answer","text":"No: le richieste arrivano nella tua area OM e le valuti tu. Pagamenti e prenotazioni confermate online non sono attivi in questa fase."}},{"@type":"Question","name":"Cosa succede dopo l’iscrizione?","acceptedAnswer":{"@type":"Answer","text":"Ti ricontattiamo per aiutarti a pubblicare gratis. Il consenso marketing è separato, non preselezionato e revocabile in qualsiasi momento."}}]}]}</script>
</head>
<body>
<header><div class="wrap nav"><a class="logo" href="/">OM <b>HOME</b></a><nav class="navlinks" aria-label="Navigazione"><a href="#vantaggi">Vantaggi</a><a href="#guadagni">Guadagni possibili</a><a href="/brochure-strutture.pdf">Brochure</a><a class="cta" href="#optin">Iscriviti gratis</a></nav></div></header>
<main>
<div class="wrap hero">
<div>
<span class="eyebrow">Solo per strutture ricettive</span>
<h1>E se la tua struttura fosse già davanti al mondo? <span class="free">Gratis.</span></h1>
<p class="lead">OM HOME è il motore internazionale di ricerca di immobili e soggiorni. Aggiungi una vetrina alla tua struttura senza pagare l’inserimento e senza lasciare i canali che già funzionano.</p>
<div class="actions"><a class="cta" href="#optin">Voglio essere ricontattato gratis</a><a class="cta secondary" href="/brochure-strutture.pdf">Scarica la brochure</a></div>
<div class="proof"><div><strong>0 €</strong>pubblicazione iniziale</div><div><strong>0</strong>esclusiva richiesta</div><div><strong>100%</strong>controllo a te</div></div>
</div>
<img class="heroimg" src="/service-villa.jpg" width="900" height="620" alt="Struttura ricettiva accogliente con piscina" fetchpriority="high" decoding="async">
</div>

<section id="vantaggi" class="soft"><div class="wrap">
<h2>Una vetrina in più. Nessuna libertà in meno.</h2>
<p class="sub">Tu decidi prezzi, disponibilità, regole e risposte. OM HOME aggiunge visibilità e strumenti, non ti obbliga a cambiare il tuo modo di lavorare.</p>
<div class="grid">
<article class="card"><h3>Pagina dedicata gratuita</h3><p>Foto, camere, prezzi, servizi e descrizione della struttura in una scheda chiara.</p></article>
<article class="card"><h3>Richieste dirette</h3><p>Le richieste arrivano nella tua area OM: le valuti e rispondi tu. Non sono prenotazioni confermate finché non le accetti.</p></article>
<article class="card"><h3>Calendario e dashboard</h3><p>Disponibilità, prezzi stagionali, richieste e statistiche di base in un unico spazio.</p></article>
<article class="card"><h3>Zero esclusiva</h3><p>Continua a usare portali, sito diretto e canali abituali. OM HOME si aggiunge, non sostituisce.</p></article>
<article class="card"><h3>Prezzi sotto il tuo controllo</h3><p>Nessuna tariffa imposta dalla piattaforma in questa fase: decidi tu quanto chiedere.</p></article>
<article class="card"><h3>Pronto per il mondo</h3><p>Descrizioni multilingue e ricerca internazionale per farti scoprire anche fuori dal tuo mercato abituale.</p></article>
</div></div></section>

<section><div class="wrap"><div class="bigfree"><div><h2>GRATIS. Detto tre volte.</h2><p>0 € di pubblicazione iniziale · 0 esclusiva · 0 obbligo di abbandonare gli altri canali. Eventuali servizi futuri a pagamento saranno sempre dichiarati prima, mai attivati a sorpresa.</p></div><div class="zero">0<span>€</span></div></div></div></section>

<section id="guadagni" class="soft"><div class="wrap">
<h2>Una notte vuota non rende. Una notte in più, sì.</h2>
<p class="sub">Esempi semplici di ricavo lordo potenziale se OM HOME ti aiutasse a riempire qualche notte in più. Non sono promesse: risultati reali dipendono da struttura, zona, prezzo, stagionalità e gestione.</p>
<table><thead><tr><th>Prezzo a notte</th><th>Notti extra al mese</th><th>Esempio annuo lordo</th></tr></thead>
<tbody>
<tr><td>90 €</td><td>+2</td><td>2.160 €</td></tr>
<tr><td>90 €</td><td>+5</td><td>5.400 €</td></tr>
<tr><td>90 €</td><td>+10</td><td>10.800 €</td></tr>
<tr><td>120 €</td><td>+10</td><td>14.400 €</td></tr>
</tbody></table>
<p class="note">Formula: prezzo a notte × notti extra al mese × 12. Esempi illustrativi di ricavo lordo, prima di costi, tasse e commissioni di eventuali altri canali. Pagamenti e prenotazioni confermate online non sono attivi in questa fase.</p>
</div></section>

<section id="faq"><div class="wrap"><h2>Domande frequenti delle strutture</h2><div class="grid">
<article class="card"><h3>Pubblicare la mia struttura costa?</h3><p>No: la pubblicazione iniziale su OM HOME è gratuita (0 €) e senza esclusiva. Eventuali servizi futuri a pagamento saranno dichiarati prima, mai attivati a sorpresa.</p></article>
<article class="card"><h3>Devo lasciare gli altri portali?</h3><p>No: OM HOME si aggiunge ai canali che già usi. Continui a gestire prezzi, disponibilità e regole come preferisci.</p></article>
<article class="card"><h3>Le richieste sono prenotazioni confermate?</h3><p>No: le richieste arrivano nella tua area OM e le valuti tu. Pagamenti e prenotazioni confermate online non sono attivi in questa fase.</p></article>
<article class="card"><h3>Cosa succede dopo l’iscrizione?</h3><p>Ti ricontattiamo per aiutarti a pubblicare gratis. Il consenso marketing è separato, non preselezionato e revocabile in qualsiasi momento.</p></article>
</div><p class="note">Approfondisci: <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/bb-business">OM B&amp;B BUSINESS</a> · <a href="/stay">OM STAY</a> · <a href="/blog/pubblicare-bnb-italia-cin">Come pubblicare un B&amp;B in Italia: il CIN</a> · <a href="/faq">Domande frequenti OM</a></p></div></section>

<section id="optin"><div class="wrap formgrid">
<div><h2>Lascia i dati della tua struttura.</h2><p class="sub">Ti ricontattiamo per aiutarti a pubblicare gratis su OM HOME e ricevere novità dedicate alle strutture ricettive.</p>
<p><strong>Come funziona il consenso:</strong> ${esc(emailNote)}</p>
<p class="note">Nessun dato viene pubblicato da questo modulo. Puoi revocare il consenso marketing in qualsiasi momento dai link nelle email o scrivendo a <a href="mailto:info@omhome.it">info@omhome.it</a>.</p>
<p><a href="/brochure-strutture.pdf">Scarica la brochure OM HOME per strutture ricettive (PDF)</a></p></div>
<form id="structureOptIn" novalidate>
<label for="structureName">Nome struttura *</label>
<input id="structureName" name="structureName" autocomplete="organization" maxlength="120" required>
<label for="structureType">Tipo di struttura *</label>
<select id="structureType" name="structureType" required>
<option value="">Seleziona…</option><option value="hotel">Hotel</option><option value="bnb">B&amp;B / affittacamere</option><option value="agriturismo">Agriturismo</option><option value="casa-vacanza">Casa vacanza</option><option value="appartamento">Appartamento turistico</option><option value="residence">Residence</option><option value="campeggio">Campeggio / glamping</option><option value="altro">Altro</option>
</select>
<label for="city">Città *</label>
<input id="city" name="city" autocomplete="address-level2" maxlength="80" required>
<label for="email">Email *</label>
<input id="email" name="email" type="email" autocomplete="email" maxlength="160" required>
<label for="phone">Telefono (facoltativo)</label>
<input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="30">
<div class="hp" aria-hidden="true"><label for="website">Sito web</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
<label class="check"><input id="privacyAck" type="checkbox" required><span>Ho letto l’<a href="/privacy" target="_blank" rel="noopener">informativa privacy</a> e acconsento al trattamento dei dati per essere ricontattato sulla pubblicazione gratuita. *</span></label>
<label class="check"><input id="marketingConsent" type="checkbox"><span>Acconsento separatamente a ricevere email marketing OM HOME dedicate alle strutture ricettive. Posso revocare il consenso in qualsiasi momento. *</span></label>
<button class="cta" type="submit">Iscrivimi gratis</button>
<div id="formStatus" role="status" aria-live="polite"></div>
<p class="note">* Campi necessari per questa iscrizione. Il consenso marketing non è preselezionato.</p>
</form>
</div></section>
</main>
<footer><div class="wrap"><strong>OM HOME</strong> · <a href="https://www.facebook.com/profile.php?id=61597810350794" target="_blank" rel="noopener">Facebook OM Home</a> · <a href="https://www.instagram.com/omhome.official/" target="_blank" rel="noopener">Instagram @omhome.official</a> · <a href="/">omhome.it</a> · <a href="/stay">OM STAY</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/bb-business">OM B&amp;B BUSINESS</a> · <a href="/onboarding">Pubblica su OM</a> · <a href="/faq">FAQ</a> · <a href="mailto:info@omhome.it">info@omhome.it</a> · <a href="/privacy">Privacy</a> · <a href="/termini">Termini</a> · <a href="/cookie">Cookie</a></div></footer>
<script nonce="${esc(nonce)}">
(function(){
var form=document.getElementById('structureOptIn'),status=document.getElementById('formStatus');
form.addEventListener('submit',async function(ev){
 ev.preventDefault();status.className='';status.textContent='';
 var payload={structureName:document.getElementById('structureName').value.trim(),structureType:document.getElementById('structureType').value,city:document.getElementById('city').value.trim(),email:document.getElementById('email').value.trim(),phone:document.getElementById('phone').value.trim(),website:document.getElementById('website').value,privacyAck:document.getElementById('privacyAck').checked,marketingConsent:document.getElementById('marketingConsent').checked,source:'landing-strutture'};
 try{
  var r=await fetch('/api/strutture/opt-in',{method:'POST',headers:{'content-type':'application/json','x-om-csrf':(document.cookie.match(/(?:^|; )om_csrf=([^;]*)/)||[])[1]?decodeURIComponent((document.cookie.match(/(?:^|; )om_csrf=([^;]*)/)||[])[1]):''},body:JSON.stringify(payload)});
  var j=await r.json().catch(function(){return{}});
  if(!r.ok)throw new Error(j.error||'Iscrizione non riuscita, riprova.');
  status.className='ok';status.textContent=j.message||'Richiesta registrata.';form.reset();
 }catch(e){status.className='err';status.textContent=e.message||'Iscrizione non riuscita, riprova.';}
});
})();
</script>
<script src="/ga4.js?v=20261219-ga4" defer></script></body></html>`;
}

function actionHtml({ nonce, title, text, endpoint, token, button }) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | OM HOME</title><link rel="icon" href="/icon-192.png"><style nonce="${esc(nonce)}">body{margin:0;font-family:Lexend,Arial,sans-serif;background:#f8f9fa;color:#111827}.card{max-width:680px;margin:10vh auto;background:#fff;border:1px solid #e5e7eb;border-radius:26px;padding:34px}h1{letter-spacing:-.04em}.cta{display:inline-flex;min-height:52px;padding:14px 24px;border:0;border-radius:999px;background:#d90429;color:#fff;font-weight:950;cursor:pointer}#s{margin-top:18px;font-weight:750}a{color:#d90429}</style></head><body><main class="card"><p><a href="/strutture"><strong>OM HOME</strong></a></p><h1>${esc(title)}</h1><p>${esc(text)}</p><button class="cta" id="go" type="button">${esc(button)}</button><p id="s" role="status" aria-live="polite"></p></main><script nonce="${esc(nonce)}">(function(){var b=document.getElementById('go'),s=document.getElementById('s');b.addEventListener('click',async function(){b.disabled=true;try{var r=await fetch(${JSON.stringify(endpoint)},{method:'POST',headers:{'content-type':'application/json','x-om-csrf':(document.cookie.match(/(?:^|; )om_csrf=([^;]*)/)||[])[1]?decodeURIComponent((document.cookie.match(/(?:^|; )om_csrf=([^;]*)/)||[])[1]):''},body:JSON.stringify({token:${JSON.stringify(String(token || ''))}})});var j=await r.json().catch(function(){return{}});if(!r.ok)throw new Error(j.error||'Operazione non riuscita.');s.textContent=j.message||'Fatto.';}catch(e){s.textContent=e.message;b.disabled=false;}});})();</script></body></html>`;
}

module.exports = { landingHtml, actionHtml };
// Mandato 2026-12-26: auto-risposta solo con consenso separato e opt-out; prezzi/contratti/reclami a Paolo.
