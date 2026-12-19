// Patient card rules kept free of the page, so they are tested: which language a card opens in,
// and one honest reminder status.
import { LANGS } from './phrases.js';

/**
 * The card opens in the language the pharmacist chose. A language the patient picked counts only
 * for the card they picked it on, so a choice made on another card never overrides a prescription.
 * saved: { card, lang } from this phone, or anything else (ignored).
 */
export function cardLanguage(rx, code, saved) {
  const ok = (l) => LANGS.some((x) => x.code === l);
  if (saved && typeof saved === 'object' && saved.card === code && ok(saved.lang)) return saved.lang;
  return ok(rx?.l) ? rx.l : 'en';
}

/**
 * One reminder status, from facts only. kind: unsupported | blocked | other-card | off |
 * unconfirmed (scheduled, no test seen on this phone) | on (a test arrived here).
 */
export function reminderStatus({ supported, permission, on, sameCard, testedAt, times = '' }) {
  if (!supported) return { kind: 'unsupported', text: "This browser can't show reminders. On iPhone, add PharmHub to your Home Screen first, then open it from there." };
  if (on && sameCard && permission !== 'granted') {
    return { kind: 'blocked', text: 'Notifications are not allowed on this phone now, so no reminder will appear. Allow notifications for PharmHub, then press Save times.' };
  }
  if (permission === 'denied') return { kind: 'blocked', text: 'Notifications are blocked on this phone. Reminders cannot appear until you allow them in browser settings.' };
  if (on && !sameCard) return { kind: 'other-card', text: 'Reminders on this phone are for a different card. Turn them on here to switch them to this card.' };
  if (!on) return { kind: 'off', text: 'Reminders are off on this phone.' };
  if (!testedAt) return { kind: 'unconfirmed', text: `Reminders scheduled${times ? ` for ${times}` : ''}, but not confirmed on this phone yet. Send a test reminder and check that it arrives.` };
  const at = new Date(testedAt);
  return { kind: 'on', text: `Reminders on${times ? ` for ${times}` : ''}. A test reminder arrived on this phone on ${at.toDateString()}. They need the phone to be online.` };
}
