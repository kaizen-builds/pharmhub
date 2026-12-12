// Returns the public key browsers need to subscribe to push reminders.
export default function handler(req, res) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  res.setHeader('Cache-Control', 'no-store');
  if (!publicKey) return res.status(500).json({ error: "Reminders aren't set up on the server yet." });
  return res.status(200).json({ publicKey });
}
