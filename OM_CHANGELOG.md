# OM Changelog

## 2026-12-17 — Master Audit Fix Upgrade (locale, non pubblicato)
Baseline live `ccff94b`. Checkpoint `checkpoint-pre-master-audit-20261217-0857.tgz`.
- B&B: tipi villa/residence/campeggio-glamping aggiunti e allineati ricerca/pubblicazione/API.
- B&B: budget minimo, regione, provincia, paese in UI/API; alternative strutturate a zero risultati.
- Fonti: stato timeout distinto, nota timeout, diagnostica summary soggiorni, endpoint admin protetto `/api/admin/diagnostics`.
- Qualità schede: blocco aggregatori Exa/library, rating con scala e normalizzazione /10, negazioni servizi contrarie.
- Validazione: date reali, max 365 notti, budget/range filtri; filtro paese OM; cache negativa breve empty/filtered; enrichment merge snippet+OG con guard SSRF base.
- Test: nuovo `test-master-audit.js`; `npm test` e `npm run check`; assertion Master360 aggiornate per villa/destinazione.
- Documenti: OM_AUDIT, OM_TEST_REPORT, OM_API_DOCUMENTATION, OM_ENV_SETUP, OM_DEPLOYMENT, OM_KNOWN_ISSUES, OM_ROADMAP.
Nessun push, deploy, pagamento, email o modifica segreti/env in questo blocco.
