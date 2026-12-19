import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const pub = new URL('../public/', import.meta.url);

test('no page loads a script from another site', () => {
  for (const f of readdirSync(pub).filter((n) => n.endsWith('.html'))) {
    const html = readFileSync(new URL(f, pub), 'utf8');
    const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
    for (const s of srcs) assert.ok(s.startsWith('/'), `${f} loads ${s}`);
  }
});

test('the QR library is the vendored copy, unchanged and cached for offline use', () => {
  const html = readFileSync(new URL('pharmacist.html', pub), 'utf8');
  assert.match(html, /src="\/vendor\/qrcode-generator-1\.4\.4\.js"/);
  const lib = readFileSync(new URL('vendor/qrcode-generator-1.4.4.js', pub));
  const readme = readFileSync(new URL('vendor/README.md', pub), 'utf8');
  const hash = createHash('sha256').update(lib).digest('hex');
  assert.ok(readme.includes(hash), 'vendor/README.md records the file hash');
  assert.match(readFileSync(new URL('sw.js', pub), 'utf8'), /\/vendor\/qrcode-generator-1\.4\.4\.js/);
});
