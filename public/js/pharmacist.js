import { LANGS, QTY_OPTIONS, DAY_OPTIONS, WEEK_OPTIONS, UNITS, TIMES, FOOD, WARNINGS } from './phrases.js';
import { encodeRx, todayISO, checkupDate, formatDate, MAX_MEDS } from './rx.js';
import { medSentences, escapeHTML } from './script.js';
import { voiceFor, Player } from './voice.js';
import { ICONS } from './icons.js';
import { medCardHTML, brandHTML, mountNav, qtyLabel, courseLabel, highlight, toast, registerSW } from './render.js';

registerSW();
mountNav({ href: '/p#sample', label: 'Sample card' });

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

const newMed = () => ({ d: '', q: 1, u: 'tab', t: 'm', f: 'a', x: 5, w: '' });
const state = { p: store.get('pharmhub:pharmacy') || '', n: '', l: 'pcm', k: 2, m: [newMed()] };
let created = false;

const $ = (id) => document.getElementById(id);
const pharmacyInput = $('pharmacy');
const patientInput = $('patient');
pharmacyInput.value = state.p;

const TIME_ICON = { m: 'morning', a: 'afternoon', n: 'night' };
const qtyText = (q) => (q === 0.5 ? '½' : String(q));

function toggle(group, value, label, pressed, extra = '') {
  return `<button type="button" class="toggle ${extra}" data-group="${group}" data-value="${value}" aria-pressed="${pressed}">${label}</button>`;
}

function renderVisitToggles() {
  $('lang-toggles').innerHTML = LANGS.map((l) => toggle('l', l.code, l.label, state.l === l.code)).join('');
  $('checkup-toggles').innerHTML = [toggle('k', 0, 'No check-up', state.k === 0)]
    .concat(WEEK_OPTIONS.map((w) => toggle('k', w, w === 1 ? 'In 1 week' : `In ${w} weeks`, state.k === w))).join('');
}

function medFormHTML(med, i) {
  const days = DAY_OPTIONS.map((d) => `<option value="${d}" ${med.x === d ? 'selected' : ''}>${d === 1 ? '1 day' : `${d} days`}</option>`).join('');
  return `<div class="med-form" data-med="${i}">
    <div class="med-form-head">
      <h3>Medicine ${i + 1}</h3>
      ${state.m.length > 1 ? `<button type="button" class="icon-btn" data-remove="${i}" aria-label="Remove medicine ${i + 1}">${ICONS.trash}</button>` : ''}
    </div>
    <label class="field"><span>Medicine and strength</span>
      <input type="text" data-name="${i}" list="drug-names" maxlength="60" value="${escapeHTML(med.d)}" placeholder="e.g. Amlodipine 5 mg" autocomplete="off">
    </label>
    <div class="row2">
      <fieldset class="field"><legend>How many each time</legend><div class="toggles">${QTY_OPTIONS.map((q) => toggle('q', q, qtyText(q), med.q === q)).join('')}</div></fieldset>
      <fieldset class="field"><legend>Form</legend><div class="toggles">${Object.entries(UNITS).map(([k, u]) => toggle('u', k, u.label, med.u === k)).join('')}</div></fieldset>
    </div>
    <fieldset class="field"><legend>When to take it</legend><div class="toggles">${Object.entries(TIMES).map(([k, t]) => toggle('t', k, `${ICONS[TIME_ICON[k]]}${t.label}`, med.t.includes(k), `t-${k}`)).join('')}</div></fieldset>
    <div class="row2">
      <fieldset class="field"><legend>Food</legend><div class="toggles">${Object.entries(FOOD).map(([k, f]) => toggle('f', k, f.label, med.f === k)).join('')}</div></fieldset>
      <label class="field"><span>How long</span>
        <select data-days="${i}"><option value="0" ${med.x === 0 ? 'selected' : ''}>Every day, don't stop</option>${days}</select>
      </label>
    </div>
    <fieldset class="field" style="margin-bottom:0"><legend>Extra instructions</legend><div class="toggles">${Object.entries(WARNINGS).map(([k, w]) => toggle('w', k, w.label, med.w.includes(k))).join('')}</div></fieldset>
  </div>`;
}

function renderMeds() {
  $('meds').innerHTML = state.m.map(medFormHTML).join('');
  const add = $('add-med');
  add.innerHTML = `${ICONS.plus}Add another medicine`;
  add.hidden = state.m.length >= MAX_MEDS;
}

async function renderPreview() {
  const v = await voiceFor(state.l);
  const meds = state.m.map((m) => ({ ...m, d: m.d.trim() || 'Medicine name' }));
  let offset = 0;
  const html = meds.map((m, i) => {
    const sentences = medSentences(m, state.l, v.text, { index: i, total: meds.length });
    const out = medCardHTML(m, i, sentences, offset);
    offset += sentences.length;
    return out;
  }).join('');
  const date = checkupDate({ i: todayISO(), k: state.k });
  $('preview').innerHTML = html + (date ? `<div class="panel-card"><h2>${ICONS.calendar}Next check-up</h2><div class="big-date">${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>` : '');
  previewSentences = meds.flatMap((m, i) => medSentences(m, state.l, v.text, { index: i, total: meds.length }));
}

let previewSentences = [];
const player = new Player();
$('preview').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-play-seg]');
  if (!btn) return;
  const wasOn = btn.getAttribute('aria-pressed') === 'true';
  player.stop();
  document.querySelectorAll('#preview .say-btn').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.innerHTML = ICONS.play; });
  highlight($('preview'), null);
  if (wasOn) return;
  const seg = Number(btn.dataset.playSeg);
  const first = previewSentences.findIndex((s) => s.seg === seg);
  btn.setAttribute('aria-pressed', 'true');
  btn.innerHTML = ICONS.pause;
  player.play(previewSentences.filter((s) => s.seg === seg), state.l, {
    onWords: (si, idx) => highlight($('preview'), first + si, idx),
    onEnd: () => { btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = ICONS.play; highlight($('preview'), null); },
  });
});

function changed() {
  renderPreview();
  if (created) $('stale').textContent = 'You changed the form. Create the card again to update the QR code.';
}

// ---- Events ----
const form = $('rx-form');
form.addEventListener('click', (e) => {
  const rm = e.target.closest('[data-remove]');
  if (rm) {
    state.m.splice(Number(rm.dataset.remove), 1);
    renderMeds(); changed();
    return;
  }
  const b = e.target.closest('button[data-group]');
  if (!b) return;
  const group = b.dataset.group;
  const medEl = b.closest('[data-med]');
  const raw = b.dataset.value;
  if (!medEl) {
    if (group === 'l') state.l = raw;
    if (group === 'k') state.k = Number(raw);
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    changed();
    return;
  }
  const med = state.m[Number(medEl.dataset.med)];
  if (group === 't' || group === 'w') {
    const has = med[group].includes(raw);
    if (group === 't' && has && med.t.length === 1) { toast('Pick at least one time of day.'); return; }
    med[group] = has ? med[group].replace(raw, '') : med[group] + raw;
    b.setAttribute('aria-pressed', String(!has));
  } else {
    med[group] = group === 'q' ? Number(raw) : raw;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }
  changed();
});

form.addEventListener('input', (e) => {
  const t = e.target;
  if (t === pharmacyInput) { state.p = t.value; store.set('pharmhub:pharmacy', t.value.trim()); }
  else if (t === patientInput) state.n = t.value;
  else if (t.dataset.name != null) state.m[Number(t.dataset.name)].d = t.value;
  else return;
  changed();
});

form.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.days != null) { state.m[Number(t.dataset.days)].x = Number(t.value); changed(); }
});

$('add-med').addEventListener('click', () => {
  if (state.m.length >= MAX_MEDS) return;
  state.m.push(newMed());
  renderMeds(); changed();
  const inputs = document.querySelectorAll('[data-name]');
  inputs[inputs.length - 1]?.focus();
});

// ---- Create the card ----
function plainLine(med) {
  const times = ['m', 'a', 'n'].filter((c) => med.t.includes(c)).map((c) => TIMES[c].label.toLowerCase());
  const when = times.length > 1 ? `${times.slice(0, -1).join(', ')} and ${times[times.length - 1]}` : times[0];
  const food = med.f ? `, ${FOOD[med.f].label.toLowerCase()}` : '';
  const warn = ['f', 'n', 'k'].filter((c) => med.w.includes(c)).map((c) => ` ${WARNINGS[c].label}.`).join('');
  return `${qtyLabel(med)}, ${when}${food}. ${courseLabel(med)}.${warn}`;
}

function qrSVG(text) {
  if (typeof window.qrcode !== 'function') return null;
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('form-error');
  err.textContent = '';
  const missing = state.m.findIndex((m) => !m.d.trim());
  if (missing !== -1) {
    err.textContent = `Add the name of medicine ${missing + 1}.`;
    document.querySelector(`[data-name="${missing}"]`)?.focus();
    return;
  }
  const rx = {
    v: 1, p: state.p.trim(), n: state.n.trim(), l: state.l, i: todayISO(), k: state.k,
    m: state.m.map((m) => ({ ...m, d: m.d.trim() })),
  };
  const url = `${location.origin}/p#${encodeRx(rx)}`;
  const svg = qrSVG(url);
  $('qr').innerHTML = svg || '<p class="status err">The QR code needs an internet connection to draw. The link below still works.</p>';
  $('link').textContent = url;
  const msg = `Your medicine card${rx.p ? ` from ${rx.p}` : ''}. Tap to hear how to take your medicine: ${url}`;
  $('result-actions').innerHTML = `
    <a class="btn btn-small" href="${escapeHTML(url)}" target="_blank" rel="noopener">${ICONS.open}Open patient card</a>
    <a class="btn btn-small btn-sun" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ICONS.chat}Send on WhatsApp</a>
    <button class="btn btn-small btn-quiet" type="button" id="copy">${ICONS.copy}Copy link</button>
    <button class="btn btn-small btn-quiet" type="button" id="print">${ICONS.print}Print card</button>`;
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast('Copy failed. Select the link and copy it.'); }
  });
  $('print').addEventListener('click', () => window.print());

  const date = checkupDate(rx);
  $('print-card').innerHTML = `
    <div class="pc-head">${brandHTML('/')}<strong>${escapeHTML(rx.p)}</strong></div>
    <div class="pc-body">
      <div><div class="qr">${svg || ''}</div><p class="scan">Scan to hear how to take your medicine</p><p>Pidgin, Igbo, Yorùbá, Hausa or English</p></div>
      <div>
        <h1>${rx.n ? `Medicine card for ${escapeHTML(rx.n)}` : 'Medicine card'}</h1>
        <p>Given ${formatDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <ul>${rx.m.map((m) => `<li><strong>${escapeHTML(m.d)}:</strong> ${escapeHTML(plainLine(m))}</li>`).join('')}</ul>
        ${date ? `<p><strong>Next check-up:</strong> ${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Bring this card.</p>` : ''}
      </div>
    </div>`;

  created = true;
  $('stale').textContent = '';
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});

renderVisitToggles();
renderMeds();
renderPreview();
