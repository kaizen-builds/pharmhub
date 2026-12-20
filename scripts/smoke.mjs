// Browser smoke test for the safety rules. Needs Playwright with Chromium.
//   npm start               (in another terminal)
//   node scripts/smoke.mjs  (BASE=http://localhost:4173 by default, SHOTS=dir to save screenshots)
// Exits 1 on the first failed check.
import { createRequire } from 'node:module';
import { encodeRx } from '../public/js/rx.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

const BASE = process.env.BASE || 'http://localhost:4173';
const SHOTS = process.env.SHOTS || '';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed += 1;
};
const shot = async (page, name, opts = {}) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, ...opts }); };

const proxy = process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null;
const browser = await chromium.launch(proxy ? {
  proxy: { server: `${proxy.protocol}//${proxy.host}`, username: decodeURIComponent(proxy.username), password: decodeURIComponent(proxy.password), bypass: 'localhost,127.0.0.1' },
} : {});
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/cdnjs|Failed to load resource/.test(m.text())) errors.push(m.text()); });
};
// Everything a card needs is served by this site: block every other host to prove it.
const offSite = (ctx) => ctx.route((url) => !/^(localhost|127\.0\.0\.1)$/.test(url.hostname), (r) => r.abort());

// ---------- Pharmacist builder ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await offSite(ctx);
  const p = await ctx.newPage(); watch(p);
  const live = () => p.$$eval('#result-actions a[href], #result-actions button:not([disabled])', (x) => x.length);
  const isStale = () => p.$eval('#result', (r) => r.classList.contains('stale'));
  const pick = (med, group, value) => p.click(`[data-med="${med}"] button[data-group="${group}"][data-value="${value}"]`);

  await p.goto(`${BASE}/pharmacist`);
  await p.waitForSelector('[data-name="0"]');
  check('no clinical choice is pressed by default', (await p.$$('button[aria-pressed="true"]')).length === 0);
  check('duration starts unset', (await p.$eval('[data-days="0"]', (s) => s.value)) === '');

  await p.click('#create');
  const untouched = await p.$$eval('#form-error li', (l) => l.length);
  check('untouched form is blocked', untouched >= 8 && await p.isHidden('#result'), `${untouched} problems`);

  await p.fill('[data-name="0"]', 'Amoxicilin 500 mg');
  await p.click('button[data-group="l"][data-value="ha"]');
  await p.click('button[data-group="k"][data-value="2"]');
  await pick(0, 'q', 1); await pick(0, 'u', 'cap'); await pick(0, 't', 'm'); await pick(0, 't', 'n'); await pick(0, 'f', 'a');
  await p.selectOption('[data-days="0"]', '5');
  await p.click('#create');
  check('misspelled medicine blocks the card', (await p.textContent('#form-error')).includes('not on this pharmacy') && await p.isHidden('#readback'));
  await p.click('[data-suggest="0"]');
  check('suggestion fixes the name', (await p.inputValue('[data-name="0"]')) === 'Amoxicillin 500 mg');

  await p.click('#create');
  check('Hausa asks who the instructions speak to', (await p.textContent('#form-error')).includes('a woman, a man, or respectfully') && await p.isVisible('#address-field'));
  await p.click('button[data-group="a"][data-value="f"]');
  await p.click('#create');
  check('read-back shows before any card', await p.isVisible('#readback') && await p.isHidden('#result'));
  check('create stays disabled until each medicine is confirmed', await p.isDisabled('#confirm-create'));
  const rb = (await p.textContent('#readback')).replace(/\s+/g, ' ');
  check('read-back lists dose, times, food, days, language', ['Amoxicillin 500 mg', '1 capsule', 'After food', 'For 5 days', 'Hausa, speaking to a woman'].every((w) => rb.includes(w)));
  await p.check('[data-confirm-med="0"]');
  await p.click('#confirm-create');
  await p.waitForTimeout(300);
  check('no access code: no card, asks for the code (signed is the default)', (await p.textContent('#form-error')).includes('Enter your pharmacy access code') && await p.isHidden('#result'));
  await p.check('#demo-unsigned'); // an unsigned card only on purpose, as a demo
  await p.click('#confirm-create');
  await p.waitForSelector('#result:not([hidden])');
  check('the demo card is labelled not for patients', (await p.textContent('#signed-note')).includes('Not for patients'));
  await p.waitForTimeout(400);
  check('QR drawn with no CDN (other hosts blocked)', !!(await p.$('#qr svg')));
  check('card created with live share actions', !(await isStale()) && (await live()) === 4);
  check('privacy note names the expiry', /Anyone who has this link.*stops opening after/s.test(await p.textContent('#privacy')));
  await shot(p, 'builder-created');
  check('teach-back step shows after the card', await p.isVisible('#teachback'));
  await p.click('[data-teach="pass"]');
  await p.click('#pilot-log summary');
  check('pilot log records the card and teach-back, no names', /1 card logged\. Median \d+ s .*1 of 1/.test(await p.textContent('[data-pilot-summary]')) && !(await p.evaluate(() => localStorage.getItem('pharmhub:pilotlog'))).includes('Amoxicillin'));

  // The exact stale sequence: edit a medicine, add a second, hit a validation error.
  await pick(0, 'q', 2);
  check('edit after creation marks the card stale', await isStale() && (await live()) === 0);
  await p.click('#add-med');
  check('still stale after adding a medicine', await isStale() && (await live()) === 0);
  await p.click('#create');
  const st = await p.evaluate(() => ({
    errors: document.querySelectorAll('#form-error li').length,
    banner: !document.getElementById('stale').hidden,
    heading: document.getElementById('res-h').textContent,
    print: document.getElementById('print-card').dataset.stale,
  }));
  check('still stale through a validation error', await isStale() && st.errors > 0 && st.banner && /Old card/.test(st.heading) && st.print === 'true' && (await live()) === 0, JSON.stringify(st));
  const before = ctx.pages().length;
  await p.locator('#result-actions a').nth(1).click({ force: true }).catch(() => {});
  await p.waitForTimeout(400);
  const qrOpacity = await p.$eval('#qr svg', (svg) => Number(getComputedStyle(svg).opacity)).catch(() => null);
  check('old QR is greyed out', qrOpacity === null || qrOpacity < 0.5, `opacity ${qrOpacity}`);
  check('disabled WhatsApp link opens nothing', ctx.pages().length === before);
  await p.locator('#result').scrollIntoViewIfNeeded();
  await shot(p, 'builder-stale');

  await p.click('[data-remove="1"]'); await pick(0, 'q', 2);
  await p.click('#create'); await p.check('[data-confirm-med="0"]'); await p.click('#confirm-create');
  await p.waitForTimeout(300);
  check('re-creating restores the actions', !(await isStale()) && (await live()) === 4);
  await ctx.close();
}

// ---------- Patient card (phone size) ----------
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const p = await ctx.newPage(); watch(p);
  const text = async (sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
  const iso = (d) => d.toISOString().slice(0, 10);
  const now = new Date();
  const rx = {
    v: 2, p: 'Smoke Test Pharmacy', n: 'Ada', l: 'ha', i: iso(now), k: 2, e: iso(new Date(now.getTime() + 30 * 864e5)),
    m: [{ d: 'Amoxicillin 500 mg', q: 1, u: 'cap', t: 'man', f: 'a', x: 5, w: 'f' }],
  };
  const fresh = async (url) => { await p.goto(`${BASE}/pharmacist`); await p.goto(url); await p.waitForTimeout(700); };

  await fresh(`${BASE}/p#${encodeRx(rx)}`);
  check('card opens', (await text('h1')).includes('Ada'));
  check('privacy warning with expiry', /Anyone who has this card's link.*stops opening after/.test(await text('.card-alert.warn')));
  check('Hausa page text is marked as a draft', (await text('.ui-fallback')).includes('daftari'));
  check('safety notes in Hausa with the English underneath', (await text('.card-alert.warn')).startsWith('Duk wanda') && (await text('.card-alert.warn .en-copy')).startsWith('Anyone who has'));
  check('warning label is in Hausa, English underneath', /shanye duka/.test(await text('.med .warn')) && (await text('.med .warn .en-copy')).includes('Finish all of it'));
  const said = await text('.med .say-text');
  check('medicine name is spoken in a sentence', said.includes('shi ne Amoxicillin 500 mg'), said);
  check('dose says every day before the times', said.includes('kullum da safe'), said);
  check('no address on the card: respectful Hausa, never the wrong gender', said.includes('Maganinku') && !/\bka\b/.test(said), said);
  check('day strip labels in Hausa', (await text('.daystrip')).includes('Safe') && (await text('.daystrip')).includes('Dare'));
  await fresh(`${BASE}/p#${encodeRx({ ...rx, a: 'f' })}`);
  const toHer = await text('main');
  check('a card for a woman speaks to her with ki', toHer.includes('Maganinki shi ne') && toHer.includes('kin ci abinci') && !/maganinka|\bka\b/.test(toHer), toHer.slice(0, 200));
  await fresh(`${BASE}/p#${encodeRx(rx)}`);
  const fresh0 = await text('#perm-state');
  check('reminder status: off (or blocked) on a fresh phone, nothing scheduled shown', /(Reminders are off on this phone\.|Notifications are blocked)/.test(fresh0) && (await text('#sched-state')) === '', fresh0);
  check('reminder status is in Hausa, English underneath', /^(Tunatarwa a kashe|An toshe sanarwa)/.test(fresh0) && (await text('#perm-state .en-copy')).length > 10, fresh0);
  // Reminders saved as on for this card, but notifications are not allowed: never say scheduled.
  await p.evaluate(() => localStorage.setItem('pharmhub:reminders', JSON.stringify({ on: true, card: location.hash, times: {} })));
  await p.reload(); await p.waitForTimeout(700);
  const blocked = (await text('.rem-check')) + ' ' + (await text('#push-status'));
  check('reminders on but notifications not allowed: says none will appear, no schedule', /no reminder will appear|blocked/.test(blocked) && !/Next reminder|scheduled|are on/i.test(blocked), blocked);
  {
    // Headless Chromium always reports "denied", so stand in for a phone that allowed notifications.
    const p2 = await ctx.newPage();
    await p2.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'granted' }));
    await p2.goto(p.url()); await p2.waitForTimeout(700);
    const unconf = (await p2.textContent('.rem-check')).replace(/\s+/g, ' ');
    check('allowed but never tested: scheduled, not confirmed', /not confirmed on this phone/.test(unconf) && !/Reminders on for|arrived/.test(unconf), unconf);
    await p2.evaluate(() => { const r = JSON.parse(localStorage.getItem('pharmhub:reminders')); localStorage.setItem('pharmhub:reminders', JSON.stringify({ ...r, testedAt: new Date().toISOString() })); });
    await p2.reload(); await p2.waitForTimeout(700);
    const conf = (await p2.textContent('.rem-check')).replace(/\s+/g, ' ');
    check('after a test arrived: on, and says so once', /Reminders on/.test(conf) && /A test reminder arrived/.test(conf) && !/not confirmed|off on this phone/.test(conf), conf);
    await p2.close();
  }
  await p.evaluate(() => localStorage.removeItem('pharmhub:reminders'));
  check('good to know is marked unreviewed', (await text('#gk-h + p ~ .voice-note')).includes('bai duba ta ba tukuna'));
  check('no horizontal scroll at 375px', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  await shot(p, 'patient-card', { fullPage: true });

  // The prescribed language wins: a Hausa choice made on another card must not open a Pidgin card in Hausa.
  const pcm = encodeRx({ ...rx, l: 'pcm', n: 'Pidgin' });
  await p.evaluate(() => localStorage.setItem('pharmhub:lang', 'ha'));
  await fresh(`${BASE}/p#${pcm}`);
  {
    const pc = await text('main');
    check('Pidgin card: reminder heading and status in Pidgin', pc.includes('Medicine reminder') && /Reminder dey off|This phone don block/.test(pc), pc.slice(0, 160));
    check('Pidgin card: spoken lines are the clear ones', pc.includes('Take am for five days') && !pc.includes('Do am for') && !/check-up na in/.test(pc));
  }
  check('Pidgin card opens in Pidgin despite an old saved Hausa choice', (await p.getAttribute('.lang-pick button[aria-pressed="true"]', 'data-lang')) === 'pcm');
  await p.click('.lang-pick button[data-lang="en"]'); await p.waitForTimeout(400);
  await fresh(`${BASE}/p#${encodeRx({ ...rx, l: 'pcm', n: 'Other' })}`);
  check('a language picked on one card does not carry to another card', (await p.getAttribute('.lang-pick button[aria-pressed="true"]', 'data-lang')) === 'pcm');
  await fresh(`${BASE}/p#${pcm}`);
  check('the patient\'s own choice is kept for that same card', (await p.getAttribute('.lang-pick button[aria-pressed="true"]', 'data-lang')) === 'en');
  await fresh(`${BASE}/p#${encodeRx(rx)}`);

  await fresh(`${BASE}/p`);
  check('saved card reopens with a notice', (await text('.card-alert.info')).includes('An ajiye wannan katin'));
  const clear = p.locator('.card-alert.info [data-clear]');
  await clear.click();
  check('clearing asks for a second tap', (await clear.textContent()).includes('Sake taɓawa'));
  await clear.click(); await p.waitForTimeout(300);
  check('card cleared', (await text('h1')).includes('An goge') && (await p.evaluate(() => localStorage.getItem('pharmhub:card'))) === null);
  await fresh(`${BASE}/p`);
  check('cleared card does not come back', (await text('h1')).includes('No medicine card'));

  await fresh(`${BASE}/p#AAAAgarbage`);
  check('broken link is refused', (await text('h1')).includes("doesn't work"));
  await shot(p, 'patient-invalid');

  const old = encodeRx({ ...rx, i: '2025-01-01', e: '2025-01-20' });
  await fresh(`${BASE}/p#${old}`);
  check('expired card shows no medicine', (await text('h1')).includes('expired') && !(await p.$('.med')));
  await shot(p, 'patient-expired');
  await p.evaluate((c) => localStorage.setItem('pharmhub:card', JSON.stringify({ code: c, savedAt: '2025-01-02T00:00:00Z' })), old);
  await fresh(`${BASE}/p`);
  check('expired card saved on the phone is removed and explained', (await text('.empty')).includes('removed from this phone') && (await p.evaluate(() => localStorage.getItem('pharmhub:card'))) === null);
  await ctx.close();
}

// ---------- Second-round rules: duplicates, contradictions, shorthand ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const p = await ctx.newPage(); watch(p);
  const pick = (med, group, value) => p.click(`[data-med="${med}"] button[data-group="${group}"][data-value="${value}"]`);
  const fill = async (i, name, unit = 'cap', days = '5') => {
    await p.fill(`[data-name="${i}"]`, name);
    await pick(i, 'q', 1); await pick(i, 'u', unit); await pick(i, 't', 'm'); await pick(i, 'f', 'a');
    await p.selectOption(`[data-days="${i}"]`, days);
  };
  await p.goto(`${BASE}/pharmacist`);
  await p.waitForSelector('[data-name="0"]');
  await p.click('button[data-group="l"][data-value="en"]'); await p.click('button[data-group="k"][data-value="0"]');
  await fill(0, 'Amoxicillin 500 mg tds');
  check('shorthand in the name has no override', (await p.textContent('[data-check="0"]')).includes("can't be overridden") && !(await p.$('[data-override="0"]')));
  await fill(0, 'Amoxicillin 500 mg');
  await p.click('#add-med'); await fill(1, 'amoxicillin 500mg');
  check('duplicate medicine flagged on the medicine', (await p.textContent('[data-conflict="1"]')).includes('already medicine 1'));
  await p.click('#create');
  check('duplicate blocks the card', (await p.textContent('#form-error')).includes('already medicine 1') && await p.isHidden('#readback'));
  await p.click('[data-remove="1"]');
  // Same ingredient under a brand name
  await p.click('#add-med'); await fill(1, 'Panadol 500 mg', 'tab');
  await p.fill('[data-name="0"]', 'Paracetamol 500 mg'); await pick(0, 'u', 'tab');
  check('Panadol after paracetamol is flagged as the same ingredient', (await p.textContent('[data-conflict="1"]')).includes('contains paracetamol, like medicine 1'));
  await p.check('[data-override="1"]').catch(() => {});
  await p.click('#create');
  check('same ingredient blocks the card even when the brand is confirmed', (await p.textContent('#form-error')).includes('contains paracetamol') && await p.isHidden('#readback'));
  await p.click('[data-remove="1"]');
  // 4 x 500 mg, three times a day = 6,000 mg
  await pick(0, 'q', 4);
  for (const t of ['m', 'a', 'n']) {
    const b = `[data-med="0"] button[data-group="t"][data-value="${t}"]`;
    if ((await p.getAttribute(b, 'aria-pressed')) !== 'true') await p.click(b);
  }
  check('6,000 mg of paracetamol a day is flagged on the medicine', (await p.textContent('[data-conflict="0"]')).includes('6,000 mg of paracetamol a day'));
  await p.click('#create');
  check('over the daily maximum blocks the card', (await p.textContent('#form-error')).includes('adult maximum is 4,000 mg') && await p.isHidden('#readback'));
  await p.waitForTimeout(300);
  check('the preview neither shows nor reads out 6,000 mg', await p.$('#preview [data-seg="0"][data-blocked="true"]') !== null && !(await p.$('#preview [data-play-seg="0"]')) && !(await p.textContent('#preview')).includes('Take four'));
  await pick(0, 'q', 2);
  await p.waitForTimeout(300);
  check('fixing the dose brings the preview and its Listen button back', (await p.textContent('#preview')).includes('Take two tablets') && await p.$('#preview [data-play-seg="0"]') !== null);
  // Listening, then changing the dose: playback stops and the preview shows the new dose only.
  await p.click('#preview [data-play-seg="0"]');
  await pick(0, 'q', 4);
  await p.waitForTimeout(300);
  check('a change stops playback and the blocked dose has no Listen button', !(await p.$('#preview .say-btn[aria-pressed="true"]')) && !(await p.$('#preview [data-play-seg="0"]')));
  await pick(0, 'q', 2);
  // The preview is in the patient's language, headings included.
  await p.click('button[data-group="l"][data-value="pcm"]'); await p.waitForTimeout(300);
  const pv = (await p.textContent('#preview')).replace(/\s+/g, ' ');
  check('Pidgin preview: headings and Listen in Pidgin', pv.includes('Hear am') && pv.includes('each time you take am') && pv.includes('After you don chop'), pv.slice(0, 200));
  await p.click('button[data-group="l"][data-value="en"]'); await p.waitForTimeout(300);
  check('3,000 mg a day is allowed', !(await p.$('[data-conflict="0"]')) || !(await p.textContent('[data-conflict="0"]')).includes('maximum'));
  await p.fill('[data-name="0"]', 'Amoxicillin 500 mg'); await pick(0, 'u', 'cap');
  await pick(0, 'w', 'k');
  check('"Shake well" on a capsule is flagged', (await p.textContent('[data-conflict="0"]')).includes('Shake well'));
  await ctx.close();
}

// ---------- Signed cards, forgery and revocation (needs the API and a test access code) ----------
if (process.env.TEST_ACCESS) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  await offSite(ctx);
  const p = await ctx.newPage(); watch(p);
  const pick = (group, value) => p.click(`[data-med="0"] button[data-group="${group}"][data-value="${value}"]`);
  const make = async (qty) => {
    const before = (await p.textContent('#link').catch(() => '')) || '';
    await p.click('#create'); await p.check('[data-confirm-med="0"]'); await p.click('#confirm-create');
    await p.waitForFunction((prev) => document.getElementById('signed-note').textContent.length > 0 && !document.getElementById('result').hidden && document.getElementById('link').textContent.trim() !== prev.trim(), before);
    return (await p.textContent('#link')).trim();
  };
  await p.goto(`${BASE}/pharmacist`);
  await p.waitForSelector('[data-name="0"]');
  await p.fill('#access', process.env.TEST_ACCESS);
  await p.fill('[data-name="0"]', 'Amoxicillin 500 mg');
  await p.click('button[data-group="l"][data-value="en"]'); await p.click('button[data-group="k"][data-value="2"]');
  await pick('q', 1); await pick('u', 'cap'); await pick('t', 'm'); await pick('t', 'n'); await pick('f', 'a');
  await p.selectOption('[data-days="0"]', '5');
  const link1 = await make();
  check('card is signed by the server for the registered pharmacy', (await p.textContent('#signed-note')).includes('Signed for') && link1.includes('.'));

  const patient = await ctx.newPage(); watch(patient);
  const open = async (url) => { await patient.goto(`${BASE}/pharmacist`); await patient.goto(url); await patient.waitForFunction(() => !/Checking this card/.test(document.body.textContent)); await patient.waitForTimeout(300); return (await patient.textContent('main')).replace(/\s+/g, ' '); };
  let t = await open(link1);
  check('patient phone checks the signature', t.includes('Signed by') && t.includes('checked on this phone'));

  const [base, hash] = link1.split('#');
  const [code, sig] = hash.split('.');
  const json = JSON.parse(Buffer.from(code, 'base64url').toString());
  json.m[0][1] = 4; // forge the dose
  t = await open(`${base}#${Buffer.from(JSON.stringify(json)).toString('base64url')}.${sig}`);
  check('a forged dose is refused', t.includes('This card was changed') && !t.includes('4 capsules'));

  await pick('q', 2); // edit, then make the card again: the old signed card is cancelled
  await make();
  check('replacing a signed card cancels the old one', (await p.textContent('#signed-note')).includes('previous card was cancelled'));
  t = await open(link1);
  check('the old link now says it was cancelled', t.includes('cancelled this card'));

  await p.fill('#access', '');
  await p.check('#demo-unsigned');
  await pick('q', 1);
  const unsigned = await make();
  t = await open(unsigned);
  check('an unsigned card opens with a clear warning', t.includes('Unsigned card') && t.includes('Check every dose'));
  check('the builder labels it an unsigned demo card', (await p.textContent('#signed-note')).includes('Unsigned demo card'));
  if (SHOTS) { await patient.goto(link1); await patient.waitForTimeout(900); await shot(patient, 'patient-cancelled'); }
  await ctx.close();
} else console.log('SKIP  signed card checks (set TEST_ACCESS and run the server with CARD_SIGNING_KEY and PHARMACY_CODES)');

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
