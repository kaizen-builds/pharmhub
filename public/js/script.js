// Turns a prescription into spoken sentences, one token per recording.
// Word order differs by language. English and Pidgin put the count first ("two tablets").
// Igbo puts it after the noun ("mkpụrụ ọgwụ abụọ") except for one and half ("otu mkpụrụ ọgwụ").
// Yoruba and Hausa put it after the noun ("hóró òògùn méjì", "ƙwaya biyu") except for half.

import { UNITS, TIMES, FOOD, WARNINGS, numKey, variantKey, spokenName } from './phrases.js';

const ORDINALS = ['med_first', 'med_second', 'med_third', 'med_fourth'];

function countFirst(lang, n) {
  if (lang === 'ig') return n <= 1;
  if (lang === 'yo' || lang === 'ha') return n === 0.5;
  return true;
}

// The address (Hausa "ki", "ka" or "ku") picks the right recording for each phrase.
let addr = null;
let curLang = 'en';
function tok(key, text, sep = ' ') {
  const k = variantKey(key, curLang, addr);
  return { key: k, text: text(k), sep };
}

function countPhrase(lang, n, wordOne, wordMany, text) {
  const num = tok(numKey(n), text);
  const word = tok(n === 1 ? wordOne : wordMany, text);
  return countFirst(lang, n) ? [num, word] : [word, num];
}

// One medicine: an optional ordinal, the dose sentence, the course, then warnings.
// The name token has no recording: the phone's voice says it, with units read out in full.
export function medSentences(med, lang, text, { index = 0, total = 1, seg = index, address = null } = {}) {
  addr = address; curLang = lang;
  const out = [];
  const name = { key: `name:${index}`, text: med.d, say: spokenName(med.d), sep: ' ' };
  if (total > 1 && ORDINALS[index]) {
    const ord = tok(ORDINALS[index], text);
    out.push({ seg, tokens: [{ ...ord, text: ord.text.replace(/[.:]\s*$/, '') }, { ...name, sep: ': ' }] });
  } else {
    out.push({ seg, tokens: [tok('med_name', text), name] });
  }

  const unit = UNITS[med.u];
  const dose = [tok('take', text), ...countPhrase(lang, med.q, unit.one, med.q > 1 ? unit.many : unit.one, text)];
  if (med.x !== 1) dose.push(tok('every_day', text)); // "every day in the morning": every morning, said plainly
  const times = ['m', 'a', 'n'].filter((c) => med.t.includes(c)).map((c) => TIMES[c].key);
  times.forEach((key, i) => {
    if (i === 0) dose.push(tok(key, text));
    else if (i === times.length - 1) {
      dose.push(tok('and', text));
      dose.push(tok(key, text));
    } else dose.push(tok(key, text, ', '));
  });
  const food = FOOD[med.f];
  if (food && food.key) dose.push(tok(food.key, text, ', '));
  out.push({ seg, tokens: dose });

  if (med.x === 0) out.push({ seg, tokens: [tok('dur_ongoing', text)] });
  else out.push({ seg, tokens: [tok('for', text), ...countPhrase(lang, med.x, 'word_day', 'word_days', text)] });

  for (const c of ['f', 'n', 'k']) {
    if (med.w.includes(c)) out.push({ seg, tokens: [tok(WARNINGS[c].key, text)], warning: true });
  }
  return out;
}

export function checkupSentences(rx, lang, text) {
  if (!rx.k) return [];
  addr = rx.a; curLang = lang;
  return [
    { seg: 'checkup', tokens: [tok('checkup_in', text), ...countPhrase(lang, rx.k, 'word_week', 'word_weeks', text)] },
    { seg: 'checkup', tokens: [tok('checkup_bring', text)] },
  ];
}

export function cardScript(rx, lang, text) {
  const total = rx.m.length;
  addr = rx.a; curLang = lang;
  const intro = { seg: 'intro', tokens: [tok('intro', text)] };
  const meds = rx.m.flatMap((med, index) => medSentences(med, lang, text, { index, total, address: rx.a }));
  const checkup = checkupSentences(rx, lang, text);
  addr = rx.a; curLang = lang;
  return [intro, ...meds, ...checkup, { seg: 'done', tokens: [tok('done', text)] }];
}

// Plain-text caption for a sentence: joins tokens, capitalises, ends with a full stop.
export function caption(sentence) {
  let s = sentence.tokens.map((t, i) => (i ? t.sep : '') + t.text).join('');
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

// Caption as HTML spans, so the word being spoken can be highlighted.
export function captionHTML(sentence, sentenceIndex) {
  const parts = sentence.tokens.map((t, i) => {
    let txt = t.text;
    if (i === 0) txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    const sep = i ? escapeHTML(t.sep) : '';
    return `${sep}<span class="w" data-s="${sentenceIndex}" data-t="${i}">${escapeHTML(txt)}</span>`;
  });
  const last = sentence.tokens[sentence.tokens.length - 1].text;
  return parts.join('') + (/[.!?]$/.test(last) ? '' : '.');
}

export function escapeHTML(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
