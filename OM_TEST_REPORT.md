# OM Test Report

Data: 2026-12-17 · Locale · Nessuna rete esterna reale nei nuovi test, fonti stub.
Comandi: `npm run check`, `npm test`.

## Suite
| File | Esito |
|---|---:|
| test-account-pubblicazione.js | 61 passati |
| test-brevo.js | 67 passati |
| test-fase1.js | 67 passati |
| test-fase2.js | 82 passati |
| test-fase3-4.js | 65 passati |
| test-fase5.js | 131 passati |
| test-fase6.js | 125 passati |
| test-finale.js | 121 passati |
| test-layout.js | 41 passati |
| test-master-audit.js | 48 passati |
| test-master360.js | 320 passati |
| test-milano-londra.js | 41 passati |
| test-prezzi.js | 44 passati |
| test-priorita7-8.js | 57 passati |
| test-testi-foto.js | 48 passati |
| **Totale** | **1315 passati, 0 falliti** |

## P0 B&B obbligatori
| Prova | Procedura | Atteso | Ottenuto | Esito |
|---|---|---|---|---|
| Roma/Bari/Molfetta/Bisceglie/Londra | searchStays stub scheda valida | risultati + diagnostics | risultati esterni stub | VERDE locale |
| Senza date | Roma stub prezzo notte | totale null dichiarato | totale null | VERDE |
| Date+ospiti | 2 notti, 2 adulti+1 bambino | totale stimato dichiarato | 200 stimato | VERDE |
| Budget | min80 max120, prezzi 50/100 | solo 100 | solo 100 | VERDE |
| Zero | fonte stub vuota, filtri attivi | alternative, nessun inventato | alternatives >=4 | VERDE |
| Fonte indisponibile | chiavi assenti + Bing timeout stub | missing/timeout distinti | missing/timeout | VERDE |
| Admin diagnostics | HTTP locale senza/con token | 401/200 senza segreto | 401/200 | VERDE |
| Live nuove modifiche | non pubblicato | non dichiarare live | non verificato live | GIALLO |
| Android/iPhone/tablet/desktop reali | dispositivo/browser reale | responsive | non eseguito in questo blocco | GIALLO |
| Pagamenti test Stripe | credenziali test assenti | non simulare | non eseguibile | ROSSO/GIALLO |
