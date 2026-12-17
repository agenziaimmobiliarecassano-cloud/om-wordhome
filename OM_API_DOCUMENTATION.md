# OM API Documentation

Base live: `https://om-wordhome.onrender.com` · JSON · Auth utente: `Authorization: Bearer <token>` · Admin: header `x-om-admin`.
Mai esporre chiavi nelle risposte.

## Ricerca e intelligence
- `GET /api/search` immobili OM+esterni, filtri prezzo/mq/vani/bagni/piano/classe/stato/arredato/data/publisher/keyword, sort, limit/offset, diagnostics fonti.
- `GET /api/stays` soggiorni OM+esterni. Parametri: city, region, province, country, type, checkIn, checkOut, adults, children, guests, budgetMin, budgetMax, bedroomsMin, ratingMin, distanceMaxKm, amenities, pets, freeCancellation, accessibility, sort. Risposta: results, omCount, externalCount, diagnostics.summary/sources, filterStats, alternatives se zero, portalLinks, note oneste.
- `GET /api/zones?city=`, `/api/ai-parse`, `/api/ai-compare`, `/api/assistant`, `/api/opportunities`, `/api/mortgage`, `/api/investment`, `/api/costs`.
- `GET /api/health` pubblico senza segreti. `GET /api/admin/diagnostics` protetto: fonti configured/state/http, ultima diagnostica, cache, health.

## Account
`POST /api/auth/register|login|logout|verify-email|resend-verification|forgot-password|reset-password`, `GET /api/auth/email-status`, `GET|DELETE /api/me`, `POST /api/me/password`, `GET /api/me/export`, phone start/verify.

## Annunci e dashboard
`GET|POST /api/listings`, `GET|PATCH|DELETE /api/listings/:id`, duplicate/renew/report, `GET /api/my/listings`, import CSV/XML, favorites, search-profiles, notifications, agencies, my/dashboard/events/exports/host-report/host-tasks/homes.

## Soggiorni, messaggi, recensioni, visite, team
`GET|POST /api/bookings`, `PATCH /api/bookings/:id`, calendar/iCal listing, messages/read/report, users block/unblock, reviews/advertiser/reply/report, visits, team invites/accept/delete, contact, service-requests.

## Pagamenti e admin
`GET /api/payments/stripe/status`; checkout POST risponde 501 finché Stripe non è realmente integrato/configurato: nessun pagamento simulato.
Admin protetti: `/api/admin/diagnostics`, `/api/admin/backup`, `/api/admin/moderation`, review/listing moderation PATCH.

## Pagine SEO
`/`, `/citta/:slug`, `/annuncio/:slug-id` con redirect id nudo, `/visita/:id?code=`, `/sitemap.xml`, `/robots.txt`, manifest/service worker.
