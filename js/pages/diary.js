import { boot, esc, requireLogin, toast } from '../app.js';
import { t, formatDate } from '../i18n.js';
import { storage } from '../storage.js';
import { METRICS, METRIC_KEYS, metricStatus, demoHistory, normalizeScan } from '../scan-format.js';
import { ALL_SYMPTOMS } from '../data/symptoms.js';
import { loadGame } from '../game.js';
import { LineChart } from '../chart.js';

const $ = (id) => document.getElementById(id);
let chart; let range = 7; let showAll = false; let scans = []; let surveys = [];

const STATUS_BADGE = { ok: 'badge-ok', watch: 'badge-warn', high: 'badge-bad' };
const LEVEL_BADGE = { ok: 'badge-ok', watch: 'badge', doctor: 'badge-warn', urgent: 'badge-bad' };

function fmtVal(key, v) { return v == null ? '—' : `${v}${METRICS[key].unit === '%' ? '%' : ''}`; }

async function renderKpis() {
  const last = scans[scans.length - 1];
  const g = await loadGame();
  const items = [
    ...['scleraYellowness', 'redness', 'moisture'].map((k) => {
      const v = last?.metrics[k];
      const st = metricStatus(k, v);
      return `<div class="kpi"><div class="k-label">${esc(t(`metrics.${k}`))}</div><div class="k-value">${fmtVal(k, v)}</div>
        <div class="k-sub">${st ? `<span class="badge ${STATUS_BADGE[st]}">${esc(t(`metrics.status.${st}`))}</span>` : esc(t('diary.noData'))}</div></div>`;
    }),
    `<div class="kpi"><div class="k-label">${esc(t('diary.streak'))}</div><div class="k-value">🔥 ${g ? g.streak : 0}</div><div class="k-sub">${esc(t('diary.scansTotal', { n: scans.length }))}</div></div>`,
  ];
  $('kpis').innerHTML = items.join('');
}

function renderChart() {
  if (!chart) {
    chart = new LineChart($('chart'), {
      formatX: (d, long) => formatDate(d, long ? 'long' : 'short'),
    });
  }
  const from = range ? Date.now() - range * 86400000 : 0;
  const list = scans.filter((s) => new Date(s.takenAt).getTime() >= from);
  const keys = METRIC_KEYS.filter((k) => METRICS[k].chart);
  const series = keys.map((k) => ({
    key: k, label: t(`metrics.${k}`), color: METRICS[k].color,
    points: list.filter((s) => s.metrics[k] != null).map((s) => ({ x: new Date(s.takenAt), y: s.metrics[k] })),
  }));
  chart.setData(series, t('diary.chartTitle'));
  $('legend').innerHTML = keys.map((k) => `<span><i style="background:${METRICS[k].color}"></i>${esc(t(`metrics.${k}`))}</span>`).join('');
  if (!list.length) {
    $('legend').innerHTML += `<span class="muted">${esc(t('diary.noDataRange'))}</span>`;
  }
}

function metricRows(s) {
  return METRIC_KEYS.filter((k) => s.metrics[k] != null).map((k) => {
    const v = s.metrics[k]; const m = METRICS[k]; const st = metricStatus(k, v);
    const pct = Math.round((v / m.max) * 100);
    const col = st === 'ok' ? '#1f9d6b' : st === 'watch' ? '#e5a800' : '#d63a4a';
    return `<div class="metric-row"><span>${esc(t(`metrics.${k}`))}</span><b>${fmtVal(k, v)}${m.unit === '/min' ? ` ${esc(t('metrics.perMin'))}` : ''}</b>
      <div class="meter" role="meter" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${m.max}"><i style="width:${pct}%;background:${col}"></i></div></div>`;
  }).join('');
}

function renderScans() {
  $('scan-count').textContent = scans.length;
  if (!scans.length) {
    $('scans').innerHTML = `<div class="empty"><div class="e-ico">🔍</div><p>${esc(t('diary.emptyScans'))}</p><a class="btn btn-primary btn-sm" href="device.html">${esc(t('diary.newScan'))}</a></div>`;
    return;
  }
  $('scans').innerHTML = [...scans].reverse().slice(0, showAll ? 200 : 8).map((s) => `
    <div class="scan-card" style="padding:12px 0;border-bottom:1px solid var(--border)" data-id="${esc(s.id)}">
      ${s.image ? `<img class="scan-thumb" src="${esc(s.image)}" alt="${esc(t('diary.photo'))}">` : '<div class="scan-thumb">👁️</div>'}
      <div>
        <div class="flex-between"><b>${esc(formatDate(s.takenAt))}</b>
          <span class="badge ${s.source === 'demo' ? 'badge-y' : ''}">${esc(t(`diary.source.${s.source}`))}</span></div>
        <div class="small muted">${esc(t(`diary.eye.${s.eye}`))} · ${esc(s.deviceId)}</div>
        ${metricRows(s)}
        <details class="mt-1"><summary class="small" style="cursor:pointer;font-weight:800;color:var(--purple-700)">📝 ${esc(t('diary.note'))}${s.note ? ': ' + esc(s.note.slice(0, 40)) : ''}</summary>
          <div class="field mt-1"><label class="sr-only" for="n-${esc(s.id)}">${esc(t('diary.note'))}</label>
          <textarea id="n-${esc(s.id)}" data-note="${esc(s.id)}" rows="2" style="min-height:0" placeholder="${esc(t('diary.notePh'))}">${esc(s.note || '')}</textarea></div>
          <div class="flex mt-1"><button class="btn btn-sm btn-primary" type="button" data-save="${esc(s.id)}">${esc(t('common.save'))}</button>
          <button class="btn btn-sm btn-danger" type="button" data-del="${esc(s.id)}">${esc(t('common.delete'))}</button></div>
        </details>
      </div>
    </div>`).join('') + (scans.length > 8 && !showAll ? `<button class="btn btn-ghost btn-sm" type="button" id="show-all">${esc(t('diary.showAll', { n: scans.length }))}</button>` : '');
}

function renderSurveys() {
  if (!surveys.length) {
    $('surveys').innerHTML = `<div class="empty"><div class="e-ico">📝</div><p>${esc(t('diary.emptySurveys'))}</p></div>`;
    return;
  }
  $('surveys').innerHTML = [...surveys].reverse().slice(0, 20).map((q) => {
    const names = ALL_SYMPTOMS.filter((s) => q.symptoms.includes(s.id)).map((s) => `${s.ico} ${t(`symptoms.items.${s.id}.name`)}`);
    return `<div class="result-item level-${q.level === 'ok' ? 'ok' : q.level}">
      <div class="flex-between"><b>${esc(formatDate(q.createdAt))}</b><span class="badge ${LEVEL_BADGE[q.level]}">${esc(t(`diary.level.${q.level}`))}</span></div>
      <p class="small mt-1">${names.length ? names.map(esc).join(', ') : esc(t('diary.nothingSelected'))}</p>
      ${q.note ? `<p class="small"><i>“${esc(q.note)}”</i></p>` : ''}
    </div>`;
  }).join('');
}

async function refresh() {
  scans = await storage.listScans();
  surveys = await storage.listSurveys();
  await renderKpis(); renderChart(); renderScans(); renderSurveys();
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function main() {
  const user = await boot();
  if (!requireLogin($('root'))) return;
  $('hello').textContent = t('diary.hello', { name: user.firstName });
  await refresh();

  $('range').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    $('range').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    range = Number(b.dataset.v); renderChart();
  });
  $('scans').addEventListener('click', async (e) => {
    const save = e.target.closest('[data-save]'); const del = e.target.closest('[data-del]');
    if (save) {
      const id = save.dataset.save;
      await storage.updateScan(id, { note: document.querySelector(`[data-note="${CSS.escape(id)}"]`).value.trim().slice(0, 500) });
      toast(t('auth.saved'), { icon: '✅' });
    }
    if (e.target.id === 'show-all') { showAll = true; renderScans(); }
    if (del && confirm(t('diary.confirmDelete'))) await storage.deleteScan(del.dataset.del);
  });
  $('export-json').addEventListener('click', () => download('sarykoz-diary.json', JSON.stringify({ scans, surveys }, null, 2), 'application/json'));
  $('export-csv').addEventListener('click', () => {
    const head = ['takenAt', 'deviceId', 'eye', 'source', ...METRIC_KEYS, 'note'];
    const rows = scans.map((s) => [s.takenAt, s.deviceId, s.eye, s.source, ...METRIC_KEYS.map((k) => s.metrics[k] ?? ''), (s.note || '').replace(/"/g, '""')]);
    download('sarykoz-scans.csv', [head, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n'), 'text/csv');
  });
  $('demo-data').addEventListener('click', async () => {
    for (const m of demoHistory(14)) await storage.addScan(normalizeScan(m, 'demo'));
    toast(t('diary.demoAdded'), { icon: '🧪' });
  });

  storage.on('scans', refresh);
  storage.on('surveys', refresh);
  document.addEventListener('langchange', () => { $('hello').textContent = t('diary.hello', { name: storage.currentUser().firstName }); refresh(); });
}

main();
