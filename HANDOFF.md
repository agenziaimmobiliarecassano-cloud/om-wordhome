# OM — Handoff tecnico

OM — si pronuncia "home". Portale immobiliare online: compra, affitta, pubblica, prenota B&B, investi, valutazione, mutuo. Ricerca mondiale con schede dentro OM e fonte/link originale.

- Sito live: https://om-wordhome.onrender.com/
- Repository: https://github.com/agenziaimmobiliarecassano-cloud/om-wordhome (pubblico, branch `main`)
- Host: Render gratuito, Web Service Node `om-wordhome`, deploy manuale da `main`
- Email operativa: agenziaimmobiliarecassano@gmail.com

> Repository pubblico: **mai** password, chiavi API, valori di variabili d'ambiente o numeri privati nei file. Le chiavi stanno solo nelle variabili d'ambiente di Render.

## Struttura

| File | Ruolo |
|---|---|
| `server.js` | Server Node (zero dipendenze): API ricerca/valutazione, filtri rigorosi vani/mq/budget, fonti Exa/Tavily, sanità prezzi/mq, pagine annuncio SEO, sitemap dinamica |
| `app.js` | Account/ruoli, annunci, prenotazioni B&B, preferiti, notifiche match, messaggi, recensioni, moderazione, persistenza Supabase |
| `index.html` | Home e interfaccia: tab Compra/Affitta/Pubblica/Prenota B&B/Investi/Valutazione OM/Mutuo, pannelli senza sezioni duplicate, multilingua UI |
| `om-app.js` | Area personale, scheda Pubblica, bozze su dispositivo |
| `ai.js` | Ricerca/assistente AI a regole gratuite (dichiarata, non LLM) |
| `live-search.js` | Supporto ricerca live |
| `package.json` | Node >= 20, `npm start` |
| `paolo.jpg` | Foto del titolare (solo sezione info/titolare, mai in home) |
| `robots.txt`, `sitemap.xml` | SEO |

## Avvio locale

```bash
npm start
# poi apri http://localhost:3000 (o la porta indicata da PORT)
```

Senza variabili d'ambiente la ricerca esterna risponde zero in modo onesto; account e annunci locali funzionano. Non inserire chiavi nei file per i test: usare variabili d'ambiente locali non committate.

## Variabili d'ambiente (solo nomi)

- `EXA_API_KEY` — fonte ricerca attiva (account gratuito, nessuna carta)
- `TAVILY_API_KEY` — fonte storica, crediti esauriti all'ultima verifica
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` — persistenza gratuita (progetto om-wordhome, eu-west-1, tabella `public.om_store`)
- `BRAVE_API_KEY` — prevista dal codice, non impostata (Brave richiede carta)
- `OM_ADMIN_TOKEN` — moderazione admin, se impostata su Render
- `OM_DATA_FILE`, `PORT` — tecniche

## Deploy

1. Modifica i file e testa in locale.
2. Commit e push su GitHub, branch `main`.
3. Render dashboard → servizio `om-wordhome` → Manual Deploy → Deploy latest commit.
4. Attendi stato Live.
5. Testa su https://om-wordhome.onrender.com/ : ricerca città con conteggi, filtri vani/mq, B&B con date, tab e pulsanti account. Dichiara solo ciò che hai verificato live.

Ultimo commit noto funzionante al 17/12/2026: `bce983a` (HANDOFF.md, deploy Render Live stesso commit); precedente `e5f9cf9` menu Pubblica.

## Regole di prodotto (non regredire)

- Brand OM, logo integrato, solo rosso `#D90429`, bianco/grigio chiaro/nero, font Lexend, mobile first.
- Niente lauree, niente indirizzo fisico, numero privato mai visibile (nemmeno negli href), richieste a OM, titolare non "unico referente", foto una sola volta in sezione info.
- **Pubblica, non Vendi.** Nessuna sezione duplicata se esiste tab/pannello.
- Risultati sotto la barra con loading; solo annunci singoli reali della città richiesta; niente pagine categoria/lista/prezzi; filtri vani/mq/budget rigorosi; foto/prezzo/fonte/link originale quando disponibili, mai inventati.
- Valutazione min/reale/max da comparabili di zona; dati OMI ufficiali non ancora integrati: dichiararlo, non fingere.
- Tutto gratuito finché il titolare non autorizza spese; nessuna carta senza autorizzazione.
- Email operativa agenziaimmobiliarecassano@gmail.com; om.wordhome@gmail.com è bloccata, non usarla per nuove registrazioni.

## Problemi aperti prioritari

1. Crea account / Accedi segnalati non funzionanti sul telefono del titolare: riprodurre e correggere prima di tutto, con sua conferma.
2. Email automatiche (verifica/reset/alert) da attivare con SMTP gratuito.
3. Prezzi B&B numerici in scheda e pagamenti B&B non attivi.
4. Foto/prezzi esterni parziali; valutazione debole senza OMI/comparabili sufficienti.
5. Google Business da verificare, Search Console per il dominio Render da creare, TikTok non creato, link social da aggiornare a Render.

## Endpoint principali

`/api/health`, `/api/search`, `/api/stays`, `/api/zones`, `/api/ai-parse`,
`/api/assistant`, `/api/mortgage`, `/api/costs`, `/api/investment`,
`/api/auth/register|login|logout`, `/api/me`, `/api/me/password`,
`/api/me/export`, `/api/listings`, `/api/my/listings`, `/api/favorites`,
`/api/search-profiles`, `/api/notifications`, `/api/bookings`,
`/api/service-requests`, `/api/messages`, `/api/reviews`, `/api/agencies`,
`/api/admin/moderation`, pagina pubblica `/annuncio/:id`.

## Note operative

- Ricerca Exa compra/affitta: 6 query × 12, cache 6 ore; B&B 4 × 10.
  Risparmiare crediti gratuiti: riusare cache, test essenziali, dichiarare
  fonte esaurita invece di zero nudo.
- Filtri vani/mq/budget rigorosi: violazione nota esclusa, dato ignoto
  dichiarato. Anti-categoria/progetto/campagna, sanità prezzi/mq per valuta,
  foto solo se esposte dalla fonte, mai inventate.
- Account: scrypt, ruoli, export/cancellazione GDPR; verifica email e reset
  via email non attivi senza SMTP gratuito approvato. Login Google assente.
- B&B: prenotazioni OM con conferma host e anti-doppia, recensioni verificate,
  messaggi interni, iCal export host; pagamenti e prezzi dinamici non attivi.
- AI a regole dichiarata, non LLM. Mappa pin/link OSM, non Leaflet completa.
- Persistenza Supabase JSONB unico + media base64: ok lancio, non scala.
- Prima di ogni fase: audit, preservare ciò che funziona, commit separato,
  deploy manuale, test live con conteggi, rapporto fatto/parziale/manca.
- Se deploy rompe: redeploy commit precedente funzionante da GitHub.
  Se Exa finisce: dichiararlo, ridurre query/cache, nessuna carta senza
  autorizzazione del titolare. Se un segreto finisce nel repo pubblico,
  considerarlo compromesso e ruotarlo dai pannelli ufficiali.
