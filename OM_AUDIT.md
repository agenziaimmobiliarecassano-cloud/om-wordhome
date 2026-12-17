# OM WordHome — Master Audit

Data: 2026-12-17 · Baseline live: `ccff94b` · Ambiente audit: locale, nessun push/deploy/pagamento/email.
Checkpoint pre-modifiche: `~/workspace/om/checkpoints/checkpoint-pre-master-audit-20261217-0857.tgz`
SHA-256: `42e0240d989748848872ab0ff506a7f9e97fabcff46c91c99e9b2eb7445b17d4`

## Inventario reale
- Codice: `index.html` UI/SEO/inline, `om-app.js` account/pubblicazione/B&B/dashboard, `ai.js` parser/assistente/intelligence, `server.js` ricerca immobili/soggiorni/SEO/statici, `app.js` auth/store/API annunci/prenotazioni/messaggi/admin, `live-search.js` legacy servito statico ma non collegato alla UI corrente, `sw.js` PWA.
- Dati: store JSON unico Supabase `om_store` se configurato, altrimenti file/memoria; coda save, versione ottimistica, backup export. Non relazionale/scalabile.
- Auth: scrypt+salt, sessioni hash, verifica email/reset token hash, ruoli privato/agenzia/host/visitatore + publisher privato/agenzia/costruttore/host/investitore, rate limit su azioni sensibili.
- Env (solo nomi): `PORT`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `OM_DATA_FILE`, `OM_ADMIN_TOKEN`, `EXA_API_KEY`, `BRAVE_API_KEY`, `TAVILY_API_KEY`, `OM_EMAIL_PROVIDER`, `OM_EMAIL_API_URL`, `OM_EMAIL_API_KEY`, `OM_EMAIL_FROM`, `OM_PUBLIC_URL`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`.
- Dipendenze npm: nessuna runtime; Node >=20. Test: 15 file `test-*.js`, comando unico `npm test`, syntax `npm run check`.

## Funzioni esistenti verificate
Ricerca immobili internazionale multi-fonte, filtri intervallo, mappa solo coordinate fornite, scheda/galleria/simili, confronto 4, preferiti, ricerche salvate/alert, pubblicazione 30 foto/bozza/duplica/scadenze/import CSV-XML, dashboard, messaggi, visite/360 link, team, soggiorni OM+esterni, host calendario/iCal/prenotazioni/cancellazioni/report, recensioni verificate, valutazione/opportunità da comparabili, mutuo/investimenti, AI a regole multilingua, PWA/SEO città/sitemap slug.

## Problemi, causa, gravità, modifica, test
| # | File | Problema/causa | Gravità | Modifica in questo blocco | Test |
|---|---|---|---|---|---|
| A1 | server/app/index/om-app | Tipi soggiorno incompleti: villa fusa in casa, residence/campeggio assenti | Alta P0 | Tassonomia unica bnb/appartamento/casa/villa/hotel/residence/agriturismo/hostel/campeggio, UI ricerca+pubblicazione | test-master-audit tipi |
| A2 | server/index/om-app | B&B senza budget min, regione, provincia, paese UI | Alta P0 | Parametri API+UI, query destinazione arricchita, filtri OM/esterni noti | budget/regione/provincia |
| A3 | server/om-app | Zero B&B senza alternative strutturate | Alta P0 | `alternatives[]` date/vicine/budget/tipo/servizi + UI | zero alternative |
| A4 | server | Timeout fonti confuso con error; Bing senza stato | Alta P0 | Stato `timeout`, nota onesta, Bing in admin diagnostics | fonte indisponibile |
| A5 | server | Nessun endpoint diagnostico admin dedicato | Alta P0 | `GET /api/admin/diagnostics` protetto `x-om-admin`, senza segreti | 401/200 |
| A6 | server | Aggregato Exa library poteva passare come scheda | Alta | Blocco exa.ai/tavily/brave + path library/search/results non singoli | aggregato Exa fuori |
| A7 | server | Rating senza scala, Airbnb 4.98 perso | Media | `rating`, `ratingScale`, `rating10`; filtro normalizzato | rating scala 5/10 |
| A8 | server | Negazioni servizi lette come presenza | Alta | `amenityState known/unknown/contrary`; contrario escluso | negazione servizi |
| A9 | server | Date impossibili/budget invertito accettati | Media | Validazione data reale, max 365 notti, range filtri | data/budget invalidi |
| A10 | server | OM soggiorni senza filtro paese; cache negativa sempre 5m; enrichment sostituiva snippet e fetch URL arbitrari | Alta | Filtro paese, cache negativa 60s empty/filtered, merge snippet+OG, guard HTTPS/no privati/no redirect | suite esistente+audit |
| A11 | package.json | Nessun comando test unico | Media | `npm test`, `npm run check` | suite completa |
| A12 | app/server | Store JSON unico, restore non automatico, conflitti multi-istanza | Alta strutturale | Non riscritto: documentato giallo/rosso, backup export esistente | health/backup esistenti |
| A13 | app | Stripe/Brevo/OMI/SMS/WhatsApp/LLM/channel manager non attivi senza config/servizi | Alta esterna | Nessuna simulazione; stati dichiarati | brevo/stripe esistenti |
| A14 | index/om-app | Molto `innerHTML`; escape presente ma superficie XSS da sorvegliare; CSP assente per inline | Media | Non introdotta CSP cieca che romperebbe inline; roadmap CSP nonce/hash | layout/fase5 |
| A15 | server | Diagnostica fonti parziale: se Exa ok altre non tentate; kept pre/post filtro; last diagnostics globale | Media | Summary aggiunto; storia/attempts resta roadmap | diagnostics summary |
| A16 | live-search.js | File legacy servito ma non usato UI | Bassa | Documentato; non eliminato senza verifica deploy | inventario |
| A17 | UI/API | Alternative zero testuali non click-applicabili; città vicine non calcolate | Media | Dichiarato giallo | alternatives |
| A18 | dati esterni | Prezzo/foto/coordinate/disponibilità dipendono da fonti non partner; inventario OM può essere zero | Alta | Placeholder/dichiarazioni, nessun inventato | master360/finale |

## P0 B&B — esito
Fonti: Exa → Brave → Bing RSS+Tavily, fallback su missing/quota/auth/error/timeout/empty/filtered-zero. Ricerca interna OM indipendente dalle fonti esterne. Esterni: noto contrario escluso, ignoto mantenuto e dichiarato. Totale OM vero con date; totale esterno solo stimato da prezzo/notte dichiarato. Diagnostica per fonte in `/api/stays`, health pubblico senza segreti, admin protetto nuovo.

Test città locali stub: Roma, Bari, Molfetta, Bisceglie, Londra; senza date; date+ospiti; budget min/max; zero; fonte indisponibile. Live precedente noto: Molfetta/Roma B&B esterni presenti, OM zero; in questo blocco live health fetch è andata in timeout e non è stata ripetuta, quindi nuove modifiche locali non sono dichiarate live.

## Stati
- VERDE: ricerca immobili, filtri, scheda, confronto, account base, pubblicazione, dashboard, host/prenotazioni senza pagamento, messaggi/recensioni, intelligence comparabili, AI regole, SEO/PWA, P0 B&B locale corretto/testato.
- GIALLO: Brevo attivazione env, fonti esterne quota/qualità, inventario OM, database JSON, alternative click, diagnostica storia, i18n dettagli, legal/Search Console/mobile reale/Lighthouse.
- ROSSO: pagamenti reali, OMI ufficiale, SMS/WhatsApp automatico, LLM, channel manager realtime, restore automatico, feed ufficiali Airbnb/Booking/Immobiliare.
