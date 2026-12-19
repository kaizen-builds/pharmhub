# Translation review status

PharmHub speaks medicine instructions in five languages. This page says honestly what has been checked and what has not.

## Spoken instructions (`public/js/phrases.js`, `public/audio/<lang>/`)

| Language | Text | Voice clips | Native speaker review | Pharmacist review |
| --- | --- | --- | --- | --- |
| English | Written by the team | Generated (Spitch, voice Lina) | Not needed | Not yet |
| Nigerian Pidgin | Draft | Generated (Spitch, voice Ufoma) | Not yet | Not yet |
| Igbo | Draft | Generated (Spitch, voice Obinna) | Not yet | Not yet |
| Yorùbá | Draft | Generated (Spitch, voice Femi) | Not yet | Not yet |
| Hausa | Draft (masculine "ka" forms) | Generated (Spitch, voice Amina) | Not yet | Not yet |

Reviewers: _to be named_. Each row changes to "Reviewed by NAME, ROLE, DATE" only after a real person has checked every phrase in the Voice studio. Their corrections replace the draft everywhere.

## Page buttons and headings (`public/js/ui.js`)

| Language | Status |
| --- | --- |
| English | Complete |
| Nigerian Pidgin | Draft for most buttons and headings, not reviewed. Safety notes stay in English. |
| Igbo, Yorùbá, Hausa | Only the intro and check-up lines, reused from the spoken phrases. Everything else is in English. |

When a line is missing, the card shows it in English and says so: "Buttons and some notes are in English for now. The instructions are spoken in (language)." The spoken instructions are never replaced with English.

## Safety notes (missed dose, storage, when to seek help)

English only. General advice, marked on the card as not yet reviewed by a pharmacist for every medicine. They will not be translated until a pharmacist and a native speaker have checked them together.
