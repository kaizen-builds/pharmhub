// Local preview: serves public/ with Vercel-style clean URLs (/pharmacist -> pharmacist.html).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.webm': 'audio/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
};

// The API handlers run here too (card signing and revocation work without Vercel; reminders still
// need VAPID keys and Vercel Blob). Storage falls back to memory when BLOB_READ_WRITE_TOKEN is unset.
const apiDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'api');
async function api(url, req, res) {
  const name = url.pathname.slice(5).replace(/\/$/, '');
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (!/^[a-z-]+$/.test(name) || !fs.existsSync(path.join(apiDir, `${name}.js`))) return send(404, { error: 'No such API.' });
  let raw = '';
  for await (const chunk of req) raw += chunk;
  let body = {};
  try { body = raw ? JSON.parse(raw) : {}; } catch { body = raw; }
  const { default: handler } = await import(path.join(apiDir, `${name}.js`));
  const shim = {
    statusCode: 200,
    setHeader: (k, v) => res.setHeader(k, v),
    status(c) { this.statusCode = c; return this; },
    json(obj) { send(this.statusCode, obj); return this; },
  };
  try { await handler({ method: req.method, url: req.url, headers: req.headers, body, query: Object.fromEntries(url.searchParams) }, shim); }
  catch (e) { send(500, { error: String(e && e.message || e) }); }
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(url, req, res);
  let file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end('Forbidden'); }
  if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
  else if (!path.extname(file)) file += '.html';
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, () => console.log(`PharmHub running at http://localhost:${port}`));
