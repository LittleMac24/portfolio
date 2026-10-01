// Shared pixel helpers: matrix drawing, icon rendering, reduced-motion check, and chiptune SFX.
import data from './sprite-data.json';

export const PAL = data.palette;

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reduceMotion = () => motionQuery.matches;

export function drawMatrix(ctx, rows, ox, oy, { flip = false, palette = PAL, scale = 1 } = {}) {
  const w = rows[0].length;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = palette[ch] || PAL[ch];
      const dx = flip ? w - 1 - x : x;
      ctx.fillRect(ox + dx * scale, oy + y * scale, scale, scale);
    }
  }
}

const iconCache = new Map();
export function iconURL(name, scale = 6) {
  const key = `${name}@${scale}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const rows = data.icons[name];
  if (!rows) return '';
  const c = document.createElement('canvas');
  c.width = rows[0].length * scale;
  c.height = rows.length * scale;
  drawMatrix(c.getContext('2d'), rows, 0, 0, { scale });
  const url = c.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

/* ---------- SFX: square-wave blips, off until the visitor turns them on ---------- */
let audio = null;
let enabled = false;
function tone(freq, dur = 0.06, { type = 'square', vol = 0.035, at = 0 } = {}) {
  if (!enabled) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  const t0 = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
export const sfx = {
  setEnabled(v) { enabled = v; if (v) { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } },
  get enabled() { return enabled; },
  hover() { tone(880, 0.03, { vol: 0.02 }); },
  select() { tone(660, 0.05); tone(990, 0.07, { at: 0.055 }); },
  step() { tone(140, 0.03, { type: 'triangle', vol: 0.05 }); },
  save() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.08, { at: i * 0.07 })); },
};
