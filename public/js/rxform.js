// The pharmacist form's rules, kept free of the page so they can be tested.
//
// Safety rules:
// - Nothing clinical is pre-filled. Dose, form, times, food, duration, language and check-up
//   all start unset, and "any time" or "no check-up" count only when chosen.
// - A medicine name or strength that is not on the formulary needs an explicit confirmation,
//   tied to the exact text it was given for.
// - A created card is compared with the form on every change. If they differ, the card is stale.

import { LANGS, TIMES, FOOD, WARNINGS, UNITS } from './phrases.js';
import { encodeRx, cardExpiry } from './rx.js';
import { checkMedicine } from './formulary.js';
import { qtyLabel, courseLabel } from './render.js';

export function newMed() {
  return { d: '', q: null, u: null, t: '', f: null, x: null, w: '', checked: '' };
}

export function initialState(pharmacy = '') {
  return { p: pharmacy, n: '', l: null, k: null, m: [newMed()] };
}

/** Every reason the form can't become a card yet, in reading order. */
export function formProblems(state) {
  const out = [];
  if (!state.l) out.push({ med: null, field: 'lang', msg: "Choose the patient's language." });
  if (state.k == null) out.push({ med: null, field: 'checkup', msg: 'Choose the next check-up, or "No check-up".' });
  state.m.forEach((m, i) => {
    const n = `Medicine ${i + 1}`;
    if (!m.d.trim()) out.push({ med: i, field: 'name', msg: `${n}: add the name and strength.` });
    else {
      const check = checkMedicine(m.d);
      if (check.status !== 'known' && m.checked !== m.d.trim()) out.push({ med: i, field: 'override', msg: `${n}: ${check.message} Fix it, or confirm it is right.` });
    }
    if (m.q == null) out.push({ med: i, field: 'qty', msg: `${n}: choose how many each time.` });
    if (!m.u) out.push({ med: i, field: 'form', msg: `${n}: choose tablet, capsule or spoon.` });
    if (!m.t) out.push({ med: i, field: 'times', msg: `${n}: choose when to take it.` });
    if (m.f == null) out.push({ med: i, field: 'food', msg: `${n}: choose before food, after food or any time.` });
    if (m.x == null) out.push({ med: i, field: 'days', msg: `${n}: choose how long.` });
  });
  return out;
}

/** The card payload for the current form. */
export function buildRx(state, today) {
  const rx = {
    v: 2,
    p: state.p.trim(),
    n: state.n.trim(),
    l: state.l,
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
    `Language: ${lang ? lang.label : 'not chosen'}`,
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
