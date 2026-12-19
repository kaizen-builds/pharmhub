import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI, ui, missingUI } from '../public/js/ui.js';

test('English has every UI string', () => {
  assert.equal(missingUI('en').length, 0);
  for (const v of Object.values(UI.en)) assert.ok(typeof v === 'string' && v.length > 0);
});

test('missing phrases fall back to English and are reported', () => {
  assert.equal(ui('ha', 'turnOn'), UI.en.turnOn);
  assert.ok(missingUI('ha').includes('turnOn'));
  assert.equal(ui('xx', 'stop'), UI.en.stop);
});

test('translated phrases are used where they exist', () => {
  assert.notEqual(ui('pcm', 'turnOn'), UI.en.turnOn);
  assert.ok(!missingUI('pcm').includes('turnOn'));
});

test('no em dashes in any UI string', () => {
  for (const lang of Object.keys(UI)) for (const v of Object.values(UI[lang])) assert.ok(!v.includes('\u2014'), v);
});
