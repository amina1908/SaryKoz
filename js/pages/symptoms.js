import { boot, esc, toast } from '../app.js';
import { t, applyTranslations } from '../i18n.js';
import { storage } from '../storage.js';
import { SYMPTOM_GROUPS, ALL_SYMPTOMS, assess } from '../data/symptoms.js';
import { completeTask } from '../game.js';

const $ = (id) => document.getElementById(id);
let lastResult = null;

function renderGroups() {
  const checked = new Set([...document.querySelectorAll('#groups input:checked')].map((i) => i.value));
  $('groups').innerHTML = SYMPTOM_GROUPS.map((g) => `
    <div class="symptom-group">
      <h3><span>${g.ico}</span><span data-i18n="symptoms.groups.${g.id}"></span></h3>
      <div class="symptom-grid">
        ${g.items.map((s) => `
          <label class="check-card ${s.level === 'urgent' ? 'red-flag' : ''}">
            <input type="checkbox" name="s" value="${s.id}" ${checked.has(s.id) ? 'checked' : ''}>
            <span class="box">✓</span>
            <span class="sym-ico" aria-hidden="true">${s.ico}</span>
            <span class="sym-text"><span data-i18n="symptoms.items.${s.id}.name"></span><small data-i18n="symptoms.items.${s.id}.hint"></small></span>
          </label>`).join('')}
      </div>
    </div>`).join('');
  applyTranslations($('groups'));
  updateCount();
}

function updateCount() { $('count').textContent = document.querySelectorAll('#groups input:checked').length; }

function chipGroup(id) {
  const el = $(id);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
  });
  return () => el.querySelector('[aria-pressed="true"]')?.dataset.v;
}

const LEVEL_ICON = { ok: '😊', watch: '👀', doctor: '🩺', urgent: '🚑' };
const LEVEL_ALERT = { ok: 'alert-ok', watch: 'alert-info', doctor: 'alert-warn', urgent: 'alert-danger' };

function renderResult(res) {
  const { ids, level, reasons } = res;
  const sel = ALL_SYMPTOMS.filter((s) => ids.includes(s.id));
  const generalTips = t('symptoms.generalTips');
  const redFlags = t('symptoms.redFlags');
  $('result').innerHTML = `
    <div class="card">
      <div class="card-title"><h2>${esc(t('symptoms.resultTitle'))}</h2><span class="badge">${sel.length} ${esc(t('symptoms.selected'))}</span></div>
      <div class="alert ${LEVEL_ALERT[level]}"><span class="a-ico">${LEVEL_ICON[level]}</span>
        <div><p><b>${esc(t(`symptoms.levels.${level}.title`))}</b></p><p>${esc(t(`symptoms.levels.${level}.text`))}</p>
        ${reasons.length ? `<ul class="small" style="margin:8px 0 0;padding-left:18px">${reasons.map((r) => `<li>${esc(t(`symptoms.reasons.${r}`))}</li>`).join('')}</ul>` : ''}</div>
      </div>

      ${sel.length ? `<h3 class="mt-3">${esc(t('symptoms.tipsTitle'))}</h3>
      <div class="result-list">
        ${sel.map((s) => `<div class="result-item level-${s.level}">
          <h4>${s.ico} ${esc(t(`symptoms.items.${s.id}.name`))} ${s.level !== 'watch' ? `<span class="badge ${s.level === 'urgent' ? 'badge-bad' : 'badge-warn'}">${esc(t(`symptoms.badge.${s.level}`))}</span>` : ''}</h4>
          <p>${esc(t(`symptoms.items.${s.id}.tip`))}</p></div>`).join('')}
      </div>` : ''}

      <div class="grid grid-2 mt-3">
        <div><h3>${esc(t('symptoms.generalTitle'))}</h3><ul class="list-check">${(Array.isArray(generalTips) ? generalTips : []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="alert alert-danger" style="display:block"><h3>🚑 ${esc(t('symptoms.redFlagsTitle'))}</h3><ul style="margin:0;padding-left:18px">${(Array.isArray(redFlags) ? redFlags : []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>

      <div class="btn-row mt-3">
        <a class="btn btn-primary" href="exercises.html">${esc(t('symptoms.toExercises'))}</a>
        ${storage.currentUser() ? `<a class="btn btn-ghost" href="diary.html">${esc(t('symptoms.toDiary'))}</a>` : `<a class="btn btn-ghost" href="register.html?tab=signup&next=symptoms.html">${esc(t('symptoms.signupToSave'))}</a>`}
      </div>
      <p class="small muted mt-2 mb-0">${esc(t('symptoms.notDiagnosis'))}</p>
    </div>`;
  $('result').classList.remove('hidden');
}

async function main() {
  await boot();
  renderGroups();
  const getDuration = chipGroup('duration');
  const getEyes = chipGroup('eyes');
  $('groups').addEventListener('change', updateCount);

  $('reset').addEventListener('click', () => {
    document.querySelectorAll('#groups input').forEach((i) => { i.checked = false; });
    $('note').value = ''; updateCount(); $('result').classList.add('hidden'); lastResult = null;
  });

  $('survey').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ids = [...document.querySelectorAll('#groups input:checked')].map((i) => i.value);
    const ctx = { duration: getDuration(), eyes: getEyes() };
    const { level, reasons } = assess(ids, ctx);
    lastResult = { ids, level, reasons, ...ctx, note: $('note').value.trim() };
    renderResult(lastResult);
    $('result').focus();
    $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (storage.currentUser()) {
      await storage.addSurvey({ symptoms: ids, level, reasons, duration: ctx.duration, eyes: ctx.eyes, note: lastResult.note });
      toast(t('symptoms.savedToDiary'), { icon: '📒' });
      await completeTask('survey');
    }
  });

  document.addEventListener('langchange', () => { renderGroups(); if (lastResult) renderResult(lastResult); });
}

main();
