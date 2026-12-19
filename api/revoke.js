// Cancels a signed card. Body: { id, access }. Only the pharmacy that signed a card can revoke it.
import { readJSON } from './_lib/body.js';
import { cardPath, getRecord, pharmacyFor, putRecord, revokedPath, validCardId } from './_lib/cards.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  const body = readJSON(req);
  if (!body || !validCardId(body.id)) return res.status(400).json({ error: 'Send the card id.' });
  const pharmacy = pharmacyFor(body.access);
  if (!pharmacy) return res.status(403).json({ error: "That pharmacy access code isn't registered." });
  const card = await getRecord(cardPath(body.id));
  if (!card) return res.status(404).json({ error: 'No signed card with that id.' });
  if (card.pharmacy !== pharmacy.id) return res.status(403).json({ error: 'Only the pharmacy that signed this card can cancel it.' });
  const at = new Date().toISOString();
  await putRecord(revokedPath(body.id), { id: body.id, at });
  return res.status(200).json({ revoked: true, at });
}
