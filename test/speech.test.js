import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardScript, caption } from '../public/js/script.js';
import { phraseText, studioKeys, spokenName, ADDRESS } from '../public/js/phrases.js';
import { validateRx, encodeRx, decodeRx } from '../public/js/rx.js';
import { formProblems, initialState } from '../public/js/rxform.js';

const med = { d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'mn', f: 'a', x: 5, w: 'f' };
const rx = (l, a, m = [med]) => ({ v: 2, p: 'P', n: '', l, a, i: '2026-12-01', e: '2027-01-01', k: 0, m });
const lines = (r) => cardScript(r, r.l, (k) => phraseText(k, r.l)).map(caption);

test('every dose sentence says "every day" before the times', () => {
  assert.ok(lines(rx('en')).some((s) => /^Take one capsule every day in the morning and at night, after food\.$/.test(s)), lines(rx('en')).join(' | '));
  assert.ok(lines(rx('ha', 'm')).some((s) => s.includes('kullum da safe')));
  assert.ok(lines(rx('ig')).some((s) => s.includes('kwa ụbọchị')));
  assert.ok(lines(rx('yo')).some((s) => s.includes('lójoojúmọ́')));
  // A one-day course does not say "every day".
  assert.ok(!lines(rx('en', null, [{ ...med, x: 1 }])).some((s) => s.includes('every day')));
});

test('the medicine name and strength are spoken in a sentence, with units read out', () => {
  assert.equal(spokenName('Amoxicillin 500 mg'), 'Amoxicillin 500 milligrams');
  assert.equal(spokenName('Paracetamol 120mg/5ml syrup'), 'Paracetamol 120 milligrams per 5 millilitres syrup');
  assert.equal(spokenName('Folic acid 5 mcg'), 'Folic acid 5 micrograms');
  const one = cardScript(rx('en'), 'en', (k) => phraseText(k, 'en'));
  assert.equal(caption(one[1]), 'Your medicine is Amoxicillin 500 mg.');
  assert.equal(one[1].tokens[1].say, 'Amoxicillin 500 milligrams');
  const two = lines(rx('en', null, [med, { ...med, d: 'Metformin 500 mg', w: '' }]));
  assert.ok(two.includes('First medicine: Amoxicillin 500 mg.'));
  assert.ok(two.includes('Second medicine: Metformin 500 mg.'));
  assert.ok(lines(rx('ha', 'f')).includes('Maganinki shi ne Amoxicillin 500 mg.'));
});

test('Hausa speaks to a woman with ki, to a man with ka, and respectfully with ku', () => {
  const f = lines(rx('ha', 'f')).join(' ');
  const m = lines(rx('ha', 'm')).join(' ');
  const r = lines(rx('ha', 'r')).join(' ');
  assert.match(f, /za ki sha maganinki/); assert.match(f, /Ki shanye duka/); assert.match(f, /Allah ya ba ki lafiya/);
  assert.doesNotMatch(f, /\bka\b|maganinka/);
  assert.match(m, /za ka sha maganinka/);
  assert.match(r, /za ku sha maganinku/); assert.match(r, /^.*Ku sha kafsul/);
  assert.doesNotMatch(r, /\b(ka|ki)\b/);
  // No address on an old card: the respectful form, never the wrong gender.
  assert.match(lines(rx('ha', undefined)).join(' '), /maganinku/);
});

test('address is kept on the card, and the form asks for it only for Hausa', () => {
  assert.deepEqual(Object.keys(ADDRESS), ['f', 'm', 'r']);
  assert.equal(decodeRx(encodeRx(rx('ha', 'f'))).a, 'f');
  assert.equal(validateRx(rx('ha', 'x')).a, undefined);
  const st = { ...initialState('P'), l: 'ha', k: 0 };
  assert.ok(formProblems(st).some((p) => p.field === 'address'));
  assert.ok(!formProblems({ ...st, a: 'f' }).some((p) => p.field === 'address'));
  assert.ok(!formProblems({ ...st, l: 'yo' }).some((p) => p.field === 'address'));
});

test('the Voice studio lists the woman and respectful Hausa lines to record', () => {
  const keys = studioKeys('ha');
  assert.ok(keys.includes('intro@f') && keys.includes('intro@r') && keys.includes('every_day'));
  assert.ok(!studioKeys('yo').some((k) => k.includes('@')));
  assert.equal(phraseText('done@f', 'ha'), 'Allah ya ba ki lafiya.');
  assert.equal(phraseText('num_2@f', 'ha'), 'biyu'); // no variant: the shared line
});
