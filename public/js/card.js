import { LANGS } from './phrases.js';
import { decodeRx, SAMPLE, checkupDate, formatDate, parseISO, todayISO } from './rx.js';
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

function loadCard() {
  const code = decodeURIComponent(location.hash.slice(1));
  if (code === 'sample') return { rx: SAMPLE, sample: true };
  if (code) {
    const rx = decodeRx(code);
    if (rx) { store.set('pharmhub:card', code); return { rx, sample: false }; }
    return { rx: null, broken: true };
  }
  const saved = store.get('pharmhub:card');
  if (saved) {
    const rx = decodeRx(saved);
    if (rx) { history.replaceState(null, '', `#${saved}`); return { rx, sample: false }; }
  }
  return { rx: null };
}

let state = loadCard();
let lang = state.rx ? (store.get('pharmhub:lang') || state.rx.l) : 'en';
let script = [];

function emptyHTML(broken) {
  return `<div class="empty">
      <h1>${broken ? "This card link is incomplete" : 'No medicine card on this phone yet'}</h1>
      <p>${broken ? 'Part of the link is missing. Scan the QR code on your card again, or ask your pharmacy to resend it.' : 'Scan the QR code your pharmacy gave you. The card opens here and stays on this phone.'}</p>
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
};
const usedSlots = (rx) => ['m', 'a', 'n'].filter((k) => rx.m.some((med) => med.t.includes(k)));

function reminderState() {
  try { return JSON.parse(store.get('pharmhub:reminders') || '{}'); } catch { return {}; }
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
    <div><h2 id="sb-h">Time for your ${SLOT_INFO[slot].label.toLowerCase()} medicine</h2>
    <p>${meds.map((m) => escapeHTML(m.d)).join(', ')}</p></div>
    <button class="say-btn" type="button" id="slot-listen" aria-pressed="false">${ICONS.play}<span>Listen</span></button>
  </section>`;
}

async function render() {
  player.stop();
  const { rx, sample, broken } = state;
  if (!rx) { app.innerHTML = emptyHTML(broken); return; }

  const v = await voiceFor(lang);
  script = cardScript(rx, lang, v.text);
  const langLabel = LANGS.find((l) => l.code === lang).label;

  const meds = rx.m.map((med, i) => {
    const first = script.findIndex((s) => s.seg === i);
    const mine = script.filter((s) => s.seg === i);
    return medCardHTML(med, i, mine, first);
  }).join('');

  const date = checkupDate(rx);
  const checkupStart = script.findIndex((s) => s.seg === 'checkup');
  const checkupCaption = date
    ? script.filter((s) => s.seg === 'checkup').map((s, i) => `<span>${captionHTML(s, checkupStart + i)}</span>`).join(' ')
    : '';
  const days = date ? Math.round((date - parseISO(todayISO())) / 86400000) : 0;

  let note = '';
  if (v.recorded === 0) note = `${langLabel} recordings aren't added yet, so your phone's own voice reads this card for now.`;
  else if (v.recorded < v.total) note = `A few words use your phone's own voice until every ${langLabel} recording is added.`;

  app.innerHTML = `<div class="card-sky"><div class="card-page">
    <div class="card-head">
      ${sample ? '<span class="example-tag">Example card</span>' : '<span></span>'}
      <div class="size-pick" role="group" aria-label="Text size">${SIZES.map(([k, l, name]) => `<button type="button" data-size="${k}" aria-label="${name}" aria-pressed="${document.documentElement.dataset.size === k}">${l}</button>`).join('')}</div>
    </div>
    <div class="card-title">
      <h1>${rx.n ? `Medicine card for ${escapeHTML(rx.n)}` : 'Your medicine card'}</h1>
      <p>${rx.p ? `From ${escapeHTML(rx.p)}, ` : ''}given ${formatDate(parseISO(rx.i), { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    </div>
    <h2 class="pick-label" id="lang-h">Choose your language</h2>
    <div class="lang-pick" role="group" aria-labelledby="lang-h">${LANGS.map((l) => `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === lang}">${l.code === lang ? ICONS.check : ''}${l.label}</button>`).join('')}</div>
    <button class="listen-all" type="button" id="listen" aria-pressed="false">${ICONS.speaker}<span>Listen to everything</span></button>
    ${note ? `<p class="voice-note">${note}</p>` : ''}
    </div></div>
    <div class="card-page">
    ${slotBanner(rx)}
    <div class="med-list">${meds}</div>

    ${date ? `<section class="panel-card" data-seg="checkup" aria-labelledby="ck-h">
      <h2 id="ck-h">${ICONS.calendar}Next check-up</h2>
      <div class="big-date">${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <p>${days > 0 ? `In ${days} day${days === 1 ? '' : 's'}. ` : days === 0 ? 'Today. ' : ''}Bring this card with you.</p>
      <div class="say"><button class="say-btn" type="button" data-play-seg="checkup" aria-label="Hear when your next check-up is" aria-pressed="false">${ICONS.play}<span>Listen</span></button><div class="say-text"><p>${checkupCaption}</p></div></div>
      <div class="actions">
        <a class="btn btn-small" href="${gcalLink(rx, date)}" target="_blank" rel="noopener">${ICONS.calendar}Add to Google Calendar</a>
        <button class="btn btn-small btn-quiet" type="button" id="ics">${ICONS.download}Save to phone calendar</button>
      </div>
    </section>` : ''}

    <section class="panel-card" aria-labelledby="rem-h">
      <h2 id="rem-h">${ICONS.bell}Dose reminders</h2>
      <p>Get a nudge on this phone at each dose time, in ${langLabel}. Change the times to fit your day.</p>
      <div class="rem-times">${usedSlots(rx).map((k) => `<label class="rem-time ${k}"><span>${ICONS[SLOT_INFO[k].icon]}${SLOT_INFO[k].label}</span><input type="time" data-slot="${k}" value="${reminderTimes()[k]}" required></label>`).join('')}</div>
      <div class="actions">
        <button class="btn btn-blue" type="button" id="rem-on">${ICONS.bell}${remindersOnHere() ? 'Save new times' : 'Turn on reminders'}</button>
        ${remindersOnHere() ? '<button class="btn btn-quiet" type="button" id="rem-off">Turn off</button>' : ''}
        <button class="btn btn-small btn-quiet" type="button" id="test-push">Send a test reminder</button>
      </div>
      <p class="status" id="push-status" role="status"></p>
    </section>

    <p class="voice-note" style="margin-top:22px">PharmHub reads out what your pharmacist wrote. If anything is unclear, ask your pharmacist before you take it.</p>
    </div>`;

  wire();
  refreshPushUI();
}

function setPlaying(btn, on) {
  if (!btn) return;
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (btn.id === 'listen') {
    btn.querySelector('span').textContent = on ? 'Stop' : 'Listen to everything';
    btn.querySelector('svg').outerHTML = on ? ICONS.pause : ICONS.speaker;
  } else {
    btn.innerHTML = `${on ? ICONS.pause : ICONS.play}<span>${on ? 'Stop' : 'Listen'}</span>`;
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
    store.set('pharmhub:lang', lang);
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
    if (!res.ok) throw new Error('Reminders aren\'t set up on the server yet.');
    const { publicKey } = await res.json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  }
  return sub;
}

async function refreshPushUI() {
  const on = app.querySelector('#rem-on');
  if (!on) return;
  if (!pushSupported()) {
    on.disabled = true;
    app.querySelector('#test-push').disabled = true;
    pushStatus("This browser can't show reminders. On iPhone, add PharmHub to your Home Screen first, then open it from there.", 'err');
    return;
  }
  if (Notification.permission === 'denied') {
    pushStatus('Notifications are blocked for this site. Turn them on in your browser settings to get reminders.', 'err');
    return;
  }
  const st = reminderState();
  if (st.on && st.card === location.hash) {
    const times = usedSlots(state.rx).map((k) => prettyTime(reminderTimes()[k])).join(', ');
    pushStatus(`Reminders are on: ${times}.`, 'ok');
  }
}

async function turnOnReminders() {
  const btn = app.querySelector('#rem-on');
  try {
    if (!pushSupported()) return;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { pushStatus('Notifications were not allowed, so reminders are off.', 'err'); return; }
    btn.disabled = true;
    pushStatus('Turning on reminders…');
    const sub = await getSubscription(true);
    const rx = state.rx;
    const text = REMINDER_TEXT[lang] || REMINDER_TEXT.en;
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
    if (!res.ok) throw new Error(data.error || 'Reminders could not be turned on.');
    store.set('pharmhub:reminders', JSON.stringify({ on: true, times, card: location.hash }));
    const last = Object.values(slots).map((x) => x.until).sort().pop();
    toast('Reminders are on');
    await render();
    const list = Object.values(slots).map((x) => prettyTime(x.time)).join(', ');
    const ongoing = rx.m.some((m) => m.x === 0);
    pushStatus(`Reminders are on: ${list}${ongoing ? '.' : `, until ${formatDate(parseISO(last), { day: 'numeric', month: 'long' })}.`}`, 'ok');
  } catch (err) {
    if (btn) btn.disabled = false;
    pushStatus(err.message || 'Reminders could not be turned on.', 'err');
  }
}

async function turnOffReminders() {
  try {
    const sub = await getSubscription(false);
    if (sub) {
      await fetch('/api/schedule', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
    }
    store.set('pharmhub:reminders', JSON.stringify({ on: false, times: reminderTimes() }));
    toast('Reminders are off');
    await render();
    pushStatus('Reminders are off on this phone.');
  } catch (err) {
    pushStatus(err.message || 'Reminders could not be turned off.', 'err');
  }
}

async function sendTest() {
  if (!pushSupported()) return;
  try {
    if (Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { pushStatus('Allow notifications first to get a test reminder.', 'err'); return; }
    }
    const sub = await getSubscription(true);
    const v = await voiceFor(lang);
    const med = state.rx.m[0];
    const body = caption(medSentences(med, lang, v.text)[0]);
    pushStatus('Sending a test reminder…');
    const res = await fetch('/api/test-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), title: `Time for ${med.d}`, body, url: `/p${location.hash}`, delay: 4 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'The reminder could not be sent.');
    pushStatus('Test reminder sent. It should pop up in a few seconds.', 'ok');
    toast('Test reminder sent');
  } catch (err) {
    pushStatus(err.message || 'The reminder could not be sent.', 'err');
  }
}

addEventListener('hashchange', () => { state = loadCard(); if (state.rx) lang = store.get('pharmhub:lang') || state.rx.l; render(); });
render();
