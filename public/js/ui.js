// Words on the patient card's buttons and headings, per language.
//
// Review status (see TRANSLATIONS.md):
// - English is the source.
// - Pidgin lines here are drafts that no native-speaker pharmacist has reviewed yet.
// - Igbo, Yorùbá and Hausa only reuse lines that already exist in the phrase set (phrases.js),
//   themselves drafts awaiting review. Everything else falls back to English, and the card says so.
// - Missed-dose, storage and seek-help lines are English only until a pharmacist reviews them.

import { PHRASES } from './phrases.js';

const EN = {
  intro: 'Here is how to take your medicine.',
  chooseLang: 'Choose your language',
  listenAll: 'Listen to everything',
  stop: 'Stop',
  listen: 'Listen',
  checkup: 'Next check-up',
  bring: 'Bring this card with you.',
  reminders: 'Dose reminders',
  turnOn: 'Turn on reminders',
  saveTimes: 'Save new times',
  turnOff: 'Turn off',
  test: 'Send a test reminder',
  ask: 'PharmHub reads out what your pharmacist wrote. If anything is unclear, ask your pharmacist before you take it.',
  goodToKnow: 'Good to know',
  missed: 'If you miss a dose, ask your pharmacist what to do. Do not take two doses at once unless they say so.',
  storage: 'Keep your medicine away from children, in a cool, dry place.',
  help: 'If you feel much worse, have trouble breathing, or get a rash or swelling after a medicine, go to a clinic or hospital now.',
  clear: 'Clear this card from this phone',
};

// Draft Pidgin. Not reviewed by a native-speaker pharmacist yet.
const PCM = {
  intro: PHRASES.intro.pcm,
  chooseLang: 'Choose your language',
  listenAll: 'Hear everything',
  stop: 'Stop',
  listen: 'Hear am',
  checkup: 'Your next check-up',
  bring: PHRASES.checkup_bring.pcm,
  reminders: 'Medicine reminder',
  turnOn: 'Put reminder on',
  saveTimes: 'Save the new time',
  turnOff: 'Off am',
  test: 'Send test reminder',
};

// Only lines that already exist in the phrase set.
const FROM_PHRASES = (l) => ({ intro: PHRASES.intro[l], bring: PHRASES.checkup_bring[l] });

export const UI = { en: EN, pcm: PCM, ig: FROM_PHRASES('ig'), yo: FROM_PHRASES('yo'), ha: FROM_PHRASES('ha') };

/** Text for a key in a language, falling back to English. */
export function ui(lang, key) {
  return (UI[lang] && UI[lang][key]) || EN[key];
}

/** Keys shown in English because the language has no line for them yet. */
export function missingUI(lang) {
  return Object.keys(EN).filter((k) => !(UI[lang] && UI[lang][k]));
}
