// Sends dose reminders that are due. Call it every few minutes (see README);
// it is safe to call more often, because each reminder is sent once per day.
import webpush from 'web-push';
import { allSchedulePaths, readSchedule, saveSchedule, deleteSchedule } from './_lib/store.js';

const WINDOW_MIN = 90; // a reminder still goes out if the trigger runs up to 90 minutes late

function localNow(tz) {
  const d = new Date(Date.now() - tz * 60000); // tz = getTimezoneOffset(): minutes behind UTC
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export function dueSlots(schedule, now = localNow(schedule.tz)) {
  if (now.date < schedule.start) return [];
  return Object.entries(schedule.slots).filter(([key, s]) => {
    const [h, m] = s.time.split(':').map(Number);
    const at = h * 60 + m;
    return now.date <= s.until && now.minutes >= at && now.minutes < at + WINDOW_MIN && schedule.sent?.[key] !== now.date;
  }).map(([key]) => key);
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, BLOB_READ_WRITE_TOKEN } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT || !BLOB_READ_WRITE_TOKEN) {
    return res.status(500).json({ error: "Reminders aren't set up on the server yet." });
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  let sent = 0; let removed = 0; let checked = 0;
  for (const path of await allSchedulePaths()) {
    let schedule;
    try { schedule = await readSchedule(path); } catch { continue; }
    if (!schedule) continue;
    checked += 1;
    const now = localNow(schedule.tz);

    // Drop schedules whose last reminder day has passed.
    if (Object.values(schedule.slots).every((s) => s.until < now.date)) {
      await deleteSchedule(schedule.id); removed += 1; continue;
    }

    const due = dueSlots(schedule, now);
    if (!due.length) continue;
    let gone = false;
    for (const key of due) {
      const s = schedule.slots[key];
      try {
        await webpush.sendNotification(schedule.subscription,
          JSON.stringify({ title: s.title, body: s.body, url: `/p?slot=${key}`, tag: `pharmhub-${key}` }),
          { TTL: 3600, urgency: 'high' });
        sent += 1;
      } catch (err) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) { gone = true; break; }
        console.error('push failed', err && err.statusCode);
      }
      schedule.sent = { ...(schedule.sent || {}), [key]: now.date };
    }
    if (gone) { await deleteSchedule(schedule.id); removed += 1; } else { await saveSchedule(schedule); }
  }
  return res.status(200).json({ ok: true, checked, sent, removed, ranAt: new Date().toISOString() });
}
