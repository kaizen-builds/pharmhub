# Pilot protocol (draft)

Nothing here has run yet. No pharmacy has used PharmHub with patients. This is the plan we will follow, and we will report real numbers only.

## Before the pilot

1. **Review the languages.** For each language a pilot pharmacy uses, a native speaker and a licensed pharmacist check every line (see [TRANSLATIONS.md](../TRANSLATIONS.md)). Until then, the pilot uses English and Pidgin only, or the card stays a demo.
2. **Set up signing.** Each pharmacy gets its own access code (`node scripts/card-keys.mjs "Pharmacy name"`). Every pilot card is signed, so it can be cancelled.
3. **Agree consent.** Patients are told the card is a pilot, that their name is optional, and that the link can be read by anyone who has it.

## At the counter, for each patient

1. Counsel the patient as usual.
2. Fill the PharmHub form and read back each medicine before making the card.
3. Play the card to the patient in their language.
4. **Teach-back:** ask the patient to say, in their own words, how much to take, at what times, with or without food, and for how many days. Tap "Said it back right" or "Needed another explanation". If it needed another go, explain again and ask once more.
5. Offer reminders and send one test reminder while the patient is still at the counter.

## What we measure

| Measure | Source | Notes |
| --- | --- | --- |
| Cards made | Pilot log on the pharmacy computer | Per pharmacy per week |
| Time per card | Pilot log: seconds from first tap on the form to a confirmed card | Median, not mean |
| Teach-back right first time | Pilot log | Share of cards with a teach-back recorded |
| Test reminder arrived | Pharmacist notes whether the test reminder arrived within a minute, with phone brand and Android or iPhone | Paper tally until it is in the log |
| Reminder still on after 7 days | Count of reminder schedules still active | Server holds no names, only the schedule |
| Cancelled or reissued cards | Server count of cancelled signed cards | A sign of dose changes or mistakes |

The pilot log stays on the pharmacy computer. It holds no patient names, medicines or doses. The pharmacy downloads it as CSV and shares it with us at the end of each week.

We will not report adherence or health outcomes from this pilot. It is too small and too short to show them.

## Who might pay

These are hypotheses to test in conversations during the pilot, not findings.

| Payer | What they would pay for | Question to ask |
| --- | --- | --- |
| Pharmacy chains | Signed, cancellable cards in the patient's language for counselled patients | Would you pay per pharmacy per month, and how much time per patient is worth saving? |
| HMOs | The same card for chronic patients they already cover | Would you fund it per enrolled member, and what would you need to see first? |
| NGOs and programmes (TB, HIV, malaria, maternal health) | Spoken instructions in local languages for their patients | Which languages and regimens, and does it fit an existing grant? |
| Public health | Free for primary health centres, funded by one of the above | Who would own the medicine list and the reviews? |

## Results

_None yet._
