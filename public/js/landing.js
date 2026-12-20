// Landing page: sky hero with a live patient card, five playable language cards,
// and small live illustrations built from the same code the real card uses.

import { LANGS } from './phrases.js';
import { medSentences, captionHTML } from './script.js';
import { voiceFor, Player } from './voice.js';
import { ICONS, logoMark } from './icons.js';
import { cloudSVG } from './clouds.js';
import { ui } from './ui.js';
import { medCardHTML, brandHTML, mountNav, langSegHTML, highlight, registerSW } from './render.js';

mountNav();
registerSW();

const player = new Player();
const AMOX = { d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'man', f: 'a', x: 5, w: 'f' };
const AMLO = { d: 'Amlodipine 5 mg', q: 1, u: 'tab', t: 'm', f: 'a', x: 0, w: 'n' };
const PARA = { d: 'Paracetamol 500 mg', q: 2, u: 'tab', t: 'mn', f: 'a', x: 3, w: '' };

const WHERE = {
  en: 'Nigeria’s official language',
  pcm: 'Heard in markets and homes across the country',
  ig: 'Mostly spoken in the South-East',
  yo: 'Mostly spoken in the South-West',
  ha: 'Mostly spoken in the North',
};

/* ---------- Clouds ---------- */
const CLOUDS = { c1: 'big', c2: 'small', c3: 'small', c4: 'long', c5: 'small', k1: 'big', k2: 'long', k3: 'small', k4: 'small' };
for (const [id, kind] of Object.entries(CLOUDS)) {
  const slot = document.getElementById(`cloud-${id}`);
  if (slot) slot.outerHTML = cloudSVG(kind, `cloud ${id}`);
}

/* ---------- Shared playback state ---------- */
let active = null; // { button, root, onStop }
function stopAll() {
  player.stop();
  if (active) {
    active.button.setAttribute('aria-pressed', 'false');
    active.onStop?.();
    highlight(active.root, null);
    active.root.querySelectorAll('.speaking').forEach((el) => el.classList.remove('speaking'));
    active = null;
  }
}

async function play(button, root, sentences, lang, onStop) {
  if (active && active.button === button) { stopAll(); return; }
  stopAll();
  active = { button, root, onStop };
  button.setAttribute('aria-pressed', 'true');
  await player.play(sentences, lang, {
    onWords: (si, idx) => highlight(root, si, idx),
    onEnd: () => stopAll(),
  });
}

/* ---------- Hero lock screen ---------- */
const now = new Date();
document.getElementById('lock-date').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function notifHTML({ title, body, when = 'now' }) {
  return `<div class="notif"><div class="notif-top">${logoMark()}<span>PharmHub</span><span>${when}</span></div>
    <strong>${title}</strong><p>${body}</p></div>`;
}
document.getElementById('notifs').innerHTML = [
  notifHTML({ title: 'Time for your Amlodipine', body: '1 tablet this morning, after food. Tap to hear it in Pidgin.' }),
  notifHTML({ title: 'Amoxicillin: 3 days left', body: 'Finish all of it, even if you feel better.', when: '7:58' }),
].join('');

/* ---------- Hero phone: a live patient card ---------- */
const screen = document.getElementById('phone-screen');
let heroLang = 'pcm';

let heroRun = 0;
async function renderHero() {
  const run = ++heroRun;
  const v = await voiceFor(heroLang);
  if (run !== heroRun) return; // another language was tapped while the voices loaded
  const sentences = medSentences(AMOX, heroLang, v.text);
  screen.innerHTML = `
    <div class="mini-head">${brandHTML('/')}<span class="mini-who">For Mama Chioma</span></div>
    <div class="mini-lang">${langSegHTML(LANGS, heroLang, 'Card language')}</div>
    <button class="listen-all" type="button" aria-pressed="false">${ICONS.speaker}<span>${ui(heroLang, 'listenAll')}</span></button>
    <div class="med-list">${medCardHTML(AMOX, 0, sentences, 0, { lang: heroLang })}</div>`;
  const listen = screen.querySelector('.listen-all');
  const label = listen.querySelector('span');
  const say = screen.querySelector('[data-play-seg]');
  const start = (btn) => {
    screen.querySelector('.med').classList.add('speaking');
    if (btn === listen) label.textContent = ui(heroLang, 'stop');
    play(btn, screen, sentences, heroLang, () => { label.textContent = ui(heroLang, 'listenAll'); });
  };
  listen.addEventListener('click', () => start(listen));
  say.addEventListener('click', () => start(say));
  screen.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    stopAll();
    heroLang = b.dataset.lang;
    renderHero();
  }));
}
renderHero();

/* ---------- Language cards ---------- */
const grid = document.getElementById('lang-grid');
(async () => {
  const cards = await Promise.all(LANGS.map(async (l) => {
    const v = await voiceFor(l.code);
    const sentences = medSentences(AMOX, l.code, v.text).slice(0, 2);
    return { l, sentences };
  }));
  grid.innerHTML = cards.map(({ l, sentences }) => `
    <article class="lang-card" data-code="${l.code}" lang="${l.code === 'pcm' ? 'en' : l.code}">
      <div class="lang-name">${l.label}</div>
      <div class="lang-where">${WHERE[l.code]}</div>
      <p>${sentences.map((s, i) => captionHTML(s, i)).join(' ')}</p>
      <button class="play" type="button" aria-pressed="false" aria-label="Play the ${l.label} instruction"><span class="ic">${ICONS.play}</span><span class="t">Play</span></button>
    </article>`).join('');
  cards.forEach(({ l, sentences }) => {
    const card = grid.querySelector(`[data-code="${l.code}"]`);
    const btn = card.querySelector('.play');
    const t = btn.querySelector('.t');
    btn.addEventListener('click', () => {
      if (!(active && active.button === btn)) t.textContent = 'Stop';
      play(btn, card, sentences, l.code, () => { t.textContent = 'Play'; });
    });
  });
})();

/* ---------- Feature art ---------- */
const tmp = document.createElement('div');
tmp.innerHTML = medCardHTML(PARA, 0, [], 0);
document.getElementById('strip-art').innerHTML = `<div class="strip-card"><div class="med-name">${PARA.d}</div><div class="med-dose">2 tablets each time</div>${tmp.querySelector('.daystrip').outerHTML}</div>`;

document.getElementById('notif-art').innerHTML = `<div class="notif-stage">${notifHTML({ title: 'Time for your Amlodipine', body: '1 tablet now, after food.' })}</div>`;

const checkup = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);
document.getElementById('cal-art').innerHTML = `
  <div class="m">${checkup.toLocaleDateString('en-GB', { month: 'long' })}</div>
  <div class="d">${checkup.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</div>
  <div class="t">Check-up at the clinic. Bring all your medicines.</div>
  <div class="cal-add">${ICONS.calendar}<span>Add to calendar</span></div>`;

(async () => {
  const v = await voiceFor('pcm');
  const s = medSentences(AMLO, 'pcm', v.text);
  const root = document.getElementById('step-say');
  root.innerHTML = `<div class="say say-demo"><button class="say-btn" type="button" aria-pressed="false" aria-label="Play the Pidgin instruction">${ICONS.play}</button><div><p>${captionHTML(s[0], 0)}</p><p>${captionHTML(s[1], 1)}</p></div></div>`;
  root.removeAttribute('aria-hidden');
  const btn = root.querySelector('.say-btn');
  btn.addEventListener('click', () => play(btn, root, s.slice(0, 2), 'pcm'));
})();

/* ---------- Decorative QR codes (the real ones are made on the pharmacist page) ---------- */
function fakeQR(seed = 7) {
  const N = 25;
  let x = seed;
  const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  const inFinder = (r, c) => [[0, 0], [0, N - 7], [N - 7, 0]].some(([fr, fc]) => r >= fr - 1 && r <= fr + 7 && c >= fc - 1 && c <= fc + 7);
  let cells = '';
  for (let r = 0; r < N; r += 1) for (let c = 0; c < N; c += 1) {
    if (!inFinder(r, c) && rnd() < 0.48) cells += `M${c} ${r}h1v1h-1z`;
  }
  const finder = ([r, c]) => `<rect x="${c + 0.5}" y="${r + 0.5}" width="6" height="6" rx="1.6" fill="none" stroke="currentColor"/><rect x="${c + 2}" y="${r + 2}" width="3" height="3" rx=".8" fill="currentColor"/>`;
  return `<svg viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges"><path d="${cells}" fill="currentColor"/>${[[0, 0], [0, N - 7], [N - 7, 0]].map(finder).join('')}</svg>`;
}
document.querySelectorAll('.qr-fake').forEach((el, i) => { el.innerHTML = fakeQR(11 + i * 31); });

/* ---------- Waveform for the voices section ---------- */
const wave = document.getElementById('wave');
wave.innerHTML = Array.from({ length: 40 }, (_, i) => {
  const h = 14 + Math.abs(Math.sin(i * 0.55) * 60 + Math.sin(i * 1.7) * 26);
  return `<i style="height:${Math.min(100, h).toFixed(0)}%"></i>`;
}).join('');

document.getElementById('brand-foot').outerHTML = brandHTML('/');
