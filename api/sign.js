// Signs a card for a registered pharmacy. Body: { code, access }.
// Returns { code, sig, id, pharmacy }: the card as signed (with the registered pharmacy name and a
// card id stamped in) and its signature. The card is checked again here; a refused card is not signed.
import { decodeRx, encodeRx } from '../public/js/rx.js';
import { formProblems } from '../public/js/rxform.js';
import { readJSON } from './_lib/body.js';
import { cardPath, newCardId, pharmacyFor, putRecord, signCode } from './_lib/cards.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  const body = readJSON(req);
  if (!body || typeof body.code !== 'string' || body.code.length > 4000) return res.status(400).json({ error: 'Send the card code.' });
  const pharmacy = pharmacyFor(body.access);
  if (!pharmacy) return res.status(403).json({ error: "That pharmacy access code isn't registered. The card was not signed." });

  const rx = decodeRx(body.code);
  if (!rx) return res.status(400).json({ error: 'The card did not pass validation.' });
  // The same rules as the form, run again on the server.
  const state = { p: rx.p, n: rx.n, l: rx.l, k: rx.k, m: rx.m.map((m) => ({ ...m, checked: m.d })) };
  const problems = formProblems(state).filter((p) => p.field !== 'override');
  if (problems.length) return res.status(422).json({ error: problems.map((p) => p.msg).join(' ') });

  const id = newCardId();
  const signed = encodeRx({ ...rx, p: pharmacy.name, c: id });
  const sig = signCode(signed);
  if (!sig) return res.status(503).json({ error: "Card signing isn't set up on this server yet." });
  await putRecord(cardPath(id), { id, pharmacy: pharmacy.id, issued: rx.i, expires: rx.e, signedAt: new Date().toISOString() });
  return res.status(200).json({ code: signed, sig, id, pharmacy: pharmacy.name });
}
