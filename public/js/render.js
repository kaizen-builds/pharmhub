// Shared markup for a medicine card: the day strip (morning / afternoon / night),
// food and course chips, warnings, and the spoken caption.

import { ICONS, doseGlyph, logoMark } from './icons.js';
import { UNITS, FOOD, WARNINGS } from './phrases.js';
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

// sentences: this medicine's spoken sentences; offset: their index in the full script
export function medCardHTML(med, index, sentences = [], offset = 0) {
  const strip = SLOT.map((s) => {
    const on = med.t.includes(s.c);
    return `<div class="slot ${s.c}${on ? ' on' : ''}">
      <span class="slot-icon">${ICONS[s.icon]}</span>
      <span class="slot-label">${s.label}</span>
      <span class="doses">${on ? doses(med) : '<span class="none" aria-hidden="true">None</span>'}</span>
      <span class="sr-only">${on ? `${qtyLabel(med)} in the ${s.label.toLowerCase()}` : `nothing in the ${s.label.toLowerCase()}`}</span>
    </div>`;
  }).join('');

  const food = FOOD[med.f];
  const chips = [
    food.key ? `<span class="fact">${ICONS.food}${food.label}</span>` : `<span class="fact">${ICONS.food}With or without food</span>`,
    `<span class="fact">${ICONS.calendar}${courseLabel(med)}</span>`,
  ].join('');

  const warns = ['f', 'n', 'k'].filter((c) => med.w.includes(c))
    .map((c) => `<div class="warn">${ICONS.alert}<span>${WARNINGS[c].label}</span></div>`).join('');

  const spoken = sentences.map((s, i) => `<p>${captionHTML(s, offset + i)}</p>`).join('');

  return `<article class="med" data-seg="${index}">
    <div class="med-name">${escapeHTML(med.d)}</div>
    <div class="med-dose">${escapeHTML(qtyLabel(med))} each time</div>
    <div class="daystrip">${strip}</div>
    <div class="facts">${chips}</div>
    ${warns}
    ${spoken ? `<div class="say"><button class="say-btn" type="button" data-play-seg="${index}" aria-label="Hear how to take ${escapeHTML(med.d)}" aria-pressed="false">${ICONS.play}<span>Listen</span></button><div class="say-text">${spoken}</div></div>` : ''}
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
