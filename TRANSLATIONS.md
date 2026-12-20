# Translation review status

PharmHub speaks medicine instructions in five languages. This page says honestly what has been checked and what has not.

**Nothing in Pidgin, Igbo, Yorùbá or Hausa has been reviewed yet.** Every line is a draft. The card says so in the patient's language, and every safety note also shows the English.

## Who reviews

Each language needs two people working together: a native speaker who reads and listens to every line, and a licensed pharmacist who checks that the meaning and the dose are exact. A row changes to "Reviewed by NAME, ROLE, DATE" only after both have checked every line in the Voice studio. Their corrections replace the draft everywhere.

| Language | Native speaker | Pharmacist | Status |
| --- | --- | --- | --- |
| Nigerian Pidgin | _to be named_ | _to be named_ | Draft, not reviewed |
| Igbo | _to be named_ | _to be named_ | Draft, not reviewed |
| Yorùbá | _to be named_ | _to be named_ | Draft, not reviewed |
| Hausa | _to be named_ | _to be named_ | Draft, not reviewed |

### What each reviewer checks

1. Every spoken line in the Voice studio (`/studio`): wording, tone marks and diacritics, and how the recording sounds.
2. The dose sentences built from those lines, on a sample card for each unit, time of day, food choice and course length.
3. The patient card text and safety notes in `public/js/ui.js`.
4. Hausa: the three forms of address (woman "ki", man "ka", respectful "ku") on the same card.
5. That a medicine name followed by its strength is read clearly by the phone's voice.

## Spoken instructions (`public/js/phrases.js`, `public/audio/<lang>/`)

| Language | Text | Voice clips | Native speaker review | Pharmacist review |
| --- | --- | --- | --- | --- |
| English | Written by the team | Generated (Spitch, voice Lina) | Not needed | Not yet |
| Nigerian Pidgin | Draft | Generated (Spitch, voice Ufoma) | Not yet | Not yet |
| Igbo | Draft | Generated (Spitch, voice Obinna) | Not yet | Not yet |
| Yorùbá | Draft | Generated (Spitch, voice Femi) | Not yet | Not yet |
| Hausa | Draft, three forms of address | Generated (Spitch, voice Amina) for all three forms | Not yet | Not yet |

**Every line now has a generated clip**, 258 in all: 47 per language, plus 23 extra Hausa lines for a woman (`@f`, "ki") and the respectful form (`@r`, "ku"). The newest ones (`every_day`, `med_name` and the Hausa variants) were made with `scripts/gen-voices.mjs` and checked by sending each clip back through Spitch speech-to-text: see [docs/voice-check.md](docs/voice-check.md). That check is a machine round trip. It does not replace a native speaker listening for tone and pronunciation.

Medicine names themselves are always read by the phone's voice, with "mg" read as "milligrams". Pronunciation and tone have not been checked by a listener.

## Patient card text (`public/js/ui.js`)

| Language | Status |
| --- | --- |
| English | Complete |
| Nigerian Pidgin | Complete draft, not reviewed |
| Igbo | Complete draft, not reviewed |
| Yorùbá | Complete draft, not reviewed |
| Hausa | Complete draft in the respectful "ku", not reviewed |

Covered: headings (including the "Time for your night medicine" banner a reminder opens), buttons, the day strip, food and course labels, warning labels, the reminder status lines and messages, the signed, unsigned, cancelled, changed and expired messages, the privacy warning, and the missed-dose, storage and seek-help notes. Reminder status lines also show the English underneath, because they say whether a reminder will arrive.

### Pidgin lines reworded after testing

A tester found some Pidgin lines could be misread. These were changed:

| Was | Now | Why |
| --- | --- | --- |
| Your next check-up na in two weeks | Your next check-up go be in two weeks | "na in" can be heard as "that's it" |
| Do am for five days | Take am for five days | says what to do |
| Nothing (on the day strip) | No medicine | "nothing" can read as "nothing to worry about" |
| 2 tablet every time | 2 tablet each time you take am | "every time" can read as "always" |
| Every day, no stop | Every day. No stop am | reads as two clear instructions |
| E go stop to open after (date) | After (date), e no go open again | "stop to open" is unclear |
| unless dem tell you | unless your pharmacist talk say make you do am | says who |
| Off am | Off the reminder | says what |

The two spoken lines (check-up and "Take am for") play with the phone's voice until they are re-recorded.

## Safety notes

The privacy warning, the unsigned-card warning, the missed-dose, storage and seek-help notes, and the changed, cancelled and expired card messages are shown in the patient's language with the English underneath. They are general advice, marked on the card as not yet reviewed by a pharmacist for every medicine. The English stays visible until a pharmacist and a native speaker have checked each language together.
