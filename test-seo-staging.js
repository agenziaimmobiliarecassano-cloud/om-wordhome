'use strict';
/* Test staging SEO/conversione OM (pezzo A). Solo file locali + funzioni pure,
   nessuna rete, nessun dato produzione. */
const fs = require('fs');
const path = require('path');
let n = 0, fail = 0;
const ok = (cond, label) => { n++; if (!cond) { fail++; console.log('FAIL', label); } };
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

const index = rd('index.html'), server = rd('server.js'), app = rd('app.js'),
  analytics = rd('analytics.js'), robots = rd('robots.txt'), sitemapFile = rd('sitemap.xml');
const manifest = JSON.parse(rd('manifest.webmanifest'));

// Homepage SEO
ok(index.includes('rel="canonical" href="https://omhome.it/"'), 'canonical home');
ok(index.includes('hreflang="it"') && index.includes('hreflang="x-default"'), 'hreflang it+x-default');
ok(['en','fr','de','es'].every(l=>index.includes('hreflang="'+l+'" href="https://omhome.it/'+l+'"')), 'hreflang solo route lingua reali');
ok(index.includes('summary_large_image'), 'twitter large');
ok(index.includes('og:image:alt') && index.includes('twitter:image:alt'), 'alt social');
ok(index.includes('max-image-preview:large'), 'robots meta');
ok(index.includes('"sameAs"') && index.includes('instagram.com/omhome.official'), 'schema sameAs');
// Link crawlabili (prima: 0)
for (const u of ['/estate', '/stay', '/professional', '/market', '/onboarding', '/primi-operatori',
  '/citta/milano', '/citta/roma', '/citta/londra', '/citta/dubai', '/citta/napoli', '/citta/torino'])
  ok(index.includes('href="' + u + '"'), 'link crawlable ' + u);
ok(index.includes('id="primi-operatori-home"'), 'sezione primi operatori home');
ok(index.includes('non inventa annunci'), 'fiducia: niente inventario inventato');
ok((index.match(/data-om-event=/g) || []).length >= 10, 'eventi conversione in home >=10');
const imgs = index.match(/<img[^>]*>/gi) || [];
ok(imgs.length > 0 && imgs.every(i => /alt=/.test(i)), 'tutte le img home hanno alt (' + imgs.length + ')');

// Robots / sitemap / manifest
ok(robots.includes('Disallow: /api/') && robots.includes('Disallow: /admin/'), 'robots disallow api+admin');
ok(robots.includes('Sitemap: https://omhome.it/sitemap.xml'), 'robots sitemap');
ok(sitemapFile.includes('/primi-operatori') && sitemapFile.includes('/estate'), 'sitemap file aggiornata');
ok(manifest.id === '/' && Array.isArray(manifest.shortcuts) && manifest.shortcuts.length === 3, 'manifest id+shortcuts');

// Server: route e meta
ok(server.includes("u.pathname==='/primi-operatori'"), 'route primi-operatori');
ok(server.includes("u.pathname==='/favicon.ico'"), 'route favicon');
ok(server.includes("'analytics.js'"), 'analytics.js in STATIC_OK');
ok(server.includes("'/api/analytics/event'"), 'endpoint eventi');
ok(server.includes('FAQPage') && server.includes('BreadcrumbList'), 'schema FAQ+breadcrumb');
ok(server.includes('noindex,follow'), '404 noindex');
const { sitemapXml } = require('./server.js');
const sm = sitemapXml();
for (const u of ['/', '/estate', '/stay', '/professional', '/market', '/primi-operatori', '/proprietari', '/en/owners'])
  ok(sm.includes('<loc>https://omhome.it' + u + '</loc>'), 'sitemap dinamica ' + u);
ok(!sm.includes('<loc>https://omhome.it/onboarding</loc>'), 'sitemap senza onboarding noindex');
ok((sm.match(/<url>/g) || []).length >= 14, 'sitemap >=14 url');

// Analytics conversioni: whitelist, privacy
ok(analytics.includes('OMTrack') && analytics.includes('/api/analytics/event'), 'client OMTrack');
ok(analytics.includes('doNotTrack') && analytics.includes('reject-non-technical'), 'DNT+cookie rispettati');
ok(!/email|password|phone/i.test(analytics), 'nessun dato personale nel client analytics');
const APP = require('./app.js');
ok(typeof APP.recordAnalyticsEvent === 'function', 'recordAnalyticsEvent esportata');
APP._reset();
const req = { headers: {}, socket: { remoteAddress: '127.0.0.1' } };
ok(APP.recordAnalyticsEvent(req, { event: 'cta_primi_operatori', page: '/primi-operatori?x=1' }).recorded === true, 'evento valido registrato');
ok(APP.recordAnalyticsEvent(req, { event: 'evento_inventato', page: '/' }).recorded === false, 'evento fuori whitelist rifiutato');
ok(APP.recordAnalyticsEvent({ headers: { dnt: '1' }, socket: {} }, { event: 'cta_pubblica', page: '/' }).recorded === false, 'DNT rifiutato');
APP.recordAnalytics(req, { page: '/', language: 'it', width: 1200 });
const rep = APP.analyticsReport(30);
ok(rep.totals.views === 1, 'report views=1');
ok(rep.events.some(e => e.name === 'cta_primi_operatori' && e.count === 1), 'report eventi');
ok(rep.conversions.some(c => c.event === 'cta_primi_operatori' && c.per100Views === 100), 'conversione per100Views');
ok(!JSON.stringify(rep).includes('127.0.0.1'), 'IP non nel report');
ok(app.includes('ANALYTICS_EVENTS'), 'whitelist server');

console.log(`test-seo-staging: ${n - fail}/${n} passati`);
process.exit(fail ? 1 : 0);
