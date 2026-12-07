/**
 * "Камера" page: shows photos that ESP32-CAM uploaded to the SaryKoz photo server
 * (Flask, see the project's stage4/server). GitHub Pages has no backend, so the photos
 * live on that server; this page only reads them.
 *
 * The password is typed by the user and kept only for this browser tab (sessionStorage),
 * never written into the site code. The server must allow this site in ALLOWED_ORIGINS.
 */
import { boot, esc } from '../app.js';
import { t, formatDate } from '../i18n.js';

const $ = (id) => document.getElementById(id);
const URL_KEY = 'sarykoz.camera.url';
const PASS_KEY = 'sarykoz.camera.pass';
const REFRESH_MS = 10000;
const MAX_PHOTOS = 24;

let timer = null;
const blobUrls = new Map(); // filename -> object URL

function authHeader(pass) {
  const bytes = new TextEncoder().encode(`admin:${pass}`);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `Basic ${btoa(bin)}`;
}

function setStatus(text, kind = 'info') {
  const el = $('status');
  el.classList.remove('hidden', 'alert-info', 'alert-ok', 'alert-danger');
  el.classList.add(`alert-${kind}`);
  $('status-text').textContent = text;
}

function luxText(v) {
  return v === null || v === undefined ? t('camera.noData') : `${Number(v).toFixed(1)} ${t('camera.lux')}`;
}

async function loadImage(base, pass, p) {
  if (blobUrls.has(p.filename)) return blobUrls.get(p.filename);
  const r = await fetch(base + p.url, { headers: { Authorization: authHeader(pass) } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const url = URL.createObjectURL(await r.blob());
  blobUrls.set(p.filename, url);
  return url;
}

async function refresh() {
  const base = sessionStorage.getItem(URL_KEY);
  const pass = sessionStorage.getItem(PASS_KEY);
  if (!base || !pass) return;
  let list;
  try {
    const r = await fetch(`${base}/api/photos`, { headers: { Authorization: authHeader(pass) } });
    if (r.status === 401) { setStatus(t('camera.badPassword'), 'danger'); stop(); return; }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    list = (await r.json()).slice(0, MAX_PHOTOS);
  } catch (e) {
    setStatus(t('camera.offline', { err: e.message }), 'danger');
    return;
  }
  setStatus(list.length ? t('camera.connected', { n: list.length }) : t('camera.empty'), 'ok');

  const keep = new Set(list.map((p) => p.filename));
  for (const [name, url] of blobUrls) {
    if (!keep.has(name)) { URL.revokeObjectURL(url); blobUrls.delete(name); }
  }

  $('photos').innerHTML = list.map((p) => `<div class="card cam-card">
      <img alt="${esc(t('camera.photo'))} #${p.id}" data-file="${esc(p.filename)}">
      <div class="cam-meta">
        <b>#${p.id}</b> · ${esc(formatDate(p.received_at))}<br>
        ${esc(t('camera.device'))}: ${esc(p.device || '—')}<br>
        ${esc(t('camera.sensorA'))}: ${esc(luxText(p.lux_a))}<br>
        ${esc(t('camera.sensorB'))}: ${esc(luxText(p.lux_b))}
      </div>
    </div>`).join('');

  for (const p of list) {
    const img = $('photos').querySelector(`img[data-file="${CSS.escape(p.filename)}"]`);
    try { img.src = await loadImage(base, pass, p); } catch (_) { img.alt = t('camera.imgError'); }
  }
}

function start() {
  stop();
  $('disconnect').classList.remove('hidden');
  refresh();
  timer = setInterval(refresh, REFRESH_MS);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

async function main() {
  await boot();
  const savedUrl = localStorage.getItem(URL_KEY);
  if (savedUrl) $('server-url').value = savedUrl;

  $('connect-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const base = $('server-url').value.trim().replace(/\/+$/, '');
    localStorage.setItem(URL_KEY, base);   // address is not secret
    sessionStorage.setItem(URL_KEY, base);
    sessionStorage.setItem(PASS_KEY, $('server-pass').value); // only for this tab
    $('server-pass').value = '';
    setStatus(t('camera.connecting'));
    start();
  });

  $('disconnect').addEventListener('click', () => {
    stop();
    sessionStorage.removeItem(PASS_KEY);
    for (const url of blobUrls.values()) URL.revokeObjectURL(url);
    blobUrls.clear();
    $('photos').innerHTML = '';
    $('disconnect').classList.add('hidden');
    $('status').classList.add('hidden');
  });

  if (sessionStorage.getItem(PASS_KEY)) start();
}

main();
