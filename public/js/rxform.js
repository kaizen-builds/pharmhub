// The pharmacist form's rules, kept free of the page so they can be tested.
//
// Safety rules:
// - Nothing clinical is pre-filled. Dose, form, times, food, duration, language and check-up
//   all start unset, and "any time" or "no check-up" count only when chosen.
// - A medicine name or strength that is not on the formulary needs an explicit confirmation,
//   tied to the exact text it was given for.
// - A created card is compared with the form on every change. If they differ, the card is stale.

import { LANGS, TIMES, FOOD, WARNINGS, UNITS, ADDRESS } from './phrases.js';
import { encodeRx, cardExpiry } from './rx.js';
import { checkMedicine, medicineKey, formularyEntry, shorthandIn, ingredientsOf, dailyMg, maxDailyMg } from './formulary.js';
import { qtyLabel, courseLabel } from './render.js';

export function newMed() {
  return { d: '', q: null, u: null, t: '', f: null, x: null, w: '', checked: '' };
}

export function initialState(pharmacy = '') {
  return { p: pharmacy, n: '', l: null, a: null, k: null, m: [newMed()] };
}

/** Every reason the form can't become a card yet, in reading order. */
export function formProblems(state) {
  const out = [];
  if (!state.l) out.push({ med: null, field: 'lang', msg: "Choose the patient's language." });
  if (state.l === 'ha' && !['f', 'm', 'r'].includes(state.a)) out.push({ med: null, field: 'address', msg: 'Choose who the Hausa instructions speak to: a woman, a man, or respectfully.' });
  if (state.k == null) out.push({ med: null, field: 'checkup', msg: 'Choose the next check-up, or "No check-up".' });
  state.m.forEach((m, i) => {
    const n = `Medicine ${i + 1}`;
    if (!m.d.trim()) out.push({ med: i, field: 'name', msg: `${n}: add the name and strength.` });
    else if (shorthandIn(m.d)) {
      // Never overridable: the buttons are the only place for dose, times and days.
      out.push({ med: i, field: 'shorthand', msg: `${n}: the name has dosing shorthand (${shorthandIn(m.d)}). Put only the name and strength here, and choose the dose, times and days with the buttons.` });
    } else {
      const check = checkMedicine(m.d);
      if (check.status !== 'known' && m.checked !== m.d.trim()) out.push({ med: i, field: 'override', msg: `${n}: ${check.message} Fix it, or confirm it is right.` });
      const first = state.m.findIndex((o) => o.d.trim() && medicineKey(o.d) === medicineKey(m.d));
      if (first < i) out.push({ med: i, lines: [first, i], field: 'duplicate', msg: `${n}: ${splitName(m.d)} is already medicine ${first + 1}. One medicine, one line: remove this one or change the first.` });
      else {
        // Same active ingredient under another name (Panadol and paracetamol). Never overridable.
        const mine = ingredientsOf(m.d);
        const j = state.m.findIndex((o, k) => k < i && o.d.trim() && ingredientsOf(o.d).some((x) => mine.includes(x)));
        if (j >= 0) {
          const shared = ingredientsOf(state.m[j].d).find((x) => mine.includes(x));
          out.push({ med: i, lines: [j, i], field: 'ingredient', msg: `${n}: ${splitName(m.d)} contains ${shared}, like medicine ${j + 1} (${splitName(state.m[j].d)}). Taken together they add up. Keep one line for ${shared}.` });
        }
      }
    }
    for (const msg of conflicts(m)) out.push({ med: i, field: 'conflict', msg: `${n}: ${msg}` });
    if (m.q == null) out.push({ med: i, field: 'qty', msg: `${n}: choose how many each time.` });
    if (!m.u) out.push({ med: i, field: 'form', msg: `${n}: choose tablet, capsule or spoon.` });
    if (!m.t) out.push({ med: i, field: 'times', msg: `${n}: choose when to take it.` });
    if (m.f == null) out.push({ med: i, field: 'food', msg: `${n}: choose before food, after food or any time.` });
    if (m.x == null) out.push({ med: i, field: 'days', msg: `${n}: choose how long.` });
  });
  // Daily ceiling per ingredient, added up over every line. Never overridable.
  const totals = new Map();
  state.m.forEach((m, i) => {
    const mg = m.d.trim() && !shorthandIn(m.d) ? dailyMg(m) : null;
    if (mg == null) return;
    const ing = ingredientsOf(m.d)[0];
    const t = totals.get(ing) || { mg: 0, lines: [] };
    t.mg += mg; t.lines.push(i);
    totals.set(ing, t);
  });
  for (const [ing, t] of totals) {
    const max = maxDailyMg(ing);
    if (!max || t.mg <= max) continue;
    const i = t.lines[t.lines.length - 1];
    const where = t.lines.length > 1 ? ` (medicines ${t.lines.map((x) => x + 1).join(' and ')} together)` : '';
    out.push({ med: i, lines: [...t.lines], field: 'maxdose', msg: `Medicine ${i + 1}: this is ${fmt(t.mg)} mg of ${ing} a day${where}. The adult maximum is ${fmt(max)} mg a day. Lower the number each time or how often.` });
  }
  return out;
}

// Problems that make a medicine's instructions wrong or unsafe to say out loud, not just unfinished.
const UNSAFE = ['shorthand', 'override', 'duplicate', 'ingredient', 'maxdose', 'conflict'];

/**
 * Medicines the live preview must not show or speak yet: index -> the reasons, in reading order.
 * A preview that reads out a blocked dose (6000 mg of paracetamol, Panadol on top of paracetamol)
 * would teach the patient the very thing the card refuses to print.
 */
export function previewBlocks(state, problems = formProblems(state)) {
  const out = new Map();
  for (const p of problems) {
    if (!UNSAFE.includes(p.field)) continue;
    for (const i of p.lines || [p.med]) {
      if (i == null) continue;
      if (!out.has(i)) out.set(i, []);
      out.get(i).push(p.msg.replace(/^Medicine \d+: /, ''));
    }
  }
  return out;
}

const fmt = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 });

const splitName = (d) => d.trim().replace(/\s*\d.*$/, '') || d.trim();

/** Choices on one medicine that contradict each other. */
export function conflicts(m) {
  const out = [];
  const w = m.w || '';
  if (w.includes('f') && m.x === 0) out.push('"Finish all of it" does not fit a medicine taken every day with no end. Remove it or set how long.');
  if (w.includes('f') && w.includes('n')) out.push('"Finish all of it" and "Don\'t stop without asking" say different things. Keep one.');
  if (w.includes('k') && m.u && m.u !== 'spn') out.push('"Shake well" is for liquids. This medicine is a tablet or capsule.');
  const entry = m.d.trim() ? formularyEntry(m.d) : null;
  if (entry && m.u) {
    if (entry.liquid && m.u !== 'spn') out.push(`${entry.name} is a liquid on this list. Choose spoon, not tablet or capsule.`);
    if (!entry.liquid && m.u === 'spn') out.push(`${entry.name} is a tablet or capsule on this list. For a syrup, write the syrup's own name and strength.`);
  }
  return out;
}

/** The card payload for the current form. */
export function buildRx(state, today) {
  const rx = {
    v: 2,
    p: state.p.trim(),
    n: state.n.trim(),
    l: state.l,
    ...(state.l === 'ha' && state.a ? { a: state.a } : {}),
    i: today,
    k: state.k,
    m: state.m.map((m) => ({ d: m.d.trim(), q: m.q, u: m.u, t: m.t, f: m.f, x: m.x, w: m.w })),
  };
  rx.e = state.m.every((m) => m.x != null) ? cardExpiry(rx) : '';
  return rx;
}

/** The exact encoded card the form would produce now. */
export function cardCode(state, today) {
  return encodeRx(buildRx(state, today));
}

/** A created card is stale as soon as the form would produce a different card. */
export function isStale(createdCode, state, today) {
  return createdCode != null && createdCode !== cardCode(state, today);
}

const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1].toLowerCase()}` : xs[0] || '');

/** What the pharmacist reads back to the patient before the card is made. */
export function readBack(state) {
  const lang = LANGS.find((l) => l.code === state.l);
  const visit = [
    `Patient: ${state.n.trim() || 'no name on the card'}`,
    `Language: ${lang ? lang.label : 'not chosen'}${state.l === 'ha' ? `, speaking to ${ADDRESS[state.a] ? ADDRESS[state.a].label.toLowerCase() : '(not chosen)'}` : ''}`,
    `Check-up: ${state.k == null ? 'not chosen' : state.k === 0 ? 'no check-up' : `in ${state.k} week${state.k === 1 ? '' : 's'}`}`,
  ];
  const meds = state.m.map((m, i) => {
    const times = ['m', 'a', 'n'].filter((c) => m.t.includes(c)).map((c, j) => (j === 0 ? TIMES[c].label : TIMES[c].label.toLowerCase()));
    const warnings = ['f', 'n', 'k'].filter((c) => m.w.includes(c)).map((c) => WARNINGS[c].label);
    const unknown = m.d.trim() && checkMedicine(m.d).status !== 'known';
    return {
      title: `Medicine ${i + 1}: ${m.d.trim() || 'no name'}`,
      lines: [
        `${m.d.trim()}${unknown ? ' (not on the medicine list, confirmed by you)' : ''}`,
        m.q != null && UNITS[m.u] ? `${qtyLabel(m)} each time` : 'Dose not chosen',
        times.length ? list(times) : 'Time of day not chosen',
        m.f == null ? 'Food not chosen' : m.f === '' ? 'With or without food' : FOOD[m.f].label,
        m.x == null ? 'Duration not chosen' : courseLabel(m),
        warnings.length ? `Warnings: ${warnings.join(', ')}` : 'No extra warnings',
      ],
    };
  });
  return { visit, meds };
}
