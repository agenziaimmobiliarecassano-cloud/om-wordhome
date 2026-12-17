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
| OM_EMAIL_PROVIDER | brevo/generic | email non attiva dichiarata |
| OM_EMAIL_API_URL | endpoint Brevo/generico | email non attiva |
| OM_EMAIL_API_KEY | chiave invio | email non attiva |
| OM_EMAIL_FROM | mittente unico autorizzato | deve coincidere col mittente OM |
| OM_PUBLIC_URL | base link verifica/reset | default live |
| STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET | predisposizione pagamenti | checkout 501, nessun simulato |

Brevo in attivazione parallela: non toccare valori in questo blocco. Dopo configurazione verificare `/api/auth/email-status`, registrazione test, blocco pubblicazione non verificato, verifica, reset, contatto.
