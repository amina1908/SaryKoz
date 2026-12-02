/**
 * Symptom catalogue for the checklist.
 * Texts (name, hint, tip) live in lang/*.json under symptoms.items.<id>.
 * level: 'watch'  — self-care tips are usually enough, watch how it goes
 *        'doctor' — worth booking a visit to a doctor
 *        'urgent' — red flag: seek medical help as soon as possible
 */
export const SYMPTOM_GROUPS = [
  {
    id: 'look', ico: '👁️',
    items: [
      { id: 'yellow', ico: '🟡', level: 'doctor' },
      { id: 'redness', ico: '🔴', level: 'watch' },
      { id: 'swelling', ico: '🎈', level: 'watch' },
      { id: 'discharge', ico: '💧', level: 'doctor' },
      { id: 'crust', ico: '🌅', level: 'watch' },
      { id: 'stye', ico: '🔘', level: 'watch' },
      { id: 'bloodspot', ico: '🩸', level: 'watch' },
    ],
  },
  {
    id: 'feel', ico: '🤲',
    items: [
      { id: 'dryness', ico: '🏜️', level: 'watch' },
      { id: 'burning', ico: '🔥', level: 'watch' },
      { id: 'itching', ico: '🪶', level: 'watch' },
      { id: 'gritty', ico: '⏳', level: 'watch' },
      { id: 'tearing', ico: '😢', level: 'watch' },
      { id: 'light', ico: '☀️', level: 'watch' },
      { id: 'pain', ico: '⚡', level: 'doctor' },
    ],
  },
  {
    id: 'vision', ico: '🔭',
    items: [
      { id: 'blurry', ico: '🌫️', level: 'watch' },
      { id: 'farBlur', ico: '🏫', level: 'doctor' },
      { id: 'halos', ico: '⭕', level: 'doctor' },
      { id: 'floaters', ico: '🦠', level: 'doctor' },
      { id: 'night', ico: '🌙', level: 'doctor' },
      { id: 'double', ico: '👯', level: 'urgent' },
      { id: 'flashes', ico: '✨', level: 'urgent' },
      { id: 'suddenLoss', ico: '🌑', level: 'urgent' },
    ],
  },
  {
    id: 'habits', ico: '💻',
    items: [
      { id: 'fatigue', ico: '🥱', level: 'watch' },
      { id: 'twitch', ico: '〰️', level: 'watch' },
      { id: 'headache', ico: '🤕', level: 'watch' },
      { id: 'squint', ico: '😑', level: 'watch' },
      { id: 'screen', ico: '📱', level: 'watch' },
      { id: 'lenses', ico: '🔵', level: 'watch' },
    ],
  },
  {
    id: 'body', ico: '🧍',
    items: [
      { id: 'yellowSkin', ico: '🟨', level: 'doctor' },
      { id: 'fever', ico: '🌡️', level: 'doctor' },
      { id: 'injury', ico: '⚠️', level: 'urgent' },
      { id: 'chemical', ico: '🧪', level: 'urgent' },
    ],
  },
];

export const ALL_SYMPTOMS = SYMPTOM_GROUPS.flatMap((g) => g.items);
export const LEVELS = ['ok', 'watch', 'doctor', 'urgent'];

/**
 * Gentle rule-based assessment. NOT a diagnosis.
 * @param {string[]} ids        selected symptom ids
 * @param {object}   ctx        { duration: 'today'|'days'|'week'|'month', eyes: 'one'|'both' }
 * @returns {{ level, reasons: string[] }}  reasons are translation keys under symptoms.reasons
 */
export function assess(ids, ctx = {}) {
  const sel = ALL_SYMPTOMS.filter((s) => ids.includes(s.id));
  let level = sel.length ? 'watch' : 'ok';
  const reasons = [];
  const raise = (l, r) => { if (LEVELS.indexOf(l) > LEVELS.indexOf(level)) level = l; if (r && !reasons.includes(r)) reasons.push(r); };

  sel.filter((s) => s.level === 'urgent').forEach(() => raise('urgent', 'redFlag'));
  sel.filter((s) => s.level === 'doctor').forEach(() => raise('doctor', 'doctorSymptom'));

  const has = (id) => ids.includes(id);
  if (has('yellow') && has('yellowSkin')) raise('urgent', 'jaundice');
  if (has('lenses') && (has('redness') || has('pain') || has('light'))) raise('doctor', 'lenses');
  if (has('redness') && has('pain') && has('light')) raise('urgent', 'redPainLight');
  if (sel.length && (ctx.duration === 'week' || ctx.duration === 'month')) raise('doctor', 'longDuration');
  if (sel.length >= 6) raise('doctor', 'many');
  if (has('blurry') && ctx.duration === 'month') raise('doctor', 'blurryLong');
  return { level, reasons };
}
