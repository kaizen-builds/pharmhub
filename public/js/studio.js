import { LANGS, studioKeys, phraseText, phraseMeaning } from './phrases.js';
import { idbGet, idbSet, idbDelete, idbEntries } from './idb.js';
import { forgetLocal } from './voice.js';
import { ICONS } from './icons.js';
import { mountNav, langSegHTML, toast, registerSW } from './render.js';
import { escapeHTML } from './script.js';

registerSW();
mountNav();

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Pidgin and Igbo first: English already works with the phone's voice.
const STUDIO_LANGS = ['pcm', 'ig', 'yo', 'ha', 'en'].map((c) => LANGS.find((l) => l.code === c));
let lang = store.get('pharmhub:studio-lang') || 'pcm';
const keysFor = () => studioKeys(lang); // Hausa adds the lines for a woman and the respectful lines
let current = 0;
let done = new Set();
let captions = {};
let recorder = null;
let stream = null;
let chunks = [];
let timerId = null;
let autoStopId = null;
const audio = new Audio();

const MAX_SECONDS = 10;

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  if (!('MediaRecorder' in window)) return null;
  return opts.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
}

const extFor = (type) => (type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm');
const capFor = (key) => captions[key] ?? phraseText(key, lang);

async function load() {
  const clips = await idbEntries('clips', `${lang}/`);
  done = new Set(clips.map((c) => c.key.slice(lang.length + 1)));
  const caps = await idbEntries('captions', `${lang}/`);
  captions = {};
  for (const c of caps) captions[c.key.slice(lang.length + 1)] = c.value;
  const firstTodo = keysFor().findIndex((k) => !done.has(k));
  current = firstTodo === -1 ? 0 : firstTodo;
  renderAll();
}

function renderAll() {
  $('lang-slot').innerHTML = langSegHTML(STUDIO_LANGS, lang, 'Recording language');
  $('lang-slot').querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lang]');
    if (!b || b.dataset.lang === lang) return;
    if (recorder && recorder.state === 'recording') stopRecording(false);
    lang = b.dataset.lang;
    store.set('pharmhub:studio-lang', lang);
    store.set('pharmhub:lang', lang);
    load();
  });
  $('clips').innerHTML = keysFor().map((k, i) => `
    <li class="clip${done.has(k) ? ' done' : ''}${i === current ? ' current' : ''}" data-i="${i}">
      <span class="dot" aria-hidden="true"></span>
      <span><span class="clip-text">${escapeHTML(capFor(k))}</span><br><span class="clip-meaning">${escapeHTML(phraseMeaning(k, lang))}</span></span>
      <span class="clip-actions">
        ${done.has(k) ? `<button class="icon-btn" type="button" data-play="${k}" aria-label="Play ${escapeHTML(phraseMeaning(k, lang))}">${ICONS.play}</button>
        <button class="icon-btn" type="button" data-del="${k}" aria-label="Delete recording of ${escapeHTML(phraseMeaning(k, lang))}">${ICONS.trash}</button>` : ''}
      </span>
    </li>`).join('');
  renderBooth();
  renderProgress();
}

function renderProgress() {
  const n = done.size;
  const total = keysFor().length;
  const label = STUDIO_LANGS.find((l) => l.code === lang).label;
  $('progress-text').textContent = `${n} of ${total} ${label} phrases recorded`;
  $('progress-bar').style.width = `${(n / total) * 100}%`;
  $('download').innerHTML = `${ICONS.download}Download ${label} recordings`;
  $('download').disabled = n === 0;
}

function renderBooth() {
  const key = keysFor()[current];
  $('meaning').textContent = `${current + 1} of ${keysFor().length}: ${phraseMeaning(key, lang)}`;
  $('say-this').textContent = capFor(key);
  $('caption').value = capFor(key);
  const recording = recorder && recorder.state === 'recording';
  $('rec').innerHTML = recording ? `${ICONS.stop}Stop` : `${ICONS.mic}${done.has(key) ? 'Record again' : 'Record'}`;
  $('rec').classList.toggle('recording', !!recording);
  $('play').innerHTML = `${ICONS.play}Play`;
  $('play').disabled = !done.has(key);
  $('next').innerHTML = 'Next phrase';
  document.querySelectorAll('.clip').forEach((li) => li.classList.toggle('current', Number(li.dataset.i) === current));
}

function select(i) {
  if (recorder && recorder.state === 'recording') return;
  current = Math.max(0, Math.min(keysFor().length - 1, i));
  renderBooth();
  document.querySelector(`.clip[data-i="${current}"]`)?.scrollIntoView({ block: 'nearest' });
}

async function playKey(key) {
  const rec = await idbGet('clips', `${lang}/${key}`);
  if (!rec) return;
  const url = URL.createObjectURL(rec.blob);
  audio.src = url;
  audio.onended = () => URL.revokeObjectURL(url);
  audio.play().catch(() => {});
}

async function startRecording() {
  const status = $('mic-status');
  status.textContent = '';
  const mime = pickMime();
  if (mime === null || !navigator.mediaDevices?.getUserMedia) {
    status.textContent = "This browser can't record audio. Try Chrome on Android or a laptop.";
    return;
  }
  try {
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    status.textContent = 'Microphone access was blocked. Allow the microphone for this site in your browser settings, then try again.';
    return;
  }
  chunks = [];
  recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = saveRecording;
  recorder.start();
  const started = Date.now();
  $('timer').textContent = '0.0s';
  timerId = setInterval(() => { $('timer').textContent = `${((Date.now() - started) / 1000).toFixed(1)}s`; }, 100);
  autoStopId = setTimeout(() => stopRecording(true), MAX_SECONDS * 1000);
  renderBooth();
}

let keepNext = true;
function stopRecording(keep = true) {
  keepNext = keep;
  clearInterval(timerId);
  clearTimeout(autoStopId);
  if (recorder && recorder.state === 'recording') recorder.stop();
}

async function saveRecording() {
  const key = keysFor()[current];
  const type = recorder.mimeType || 'audio/webm';
  recorder = null;
  $('timer').textContent = '';
  if (!keepNext || chunks.length === 0) { renderBooth(); return; }
  const blob = new Blob(chunks, { type });
  if (blob.size < 1500) { $('mic-status').textContent = 'That recording was empty. Check your microphone and try again.'; renderBooth(); return; }
  await idbSet('clips', `${lang}/${key}`, { blob, type, ext: extFor(type), at: Date.now() });
  forgetLocal(lang);
  done.add(key);
  const nextTodo = keysFor().findIndex((k, i) => i > current && !done.has(k));
  if (nextTodo !== -1) current = nextTodo;
  renderAll();
  toast('Saved');
}

// ---- Events ----
$('rec').addEventListener('click', () => {
  if (recorder && recorder.state === 'recording') stopRecording(true);
  else startRecording();
});
$('play').addEventListener('click', () => playKey(keysFor()[current]));
$('next').addEventListener('click', () => select(current + 1));

let captionTimer;
$('caption').addEventListener('input', (e) => {
  const key = keysFor()[current];
  const value = e.target.value.trim();
  captions[key] = value || phraseText(key, lang);
  $('say-this').textContent = capFor(key);
  const li = document.querySelector(`.clip[data-i="${current}"] .clip-text`);
  if (li) li.textContent = capFor(key);
  clearTimeout(captionTimer);
  captionTimer = setTimeout(async () => {
    if (value && value !== phraseText(key, lang)) await idbSet('captions', `${lang}/${key}`, value);
    else await idbDelete('captions', `${lang}/${key}`);
    forgetLocal(lang);
  }, 400);
});

$('clips').addEventListener('click', async (e) => {
  const play = e.target.closest('[data-play]');
  if (play) { e.stopPropagation(); playKey(play.dataset.play); return; }
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    await idbDelete('clips', `${lang}/${del.dataset.del}`);
    forgetLocal(lang);
    done.delete(del.dataset.del);
    renderAll();
    return;
  }
  const li = e.target.closest('.clip');
  if (li) select(Number(li.dataset.i));
});

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.target.closest('textarea, input, button, a, select')) return;
  e.preventDefault();
  $('rec').click();
});

$('download').addEventListener('click', async () => {
  const status = $('dl-status');
  if (typeof window.JSZip !== 'function') { status.textContent = "The download tool didn't load. Reload this page and try again."; status.className = 'status err'; return; }
  const zip = new window.JSZip();
  const folder = zip.folder(lang);
  const manifest = { clips: {}, captions: {} };
  const clips = await idbEntries('clips', `${lang}/`);
  for (const { key, value } of clips) {
    const k = key.slice(lang.length + 1);
    const file = `${k.replace('@', '-')}.${value.ext || extFor(value.type || '')}`;
    folder.file(file, value.blob);
    manifest.clips[k] = file;
  }
  for (const k of keysFor()) manifest.captions[k] = capFor(k);
  folder.file('manifest.json', JSON.stringify(manifest, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: `pharmhub-voices-${lang}.zip` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  status.textContent = `Downloaded ${clips.length} recordings. Send this zip to whoever deploys the site, or add the folder to public/audio/.`;
  status.className = 'status ok';
});

load();
