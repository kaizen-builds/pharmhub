// Card payload: expiry, legacy links, tampering. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeRx, decodeRx, cardExpiry, isExpired, validateRx } from '../public/js/rx.js';

const base = { v: 2, p: 'Grace Pharmacy', n: '', l: 'en', i: '2026-12-19', k: 0, m: [['Amoxicillin 500 mg', 1, 'cap', 'man', 'a', 5, 'f']] };

test('expiry: two weeks after the longest course or the check-up, whichever is later', () => {
  assert.equal(cardExpiry(base), '2027-01-07'); // 5-day course ends 23 Dec, plus 14 days... counted from day 5
  assert.equal(cardExpiry({ ...base, k: 4 }), '2027-01-30'); // check-up 16 Jan + 14 days
});

test('expiry: an ongoing medicine keeps the card for 90 days', () => {
  assert.equal(cardExpiry({ ...base, m: [['Amlodipine 5 mg', 1, 'tab', 'm', '', 0, 'n']] }), '2027-03-19');
});

test('a card round-trips with its expiry, and is expired after it', () => {
  const rx = decodeRx(encodeRx({ ...base, e: cardExpiry(base) }));
  assert.equal(rx.e, '2027-01-07');
  assert.equal(isExpired(rx, '2027-01-07'), false);
  assert.equal(isExpired(rx, '2027-01-08'), true);
});

test('a legacy link with no expiry gets one from its issue date and is marked legacy', () => {
  const rx = decodeRx(encodeRx({ ...base, v: 1 }));
  assert.equal(rx.legacy, true);
  assert.match(rx.e, /^\d{4}-\d{2}-\d{2}$/);
});

test('a tampered expiry far in the future is capped', () => {
  const rx = validateRx({ ...base, e: '2099-01-01' });
  assert.ok(rx.e <= '2027-12-19', `expiry ${rx.e} should be capped at one year after issue`);
});

test('garbage links decode to nothing', () => {
  assert.equal(decodeRx('not-a-card'), null);
  assert.equal(decodeRx(''), null);
});

test('a link with an impossible dose or unknown form is refused, not patched with a guess', () => {
  assert.equal(decodeRx(encodeRx({ ...base, m: [['Amoxicillin 500 mg', 7, 'cap', 'man', 'a', 5, '']] })), null);
  assert.equal(decodeRx(encodeRx({ ...base, m: [['Amoxicillin 500 mg', 1, 'injection', 'man', 'a', 5, '']] })), null);
  assert.equal(decodeRx(encodeRx({ ...base, m: [['Amoxicillin 500 mg', 1, 'cap', '', 'a', 5, '']] })), null);
  assert.equal(decodeRx(encodeRx({ ...base, l: 'fr' })), null);
});
