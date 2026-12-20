// Patient card rules kept free of the page, so they are tested: which language a card opens in,
// and one honest reminder status.
import { LANGS } from './phrases.js';
import { ui } from './ui.js';

const en = (key, vars) => ui('en', key, vars);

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
 * t: the card's words in the patient's language (English by default). date: how to write testedAt.
 */
export function reminderStatus({ supported, permission, on, sameCard, testedAt, times = '' }, t = en, date = (d) => d.toDateString()) {
  if (!supported) return { kind: 'unsupported', key: 'remUnsupported', text: t('remUnsupported') };
  if (on && sameCard && permission !== 'granted') {
    return { kind: 'blocked', key: 'remBlockedNow', vars: { save: t('saveTimes') }, text: t('remBlockedNow', { save: t('saveTimes') }) };
  }
  if (permission === 'denied') return { kind: 'blocked', key: 'remBlocked', text: t('remBlocked') };
  if (on && !sameCard) return { kind: 'other-card', key: 'remOther', text: t('remOther') };
  if (!on) return { kind: 'off', key: 'remOff', text: t('remOff') };
  if (!testedAt) return { kind: 'unconfirmed', key: 'remUnconfirmed', vars: { times }, text: t('remUnconfirmed', { times }) };
  const vars = { times, date: date(new Date(testedAt)) };
  return { kind: 'on', key: 'remOn', vars, text: t('remOn', vars) };
}
