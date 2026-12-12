// Every phrase PharmHub can say. Each key is one short recording.
// en = English, pcm = Nigerian Pidgin, ig = Igbo, yo = Yoruba, ha = Hausa.
// The Pidgin, Igbo, Yoruba and Hausa lines are drafts for a native speaker to check:
// whoever records them can correct any line in the Voice studio, and their version wins.
// Hausa drafts use the masculine "ka"; a recorder can switch to "ki" for women.

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'pcm', label: 'Pidgin' },
  { code: 'ig', label: 'Igbo' },
  { code: 'yo', label: 'Yorùbá' },
  { code: 'ha', label: 'Hausa' },
];

export const PHRASES = {
  intro: {
    meaning: 'Opening line',
    en: 'Here is how to take your medicine.',
    pcm: 'How you go take your medicine be this.',
    ig: 'Nke a bụ otú ị ga-esi aṅụ ọgwụ gị.', yo: 'Báyìí ni o ṣe máa lo òògùn rẹ.', ha: 'Ga yadda za ka sha maganinka.' },
  med_first: { meaning: 'Before the 1st medicine', en: 'First medicine.', pcm: 'First medicine.', ig: 'Ọgwụ nke mbụ.', yo: 'Òògùn àkọ́kọ́.', ha: 'Magani na farko.' },
  med_second: { meaning: 'Before the 2nd medicine', en: 'Second medicine.', pcm: 'Second medicine.', ig: 'Ọgwụ nke abụọ.', yo: 'Òògùn kejì.', ha: 'Magani na biyu.' },
  med_third: { meaning: 'Before the 3rd medicine', en: 'Third medicine.', pcm: 'Third medicine.', ig: 'Ọgwụ nke atọ.', yo: 'Òògùn kẹta.', ha: 'Magani na uku.' },
  med_fourth: { meaning: 'Before the 4th medicine', en: 'Fourth medicine.', pcm: 'Fourth medicine.', ig: 'Ọgwụ nke anọ.', yo: 'Òògùn kẹrin.', ha: 'Magani na huɗu.' },

  take: { meaning: 'Take', en: 'Take', pcm: 'Take', ig: 'Ṅụọ', yo: 'Lo', ha: 'Sha' },

  num_half: { meaning: 'Half (a tablet)', en: 'half a', pcm: 'half', ig: 'ọkara', yo: 'ìdajì', ha: 'rabin' },
  num_1: { meaning: '1', en: 'one', pcm: 'one', ig: 'otu', yo: 'kan', ha: 'ɗaya' },
  num_2: { meaning: '2', en: 'two', pcm: 'two', ig: 'abụọ', yo: 'méjì', ha: 'biyu' },
  num_3: { meaning: '3', en: 'three', pcm: 'three', ig: 'atọ', yo: 'mẹ́ta', ha: 'uku' },
  num_4: { meaning: '4', en: 'four', pcm: 'four', ig: 'anọ', yo: 'mẹ́rin', ha: 'huɗu' },
  num_5: { meaning: '5', en: 'five', pcm: 'five', ig: 'ise', yo: 'márùn-ún', ha: 'biyar' },
  num_6: { meaning: '6', en: 'six', pcm: 'six', ig: 'isii', yo: 'mẹ́fà', ha: 'shida' },
  num_7: { meaning: '7', en: 'seven', pcm: 'seven', ig: 'asaa', yo: 'méje', ha: 'bakwai' },
  num_8: { meaning: '8', en: 'eight', pcm: 'eight', ig: 'asatọ', yo: 'mẹ́jọ', ha: 'takwas' },
  num_9: { meaning: '9', en: 'nine', pcm: 'nine', ig: 'itoolu', yo: 'mẹ́sàn-án', ha: 'tara' },
  num_10: { meaning: '10', en: 'ten', pcm: 'ten', ig: 'iri', yo: 'mẹ́wàá', ha: 'goma' },
  num_12: { meaning: '12', en: 'twelve', pcm: 'twelve', ig: 'iri na abụọ', yo: 'méjìlá', ha: 'goma sha biyu' },
  num_14: { meaning: '14', en: 'fourteen', pcm: 'fourteen', ig: 'iri na anọ', yo: 'mẹ́rìnlá', ha: 'goma sha huɗu' },
  num_21: { meaning: '21', en: 'twenty-one', pcm: 'twenty-one', ig: 'iri abụọ na otu', yo: 'mọ́kànlélógún', ha: 'ashirin da ɗaya' },
  num_30: { meaning: '30', en: 'thirty', pcm: 'thirty', ig: 'iri atọ', yo: 'ọgbọ̀n', ha: 'talatin' },

  unit_tablet: { meaning: 'tablet (one)', en: 'tablet', pcm: 'tablet', ig: 'mkpụrụ ọgwụ', yo: 'hóró òògùn', ha: 'ƙwaya' },
  unit_tablets: { meaning: 'tablets (more than one)', en: 'tablets', pcm: 'tablet', ig: 'mkpụrụ ọgwụ', yo: 'hóró òògùn', ha: 'ƙwaya' },
  unit_capsule: { meaning: 'capsule (one)', en: 'capsule', pcm: 'capsule', ig: 'kapsul', yo: 'kápúsù', ha: 'kafsul' },
  unit_capsules: { meaning: 'capsules (more than one)', en: 'capsules', pcm: 'capsule', ig: 'kapsul', yo: 'kápúsù', ha: 'kafsul' },
  unit_spoon: { meaning: 'spoon, 5 ml (one)', en: 'spoon', pcm: 'spoon', ig: 'ngaji', yo: 'ṣíbí', ha: 'cokali' },
  unit_spoons: { meaning: 'spoons, 5 ml (more than one)', en: 'spoons', pcm: 'spoon', ig: 'ngaji', yo: 'ṣíbí', ha: 'cokali' },

  time_morning: { meaning: 'in the morning', en: 'in the morning', pcm: 'for morning', ig: "n'ụtụtụ", yo: 'ní àárọ̀', ha: 'da safe' },
  time_afternoon: { meaning: 'in the afternoon', en: 'in the afternoon', pcm: 'for afternoon', ig: "n'ehihie", yo: 'ní ọ̀sán', ha: 'da rana' },
  time_night: { meaning: 'at night', en: 'at night', pcm: 'for night', ig: "n'abalị", yo: 'ní alẹ́', ha: 'da dare' },
  and: { meaning: 'and', en: 'and', pcm: 'and', ig: 'na', yo: 'àti', ha: 'da kuma' },

  food_before: { meaning: 'before food', en: 'before food', pcm: 'before you chop', ig: 'tupu i rie nri', yo: 'kí o tó jẹun', ha: 'kafin ka ci abinci' },
  food_after: { meaning: 'after food', en: 'after food', pcm: 'after you don chop', ig: 'mgbe i richara nri', yo: 'lẹ́yìn tí o bá jẹun', ha: 'bayan ka ci abinci' },

  for: { meaning: 'Do this for (how long)', en: 'Do this for', pcm: 'Do am for', ig: 'Mee nke a ruo', yo: 'Ṣe èyí fún', ha: 'Ka yi haka har' },
  word_day: { meaning: 'day (one)', en: 'day', pcm: 'day', ig: 'ụbọchị', yo: 'ọjọ́', ha: 'kwana' },
  word_days: { meaning: 'days', en: 'days', pcm: 'days', ig: 'ụbọchị', yo: 'ọjọ́', ha: 'kwana' },
  word_week: { meaning: 'week (one)', en: 'week', pcm: 'week', ig: 'izu', yo: 'ọ̀sẹ̀', ha: 'mako' },
  word_weeks: { meaning: 'weeks', en: 'weeks', pcm: 'weeks', ig: 'izu', yo: 'ọ̀sẹ̀', ha: 'mako' },

  dur_ongoing: {
    meaning: 'Take it every day, do not stop',
    en: 'Take it every day. Do not stop.',
    pcm: 'Take am every day. No stop am.',
    ig: 'Na-aṅụ ya kwa ụbọchị. Akwụsịla ya.', yo: 'Máa lò ó lójoojúmọ́. Má ṣe dá a dúró.', ha: 'Ka riƙa sha kowace rana. Kada ka daina.' },
  warn_finish: {
    meaning: 'Finish all of it, even if you feel better',
    en: 'Finish all of it, even if you feel better.',
    pcm: 'Finish all of am, even if you don dey feel better.',
    ig: 'Ṅụchaa ya niile, ọ bụrụgodị na ahụ adịla gị mma.', yo: 'Lo gbogbo rẹ̀ tán, bí ara rẹ bá tilẹ̀ ti yá.', ha: 'Ka shanye duka, ko da ka ji sauƙi.' },
  warn_nostop: {
    meaning: 'Do not stop unless your doctor or pharmacist says so',
    en: 'Do not stop this medicine unless your doctor or pharmacist says so.',
    pcm: 'No stop this medicine unless doctor or pharmacist talk say make you stop.',
    ig: 'Akwụsịla ọgwụ a ma ọ bụrụ na dọkịta agwaghị gị.', yo: 'Má ṣe dá òògùn yìí dúró àyàfi tí dókítà bá sọ bẹ́ẹ̀.', ha: 'Kada ka daina shan wannan magani sai likita ya ce ka daina.' },
  warn_shake: {
    meaning: 'Shake the bottle well first',
    en: 'Shake the bottle well before you take it.',
    pcm: 'Shake the bottle well before you take am.',
    ig: 'Kpaa karama ahụ nke ọma tupu ị ṅụọ ya.', yo: 'Mi ìgò náà dáadáa kí o tó lò ó.', ha: 'Ka girgiza kwalbar sosai kafin ka sha.' },

  checkup_in: {
    meaning: 'Your next check-up is in (how long)',
    en: 'Your next check-up is in',
    pcm: 'Your next check-up na in',
    ig: "Ị ga-alọghachi ka e lelee gị n'ime", yo: 'Àyẹ̀wò rẹ tó kàn yóò wáyé ní', ha: 'Ganin likita na gaba zai kasance nan da' },
  checkup_bring: { meaning: 'Bring this card with you', en: 'Bring this card with you.', pcm: 'Carry this card come.', ig: 'Bịa na kaadị a.', yo: 'Mú káàdì yìí wá.', ha: 'Ka zo da wannan katin.' },
  done: { meaning: 'Closing line', en: 'Get well soon.', pcm: 'Make you get better quick.', ig: 'Ka ahụ dị gị mma ngwa ngwa.', yo: 'Ara á yá ọ.', ha: 'Allah ya ba ka lafiya.' },
};

// Order used by the Voice studio, so related phrases are recorded together.
export const PHRASE_KEYS = Object.keys(PHRASES);

// Choices the pharmacist can pick from. Each maps to a recording above.
export const QTY_OPTIONS = [0.5, 1, 2, 3, 4];
export const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 21, 30];
export const WEEK_OPTIONS = [1, 2, 3, 4, 6, 8, 12];

export const UNITS = {
  tab: { one: 'unit_tablet', many: 'unit_tablets', label: 'Tablet', plural: 'tablets' },
  cap: { one: 'unit_capsule', many: 'unit_capsules', label: 'Capsule', plural: 'capsules' },
  spn: { one: 'unit_spoon', many: 'unit_spoons', label: 'Spoon (5 ml)', plural: 'spoons' },
};

export const TIMES = {
  m: { key: 'time_morning', label: 'Morning' },
  a: { key: 'time_afternoon', label: 'Afternoon' },
  n: { key: 'time_night', label: 'Night' },
};

export const FOOD = {
  b: { key: 'food_before', label: 'Before food' },
  a: { key: 'food_after', label: 'After food' },
  '': { key: null, label: 'Any time' },
};

export const WARNINGS = {
  f: { key: 'warn_finish', label: 'Finish all of it' },
  n: { key: 'warn_nostop', label: "Don't stop without asking" },
  k: { key: 'warn_shake', label: 'Shake well' },
};

export function numKey(n) {
  return n === 0.5 ? 'num_half' : `num_${n}`;
}
