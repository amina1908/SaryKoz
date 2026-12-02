/**
 * SaryKoz scan data format (protocol v1) — validation, normalisation and demo data.
 * The full specification is in DEVICE_API.md.
 *
 * Device message example:
 * {
 *   "type": "scan",
 *   "protocol": 1,
 *   "deviceId": "SK-0001",
 *   "firmware": "0.3.1",
 *   "timestamp": "2026-12-02T10:15:00Z",
 *   "eye": "left",
 *   "metrics": { "scleraYellowness": 18, "redness": 22, "moisture": 64, "blinkRate": 15, "lidTwitch": 3 },
 *   "image": "data:image/jpeg;base64,..."   // optional
 * }
 */

export const PROTOCOL_VERSION = 1;

/**
 * Metric definitions. `better`: which direction is good.
 * `ranges`: [okUntil, watchUntil] for 'lower' metrics, [watchFrom, okFrom] for 'higher' metrics.
 * Thresholds are placeholders for the prototype — the team must calibrate them.
 */
export const METRICS = {
  scleraYellowness: { min: 0, max: 100, unit: '/100', better: 'lower', ranges: [25, 45], color: '#d99a00', chart: true },
  redness:          { min: 0, max: 100, unit: '/100', better: 'lower', ranges: [30, 60], color: '#d63a4a', chart: true },
  moisture:         { min: 0, max: 100, unit: '%',    better: 'higher', ranges: [35, 55], color: '#5b2fc9', chart: true },
  blinkRate:        { min: 0, max: 60,  unit: '/min', better: 'range', ranges: [8, 12, 25, 35], color: '#1f9d6b', chart: false },
  lidTwitch:        { min: 0, max: 100, unit: '/100', better: 'lower', ranges: [20, 50], color: '#7c4dff', chart: false },
};
export const METRIC_KEYS = Object.keys(METRICS);

/** Returns 'ok' | 'watch' | 'high' for a metric value. */
export function metricStatus(key, v) {
  const m = METRICS[key];
  if (!m || v == null || Number.isNaN(v)) return null;
  if (m.better === 'lower') return v < m.ranges[0] ? 'ok' : v < m.ranges[1] ? 'watch' : 'high';
  if (m.better === 'higher') return v >= m.ranges[1] ? 'ok' : v >= m.ranges[0] ? 'watch' : 'high';
  const [lo2, lo1, hi1, hi2] = m.ranges;
  if (v >= lo1 && v <= hi1) return 'ok';
  if (v >= lo2 && v <= hi2) return 'watch';
  return 'high';
}

export class ScanFormatError extends Error {
  constructor(code, detail) { super(`${code}${detail ? `: ${detail}` : ''}`); this.code = code; }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Validates a raw message from a device and converts it into the storage scan format.
 * Accepts an object or a JSON string. Throws ScanFormatError.
 */
export function normalizeScan(raw, source = 'device') {
  let msg = raw;
  if (typeof raw === 'string') {
    try { msg = JSON.parse(raw); } catch (e) { throw new ScanFormatError('bad_json'); }
  }
  if (!msg || typeof msg !== 'object') throw new ScanFormatError('bad_json');
  if (msg.type && msg.type !== 'scan') throw new ScanFormatError('not_scan', msg.type);
  if (msg.protocol && msg.protocol > PROTOCOL_VERSION) throw new ScanFormatError('protocol', msg.protocol);
  if (!msg.deviceId || typeof msg.deviceId !== 'string') throw new ScanFormatError('no_device_id');
  if (!msg.metrics || typeof msg.metrics !== 'object') throw new ScanFormatError('no_metrics');

  const takenAt = msg.timestamp ? new Date(msg.timestamp) : new Date();
  if (Number.isNaN(takenAt.getTime())) throw new ScanFormatError('bad_timestamp');

  const metrics = {};
  for (const key of METRIC_KEYS) {
    const v = msg.metrics[key];
    if (v === undefined || v === null) continue;
    const n = Number(v);
    if (!Number.isFinite(n)) throw new ScanFormatError('bad_metric', key);
    metrics[key] = Math.round(clamp(n, METRICS[key].min, METRICS[key].max) * 10) / 10;
  }
  if (!Object.keys(metrics).length) throw new ScanFormatError('no_metrics');

  let image;
  if (typeof msg.image === 'string' && /^data:image\/(jpeg|png|webp|svg\+xml);base64,/.test(msg.image) && msg.image.length < 400000) {
    image = msg.image;
  }
  return {
    deviceId: msg.deviceId.slice(0, 64),
    firmware: typeof msg.firmware === 'string' ? msg.firmware.slice(0, 20) : undefined,
    source,
    takenAt: takenAt.toISOString(),
    eye: ['left', 'right', 'both'].includes(msg.eye) ? msg.eye : 'both',
    metrics,
    ...(image ? { image } : {}),
  };
}

/* ---------------- demo data ---------------- */

function rnd(a, b) { return a + Math.random() * (b - a); }

/** A fake device message, like the real device would send. */
export function demoMessage({ at = new Date(), deviceId = 'SK-DEMO-001', profile } = {}) {
  const p = profile || { y: rnd(8, 30), r: rnd(10, 40), m: rnd(45, 80) };
  return {
    type: 'scan',
    protocol: PROTOCOL_VERSION,
    deviceId,
    firmware: '0.1.0-demo',
    timestamp: at.toISOString(),
    eye: Math.random() > 0.5 ? 'left' : 'right',
    metrics: {
      scleraYellowness: Math.round(clamp(p.y + rnd(-4, 4), 0, 100)),
      redness: Math.round(clamp(p.r + rnd(-6, 6), 0, 100)),
      moisture: Math.round(clamp(p.m + rnd(-6, 6), 0, 100)),
      blinkRate: Math.round(rnd(9, 22)),
      lidTwitch: Math.round(rnd(0, 25)),
    },
    image: demoEyeImage(p.y, p.r),
  };
}

/** Two weeks of plausible history (eyes get a bit better as the user follows tips). */
export function demoHistory(days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const at = new Date(); at.setDate(at.getDate() - i); at.setHours(8 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60));
    const k = i / days;
    out.push(demoMessage({ at, profile: { y: 14 + 16 * k, r: 18 + 25 * k, m: 70 - 25 * k } }));
  }
  return out;
}

/** Small generated SVG "photo" of an eye, tinted by yellowness/redness. */
export function demoEyeImage(y = 15, r = 20) {
  const sclera = `hsl(${55 - y * 0.1}, ${Math.min(90, y * 2)}%, ${96 - y * 0.25}%)`;
  const vessels = Math.round(r / 12);
  let lines = '';
  for (let i = 0; i < vessels; i++) {
    const x = i % 2 ? 22 + i * 3 : 98 - i * 3; const yy = 48 + (i % 3) * 7;
    lines += `<path d="M${x} ${yy} q8 -4 14 2" stroke="#d63a4a" stroke-width="1.2" fill="none" opacity=".7"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#f3d9c7"/><path d="M8 60 Q60 18 112 60 Q60 102 8 60Z" fill="${sclera}"/>${lines}<circle cx="60" cy="60" r="22" fill="#6b4226"/><circle cx="60" cy="60" r="10" fill="#1a1a1a"/><circle cx="66" cy="54" r="4" fill="#fff"/><path d="M8 60 Q60 18 112 60" stroke="#3b2418" stroke-width="3" fill="none"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
