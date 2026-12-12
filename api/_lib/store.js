// Reminder schedules, one private blob per phone. A schedule holds the phone's
// push subscription, its time zone and, for each time of day, the time, the
// last day to remind and a short generic message. No medicine names are stored.
import { put, get, del, list } from '@vercel/blob';
import { createHash } from 'node:crypto';

const PREFIX = 'reminders/';

export const idFor = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
const pathFor = (id) => `${PREFIX}${id}.json`;

export async function saveSchedule(schedule) {
  await put(pathFor(schedule.id), JSON.stringify(schedule), {
    access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
  });
}

export async function readSchedule(pathname) {
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return JSON.parse(await new Response(result.stream).text());
}

export async function deleteSchedule(id) {
  try { await del(pathFor(id)); } catch { /* already gone */ }
}

export async function allSchedulePaths() {
  const paths = [];
  let cursor;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    paths.push(...page.blobs.map((b) => b.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return paths;
}
