import { boot, toast } from '../app.js';
import { t } from '../i18n.js';
import { storage } from '../storage.js';
import { validators, setValid, passwordStrength, normalizePhone } from '../validation.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const next = (params.get('next') || '').replace(/[^\w.-]/g, '') || 'diary.html';

function showTab(name) {
  const login = name === 'login';
  $('tab-login').setAttribute('aria-selected', String(login));
  $('tab-signup').setAttribute('aria-selected', String(!login));
  $('login-form').classList.toggle('hidden', !login);
  $('signup-form').classList.toggle('hidden', login);
}

function render() {
  const u = storage.currentUser();
  $('auth-card').classList.toggle('hidden', !!u);
  $('profile-card').classList.toggle('hidden', !u);
  if (u) {
    $('p-first').value = u.firstName; $('p-last').value = u.lastName;
    $('p-phone').value = u.phone; $('p-email').value = u.email;
  }
}

function liveValidate(input, fn) {
  const check = () => setValid(input, fn(input.value));
  input.addEventListener('blur', check);
  input.addEventListener('input', () => { if (input.closest('.field').classList.contains('invalid')) check(); });
  return check;
}

async function main() {
  await boot();
  render();
  storage.on('auth', render);
  showTab(params.get('tab') === 'signup' ? 'signup' : 'login');
  $('tab-login').addEventListener('click', () => showTab('login'));
  $('tab-signup').addEventListener('click', () => showTab('signup'));
  document.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); showTab(a.dataset.goto); }));

  document.querySelectorAll('.pw-toggle').forEach((b) => b.addEventListener('click', () => {
    const inp = b.previousElementSibling;
    inp.type = inp.type === 'password' ? 'text' : 'password';
    b.textContent = inp.type === 'password' ? '👁️' : '🙈';
  }));

  /* ---- login ---- */
  const lEmail = liveValidate($('l-email'), validators.email);
  const lPass = liveValidate($('l-pass'), validators.required);
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-error').classList.add('hidden');
    const ok = [lEmail(), lPass()].every(Boolean);
    if (!ok) { document.querySelector('#login-form .invalid input')?.focus(); return; }
    try {
      await storage.login($('l-email').value, $('l-pass').value);
      toast(t('auth.welcomeBack', { name: storage.currentUser().firstName }), { icon: '👋' });
      setTimeout(() => { location.href = next; }, 600);
    } catch (err) {
      $('login-error').classList.remove('hidden');
    }
  });

  /* ---- sign up ---- */
  const checks = [
    liveValidate($('s-first'), validators.name),
    liveValidate($('s-last'), validators.name),
    liveValidate($('s-phone'), validators.phone),
    liveValidate($('s-email'), validators.email),
    liveValidate($('s-pass'), validators.password),
    liveValidate($('s-pass2'), (v) => v.length > 0 && v === $('s-pass').value),
  ];
  $('s-pass').addEventListener('input', () => {
    const s = passwordStrength($('s-pass').value);
    const m = $('pw-meter');
    m.style.width = `${(s / 4) * 100}%`;
    m.style.background = ['#d63a4a', '#d63a4a', '#e5a800', '#7c4dff', '#1f9d6b'][s];
  });
  $('s-agree').addEventListener('change', () => $('agree-field').classList.toggle('invalid', !$('s-agree').checked));

  $('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('signup-error');
    box.classList.add('hidden');
    const results = checks.map((c) => c());
    const agree = $('s-agree').checked;
    $('agree-field').classList.toggle('invalid', !agree);
    if (!results.every(Boolean) || !agree) { document.querySelector('#signup-form .invalid input')?.focus(); return; }
    try {
      await storage.register({
        firstName: $('s-first').value, lastName: $('s-last').value,
        phone: normalizePhone($('s-phone').value), email: $('s-email').value, password: $('s-pass').value,
      });
      toast(t('auth.welcome', { name: $('s-first').value.trim() }), { icon: '🎉' });
      setTimeout(() => { location.href = params.get('next') ? next : 'pet.html'; }, 900);
    } catch (err) {
      box.querySelector('p').textContent = err.code === 'email_taken' ? t('auth.err.emailTaken') : t('common.error');
      box.classList.remove('hidden');
      if (err.code === 'email_taken') setValid($('s-email'), false);
    }
  });

  /* ---- profile ---- */
  const pChecks = [liveValidate($('p-first'), validators.name), liveValidate($('p-last'), validators.name), liveValidate($('p-phone'), validators.phone)];
  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pChecks.map((c) => c()).every(Boolean)) return;
    await storage.updateProfile({ firstName: $('p-first').value, lastName: $('p-last').value, phone: normalizePhone($('p-phone').value) });
    toast(t('auth.saved'), { icon: '✅' });
  });
  $('logout').addEventListener('click', async () => { await storage.logout(); toast(t('auth.loggedOut'), { icon: '👋' }); });
}

main();
