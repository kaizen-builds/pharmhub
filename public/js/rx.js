// A prescription card lives entirely in the link (after the #), so it works
// without an account, opens offline once saved, and never reaches our server.
//
// Shape: { v, p: pharmacy, n: patient first name, l: language, i: issued YYYY-MM-DD,
//          k: weeks to next check-up (0 = none), m: [[name, qty, unit, times, food, days, warnings], ...] }

import { QTY_OPTIONS, DAY_OPTIONS, WEEK_OPTIONS, UNITS, LANGS } from './phrases.js';

export const MAX_MEDS = 4;

export function medFromArray(a) {
  const [d, q, u, t, f, x, w] = a;
  return { d, q, u, t, f, x, w };
}

export function medToArray(m) {
  return [m.d, m.q, m.u, m.t, m.f, m.x, m.w];
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  let b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeRx(rx) {
  return toBase64Url(JSON.stringify({ ...rx, m: rx.m.map(medToArray) }));
}

const clean = (s, max) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '');
const onlyChars = (s, allowed) => [...new Set(String(s || '').split(''))].filter((c) => allowed.includes(c)).join('');

export function validateRx(raw) {
  if (!raw || !Array.isArray(raw.m) || raw.m.length === 0) return null;
  const meds = raw.m.slice(0, MAX_MEDS).map((a) => (Array.isArray(a) ? medFromArray(a) : a)).map((m) => ({
    d: clean(m.d, 60) || 'Medicine',
    q: QTY_OPTIONS.includes(Number(m.q)) ? Number(m.q) : 1,
    u: UNITS[m.u] ? m.u : 'tab',
    t: ['m', 'a', 'n'].filter((c) => String(m.t || '').includes(c)).join('') || 'm',
    f: ['a', 'b'].includes(m.f) ? m.f : '',
    x: DAY_OPTIONS.includes(Number(m.x)) ? Number(m.x) : 0,
    w: onlyChars(m.w, 'fnk'),
  }));
  return {
    v: 1,
    p: clean(raw.p, 60),
    n: clean(raw.n, 40),
    l: LANGS.some((l) => l.code === raw.l) ? raw.l : 'en',
    i: /^\d{4}-\d{2}-\d{2}$/.test(raw.i || '') ? raw.i : todayISO(),
    k: WEEK_OPTIONS.includes(Number(raw.k)) ? Number(raw.k) : 0,
    m: meds,
  };
}

export function decodeRx(code) {
  try {
    return validateRx(JSON.parse(fromBase64Url(code)));
  } catch {
    return null;
  }
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseISO(iso) {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d);
}

export function checkupDate(rx) {
  if (!rx.k) return null;
  const d = parseISO(rx.i);
  d.setDate(d.getDate() + rx.k * 7);
  return d;
}

export function formatDate(d, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  return d.toLocaleDateString('en-GB', opts);
}

// The example card used on the landing page and the "See a sample card" link.
// The medicines and doses are illustrative only.
export const SAMPLE = validateRx({
  p: 'Grace Pharmacy, Yaba',
  n: 'Mama Chioma',
  l: 'pcm',
  i: todayISO(),
  k: 2,
  m: [
    ['Amlodipine 5 mg', 1, 'tab', 'm', '', 0, 'n'],
    ['Amoxicillin 500 mg', 1, 'cap', 'man', 'a', 5, 'f'],
    ['Paracetamol 500 mg', 2, 'tab', 'mn', 'a', 3, ''],
  ],
});
