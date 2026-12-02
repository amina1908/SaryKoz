/** Form validation helpers (shared). */

// Letters of any alphabet (incl. Kazakh), spaces, hyphens, apostrophes; 2–40 chars.
const NAME_RE = /^[\p{L}][\p{L}\s'’-]{1,39}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validators = {
  name: (v) => NAME_RE.test(String(v).trim()),
  email: (v) => EMAIL_RE.test(String(v).trim()),
  /** Accepts Kazakhstan numbers (+7 7XX…, 8 7XX…) and international numbers with 10–15 digits. */
  phone: (v) => {
    const digits = String(v).replace(/[\s()-]/g, '');
    if (!/^\+?\d{10,15}$/.test(digits)) return false;
    return true;
  },
  password: (v) => String(v).length >= 8 && /[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІіЁё]/.test(v) && /\d/.test(v),
  required: (v) => String(v).trim().length > 0,
};

/** 0..4 strength score. */
export function passwordStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/\d/.test(pw) && /\p{L}/u.test(pw)) s++;
  if (/[^\p{L}\d]/u.test(pw) || (/[a-zа-я]/.test(pw) && /[A-ZА-Я]/.test(pw))) s++;
  return s;
}

/** Normalises KZ phone numbers to +7XXXXXXXXXX. */
export function normalizePhone(v) {
  let d = String(v).replace(/[^\d+]/g, '');
  if (/^8\d{10}$/.test(d)) d = `+7${d.slice(1)}`;
  if (/^7\d{10}$/.test(d)) d = `+${d}`;
  return d;
}

/** Marks field valid/invalid. Returns boolean. */
export function setValid(input, ok) {
  const field = input.closest('.field');
  if (field) field.classList.toggle('invalid', !ok);
  input.setAttribute('aria-invalid', String(!ok));
  return ok;
}
