// The public key phones use to check a card's signature.
import { publicJwk } from './_lib/cards.js';

export default function handler(req, res) {
  const jwk = publicJwk();
  if (!jwk) return res.status(503).json({ error: "Card signing isn't set up on this server yet." });
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).json(jwk);
}
