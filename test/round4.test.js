// Round 4: the live preview never shows or reads out a blocked dose, Pidgin wording that can't be
// misread, the patient's language on every heading and reminder line, and recordings that match the words.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newMed, initialState, previewBlocks } from '../public/js/rxform.js';
import { cardScript, caption } from '../public/js/script.js';
import { phraseText, shippedClipFits, studioKeys, LANGS } from '../public/js/phrases.js';
import { UI, ui } from '../public/js/ui.js';
import { reminderStatus } from '../public/js/cardstate.js';

const med = (over = {}) => ({ ...newMed(), d: 'Paracetamol 500 mg', q: 1, u: 'tab', t: 'man', f: 'a', x: 3, w: '', ...over });
const st = (meds) => ({ ...initialState(''), l: 'pcm', k: 0, m: meds });

test('preview: 6,000 mg of paracetamol a day is not shown or read out', () => {
  const b = previewBlocks(st([med({ q: 4 })]));
  assert.ok(b.has(0));
  assert.match(b.get(0).join(' '), /6,000 mg of paracetamol/);
  assert.equal(previewBlocks(st([med({ q: 2 })])).size, 0, '3,000 mg a day previews normally');
});

test('preview: Panadol with paracetamol blocks both lines, and a total over the ceiling blocks every line in it', () => {
  const b = previewBlocks(st([med(), med({ d: 'Panadol 500 mg', checked: 'Panadol 500 mg' })]));
  assert.deepEqual([...b.keys()].sort(), [0, 1]);
  const c = previewBlocks(st([med({ q: 2 }), med({ d: 'Panadol 500 mg', q: 2, checked: 'Panadol 500 mg' })]));
  assert.ok(c.get(0).some((m) => /mg of paracetamol a day/.test(m)), 'the first line is part of the total too');
});

test('preview: shorthand, an unconfirmed name and contradictory choices are not read out; unfinished ones are not "blocked"', () => {
  assert.ok(previewBlocks(st([med({ d: 'Paracetamol 500 mg tds' })])).has(0));
  assert.ok(previewBlocks(st([med({ d: 'Unknownol 5 mg' })])).has(0));
  assert.ok(!previewBlocks(st([med({ d: 'Unknownol 5 mg', checked: 'Unknownol 5 mg' })])).has(0));
  assert.ok(previewBlocks(st([med({ w: 'fn' })])).has(0));
  assert.equal(previewBlocks(st([med({ q: null, t: '' })])).size, 0, 'missing choices only make it pending');
});

const lines = (l, m = [med({ x: 5 })], k = 2) => cardScript({ v: 2, p: 'P', n: '', l, i: '2026-12-20', e: '2027-01-30', k, m }, l, (key) => phraseText(key, l)).map(caption);

test('Pidgin spoken lines say plainly what to take and when to come back', () => {
  const said = lines('pcm');
  assert.ok(said.includes('Take am for five days.'), said.join(' | '));
  assert.ok(said.includes('Your next check-up go be in two weeks.'), said.join(' | '));
  assert.ok(!said.some((s) => /\bna in\b|Do am for/.test(s)), 'no "na in" (reads as "that is it") and no "do am"');
});

test('Pidgin card words that could be misread are reworded', () => {
  assert.equal(UI.pcm.none, 'No medicine');
  assert.match(ui('pcm', 'eachTime', { dose: '2 tablet' }), /^2 tablet each time you take am$/);
  assert.match(ui('pcm', 'privacy', { date: '01/02/2027' }), /After 01\/02\/2027, e no go open again/);
  assert.doesNotMatch(Object.values(UI.pcm).join(' '), /stop to open|unless dem tell you|Off am'/);
});

test('every heading and reminder line exists in every language', () => {
  const keys = ['slotDue_m', 'slotDue_a', 'slotDue_n', 'example', 'remOff', 'remBlocked', 'remBlockedNow', 'remUnconfirmed', 'remOn', 'nextToday', 'remEnded', 'testLate'];
  for (const l of LANGS.map((x) => x.code)) {
    for (const k of keys) {
      assert.ok(UI[l][k], `${l} ${k}`);
      if (l !== 'en') assert.notEqual(UI[l][k], UI.en[k], `${l} ${k} is still English`);
    }
  }
  for (const [k, v] of Object.entries(UI.ha)) assert.doesNotMatch(v, /\b(ka|maganinka)\b/i, k);
});

test('reminder status speaks the card language and still never says scheduled while blocked', () => {
  const t = (key, vars) => ui('pcm', key, vars);
  const s = (o) => reminderStatus({ supported: true, permission: 'granted', on: true, sameCard: true, testedAt: null, times: '8:00 AM', ...o }, t, () => '20/12/2026');
  assert.match(s({}).text, /We don set reminder for 8:00 AM/);
  assert.equal(s({}).key, 'remUnconfirmed');
  const b = s({ permission: 'default' });
  assert.equal(b.kind, 'blocked');
  assert.match(b.text, /reminder no go show.*"Save the new time"/);
  assert.match(s({ testedAt: '2026-12-20T08:00:00Z' }).text, /reach this phone on 20\/12\/2026/);
  // English stays the default for callers that pass no language.
  assert.match(reminderStatus({ supported: true, permission: 'granted', on: false }).text, /^Reminders are off on this phone\.$/);
});

test('a shipped recording plays only while it still says the written line', () => {
  for (const l of LANGS.map((x) => x.code)) {
    const m = JSON.parse(readFileSync(new URL(`../public/audio/${l}/manifest.json`, import.meta.url), 'utf8'));
    for (const k of studioKeys(l)) {
      if (!m.clips[k]) continue;
      assert.ok(m.texts && typeof m.texts[k] === 'string', `${l}/${k} records the words it was made from`);
    }
  }
  const pcm = JSON.parse(readFileSync(new URL('../public/audio/pcm/manifest.json', import.meta.url), 'utf8'));
  // The reworded Pidgin lines fall back to the phone's voice until they are re-recorded.
  assert.equal(shippedClipFits(pcm, 'checkup_in', phraseText('checkup_in', 'pcm')), false);
  assert.equal(shippedClipFits(pcm, 'for', phraseText('for', 'pcm')), false);
  assert.equal(shippedClipFits(pcm, 'take', phraseText('take', 'pcm')), true);
  assert.equal(shippedClipFits({ clips: { x: 'x.mp3' } }, 'x', 'anything'), true, 'older manifests without texts still play');
});
