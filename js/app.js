/**
 * SaryKoz app shell: header, navigation, language switcher, footer, toasts, login gate.
 * Every page imports `boot()` from here.
 */
import { initI18n, setLang, getLang, t, LANGS, LANG_LABELS, applyTranslations, ensureAllLangs, tIn } from './i18n.js';
import { storage } from './storage.js';

export const NAV = [
  { href: 'index.html', key: 'nav.home', ico: '🏠', bottom: true },
  { href: 'symptoms.html', key: 'nav.symptoms', ico: '📝' },
  { href: 'exercises.html', key: 'nav.exercises', ico: '👀', bottom: true },
  { href: 'tasks.html', key: 'nav.tasks', ico: '✅', bottom: true },
  { href: 'pet.html', key: 'nav.pet', ico: '🐣', bottom: true },
  { href: 'diary.html', key: 'nav.diary', ico: '📊', bottom: true },
  { href: 'device.html', key: 'nav.device', ico: '🔌' },
  { href: 'camera.html', key: 'nav.camera', ico: '📷' },
  { href: 'team.html', key: 'nav.team', ico: '👥' },
];

export const LOGO_SVG = `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs><linearGradient id="lg-logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c4dff"/><stop offset="1" stop-color="#4b22a8"/></linearGradient></defs>
  <rect width="64" height="64" rx="18" fill="url(#lg-logo)"/>
  <path d="M8 32 Q32 8 56 32 Q32 56 8 32 Z" fill="#fff"/>
  <circle cx="32" cy="32" r="11" fill="#ffc531"/>
  <circle cx="32" cy="32" r="5" fill="#2a1259"/>
  <circle cx="35" cy="29" r="2" fill="#fff"/>
</svg>`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

function currentPage() {
  const p = location.pathname.split('/').pop();
  return p === '' ? 'index.html' : p;
}

function langSwitchHTML() {
  return `<div class="lang-switch" role="group" data-i18n-aria="nav.language">
    ${LANGS.map((l) => `<button type="button" data-lang="${l}" aria-pressed="${l === getLang()}" lang="${l}">${LANG_LABELS[l]}</button>`).join('')}
  </div>`;
}

function renderHeader() {
  const page = currentPage();
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container header-inner">
      <a class="brand" href="index.html">${LOGO_SVG}<span>Sary<b>Koz</b></span></a>
      <nav class="main-nav" data-i18n-aria="nav.main">
        <ul>${NAV.map((n) => `<li><a href="${n.href}" class="${n.href === page ? 'active' : ''}" data-i18n="${n.key}"></a></li>`).join('')}</ul>
      </nav>
      <div class="header-actions">
        <a class="coin-pill hidden" href="tasks.html" id="hdr-coins"><i class="coin"></i><span>0</span></a>
        ${langSwitchHTML()}
        <a class="user-btn" id="hdr-user" href="register.html" data-i18n-aria="nav.account">👤</a>
        <button class="menu-toggle" type="button" id="menu-open" data-i18n-aria="nav.menu" aria-expanded="false"><span></span></button>
      </div>
    </div>`;
  document.body.prepend(header);

  // drawer (mobile menu)
  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  const drawer = document.createElement('aside');
  drawer.className = 'drawer';
  drawer.setAttribute('aria-hidden', 'true');
  drawer.innerHTML = `
    <div class="drawer-head">
      <a class="brand" href="index.html">${LOGO_SVG}<span>Sary<b>Koz</b></span></a>
      <button class="close-btn" type="button" id="menu-close" data-i18n-aria="nav.close">×</button>
    </div>
    <ul>${NAV.map((n) => `<li><a class="nav-link ${n.href === page ? 'active' : ''}" href="${n.href}"><span class="nav-ico">${n.ico}</span><span data-i18n="${n.key}"></span></a></li>`).join('')}</ul>
    <div class="drawer-foot">
      ${langSwitchHTML()}
      <div id="drawer-account"></div>
    </div>`;
  document.body.append(backdrop, drawer);

  const open = () => { document.body.classList.add('drawer-open'); drawer.setAttribute('aria-hidden', 'false'); document.getElementById('menu-open').setAttribute('aria-expanded', 'true'); };
  const close = () => { document.body.classList.remove('drawer-open'); drawer.setAttribute('aria-hidden', 'true'); document.getElementById('menu-open').setAttribute('aria-expanded', 'false'); };
  document.getElementById('menu-open').addEventListener('click', open);
  document.getElementById('menu-close').addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // bottom nav
  const bn = document.createElement('nav');
  bn.className = 'bottom-nav';
  bn.setAttribute('data-i18n-aria', 'nav.main');
  bn.innerHTML = NAV.filter((n) => n.bottom).map((n) => `<a href="${n.href}" class="${n.href === page ? 'active' : ''}"><span class="bn-ico">${n.ico}</span><span data-i18n="${n.key}"></span></a>`).join('');
  document.body.append(bn);

  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  document.addEventListener('langchange', () => {
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
    renderAccount();
  });
}

function renderFooter() {
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <a class="brand" href="index.html">${LOGO_SVG}<span>Sary<b>Koz</b></span></a>
          <p class="mt-2" data-i18n="footer.about"></p>
          <p class="small" data-i18n="disclaimer.short"></p>
        </div>
        <div>
          <h4 data-i18n="footer.platform"></h4>
          <ul>${NAV.slice(1, 7).map((n) => `<li><a href="${n.href}" data-i18n="${n.key}"></a></li>`).join('')}</ul>
        </div>
        <div>
          <h4 data-i18n="footer.project"></h4>
          <ul>
            <li><a href="team.html" data-i18n="nav.team"></a></li>
            <li><a href="team.html#contacts" data-i18n="footer.contacts"></a></li>
            <li><a href="device.html#format" data-i18n="footer.forDevs"></a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} SaryKoz · <span data-i18n="footer.school"></span></span>
        <span data-i18n="footer.made"></span>
      </div>
    </div>`;
  document.body.append(f);
  const host = document.createElement('div');
  host.className = 'toast-host';
  host.setAttribute('aria-live', 'polite');
  host.id = 'toast-host';
  document.body.append(host);
}

async function renderAccount() {
  const u = storage.currentUser();
  const btn = document.getElementById('hdr-user');
  const da = document.getElementById('drawer-account');
  const pill = document.getElementById('hdr-coins');
  if (!btn) return;
  if (u) {
    btn.textContent = (u.firstName || '?').charAt(0).toUpperCase();
    btn.href = 'diary.html';
    btn.title = `${u.firstName} ${u.lastName}`;
    da.innerHTML = `<p class="small mb-0"><b>${esc(u.firstName)} ${esc(u.lastName)}</b><br><span class="muted">${esc(u.email)}</span></p>
      <button class="btn btn-ghost btn-sm btn-block" type="button" id="logout-btn">${esc(t('auth.logout'))}</button>`;
    document.getElementById('logout-btn').addEventListener('click', async () => { await storage.logout(); location.href = 'index.html'; });
    const g = await storage.getGame();
    pill.classList.remove('hidden');
    pill.querySelector('span').textContent = g ? g.coins : 0;
  } else {
    btn.textContent = '👤';
    btn.href = 'register.html';
    btn.title = t('nav.login');
    da.innerHTML = `<a class="btn btn-primary btn-block" href="register.html">${esc(t('nav.login'))}</a>`;
    pill.classList.add('hidden');
  }
}

/** Show a toast message. */
export function toast(message, { type = '', icon = '✨', timeout = 3200 } = {}) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icon}</span><span>${esc(message)}</span>`;
  host.append(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, timeout);
}

/** Disclaimer in all three languages (required on pages with advice). */
export async function renderDisclaimers() {
  const els = document.querySelectorAll('[data-disclaimer]');
  if (!els.length) return;
  await ensureAllLangs();
  els.forEach((el) => {
    el.classList.add('disclaimer');
    el.setAttribute('role', 'note');
    el.innerHTML = `<span class="a-ico">⚕️</span><div><strong data-i18n="disclaimer.title"></strong><ul>
      ${LANGS.map((l) => `<li lang="${l}"><span>${l}</span> ${esc(tIn(l, 'disclaimer.text'))}</li>`).join('')}
    </ul></div>`;
    applyTranslations(el);
  });
}

/** Renders a "please log in" card into `container` if no user. Returns the user or null. */
export function requireLogin(container) {
  const u = storage.currentUser();
  if (u) return u;
  container.innerHTML = `<div class="card gate">
      <div class="e-ico">🔐</div>
      <h2 data-i18n="gate.title"></h2>
      <p class="muted" data-i18n="gate.text"></p>
      <div class="btn-row" style="justify-content:center">
        <a class="btn btn-primary" href="register.html?next=${encodeURIComponent(currentPage())}" data-i18n="gate.login"></a>
        <a class="btn btn-ghost" href="register.html?tab=signup&next=${encodeURIComponent(currentPage())}" data-i18n="gate.signup"></a>
      </div>
    </div>`;
  applyTranslations(container);
  return null;
}

/** Boot every page: storage + i18n + shell. */
export async function boot() {
  await storage.init();
  renderHeader();
  renderFooter();
  await initI18n();
  await renderAccount();
  await renderDisclaimers();
  storage.on('auth', renderAccount);
  storage.on('game', renderAccount);
  return storage.currentUser();
}
