// Is a signed card still valid? GET /api/card-status?id=<card id>. Says only "revoked" or not.
import { getRecord, revokedPath, validCardId } from './_lib/cards.js';

export default async function handler(req, res) {
  const id = (req.query && req.query.id) || new URL(req.url, 'http://x').searchParams.get('id');
  if (!validCardId(id)) return res.status(400).json({ error: 'Not a card id.' });
  res.setHeader('Cache-Control', 'no-store');
  const r = await getRecord(revokedPath(id));
  return res.status(200).json(r ? { revoked: true, at: r.at } : { revoked: false });
}
