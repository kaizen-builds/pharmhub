// Second-round safety rules: duplicates, contradictory extras and shorthand in the name box.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMed, initialState, formProblems } from '../public/js/rxform.js';
import { shorthandIn } from '../public/js/formulary.js';

const filled = (over = {}) => ({ ...newMed(), d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'man', f: 'a', x: 5, w: 'f', ...over });
const state = (meds) => ({ ...initialState(''), l: 'en', k: 0, m: meds });
const fields = (s) => formProblems(s).map((p) => `${p.med}:${p.field}`);

test('the same medicine twice is blocked, even at another strength or spelling', () => {
  assert.ok(fields(state([filled(), filled()])).includes('1:duplicate'));
  assert.ok(fields(state([filled(), filled({ d: 'amoxicillin  500mg' })])).includes('1:duplicate'));
  assert.ok(fields(state([filled({ d: 'Amlodipine 5 mg', w: '', x: 0, u: 'tab' }), filled({ d: 'Amlodipine 10 mg', w: '', x: 0, u: 'tab' })])).includes('1:duplicate'));
  assert.deepEqual(fields(state([filled(), filled({ d: 'Paracetamol 500 mg', u: 'tab' })])), []);
});

test('contradictory extras are blocked', () => {
  // "Finish all of it" makes no sense for a medicine with no end.
  assert.ok(fields(state([filled({ x: 0 })])).includes('0:conflict'));
  // "Finish all of it" and "Don't stop without asking" together.
  assert.ok(fields(state([filled({ w: 'fn' })])).includes('0:conflict'));
  // "Shake well" is for liquids, not tablets or capsules.
  assert.ok(fields(state([filled({ w: 'k' })])).includes('0:conflict'));
  assert.deepEqual(fields(state([filled({ d: 'Cough syrup', u: 'spn', w: 'k' })])), []);
  // A spoon dose of a tablet medicine, or a tablet of a syrup, is a mismatch.
  assert.ok(fields(state([filled({ d: 'Cough syrup', u: 'tab', w: '' })])).includes('0:conflict'));
});

test('shorthand typed into the name box is blocked', () => {
  for (const s of ['Amoxicillin 500 mg tds', 'Amoxil 500mg 1 cap bd x 5/7', 'Metformin 500 mg 1-0-1', 'Paracetamol 500 mg prn', 'Amlodipine 5 mg od', 'Amoxicillin 500 mg p.c.', 'Metronidazole 400 mg TID', 'Ibuprofen 400 mg nocte', 'Amoxicillin 500 mg x 5 days', 'Paracetamol 500mg 2 tabs']) {
    assert.ok(shorthandIn(s), `should flag: ${s}`);
    assert.ok(fields(state([filled({ d: s, checked: s })])).includes('0:shorthand'), `blocked even if confirmed: ${s}`);
  }
  for (const s of ['Amoxicillin 500 mg', 'Amoxicillin-clavulanate 625 mg', 'Folic acid 5 mg', 'Vitamin C 100 mg', 'Cough syrup', 'Ferrous sulphate 200 mg']) {
    assert.equal(shorthandIn(s), null, `should pass: ${s}`);
  }
});
