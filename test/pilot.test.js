import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addEntry, setTeachBack, summary, toCSV } from '../public/js/pilot.js';

test('pilot log counts cards, median time and teach-back results', () => {
  let log = [];
  log = addEntry(log, { at: '2026-12-19T10:00:00Z', seconds: 80.4, meds: 1, lang: 'ha', signed: true });
  log = setTeachBack(log, 'pass');
  log = addEntry(log, { at: '2026-12-19T10:05:00Z', seconds: 120, meds: 2, lang: 'yo', signed: false });
  log = setTeachBack(log, 'retry');
  log = addEntry(log, { at: '2026-12-19T10:09:00Z', seconds: 60, meds: 1, lang: 'en', signed: true });
  assert.deepEqual(summary(log), { cards: 3, medianSeconds: 80, teachBackDone: 2, teachBackPass: 1 });
  assert.equal(setTeachBack(log, 'maybe'), log);
});

test('the CSV holds no patient name or dose', () => {
  const csv = toCSV(addEntry([], { at: 'x', seconds: 5, meds: 1, lang: 'ig', signed: false }));
  assert.equal(csv, 'made_at,seconds_to_card,medicines,language,signed,teach_back\nx,5,1,ig,no,not done\n');
});
