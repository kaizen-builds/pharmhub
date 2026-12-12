// Sends one reminder to the phone that asked for it, after a short delay,
// so a demo can show the notification arriving.
import webpush from 'web-push';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    return res.status(500).json({ error: "Reminders aren't set up on the server yet." });
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Send JSON.' }); }
  }
  const sub = body.subscription;
  if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://') || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    return res.status(400).json({ error: 'This phone has no valid reminder subscription. Tap "Allow reminders" first.' });
  }

  const title = String(body.title || 'PharmHub').slice(0, 80);
  const text = String(body.body || 'Time for your medicine.').slice(0, 240);
  const url = typeof body.url === 'string' && body.url.startsWith('/') && !body.url.startsWith('//') ? body.url.slice(0, 2000) : '/p';
  const delay = Math.min(Math.max(Number(body.delay) || 0, 0), 6);

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  if (delay) await new Promise((r) => setTimeout(r, delay * 1000));

  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
      JSON.stringify({ title, body: text, url, tag: 'pharmhub-test' }),
      { TTL: 600, urgency: 'high' },
    );
    return res.status(200).json({ ok: true });
  } catch (err) {
    if (err && (err.statusCode === 404 || err.statusCode === 410)) {
      return res.status(410).json({ error: 'This phone\'s reminder link has expired. Tap "Allow reminders" again.' });
    }
    console.error('push failed', err && err.statusCode, err && err.body);
    return res.status(502).json({ error: 'The push service rejected the reminder. Try again in a moment.' });
  }
}
