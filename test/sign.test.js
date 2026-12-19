// Signed cards and revocation, end to end through the API handlers (memory storage, test key).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, webcrypto } from 'node:crypto';
import { encodeRx, decodeRx, splitCardHash } from '../public/js/rx.js';
import { verifyCard } from '../public/js/cardsig.js';

const CODE_A = 'grace-pharmacy-access-code-1';
const CODE_B = 'other-pharmacy-access-code-2';
const h = (s) => createHash('sha256').update(s).digest('hex');
let sign, cardKey, status, revoke;

before(async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.env.CARD_SIGNING_KEY = JSON.stringify(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }));
  process.env.PHARMACY_CODES = `Grace Pharmacy, Yaba:${h(CODE_A)};Other Pharmacy:${h(CODE_B)}`;
  ({ default: sign } = await import('../api/sign.js'));
  ({ default: cardKey } = await import('../api/card-key.js'));
  ({ default: status } = await import('../api/card-status.js'));
  ({ default: revoke } = await import('../api/revoke.js'));
});

function call(handler, { method = 'POST', body, query } = {}) {
  return new Promise((resolve) => {
    const res = {
      headers: {}, code: 200,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(b) { resolve({ code: this.code, body: b }); },
    };
    Promise.resolve(handler({ method, body, query: query || {}, url: '/api/x' }, res));
  });
}

const rx = { v: 2, p: 'Anything I type', n: 'Ada', l: 'en', i: '2026-12-19', k: 2, e: '2027-01-16',
  m: [{ d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'man', f: 'a', x: 5, w: 'f' }] };

test('only a registered pharmacy code gets a signature, and the server sets the pharmacy name', async () => {
  const bad = await call(sign, { body: { code: encodeRx(rx), access: 'not-a-real-code-at-all' } });
  assert.equal(bad.code, 403);
  const ok = await call(sign, { body: { code: encodeRx(rx), access: CODE_A } });
  assert.equal(ok.code, 200);
  assert.equal(decodeRx(ok.body.code).p, 'Grace Pharmacy, Yaba');
  assert.match(decodeRx(ok.body.code).c, /^[A-Za-z0-9_-]{16}$/);
});

test('the server refuses to sign a card that breaks the form rules', async () => {
  const dup = { ...rx, m: [rx.m[0], { ...rx.m[0] }] };
  assert.equal((await call(sign, { body: { code: encodeRx(dup), access: CODE_A } })).code, 422);
  const sh = { ...rx, m: [{ ...rx.m[0], d: 'Amoxicillin 500 mg tds' }] };
  assert.equal((await call(sign, { body: { code: encodeRx(sh), access: CODE_A } })).code, 422);
});

test('a phone accepts the signed card and refuses any edit to it', async () => {
  const key = (await call(cardKey, { method: 'GET' })).body;
  const ok = (await call(sign, { body: { code: encodeRx(rx), access: CODE_A } })).body;
  assert.equal(await verifyCard(ok.code, ok.sig, key, webcrypto.subtle), true);

  // Forge the dose: 1 capsule -> 4 capsules, keep the signature.
  const forged = decodeRx(ok.code);
  forged.m[0].q = 4;
  assert.equal(await verifyCard(encodeRx(forged), ok.sig, key, webcrypto.subtle), false);
  // Push the expiry out.
  assert.equal(await verifyCard(encodeRx({ ...decodeRx(ok.code), e: '2027-12-01' }), ok.sig, key, webcrypto.subtle), false);
  // Garbage signature.
  assert.equal(await verifyCard(ok.code, 'AAAA', key, webcrypto.subtle), false);
  // The hash format splits cleanly.
  assert.deepEqual(splitCardHash(`#${ok.code}.${ok.sig}`), { code: ok.code, sig: ok.sig });
});

test('revocation: only the issuing pharmacy can cancel, and the status says so', async () => {
  const ok = (await call(sign, { body: { code: encodeRx(rx), access: CODE_A } })).body;
  assert.deepEqual((await call(status, { method: 'GET', query: { id: ok.id } })).body, { revoked: false });
  assert.equal((await call(revoke, { body: { id: ok.id, access: CODE_B } })).code, 403);
  assert.equal((await call(revoke, { body: { id: ok.id, access: CODE_A } })).code, 200);
  const st = (await call(status, { method: 'GET', query: { id: ok.id } })).body;
  assert.equal(st.revoked, true);
  assert.equal((await call(status, { method: 'GET', query: { id: '../etc/passwd' } })).code, 400);
});
