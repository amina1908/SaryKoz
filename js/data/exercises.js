/**
 * Eye exercises. Each one defines `duration` (seconds) and `frame(t)` that returns
 * the face state + a caption key (exercises.cues.<cue>) for time t (seconds).
 * Texts live in lang/*.json under exercises.items.<id> and exercises.cues.
 */
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const lerp = (a, b, p) => a + (b - a) * p;

/** Builds a frame function from a looped list of [x, y, cue] points, moving for `move` s and holding for `hold` s. */
function waypoints(points, { move = 1, hold = 1, intro = 2.5 } = {}) {
  const seg = move + hold;
  return (t) => {
    if (t < intro) return { x: 0, y: 0, open: 1, cue: 'ready', target: { show: true, x: 0, y: 0 } };
    const tt = t - intro;
    const i = Math.floor(tt / seg);
    const local = tt - i * seg;
    const prev = i === 0 ? [0, 0] : points[(i - 1) % points.length];
    const cur = points[i % points.length];
    const p = ease(Math.min(1, local / move));
    const x = lerp(prev[0], cur[0], p); const y = lerp(prev[1], cur[1], p);
    return { x, y, open: 1, cue: cur[2], target: { show: true, x, y } };
  };
}

export const EXERCISES = [
  {
    id: 'upDown', ico: '↕️', duration: 30, reps: '8×',
    frame: waypoints([[0, -1, 'up'], [0, 1, 'down']], { move: 0.9, hold: 0.9 }),
  },
  {
    id: 'leftRight', ico: '↔️', duration: 30, reps: '8×',
    frame: waypoints([[-1, 0, 'left'], [1, 0, 'right']], { move: 0.9, hold: 0.9 }),
  },
  {
    id: 'diagonal', ico: '↗️', duration: 35, reps: '6×',
    frame: waypoints([[-1, -1, 'upLeft'], [1, 1, 'downRight'], [1, -1, 'upRight'], [-1, 1, 'downLeft']], { move: 1, hold: 0.8 }),
  },
  {
    id: 'circles', ico: '🔄', duration: 36, reps: '4+4',
    frame: (t) => {
      if (t < 2.5) return { x: 0, y: -1, open: 1, cue: 'ready', target: { show: true, x: 0, y: -1 } };
      const tt = t - 2.5; const half = 16.5; const dir = tt < half ? 1 : -1;
      const a = -Math.PI / 2 + dir * ((tt % half) / 4) * Math.PI * 2;
      const x = Math.cos(a); const y = Math.sin(a);
      return { x, y, open: 1, cue: dir > 0 ? 'circleCw' : 'circleCcw', target: { show: true, x, y } };
    },
  },
  {
    id: 'figure8', ico: '♾️', duration: 30, reps: '5×',
    frame: (t) => {
      if (t < 2.5) return { x: 0, y: 0, open: 1, cue: 'ready', target: { show: true, x: 0, y: 0 } };
      const a = ((t - 2.5) / 5.5) * Math.PI * 2;
      const x = Math.sin(a); const y = Math.sin(2 * a) * 0.7;
      return { x, y, open: 1, cue: 'figure8', target: { show: true, x, y } };
    },
  },
  {
    id: 'blink', ico: '😉', duration: 30, reps: '20×',
    frame: (t) => {
      const c = t % 15;
      if (c < 10) { const b = c % 0.5; return { open: b < 0.12 ? 0 : b < 0.24 ? 0.5 : 1, cue: 'blinkFast' }; }
      if (c < 13) return { open: 0, cue: 'squeeze' };
      return { open: Math.min(1, (c - 13) / 0.6), cue: 'openWide' };
    },
  },
  {
    id: 'nearFar', ico: '🔭', duration: 40, reps: '5×',
    frame: (t) => {
      if (t < 2.5) return { open: 1, cue: 'ready', target: { show: true, x: 0, y: 0, scale: 1 } };
      const c = (t - 2.5) % 7.5;
      const near = c < 3.75;
      const local = near ? c : c - 3.75;
      const p = ease(Math.min(1, local / 1.2));
      const scale = near ? lerp(0.6, 2.2, p) : lerp(2.2, 0.6, p);
      return { open: 1, converge: near ? p : 1 - p, cue: near ? 'near' : 'far', target: { show: true, x: 0, y: near ? lerp(-0.9, 0.75, p) : lerp(0.75, -0.9, p), scale } };
    },
  },
  {
    id: 'palming', ico: '🤲', duration: 45, reps: '1×',
    frame: (t) => {
      if (t < 3) return { open: 1, hands: 0, cue: 'rubHands' };
      if (t < 4) return { open: 1 - (t - 3), hands: t - 3, cue: 'cover' };
      if (t > 42) return { open: (t - 42) / 3, hands: 1 - (t - 42) / 3, cue: 'openSlowly' };
      return { open: 0, hands: 1, cue: Math.floor((t - 4) / 4) % 2 === 0 ? 'breatheIn' : 'breatheOut' };
    },
  },
];
