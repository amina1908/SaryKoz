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
import { esc, toast } from './app.js';
import { t, formatDate, applyTranslations } from './i18n.js';
import { config } from './config.js';
import { storage } from './storage.js';
import { normalizeScan, METRIC_KEYS, metricStatus } from './scan-format.js';
import { completeTask } from './game.js';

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

const DEFAULT_SERVER = 'https://sarykoz.pythonanywhere.com';
const serverUrl = () => (localStorage.getItem(URL_KEY) || config.camera?.serverUrl || DEFAULT_SERVER).replace(/\/+$/, '');
const CAPTURE_TIMEOUT_MS = 45000;
const CAPTURE_POLL_MS = 1500;

/** Shrinks a photo blob to a small JPEG data URL (for the Eye diary). */
async function blobToSmallDataUrl(blob, maxSide = 360) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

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
      <div class="card mt-2 hidden" data-cf="capture" style="background:var(--purple-50)">
        <h3 style="font-size:1.1rem;margin-top:0" data-i18n="camera.captureTitle"></h3>
        <p class="small muted" data-i18n="camera.captureHint"></p>
        <div class="chips mb-2" data-cf="eye">
          <button type="button" class="chip" data-v="left" aria-pressed="false" data-i18n="diary.eye.left"></button>
          <button type="button" class="chip" data-v="right" aria-pressed="false" data-i18n="diary.eye.right"></button>
          <button type="button" class="chip" data-v="both" aria-pressed="true" data-i18n="diary.eye.both"></button>
        </div>
        <button class="btn btn-accent btn-lg" type="button" data-cf="shoot" data-i18n="camera.captureBtn"></button>
        <p class="small mt-2 mb-0" data-cf="capture-status"></p>
        <div class="mt-2" data-cf="result"></div>
      </div>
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
    q('capture').classList.toggle('hidden', show);
  }

  /* ---------- снимок по кнопке ---------- */
  let eye = 'both';
  let shooting = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function analysisText(an) {
    if (!an) return '';
    if (an.metrics && an.metrics.scleraYellowness != null) {
      return `${t('metrics.scleraYellowness')}: ${an.metrics.scleraYellowness} · ${t('metrics.redness')}: ${an.metrics.redness}`;
    }
    return t('camera.noSclera');
  }

  function renderResult(scan, imgUrl, an, saved) {
    const warn = (an.warnings || []).filter((w) => w !== 'no_sclera').map((w) => t(`camera.warn.${w}`)).join(' ');
    q('result').innerHTML = `<div class="card" style="text-align:left">
        <div class="flex" style="align-items:flex-start;gap:14px;flex-wrap:wrap">
          <img src="${esc(imgUrl)}" alt="" style="width:220px;max-width:100%;border-radius:12px">
          <div style="flex:1;min-width:200px">
            <b>${esc(t('device.resultTitle'))}</b><br><span class="small muted">${esc(formatDate(scan.takenAt))} · ${esc(t(`diary.eye.${scan.eye}`))}</span>
            ${METRIC_KEYS.filter((k) => scan.metrics[k] != null).map((k) => {
              const st = metricStatus(k, scan.metrics[k]);
              return `<div class="flex-between small mt-1"><span>${esc(t(`metrics.${k}`))}</span><span><b>${scan.metrics[k]}</b> <span class="badge ${st === 'ok' ? 'badge-ok' : st === 'watch' ? 'badge-warn' : 'badge-bad'}">${esc(t(`metrics.status.${st}`))}</span></span></div>`;
            }).join('')}
            ${warn ? `<p class="small mt-1 mb-0" style="color:var(--orange-600)">${esc(warn)}</p>` : ''}
            <p class="small muted mt-1 mb-0">${esc(t('camera.analysisNote'))}</p>
          </div>
        </div>
        <p class="small muted mt-2 mb-1">${esc(t(saved ? 'device.savedNote' : 'device.notSavedNote'))}</p>
        ${saved ? `<a class="btn btn-primary btn-sm" href="diary.html">${esc(t('device.openDiary'))}</a>` : `<a class="btn btn-primary btn-sm" href="register.html?next=device.html">${esc(t('nav.login'))}</a>`}
      </div>`;
  }

  async function shoot() {
    if (shooting) return;
    const base = serverUrl();
    const pass = localStorage.getItem(PASS_KEY);
    if (!base || !pass) return;
    shooting = true;
    q('shoot').disabled = true;
    q('result').innerHTML = '';
    const say = (text) => { q('capture-status').textContent = text; };
    try {
      say(t('camera.captureSending'));
      const r = await fetch(`${base}/api/capture`, { method: 'POST', headers: { Authorization: authHeader(pass) } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { request_id: id } = await r.json();
      say(t('camera.captureWait'));
      const t0 = Date.now();
      let res = null;
      while (Date.now() - t0 < CAPTURE_TIMEOUT_MS) {
        await sleep(CAPTURE_POLL_MS);
        const s2 = await fetch(`${base}/api/capture/${encodeURIComponent(id)}`, { headers: { Authorization: authHeader(pass) } });
        if (!s2.ok) continue;
        res = await s2.json();
        if (res.status === 'taking') say(t('camera.captureTaking'));
        if (res.status === 'done' || res.status === 'expired') break;
      }
      if (!res || res.status !== 'done' || !res.photo) { say(t('camera.captureNoCamera')); return; }

      const p = res.photo;
      const blob = await (await fetch(base + p.url, { headers: { Authorization: authHeader(pass) } })).blob();
      const imgUrl = URL.createObjectURL(blob);
      const an = p.analysis || {};
      if (!an.metrics || an.metrics.scleraYellowness == null) {
        say('');
        q('result').innerHTML = `<div class="alert alert-warn"><span class="a-ico">👁️</span><div>
            <p>${esc(t('camera.noSclera'))}</p>
            <img src="${esc(imgUrl)}" alt="" style="width:220px;max-width:100%;border-radius:12px"></div></div>`;
        return;
      }
      const scan = normalizeScan({
        type: 'scan', protocol: 1, id: `cam-${p.id}`,
        deviceId: `SK-CAM-${p.device || 'cam'}`, timestamp: p.received_at, eye,
        metrics: an.metrics, image: await blobToSmallDataUrl(blob),
      }, 'device');
      let saved = false;
      if (storage.currentUser()) {
        await storage.addScan(scan);
        saved = true;
        try { await completeTask('scan'); } catch (_) { /* ignore */ }
      }
      say('');
      renderResult(scan, imgUrl, an, saved);
      refresh();
    } catch (e) {
      say(t('camera.offline', { err: e.message }));
    } finally {
      shooting = false;
      q('shoot').disabled = false;
    }
  }

  q('eye').addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    eye = b.dataset.v;
    q('eye').querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  q('shoot').addEventListener('click', () => { shoot().catch((e) => toast(e.message, { icon: '⚠️' })); });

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
          ${p.analysis ? `<br><span class="muted">${esc(analysisText(p.analysis))}</span>` : ''}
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
