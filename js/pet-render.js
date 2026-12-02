/**
 * Draws the SaryKoz pet ("Közik") as an SVG string.
 * renderPet({ stage: 'egg'|'baby'|'kid'|'teen'|'adult', mood: 'happy'|'ok'|'sad'|'sleepy', equipped, shop })
 */
import { SHOP } from './game.js';

const STAGE_SCALE = { egg: 0.7, baby: 0.62, kid: 0.76, teen: 0.88, adult: 1 };

function bodyFill(colorId) {
  const item = SHOP.find((i) => i.id === colorId) || SHOP[0];
  return item.value;
}

export const BACKGROUNDS = {
  'bg-room': `<rect width="400" height="400" fill="#efe8ff"/><rect y="300" width="400" height="100" fill="#d9ccff"/>
    <rect x="40" y="60" width="90" height="70" rx="10" fill="#fff" stroke="#b9a2ff" stroke-width="4"/><path d="M85 60v70M40 95h90" stroke="#b9a2ff" stroke-width="4"/>
    <circle cx="320" cy="90" r="22" fill="#ffd54f"/><path d="M320 40v28" stroke="#b9a2ff" stroke-width="3"/>`,
  'bg-steppe': `<rect width="400" height="400" fill="#bfe6ff"/><circle cx="320" cy="80" r="40" fill="#ffc531"/>
    <g stroke="#ffc531" stroke-width="5" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `<path d="M${320 + Math.cos(a) * 52} ${80 + Math.sin(a) * 52} L${320 + Math.cos(a) * 64} ${80 + Math.sin(a) * 64}"/>`; }).join('')}</g>
    <path d="M0 290 Q100 250 200 285 T400 275 V400 H0Z" fill="#f2d16b"/><path d="M0 320 Q120 290 250 320 T400 310 V400 H0Z" fill="#e5b93f"/>
    <path d="M60 130 q20 -14 40 0 q20 -14 40 0" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  'bg-mountains': `<rect width="400" height="400" fill="#cfe3ff"/><path d="M-20 300 L90 140 L170 250 L250 120 L420 300Z" fill="#7c8fd6"/>
    <path d="M90 140 L115 176 L100 172 L85 182 L70 168Z M250 120 L282 166 L262 160 L245 172 L226 156Z" fill="#fff"/>
    <rect y="290" width="400" height="110" fill="#9fd8a5"/><path d="M0 330 Q200 300 400 330 V400 H0Z" fill="#7cc487"/>`,
  'bg-space': `<rect width="400" height="400" fill="#1c0b40"/>
    ${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 53) % 300}" r="${(i % 3) + 1}" fill="#fff" opacity="${0.4 + (i % 5) / 10}"/>`).join('')}
    <circle cx="320" cy="80" r="34" fill="#ffc531"/><ellipse cx="320" cy="80" rx="56" ry="12" fill="none" stroke="#b9a2ff" stroke-width="5"/>
    <ellipse cx="200" cy="360" rx="260" ry="70" fill="#4b22a8"/>`,
};

const HATS = {
  'hat-cap': '<path d="M150 150 Q200 92 250 150Z" fill="#5b2fc9" stroke="#2a1259" stroke-width="5"/><path d="M240 146 h48 q8 0 2 8 h-60z" fill="#5b2fc9" stroke="#2a1259" stroke-width="5"/><circle cx="200" cy="108" r="7" fill="#ffc531"/>',
  'hat-crown': '<path d="M150 155 L156 100 L180 128 L200 92 L220 128 L244 100 L250 155Z" fill="#ffc531" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/><circle cx="200" cy="138" r="7" fill="#d63a4a"/><circle cx="172" cy="142" r="5" fill="#7c4dff"/><circle cx="228" cy="142" r="5" fill="#7c4dff"/>',
  'hat-tubeteika': '<path d="M148 152 Q148 104 200 102 Q252 104 252 152Z" fill="#2a1259" stroke="#2a1259" stroke-width="4"/><path d="M160 140 q10 -10 20 0 q10 -10 20 0 q10 -10 20 0 q10 -10 20 0" fill="none" stroke="#ffc531" stroke-width="4"/><path d="M175 118 q25 -14 50 0" fill="none" stroke="#fff" stroke-width="3"/>',
  'hat-party': '<path d="M200 70 L232 152 H168Z" fill="#f472b6" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/><circle cx="200" cy="68" r="10" fill="#ffc531" stroke="#2a1259" stroke-width="4"/><path d="M184 128 h32 M190 108 h20" stroke="#fff" stroke-width="5"/>',
};
const GLASSES = {
  'glasses-round': '<g fill="rgba(255,255,255,.25)" stroke="#2a1259" stroke-width="6"><circle cx="165" cy="225" r="32"/><circle cx="235" cy="225" r="32"/></g><path d="M197 222 h6" stroke="#2a1259" stroke-width="6"/>',
  'glasses-sun': '<g fill="#1c0b40" stroke="#2a1259" stroke-width="5"><rect x="128" y="200" width="66" height="46" rx="18"/><rect x="206" y="200" width="66" height="46" rx="18"/></g><path d="M194 214 h12" stroke="#2a1259" stroke-width="6"/><path d="M142 212 l14 -6" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  'glasses-star': '<g fill="rgba(255,213,79,.55)" stroke="#e5a800" stroke-width="5" stroke-linejoin="round"><path d="M165 190 l10 22 24 2 -18 16 6 24 -22 -12 -22 12 6 -24 -18 -16 24 -2z"/><path d="M235 190 l10 22 24 2 -18 16 6 24 -22 -12 -22 12 6 -24 -18 -16 24 -2z"/></g>',
};
const EXTRAS = {
  'extra-scarf': '<path d="M112 286 Q200 318 288 286 L292 306 Q200 340 108 306Z" fill="#d63a4a" stroke="#2a1259" stroke-width="5"/><path d="M240 312 l10 46 h22 l-10 -52z" fill="#d63a4a" stroke="#2a1259" stroke-width="5"/>',
  'extra-bow': '<g transform="translate(262 150) rotate(20)"><path d="M0 0 L-30 -18 L-30 18Z M0 0 L30 -18 L30 18Z" fill="#f472b6" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/><circle r="8" fill="#ffc531" stroke="#2a1259" stroke-width="4"/></g>',
  'extra-medal': '<path d="M182 270 l18 30 18 -30" fill="none" stroke="#5b2fc9" stroke-width="8"/><circle cx="200" cy="312" r="18" fill="#ffc531" stroke="#2a1259" stroke-width="5"/><text x="200" y="319" text-anchor="middle" font-size="18" font-weight="900" fill="#2a1259" font-family="Nunito, sans-serif">1</text>',
};

function eyes(mood) {
  if (mood === 'sleepy') {
    return '<path d="M140 228 q25 18 50 0 M210 228 q25 18 50 0" fill="none" stroke="#2a1259" stroke-width="6" stroke-linecap="round"/>';
  }
  const lid = mood === 'sad' ? '<path d="M132 205 l58 10 M268 205 l-58 10" stroke="#2a1259" stroke-width="6" stroke-linecap="round"/>' : '';
  return `<g class="pet-eyes">
    <ellipse cx="165" cy="225" rx="28" ry="32" fill="#fff" stroke="#2a1259" stroke-width="5"/>
    <ellipse cx="235" cy="225" rx="28" ry="32" fill="#fff" stroke="#2a1259" stroke-width="5"/>
    <circle cx="170" cy="230" r="15" fill="#ffc531"/><circle cx="170" cy="230" r="8" fill="#1c0b40"/><circle cx="175" cy="224" r="4" fill="#fff"/>
    <circle cx="230" cy="230" r="15" fill="#ffc531"/><circle cx="230" cy="230" r="8" fill="#1c0b40"/><circle cx="235" cy="224" r="4" fill="#fff"/>
  </g>${lid}`;
}

function mouth(mood) {
  if (mood === 'happy') return '<path d="M178 272 Q200 296 222 272" fill="#ff7a9a" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/>';
  if (mood === 'sad') return '<path d="M182 286 Q200 272 218 286" fill="none" stroke="#2a1259" stroke-width="5" stroke-linecap="round"/><path d="M262 250 q6 12 0 18 q-6 -6 0 -18z" fill="#60a5fa"/>';
  if (mood === 'sleepy') return '<ellipse cx="200" cy="280" rx="8" ry="6" fill="#2a1259"/><text x="268" y="160" font-size="28" font-weight="900" fill="#7c4dff" font-family="Nunito, sans-serif">Z<tspan font-size="20" dy="-14">z</tspan></text>';
  return '<path d="M184 278 h32" stroke="#2a1259" stroke-width="5" stroke-linecap="round"/>';
}

export function renderPet({ stage = 'egg', mood = 'happy', equipped = {}, id = 'pet' } = {}) {
  const color = bodyFill(equipped.color);
  const galaxy = color === 'galaxy';
  const fill = galaxy ? `url(#${id}-galaxy)` : color;
  const s = STAGE_SCALE[stage] || 1;
  const bg = BACKGROUNDS[equipped.bg] || BACKGROUNDS['bg-room'];
  const defs = `<defs><linearGradient id="${id}-galaxy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b22a8"/><stop offset=".5" stop-color="#7c4dff"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs>`;

  let creature;
  if (stage === 'egg') {
    creature = `<g class="pet-wobble">
      <path d="M200 120 C270 120 300 230 300 270 C300 330 255 360 200 360 C145 360 100 330 100 270 C100 230 130 120 200 120Z" fill="#fff8e1" stroke="#2a1259" stroke-width="6"/>
      <g fill="${fill}" opacity=".85"><circle cx="160" cy="300" r="16"/><circle cx="240" cy="290" r="12"/><circle cx="205" cy="330" r="10"/><circle cx="250" cy="200" r="9"/></g>
      <path d="M120 240 l25 14 20 -18 22 16 20 -16 22 18 22 -14 25 10" fill="none" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/>
      <g transform="translate(0 20) scale(1)">${mood === 'sleepy' ? '' : '<circle cx="178" cy="212" r="8" fill="#2a1259"/><circle cx="222" cy="212" r="8" fill="#2a1259"/>'}</g>
    </g>`;
  } else {
    const ears = ['kid', 'teen', 'adult'].includes(stage)
      ? `<path d="M118 170 L108 104 L162 140Z M282 170 L292 104 L238 140Z" fill="${fill}" stroke="#2a1259" stroke-width="6" stroke-linejoin="round"/><path d="M122 150 L116 118 L144 138Z M278 150 L284 118 L256 138Z" fill="#ffc6d6"/>` : '';
    const wings = stage === 'adult'
      ? `<path d="M96 250 Q40 220 50 290 Q70 280 96 300Z M304 250 Q360 220 350 290 Q330 280 304 300Z" fill="#ffd54f" stroke="#2a1259" stroke-width="5" stroke-linejoin="round"/>` : '';
    const tuft = '<path d="M190 128 q-6 -26 12 -34 q-4 18 10 30" fill="none" stroke="#2a1259" stroke-width="5" stroke-linecap="round"/>';
    creature = `<g class="pet-bounce">
      ${wings}${ears}
      <ellipse cx="160" cy="352" rx="26" ry="12" fill="#ffc531" stroke="#2a1259" stroke-width="5"/>
      <ellipse cx="240" cy="352" rx="26" ry="12" fill="#ffc531" stroke="#2a1259" stroke-width="5"/>
      <path d="M200 130 C290 130 312 210 312 260 C312 320 265 352 200 352 C135 352 88 320 88 260 C88 210 110 130 200 130Z" fill="${fill}" stroke="#2a1259" stroke-width="6"/>
      <ellipse cx="200" cy="300" rx="62" ry="42" fill="#fff" opacity=".35"/>
      ${tuft}
      <ellipse cx="128" cy="268" rx="16" ry="9" fill="#ff9db5" opacity=".7"/><ellipse cx="272" cy="268" rx="16" ry="9" fill="#ff9db5" opacity=".7"/>
      ${eyes(mood)}${mouth(mood)}
      ${EXTRAS[equipped.extra] || ''}${GLASSES[equipped.glasses] || ''}${HATS[equipped.hat] || ''}
    </g>`;
  }
  return `<svg viewBox="0 0 400 400" role="img">${defs}${bg}
    <ellipse cx="200" cy="362" rx="${110 * s}" ry="${14 * s}" fill="#000" opacity=".12"/>
    <g transform="translate(${200 - 200 * s} ${362 - 362 * s}) scale(${s})">${creature}</g></svg>`;
}

/** Small preview for a shop item. */
export function renderItemPreview(item) {
  if (item.type === 'color') {
    const fill = item.value === 'galaxy' ? 'url(#pv-galaxy)' : item.value;
    return `<svg viewBox="0 0 72 72"><defs><linearGradient id="pv-galaxy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b22a8"/><stop offset=".5" stop-color="#7c4dff"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><circle cx="36" cy="38" r="28" fill="${fill}" stroke="#2a1259" stroke-width="3"/><circle cx="28" cy="34" r="6" fill="#fff"/><circle cx="44" cy="34" r="6" fill="#fff"/></svg>`;
  }
  if (item.type === 'bg') return `<svg viewBox="0 0 400 400" style="border-radius:12px">${BACKGROUNDS[item.id]}</svg>`;
  const art = { ...HATS, ...GLASSES, ...EXTRAS }[item.id] || '';
  const box = item.type === 'hat' ? '130 60 140 110' : item.type === 'glasses' ? '120 180 160 90' : (item.id === 'extra-bow' ? '220 110 90 90' : '100 260 200 110');
  return `<svg viewBox="${box}">${art}</svg>`;
}
