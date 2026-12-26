'use strict';
const assert = require('node:assert');
const test = require('node:test');
const publish = require('../om-publish-3steps');
test('form in 3 passi', () => { assert.deepStrictEqual(publish.steps, ['Dati', 'Foto e contatti', 'Revisione']); assert.deepStrictEqual([1,2,3,4].map(publish.mapStep), [1,2,2,3]); });
test('filtro PUBBLICATO_FB con id Facebook', () => { assert.strictEqual(publish.facebookId, '61597810350794'); const items = [{id:1,tags:['PUBBLICATO_FB']},{id:2,facebook_id:'61597810350794'},{id:3,tags:[]}]; assert.deepStrictEqual(publish.filterPubblicatoFb(items).map((i)=>i.id), [1,2]); });
test('dedupe per id', () => { assert.deepStrictEqual(publish.dedupeById([{id:1},{id:1},{id:2}]).map((i)=>i.id), [1,2]); });
