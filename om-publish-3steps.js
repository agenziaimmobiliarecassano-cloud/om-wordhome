'use strict';
const OM_FACEBOOK_ID = '61597810350794';
const OM_PUBBLICATO_FB = 'PUBBLICATO_FB';
const OM_PUBLISH_STEPS = ['Dati', 'Foto e contatti', 'Revisione'];
function omMapPublishStep(step) { return [1, 2, 2, 3][Math.min(4, Math.max(1, Number(step) || 1)) - 1]; }
function omIsPubblicatoFb(item) { if (!item) return false; const tags = [].concat(item.tags || [], item.tag || [], item.stato || []); return tags.includes(OM_PUBBLICATO_FB) || String(item.facebook_id || item.fb_id || '') === OM_FACEBOOK_ID; }
function omFilterPubblicatoFb(items) { return (items || []).filter(omIsPubblicatoFb); }
function omDedupeById(items) { const seen = new Set(); return (items || []).filter((item) => { const key = String((item && (item.id || item.url || item.title)) || ''); if (!key || seen.has(key)) return false; seen.add(key); return true; }); }
function omSimplifyPublishLabels(root) { const scope = root || document; scope.querySelectorAll('*').forEach((el) => { if (el.children.length) return; const text = el.textContent || ''; const match = text.match(/Passo\s+([1-4])\s+di\s+4/); if (match) el.textContent = text.replace(match[0], 'Passo ' + omMapPublishStep(match[1]) + ' di 3'); }); }
const OM_PUBLISH_3_STEPS = { facebookId: OM_FACEBOOK_ID, tag: OM_PUBBLICATO_FB, steps: OM_PUBLISH_STEPS, mapStep: omMapPublishStep, isPubblicatoFb: omIsPubblicatoFb, filterPubblicatoFb: omFilterPubblicatoFb, dedupeById: omDedupeById };
if (typeof window !== 'undefined' && typeof document !== 'undefined') { window.OM_PUBLISH_3_STEPS = OM_PUBLISH_3_STEPS; const run = () => omSimplifyPublishLabels(document); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run(); new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true }); }
if (typeof module !== 'undefined') module.exports = OM_PUBLISH_3_STEPS;
