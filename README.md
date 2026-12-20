<p align="center">
  <img src="public/icons/mark.svg" width="96" alt="PharmHub logo: a coral and white pill">
</p>

<h1 align="center">PharmHub</h1>

<p align="center"><strong>Medicine that tells you how to take it.</strong><br>
A pharmacist fills one short form. The patient scans a card and hears exactly how to take each medicine in Pidgin, Igbo, Yorùbá, Hausa or English.</p>

<p align="center">
  <a href="https://x.com/kaizennpro/status/2131754567578620149">Demo video</a> |
  <a href="https://pharmhub-nu.vercel.app">Live site</a> |
  <a href="https://pharmhub-nu.vercel.app/p#sample">Hear a sample card</a> |
  <a href="https://pharmhub-nu.vercel.app/pharmacist">Make a card</a> |
  <a href="https://pharmhub-nu.vercel.app/studio">Voice studio</a>
</p>

![PharmHub: medicine that tells you how to take it](public/icons/og.png)

Built for **Zura Hack: Beta Edition** (7–20 December 2026).

**Scope:** simple oral regimens only. Tablets, capsules and syrup by the 5 ml spoon, taken in the morning, afternoon or night, for a set number of days or ongoing. Not injections, inhalers, eye or ear drops, creams, tapering doses or "every 6 hours" dosing.

---

## The problem

In most Nigerian pharmacies, the instructions for a medicine are a few words of shorthand on a small envelope: `1 cap tds × 5/7, p.c.` That only works if the patient can read it, understands it, and still remembers it at 9pm three weeks later.

- **About 3 in 10 Nigerian adults can't read or write.** For them, an English label is a guess. ([World Bank adult literacy figure, reported by AllAfrica](https://allafrica.com/stories/202609090635.html))
- **Only 31.3% of patients** leaving eight hospital pharmacies in Kano and Kaduna knew how long to take their medicine, and 67.2% said nobody checked they understood. ([Abdu-Aguye et al., PLoS ONE 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8992974/))
- **32.6% of elderly patients** at a geriatric centre in Ibadan weren't taking their drugs as prescribed. The most common reason they gave was falling asleep. ([Akande-Sholabi & Ogini, University of Ibadan](https://repository.ui.edu.ng/items/9e678ac7-d177-4675-8bd3-1c992fd9365d/full))
- **25.6% of adults** with poorly controlled blood pressure at a Kano clinic missed their check-up appointments. ([Michael et al., Ghana Medical Journal](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9334959/))

Wrong doses, antibiotics stopped halfway, and missed check-ups all start with the same gap: the instructions never really reached the patient.

## What PharmHub does

1. **The pharmacist fills one short structured form** at the counter: the medicine, how many, which times of day, before or after food, for how long, any warning, and the next check-up. PharmHub does not read shorthand like `tds` or `1-0-1`. The pharmacist taps the choices, and PharmHub turns them into spoken instructions in the patient's language.
2. **The pharmacist checks a read-back** of every medicine and ticks each one before the card is made.
3. **The patient gets a QR card**, printed for the drug bag or sent on WhatsApp, in the language they understand best.
4. **The patient scans it and hears it.** Every medicine is read out word by word, with the words highlighted as they're spoken, a picture of the day (morning, afternoon, night, one pill drawn for every pill to take), and the next check-up date with one tap to add it to their calendar.

No app to install, no account, and no prescription data stored on a server.

## Safety design

These rules exist because a wrong card is worse than no card. Each one has a test.

| Rule | How | Tested in |
| --- | --- | --- |
| No clinical defaults | Dose, form, times, food, duration, language and check-up all start empty. The card cannot be made until each one is chosen. "Any time" for food and "No check-up" must be picked on purpose. | `test/form.test.js`, `scripts/smoke.mjs` |
| Read-back before the card | The form reads back the patient, language, check-up and each medicine (strength, dose, times, food, days, warnings). "Create the card" stays disabled until the pharmacist ticks every medicine. | `test/form.test.js`, `scripts/smoke.mjs` |
| Medicine names are checked | Names are checked against this pharmacy's medicine list (`public/js/formulary.js`). An unknown name or strength shows a warning with the closest match and blocks the card until the pharmacist picks the match or ticks "I checked it". The tick is tied to that exact text, so changing the name asks again. | `test/form.test.js`, `scripts/smoke.mjs` |
| No stale QR | Any change after a card is made marks it "Old card: do not give this one", greys the QR and disables Open, WhatsApp, Copy and Print. It stays that way through validation errors and added medicines until a new card is made. | `test/form.test.js`, `scripts/smoke.mjs` |
| Cards expire | Each card carries an end date: the last dose day or check-up plus 14 days, or 90 days for ongoing medicine, capped at a year. After it, the card shows no medicine, and a copy saved on the phone is deleted. | `test/card.test.js`, `scripts/smoke.mjs` |
| Strict decoding | A link with any impossible field (dose, unit, times, language, dates) is refused as a whole rather than patched with guesses. | `test/card.test.js`, `scripts/smoke.mjs` |
| Daily maximum | Strength × number each time × times a day, added up per ingredient over every line, must stay under the adult maximum for that ingredient (for example paracetamol 4,000 mg). Over it, no card can be made, and this can't be confirmed away. | `test/safety3.test.js`, `scripts/smoke.mjs` |
| Same ingredient | A brand and its generic (Panadol and paracetamol), or two products sharing an ingredient (amoxicillin and amoxicillin-clavulanate), block the card. Confirming an off-list brand does not lift it. | `test/safety3.test.js`, `scripts/smoke.mjs` |
| Card language | The card opens in the language the pharmacist chose. A language the patient picks is remembered for that card only. | `test/safety3.test.js`, `scripts/smoke.mjs` |
| Shared phones | The card warns that anyone with the link can read it. A card reopened from the phone's storage says so, and "Clear this card from this phone" removes it and its reminders. | `scripts/smoke.mjs` |
| One medicine, one line | The same medicine twice (any spacing, case or strength) blocks the card. | `test/conflicts.test.js`, `scripts/smoke.mjs` |
| No contradictions | "Finish all of it" with an ongoing course, "Finish all of it" with "Don't stop without asking", "Shake well" on a tablet or capsule, and a syrup given as tablets all block the card. | `test/conflicts.test.js`, `scripts/smoke.mjs` |
| No shorthand in the name | `tds`, `bd x 5/7`, `1-0-1`, `prn`, `nocte`, `2 tabs` and similar in the name field block the card, with no override. The buttons are the only place for dose, times and days. | `test/conflicts.test.js`, `scripts/smoke.mjs` |
| Signed cards | With a pharmacy access code, the server re-checks the form, stamps the pharmacy name and signs the card (ECDSA P-256). The patient's phone checks the signature and refuses a changed dose, name or date. Signing is the default: with no code the form refuses to make a card unless the pharmacist ticks "Unsigned demo card", which both screens label as not for patients. | `test/sign.test.js`, `scripts/smoke.mjs` |
| Cancel a card | The issuing pharmacy can cancel a signed card, and making a new card cancels the one it replaces. An online phone then shows "Your pharmacy cancelled this card". | `test/sign.test.js`, `scripts/smoke.mjs` |
| Plain timing | Every dose sentence says "every day" before the times ("Take one capsule every day in the morning and at night"), and starts by naming the medicine and strength, with units read out in full. | `test/speech.test.js`, `scripts/smoke.mjs` |
| Right form of address | Hausa says "you" differently to a woman (ki), a man (ka) and respectfully (ku). The pharmacist must choose one for a Hausa card. An old card with none uses the respectful form, never a guessed gender. | `test/speech.test.js`, `scripts/smoke.mjs` |
| Patient's language, honestly labelled | Every heading, button, warning and safety note is in the patient's language, marked on the card as an unreviewed draft, with the English under each safety line. See [TRANSLATIONS.md](TRANSLATIONS.md). | `test/ui.test.js`, `scripts/smoke.mjs` |
| Live preview never reads a blocked dose | While the pharmacist fills the form, a medicine with a safety problem (over the daily maximum, the same ingredient twice, shorthand, an unconfirmed name, contradictory choices) shows the reason and no instructions and no Listen button. Every change stops playback, and a preview that finishes drawing after a newer change is thrown away, so what is shown and read out always matches the form. The preview is in the patient's language, headings included. | `test/round4.test.js`, `scripts/smoke.mjs` |
| Heard matches written | Each shipped recording notes the words it was made from. When a line is reworded, its old clip stops playing and the phone's voice reads the new words until it is recorded again. | `test/round4.test.js` |
| Works without a CDN | The QR and zip libraries are served from the site (`public/vendor`) with recorded hashes, and cached for offline use. | `test/offline.test.js`, `scripts/smoke.mjs` |

Run them:

```bash
npm test                 # unit tests, no browser needed
npm start                # then, in another terminal:
node scripts/smoke.mjs   # browser checks (needs Playwright)
```

## One instruction, five languages

The same Amoxicillin card, as PharmHub says it:

| Language | What the patient hears |
| --- | --- |
| English | Take one capsule in the morning, in the afternoon and at night, after food. Do this for five days. Finish all of it, even if you feel better. |
| Pidgin | Take one capsule for morning, for afternoon and for night, after you don chop. Take am for five days. Finish all of am, even if you don dey feel better. |
| Igbo | Ṅụọ otu kapsul n'ụtụtụ, n'ehihie na n'abalị, mgbe i richara nri. Mee nke a ruo ụbọchị ise. Ṅụchaa ya niile, ọ bụrụgodị na ahụ adịla gị mma. |
| Yorùbá | Lo kápúsù kan ní àárọ̀, ní ọ̀sán àti ní alẹ́, lẹ́yìn tí o bá jẹun. Ṣe èyí fún ọjọ́ márùn-ún. Lo gbogbo rẹ̀ tán, bí ara rẹ bá tilẹ̀ ti yá. |
| Hausa | Sha kafsul ɗaya da safe, da rana da kuma da dare, bayan ka ci abinci. Ka yi haka har kwana biyar. Ka shanye duka, ko da ka ji sauƙi. |

> The Pidgin, Igbo, Yorùbá and Hausa lines are **drafts, not yet reviewed** by a native speaker or a pharmacist. A speaker's correction in the Voice studio replaces the draft everywhere. Status per language: [TRANSLATIONS.md](TRANSLATIONS.md).

## How it works

```mermaid
flowchart LR
  A["Pharmacist fills the form<br>/pharmacist"] --> B["Card link + QR code"]
  B -->|printed or sent on WhatsApp| C["Patient scans"]
  C --> D["Card opens in the browser<br>/p#card"]
  D --> E["Hears each medicine<br>in their language"]
  D --> F["Check-up date<br>+ calendar"]
  D --> G["Reminders<br>on the phone"]
```

### The prescription lives in the link

The whole card is encoded into the part of the link after `#` (compact JSON, base64url). Browsers never send that part to the server, so PharmHub has **no patient database** and never receives a prescription. Once opened, the card is saved on the phone until it expires and works **offline** through a service worker. The link is not signed. The end date is inside it, so it stops honest reuse, but a person who edits the link by hand can change it.

### Nigerian voices, built from about 45 phrases

A phone's built-in voice reads Igbo, Yorùbá and Hausa as if they were English, which is useless for medicine. Instead, each instruction is assembled from about 47 short phrases: *take*, *one* to *thirty*, *tablet*, *capsule*, *spoon*, *in the morning*, *after food*, *for five days*, *finish all of it*, and so on. The shipped voices are 258 clips (47 per language, plus 23 Hausa lines for a woman and the respectful form) generated once with [Spitch](https://spitch.app), a Nigerian speech API: Lina for English, Ufoma for Pidgin, Obinna for Igbo, Femi for Yorùbá and Amina for Hausa. Each phrase is generated on its own, trimmed and loudness-matched, so the clips can be stitched into any instruction. A native speaker can re-record any phrase in the Voice studio, and their recording replaces the generated one.

Each language keeps its own word order. English and Pidgin put the number first ("two tablets"). Igbo puts it after the noun ("mkpụrụ ọgwụ abụọ") except for one and half. Yorùbá and Hausa put it after the noun ("ƙwaya biyu") except for half.

For every phrase, playback uses the first voice available:

1. a recording made in the Voice studio on that phone,
2. a recording shipped with the site (`public/audio/<lang>/`),
3. the phone's own text-to-speech, until a real recording exists.

The pharmacist sets every dose. PharmHub only says what they entered; it never generates medical advice.

### Dose reminders

On the card, the patient taps **Turn on reminders**. They can change the morning, afternoon and night times to fit their day. The phone then gets a notification at each dose time, in the card's language, until the last day of the longest course. Tapping it opens the card at a "Time for your night medicine" banner with a Listen button for just those medicines.

How it works:

- The card sends `/api/schedule` the phone's Web Push subscription, its time zone, and for each time of day the time, the last day and a short generic message such as "Your night medicine. Tap to hear how to take it."
- That schedule is saved as one private file in Vercel Blob. **No medicine names or doses are stored**; the card on the phone still holds the prescription.
- `/api/reminders` checks every schedule and sends the reminders that are due, using the `web-push` library with VAPID keys. Each reminder is sent once per day, and finished or expired schedules are deleted.
- A GitHub Actions workflow (`.github/workflows/send-reminders.yml`) calls `/api/reminders` every 5 minutes. GitHub only starts scheduled runs every few hours on a quiet repository (we saw gaps of 3 to 6 hours), which would have missed most dose times, so each run stays alive for up to 5 h 50 min and makes the 5-minute calls itself; a newer run replaces the old one. A reminder still goes out up to 90 minutes after its time if a call is late. Vercel's daily cron in `vercel.json` is a backup.

The card shows one reminder status, worked out from facts: off, blocked (notifications not allowed, so nothing will appear), scheduled but not confirmed, or on (a test reminder arrived on this phone). It never says scheduled while notifications are blocked. **Send a test reminder** reports when it was sent and when it arrived; if nothing arrives in 30 seconds it says so and what to check.

Web Push should work on Android, and on iPhone once the card has been added to the Home Screen. **We have not yet tested delivery on a range of real phones**, so treat reminders as a help, not a guarantee, until the pilot measures it.

## Features

- **Pharmacist form** with a live preview of what the patient will see, quick toggles for dose, times and warnings, a medicine-list check, and a read-back before the card is made
- **QR code, WhatsApp share, copy link and a printable card** for the drug bag, all locked when the form changes after the card was made
- **Talking patient card** with word-by-word highlighting, a "Listen to everything" button and per-medicine playback
- **Picture schedule**: morning, afternoon and night, colour-coded, with one pill drawn for every pill to take
- **Check-up date** read aloud, with Google Calendar and `.ics` calendar file options
- **Five languages**: English, Nigerian Pidgin, Igbo, Yorùbá and Hausa, with Hausa spoken to a woman, a man or respectfully
- **Signed cards** a pharmacy can cancel, checked on the patient's phone
- **Teach-back and a pilot log** on the pharmacist screen
- **Voice studio**: record each phrase in the browser, correct any line, auto-advance, space bar to record, and download everything as a zip with a manifest
- **Works offline**, installs to the home screen (PWA), with no account and no tracking

## Project structure

```
pharmhub/
├── api/                    Vercel Functions
│   ├── vapid.js            public key browsers need to subscribe to reminders
│   ├── test-push.js        sends one reminder to the phone that asked for it
│   ├── schedule.js         saves or removes a phone's reminder schedule
│   ├── reminders.js        sends the reminders that are due
│   ├── sign.js             signs a card for a pharmacy with an access code
│   ├── card-key.js         public key phones use to check signatures
│   ├── card-status.js      says whether a signed card was cancelled
│   ├── revoke.js           cancels a signed card (issuing pharmacy only)
│   └── _lib/               shared storage and validation code
├── test/                   unit tests (node --test)
├── public/                 the whole site, no build step
│   ├── index.html          landing page
│   ├── pharmacist.html     the form at the counter
│   ├── p.html              the patient card (/p#<card>)
│   ├── studio.html         voice studio
│   ├── sw.js               service worker (offline cards, notifications)
│   ├── audio/<lang>/       recorded phrases + manifest.json per language
│   ├── vendor/             QR and zip libraries, served from the site (hashes in README.md there)
│   ├── css/app.css         design system and all page styles
│   └── js/
│       ├── phrases.js      every phrase in all five languages
│       ├── script.js       turns a prescription into spoken sentences
│       ├── voice.js        recording → shipped clip → text-to-speech player
│       ├── rx.js           encodes, decodes, validates and expires cards
│       ├── rxform.js       form rules: no defaults, problems, read-back, stale check
│       ├── formulary.js    the pharmacy's medicine list and name check
│       ├── ui.js           patient card text and safety notes per language (drafts)
│       ├── cardsig.js      checks a card's signature in the browser
│       ├── pilot.js        pilot log: time per card and teach-back, no names or doses
│       ├── render.js       shared card markup and navigation
│       ├── card.js         patient card page
│       ├── pharmacist.js   pharmacist form
│       ├── studio.js       voice studio
│       ├── landing.js      landing page demos
│       ├── icons.js        icons and the pill logo
│       ├── clouds.js       the SVG clouds
│       └── idb.js          IndexedDB storage for studio recordings
├── scripts/serve.mjs       local preview server
├── scripts/smoke.mjs       browser smoke test of the safety rules
├── TRANSLATIONS.md         what has and hasn't been reviewed
├── package.json
└── vercel.json             clean URLs, headers, cron
```

## Run it locally

You need Node.js 22.

```bash
git clone https://github.com/kaizen-builds/pharmhub.git
cd pharmhub
npm install
npm start            # http://localhost:4173
```

`npm start` serves the site with clean URLs, which is all you need for the form, the cards and the voice studio. To try reminders locally as well, run the API with the Vercel CLI:

```bash
npx vercel dev
```

## Deploy your own

1. Fork this repo and import it on [Vercel](https://vercel.com/new). Leave the framework as **Other**; there's no build command, and the site is served from `public/`.
2. Create reminder keys:
   ```bash
   npm run vapid
   ```
3. Add these environment variables in the Vercel project settings:

   | Name | What it's for |
   | --- | --- |
   | `VAPID_PUBLIC_KEY` | Public key from step 2 |
   | `VAPID_PRIVATE_KEY` | Private key from step 2 (mark it sensitive) |
   | `VAPID_SUBJECT` | Your site URL, e.g. `https://pharmhub-nu.vercel.app` |
   | `CRON_SECRET` | Any long random string; Vercel's cron sends it to `/api/reminders` |
   | `BLOB_READ_WRITE_TOKEN` | Added for you when you connect a private Vercel Blob store to the project |
   | `CARD_SIGNING_KEY` | Card signing key: run `node scripts/card-keys.mjs` and paste the JSON (mark it sensitive) |
   | `PHARMACY_CODES` | One entry per pharmacy, `Name:sha256` separated by `;`. Run `node scripts/card-keys.mjs "Grace Pharmacy"`, give the printed access code to that pharmacy, and add the printed entry here |

4. Redeploy. The cards, form and studio work without the variables. Reminders need the VAPID ones. Signed cards and cancelling need `CARD_SIGNING_KEY`, `PHARMACY_CODES` and the Blob store; without them no card can be made for a patient, only an unsigned demo card on purpose.

On Vercel's free Hobby plan, cron jobs run at most once a day, so the GitHub Actions workflow calls `/api/reminders` every 5 minutes instead. Change the URL in `.github/workflows/send-reminders.yml` to your own site. `/api/reminders` is safe to call often, because each reminder goes out once per day.

## Adding real voices

To fill in any line that has no clip yet, with the same Spitch voices: `SPITCH_API_KEY=... node scripts/gen-voices.mjs [lang ...]` (needs ffmpeg). Keep the key out of the repo.

1. Open `/studio` and pick a language.
2. Record each phrase. If a line isn't how you'd say it, correct the words first, and your version is used on every card.
3. Tap **Download** to get a zip of the recordings with a `manifest.json`.
4. Copy the files into `public/audio/<lang>/` and deploy. Every phone now hears that voice.

Recordings made in the studio also play straight away on cards opened on the same phone, which is handy for checking them before you ship.

## Privacy and safety

- **No prescription leaves the phone.** The card data sits after `#` in the link, which browsers don't send to servers. There's no database of patients or prescriptions.
- **Reminder schedules** hold only the phone's push subscription, its time zone, the chosen times, the last reminder day and a generic message. They are stored privately and deleted when the course ends or the patient turns reminders off.
- **No medical advice.** PharmHub reads out exactly what the pharmacist entered. Every card tells the patient to ask their pharmacist if anything is unclear.
- **Input is validated** when a card is decoded, so a tampered link can't inject markup or impossible doses.
- **Anyone with the link can read the card.** The card and the pharmacist's screen both say so. Cards expire, and can be cleared from a shared phone.

## Known limits

- **Simple oral regimens only.** No injections, inhalers, drops, creams, tapering or interval dosing such as every 6 or 8 hours.
- **Translations are unreviewed drafts.** No native speaker or pharmacist has signed off any language yet. Safety notes are translated as drafts and always show the English too.
- **Generated voices, not reviewed by ear.** Every line has a Spitch clip, and the newest ones passed a speech-to-text round trip ([docs/voice-check.md](docs/voice-check.md)), but no native speaker has listened for tone yet.
- **Medicine names are spoken by the phone's voice**, which may mispronounce them. No pronunciation or tone has been checked by a listener.
- **Dose limits are a short list.** Ceilings are set only for ingredients with one well-established adult maximum (BNF), and the brand list is short. They don't know the patient's age, weight, kidney or liver function. A clinician must review the limits before real use.
- **Signing needs the server set up.** Without `CARD_SIGNING_KEY` and `PHARMACY_CODES`, only unsigned demo cards can be made. A phone that has never been online cannot check a signature, and an offline phone cannot see that a card was cancelled. The card says both.
- **Unsigned demo cards can still be made** so the demo works without an access code. They are marked "Unsigned" for the pharmacist and the patient.
- **The medicine list is a short demo list** of 17 common medicines. A real pharmacy needs its own list, and an override is still possible.
- **Reminder delivery is not measured.** The page shows whether a test arrived on that phone, but there is no evidence yet across phones, networks or battery savers.
- **No shorthand parser.** PharmHub does not read `tds`, `BD` or `1-0-1`; it blocks them in the name and the pharmacist taps the choices.
- **Two reworded Pidgin lines use the phone's voice for now.** "Take am for" (was "Do am for") and "Your next check-up go be in" (was "na in", which can be heard as "that's it") need new Spitch clips: run `scripts/gen-voices.mjs pcm` with a Spitch key.

## Pilot plan and payer hypothesis

Nothing below has happened yet. These are the measures we will report, with real numbers only.

**Reviewers (to be named):** one native speaker each for Pidgin, Igbo, Yorùbá and Hausa, and one licensed pharmacist to review every phrase and the safety notes. Status per language is in [TRANSLATIONS.md](TRANSLATIONS.md). The full protocol, including teach-back, is in [docs/pilot-protocol.md](docs/pilot-protocol.md).

**Built in for the pilot:** after each card the pharmacist screen asks for a teach-back (the patient says the dose, times, food and days back), and a pilot log on that computer records time per card and the teach-back result, with no names or doses. It downloads as CSV.

**Pilot: 3 to 5 community pharmacies.** What we will measure:

| Measure | How | Result |
| --- | --- | --- |
| Cards made | Count of cards created per pharmacy per week | _not yet measured_ |
| Time per card | Seconds from first tap on the form to a confirmed card (pilot log) | _not yet measured_ |
| Teach-back | Patient says dose, times, food and days back right the first time (pilot log) | _not yet measured_ |
| Reminder delivery | Test reminders that arrive within a minute, by phone type | _not yet measured_ |

**Who might pay (hypothesis, untested):**

We make no claim yet that PharmHub changes how people take medicine. The pilot measures above come first.

- **Pharmacy chains:** a signed, cancellable card in the patient's language for every counselled patient; priced per pharmacy per month.
- **HMOs:** the same card for chronic patients they already cover; priced per enrolled member.
- **NGOs and programmes** (TB, HIV, malaria, maternal health): spoken instructions in local languages for their patients; priced per programme.
- **Public health:** free for primary health centres, funded by one of the above.

## What's next

- **Native-speaker recordings** for all five languages, shipped with the site
- **More languages**, such as Tiv, Efik, Kanuri and Ijaw, using the same phrase set
- **Refill and check-up nudges** a few days before the date
- **SMS or voice-call fallback** for patients without smartphones

## Built with

- **Plain HTML, CSS and JavaScript modules**: no framework and no build step, so the card loads fast on cheap Android phones and slow networks
- **[Vercel](https://vercel.com)**: hosting, Functions for the API, and Cron Jobs
- **[web-push](https://github.com/web-push-libs/web-push)**: Web Push notifications with VAPID
- **[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)**: QR codes for the patient cards (vendored in `public/vendor`, no CDN)
- **[JSZip](https://stuk.github.io/jszip/)**: zipping studio recordings for download (vendored in `public/vendor`, no CDN)
- **Web Speech API, MediaRecorder, IndexedDB, Service Workers and the Push API**: built into the browser
- **[Spitch](https://spitch.app)**: the Nigerian voices for all five languages
- **[Inter](https://rsms.me/inter/) and [Kalam](https://fonts.google.com/specimen/Kalam)** from Google Fonts
- **[Claude](https://claude.ai) by Anthropic**: AI pair programmer for research, design and code during the hackathon

All code in this repository was written during Zura Hack: Beta Edition, 7–20 December 2026.

## License

[MIT](LICENSE).

## Disclaimer

PharmHub reads out what the pharmacist wrote. It isn't a medical device and doesn't give medical advice. The sample card is an example only. Always follow your pharmacist's or doctor's instructions.
