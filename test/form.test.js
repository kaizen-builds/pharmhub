// Safety rules for the pharmacist form. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMed, initialState, formProblems, buildRx, cardCode, isStale, readBack } from '../public/js/rxform.js';
import { checkMedicine } from '../public/js/formulary.js';

const TODAY = '2026-12-19';

// A fully, explicitly filled medicine (every clinical field chosen by the pharmacist).
const filled = (over = {}) => ({ ...newMed(), d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'man', f: 'a', x: 5, w: 'f', ...over });
const filledState = (over = {}) => ({ ...initialState(''), l: 'pcm', k: 2, m: [filled()], ...over });

test('a new medicine has no clinical defaults', () => {
  const m = newMed();
  assert.equal(m.d, '');
  assert.equal(m.q, null, 'dose amount must be unset');
  assert.equal(m.u, null, 'form (tablet, capsule, spoon) must be unset');
  assert.equal(m.t, '', 'no time of day pre-selected');
  assert.equal(m.f, null, 'food must be unset (any time is an explicit choice)');
  assert.equal(m.x, null, 'duration must be unset');
  assert.equal(m.w, '');
});

test('a new form has no language or check-up chosen', () => {
  const s = initialState('Grace Pharmacy');
  assert.equal(s.l, null);
  assert.equal(s.k, null);
  assert.equal(s.p, 'Grace Pharmacy');
  assert.equal(s.m.length, 1);
});

test('an untouched form is refused, naming every missing choice', () => {
  const problems = formProblems(initialState(''));
  const fields = problems.map((p) => p.field).sort();
  assert.deepEqual(fields, ['checkup', 'days', 'food', 'form', 'lang', 'name', 'qty', 'times'].sort());
});

test('any time of day for food is accepted only when chosen explicitly', () => {
  assert.ok(formProblems(filledState({ m: [filled({ f: null })] })).some((p) => p.field === 'food'));
  assert.equal(formProblems(filledState({ m: [filled({ f: '' })] })).length, 0);
});

test('no check-up is accepted only when chosen explicitly', () => {
  assert.ok(formProblems(filledState({ k: null })).some((p) => p.field === 'checkup'));
  assert.equal(formProblems(filledState({ k: 0 })).length, 0);
});

test('a fully chosen form with a formulary medicine passes', () => {
  assert.deepEqual(formProblems(filledState()), []);
});

test('formulary: known name and strength', () => {
  assert.equal(checkMedicine('Amoxicillin 500 mg').status, 'known');
  assert.equal(checkMedicine('amoxicillin 500mg').status, 'known');
  assert.equal(checkMedicine('Cough syrup').status, 'known');
});

test('formulary: a typo is flagged with a suggestion, never accepted silently', () => {
  const r = checkMedicine('Amoxicilin 500 mg');
  assert.equal(r.status, 'unknown');
  assert.match(r.suggestion, /Amoxicillin/);
});

test('formulary: a strength that is not stocked, or missing, is flagged', () => {
  assert.equal(checkMedicine('Amlodipine 50 mg').status, 'unknown-strength');
  assert.equal(checkMedicine('Amlodipine').status, 'no-strength');
});

test('an unknown medicine needs an explicit override, and editing the name clears it', () => {
  const typo = filled({ d: 'Amoxicilin 500 mg' });
  assert.ok(formProblems(filledState({ m: [typo] })).some((p) => p.field === 'override'));
  assert.equal(formProblems(filledState({ m: [{ ...typo, checked: 'Amoxicilin 500 mg' }] })).length, 0);
  // The override belongs to the exact name it was given for.
  assert.ok(formProblems(filledState({ m: [{ ...typo, d: 'Amoxicilin 250 mg', checked: 'Amoxicilin 500 mg' }] })).some((p) => p.field === 'override'));
});

test('stale QR: exact sequence edit medicine, add a second, validation error, still stale', () => {
  const s = filledState();
  const created = cardCode(s, TODAY);
  assert.equal(isStale(created, s, TODAY), false, 'fresh card is not stale');

  s.m[0].q = 2; // 1. edit the medicine
  assert.equal(isStale(created, s, TODAY), true);

  s.m.push(newMed()); // 2. add a second medicine
  assert.equal(isStale(created, s, TODAY), true);

  assert.ok(formProblems(s).length > 0, '3. the form now fails validation');
  assert.equal(isStale(created, s, TODAY), true, 'sharing must stay disabled after a validation error');

  s.m.pop(); s.m[0].q = 1; // undoing every edit makes the card current again
  assert.equal(isStale(created, s, TODAY), false);
});

test('stale QR: language, check-up and patient name changes also make it stale', () => {
  const s = filledState();
  const created = cardCode(s, TODAY);
  for (const edit of [(x) => { x.l = 'ha'; }, (x) => { x.k = 4; }, (x) => { x.n = 'Ada'; }, (x) => { x.m[0].w = ''; }]) {
    const copy = structuredClone(s);
    edit(copy);
    assert.equal(isStale(created, copy, TODAY), true);
  }
  assert.equal(isStale(null, s, TODAY), false, 'no card yet means nothing is stale');
});

test('the card carries an expiry date and the read-back names every clinical choice', () => {
  const rx = buildRx(filledState(), TODAY);
  assert.match(rx.e, /^\d{4}-\d{2}-\d{2}$/);
  const rb = readBack(filledState());
  assert.equal(rb.meds.length, 1);
  const text = rb.meds[0].lines.join(' | ');
  for (const part of ['Amoxicillin 500 mg', '1 capsule', 'Morning, afternoon and night', 'After food', 'For 5 days', 'Finish all of it']) {
    assert.ok(text.includes(part), `read-back is missing "${part}": ${text}`);
  }
  assert.match(rb.visit.join(' | '), /Pidgin/);
  assert.match(rb.visit.join(' | '), /2 weeks/);
});
