# OM Known Issues

## GIALLO
- Brevo: codice pronto, attivazione chiave/env e test reale da completare nel flusso parallelo.
- Inventario OM: annunci/strutture/agencies possono essere zero finché utenti reali non pubblicano.
- Fonti esterne Exa/Brave/Bing/Tavily: quota, qualità, foto/prezzi/coordinate non garantiti; nessun feed ufficiale partner Airbnb/Booking/Immobiliare.
- Database JSON unico Supabase: non relazionale, conflitti multi-istanza possibili, restore automatico assente.
- Diagnostica: niente storia ricerche/attempts per query; last diagnostics globale; alternative zero non click-applicabili; città vicine non calcolate.
- Prezzi B&B esterni spesso assenti; budget ignoto resta dichiarato; valuta non convertita.
- i18n dettagli/legal parziale, legal da revisionare, Search Console da fare, mobile reale/Lighthouse non verificati in questo blocco.
- CSP assente per inline script/style; XSS mitigato da escape ma da audit continuo.
- live-search.js legacy servito non usato.

## ROSSO
- Pagamenti reali Stripe non attivi; nessun checkout/hold/rimborso automatico.
- OMI ufficiale non integrato.
- SMS, WhatsApp automatico, traduzione automatica, LLM, videochiamata nativa, channel manager realtime non attivi.
- Restore backup automatico non implementato.
