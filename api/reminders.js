// Runs on a schedule (see vercel.json). For now it only confirms the schedule
// runs; sending dose reminders from stored schedules is the next build step.
export default function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  console.log('reminders cron ran', new Date().toISOString());
  return res.status(200).json({ ok: true, ranAt: new Date().toISOString(), sent: 0 });
}
