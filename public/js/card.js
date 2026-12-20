import { cardLanguage, reminderStatus } from './cardstate.js';
import { LANGS } from './phrases.js';
import { decodeRx, SAMPLE, checkupDate, formatDate, parseISO, todayISO, isExpired, splitCardHash } from './rx.js';
import { verifyCard } from './cardsig.js';
import { ui, missingUI } from './ui.js';
import { cardScript, medSentences, caption, captionHTML, escapeHTML } from './script.js';
import { voiceFor, Player } from './voice.js';
import { ICONS } from './icons.js';
import { medCardHTML, mountNav, highlight, toast, registerSW } from './render.js';

mountNav(null);
registerSW();

// Text size: saved on this phone, applied before anything renders.
const SIZES = [['m', 'A', 'Normal text'], ['l', 'A+', 'Large text'], ['xl', 'A++', 'Extra large text']];
function applySize(size) { document.documentElement.dataset.size = size; }
try { applySize(localStorage.getItem('pharmhub:size') || 'm'); } catch { applySize('m'); }

const app = document.getElementById('app');
const player = new Player();
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// The card saved on this phone: { code, savedAt }. Older versions stored the bare code.
function savedCard() {
  const raw = store.get('pharmhub:card');
  if (!raw) return null;
  try { const o = JSON.parse(raw); if (o && o.code) return o; } catch { /* older format */ }
  return { code: raw, savedAt: null };
}
function forgetCard() {
  try { ['pharmhub:card', 'pharmhub:lang'].forEach((k) => localStorage.removeItem(k)); } catch { /* private mode */ }
}
const longDate = (iso) => formatDate(parseISO(iso), { day: 'numeric', month: 'long', year: 'numeric' });

function loadCard() {
  const code = decodeURIComponent(location.hash.slice(1)); // "<card>" or "<card>.<signature>"
  if (code === 'sample') return { rx: SAMPLE, sample: true };
  if (code) {
    const rx = decodeRx(splitCardHash(code).code);
    if (!rx) return { rx: null, broken: true };
    if (isExpired(rx)) {
      if (savedCard()?.code === code) forgetCard();
      return { rx: null, expired: rx.e };
    }
    const prev = savedCard();
    store.set('pharmhub:card', JSON.stringify({ code, savedAt: prev?.code === code && prev.savedAt ? prev.savedAt : new Date().toISOString() }));
    return { rx, sample: false };
  }
  const saved = savedCard();
  if (saved) {
    const rx = decodeRx(splitCardHash(saved.code).code);
    if (rx && isExpired(rx)) { forgetCard(); return { rx: null, expired: rx.e, wasSaved: true }; }
    // Never reopen a saved card silently: say where it came from, with a way to clear it.
    if (rx) { history.replaceState(null, '', `#${saved.code}`); return { rx, sample: false, fromSaved: saved.savedAt || true }; }
  }
  return { rx: null };
}

// ---- Signature and revocation ----
const withTimeout = (p, ms = 4000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

async function cardKey() {
  try {
    const res = await withTimeout(fetch('/api/card-key'));
    if (res.ok) { const k = await res.json(); store.set('pharmhub:cardkey', JSON.stringify(k)); return k; }
  } catch { /* offline: use the key saved on an earlier visit */ }
  try { return JSON.parse(store.get('pharmhub:cardkey') || 'null'); } catch { return null; }
}

/**
 * Checks the card's signature and whether its pharmacy cancelled it. A changed card or a cancelled
 * one is refused (and removed from this phone). An unsigned card opens with a clear warning.
 */
async function checkCard(st) {
  if (!st.rx || st.sample) return st;
  const full = decodeURIComponent(location.hash.slice(1));
  const { code, sig } = splitCardHash(full);
  if (!sig) return { ...st, sig: 'unsigned' };
  const key = await cardKey();
  if (!key) return { ...st, sig: 'unchecked' };
  if (!(await verifyCard(code, sig, key))) {
    if (savedCard()?.code === full) forgetCard();
    return { rx: null, forged: true };
  }
  if (!st.rx.c) return { ...st, sig: 'valid', revocation: 'unknown' };
  try {
    const res = await withTimeout(fetch(`/api/card-status?id=${encodeURIComponent(st.rx.c)}`, { cache: 'no-store' }));
    const r = await res.json();
    if (r.revoked) {
      if (savedCard()?.code === full) forgetCard();
      return { rx: null, revoked: r.at || true };
    }
    return { ...st, sig: 'valid', revocation: res.ok ? 'checked' : 'unknown' };
  } catch {
    return { ...st, sig: 'valid', revocation: 'unknown' };
  }
}

let state = { rx: null }; // filled by openCard() below
let lang = 'en';
let script = [];

// Dates: English month names for English, numbers everywhere else so nothing needs translating.
const dateIn = (l, d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => (l === 'en' ? formatDate(d, opts) : d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }));
// A safety line in the patient's language, with the English underneath while translations are drafts.
const safe = (key, vars = {}) => `${escapeHTML(ui(lang, key, vars))}${lang !== 'en' ? `<span class="en-copy" lang="en">${escapeHTML(ui('en', key, vars))}</span>` : ''}`;
const L = (key, vars) => escapeHTML(ui(lang, key, vars));

function emptyHTML(st) {
  if (lang !== 'en') {
    const { broken, expired, cleared, forged, revoked } = st;
    const k = forged ? 'forged' : revoked ? 'revoked' : broken ? 'broken' : expired ? 'expired' : cleared ? 'cleared' : 'empty';
    const date = expired ? dateIn(lang, parseISO(expired)) : '';
    const body = ['forged', 'revoked', 'expired'].includes(k) ? safe(`${k}P`, { date }) : L(`${k}P`, { date });
    return `<div class="empty"><h1>${L(`${k}H`)}</h1><p>${body}</p><a class="btn btn-blue" href="/p#sample">${L('sample')}</a></div>`;
  }
  return emptyHTMLen(st);
}

function emptyHTMLen({ broken, expired, wasSaved, cleared, forged, revoked }) {
  let h = 'No medicine card on this phone yet';
  let p = 'Scan the QR code your pharmacy gave you. The card opens here and stays on this phone until it expires.';
  if (forged) {
    h = 'This card was changed';
    p = "Its signature doesn't match what the pharmacy signed, so someone changed it after it was made. Don't use it. Ask your pharmacy for the card again.";
  } else if (revoked) {
    h = 'Your pharmacy cancelled this card';
    p = `${revoked === true ? 'It' : `It was cancelled on ${formatDate(new Date(revoked), { day: 'numeric', month: 'long', year: 'numeric' })} and`} no longer applies, usually because the medicine changed. Ask your pharmacy for your new card.`;
  } else if (broken) {
    h = "This card link doesn't work";
    p = 'Part of the link is missing or was changed. Scan the QR code on your card again, or ask your pharmacy to resend it.';
  } else if (expired) {
    h = 'This card has expired';
    p = `${wasSaved ? 'The card saved on this phone' : 'This card'} stopped opening after ${longDate(expired)}${wasSaved ? ', so it was removed from this phone' : ''}. Ask your pharmacy for a new card if you still take this medicine.`;
  } else if (cleared) {
    h = 'Card cleared from this phone';
    p = 'The card and its reminders are gone from this phone. Anyone who still has the link can open it again until it expires.';
  }
  return `<div class="empty">
      <h1>${h}</h1>
      <p>${p}</p>
      <a class="btn btn-blue" href="/p#sample">See a sample card</a>
    </div>`;
}

function gcalLink(rx, date) {
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const end = new Date(date); end.setDate(end.getDate() + 1);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Check-up${rx.p ? ` at ${rx.p}` : ''}`,
    dates: `${ymd(date)}/${ymd(end)}`,
    details: 'Bring your PharmHub medicine card.',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function icsFile(rx, date) {
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const end = new Date(date); end.setDate(end.getDate() + 1);
  const esc = (s) => s.replace(/([,;\\])/g, '\\$1');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PharmHub//Medicine card//EN', 'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@pharmhub`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${ymd(end)}`,
    `SUMMARY:${esc(`Check-up${rx.p ? ` at ${rx.p}` : ''}`)}`,
    'DESCRIPTION:Bring your PharmHub medicine card.',
    'BEGIN:VALARM', 'TRIGGER:-P3D', 'ACTION:DISPLAY', 'DESCRIPTION:Check-up in 3 days', 'END:VALARM',
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Check-up tomorrow', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return new Blob([lines.join('\r\n')], { type: 'text/calendar' });
}

// ---------- Dose reminder schedule ----------
const SLOT_INFO = {
  m: { icon: 'morning', label: 'Morning', time: '08:00' },
  a: { icon: 'afternoon', label: 'Afternoon', time: '14:00' },
  n: { icon: 'night', label: 'Night', time: '20:00' },
};
const REMINDER_TEXT = {
  en: { title: 'Time for your medicine', m: 'Your morning medicine.', a: 'Your afternoon medicine.', n: 'Your night medicine.', tap: 'Tap to hear how to take it.' },
  pcm: { title: 'Time don reach to take your medicine', m: 'Your morning medicine.', a: 'Your afternoon medicine.', n: 'Your night medicine.', tap: 'Touch am make you hear how to take am.' },
  ig: { title: 'Oge iji ṅụọ ọgwụ gị eruola', m: 'Ọgwụ ụtụtụ gị.', a: 'Ọgwụ ehihie gị.', n: 'Ọgwụ abalị gị.', tap: 'Pịa ebe a ka ị nụ otú ị ga-esi aṅụ ya.' },
  yo: { title: 'Àkókò ti tó láti lo òògùn rẹ', m: 'Òògùn àárọ̀ rẹ.', a: 'Òògùn ọ̀sán rẹ.', n: 'Òògùn alẹ́ rẹ.', tap: 'Tẹ ibí láti gbọ́ bí o ṣe máa lò ó.' },
  ha: { title: 'Lokacin shan maganinka ya yi', m: 'Maganinka na safe.', a: 'Maganinka na rana.', n: 'Maganinka na dare.', tap: 'Taɓa nan don jin yadda za ka sha shi.' },
  'ha@f': { title: 'Lokacin shan maganinki ya yi', m: 'Maganinki na safe.', a: 'Maganinki na rana.', n: 'Maganinki na dare.', tap: 'Taɓa nan don jin yadda za ki sha shi.' },
  'ha@r': { title: 'Lokacin shan maganinku ya yi', m: 'Maganinku na safe.', a: 'Maganinku na rana.', n: 'Maganinku na dare.', tap: 'Taɓa nan don jin yadda za ku sha shi.' },
};
// Hausa reminders follow the card's address; with none, the respectful form.
const reminderText = (l, a) => (l === 'ha' ? REMINDER_TEXT[a === 'm' ? 'ha' : a === 'f' ? 'ha@f' : 'ha@r'] : REMINDER_TEXT[l] || REMINDER_TEXT.en);
const usedSlots = (rx) => ['m', 'a', 'n'].filter((k) => rx.m.some((med) => med.t.includes(k)));

function reminderState() {
  try { return JSON.parse(store.get('pharmhub:reminders') || '{}'); } catch { return {}; }
}
/** This card's identity on this phone: the code part of the link, without the signature. */
const cardId = () => splitCardHash(decodeURIComponent(location.hash.slice(1))).code || '';
function savedLang() {
  try { return JSON.parse(store.get('pharmhub:lang') || 'null'); } catch { return null; }
}
const remindersOnHere = () => { const st = reminderState(); return Boolean(st.on && st.card === location.hash); };
function reminderTimes() {
  const saved = reminderState().times || {};
  return { m: saved.m || SLOT_INFO.m.time, a: saved.a || SLOT_INFO.a.time, n: saved.n || SLOT_INFO.n.time };
}

// Last day each time of day is needed: the longest course among its medicines.
function lastDay(rx, slot) {
  const start = parseISO(rx.i);
  let last = null;
  for (const med of rx.m.filter((m) => m.t.includes(slot))) {
    const end = new Date(start);
    end.setDate(end.getDate() + (med.x === 0 ? 90 : med.x - 1));
    if (!last || end > last) last = end;
  }
  return last;
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const prettyTime = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

function slotBanner(rx) {
  const slot = new URLSearchParams(location.search).get('slot');
  if (!SLOT_INFO[slot]) return '';
  const meds = rx.m.filter((m) => m.t.includes(slot));
  if (!meds.length) return '';
  return `<section class="slot-banner ${slot}" aria-labelledby="sb-h">
    <span class="slot-banner-icon">${ICONS[SLOT_INFO[slot].icon]}</span>
    <div><h2 id="sb-h">${L(`slotDue_${slot}`)}</h2>
    <p>${meds.map((m) => escapeHTML(m.d)).join(', ')}</p></div>
    <button class="say-btn" type="button" id="slot-listen" aria-pressed="false">${ICONS.play}<span>${L('listen')}</span></button>
  </section>`;
}

let renderRun = 0;
async function render() {
  stopAll();
  const run = ++renderRun;
  const { rx, sample, fromSaved } = state;
  if (!rx) { app.innerHTML = emptyHTML(state); return; }

  const v = await voiceFor(lang);
  // A newer render started while the voices loaded (another language tapped): drop this one,
  // so the words on screen and the words read out are always from the same render.
  if (run !== renderRun) return;
  script = cardScript(rx, lang, v.text);
  const langLabel = LANGS.find((l) => l.code === lang).label;

  const meds = rx.m.map((med, i) => {
    const first = script.findIndex((s) => s.seg === i);
    const mine = script.filter((s) => s.seg === i);
    return medCardHTML(med, i, mine, first, { lang, address: rx.a });
  }).join('');

  const date = checkupDate(rx);
  const checkupStart = script.findIndex((s) => s.seg === 'checkup');
  const checkupCaption = date
    ? script.filter((s) => s.seg === 'checkup').map((s, i) => `<span>${captionHTML(s, checkupStart + i)}</span>`).join(' ')
    : '';
  const days = date ? Math.round((date - parseISO(todayISO())) / 86400000) : 0;

  const missing = missingUI(lang);
  const uiNote = lang === 'en' ? '' : missing.length
    ? `<p class="ui-fallback">Some notes are in English for now. The instructions are spoken in ${langLabel}.</p>`
    : `<p class="ui-fallback">${L('draft')}</p>`;
  const sigNote = sample ? '' : state.sig === 'valid'
    ? `<div class="card-alert ok">${ICONS.check}<div>${L('signed', { p: rx.p })}${state.revocation === 'unknown' ? ` ${L('noRevokeCheck')}` : ''}</div></div>`
    : state.sig === 'unchecked'
      ? `<div class="card-alert info">${ICONS.alert}<div>${L('unchecked')}</div></div>`
      : `<div class="card-alert danger">${ICONS.alert}<div>${safe('unsigned')}</div></div>`;
  const savedText = lang === 'en' && fromSaved !== true
    ? `This card was saved on this phone on ${formatDate(new Date(fromSaved), { day: 'numeric', month: 'long' })}. If it isn't yours, clear it.`
    : ui(lang, 'saved');
  const notices = sample ? '' : `${sigNote}
    ${fromSaved ? `<div class="card-alert info">${ICONS.alert}<div>${escapeHTML(savedText)}<br><button class="btn btn-small btn-quiet" type="button" data-clear>${L('clear')}</button></div></div>` : ''}
    <div class="card-alert warn">${ICONS.alert}<div>${safe('privacy', { date: lang === 'en' ? longDate(rx.e) : dateIn(lang, parseISO(rx.e)) })}${rx.legacy ? ' (This card was made before cards had an end date, so one was added.)' : ''}</div></div>`;

  let note = '';
  if (v.recorded === 0) note = L('voiceNone', { lang: langLabel });
  else if (v.recorded < v.total) note = L('voiceSome', { lang: langLabel });

  app.innerHTML = `<div class="card-sky"><div class="card-page">
    <div class="card-head">
      ${sample ? `<span class="example-tag">${L('example')}</span>` : '<span></span>'}
      <div class="size-pick" role="group" aria-label="${L('textSize')}">${SIZES.map(([k, l, name]) => `<button type="button" data-size="${k}" aria-label="${name}" aria-pressed="${document.documentElement.dataset.size === k}">${l}</button>`).join('')}</div>
    </div>
    <div class="card-title">
      <h1>${rx.n ? L('cardFor', { name: rx.n }) : L('yourCard')}</h1>
      <p>${rx.p ? `${escapeHTML(rx.p)}, ` : ''}${dateIn(lang, parseISO(rx.i))}</p>
    </div>
    <h2 class="pick-label" id="lang-h">${ui(lang, 'chooseLang')}</h2>
    <div class="lang-pick" role="group" aria-labelledby="lang-h">${LANGS.map((l) => `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === lang}">${l.code === lang ? ICONS.check : ''}${l.label}</button>`).join('')}</div>
    <button class="listen-all" type="button" id="listen" aria-pressed="false">${ICONS.speaker}<span>${ui(lang, 'listenAll')}</span></button>
    ${note ? `<p class="voice-note">${note}</p>` : ''}
    ${uiNote}
    </div></div>
    <div class="card-page">
    ${notices}
    ${slotBanner(rx)}
    <div class="med-list">${meds}</div>

    ${date ? `<section class="panel-card" data-seg="checkup" aria-labelledby="ck-h">
      <h2 id="ck-h">${ICONS.calendar}${ui(lang, 'checkup')}</h2>
      <div class="big-date">${lang === 'en' ? formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) : dateIn(lang, date)}</div>
      <p>${days > 1 ? `${L('inDays', { n: days })} ` : days === 1 ? `${L('inDay')} ` : days === 0 ? `${L('today')} ` : ''}${L('bring')}</p>
      <div class="say"><button class="say-btn" type="button" data-play-seg="checkup" aria-label="${L('listen')}: ${L('checkup')}" aria-pressed="false">${ICONS.play}<span>${L('listen')}</span></button><div class="say-text"><p>${checkupCaption}</p></div></div>
      <div class="actions">
        <a class="btn btn-small" href="${gcalLink(rx, date)}" target="_blank" rel="noopener">${ICONS.calendar}${L('gcal')}</a>
        <button class="btn btn-small btn-quiet" type="button" id="ics">${ICONS.download}${L('ics')}</button>
      </div>
    </section>` : ''}

    <section class="panel-card" aria-labelledby="rem-h">
      <h2 id="rem-h">${ICONS.bell}${ui(lang, 'reminders')}</h2>
      <p>${L('remIntro')}</p>
      <div class="rem-times">${usedSlots(rx).map((k) => `<label class="rem-time ${k}"><span>${ICONS[SLOT_INFO[k].icon]}${L(`slot_${k}`)}</span><input type="time" data-slot="${k}" value="${reminderTimes()[k]}" required></label>`).join('')}</div>
      <div class="actions">
        <button class="btn btn-blue" type="button" id="rem-on">${ICONS.bell}${remindersOnHere() ? ui(lang, 'saveTimes') : ui(lang, 'turnOn')}</button>
        ${remindersOnHere() ? `<button class="btn btn-quiet" type="button" id="rem-off">${ui(lang, 'turnOff')}</button>` : ''}
        <button class="btn btn-small btn-quiet" type="button" id="test-push">${ui(lang, 'test')}</button>
      </div>
      <div class="rem-check">
        <p id="perm-state"></p>
        <p id="sched-state"></p>
      </div>
      <p class="status" id="push-status" role="status"></p>
    </section>

    <section class="panel-card" aria-labelledby="gk-h">
      <h2 id="gk-h">${ICONS.alert}${ui(lang, 'goodToKnow')}</h2>
      <p>${safe('missed')}</p>
      <p>${safe('storage')}</p>
      <p><strong>${safe('help')}</strong></p>
      <p class="voice-note">${L('general')}</p>
    </section>

    <p class="voice-note" style="margin-top:22px">${L('ask')}</p>
    ${sample ? '' : `<p style="margin-top:14px"><button class="btn btn-small btn-quiet" type="button" data-clear>${L('clear')}</button></p>`}
    </div>`;

  wire();
  refreshPushUI();
}

function setPlaying(btn, on) {
  if (!btn) return;
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (btn.id === 'listen') {
    btn.querySelector('span').textContent = on ? ui(lang, 'stop') : ui(lang, 'listenAll');
    btn.querySelector('svg').outerHTML = on ? ICONS.pause : ICONS.speaker;
  } else {
    btn.innerHTML = `${on ? ICONS.pause : ICONS.play}<span>${on ? ui(lang, 'stop') : ui(lang, 'listen')}</span>`;
  }
}

function stopAll() {
  player.stop();
  highlight(app, null);
  app.querySelectorAll('[aria-pressed="true"].say-btn, #listen[aria-pressed="true"]').forEach((b) => setPlaying(b, false));
  app.querySelectorAll('.speaking').forEach((el) => el.classList.remove('speaking'));
}

function markSegment(seg) {
  app.querySelectorAll('.speaking').forEach((el) => el.classList.remove('speaking'));
  const el = app.querySelector(`[data-seg="${seg}"]`);
  if (el) {
    el.classList.add('speaking');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

// offset: index of the first sentence in the script, or a list of script indexes
function playRange(sentences, offset, btn) {
  stopAll();
  setPlaying(btn, true);
  player.play(sentences, lang, {
    onWords: (si, idx) => {
      const s = Array.isArray(offset) ? offset[si] : offset + si;
      highlight(app, s, idx);
      markSegment(script[s].seg);
    },
    onEnd: () => stopAll(),
  });
}

function wire() {
  app.querySelector('.size-pick').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-size]');
    if (!b) return;
    applySize(b.dataset.size);
    store.set('pharmhub:size', b.dataset.size);
    app.querySelectorAll('.size-pick button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });

  app.querySelector('.lang-pick').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lang]');
    if (!b) return;
    lang = b.dataset.lang;
    // Remembered for this card only: another card opens in its own prescribed language.
    store.set('pharmhub:lang', JSON.stringify({ card: cardId(), lang }));
    render();
  });

  const listen = app.querySelector('#listen');
  listen.addEventListener('click', () => {
    if (listen.getAttribute('aria-pressed') === 'true') { stopAll(); return; }
    playRange(script, 0, listen);
  });

  app.querySelectorAll('[data-play-seg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') { stopAll(); return; }
      const raw = btn.dataset.playSeg;
      const seg = raw === 'checkup' ? raw : Number(raw);
      const first = script.findIndex((s) => s.seg === seg);
      playRange(script.filter((s) => s.seg === seg), first, btn);
    });
  });

  const ics = app.querySelector('#ics');
  if (ics) {
    ics.addEventListener('click', () => {
      const url = URL.createObjectURL(icsFile(state.rx, checkupDate(state.rx)));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'pharmhub-checkup.ics' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    });
  }

  app.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.sure !== 'yes') {
      b.dataset.sure = 'yes';
      b.textContent = ui(lang, 'tapAgain');
      return;
    }
    clearCard();
  }));

  app.querySelector('#rem-on').addEventListener('click', turnOnReminders);
  app.querySelector('#rem-off')?.addEventListener('click', turnOffReminders);
  app.querySelector('#test-push').addEventListener('click', sendTest);

  const slotListen = app.querySelector('#slot-listen');
  if (slotListen) {
    const slot = new URLSearchParams(location.search).get('slot');
    slotListen.addEventListener('click', () => {
      if (slotListen.getAttribute('aria-pressed') === 'true') { stopAll(); return; }
      const segs = state.rx.m.map((m, i) => (m.t.includes(slot) ? i : -1)).filter((i) => i >= 0);
      const lines = script.filter((s) => segs.includes(s.seg));
      playRange(lines, lines.map((l) => script.indexOf(l)), slotListen);
    });
  }
}

// ---------- Reminders (web push) ----------
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function pushStatus(msg, kind = '') {
  const el = app.querySelector('#push-status');
  if (el) { el.textContent = msg; el.className = `status ${kind}`; }
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function getSubscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) {
    const res = await fetch('/api/vapid');
    if (!res.ok) throw new Error(ui(lang, 'remNoServer'));
    const { publicKey } = await res.json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  }
  return sub;
}

/** The one reminder status, from facts: browser support, permission, what is scheduled here, a test seen. */
function currentReminderStatus() {
  const st = reminderState();
  const times = state.rx ? usedSlots(state.rx).map((k) => prettyTime(reminderTimes()[k])).join(', ') : '';
  return reminderStatus({
    supported: pushSupported(),
    permission: pushSupported() ? Notification.permission : 'default',
    on: Boolean(st.on),
    sameCard: st.card === location.hash,
    testedAt: st.card === location.hash ? st.testedAt || null : null,
    times,
  }, (key, vars) => ui(lang, key, vars), (d) => dateIn(lang, d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
}

function nextReminderText() {
  if (!remindersOnHere()) return '';
  const t = reminderTimes();
  const slots = usedSlots(state.rx);
  const now = new Date();
  let next = null;
  for (let add = 0; add < 2 && !next; add += 1) {
    for (const k of slots) {
      const [h, m] = t[k].split(':').map(Number);
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, h, m);
      if (d > now && d <= lastDay(state.rx, k).setHours(23, 59) && (!next || d < next)) next = d;
    }
  }
  return next ? ui(lang, next.toDateString() === now.toDateString() ? 'nextToday' : 'nextTomorrow', { time: prettyTime(`${next.getHours()}:${next.getMinutes()}`) }) : ui(lang, 'remEnded');
}

let testTimer = null;
let testSentAt = 0;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type !== 'push-shown' || !testSentAt) return;
    clearTimeout(testTimer);
    testSentAt = 0;
    const at = new Date(e.data.at);
    const st = reminderState();
    if (st.on && st.card === location.hash) store.set('pharmhub:reminders', JSON.stringify({ ...st, testedAt: at.toISOString() }));
    pushStatus(ui(lang, 'testArrived', { time: prettyTime(`${at.getHours()}:${at.getMinutes()}`) }), 'ok');
    refreshPushUI();
  });
}

async function refreshPushUI() {
  const on = app.querySelector('#rem-on');
  if (!on) return;
  const r = currentReminderStatus();
  const perm = app.querySelector('#perm-state');
  const sched = app.querySelector('#sched-state');
  if (perm) { perm.innerHTML = safe(r.key, r.vars); perm.className = `rem-status ${r.kind}`; }
  // The next reminder time only when something is really scheduled here and can appear.
  if (sched) sched.textContent = r.kind === 'on' || r.kind === 'unconfirmed' ? nextReminderText() : '';
  if (r.kind === 'unsupported') {
    on.disabled = true;
    app.querySelector('#test-push').disabled = true;
  }
}

async function turnOnReminders() {
  const btn = app.querySelector('#rem-on');
  try {
    if (!pushSupported()) return;
    if (Notification.permission === 'default') pushStatus(ui(lang, 'remAsk'));
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { pushStatus(ui(lang, 'remNotAllowed'), 'err'); refreshPushUI(); return; }
    btn.disabled = true;
    pushStatus(ui(lang, 'remTurningOn'));
    const sub = await getSubscription(true);
    const rx = state.rx;
    const text = reminderText(lang, state.rx.a);
    const times = { ...reminderTimes() };
    app.querySelectorAll('.rem-times input[data-slot]').forEach((input) => { if (input.value) times[input.dataset.slot] = input.value; });
    const slots = {};
    for (const k of usedSlots(rx)) {
      slots[k] = { time: times[k], until: iso(lastDay(rx, k)), title: text.title, body: `${text[k]} ${text.tap}` };
    }
    const res = await fetch('/api/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), tz: new Date().getTimezoneOffset(), start: rx.i, slots }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ui(lang, 'remFailOn'));
    const prev = reminderState();
    store.set('pharmhub:reminders', JSON.stringify({ on: true, times, card: location.hash, testedAt: prev.card === location.hash ? prev.testedAt || null : null }));
    toast(ui(lang, 'remScheduled'));
    await render();
    pushStatus('');
  } catch (err) {
    if (btn) btn.disabled = false;
    pushStatus(err.message || ui(lang, 'remFailOn'), 'err');
  }
}

async function turnOffReminders() {
  try {
    const sub = await getSubscription(false);
    if (sub) {
      await fetch('/api/schedule', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
    }
    store.set('pharmhub:reminders', JSON.stringify({ on: false, times: reminderTimes() }));
    toast(ui(lang, 'remOffToast'));
    await render();
    pushStatus('');
  } catch (err) {
    pushStatus(err.message || ui(lang, 'remFailOff'), 'err');
  }
}

async function sendTest() {
  if (!pushSupported()) return;
  try {
    if (Notification.permission !== 'granted') {
      pushStatus(ui(lang, 'remAsk'));
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { pushStatus(ui(lang, 'testAllow'), 'err'); refreshPushUI(); return; }
    }
    const sub = await getSubscription(true);
    const v = await voiceFor(lang);
    const med = state.rx.m[0];
    const body = caption(medSentences(med, lang, v.text, { address: state.rx.a })[1]); // [0] is the name, [1] the dose
    pushStatus(ui(lang, 'testSending'));
    const res = await fetch('/api/test-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), title: ui(lang, 'testTitle', { name: med.d }), body, url: `/p${location.hash}`, delay: 4 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ui(lang, 'testFail'));
    const sent = new Date();
    testSentAt = sent.getTime();
    pushStatus(ui(lang, 'testSent', { time: prettyTime(`${sent.getHours()}:${sent.getMinutes()}`) }));
    toast(ui(lang, 'testSentToast'));
    clearTimeout(testTimer);
    testTimer = setTimeout(() => {
      if (!testSentAt) return;
      testSentAt = 0;
      pushStatus(ui(lang, 'testLate'), 'err');
    }, 30000);
  } catch (err) {
    pushStatus(err.message || ui(lang, 'testFail'), 'err');
  }
}

async function clearCard() {
  stopAll();
  if (remindersOnHere()) {
    try {
      const sub = pushSupported() ? await getSubscription(false) : null;
      if (sub) await fetch('/api/schedule', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
    } catch { /* the schedule also ends on its own when the course ends */ }
  }
  forgetCard();
  store.set('pharmhub:reminders', JSON.stringify({ on: false }));
  history.replaceState(null, '', '/p');
  state = { rx: null, cleared: true };
  render();
}

async function openCard() {
  state = loadCard();
  if (state.rx && !state.sample && splitCardHash(location.hash).sig) {
    const l = cardLanguage(state.rx, cardId(), savedLang());
    app.innerHTML = `<div class="empty"><h1>${escapeHTML(ui(l, 'checking'))}</h1></div>`;
  }
  state = await checkCard(state);
  lang = state.rx ? cardLanguage(state.rx, cardId(), savedLang()) : 'en';
  render();
}
addEventListener('hashchange', openCard);
openCard();
