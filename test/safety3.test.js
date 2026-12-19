// Round 3 safety rules: daily dose ceilings, same-ingredient duplicates, prescribed language,
// honest reminder status. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMed, initialState, formProblems } from '../public/js/rxform.js';
import { ingredientsOf, dailyMg } from '../public/js/formulary.js';
import { cardLanguage, reminderStatus } from '../public/js/cardstate.js';

const med = (over = {}) => ({ ...newMed(), d: 'Paracetamol 500 mg', q: 1, u: 'tab', t: 'man', f: 'a', x: 3, w: '', ...over });
const st = (meds) => ({ ...initialState(''), l: 'pcm', k: 0, m: meds });
const fields = (s) => formProblems(s).map((p) => p.field);

test('paracetamol above 4,000 mg a day is blocked and says the numbers', () => {
  const s = st([med({ q: 4, t: 'man' })]); // 4 x 500 mg x 3 = 6,000 mg
  const p = formProblems(s).find((x) => x.field === 'maxdose');
  assert.ok(p, 'must block');
  assert.match(p.msg, /6,000 mg of paracetamol a day/);
  assert.match(p.msg, /4,000 mg/);
  assert.ok(!fields(st([med({ q: 2, t: 'man' })])).includes('maxdose'), '3,000 mg a day is fine');
  assert.ok(!fields(st([med({ q: 2, t: 'ma' })])).includes('maxdose'), '2,000 mg is fine');
});

test('the ceiling cannot be confirmed away', () => {
  const m = med({ q: 4 });
  m.checked = m.d; // the formulary override must not touch dose limits
  assert.ok(fields(st([m])).includes('maxdose'));
});

test('other ceilings: ibuprofen 2,400, amlodipine 10, metformin 3,000', () => {
  assert.ok(fields(st([med({ d: 'Ibuprofen 400 mg', q: 3, t: 'man' })])).includes('maxdose')); // 3,600
  assert.ok(!fields(st([med({ d: 'Ibuprofen 400 mg', q: 2, t: 'man' })])).includes('maxdose')); // 2,400
  assert.ok(fields(st([med({ d: 'Amlodipine 10 mg', q: 2, t: 'm' })])).includes('maxdose'));
  assert.ok(fields(st([med({ d: 'Metformin 1000 mg', q: 2, t: 'mn' })])).includes('maxdose')); // 4,000
});

test('daily amount: strength x number each time x times a day, grams and half tablets', () => {
  assert.equal(dailyMg(med({ q: 2, t: 'man' })), 3000);
  assert.equal(dailyMg(med({ d: 'Paracetamol 1 g', q: 1, t: 'mn' })), 2000);
  assert.equal(dailyMg(med({ q: 0.5, t: 'm' })), 250);
  assert.equal(dailyMg(med({ d: 'Cough syrup', u: 'spn' })), null, 'liquids without mg are not counted');
});

test('brands map to their ingredient', () => {
  assert.deepEqual(ingredientsOf('Panadol 500 mg'), ['paracetamol']);
  assert.deepEqual(ingredientsOf('Emzor Paracetamol 500mg'), ['paracetamol']);
  assert.deepEqual(ingredientsOf('Augmentin 625 mg'), ['amoxicillin', 'clavulanate']);
  assert.deepEqual(ingredientsOf('Brufen 400 mg'), ['ibuprofen']);
  assert.deepEqual(ingredientsOf('Unknownol 5 mg'), []);
});

test('Panadol plus paracetamol is a same-ingredient duplicate and cannot be confirmed away', () => {
  const a = med();
  const b = med({ d: 'Panadol 500 mg' });
  b.checked = b.d; // confirmed as off-list: still blocked for the shared ingredient
  const p = formProblems(st([a, b])).find((x) => x.field === 'ingredient');
  assert.ok(p);
  assert.match(p.msg, /Panadol.*paracetamol.*medicine 1/i);
  // and the two lines together count toward the ceiling
  const c = med({ q: 2, t: 'man' }), d = med({ d: 'Panadol 500 mg', q: 2, t: 'man' });
  d.checked = d.d;
  assert.ok(fields(st([c, d])).includes('maxdose'));
});

test('amoxicillin and amoxicillin-clavulanate share amoxicillin', () => {
  assert.ok(fields(st([med({ d: 'Amoxicillin 500 mg', u: 'cap' }), med({ d: 'Amoxicillin-clavulanate 625 mg' })])).includes('ingredient'));
});

test('different medicines are not flagged', () => {
  const f = fields(st([med(), med({ d: 'Amlodipine 5 mg', t: 'm' })]));
  assert.ok(!f.includes('ingredient') && !f.includes('maxdose'));
});

test('the prescribed language wins over a choice made on another card', () => {
  assert.equal(cardLanguage({ l: 'pcm' }, 'CODE1', null), 'pcm');
  assert.equal(cardLanguage({ l: 'pcm' }, 'CODE1', { card: 'OTHER', lang: 'ha' }), 'pcm');
  assert.equal(cardLanguage({ l: 'pcm' }, 'CODE1', { card: 'CODE1', lang: 'en' }), 'en', 'the patient switched on this card');
  assert.equal(cardLanguage({ l: 'pcm' }, 'CODE1', 'ha'), 'pcm', 'an old plain saved language is ignored');
  assert.equal(cardLanguage({ l: 'pcm' }, 'CODE1', { card: 'CODE1', lang: 'xx' }), 'pcm');
});

test('reminder status never says on and off, or scheduled while blocked', () => {
  const s = (o) => reminderStatus({ supported: true, permission: 'granted', on: false, sameCard: false, testedAt: null, ...o });
  assert.equal(s({}).kind, 'off');
  assert.equal(s({ on: true, sameCard: true }).kind, 'unconfirmed');
  assert.match(s({ on: true, sameCard: true }).text, /not confirmed/i);
  assert.equal(s({ on: true, sameCard: true, testedAt: '2026-12-19T09:00:00Z' }).kind, 'on');
  const blocked = s({ on: true, sameCard: true, permission: 'denied' });
  assert.equal(blocked.kind, 'blocked');
  assert.doesNotMatch(blocked.text, /scheduled|are on/i);
  assert.equal(s({ on: true, sameCard: true, permission: 'default' }).kind, 'blocked');
  assert.equal(s({ on: true, sameCard: false }).kind, 'other-card');
  assert.equal(s({ supported: false, on: true, sameCard: true }).kind, 'unsupported');
  for (const o of [{}, { on: true, sameCard: true }, { permission: 'denied' }, { supported: false }]) {
    const r = s(o);
    assert.equal(typeof r.text, 'string');
    assert.ok(!(/off/i.test(r.text) && /are on/i.test(r.text)), r.text);
  }
});
