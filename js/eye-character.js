/**
 * Cartoon face "Közik" with two animated eyes (SVG).
 * update({ x, y, open, converge, target: { x, y, scale, show }, hands }) — all values roughly in [-1..1] / [0..1].
 */
let counter = 0;
const NS = 'http://www.w3.org/2000/svg';

export function createFace(container) {
  const id = `face${++counter}`;
  container.innerHTML = `
  <svg viewBox="0 0 320 200" aria-hidden="true">
    <defs>
      <clipPath id="${id}-l"><ellipse cx="125" cy="98" rx="30" ry="34"/></clipPath>
      <clipPath id="${id}-r"><ellipse cx="195" cy="98" rx="30" ry="34"/></clipPath>
      <radialGradient id="${id}-face" cx=".4" cy=".35"><stop offset="0" stop-color="#ffe58a"/><stop offset="1" stop-color="#ffc531"/></radialGradient>
    </defs>
    <g class="bg-dots" fill="#e9e0ff">
      <circle cx="26" cy="30" r="5"/><circle cx="292" cy="40" r="7"/><circle cx="40" cy="170" r="6"/><circle cx="286" cy="164" r="4"/>
    </g>
    <g transform="translate(32 6) scale(0.8)">
    <g class="face">
      <ellipse cx="160" cy="196" rx="70" ry="14" fill="#2a1259" opacity=".08"/>
      <circle cx="160" cy="112" r="84" fill="url(#${id}-face)" stroke="#2a1259" stroke-width="4"/>
      <ellipse cx="102" cy="140" rx="14" ry="8" fill="#ff9db5" opacity=".6"/>
      <ellipse cx="218" cy="140" rx="14" ry="8" fill="#ff9db5" opacity=".6"/>
      <path class="mouth" d="M140 152 Q160 168 180 152" fill="none" stroke="#2a1259" stroke-width="4" stroke-linecap="round"/>
      ${['l', 'r'].map((s) => {
        const cx = s === 'l' ? 125 : 195;
        return `<g class="eye-${s}">
          <ellipse cx="${cx}" cy="98" rx="30" ry="34" fill="#fff"/>
          <g clip-path="url(#${id}-${s})">
            <g class="iris"><circle cx="${cx}" cy="98" r="15" fill="#7c4dff"/><circle cx="${cx}" cy="98" r="8" fill="#1c0b40"/><circle cx="${cx + 5}" cy="92" r="4" fill="#fff"/></g>
            <rect class="lid-top" x="${cx - 32}" y="62" width="64" height="0" fill="#ffc531"/>
            <rect class="lid-bot" x="${cx - 32}" y="134" width="64" height="0" fill="#ffc531"/>
          </g>
          <ellipse cx="${cx}" cy="98" rx="30" ry="34" fill="none" stroke="#2a1259" stroke-width="4"/>
          <path class="lash" d="" stroke="#2a1259" stroke-width="4" stroke-linecap="round" fill="none"/>
        </g>`;
      }).join('')}
      <path d="M100 56 q22 -10 44 0" stroke="#2a1259" stroke-width="4" fill="none" stroke-linecap="round" class="brow-l"/>
      <path d="M176 56 q22 -10 44 0" stroke="#2a1259" stroke-width="4" fill="none" stroke-linecap="round" class="brow-r"/>
    </g>
    <g class="hands" opacity="0">
      <rect x="82" y="66" width="86" height="70" rx="34" fill="#f3c6a5" stroke="#2a1259" stroke-width="4"/>
      <rect x="152" y="66" width="86" height="70" rx="34" fill="#f3c6a5" stroke="#2a1259" stroke-width="4"/>
    </g>
    </g>
    <g class="target"><path d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4Z" fill="#ffc531" stroke="#2a1259" stroke-width="2.5" stroke-linejoin="round"/></g>
  </svg>`;
  const svg = container.querySelector('svg');
  const q = (sel) => svg.querySelector(sel);
  const eyes = ['l', 'r'].map((s) => ({
    cx: s === 'l' ? 125 : 195,
    iris: q(`.eye-${s} .iris`), top: q(`.eye-${s} .lid-top`), bot: q(`.eye-${s} .lid-bot`), lash: q(`.eye-${s} .lash`),
  }));
  const target = q('.target'); const hands = q('.hands');

  function update({ x = 0, y = 0, open = 1, converge = 0, target: tg = null, hands: h = 0 } = {}) {
    eyes.forEach((e, i) => {
      const conv = converge * (i === 0 ? 1 : -1) * 9;
      e.iris.setAttribute('transform', `translate(${x * 13 + conv} ${y * 16})`);
      const closed = 1 - Math.max(0, Math.min(1, open));
      e.top.setAttribute('height', String(closed * 40));
      e.bot.setAttribute('y', String(134 - closed * 30));
      e.bot.setAttribute('height', String(closed * 30));
      e.lash.setAttribute('d', closed > 0.92 ? `M${e.cx - 26} 102 Q${e.cx} 116 ${e.cx + 26} 102` : '');
    });
    if (tg && tg.show) {
      target.setAttribute('opacity', '1');
      target.setAttribute('transform', `translate(${160 + tg.x * 136} ${86 + tg.y * 66}) scale(${tg.scale || 1})`);
    } else target.setAttribute('opacity', '0');
    hands.setAttribute('opacity', String(h));
    hands.setAttribute('transform', `translate(0 ${(1 - h) * 60})`);
  }
  update();
  return { update, svg };
}

export { NS };
