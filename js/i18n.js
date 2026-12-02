/**
 * SaryKoz i18n — tiny translation engine.
 *
 * All texts live in /lang/kk.json, /lang/ru.json, /lang/en.json.
 * In HTML use attributes:
 *   data-i18n="home.hero.title"            -> textContent
 *   data-i18n-html="home.hero.title"       -> innerHTML (only for our own trusted texts)
 *   data-i18n-placeholder="auth.email"     -> placeholder
 *   data-i18n-aria="nav.menu"              -> aria-label
 *   data-i18n-title="..."                  -> title attribute
 * In JS: import { t } from './i18n.js'; t('home.hero.title', { name: 'Aru' })
 */

export const LANGS = ['kk', 'ru', 'en'];
export const LANG_LABELS = { kk: 'Қаз', ru: 'Рус', en: 'Eng' };
/** BCP-47 codes for speech synthesis and date formatting. */
export const LOCALES = { kk: 'kk-KZ', ru: 'ru-RU', en: 'en-US' };
const STORAGE_KEY = 'sk_lang';
const FALLBACK = 'en';

const cache = {};
let dict = {};
let fallbackDict = {};
let current = null;

function detectLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch (_) { /* storage blocked */ }
  const nav = (navigator.languages || [navigator.language || '']).map((l) => String(l).slice(0, 2).toLowerCase());
  for (const l of nav) if (LANGS.includes(l)) return l;
  return 'kk';
}

async function fetchDict(lang) {
  if (cache[lang]) return cache[lang];
  const url = new URL(`../lang/${lang}.json`, import.meta.url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Cannot load ${url}`);
  cache[lang] = await res.json();
  return cache[lang];
}

function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/** Translate a key. Returns strings, arrays or objects (for lists). */
export function t(key, vars) {
  let v = lookup(dict, key);
  if (v === undefined) v = lookup(fallbackDict, key);
  if (v === undefined) return key;
  if (typeof v === 'string' && vars) {
    return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
  }
  return v;
}

/** Same as t() but for a specific language (used for the 3-language disclaimer). */
export function tIn(lang, key) {
  const v = lookup(cache[lang] || {}, key);
  return v === undefined ? t(key) : v;
}

export function getLang() { return current || detectLang(); }
export function getLocale() { return LOCALES[getLang()]; }

export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  const titleKey = document.body && document.body.dataset.title;
  if (titleKey) document.title = `${t(titleKey)} · SaryKoz`;
}

export async function setLang(lang) {
  if (!LANGS.includes(lang)) lang = FALLBACK;
  const [d, fb] = await Promise.all([fetchDict(lang), fetchDict(FALLBACK)]);
  dict = d; fallbackDict = fb; current = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) { /* ignore */ }
  document.documentElement.lang = lang;
  applyTranslations();
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

export async function initI18n() {
  await setLang(detectLang());
  // preload other languages in the background (needed for the 3-language disclaimer)
  LANGS.forEach((l) => fetchDict(l).catch(() => {}));
}

export async function ensureAllLangs() {
  await Promise.all(LANGS.map(fetchDict));
}

const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];

/**
 * Formats a date. style: 'long' (date + time), 'date' (date only), 'short' (day + month).
 * Kazakh is formatted manually because some browsers ship without Kazakh locale data.
 */
export function formatDate(value, style = 'long') {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const z = (n) => String(n).padStart(2, '0');
  if (getLang() === 'kk') {
    const day = `${d.getDate()} ${KK_MONTHS[d.getMonth()]}`;
    if (style === 'short') return `${d.getDate()} ${KK_MONTHS[d.getMonth()].slice(0, 3)}`;
    if (style === 'date') return `${d.getFullYear()} ж. ${day}`;
    return `${d.getFullYear()} ж. ${day}, ${z(d.getHours())}:${z(d.getMinutes())}`;
  }
  const opts = style === 'short' ? { day: 'numeric', month: 'short' } : style === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' };
  try { return new Intl.DateTimeFormat(getLocale(), opts).format(d); } catch (_) { return d.toLocaleString(); }
}
