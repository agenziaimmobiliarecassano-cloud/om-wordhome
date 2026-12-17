# OM — Rapporto MASTER360 (Priorità 7-8: intelligence / AI / SEO / architettura / design)

Data: 2026-12-17 · Ambiente: locale `~/workspace/om/om-wordhome` · **Nessun push, nessun deploy in questo blocco.**
Baseline test prima del blocco: **1162 passati**. Dopo: **1219 passati, 0 falliti** (57 nuovi in `test-priorita7-8.js`).

## 1. Funzioni esistenti (già presenti, verificate nel codice)
- Ricerca immobili multi-fonte con filtri, annunci OM, soggiorni/B&B, account/verifica email/reset, pubblicazione, messaggi, visite a distanza, valutazione da comparabili, mutuo/costi, assistente a regole multilingua (IT/EN/ES/FR/DE/PT), PWA, pagine `/citta/*` e `/annuncio/*`, sitemap dinamica base, Stripe predisposto non attivo, email Brevo predisposta.
- Investimenti: scenari prudente/medio/ottimistico già presenti in forma base (rendimento netto con spese e sfitto).
- AI: parsing filtri da frase, spiegazione match, glossario, intent multipli.
- Store: persistenza Supabase (`om_store`) o file locale, fail-closed se database configurato ma non caricato.

## 2. Funzioni corrette in questo blocco
- **AI parsing**: «Barcellona mare 250k 2 camere» ora capisce città/paese (Barcellona/Spagna), budget **250.000** (prima 0: importo nudo con `k` non riconosciuto), 2 vani, caratteristica vista mare (prima «mare» da solo ignorato). Anche budget nudo `250.000` riconosciuto.
- **Investimenti**: scenari ora coerenti e dichiarati (prudente: affitto −15%, sfitto +5pt, spese +5pt, rivalutazione −2pt; ottimistico speculare), con `assumptions` esplicite per scenario.
- **Store save**: prima scritture potenzialmente sovrapposte (flag `saving/saveAgain` solo per Supabase, file scritto diretto); ora coda serializzata unica + scrittura file atomica (tmp+rename).
- **Sitemap**: prima solo `<loc>` senza date e URL annuncio con id nudo; ora `lastmod` e slug leggibile.
- **Pagine città**: prima 7 città fisse senza conteggi; ora inventario reale OM (vedi §3), città con 0 annunci OM dichiarate onestamente.
- Test preesistente aggiornato (1 assert in `test-fase5.js`): la sitemap è ora dinamica da inventario, l'assert verifica la città base in `BASE_CITIES`; il comportamento HTTP è coperto dai nuovi test.

## 3. Funzioni nuove
### Investimenti / intelligence
- Imposte come **input dichiarato** (`taxPct`, campo UI «Imposte % sul netto»): cashflow netto = affitto − sfitto − spese − imposte; `roiPct`, `cashflowMonthly`, `totalReturnPct`, payback, `taxBasis` che dichiara che OM non applica aliquote proprie (cedolare/IRPEF/IMU da verificare con commercialista).
- **Opportunità scoring** (`AI.opportunityScores`, UI «🎯 Opportunità dai comparabili reali», `GET /api/opportunities?city=`): punteggio 0-100 da sconto prezzo ed €/mq (peso maggiore) rispetto alle **mediane dei comparabili reali** della ricerca, solo valuta dominante, minimo 3 comparabili altrimenti errore onesto. `basis` dichiara n. comparabili, mediane e **OMI non integrato, mai inventato**.
### AI
- **Confronto risultati top** (`AI.compareTop`, `GET /api/ai-compare?q=`): prime 3 schede con criteri corrispondenti/contrari/**da verificare** (dato non scritto mai presentato come presente); mostrato in UI dopo la ricerca AI.
- **Alternative se zero risultati** (`AI.zeroAlternatives`): allarga budget +10%/+20%, vani −1, rimuovi filtro caratteristiche stretto, allarga zona, rimuovi tipo — modifiche **dichiarate**, applicate solo dall'utente; mostrate in UI e restituite da `/api/ai-parse`.
- **Memoria dialogo semplice di sessione** (`AI.mergeDialogue` + `sessionStorage` UI): i filtri precedenti vengono ereditati, le correzioni («invece massimo 250k», «togli il balcone», nuova città) applicate e riportate in `memory.inherited/changed`. Server stateless: il client rimanda `prev` (max 2000 char).
- Multilingua assistente già esistente, invariata.
### SEO
- Sitemap dinamica con **`<lastmod>`** (annunci: `updatedAt/publishedAt`; città: ultimo aggiornamento inventario), slug annuncio leggibile.
- **Slug annuncio** `titolo-città-id` canonico; vecchio `/annuncio/<id>` → **301** allo slug; canonical e JSON-LD aggiornati.
- **Breadcrumb** visibile + schema `BreadcrumbList` su annuncio e città.
- **Pagine città da inventario OM reale**: qualsiasi città con annunci OM live ha la sua pagina, con conteggi reali (vendita/affitto/soggiorni), prezzo mediano vendita OM con base dichiarata (non OMI), elenco annunci linkati; città base senza annunci OM dichiarate a 0.
- **Internal linking**: annuncio → pagina città + simili con slug; città → annunci + altre città con conteggi.
### Architettura
- **Store**: coda save serializzata con debounce coalescente, `store._v` incrementale, **optimistic check** Supabase (PATCH condizionata a `data->>_v = baseVersion`; in caso di conflitto nessuna sovrascrittura silenziosa: log strutturato + conflitto esposto in health; riga legacy senza `_v` gestita con prima scrittura upsert). `flushSave()` per attese deterministiche.
- **Backup export admin** `GET /api/admin/backup` (header `x-om-admin` = `OM_ADMIN_TOKEN`): JSON scaricabile con checksum SHA-256, conteggi, versione store; sessioni escluse; contiene hash password (mai in chiaro) — da conservare in luogo sicuro.
- **Log strutturati** JSON (`logStructured`): eventi store/API/backup con scrub automatico di chiavi token/password/secret/auth; ring buffer ultimi 100.
- **Health diagnostics** `GET /api/health`: stato fonti (Tavily/Brave/Exa: state/http/data), email (configured/provider/from), Stripe (active/configured/missing per nome), store (versione, coda, persistenza, ultimo save/errore/conflitto, conteggi), uptime. **Nessun segreto esposto.**
### Design / mobile / i18n
- Target touch statici: `button,input,select,textarea{min-height:44px}` (+ chips/toolbar).
- Immagini responsive: varianti generate `hero-om-480/768/1200.jpg`, `city-*-480.jpg`; hero con `image-set` + preload `imagesrcset`; città/tile con `srcset/sizes`; varianti servite dalla whitelist statica.
- i18n nuove UI: etichette principali in **EN** nel dizionario; altre lingue **fallback italiano dichiarato** in UI («New investment/AI tools: English labels available; other languages fall back to Italian until translated»).

## 4. Funzioni mancanti / non attive (dichiarate, non simulate)
- Dati **OMI** non integrati (serve fonte/licenza): valutazioni e opportunità solo da comparabili reali.
- Pagamenti **Stripe** non attivi (checkout risponde 501 dichiarato), SMS non attivo, traduzione automatica annunci non attiva, videochiamata nativa non presente (link esterno inserzionista).
- Email reale dipende da configurazione Brevo su Render (vedi §8): senza chiavi, fallback onesto.
- Restore automatico da backup: export presente, import/restore **non** implementato (operazione da fare a mano con verifica).
- i18n completa delle nuove UI oltre EN: fallback IT dichiarato.
- Scoring opportunità su storico prezzi/tempo sul mercato: non disponibile dalle fonti attuali, non inventato.

## 5. API (nuove/modificate in questo blocco)
| Endpoint | Metodo | Note |
|---|---|---|
| `/api/investment?price&rent&costs&vacancy&tax&years&initial&appreciation` | GET | +`tax`, scenari con assumptions, ROI/cashflow |
| `/api/opportunities?city&country&mode` | GET | scoring da comparabili reali + basis; 400 senza città |
| `/api/ai-compare?q=` | GET | confronto top 3 + opportunità + alternative se zero |
| `/api/ai-parse?q&prev=` | GET | +memoria dialogo, +alternative zero |
| `/api/assistant?q&prev=` | GET | +memoria dialogo sui filtri |
| `/api/health` | GET | diagnostics sources/email/stripe/store senza segreti |
| `/api/admin/backup` | GET | solo `x-om-admin`; JSON download con checksum |
| `/sitemap.xml` | GET | lastmod + slug |
| `/annuncio/<slug-id>` · `/annuncio/<id>` | GET | canonico slug; id nudo → 301 |
| `/citta/<slug>` | GET | inventario reale OM, breadcrumb, internal linking |

## 6. Database
- Nessuna nuova tabella: store JSON unico (`om_store` Supabase o `OM_DATA_FILE`), nuovo campo `_v` (versione ottimistica) dentro lo store; compatibile con store legacy senza `_v`.
- Backup: export JSON completo meno sessioni, con checksum; nessun dato nuovo raccolto in questo blocco.

## 7. Test
- Nuovo `test-priorita7-8.js`: **57 test** unit + HTTP locale (server spawnato, chiavi fonti vuote, nessuna rete esterna).
- Regressione completa: **1219 passati, 0 falliti** (baseline 1162 + 57). Dettaglio per file: account 61, brevo 67, fase1 67, fase2 82, fase3-4 65, fase5 131, fase6 125, finale 121, layout 41, master360 313, prezzi 44, priorita7-8 57, testi-foto 45.
- `node --check` su tutti i `.js`: ok.

### Test obbligatori
| Verifica | Esito |
|---|---|
| Scenari prudente/medio/ottimistico ordinati e dichiarati | ✅ Superato |
| ROI/cashflow netto con spese, sfitto, imposte input | ✅ Superato |
| Opportunità da comparabili reali con basis, no OMI | ✅ Superato (unit; live con fonti reali: non verificabile in locale senza chiavi) |
| Parsing «Barcellona mare 250k 2 camere» | ✅ Superato (unit + HTTP) |
| Confronto risultati top | ✅ Superato (unit; HTTP endpoint non esercitato con fonti reali) |
| Alternative se zero (budget/zona dichiarati) | ✅ Superato |
| Memoria dialogo sessione | ✅ Superato (unit + HTTP `prev`) |
| Sitemap lastmod + slug | ✅ Superato (unit + HTTP) |
| Breadcrumb schema annuncio/città | ✅ Superato (HTTP) |
| Pagine città da inventario reale con conteggi | ✅ Superato (HTTP, inventario di test) |
| Redirect id → slug 301 | ✅ Superato (HTTP) |
| Internal linking città/annunci | ✅ Superato (HTTP) |
| Store save queue serializzata + version | ✅ Superato (unit/locale) |
| Optimistic check Supabase reale | ⚠️ Non verificabile in locale (nessun Supabase di test; logica coperta da revisione, conflitto loggato) |
| Backup export admin JSON + auth | ✅ Superato (HTTP 401 senza token, 200 con token) |
| Log strutturati senza segreti | ✅ Superato |
| Health diagnostics sources/email/stripe senza segreti | ✅ Superato (HTTP) |
| Target touch 44px / srcset hero-città | ✅ Superato (verifica statica + HTTP variante) |
| Resa visiva mobile reale (browser/dispositivo) | ⚠️ Non verificabile da questo ambiente |
| i18n nuove UI EN + fallback dichiarato | ✅ Superato (statico) |
| Regressioni suite esistenti | ✅ Superato (1219/1219) |
| Deploy/live Render, Search Console, email/Stripe reali | ⚠️ Non verificabile (nessun push in questo blocco) |
| Test falliti | Nessuno (0) |

## 8. Configurazione (nomi, mai valori)
- Già previste: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `OM_DATA_FILE`, `OM_ADMIN_TOKEN`, `OM_EMAIL_PROVIDER/OM_EMAIL_API_URL/OM_EMAIL_API_KEY/OM_EMAIL_FROM`, `TAVILY_API_KEY`, `BRAVE_API_KEY`, `EXA_API_KEY`, `STRIPE_SECRET_KEY/STRIPE_PUBLISHABLE_KEY/STRIPE_WEBHOOK_SECRET`, `PORT`.
- Nessuna nuova variabile introdotta in questo blocco. `/api/health` mostra cosa manca senza esporre valori.

## 9. Problemi / rischi noti
- **Working tree con modifiche preesistenti non committate** (fasi precedenti: `om-app.js`, `robots.txt`, `sitemap.xml` statico, immagini, test): questo blocco non ha fatto commit/push; prima del deploy va rivisto l'intero diff.
- Optimistic check: con più istanze Render simultanee il conflitto blocca la sovrascrittura e va risolto a mano (log `store-save-conflict` + health); scelta prudente, da monitorare al primo deploy.
- `/api/opportunities` e `/api/ai-compare` innescano una ricerca esterna completa: latenza e consumo quota fonti come la ricerca normale (cache esistente riusata).
- Memoria dialogo: solo sessione browser (`sessionStorage`), niente persistenza server — voluto per privacy/semplicità.
- Slug: titoli molto lunghi troncati a 60 char + id univoco; cambio titolo cambia slug (il vecchio slug con id valido redirige comunque al nuovo canonico).
- Backup contiene dati personali e hash password: trattarlo come documento sensibile; restore non automatizzato.
- Varianti immagini generate dai JPG attuali (qualità 78): se Paolo sostituisce le foto, rigenerare le varianti.
