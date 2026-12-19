// A prescription card lives entirely in the link (after the #), so it works
// without an account, opens offline once saved, and never reaches our server.
//
// Shape: { v, p: pharmacy, n: patient first name, l: language, i: issued YYYY-MM-DD,
//          a: Hausa address (f woman, m man, r respectful; optional),
//          k: weeks to next check-up (0 = none), e: expires YYYY-MM-DD (v2),
//          m: [[name, qty, unit, times, food, days, warnings], ...] }
//
// Anyone who has the link can read the card. The expiry date limits how long a phone keeps
// showing it; it is not a signature, so it can't stop someone editing a copied link.

import { QTY_OPTIONS, DAY_OPTIONS, WEEK_OPTIONS, UNITS, LANGS } from './phrases.js';

export const MAX_MEDS = 4;

export function medFromArray(a) {
  const [d, q, u, t, f, x, w] = a;
  return { d, q, u, t, f, x, w };
}

export function medToArray(m) {
  if (Array.isArray(m)) return m;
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

// A medicine is shown only if every field is one the form can produce. A damaged or edited link
// is refused rather than patched with guessed values: a guessed dose is worse than no card.
function validMed(m) {
  if (!m || typeof m !== 'object') return null;
  const d = clean(m.d, 60);
  const q = Number(m.q);
  const t = ['m', 'a', 'n'].filter((c) => String(m.t || '').includes(c)).join('');
  const x = Number(m.x);
  if (!d || !QTY_OPTIONS.includes(q) || !UNITS[m.u] || !t || !['a', 'b', ''].includes(m.f) || !(x === 0 || DAY_OPTIONS.includes(x))) return null;
  return { d, q, u: m.u, t, f: m.f, x, w: onlyChars(m.w, 'fnk') };
}

export function validateRx(raw) {
  if (!raw || !Array.isArray(raw.m) || raw.m.length === 0 || raw.m.length > MAX_MEDS) return null;
  const meds = raw.m.map((a) => (Array.isArray(a) ? medFromArray(a) : a)).map(validMed);
  if (meds.some((m) => !m)) return null;
  if (!LANGS.some((l) => l.code === raw.l)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.i || '')) return null;
  const rx = {
    v: 2,
    p: clean(raw.p, 60),
    n: clean(raw.n, 40),
    l: raw.l,
    i: raw.i,
    k: WEEK_OPTIONS.includes(Number(raw.k)) ? Number(raw.k) : 0,
    m: meds,
  };
  if (['f', 'm', 'r'].includes(raw.a)) rx.a = raw.a; // who the Hausa lines speak to
  if (typeof raw.c === 'string' && /^[A-Za-z0-9_-]{16}$/.test(raw.c)) rx.c = raw.c; // id of a signed card
  const longest = addDays(rx.i, 365);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.e || '') && Number(raw.v) >= 2) {
    rx.e = raw.e > longest ? longest : raw.e;
  } else {
    rx.e = cardExpiry(rx); // a card made before expiry dates existed
    rx.legacy = true;
  }
  return rx;
}

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

/**
 * When a card stops opening: 14 days after the longest course or the check-up, whichever is
 * later. A medicine taken every day keeps the card for 90 days, after which it needs a new card.
 */
export function cardExpiry(rx) {
  const meds = rx.m.map((a) => (Array.isArray(a) ? medFromArray(a) : a));
  let end = rx.i;
  for (const m of meds) {
    const e = Number(m.x) === 0 ? addDays(rx.i, 90) : addDays(rx.i, Number(m.x) + 14);
    if (e > end) end = e;
  }
  if (Number(rx.k) > 0) {
    const c = addDays(rx.i, Number(rx.k) * 7 + 14);
    if (c > end) end = c;
  }
  return end;
}

/** True once the day after the expiry date has started. */
export function isExpired(rx, today = todayISO()) {
  return Boolean(rx && rx.e && today > rx.e);
}

/**
 * A card link is "#<code>" (unsigned) or "#<code>.<signature>" (signed by the PharmHub server).
 * base64url never contains ".", so the split is unambiguous.
 */
export function splitCardHash(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  const at = raw.indexOf('.');
  return at < 0 ? { code: raw, sig: '' } : { code: raw.slice(0, at), sig: raw.slice(at + 1) };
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
  v: 2,
  e: addDays(todayISO(), 365),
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
