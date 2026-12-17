# OM Master Assoluto staging — backup e rollback (2026-12-17)

## Stato
- Solo staging locale: `~/workspace/om/master-assoluto-staging/`
- Produzione NON toccata: nessun push, deploy, DB reale, social, email, account.
- Sorgente: `~/workspace/om/lancio-zero-euro-staging/seo/` (live SEO 7a49708 dichiarato dal task).

## Backup
- Archivio sorgente integrale: `~/workspace/om/master-assoluto-source-backup.tgz`
  (81 voci tar), hash in `MASTER-ASSOLUTO-BACKUP-SHA256.txt` (verificato OK).
- Hash SHA-256 dei singoli file sorgente: `MASTER-ASSOLUTO-SOURCE-SHA256.txt` (80 file).

## Rollback
1. Prima di un eventuale deploy: basta non pubblicare. Cancellare
   `~/workspace/om/master-assoluto-staging/` non ha effetti su produzione.
2. Se in futuro questi file fossero pubblicati: ripristinare dall'archivio
   `master-assoluto-source-backup.tgz` (o dal commit live precedente) i 5 file
   modificati (`index.html`, `server.js`, `app.js`, `om-app.js`, `macro13.js`)
   e rimuovere i 4 nuovi (`master-assoluto-core.js`, `master-assoluto.js`,
   `master-assoluto.css`, `test-master-assoluto.js`).
3. Dati: nessuna migrazione. I nuovi campi annuncio opzionali
   (`region`, `province`, `heating`, `saleType`, `auctionDate`) sono additivi;
   il codice precedente li ignora. Nessun rollback dati necessario.
