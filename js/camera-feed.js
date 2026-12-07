/**
 * Camera feed: photos that ESP32-CAM uploaded to the SaryKoz photo server (Flask on PythonAnywhere).
 * GitHub Pages has no backend, so photos live on that server; this block only shows them.
 *
 * Server address comes from js/config.js -> camera.serverUrl.
 * The viewing password is typed once and remembered on this device (localStorage);
 * it is never written into the site code. The server must allow this site in ALLOWED_ORIGINS.
 *
 * Usage: mountCameraFeed(document.getElementById('camera-feed'))
 */
import { esc } from './app.js';
import { t, formatDate, applyTranslations } from './i18n.js';
import { config } from './config.js';

const URL_KEY = 'sarykoz.camera.url';
const PASS_KEY = 'sarykoz.camera.pass';
const REFRESH_MS = 10000;
const MAX_PHOTOS = 24;

function authHeader(pass) {
  const bytes = new TextEncoder().encode(`admin:${pass}`);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `Basic ${btoa(bin)}`;
}

const serverUrl = () => (localStorage.getItem(URL_KEY) || config.camera?.serverUrl || '').replace(/\/+$/, '');

export function mountCameraFeed(root) {
  let timer = null;
  const blobUrls = new Map(); // filename -> object URL

  root.innerHTML = `
    <div class="card">
      <div class="flex-between">
        <h2 style="font-size:1.3rem;margin:0">📷 <span data-i18n="camera.title"></span></h2>
        <button class="btn btn-ghost btn-sm hidden" type="button" data-cf="logout" data-i18n="camera.disconnect"></button>
      </div>
      <p class="small muted mt-1" data-i18n="camera.lead"></p>
      <form class="grid grid-2 mt-1 hidden" style="align-items:end" data-cf="form" autocomplete="off">
        <div class="field">
          <label data-i18n="camera.password"></label>
          <input type="password" required data-cf="pass" autocomplete="current-password">
          <div class="hint" data-i18n="camera.passwordHint"></div>
        </div>
        <div class="btn-row"><button class="btn btn-primary" type="submit" data-i18n="camera.connect"></button></div>
        <details class="small" style="grid-column:1/-1">
          <summary style="cursor:pointer" data-i18n="camera.server"></summary>
          <div class="field mt-1"><input type="url" data-cf="url" placeholder="https://name.pythonanywhere.com"></div>
        </details>
      </form>
      <div class="alert alert-info mt-2 hidden" data-cf="status"><span class="a-ico">📷</span><p data-cf="status-text"></p></div>
      <div class="cam-grid mt-2" data-cf="photos"></div>
      <p class="small muted mt-2 mb-0">🔒 <span data-i18n="camera.privacy"></span></p>
    </div>`;
  applyTranslations(root);

  const q = (name) => root.querySelector(`[data-cf="${name}"]`);

  function setStatus(text, kind = 'info') {
    const el = q('status');
    el.classList.remove('hidden', 'alert-info', 'alert-ok', 'alert-danger');
    el.classList.add(`alert-${kind}`);
    q('status-text').textContent = text;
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

  function showForm(show) {
    q('form').classList.toggle('hidden', !show);
    q('logout').classList.toggle('hidden', show);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  async function refresh() {
    const base = serverUrl();
    const pass = localStorage.getItem(PASS_KEY);
    if (!base || !pass) return;
    let list;
    try {
      const r = await fetch(`${base}/api/photos`, { headers: { Authorization: authHeader(pass) } });
      if (r.status === 401) {
        localStorage.removeItem(PASS_KEY);
        stop(); showForm(true);
        setStatus(t('camera.badPassword'), 'danger');
        return;
      }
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

    q('photos').innerHTML = list.map((p) => `<div class="card cam-card">
        <img alt="${esc(t('camera.photo'))} #${p.id}" data-file="${esc(p.filename)}">
        <div class="cam-meta">
          <b>#${p.id}</b> · ${esc(formatDate(p.received_at))}<br>
          ${esc(t('camera.device'))}: ${esc(p.device || '—')}<br>
          ${esc(t('camera.sensorA'))}: ${esc(luxText(p.lux_a))}<br>
          ${esc(t('camera.sensorB'))}: ${esc(luxText(p.lux_b))}
        </div>
      </div>`).join('');

    for (const p of list) {
      const img = q('photos').querySelector(`img[data-file="${CSS.escape(p.filename)}"]`);
      try { img.src = await loadImage(base, pass, p); } catch (_) { img.alt = t('camera.imgError'); }
    }
  }

  function start() {
    stop();
    showForm(false);
    setStatus(t('camera.connecting'));
    refresh();
    timer = setInterval(refresh, REFRESH_MS);
  }

  q('url').value = serverUrl();
  q('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = q('url').value.trim().replace(/\/+$/, '');
    if (url && url !== (config.camera?.serverUrl || '')) localStorage.setItem(URL_KEY, url);
    else localStorage.removeItem(URL_KEY);
    localStorage.setItem(PASS_KEY, q('pass').value);
    q('pass').value = '';
    start();
  });
  q('logout').addEventListener('click', () => {
    stop();
    localStorage.removeItem(PASS_KEY);
    for (const url of blobUrls.values()) URL.revokeObjectURL(url);
    blobUrls.clear();
    q('photos').innerHTML = '';
    q('status').classList.add('hidden');
    showForm(true);
  });

  if (localStorage.getItem(PASS_KEY) && serverUrl()) start();
  else showForm(true);
}
