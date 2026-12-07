import { boot, esc, toast } from '../app.js';
import { t, formatDate } from '../i18n.js';
import { storage } from '../storage.js';
import { DeviceConnection, support } from '../device.js';
import { METRIC_KEYS, METRICS, metricStatus } from '../scan-format.js';
import { completeTask } from '../game.js';
import { mountCameraFeed } from '../camera-feed.js';

const $ = (id) => document.getElementById(id);
let conn; let state = 'disconnected';

const EXAMPLE = {
  type: 'scan',
  protocol: 1,
  id: 'scan-000123',
  deviceId: 'SK-0001',
  firmware: '0.3.1',
  timestamp: '2026-12-02T10:15:00Z',
  eye: 'left',
  metrics: { scleraYellowness: 18, redness: 22, moisture: 64, blinkRate: 15, lidTwitch: 3 },
  image: 'data:image/jpeg;base64,/9j/4AAQSk...  (optional)',
};

function log(s) {
  const el = $('log');
  const time = new Date().toLocaleTimeString();
  el.textContent += `[${time}] ${s}\n`;
  el.scrollTop = el.scrollHeight;
}

function renderStatus(info) {
  const st = $('status');
  st.classList.toggle('on', state === 'connected');
  st.classList.toggle('busy', state === 'connecting');
  $('status-text').textContent = t(`device.status.${state}`) + (state === 'connected' && info?.name ? ` · ${info.name}` : '');
  $('disconnect').classList.toggle('hidden', state !== 'connected');
  $('scan-panel').classList.toggle('hidden', state !== 'connected');
  $('methods').classList.toggle('hidden', state === 'connected');
  const parts = [];
  if (info?.deviceId) parts.push(`ID: ${info.deviceId}`);
  if (info?.firmware) parts.push(`${t('device.firmware')}: ${info.firmware}`);
  if (info?.battery != null) parts.push(`🔋 ${info.battery}%`);
  $('dev-info').textContent = state === 'connected' ? parts.join(' · ') : t('device.chooseMethod');
}

function renderSupport() {
  const ok = (v) => (v ? `<span class="badge badge-ok">✓ ${esc(t('device.supported'))}</span>` : `<span class="badge badge-warn">${esc(t('device.notSupported'))}</span>`);
  $('ble-support').innerHTML = ok(support.bluetooth);
  $('usb-support').innerHTML = ok(support.serial);
  $('btn-ble').disabled = !support.bluetooth;
  $('btn-usb').disabled = !support.serial;
}

function renderResult(scan, saved) {
  $('scan-anim').classList.add('hidden');
  $('btn-scan').disabled = false;
  $('scan-result').innerHTML = `
    <div class="card" style="text-align:left">
      <div class="flex" style="align-items:flex-start">
        ${scan.image ? `<img class="scan-thumb" src="${esc(scan.image)}" alt="">` : ''}
        <div style="flex:1">
          <b>${esc(t('device.resultTitle'))}</b><br><span class="small muted">${esc(formatDate(scan.takenAt))} · ${esc(t(`diary.eye.${scan.eye}`))}</span>
          ${METRIC_KEYS.filter((k) => scan.metrics[k] != null).map((k) => {
            const st = metricStatus(k, scan.metrics[k]);
            return `<div class="flex-between small mt-1"><span>${esc(t(`metrics.${k}`))}</span><span><b>${scan.metrics[k]}${METRICS[k].unit === '%' ? '%' : ''}</b> <span class="badge ${st === 'ok' ? 'badge-ok' : st === 'watch' ? 'badge-warn' : 'badge-bad'}">${esc(t(`metrics.status.${st}`))}</span></span></div>`;
          }).join('')}
        </div>
      </div>
      <p class="small muted mt-2 mb-1">${esc(t(saved ? 'device.savedNote' : 'device.notSavedNote'))}</p>
      ${saved ? `<a class="btn btn-primary btn-sm" href="diary.html">${esc(t('device.openDiary'))}</a>` : `<a class="btn btn-primary btn-sm" href="register.html?next=device.html">${esc(t('nav.login'))}</a>`}
    </div>`;
}

function errorText(e) {
  if (e && e.name === 'NotFoundError') return t('device.err.cancelled');
  if (e && e.name === 'SecurityError') return t('device.err.security');
  if (e && e.code) return `${t('device.err.format')} (${e.code})`;
  return `${t('common.error')} ${e && e.message ? `(${e.message})` : ''}`;
}

async function connect(kind) {
  try {
    if (kind === 'ble') await conn.connectBluetooth();
    else if (kind === 'usb') await conn.connectSerial();
    else await conn.connectDemo();
  } catch (e) {
    state = 'disconnected'; renderStatus();
    log(`Error: ${e.message}`);
    toast(errorText(e), { icon: '⚠️' });
  }
}

async function main() {
  await boot();
  mountCameraFeed(document.getElementById('camera-feed'));
  $('guest-note').classList.toggle('hidden', !!storage.currentUser());
  $('example').textContent = JSON.stringify(EXAMPLE, null, 2);
  $('manual').value = JSON.stringify({ ...EXAMPLE, image: undefined, timestamp: new Date().toISOString() });
  renderSupport();

  conn = new DeviceConnection({
    onStatus: (s, info) => { state = s; renderStatus(info); },
    onLog: log,
    onScan: async (scan, saved) => {
      renderResult(scan, saved);
      toast(t(saved ? 'device.scanSaved' : 'device.scanReceived'), { icon: '👁️' });
      if (saved) await completeTask('scan');
    },
    onError: (e) => { $('scan-anim').classList.add('hidden'); $('btn-scan').disabled = false; log(`Error: ${e.message}`); toast(errorText(e), { icon: '⚠️' }); },
  });
  renderStatus();

  $('btn-ble').addEventListener('click', () => connect('ble'));
  $('btn-usb').addEventListener('click', () => connect('usb'));
  $('btn-demo').addEventListener('click', () => connect('demo'));
  $('disconnect').addEventListener('click', () => conn.disconnect());

  $('eye').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    $('eye').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
  });
  $('btn-scan').addEventListener('click', async () => {
    $('scan-result').innerHTML = '';
    $('scan-anim').classList.remove('hidden');
    $('btn-scan').disabled = true;
    const eye = $('eye').querySelector('[aria-pressed="true"]').dataset.v;
    await conn.requestScan(eye);
    if (conn.kind !== 'demo') setTimeout(() => { $('btn-scan').disabled = false; $('scan-anim').classList.add('hidden'); }, 15000);
  });

  $('manual-example').addEventListener('click', () => { $('manual').value = JSON.stringify({ ...EXAMPLE, image: undefined, timestamp: new Date().toISOString() }, null, 2); });
  $('manual-send').addEventListener('click', () => {
    const text = $('manual').value.replace(/\s*\n\s*/g, ' ').trim();
    if (!conn.kind) { conn.kind = 'manual'; }
    conn.handleLine(text).finally(() => { if (conn.kind === 'manual') conn.kind = null; });
  });

  document.addEventListener('langchange', () => { renderStatus(conn.info); renderSupport(); });
}

main();
