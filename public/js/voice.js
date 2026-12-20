// Plays a script of sentences. For each token it uses, in order:
//   1. a recording made in the Voice studio on this device,
//   2. a recording shipped with the site (/audio/<lang>/manifest.json),
//   3. the phone's own text-to-speech, for any words not yet recorded.
// Captions follow the same order, so a corrected Igbo line shows everywhere.

import { PHRASES, phraseText, studioKeys, shippedClipFits } from './phrases.js';
import { idbEntries } from './idb.js';

const manifests = {};
const localClips = {};

async function loadManifest(lang) {
  if (!manifests[lang]) {
    manifests[lang] = fetch(`/audio/${lang}/manifest.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : { clips: {}, captions: {} }))
      .catch(() => ({ clips: {}, captions: {} }));
  }
  return manifests[lang];
}

async function loadLocal(lang) {
  if (!localClips[lang]) {
    localClips[lang] = (async () => {
      const [clips, captions] = await Promise.all([idbEntries('clips', `${lang}/`), idbEntries('captions', `${lang}/`)]);
      const urls = {};
      for (const { key, value } of clips) if (value && value.blob) urls[key.slice(lang.length + 1)] = URL.createObjectURL(value.blob);
      const caps = {};
      for (const { key, value } of captions) if (value) caps[key.slice(lang.length + 1)] = value;
      return { urls, caps };
    })();
  }
  return localClips[lang];
}

// Call after recording so the next playback picks up new clips.
export function forgetLocal(lang) {
  delete localClips[lang];
}

export async function voiceFor(lang) {
  const [m, local] = await Promise.all([loadManifest(lang), loadLocal(lang)]);
  const text = (key) => local.caps[key] || (m.captions && m.captions[key]) || phraseText(key, lang);
  // A shipped clip is used only while it still says the written line. When a line is reworded,
  // its old recording is dropped and the phone's voice reads the new words until it is re-recorded,
  // so what is heard always matches what is shown.
  const clip = (key) => local.urls[key] || (shippedClipFits(m, key, text(key)) ? `/audio/${lang}/${m.clips[key]}` : null);
  const keys = studioKeys(lang);
  const recorded = keys.filter((k) => clip(k)).length;
  // Lines with no recording yet, so the card can say which words use the phone's own voice.
  const missing = keys.filter((k) => !clip(k));
  return { text, clip, recorded, total: keys.length, missing };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickVoice(lang) {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices();
  const want = ['ig', 'yo', 'ha'].includes(lang) ? [lang, 'en-NG', 'en-GB', 'en'] : ['en-NG', 'en-GB', 'en-US', 'en'];
  for (const w of want) {
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith(w.toLowerCase()));
    if (v) return v;
  }
  return voices[0] || null;
}

if ('speechSynthesis' in window) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices());
}

export class Player {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.run = 0;
    this.pending = null;
    this.playing = false;
  }

  stop() {
    this.run += 1;
    this.playing = false;
    try { this.audio.pause(); } catch { /* ignore */ }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (this.pending) { this.pending(); this.pending = null; }
  }

  wait(setup) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; this.pending = null; resolve(); } };
      this.pending = finish;
      setup(finish);
    });
  }

  playUrl(url) {
    return this.wait((finish) => {
      const a = this.audio;
      a.onended = finish;
      a.onerror = finish;
      a.src = url;
      const p = a.play();
      if (p && p.catch) p.catch(finish);
    });
  }

  speak(text, lang) {
    if (!('speechSynthesis' in window) || !text) return sleep(Math.min(4000, 350 + text.length * 55));
    return this.wait((finish) => {
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice(lang);
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = 0.92;
      u.onend = finish;
      u.onerror = finish;
      this.utterance = u; // keep a reference so Chrome fires onend
      speechSynthesis.speak(u);
      // Safety net in case the browser never reports the end.
      setTimeout(finish, 1500 + text.length * 140);
    });
  }

  // sentences: [{ seg, tokens:[{key,text,sep}] }]
  // hooks.onWords(sentenceIndex, tokenIndexes), hooks.onEnd()
  async play(sentences, lang, hooks = {}) {
    this.stop();
    const run = this.run;
    this.playing = true;
    const v = await voiceFor(lang);
    for (let si = 0; si < sentences.length; si += 1) {
      const toks = sentences[si].tokens;
      let i = 0;
      while (i < toks.length) {
        if (run !== this.run) return;
        const url = v.clip(toks[i].key);
        if (url) {
          hooks.onWords?.(si, [i]);
          await this.playUrl(url);
          i += 1;
        } else {
          let j = i;
          while (j < toks.length && !v.clip(toks[j].key)) j += 1;
          const idx = [];
          for (let k = i; k < j; k += 1) idx.push(k);
          hooks.onWords?.(si, idx);
          const text = toks.slice(i, j).map((t, n) => (n ? t.sep : '') + (t.say || t.text)).join('');
          await this.speak(text, lang);
          i = j;
        }
      }
      if (run !== this.run) return;
      await sleep(260);
    }
    if (run !== this.run) return;
    this.playing = false;
    hooks.onEnd?.();
  }
}
