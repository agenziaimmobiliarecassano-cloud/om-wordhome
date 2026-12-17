# OM Deployment

Stato questo blocco: locale soltanto, nessun push/deploy.
Repo: `agenziaimmobiliarecassano-cloud/om-wordhome`, branch main. Live: `https://om-wordhome.onrender.com`, Render service om-wordhome.

## Procedura rilascio approvata
1. Checkpoint tarball + SHA-256.
2. `npm run check` e `npm test` verdi.
3. Delta file vs live dichiarato; working tree locale ha HEAD vecchio, non usare git diff grezzo come delta.
4. Upload/push solo file delta su main con commit chiaro.
5. Render Manual Deploy latest commit, nessuna modifica piano/pagamenti; env solo se autorizzata e senza valori in chat.
6. Collaudo live: home/hero, immobili Molfetta/Roma/Milano/Londra, B&B Molfetta/Roma date/ospiti/budget/zero, scheda, account modali, health/diagnostics senza segreti.
7. Se regressione: ripristina checkpoint o commit precedente, redeploy, ricollaudo.

## Ripristino checkpoint audit
Checkpoint: `~/workspace/om/checkpoints/checkpoint-pre-master-audit-20261217-0857.tgz`, SHA-256 in OM_AUDIT.md. Estrarre in cartella separata, verificare, poi pubblicare file necessari. Non sovrascrivere dati Supabase con restore codice.
