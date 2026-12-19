// Signed cards and revocation.
//
// A pharmacy gets an access code. Only a request with a registered code is signed. The server
// re-checks the card, stamps the registered pharmacy name and a random card id into it, and signs
// the exact encoded card with an ECDSA P-256 key (CARD_SIGNING_KEY, a private JWK). Phones verify
// the signature with the public key from /api/card-key, so a changed dose, name or date is refused.
//
// The server stores no medicine data: one small record per signed card (id, pharmacy, dates) so
// the issuing pharmacy can revoke it, and one record per revoked card.
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign as nodeSign, timingSafeEqual } from 'node:crypto';

const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');
export const b64url = (buf) => Buffer.from(buf).toString('base64url');

/** PHARMACY_CODES: "Name:sha256(code);Name 2:sha256(code2)" (names may contain commas). Returns the pharmacy for a code, or null. */
export function pharmacyFor(code, env = process.env) {
  if (typeof code !== 'string' || code.length < 12 || code.length > 200) return null;
  const want = Buffer.from(sha256(code.trim()), 'hex');
  for (const entry of String(env.PHARMACY_CODES || '').split(';')) {
    const at = entry.lastIndexOf(':');
    if (at < 1) continue;
    const name = entry.slice(0, at).trim();
    const hash = entry.slice(at + 1).trim();
    if (!/^[0-9a-f]{64}$/.test(hash)) continue;
    if (timingSafeEqual(Buffer.from(hash, 'hex'), want)) return { name, id: hash.slice(0, 16) };
  }
  return null;
}

function privateKey(env = process.env) {
  if (!env.CARD_SIGNING_KEY) return null;
  try {
    return createPrivateKey({ key: JSON.parse(env.CARD_SIGNING_KEY), format: 'jwk' });
  } catch {
    return null;
  }
}

/** The public half as a JWK, with a short key id so a phone can tell keys apart after rotation. */
export function publicJwk(env = process.env) {
  const k = privateKey(env);
  if (!k) return null;
  const jwk = createPublicKey(k).export({ format: 'jwk' });
  const kid = sha256(`${jwk.x}.${jwk.y}`).slice(0, 12);
  return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, kid, alg: 'ES256' };
}

/** Raw r||s ECDSA signature over the exact card code, base64url (what WebCrypto verifies). */
export function signCode(code, env = process.env) {
  const k = privateKey(env);
  if (!k) return null;
  return b64url(nodeSign('sha256', Buffer.from(code, 'utf8'), { key: k, dsaEncoding: 'ieee-p1363' }));
}

export const newCardId = () => b64url(randomBytes(12));
export const validCardId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{16}$/.test(id);

// ---- storage: Vercel Blob in production, memory when no token (local preview and tests) ----
const memory = new Map();
async function blob() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  return import('@vercel/blob');
}

export async function putRecord(path, value) {
  const b = await blob();
  if (!b) { memory.set(path, JSON.stringify(value)); return; }
  await b.put(path, JSON.stringify(value), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
}

export async function getRecord(path) {
  const b = await blob();
  if (!b) return memory.has(path) ? JSON.parse(memory.get(path)) : null;
  try {
    const r = await b.get(path, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch {
    return null;
  }
}

export const cardPath = (id) => `cards/${id}.json`;
export const revokedPath = (id) => `revoked/${id}.json`;
