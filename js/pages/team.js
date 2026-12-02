import { boot, esc } from '../app.js';
import { t } from '../i18n.js';
import { TEAM, MENTORS, CONTACTS } from '../data/team.js';
import { validators, setValid } from '../validation.js';

const $ = (id) => document.getElementById(id);

function card(m) {
  const photo = m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}" loading="lazy">` : esc(m.emoji || '🙂');
  return `<div class="card member">
    <div class="avatar-ph">${photo}</div>
    <b>${esc(m.name || t('team.namePlaceholder'))}</b>
    <small>${esc(m.roleText || t(`team.roles.${m.role}`))}</small>
  </div>`;
}

function render() {
  $('team').innerHTML = TEAM.map(card).join('');
  $('mentors').innerHTML = MENTORS.map(card).join('');
  const c = CONTACTS;
  const items = [
    c.email && `📧 <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`,
    c.phone && `📞 <a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a>`,
    c.instagram && `📸 Instagram: <a href="https://instagram.com/${esc(c.instagram)}" target="_blank" rel="noopener">@${esc(c.instagram)}</a>`,
    c.telegram && `✈️ Telegram: <a href="https://t.me/${esc(c.telegram)}" target="_blank" rel="noopener">@${esc(c.telegram)}</a>`,
    c.github && `💻 GitHub: <a href="${esc(c.github)}" target="_blank" rel="noopener">SaryKoz</a>`,
    `🏫 ${esc(t('team.school'))}`,
  ].filter(Boolean);
  $('contact-list').innerHTML = items.map((x) => `<li><span>${x}</span></li>`).join('');
}

async function main() {
  await boot();
  render();
  document.addEventListener('langchange', render);
  $('contact-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = [setValid($('c-name'), validators.required($('c-name').value)), setValid($('c-msg'), validators.required($('c-msg').value))].every(Boolean);
    if (!ok) return;
    const subject = encodeURIComponent(`SaryKoz: ${$('c-name').value.trim()}`);
    const body = encodeURIComponent($('c-msg').value.trim());
    location.href = `mailto:${CONTACTS.email}?subject=${subject}&body=${body}`;
  });
  if (location.hash === '#contacts') $('contacts').scrollIntoView();
}

main();
