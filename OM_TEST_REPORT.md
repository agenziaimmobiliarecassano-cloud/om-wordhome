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

## Live test reale commit e5bff97 — 2026-12-17
Server pubblico https://om-wordhome.onrender.com, nessuna stub nelle prove live.
Health: HTTP 200, ok true, persistent true, Supabase configurato, email Brevo configurata, Stripe non attivo; fonti: Exa ok HTTP 200, Brave missing, Tavily unknown in health. Commit non esposto da health: e5bff97 confermato da deploy Render precedente, non dall'endpoint.

### /api/stays matrice reale
Parametri date: 2026-12-24/26, 2 adulti; budget max 100; tipi bnb/appartamento. Tutte HTTP 200, OM 0 in ogni prova, esterni = totale, fonte interrogata Exa ok; portali nelle schede variano per città. Duplicati titolo/URL esatti rilevati dal client: 0, ma duplicati semantici reali trovati sotto.

| Città | Senza date | Date+2 adulti | Budget≤100 | Tipo B&B | Tipo appartamento | Con prezzo nelle 5 prove |
|---|---:|---:|---:|---:|---:|---:|
| Molfetta | 26 | 26 | 26 | 18 | 28 | 0 |
| Bisceglie | 29 | 29 | 29 | 21 | 22 | 4 conteggi-prova |
| Bari | 21 | 21 | 21 | 26 | 19 | 17 conteggi-prova |
| Roma | 14 | 14 | 14 | 17 | 21 | 0 |
| Milano | 22 | 22 | 22 | 24 | 26 | 0 |
| Londra | 14 | 14 | 14 | 18 | 9 | 4 conteggi-prova |
Tempi risposta matrice: 1.446–4.971 ms. Ricerca zero con città inesistente Zzxqvville+campeggio+budget1: HTTP 200 ma 12 risultati di altri luoghi = FALLITA prima della correzione locale.

### Account live API, account test temporaneo eliminato
Registrazione 201 emailVerified false emailDelivery sent true; /api/me 200; dashboard 200; forgot 200 emailConfigured true; logout 200; /api/me dopo logout 401; login 200; eliminazione account test 200; login dopo eliminazione 401. Verifica email reale non completata perché account test example.com non riceve posta; invio Brevo dichiarato sent dal server. Browser/mobile reale e iPhone non eseguiti dal subagent: da verificare dal parent/browser dopo deploy.

### Errori live trovati e correzioni locali non ancora pubblicate
- Budget/tipo non stretti: prezzo/tipo ignoti mantenuti. Correzione: con budget o tipo selezionati, ignoto escluso.
- Città inesistente restituiva schede altri luoghi. Correzione: serve prova città/zona specifica in titolo/descrizione/URL.
- Categorie: Elenco B&B provincia Roma e Visit Molfetta. Correzione: esclusi elenco/provincia/turismo/strutture.asp.
- Duplicati semantici Rosa Termini, Atupertu, Samarelle, Mulino di Amleto. Correzione: ID canonico Airbnb/Vrbo + titolo core ripulito, doppia chiave dedupe.
- Mobile: barra taglia titolo, etichette coperte focus, Assistente copre contenuti, Pubblica B&B coperto. Correzione CSS scroll-padding, label/input layer, padding-bottom, Assistente nascosto con modale aperta.
- Prezzi esterni quasi assenti restano limite fonte: nessun prezzo inventato.

### Test locali dopo correzioni
npm run check OK. npm test: 1.348 passati, 0 falliti, 17 file. Nuovo test-live-fix.js 9/9. Aggiornati test-fase5.js 129 e test-master360.js 318 per regola strict/prova città.
Delta locale da pubblicare vs e5bff97: index.html, server.js, test-fase5.js, test-master360.js, test-live-fix.js, OM_TEST_REPORT.md. Nessun push/deploy in questo blocco: collaudo live post-correzione ancora da eseguire dopo pubblicazione.

## Collaudo live post-deploy commit a0f279e — 2026-12-17
Server pubblico https://om-wordhome.onrender.com, richieste reali a `/api/health` e `/api/stays`, nessuna stub. Il commit non è esposto da `/api/health`: a0f279e è il commit indicato come deployato dal parent, non verificabile dall'endpoint health.
Health: HTTP 200, `ok:true`, persistent true, Supabase configurato, utenti 2, annunci OM 0, prenotazioni 0, messaggi 0, email Brevo configurata, Stripe non attivo/configurazione mancante. In health iniziale: Brave missing, Exa/Tavily unknown; nelle risposte stays Exa risulta ok HTTP 200.

### Matrice /api/stays post-deploy
Parametri comuni: 2 adulti, 0 bambini. Date 2026-12-24/26 dove indicate; budget max 100/notte; tipi `bnb` e `appartamento`. Tutte le 30 prove HTTP 200, OM 0 in ogni prova, esterni = totale. Tempi risposta 1.096–3.114 ms. Fonte interrogata nelle 30 prove: Exa ok HTTP 200, raw 50 per città italiane e 40 per Londra; portali nelle schede variano (Airbnb, Booking, Vrbo, bed-and-breakfast.it/eu, Kayak, HotelsCombined, Stayitalish, Guesthouse.travel, Hotelsud, Barirooms).

| Città | Senza date | Date+2 adulti | Budget≤100 | Tipo B&B | Tipo appartamento | Con prezzo nelle 5 prove |
|---|---:|---:|---:|---:|---:|---:|
| Molfetta | 24 | 24 | 0 | 8 | 24 | 0 |
| Bisceglie | 29 | 29 | 1 | 17 | 13 | 4 conteggi-prova |
| Bari | 21 | 21 | 5 | 24 | 11 | 17 conteggi-prova |
| Roma | 12 | 12 | 0 | 12 | 15 | 0 |
| Milano | 22 | 22 | 0 | 22 | 23 | 0 |
| Londra | 14 | 14 | 0 | 14 | 7 | 3 conteggi-prova |

Esiti controlli post-deploy:
- Budget stretto: nessun risultato con prezzo ignoto o >100 nelle prove budget; Molfetta/Roma/Milano/Londra zero con 3 alternative, Bisceglie 1, Bari 5.
- Tipo stretto: nessun risultato con `stayType` diverso dal tipo richiesto nelle prove B&B/appartamento.
- Duplicati nelle schede restituite: 0 titoli esatti duplicati, 0 URL canonici duplicati, 0 core-titolo semantici duplicati con euristica locale del collaudo.
- Categorie: 0 titoli categoria/elenco rilevati con pattern elenco/provincia/turismo/strutture.asp/Visit nelle 30 prove; in particolare non ricomparsi Elenco B&B provincia Roma né Visit Molfetta.
- Città inesistente: `Zzxqvville`, date 2026-12-24/26, 2 adulti, tipo campeggio, budget max 1: HTTP 200, 0 risultati, 0 OM, 0 esterni, 4 alternative, 1.380 ms. Fonti: Exa filtered-zero HTTP 200 raw40 kept0, Brave missing, Bing filtered-zero HTTP 200 raw37 kept0, Tavily quota HTTP 432. Correzione città inesistente verificata live.
- Prezzi esterni restano limite fonte: 24 conteggi-prova con prezzo su 440 risultati-prova; nessun prezzo/disponibilità inventato.
- Diagnostica residua da correggere: `diagnostics.duplicatesRemoved` è calcolato come schede arricchite meno schede finali, quindi nelle prove budget/tipo include anche esclusioni da filtro stretto e non solo duplicati rimossi. Non altera i risultati, ma l'etichetta diagnostica è fuorviante.
- Inventario OM resta 0: ricerca interna/prenotazione OM non collaudabile con strutture reali finché nessun host pubblica.
- Dopo aggiornamento report: `npm run check` OK, `npm test` 1.348 passati, 0 falliti, 17 file. Nessun push in questo blocco.

## Correzioni difetti mobile live a0f279e/3e670d7 — 2026-12-17
Correzioni locali, nessun push/deploy in questo blocco; verifica visiva live da ripetere dopo pubblicazione.
- Assistente: contenimento entro viewport con safe-area, pannello mobile `calc(100vw - 20px)`, pulsante/pannello senza sporgenza destra, padding inferiore pagina, X esplicita 44px, `aria-expanded`, Esc e chiusura seguendo link interni.
- Etichette lunghe/focus: label e pulsanti modali/tab vanno a capo; focus interno (`outline-offset:-3px`) nei controlli che potevano essere tagliati da contenitori con overflow.
- Campi account: bordo, sfondo, altezza e focus coerenti; “Mostra/Nascondi” password posizionato dentro il campo a destra, non sotto l'input.
- Area personale: icona SVG inline in entrambe le modali, senza dipendenza dall'emoji.
- Lingua: su schermi ≤700px il selettore mostra solo il codice (IT/EN/…), su schermi più larghi il nome intero; aggiornamento al resize.
- Testo schede: preposizione incollata a città nota corretta (`aMolfetta` → `a Molfetta`, `inMilano` → `in Milano`), senza spezzare nomi propri non riconosciuti.
- Test mirati: `test-layout.js` 66/66, `test-live-fix.js` 12/12. `npm run check` OK. `npm test`: 1.361 passati, 0 falliti, 17 file.
- Delta locale da pubblicare: `index.html`, `om-app.js`, `server.js`, `test-layout.js`, `test-live-fix.js`, `OM_TEST_REPORT.md`.
