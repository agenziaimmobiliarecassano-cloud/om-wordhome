# OMHOME.IT — Report SEO internazionale e release 2026-12-22

STATO: RELEASE PREPARATA SU BRANCH release/seo-omhome-20261222 — NON DEPLOYATA. Deploy produzione solo dopo autorizzazione esplicita di Paolo (merge in main / Render). Budget 0: nessun invio, spesa, DNS, WhatsApp, candidatura.

## Audit live (pre-release)
- PASS robots.txt: allow /, disallow /api/ /admin, sitemap dichiarata
- PASS sitemap.xml: home, /en /fr /de /es, sezioni, citta IT
- PASS /en: title e contenuti EN, marchio OMHOME.IT
- FAIL refuso duplicazione marchio in server.js (corretto in release, test regressione)
- FAIL planimetria TEST: link data: apriva about:blank (corretto: overlay in pagina)
- PASS foto TEST Verona: galleria 1/1
- PASS social ufficiali live: Instagram/TikTok omhome.official, Facebook id 61597810350794 (aggiunti anche in index no-JS/SEO)
- PASS ricerca vendita/affitto Verona e STAY/B&B (form e risultati)
- PASS Pubblica (bozza, nessun invio), Prenota B&B, Investi, Valutazione, Mutuo (form/calcoli, nessun invio)
- PASS area account loggata Test; Crea account/Accedi da sloggato NON ritestato per non perdere sessione
- PASS mobile 540px: header, tab, form leggibili

## Correzioni in release
- Marchio unico OMHOME.IT title/OG/schema/eyebrow; normalizzazione varianti duplicate in tutti i sorgenti
- SEO intl index: canonical, hreflang it/en/fr/de/es/x-default, og:type/site_name/url/locale+alternate, twitter:card, robots max-image-preview
- Social ufficiali in index
- Planimetria overlay accessibile (dialog, Esc, chiudi)
- Cache-bust om-app.js?v=20261222seo
- Test: tests/test_brand_planimetria_seo.py

## Manca / rischi
- Sitemap: alternates hreflang per URL citta e lastmod da valutare in server.js (non forzati in questa release per non rompere generazione dinamica)
- Pagine citta: verificare contenuti unici/meta per lingua prima di indicizzazione spinta
- Email transazionali, pagamenti B&B, credenziali social/API: sospesi budget0
- Dopo autorizzazione Paolo: merge branch in main, deploy Render, verifica live planimetria/marchio/hreflang

- Deduplica SEO: canonical unico verificato, blocco duplicato rimosso se presente, pycache rimosso
