# OM Env Setup

Solo nomi e scopo. Valori segreti solo in Render Environment, mai chat/codice/repo.

| Variabile | Scopo | Stato senza |
|---|---|---|
| PORT | porta server Render | default locale |
| SUPABASE_URL, SUPABASE_SERVICE_KEY | store persistente om_store | file/memoria, non adatto utenti reali |
| OM_DATA_FILE | store locale/test | memoria |
| OM_ADMIN_TOKEN | backup/moderazione/diagnostics admin | admin protetti 401 |
| EXA_API_KEY | fonte ricerca principale | missing, fallback |
| BRAVE_API_KEY | fonte ricerca fallback | missing |
| TAVILY_API_KEY | fonte ricerca fallback | missing/quota dichiarata |
| OM_EMAIL_PROVIDER | register/sender/brevo/generic | email non attiva dichiarata |
| OM_EMAIL_API_URL | endpoint Sender/Brevo/generico; per Sender/Brevo può restare vuota e viene usato l'endpoint canonico | email non attiva se provider generico |
| OM_EMAIL_API_KEY | token/chiave invio; per Sender è l'API access token Sender | email non attiva |
| OM_EMAIL_FROM | mittente unico autorizzato; per Sender obbligatoria: `info@omhome.it` | Sender non configurato; altri provider devono coincidere col mittente OM |
| OM_SMTP_HOST, OM_SMTP_PORT | SMTP Register.it; default `authsmtp.securemail.pro`, `465` SSL | default Register |
| OM_SMTP_USER | casella SMTP completa, deve essere `info@omhome.it` | email Register non configurata |
| OM_SMTP_PASSWORD | password casella info@omhome.it, solo Render Environment | email Register non configurata |
| OM_PUBLIC_URL | base link verifica/reset/conferma strutture | default live |
| STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET | predisposizione pagamenti | checkout 501, nessun simulato |

Sender transactional per conferme OM HOME: impostare solo in Render Environment `OM_EMAIL_PROVIDER=sender`, `OM_EMAIL_API_KEY=<API access token Sender>`, `OM_EMAIL_FROM=info@omhome.it`, `OM_PUBLIC_URL=https://omhome.it`; `OM_EMAIL_API_URL` può restare vuota oppure valere `https://api.sender.net/v2/message/send`. Nome mittente codice: `OM HOME`. Non inserire token in chat/codice/repo. Dopo configurazione e deploy verificare `/api/auth/email-status` (`configured=true`, `provider=sender`, `from=info@omhome.it`), opt-in strutture di prova, ricezione conferma, click conferma, disiscrizione e log Sender Transactional.

Brevo resta supportato come provider alternativo. Dopo configurazione verificare `/api/auth/email-status`, registrazione test, blocco pubblicazione non verificato, verifica, reset, contatto.

Register.it SMTP (rotta consigliata mentre Sender è sospeso): impostare solo in Render Environment `OM_EMAIL_PROVIDER=register`, `OM_EMAIL_FROM=info@omhome.it`, `OM_SMTP_USER=info@omhome.it`, `OM_SMTP_PASSWORD=<password casella info@omhome.it>`, `OM_PUBLIC_URL=https://omhome.it`. Host/porta default ufficiali Register.it `authsmtp.securemail.pro:465` SSL; non impostare `OM_SMTP_SECURE=false` in produzione (accettato solo verso 127.0.0.1 nei test). Limiti invio casella inclusa contenuti: adatto a conferme double opt-in e invii singoli autorizzati, non a campagne massive. Dopo salvataggio env e deploy verificare `/api/auth/email-status` (`configured=true`, `provider=register-smtp`, `from=info@omhome.it`), poi un opt-in di prova su indirizzo autorizzato, ricezione, conferma e disiscrizione.


Brevo API HTTPS (rotta definitiva su Render Free, SMTP in uscita bloccato): piano gratuito, mittente/dominio `info@omhome.it`/`omhome.it` verificati in Brevo con SPF/DKIM/DMARC richiesti da Brevo. Impostare solo in Render Environment `OM_EMAIL_PROVIDER=brevo`, `OM_EMAIL_API_KEY=<chiave API Brevo>`, `OM_EMAIL_FROM=info@omhome.it`, `OM_PUBLIC_URL=https://omhome.it`; `OM_EMAIL_API_URL` vuota (endpoint canonico `https://api.brevo.com/v3/smtp/email`, HTTPS 443). Rimuovere/non usare `OM_SMTP_PASSWORD` per questa rotta. Mai chiave in chat/codice/frontend/log. `configured=true` non prova consegna: dopo deploy fare opt-in reale su indirizzo autorizzato, verificare ricezione, link conferma, stato pending→confirmed e revoca; un pending non è contatto marketing.
