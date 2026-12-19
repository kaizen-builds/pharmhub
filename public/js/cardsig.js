// Checks a signed card in the browser (or Node) with WebCrypto. No dependencies.

function bytesFromB64url(s) {
  let b64 = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** True only if `sig` is the server's ECDSA P-256 signature over exactly `code`. */
export async function verifyCard(code, sig, jwk, subtle = globalThis.crypto && globalThis.crypto.subtle) {
  try {
    if (!subtle || !jwk || !sig) return false;
    const raw = bytesFromB64url(sig);
    if (raw.length !== 64) return false;
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, new TextEncoder().encode(code));
  } catch {
    return false;
  }
}
