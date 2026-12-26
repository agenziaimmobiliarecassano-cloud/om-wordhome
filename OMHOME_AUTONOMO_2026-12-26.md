# OMHOME autonomo mondiale - 2026-12-26

Vincoli: costo 0; nessuna spesa, pagamento, azione legale o cancellazione; Molfetta esclusa; merge/deploy solo con test verdi e rollback pronto.

## Verifiche
- Sito https://omhome.it/ e /en operativi; /api/health ok; robots e sitemap presenti; anteprima Render operativa.
- Search Console sc-domain:omhome.it: 7 clic/3 mesi, 11 pagine indicizzate, 4 non indicizzate, HTTPS 13 valide 0 problemi.
- GA4 G-PE5M4P075T presente in Admin; Brevo account Paolo/info@omhome.it accessibile, email sito configurata via Brevo.
- Facebook OM Home gestibile; Instagram @omhome.official pubblico. TikTok non creato: preparazione sotto, nessuna registrazione senza dati/consenso esplicito.
- /proprietari e /en/owners oggi 404: pagina proprietari privati da aggiungere in anteprima, con hreflang it/en/x-default reciproci e test.
- PR #58 non mergiata: conflitti in index.html e check non verdi. PR #57 anteprima header. Nessun deploy eseguito.

## Fix coda social
- Errore n8n IG esecuzione 209: Segna pubblicato riceveva '=1' per colonna numerica id.
- Backup JSON scaricati prima del fix per workflow Meta gVfQ05Fb7awpk3sm e Instagram cflFXDlmURixfFIK.
- Fix salvato e attivo in entrambi: id = Number(String(content_id).replace(/^=/,'')) senza '=' iniziale.
- Non rieseguito manualmente per evitare duplicati; Gate IG ha anti-duplicato caption e stato PUBBLICATO_FB -> PUBBLICATO_IG.
- Doppioni da monitorare: esecuzioni Posta Register/Gmail ravvicinate; mantenere idempotenza per message-id/stato, mai cancellare workflow.

## Reel quotidiano IG/FB - diritti
- Solo asset propri o licenza verificata/documentata; niente musica/immagini di terzi senza diritti; caption con fonte, CTA omhome.it, UTM gratuiti.
- Formato 9:16, sottotitoli, copertina grafica coerente, controllo anteprima; pubblicazione dalla coda SOCIAL una al giorno.

## TikTok preparazione
- Username proposto omhome.official se disponibile, bio con omhome.it, stesso Reel 9:16 senza watermark, diritti come sopra, calendario gratuito.

## Email Brevo e campagne gratuite
- Automazioni solo opt-in: benvenuto, nuovi annunci per zona, proprietari privati; liste segmentate, disiscrizione, mittente info@omhome.it, nessuna campagna a pagamento.
- Campagne gratuite: SEO locale/mondiale, Reel organici, GBP/social, partnership, newsletter opt-in.

## Backup e ripristino
- Backup: GitHub repo + export JSON n8n + Data Table SOCIAL export periodico; ripristino: import JSON in n8n, ricollegare credenziali salvate, test su copia inattiva, poi attivare.
- Rollback sito: revert commit/PR su GitHub, redeploy Render om-wordhome, verifica /api/health, home IT/EN, sitemap.
