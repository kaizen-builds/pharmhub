import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI, ui, missingUI, SAFETY_KEYS } from '../public/js/ui.js';

test('every language has every patient string, safety notes included', () => {
  for (const lang of Object.keys(UI)) assert.deepEqual(missingUI(lang), [], lang);
  for (const lang of ['pcm', 'ig', 'yo', 'ha']) {
    for (const k of SAFETY_KEYS) assert.notEqual(ui(lang, k), UI.en[k], `${lang} ${k}`);
    assert.ok(UI[lang].draft.length > 20, `${lang} says it is a draft`);
  }
});

test('placeholders are filled in, and unknown keys fall back to English', () => {
  assert.equal(ui('ha', 'forDays', { n: 5 }), 'Na kwana 5');
  assert.match(ui('yo', 'privacy', { date: '01/02/2027' }), /01\/02\/2027/);
  assert.equal(ui('xx', 'stop'), UI.en.stop);
  for (const lang of Object.keys(UI)) for (const v of Object.values(UI[lang])) assert.doesNotMatch(v, /\{(name|p|date|n|dose|lang)\}x/);
});

test('Hausa page text never uses the masculine "ka" forms', () => {
  for (const [k, v] of Object.entries(UI.ha)) assert.doesNotMatch(v, /\b(ka|maganinka|katinka)\b/i, k);
});

test('no em dashes in any UI string', () => {
  for (const lang of Object.keys(UI)) for (const v of Object.values(UI[lang])) assert.ok(!v.includes('\u2014'), v);
});
