// Shared markup for a medicine card: the day strip (morning / afternoon / night),
// food and course chips, warnings, and the spoken caption.

import { ICONS, doseGlyph, logoMark } from './icons.js';
import { UNITS, FOOD, WARNINGS, phraseText, variantKey } from './phrases.js';
import { ui } from './ui.js';
import { captionHTML, escapeHTML } from './script.js';

const SLOT = [
  { c: 'm', icon: 'morning', label: 'Morning' },
  { c: 'a', icon: 'afternoon', label: 'Afternoon' },
  { c: 'n', icon: 'night', label: 'Night' },
];

export function qtyLabel(med) {
  const u = UNITS[med.u];
  if (med.q === 0.5) return `Half a ${u.label.toLowerCase().replace(' (5 ml)', '')}`;
  const word = med.q === 1 ? u.label.toLowerCase().replace(' (5 ml)', '') : u.plural;
  return `${med.q} ${word}${med.u === 'spn' ? ' (5 ml each)' : ''}`;
}

function doses(med) {
  if (med.q === 0.5) return doseGlyph(med.u, true);
  return Array.from({ length: med.q }, () => doseGlyph(med.u)).join('');
}

export function courseLabel(med) {
  if (med.x === 0) return 'Every day, ongoing';
  return med.x === 1 ? 'For 1 day' : `For ${med.x} days`;
}

// The dose in the card's language: "2 ƙwaya", "½ hóró òògùn". English keeps its own wording.
function qtyIn(med, lang, address) {
  if (lang === 'en') return qtyLabel(med);
  const u = UNITS[med.u];
  const word = phraseText(variantKey(med.q > 1 ? u.many : u.one, lang, address), lang);
  return `${med.q === 0.5 ? '½' : med.q} ${word}${med.u === 'spn' ? ' (5 ml)' : ''}`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// sentences: this medicine's spoken sentences; offset: their index in the full script.
// lang/address: the patient's language. Safety warnings also show the English underneath.
export function medCardHTML(med, index, sentences = [], offset = 0, { lang = 'en', address = null } = {}) {
  const t = (key, vars) => ui(lang, key, vars);
  const dose = qtyIn(med, lang, address);
  const strip = SLOT.map((s) => {
    const on = med.t.includes(s.c);
    const label = t(`slot_${s.c}`);
    return `<div class="slot ${s.c}${on ? ' on' : ''}">
      <span class="slot-icon">${ICONS[s.icon]}</span>
      <span class="slot-label">${escapeHTML(label)}</span>
      <span class="doses">${on ? doses(med) : `<span class="none" aria-hidden="true">${escapeHTML(t('none'))}</span>`}</span>
      <span class="sr-only">${escapeHTML(on ? `${label}: ${dose}` : `${label}: ${t('none')}`)}</span>
    </div>`;
  }).join('');

  const food = FOOD[med.f];
  const foodText = !food.key ? t('anyFood') : lang === 'en' ? food.label : cap(phraseText(variantKey(food.key, lang, address), lang));
  const course = med.x === 0 ? t('ongoing') : med.x === 1 ? t('forDay') : t('forDays', { n: med.x });
  const chips = [
    `<span class="fact">${ICONS.food}${escapeHTML(foodText)}</span>`,
    `<span class="fact">${ICONS.calendar}${escapeHTML(course)}</span>`,
  ].join('');

  const warns = ['f', 'n', 'k'].filter((c) => med.w.includes(c)).map((c) => {
    if (lang === 'en') return `<div class="warn">${ICONS.alert}<span>${WARNINGS[c].label}</span></div>`;
    const local = phraseText(variantKey(WARNINGS[c].key, lang, address), lang);
    return `<div class="warn">${ICONS.alert}<span>${escapeHTML(local)}<span class="en-copy" lang="en">${WARNINGS[c].label}</span></span></div>`;
  }).join('');

  const spoken = sentences.map((s, i) => `<p>${captionHTML(s, offset + i)}</p>`).join('');

  return `<article class="med" data-seg="${index}">
    <div class="med-name">${escapeHTML(med.d)}</div>
    <div class="med-dose">${escapeHTML(t('eachTime', { dose }))}</div>
    <div class="daystrip">${strip}</div>
    <div class="facts">${chips}</div>
    ${warns}
    ${spoken ? `<div class="say"><button class="say-btn" type="button" data-play-seg="${index}" aria-label="${escapeHTML(t('listen'))}: ${escapeHTML(med.d)}" aria-pressed="false">${ICONS.play}<span>${escapeHTML(t('listen'))}</span></button><div class="say-text">${spoken}</div></div>` : ''}
  </article>`;
}

export function brandHTML(href = '/') {
  return `<a class="brand" href="${href}" aria-label="PharmHub home">${logoMark()}<span class="brand-word">PharmHub</span></a>`;
}

// The floating pill navigation used on every page.
export function mountNav(cta = { href: '/pharmacist', label: 'Make a card' }) {
  // Pass null for no call-to-action button (the patient card).
  const head = document.getElementById('site-head');
  if (!head) return;
  head.className = 'site-head';
  head.innerHTML = `<nav class="float-nav" aria-label="Main">
    ${brandHTML('/')}
    <div class="links">
      <a href="/#how">How it works</a>
      <a href="/#languages">Languages</a>
      <a href="/p#sample">Sample card</a>
      <a href="/studio">Voice studio</a>
    </div>
    ${cta ? `<a class="btn btn-blue btn-small" href="${cta.href}">${cta.label}</a>` : ''}
  </nav>`;
}

export function langSegHTML(langs, current, name = 'Language') {
  return `<div class="seg" role="group" aria-label="${name}">${langs.map((l) => `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === current}">${l.label}</button>`).join('')}</div>`;
}

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Highlight the words currently being spoken.
export function highlight(root, sentenceIndex, tokenIdx) {
  root.querySelectorAll('.w.on').forEach((el) => el.classList.remove('on'));
  if (sentenceIndex == null) return;
  for (const t of tokenIdx) {
    const el = root.querySelector(`.w[data-s="${sentenceIndex}"][data-t="${t}"]`);
    if (el) el.classList.add('on');
  }
}

export function registerSW() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}
