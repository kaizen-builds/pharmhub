// Generates the phrase clips that have no recording yet, or whose line was reworded, with the Spitch speech API.
//   SPITCH_API_KEY=... node scripts/gen-voices.mjs [lang ...]
// Each line is generated on its own, trimmed, loudness-matched and saved as 24 kHz mono 64 kbps MP3
// in public/audio/<lang>/, and added to that language's manifest. Needs ffmpeg. Never commit the key.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { studioKeys, phraseText } from '../public/js/phrases.js';

const VOICE = { en: 'lina', pcm: 'ufoma', ig: 'obinna', yo: 'femi', ha: 'amina' };
const CODE = { en: 'en', pcm: null, ig: 'ig', yo: 'yo', ha: 'ha' }; // Pidgin: let the voice decide
const key = process.env.SPITCH_API_KEY;
if (!key) throw new Error('Set SPITCH_API_KEY');
const langs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VOICE);
const tmp = mkdtempSync(join(tmpdir(), 'voices-'));

for (const lang of langs) {
  const dir = new URL(`../public/audio/${lang}/`, import.meta.url);
  const manifestUrl = new URL('manifest.json', dir);
  const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8'));
  manifest.texts ||= {};
  // Missing clips, and clips made from words that have since been reworded.
  const todo = studioKeys(lang).filter((k) => !manifest.clips[k] || (manifest.texts[k] != null && manifest.texts[k] !== phraseText(k, lang)));
  for (const k of todo) {
    const text = phraseText(k, lang);
    const body = { text, voice: VOICE[lang], format: 'mp3', ...(CODE[lang] ? { language: CODE[lang] } : {}) };
    const res = await fetch('https://api.spitch.app/v1/speech', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${lang}/${k}: ${res.status} ${await res.text()}`);
    const raw = join(tmp, 'raw.mp3');
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    const file = `${k.replace('@', '-')}.mp3`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw,
      '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-18:TP=-1.5:LRA=11',
      '-ac', '1', '-ar', '24000', '-b:a', '64k', '-map_metadata', '-1', new URL(file, dir).pathname]);
    manifest.clips[k] = file;
    manifest.texts[k] = text;
    console.log(`${lang}/${file}  ${text}`);
  }
  writeFileSync(manifestUrl, `${JSON.stringify(manifest, null, 1)}\n`);
}
rmSync(tmp, { recursive: true, force: true });
