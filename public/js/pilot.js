// The pilot log: what a pharmacy records on its own computer during a pilot.
// One entry per card: when, seconds from first touch of the form to the card, number of
// medicines, language, signed or not, and the teach-back result. No names, no doses.

export function addEntry(log, { at, seconds, meds, lang, signed }) {
  return [...log, { at, seconds: Math.max(0, Math.round(seconds)), meds, lang, signed: Boolean(signed), teach: null }];
}

/** Records the teach-back for the latest card: 'pass' (said it back right) or 'retry' (needed another go). */
export function setTeachBack(log, result) {
  if (!log.length || !['pass', 'retry'].includes(result)) return log;
  const last = { ...log[log.length - 1], teach: result };
  return [...log.slice(0, -1), last];
}

export function summary(log) {
  const secs = log.map((e) => e.seconds).sort((a, b) => a - b);
  const mid = secs.length ? (secs.length % 2 ? secs[(secs.length - 1) / 2] : Math.round((secs[secs.length / 2 - 1] + secs[secs.length / 2]) / 2)) : null;
  const taught = log.filter((e) => e.teach);
  return {
    cards: log.length,
    medianSeconds: mid,
    teachBackDone: taught.length,
    teachBackPass: taught.filter((e) => e.teach === 'pass').length,
  };
}

export function toCSV(log) {
  const rows = [['made_at', 'seconds_to_card', 'medicines', 'language', 'signed', 'teach_back']];
  for (const e of log) rows.push([e.at, e.seconds, e.meds, e.lang, e.signed ? 'yes' : 'no', e.teach || 'not done']);
  return rows.map((r) => r.join(',')).join('\n') + '\n';
}
