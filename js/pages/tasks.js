import { boot, esc, requireLogin } from '../app.js';
import { t, formatDate } from '../i18n.js';
import { storage } from '../storage.js';
import { TASKS, ALL_DONE_BONUS, loadGame, completeTask, todayKey } from '../game.js';

const $ = (id) => document.getElementById(id);
const TIMED = { rule202020: 20, blinkBreak: 15 };
let game; let running = null;

function logLabel(reason) {
  const [kind, id] = String(reason).split(':');
  if (kind === 'task') return t(`tasks.items.${id}.name`);
  if (kind === 'bonus') return t('tasks.bonusAll');
  if (kind === 'buy') return `${t('tasks.bought')}: ${t(`pet.items.${id}`)}`;
  return reason;
}

function render() {
  const done = game.tasks.done;
  const total = TASKS.length;
  $('ring').style.setProperty('--p', Math.round((done.length / total) * 100));
  $('ring-text').textContent = `${done.length}/${total}`;
  $('coins').textContent = game.coins;
  $('streak').textContent = game.streak;
  $('bonus').textContent = t('tasks.bonus', { n: ALL_DONE_BONUS });

  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const active = new Set(game.activeDays || []);
  $('week').innerHTML = days.map((d) => `<div>${esc(formatDate(d, 'short').split(' ')[0])}<span class="d ${active.has(todayKey(d)) ? 'on' : ''}">${active.has(todayKey(d)) ? '⭐' : ''}</span></div>`).join('');

  $('tasks').innerHTML = TASKS.map((task) => {
    const isDone = done.includes(task.id);
    let action;
    if (isDone) action = `<span class="badge badge-ok">✓ ${esc(t('tasks.done'))}</span>`;
    else if (task.auto) action = `<a class="btn btn-sm btn-primary" href="${task.link}">${esc(t('tasks.go'))}</a>`;
    else if (TIMED[task.id]) action = `<button class="btn btn-sm btn-accent" type="button" data-timer="${task.id}">${running && running.id === task.id ? `⏳ ${running.left}` : `▶ ${TIMED[task.id]} ${esc(t('exercises.sec'))}`}</button>`;
    else action = `<button class="btn btn-sm btn-accent" type="button" data-done="${task.id}">${esc(t('tasks.markDone'))}</button>`;
    return `<div class="task ${isDone ? 'done' : ''}">
      <div class="t-ico">${task.ico}</div>
      <div class="t-body"><b>${esc(t(`tasks.items.${task.id}.name`))}</b><small>${esc(t(`tasks.items.${task.id}.desc`))}</small>
        <div class="t-reward"><i class="coin" style="width:14px;height:14px"></i> +${task.coins}${task.auto ? ` · <span class="muted">${esc(t('tasks.auto'))}</span>` : ''}</div></div>
      ${action}
    </div>`;
  }).join('');

  const log = game.log || [];
  $('log').innerHTML = log.length ? `<div class="task-list">${log.slice(0, 12).map((l) => `<div class="flex-between" style="border-bottom:1px solid var(--border);padding:6px 0">
      <span>${esc(logLabel(l.reason))}<br><span class="muted">${esc(formatDate(l.at))}</span></span>
      <b style="color:${l.amount >= 0 ? 'var(--green-600)' : 'var(--red-600)'}">${l.amount >= 0 ? '+' : ''}${l.amount}</b></div>`).join('')}</div>`
    : `<p class="muted">${esc(t('tasks.noHistory'))}</p>`;
}

async function refresh() { game = await loadGame(); if (game) render(); }

async function main() {
  await boot();
  if (!requireLogin($('root'))) return;
  await refresh();
  $('tasks').addEventListener('click', async (e) => {
    const d = e.target.closest('[data-done]');
    const tm = e.target.closest('[data-timer]');
    if (d) { await completeTask(d.dataset.done); }
    if (tm && !running) {
      running = { id: tm.dataset.timer, left: TIMED[tm.dataset.timer] };
      render();
      const iv = setInterval(async () => {
        running.left -= 1;
        if (running.left <= 0) { clearInterval(iv); const id = running.id; running = null; await completeTask(id); return; }
        render();
      }, 1000);
    }
  });
  storage.on('game', refresh);
  document.addEventListener('langchange', refresh);
}

main();
