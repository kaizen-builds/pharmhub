// A small demo formulary: the medicines and strengths this pharmacy is known to stock.
// ing: active ingredients, for same-ingredient duplicate checks. max: the usual adult maximum in mg
// a day (BNF), for a hard ceiling on the card. Only set where one limit is well established; a
// clinician must review these before real use.
// It is a typo guard, not a drug database. A name or strength that is not on this list
// can still go on a card, but only after the pharmacist confirms it on purpose.

export const FORMULARY = [
  { name: 'Amlodipine', strengths: ['5 mg', '10 mg'], ing: ['amlodipine'], max: 10 },
  { name: 'Lisinopril', strengths: ['5 mg', '10 mg', '20 mg'], ing: ['lisinopril'], max: 80 },
  { name: 'Losartan', strengths: ['50 mg', '100 mg'], ing: ['losartan'], max: 150 },
  { name: 'Hydrochlorothiazide', strengths: ['25 mg'], ing: ['hydrochlorothiazide'], max: 50 },
  { name: 'Metformin', strengths: ['500 mg', '850 mg', '1000 mg'], ing: ['metformin'], max: 3000 },
  { name: 'Glibenclamide', strengths: ['5 mg'], ing: ['glibenclamide'], max: 15 },
  { name: 'Amoxicillin', strengths: ['250 mg', '500 mg'], ing: ['amoxicillin'] },
  { name: 'Amoxicillin-clavulanate', strengths: ['625 mg'], ing: ['amoxicillin', 'clavulanate'] },
  { name: 'Ciprofloxacin', strengths: ['250 mg', '500 mg'], ing: ['ciprofloxacin'], max: 1500 },
  { name: 'Metronidazole', strengths: ['200 mg', '400 mg'], ing: ['metronidazole'] },
  { name: 'Paracetamol', strengths: ['500 mg'], ing: ['paracetamol'], max: 4000 },
  { name: 'Ibuprofen', strengths: ['200 mg', '400 mg'], ing: ['ibuprofen'], max: 2400 },
  { name: 'Folic acid', strengths: ['5 mg'], ing: ['folic acid'] },
  { name: 'Ferrous sulphate', strengths: ['200 mg'], ing: ['ferrous sulphate'] },
  { name: 'Vitamin C', strengths: ['100 mg'], ing: ['vitamin c'] },
  { name: 'Omeprazole', strengths: ['20 mg', '40 mg'], ing: ['omeprazole'] },
  { name: 'Cough syrup', strengths: [], liquid: true, ing: [] },
];

// Common brand names and the list entry they contain. A brand is still off the list (it needs the
// pharmacist's confirmation), but its ingredient counts for duplicates and the daily maximum.
export const BRANDS = {
  panadol: 'Paracetamol', tylenol: 'Paracetamol', calpol: 'Paracetamol',
  brufen: 'Ibuprofen', nurofen: 'Ibuprofen', advil: 'Ibuprofen',
  augmentin: 'Amoxicillin-clavulanate', amoxil: 'Amoxicillin', flagyl: 'Metronidazole',
  ciprobay: 'Ciprofloxacin', glucophage: 'Metformin', norvasc: 'Amlodipine', cozaar: 'Losartan',
  daonil: 'Glibenclamide', losec: 'Omeprazole',
};

/** Every "Name strength" pair, for the autocomplete list. */
export const FORMULARY_OPTIONS = FORMULARY.flatMap((f) => (f.strengths.length ? f.strengths.map((s) => `${f.name} ${s}`) : [f.name]));

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Splits "Amoxicillin 500mg" into a name and a normalised strength ("500 mg"). */
export function splitMedicine(input) {
  const s = String(input || '').trim().replace(/\s+/g, ' ');
  const m = /^(.*?)\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)\b\.?$/i.exec(s);
  if (!m) return { name: s, strength: '' };
  return { name: m[1].trim(), strength: `${m[2]} ${m[3].toLowerCase()}` };
}

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/**
 * Checks a medicine against the formulary.
 * status: 'known' | 'no-strength' (name known, strength missing) |
 *         'unknown-strength' (name known, strength not stocked) | 'unknown' (name not on the list) | 'empty'
 */
export function checkMedicine(input) {
  const { name, strength } = splitMedicine(input);
  if (!name) return { status: 'empty', message: '' };
  const entry = FORMULARY.find((f) => norm(f.name) === norm(name));
  if (!entry) {
    const close = FORMULARY.map((f) => [f, distance(norm(f.name), norm(name))]).sort((x, y) => x[1] - y[1])[0];
    const suggestion = close && close[1] <= 3 ? close[0].name + (strength ? ` ${strength}` : '') : '';
    return {
      status: 'unknown',
      suggestion,
      message: `"${name}" is not on this pharmacy's medicine list.${suggestion ? ` Did you mean ${suggestion}?` : ''}`,
    };
  }
  if (!entry.strengths.length) return { status: 'known', message: '' };
  if (!strength) {
    return { status: 'no-strength', message: `Add the strength of ${entry.name}: ${entry.strengths.join(' or ')}.` };
  }
  if (!entry.strengths.includes(strength)) {
    return { status: 'unknown-strength', message: `${entry.name} ${strength} is not a strength on this list (${entry.strengths.join(', ')}).` };
  }
  return { status: 'known', message: '' };
}

/** The medicine's identity for duplicate checks: the list's name if it is on the list, else the typed name. */
export function medicineKey(input) {
  const { name } = splitMedicine(input);
  const entry = FORMULARY.find((f) => norm(f.name) === norm(name));
  return norm(entry ? entry.name : name);
}

/** The list entry for a typed medicine, if any. */
export function formularyEntry(input) {
  const { name } = splitMedicine(input);
  return FORMULARY.find((f) => norm(f.name) === norm(name)) || null;
}

// Dosing shorthand belongs in the buttons, not the name. Typed into the name, it would be shown and
// spoken as part of the medicine's name while the buttons might say something else.
const SHORTHAND = [
  [/\b(od|bd|bid|tds|tid|qds|qid|nocte|mane|prn|stat|sos|hs|qhs|ac|pc|q\d+h)\b/, (m) => `"${m[1]}"`],
  [/\b\d+\s*[-–]\s*\d+\s*[-–]\s*\d+\b/, (m) => `"${m[0]}"`],
  [/(?:^|\s)[x×]\s*\d+|\b\d+\s*\/\s*(?:7|52|12)\b/, (m) => `"${m[0].trim()}"`],
  [/\b\d+(?:\.\d+)?\s*(tabs?|tablets?|caps?|capsules?|spoons?|tsp|teaspoons?)\b/, (m) => `"${m[0]}"`],
  [/\b(daily|twice|thrice|once|times|days?|weeks?|morning|afternoon|night|before|after|food|meals?)\b/, (m) => `"${m[1]}"`],
];

/** Returns the shorthand found in a medicine name (for the message), or null. */
export function shorthandIn(input) {
  const s = String(input || '').toLowerCase().replace(/(\b[a-z])\.(?=[a-z]\b|[a-z]\.)/g, '$1').replace(/\.(?=\s|$)/g, ' ');
  for (const [re, show] of SHORTHAND) {
    const m = re.exec(s);
    if (m) return show(m);
  }
  return null;
}

const ALL_INGREDIENTS = [...new Set(FORMULARY.flatMap((f) => f.ing))].sort((a, b) => b.length - a.length);

/** The list entry a typed medicine stands for: by name, by brand, or null. */
function entryFor(input) {
  const { name } = splitMedicine(input);
  const direct = FORMULARY.find((f) => norm(f.name) === norm(name));
  if (direct) return direct;
  const words = norm(name).split(/[\s-]+/);
  const brand = words.map((w) => BRANDS[w]).find(Boolean);
  return brand ? FORMULARY.find((f) => f.name === brand) : null;
}

/** Active ingredients of a typed medicine: from the list, a brand, or an ingredient named in it. */
export function ingredientsOf(input) {
  const entry = entryFor(input);
  const { name } = splitMedicine(input);
  const n = norm(name);
  // A typed name that names an ingredient ("Emzor Paracetamol") is that ingredient.
  const named = ALL_INGREDIENTS.find((i) => new RegExp(`(^|[\\s-])${i}($|[\\s-])`).test(n));
  if (entry && entry.ing.length) return [...entry.ing];
  return named ? [named] : [];
}

/** mg of the single active ingredient taken per day on this line, or null if it can't be counted. */
export function dailyMg(med) {
  const { strength } = splitMedicine(med.d);
  const m = /^(\d+(?:\.\d+)?) (mg|g|mcg)$/.exec(strength);
  if (!m || med.q == null || !med.t || ingredientsOf(med.d).length !== 1) return null;
  const mg = Number(m[1]) * { mg: 1, g: 1000, mcg: 0.001 }[m[2]];
  return mg * med.q * med.t.length;
}

/** The adult daily maximum for an ingredient in mg, if the list sets one. */
export function maxDailyMg(ingredient) {
  const e = FORMULARY.find((f) => f.ing.length === 1 && f.ing[0] === ingredient && f.max);
  return e ? e.max : null;
}
