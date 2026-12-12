// Saves (POST) or removes (DELETE) the dose-reminder schedule for one phone.
import { readJSON, validSubscription } from './_lib/body.js';
import { idFor, saveSchedule, deleteSchedule } from './_lib/store.js';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max);

export default async function handler(req, res) {
  if (!['POST', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ error: 'Use POST or DELETE.' });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(500).json({ error: "Reminders aren't set up on the server yet." });

  const body = readJSON(req);
  if (!body || !validSubscription(body.subscription)) {
    return res.status(400).json({ error: 'This phone has no valid reminder subscription. Turn reminders on again.' });
  }
  const id = idFor(body.subscription.endpoint);

  if (req.method === 'DELETE') {
    await deleteSchedule(id);
    return res.status(200).json({ ok: true });
  }

  const tz = Number(body.tz);
  if (!Number.isInteger(tz) || tz < -840 || tz > 720) return res.status(400).json({ error: 'Unknown time zone.' });
  if (!DATE.test(body.start || '')) return res.status(400).json({ error: 'Missing start date.' });

  const slots = {};
  for (const key of ['m', 'a', 'n']) {
    const s = body.slots && body.slots[key];
    if (!s) continue;
    if (!TIME.test(s.time || '') || !DATE.test(s.until || '')) return res.status(400).json({ error: 'Check the reminder times.' });
    slots[key] = { time: s.time, until: s.until, title: clean(s.title, 80), body: clean(s.body, 200) };
  }
  if (!Object.keys(slots).length) return res.status(400).json({ error: 'No reminder times were chosen.' });

  const { endpoint, keys } = body.subscription;
  await saveSchedule({
    id, tz, start: body.start, slots, sent: {},
    subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    savedAt: new Date().toISOString(),
  });
  return res.status(200).json({ ok: true });
}
