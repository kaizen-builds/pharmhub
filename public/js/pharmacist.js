import { LANGS, QTY_OPTIONS, DAY_OPTIONS, WEEK_OPTIONS, UNITS, TIMES, FOOD, WARNINGS, ADDRESS } from './phrases.js';
import { todayISO, checkupDate, formatDate, parseISO, MAX_MEDS } from './rx.js';
import { medSentences, escapeHTML } from './script.js';
import { voiceFor, Player } from './voice.js';
import { ICONS } from './icons.js';
import { medCardHTML, brandHTML, mountNav, qtyLabel, courseLabel, highlight, toast, registerSW } from './render.js';
import { newMed, initialState, formProblems, buildRx, cardCode, isStale, readBack, previewBlocks } from './rxform.js';
import { ui } from './ui.js';
import { checkMedicine, FORMULARY_OPTIONS, shorthandIn } from './formulary.js';
import { addEntry, setTeachBack, summary, toCSV } from './pilot.js';

registerSW();
mountNav({ href: '/p#sample', label: 'Sample card' });

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Nothing clinical starts filled in: the pharmacist chooses every value (see rxform.js).
const state = initialState(store.get('pharmhub:pharmacy') || '');
const $ = (id) => document.getElementById(id);

// ---- Pilot log (this computer only): time per card and teach-back, no names or doses ----
const readLog = () => { try { return JSON.parse(store.get('pharmhub:pilotlog') || '[]'); } catch { return []; } };
const writeLog = (log) => { store.set('pharmhub:pilotlog', JSON.stringify(log)); renderPilot(); };
let formStartedAt = null; // first touch of the form since the last card
function renderPilot() {
  const el = $('pilot-log');
  if (!el) return;
  const s = summary(readLog());
  el.querySelector('[data-pilot-summary]').textContent = s.cards
    ? `${s.cards} card${s.cards === 1 ? '' : 's'} logged. Median ${s.medianSeconds} s from first tap to card. Teach-back said right first time: ${s.teachBackPass} of ${s.teachBackDone}.`
    : 'No cards logged on this computer yet.';
}
let createdCode = null; // the exact card behind the QR code on screen
let createdDay = null;
let signed = null; // { id, pharmacy } of the signed card on screen, so it can be cancelled
const accessInput = $('access');
try { accessInput.value = sessionStorage.getItem('pharmhub:access') || ''; } catch { /* private mode */ }
accessInput.addEventListener('input', () => { try { sessionStorage.setItem('pharmhub:access', accessInput.value.trim()); } catch { /* ignore */ } });

async function api(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `The server said no (${res.status}).`);
  return data;
}

/** Cancels the signed card on screen (when it is replaced, or on request). Returns true if cancelled. */
async function cancelSigned() {
  if (!signed) return false;
  const { id } = signed;
  try { await api('/api/revoke', { id, access: accessInput.value.trim() }); signed = null; return true; } catch { return false; }
}

const pharmacyInput = $('pharmacy');
const patientInput = $('patient');
pharmacyInput.value = state.p;
$('drug-names').innerHTML = FORMULARY_OPTIONS.map((o) => `<option value="${escapeHTML(o)}"></option>`).join('');

const TIME_ICON = { m: 'morning', a: 'afternoon', n: 'night' };
const qtyText = (q) => (q === 0.5 ? '½' : String(q));
const complete = (m) => m.d.trim() && m.q != null && m.u && m.t && m.f != null && m.x != null;

function toggle(group, value, label, pressed, extra = '') {
  return `<button type="button" class="toggle ${extra}" data-group="${group}" data-value="${value}" aria-pressed="${pressed}">${label}</button>`;
}

function renderVisitToggles() {
  $('lang-toggles').innerHTML = LANGS.map((l) => toggle('l', l.code, l.label, state.l === l.code)).join('');
  $('address-toggles').innerHTML = Object.entries(ADDRESS).map(([k, a]) => toggle('a', k, `${a.label} <span class="toggle-sub">${a.note}</span>`, state.a === k)).join('');
  $('address-field').hidden = state.l !== 'ha';
  $('checkup-toggles').innerHTML = [toggle('k', 0, 'No check-up', state.k === 0)]
    .concat(WEEK_OPTIONS.map((w) => toggle('k', w, w === 1 ? 'In 1 week' : `In ${w} weeks`, state.k === w))).join('');
}

function checkHTML(med, i) {
  const name = med.d.trim();
  if (!name) return '';
  const sh = shorthandIn(name);
  if (sh) {
    return `<div class="field-note warn" role="alert"><p>${ICONS.alert}Dosing shorthand in the name (${escapeHTML(sh)}). Put only the name and strength here, and use the buttons below for the dose, times and days. This can't be overridden.</p></div>`;
  }
  const c = checkMedicine(name);
  if (c.status === 'known') return `<p class="field-note ok">${ICONS.check}On this pharmacy's medicine list.</p>`;
  return `<div class="field-note warn" role="alert">
    <p>${ICONS.alert}${escapeHTML(c.message)}</p>
    ${c.suggestion ? `<button type="button" class="btn btn-small btn-quiet" data-suggest="${i}" data-value="${escapeHTML(c.suggestion)}">Use ${escapeHTML(c.suggestion)}</button>` : ''}
    <label class="confirm"><input type="checkbox" data-override="${i}" ${med.checked === name ? 'checked' : ''}> I checked "${escapeHTML(name)}" and it is right</label>
  </div>`;
}

// Duplicates and contradictory choices, shown on the medicine itself as soon as they happen.
function conflictHTML(i) {
  const ps = formProblems(state).filter((p) => p.med === i && ['duplicate', 'ingredient', 'maxdose', 'conflict'].includes(p.field));
  if (!ps.length) return '';
  return `<div class="field-note warn" role="alert">${ps.map((p) => `<p>${ICONS.alert}${escapeHTML(p.msg.replace(/^Medicine \d+: /, ''))}</p>`).join('')}</div>`;
}

function medFormHTML(med, i) {
  const days = DAY_OPTIONS.map((d) => `<option value="${d}" ${med.x === d ? 'selected' : ''}>${d === 1 ? '1 day' : `${d} days`}</option>`).join('');
  return `<div class="med-form" data-med="${i}">
    <div class="med-form-head">
      <h3>Medicine ${i + 1}</h3>
      ${state.m.length > 1 ? `<button type="button" class="icon-btn" data-remove="${i}" aria-label="Remove medicine ${i + 1}">${ICONS.trash}</button>` : ''}
    </div>
    <label class="field"><span>Medicine and strength</span>
      <input type="text" data-name="${i}" list="drug-names" maxlength="60" value="${escapeHTML(med.d)}" placeholder="Start typing, e.g. Amlodipine 5 mg" autocomplete="off">
    </label>
    <div data-check="${i}">${checkHTML(med, i)}</div>
    <div data-conflict="${i}" aria-live="polite">${conflictHTML(i)}</div>
    <div class="row2">
      <fieldset class="field"><legend>How many each time</legend><div class="toggles">${QTY_OPTIONS.map((q) => toggle('q', q, qtyText(q), med.q === q)).join('')}</div></fieldset>
      <fieldset class="field"><legend>Form</legend><div class="toggles">${Object.entries(UNITS).map(([k, u]) => toggle('u', k, u.label, med.u === k)).join('')}</div></fieldset>
    </div>
    <fieldset class="field"><legend>When to take it</legend><div class="toggles">${Object.entries(TIMES).map(([k, t]) => toggle('t', k, `${ICONS[TIME_ICON[k]]}${t.label}`, med.t.includes(k), `t-${k}`)).join('')}</div></fieldset>
    <div class="row2">
      <fieldset class="field"><legend>Food</legend><div class="toggles">${['b', 'a', ''].map((k) => toggle('f', k, FOOD[k].label, med.f === k)).join('')}</div></fieldset>
      <label class="field"><span>How long</span>
        <select data-days="${i}"><option value="" ${med.x == null ? 'selected' : ''} disabled>Choose how long</option><option value="0" ${med.x === 0 ? 'selected' : ''}>Every day, don't stop</option>${days}</select>
      </label>
    </div>
    <fieldset class="field" style="margin-bottom:0"><legend>Extra instructions (optional)</legend><div class="toggles">${Object.entries(WARNINGS).map(([k, w]) => toggle('w', k, w.label, med.w.includes(k))).join('')}</div></fieldset>
  </div>`;
}

function renderMeds() {
  $('meds').innerHTML = state.m.map(medFormHTML).join('');
  const add = $('add-med');
  add.innerHTML = `${ICONS.plus}Add another medicine`;
  add.hidden = state.m.length >= MAX_MEDS;
}

// The live preview shows and speaks only what the form says right now.
// - Every change stops anything playing and bumps previewRun, so a slow render that finishes late
//   (voices load asynchronously) is thrown away instead of drawing old instructions over new ones.
// - A medicine with a safety problem (over the daily maximum, the same ingredient twice, shorthand,
//   an unconfirmed name, contradictory choices) gets no instructions and no Listen button.
// - It is written in the patient's language, headings included, like the card itself.
let previewSentences = [];
let previewRun = 0;
async function renderPreview() {
  const run = ++previewRun;
  const lang = state.l || 'en';
  const t = (key, vars) => ui(lang, key, vars);
  const v = await voiceFor(lang);
  if (run !== previewRun) return; // the form changed while the voices loaded
  const blocked = previewBlocks(state);
  const sentences = [];
  let offset = 0;
  const html = state.m.map((m, i) => {
    const name = escapeHTML(m.d.trim() || `Medicine ${i + 1}`);
    if (blocked.has(i)) {
      return `<article class="med pending blocked" data-seg="${i}" data-blocked="true"><div class="med-name">${name}</div>
        <div class="field-note warn" role="alert"><p>${ICONS.alert}<span><strong>Not shown or read out.</strong> ${blocked.get(i).map((m) => escapeHTML(m.charAt(0).toUpperCase() + m.slice(1))).join(' ')}</span></p></div></article>`;
    }
    if (!complete(m)) {
      return `<article class="med pending" data-seg="${i}"><div class="med-name">${name}</div><p class="voice-note">Choose every option for this medicine to see and hear it.</p></article>`;
    }
    const mine = medSentences({ ...m, d: m.d.trim() }, lang, v.text, { index: i, total: state.m.length, address: state.a });
    sentences.push(...mine);
    const out = medCardHTML({ ...m, d: m.d.trim() }, i, mine, offset, { lang, address: state.a });
    offset += mine.length;
    return out;
  }).join('');
  const date = state.k ? checkupDate({ i: todayISO(), k: state.k }) : null;
  previewSentences = sentences;
  $('preview').dataset.code = previewCode();
  $('preview').innerHTML = (state.l ? '' : '<p class="voice-note">Choose the patient\'s language to hear the card in it.</p>')
    + html + (date ? `<div class="panel-card"><h2>${ICONS.calendar}${escapeHTML(t('checkup'))}</h2><div class="big-date">${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>` : '');
}

// What the preview was drawn from: compared again before anything is read out.
const previewCode = () => JSON.stringify([state.l, state.a, state.k, state.m.map((m) => [m.d.trim(), m.q, m.u, m.t, m.f, m.x, m.w, m.checked])]);

function stopPreview() {
  player.stop();
  document.querySelectorAll('#preview .say-btn').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.innerHTML = ICONS.play; });
  highlight($('preview'), null);
}

const player = new Player();
$('preview').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-play-seg]');
  if (!btn) return;
  const wasOn = btn.getAttribute('aria-pressed') === 'true';
  stopPreview();
  if (wasOn) return;
  const seg = Number(btn.dataset.playSeg);
  // Never read out a preview that no longer matches the form, or a medicine the form now blocks.
  if ($('preview').dataset.code !== previewCode() || previewBlocks(state).has(seg)) { renderPreview(); return; }
  const first = previewSentences.findIndex((s) => s.seg === seg);
  const lines = previewSentences.filter((s) => s.seg === seg);
  if (first < 0 || !lines.length) return;
  btn.setAttribute('aria-pressed', 'true');
  btn.innerHTML = ICONS.pause;
  player.play(lines, state.l || 'en', {
    onWords: (si, idx) => highlight($('preview'), first + si, idx),
    onEnd: () => { btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = ICONS.play; highlight($('preview'), null); },
  });
});

// ---- The created card: locked the moment the form no longer matches it ----
function syncResult() {
  if (createdCode == null) return;
  const stale = isStale(createdCode, state, createdDay);
  $('result').classList.toggle('stale', stale);
  $('stale').hidden = !stale;
  $('stale').innerHTML = stale
    ? `${ICONS.alert}<span><strong>This QR code is out of date.</strong> The form changed after it was made, so it shows the old instructions. Open, WhatsApp, copy and print are off until you create the card again.</span>`
    : '';
  $('res-h').textContent = stale ? 'Old card: do not give this one' : 'Patient card ready';
  $('result-actions').querySelectorAll('a, button').forEach((el) => {
    if (el.tagName === 'A') {
      if (stale) {
        if (el.getAttribute('href')) el.dataset.href = el.getAttribute('href');
        el.removeAttribute('href');
        el.setAttribute('aria-disabled', 'true');
        el.tabIndex = -1;
      } else if (el.dataset.href) {
        el.setAttribute('href', el.dataset.href);
        el.removeAttribute('aria-disabled');
        el.removeAttribute('tabindex');
      }
    } else el.disabled = stale;
  });
  $('print-card').dataset.stale = String(stale);
}

function closeReadback() {
  $('readback').hidden = true;
  $('readback').innerHTML = '';
}

function changed() {
  stopPreview(); // never keep reading instructions the pharmacist just changed
  closeReadback(); // a confirmation only counts for the exact form it was given for
  state.m.forEach((_, i) => { const el = document.querySelector(`[data-conflict="${i}"]`); if (el) el.innerHTML = conflictHTML(i); });
  renderPreview();
  syncResult();
}

// ---- Events ----
const form = $('rx-form');
form.addEventListener('click', (e) => {
  const sug = e.target.closest('[data-suggest]');
  if (sug) {
    const i = Number(sug.dataset.suggest);
    state.m[i].d = sug.dataset.value;
    state.m[i].checked = '';
    renderMeds(); changed();
    return;
  }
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
    if (group === 'l') { state.l = raw; $('address-field').hidden = raw !== 'ha'; }
    if (group === 'a') state.a = raw;
    if (group === 'k') state.k = Number(raw);
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    changed();
    return;
  }
  const med = state.m[Number(medEl.dataset.med)];
  if (group === 't' || group === 'w') {
    const has = med[group].includes(raw);
    med[group] = has ? med[group].replace(raw, '') : med[group] + raw;
    b.setAttribute('aria-pressed', String(!has));
  } else {
    med[group] = group === 'q' ? Number(raw) : raw;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }
  changed();
});

form.addEventListener('pointerdown', () => { formStartedAt ??= Date.now(); }, true);
form.addEventListener('input', (e) => {
  formStartedAt ??= Date.now();
  const t = e.target;
  if (t === pharmacyInput) { state.p = t.value; store.set('pharmhub:pharmacy', t.value.trim()); }
  else if (t === patientInput) state.n = t.value;
  else if (t.dataset.name != null) {
    const i = Number(t.dataset.name);
    state.m[i].d = t.value;
    if (state.m[i].checked !== t.value.trim()) state.m[i].checked = '';
    document.querySelector(`[data-check="${i}"]`).innerHTML = checkHTML(state.m[i], i);
  } else return;
  changed();
});

form.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.days != null) { state.m[Number(t.dataset.days)].x = Number(t.value); changed(); }
  if (t.dataset.override != null) {
    const m = state.m[Number(t.dataset.override)];
    m.checked = t.checked ? m.d.trim() : '';
    changed();
  }
  if (t.dataset.confirmMed != null) {
    const boxes = [...document.querySelectorAll('[data-confirm-med]')];
    $('confirm-create').disabled = !boxes.every((x) => x.checked);
  }
});

$('add-med').addEventListener('click', () => {
  if (state.m.length >= MAX_MEDS) return;
  state.m.push(newMed());
  renderMeds(); changed();
  const inputs = document.querySelectorAll('[data-name]');
  inputs[inputs.length - 1]?.focus();
});

// ---- Step 1: check the form. Step 2: read back and confirm each medicine. Step 3: create. ----
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('form-error');
  const problems = formProblems(state);
  if (problems.length) {
    err.innerHTML = `<strong>Not ready yet:</strong><ul>${problems.map((p) => `<li>${escapeHTML(p.msg)}</li>`).join('')}</ul>`;
    const p = problems[0];
    const target = p.med == null ? $({ lang: 'lang-toggles', address: 'address-toggles' }[p.field] || 'checkup-toggles') : document.querySelector(`[data-med="${p.med}"]`);
    target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    closeReadback();
    syncResult();
    return;
  }
  err.innerHTML = '';
  openReadback();
  syncResult();
});

function openReadback() {
  const rb = readBack(state);
  const el = $('readback');
  el.innerHTML = `<h2 id="rb-h">Read it back to the patient</h2>
    <p>Say each line out loud and tick each medicine once the patient agrees. The card is made only after every medicine is ticked.</p>
    <ul class="rb-visit">${rb.visit.map((l) => `<li>${escapeHTML(l)}</li>`).join('')}</ul>
    ${rb.meds.map((m, i) => `<div class="rb-med">
      <h3>${escapeHTML(m.title)}</h3>
      <ul>${m.lines.map((l) => `<li>${escapeHTML(l)}</li>`).join('')}</ul>
      <label class="confirm"><input type="checkbox" data-confirm-med="${i}"> I read medicine ${i + 1} back and it is right</label>
    </div>`).join('')}
    <div class="actions">
      <button class="btn" type="button" id="confirm-create" disabled>Create the card</button>
      <button class="btn btn-quiet" type="button" id="confirm-back">Go back and edit</button>
    </div>`;
  el.hidden = false;
  $('confirm-back').addEventListener('click', () => { closeReadback(); $('create').scrollIntoView({ block: 'center' }); });
  $('confirm-create').addEventListener('click', () => {
    const btn = $('confirm-create');
    btn.disabled = true;
    btn.textContent = 'Creating…';
    createCard().finally(() => { if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Create the card'; } });
  });
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function plainLine(med) {
  const times = ['m', 'a', 'n'].filter((c) => med.t.includes(c)).map((c) => TIMES[c].label.toLowerCase());
  const when = times.length > 1 ? `${times.slice(0, -1).join(', ')} and ${times[times.length - 1]}` : times[0];
  const food = med.f ? `, ${FOOD[med.f].label.toLowerCase()}` : ', with or without food';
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

async function createCard() {
  if (formProblems(state).length) return; // the form changed under the read-back
  const today = todayISO();
  const rx = buildRx(state, today);
  const local = cardCode(state, today);
  const access = accessInput.value.trim();
  let hash = local;
  let replaced = false;
  let sig = null;
  const demo = $('demo-unsigned').checked;
  // Signed is the default. An unsigned card is only made when the pharmacist asks for a demo.
  if (!access && !demo) {
    $('form-error').innerHTML = '<strong>Enter your pharmacy access code to sign this card.</strong> A signed card can\'t be changed without the patient\'s phone noticing, and you can cancel it. For a test only, tick "Unsigned demo card".';
    $('form-error').scrollIntoView({ block: 'center' });
    accessInput.focus();
    return;
  }
  if (access) {
    try {
      sig = await api('/api/sign', { code: local, access });
    } catch (err) {
      $('form-error').innerHTML = `<strong>The card was not signed:</strong> ${escapeHTML(err.message)} Check the access code and try again. Nothing was made.`;
      $('form-error').scrollIntoView({ block: 'center' });
      return;
    }
    hash = `${sig.code}.${sig.sig}`;
    rx.p = sig.pharmacy;
  }
  // A new card replaces the one on screen: cancel the old signed one so its link stops working.
  if (signed) replaced = await cancelSigned();
  signed = sig ? { id: sig.id, pharmacy: sig.pharmacy } : null;
  createdCode = local;
  createdDay = today;
  writeLog(addEntry(readLog(), { at: new Date().toISOString(), seconds: (Date.now() - (formStartedAt || Date.now())) / 1000, meds: rx.m.length, lang: rx.l, signed: Boolean(sig) }));
  formStartedAt = null;
  $('teachback').hidden = false;
  $('teachback-status').textContent = '';
  const url = `${location.origin}/p#${hash}`;
  const svg = qrSVG(url);
  $('qr').innerHTML = svg || '<p class="status err">The QR code needs an internet connection to draw. The link below still works.</p>';
  $('link').textContent = url;
  const until = formatDate(parseISO(rx.e), { day: 'numeric', month: 'long', year: 'numeric' });
  $('privacy').innerHTML = `${ICONS.alert}<span>Anyone who has this link can read the card. Send it only to the patient or their carer. It stops opening after ${until}.</span>`;
  $('signed-note').innerHTML = signed
    ? `${ICONS.check}<span><strong>Signed for ${escapeHTML(signed.pharmacy)}.</strong> A changed dose, name or date is refused on the patient's phone.${replaced ? ' The previous card was cancelled.' : ''} <button type="button" class="btn btn-small btn-quiet" id="cancel-card">Cancel this card</button></span>`
    : `${ICONS.alert}<span><strong>Unsigned demo card. Not for patients.</strong> Anyone who edits the link can change what it says, and it can't be cancelled. The patient's phone shows it as not signed.</span>`;
  $('signed-note').className = `privacy-note ${signed ? 'signed' : 'unsigned'}`;
  $('cancel-card')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure !== 'yes') { b.dataset.sure = 'yes'; b.textContent = 'Tap again to cancel it for the patient too'; return; }
    if (await cancelSigned()) {
      $('signed-note').innerHTML = `${ICONS.alert}<span><strong>Cancelled.</strong> This card no longer opens on any phone that is online. Make a new one if needed.</span>`;
      createdCode = '';
      syncResult();
    } else toast('Could not cancel. Check the connection and try again.');
  });
  const msg = `Your medicine card${rx.p ? ` from ${rx.p}` : ''}. Tap to hear how to take your medicine: ${url}`;
  $('result-actions').innerHTML = `
    <a class="btn btn-small" href="${escapeHTML(url)}" target="_blank" rel="noopener">${ICONS.open}Open patient card</a>
    <a class="btn btn-small btn-sun" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ICONS.chat}Send on WhatsApp</a>
    <button class="btn btn-small btn-quiet" type="button" id="copy">${ICONS.copy}Copy link</button>
    <button class="btn btn-small btn-quiet" type="button" id="print">${ICONS.print}Print card</button>`;
  $('copy').addEventListener('click', async () => {
    if (isStale(createdCode, state, createdDay)) return;
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast('Copy failed. Select the link and copy it.'); }
  });
  $('print').addEventListener('click', () => { if (!isStale(createdCode, state, createdDay)) window.print(); });

  const date = checkupDate(rx);
  $('print-card').innerHTML = `
    <p class="pc-stale">This card is out of date. Create it again before printing.</p>
    <div class="pc-head">${brandHTML('/')}<strong>${escapeHTML(rx.p)}</strong></div>
    <div class="pc-body">
      <div><div class="qr">${svg || ''}</div><p class="scan">Scan to hear how to take your medicine</p><p>Pidgin, Igbo, Yorùbá, Hausa or English</p></div>
      <div>
        <h1>${rx.n ? `Medicine card for ${escapeHTML(rx.n)}` : 'Medicine card'}</h1>
        <p>Given ${formatDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric' })}. Valid until ${until}.</p>
        <ul>${rx.m.map((m) => `<li><strong>${escapeHTML(m.d)}:</strong> ${escapeHTML(plainLine(m))}</li>`).join('')}</ul>
        ${date ? `<p><strong>Next check-up:</strong> ${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Bring this card.</p>` : ''}
        <p>Anyone who scans this code can read the card. Keep it with your medicine.</p>
      </div>
    </div>`;

  closeReadback();
  $('result').hidden = false;
  syncResult();
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

renderVisitToggles();
renderMeds();
renderPreview();

// Teach-back: the patient says the dose, times and days back before leaving.
document.querySelectorAll('[data-teach]').forEach((b) => b.addEventListener('click', () => {
  writeLog(setTeachBack(readLog(), b.dataset.teach));
  $('teachback-status').textContent = b.dataset.teach === 'pass'
    ? 'Recorded: said it back right.'
    : 'Recorded: needed another explanation. Go through the card again, then ask once more.';
}));
$('pilot-csv')?.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([toCSV(readLog())], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'pharmhub-pilot-log.csv' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
});
$('pilot-clear')?.addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (b.dataset.sure !== 'yes') { b.dataset.sure = 'yes'; b.textContent = 'Tap again to delete the log'; return; }
  writeLog([]); b.dataset.sure = ''; b.textContent = 'Clear log';
});
renderPilot();
