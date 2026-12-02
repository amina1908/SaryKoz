/**
 * Minimal dependency-free line chart on <canvas> with crosshair + tooltip.
 * One shared 0–100 axis. Series: [{ key, label, color, points: [{ x: Date, y: number }] }]
 */
export class LineChart {
  constructor(wrap, { yMax = 100, formatX = (d) => d.toLocaleDateString(), formatTip = null } = {}) {
    this.wrap = wrap;
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.tip = document.createElement('div');
    Object.assign(this.tip.style, {
      position: 'absolute', pointerEvents: 'none', background: '#fff', border: '1px solid #e6e0f5', borderRadius: '10px',
      padding: '8px 10px', fontSize: '12px', boxShadow: '0 8px 24px rgba(42,18,89,.15)', display: 'none', whiteSpace: 'nowrap', zIndex: 2, color: '#1f1440',
    });
    wrap.append(this.canvas, this.tip);
    this.yMax = yMax; this.formatX = formatX; this.formatTip = formatTip;
    this.series = []; this.hoverIdx = null;
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(wrap);
    const move = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      this.hover(cx);
    };
    this.canvas.addEventListener('mousemove', move);
    this.canvas.addEventListener('touchstart', move, { passive: true });
    this.canvas.addEventListener('touchmove', move, { passive: true });
    this.canvas.addEventListener('mouseleave', () => { this.hoverIdx = null; this.tip.style.display = 'none'; this.draw(); });
  }

  setData(series, ariaLabel = '') {
    this.series = series;
    this.xs = [...new Set(series.flatMap((s) => s.points.map((p) => +p.x)))].sort((a, b) => a - b);
    this.canvas.setAttribute('aria-label', ariaLabel);
    this.hoverIdx = null; this.tip.style.display = 'none';
    this.draw();
  }

  layout() {
    const w = this.wrap.clientWidth; const h = this.wrap.clientHeight;
    return { w, h, l: 34, r: 16, t: 12, b: 28 };
  }

  xPos(x, L) {
    const n = this.xs.length;
    if (n <= 1) return L.l + (L.w - L.l - L.r) / 2;
    const i = this.xs.indexOf(+x);
    return L.l + (i / (n - 1)) * (L.w - L.l - L.r); // evenly spaced by scan index → readable on phones
  }
  yPos(y, L) { return L.t + (1 - y / this.yMax) * (L.h - L.t - L.b); }

  hover(cx) {
    if (!this.xs || !this.xs.length) return;
    const L = this.layout();
    let best = 0; let bd = Infinity;
    this.xs.forEach((x, i) => { const d = Math.abs(this.xPos(x, L) - cx); if (d < bd) { bd = d; best = i; } });
    this.hoverIdx = best;
    this.draw();
    const x = this.xs[best];
    const rows = this.series.map((s) => {
      const p = s.points.find((pp) => +pp.x === x);
      return p ? `<div style="display:flex;gap:6px;align-items:center"><i style="width:10px;height:3px;border-radius:2px;background:${s.color};display:inline-block"></i>${s.label}: <b>${p.y}</b></div>` : '';
    }).join('');
    this.tip.innerHTML = `<div style="font-weight:800;margin-bottom:4px">${this.formatX(new Date(x), true)}</div>${rows}`;
    this.tip.style.display = 'block';
    const px = this.xPos(x, L);
    const tw = this.tip.offsetWidth;
    this.tip.style.left = `${Math.min(Math.max(4, px + 10), L.w - tw - 4)}px`;
    this.tip.style.top = '4px';
    if (px + 10 + tw > L.w) this.tip.style.left = `${Math.max(4, px - tw - 10)}px`;
  }

  draw() {
    const L = this.layout();
    if (!L.w || !L.h) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = L.w * dpr; this.canvas.height = L.h * dpr;
    this.canvas.style.width = `${L.w}px`; this.canvas.style.height = `${L.h}px`;
    const c = this.canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, L.w, L.h);
    c.font = '11px Nunito, system-ui, sans-serif';

    // grid (recessive)
    c.strokeStyle = '#eeeaf7'; c.fillStyle = '#8c86a8'; c.lineWidth = 1;
    for (let v = 0; v <= this.yMax; v += this.yMax / 4) {
      const y = Math.round(this.yPos(v, L)) + 0.5;
      c.beginPath(); c.moveTo(L.l, y); c.lineTo(L.w - L.r, y); c.stroke();
      c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(v), L.l - 6, y);
    }
    if (!this.xs || !this.xs.length) return;

    // x labels: first, middle, last
    c.textAlign = 'center'; c.textBaseline = 'top';
    const idxs = [...new Set([0, Math.floor((this.xs.length - 1) / 2), this.xs.length - 1])];
    idxs.forEach((i, k) => {
      const x = this.xPos(this.xs[i], L);
      c.textAlign = idxs.length > 1 && k === 0 ? 'left' : (k === idxs.length - 1 && idxs.length > 1 ? 'right' : 'center');
      c.fillText(this.formatX(new Date(this.xs[i])), x, L.h - L.b + 8);
    });

    // crosshair
    if (this.hoverIdx != null) {
      const x = Math.round(this.xPos(this.xs[this.hoverIdx], L)) + 0.5;
      c.strokeStyle = '#b9a2ff'; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(x, L.t); c.lineTo(x, L.h - L.b); c.stroke(); c.setLineDash([]);
    }

    // lines
    this.series.forEach((s) => {
      const pts = s.points.map((p) => [this.xPos(p.x, L), this.yPos(p.y, L), +p.x]);
      c.strokeStyle = s.color; c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      pts.forEach(([x, y, raw], i) => {
        const hovered = this.hoverIdx != null && raw === this.xs[this.hoverIdx];
        if (pts.length > 20 && !hovered && i !== pts.length - 1) return;
        c.beginPath(); c.arc(x, y, hovered ? 5 : 4, 0, Math.PI * 2);
        c.fillStyle = s.color; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
      });
    });
  }
}
