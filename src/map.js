// Overworld map: a hand-placed route from West Lafayette, IN to Salt Lake City, UT,
// drawn as 8x8 pixel tiles on a 288x128 canvas and scaled up with CSS.
import data from './sprite-data.json';
import { drawMatrix, reduceMotion, sfx } from './pixels.js';

const T = 8;
const COLS = 36;
const ROWS = 16;
const W = COLS * T;
const H = ROWS * T;

const MAP_PAL = {
  k: '#14101e',
  F: '#2e7a3a', f: '#4aa04f', t: '#6b4226',
  n: '#f6f6ff', M: '#a08f78', m: '#6f604f',
};

const TILE_ART = {
  tree: [
    '..kkkk..',
    '.kFfFFk.',
    'kFffFFFk',
    'kFfFFFFk',
    'kFFFFFFk',
    '.kkFFkk.',
    '...tt...',
    '...kk...',
  ],
  mountain: [
    '...kk...',
    '..knnk..',
    '.knnMMk.',
    '.kMMMmk.',
    'kMMMmmmk',
    'kMMmmmmk',
    'kMmmmmmk',
    'kkkkkkkk',
  ],
};

export const TOWNS = {
  goldman: {
    name: 'Goldman Sachs', place: 'Salt Lake City, UT', stop: [5, 10], art: 'goldman', routeIndex: 7,
    text: 'Current quest. Automating legal-entity reconciliation in Python, with an LLM extraction step that has to pass rule-based checks.',
  },
  revblack: {
    name: 'RevBlack', place: 'Heber City, UT', stop: [14, 10], art: 'revblack', routeIndex: 6,
    text: 'Client-side Salesforce work. A contract data model, a Python loader for 700+ records, and 10+ UAT sessions with executives.',
  },
  grainger: {
    name: 'Grainger', place: 'Lake Forest, IL', stop: [27, 5], art: 'grainger', routeIndex: 2,
    text: 'Two internships. An S3 to Snowflake pipeline on Airflow, then a demand feature that made a transfer model 12% more accurate.',
  },
  purdue: {
    name: 'Purdue University', place: 'West Lafayette, IN', stop: [31, 12], art: 'purdue', routeIndex: 0,
    text: 'Starting town. B.S. Economics with a Data Analytics concentration and a CS minor, class of 2025.',
  },
};

// Road waypoints in tile coordinates, in the order the career happened.
const ROUTE = [[31, 12], [27, 12], [27, 5], [27, 8], [18, 8], [18, 10], [14, 10], [5, 10]];

/* ---------- deterministic noise ---------- */
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const s = (v) => v * v * (3 - 2 * v);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  const u = s(xf), v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/* ---------- terrain ---------- */
function buildTerrain() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  const road = new Set();
  for (let i = 0; i < ROUTE.length - 1; i++) {
    let [x, y] = ROUTE[i];
    const [x2, y2] = ROUTE[i + 1];
    road.add(`${x},${y}`);
    while (x !== x2 || y !== y2) {
      x += Math.sign(x2 - x);
      y += Math.sign(y2 - y);
      road.add(`${x},${y}`);
    }
  }
  const keepClear = new Set();
  for (const t of Object.values(TOWNS)) {
    const [sx, sy] = t.stop;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -3; dy <= 0; dy++) keepClear.add(`${sx + dx},${sy + dy}`);
  }

  const riverX = (y) => 22 + Math.round(Math.sin(y * 0.55) * 1.2);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const key = `${x},${y}`;
      let t = 'grass';
      const water =
        inEllipse(x, y, 2.4, 5.2, 2.3, 2.2) ||      // Great Salt Lake
        inEllipse(x, y, 4, 13.2, 1.3, 1.05) ||      // Utah Lake
        inEllipse(x, y, 31.9, 2.6, 2.1, 5.6) ||     // Lake Michigan
        x === riverX(y);                            // Mississippi
      if (water) t = 'water';
      else if (x <= 3 && y >= 8) t = 'dry';
      else if ((x >= 7 && x <= 11 && vnoise(x * 0.9, y * 0.9) > 0.22) || (x >= 15 && x <= 17 && y <= 5 && vnoise(x * 0.8 + 5, y * 0.8) > 0.45)) t = 'mountain';
      else if (x >= 12 && x <= 21 && vnoise(x * 0.3 + 9, y * 0.3 + 4) > 0.55) t = 'field';
      else if (x >= 23 && vnoise(x * 0.45 + 3, y * 0.45 + 7) > 0.58) t = 'tree';
      else if (x >= 12 && x < 22 && vnoise(x * 0.5 + 1, y * 0.5 + 2) > 0.74) t = 'tree';
      if (keepClear.has(key) && t !== 'water') t = 'grass';
      if (road.has(key)) t = t === 'water' ? 'bridge' : 'road';
      grid[y][x] = t;
    }
  }
  // shorelines
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== 'grass' && grid[y][x] !== 'dry') continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx] === 'water');
    const isRiverBank = x === riverX(y) - 1 || x === riverX(y) + 1;
    if (near && !isRiverBank) grid[y][x] = 'sand';
  }
  return grid;
}

function paintTile(ctx, type, tx, ty) {
  const ox = tx * T, oy = ty * T;
  const px = (c, x, y) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); };
  const fill = (c) => { ctx.fillStyle = c; ctx.fillRect(ox, oy, T, T); };
  const speckle = (colors, rate) => {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const r = hash(ox + x, oy + y);
      if (r < rate) px(colors[Math.floor(r / rate * colors.length)], x, y);
    }
  };
  switch (type) {
    case 'grass': fill('#5aa74a'); speckle(['#6cbc58', '#4c9440', '#6cbc58'], 0.09); break;
    case 'dry': fill('#c7ae76'); speckle(['#8fa36a', '#a8925f'], 0.12); break;
    case 'sand': fill('#e3cf98'); speckle(['#cbb57c'], 0.08); break;
    case 'water': fill('#3b86c6'); break;
    case 'field': {
      for (let y = 0; y < T; y++) {
        ctx.fillStyle = y % 2 ? '#98a945' : (hash(tx, ty) > 0.5 ? '#d8c262' : '#b9c45a');
        ctx.fillRect(ox, oy + y, T, 1);
      }
      break;
    }
    case 'road': fill('#d7b67c'); speckle(['#b8945c', '#e6caa0'], 0.1); break;
    case 'bridge': {
      for (let x = 0; x < T; x++) { ctx.fillStyle = x % 2 ? '#6d4423' : '#8a5a2b'; ctx.fillRect(ox + x, oy + 1, 1, T - 2); }
      ctx.fillStyle = '#2a1c12'; ctx.fillRect(ox, oy, T, 1); ctx.fillRect(ox, oy + T - 1, T, 1);
      break;
    }
    case 'tree': paintTile(ctx, 'grass', tx, ty); drawMatrix(ctx, TILE_ART.tree, ox, oy, { palette: MAP_PAL }); break;
    case 'mountain': paintTile(ctx, 'grass', tx, ty); drawMatrix(ctx, TILE_ART.mountain, ox, oy, { palette: MAP_PAL }); break;
  }
}

function buildBase(grid) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) paintTile(ctx, grid[y][x], x, y);
  for (const t of Object.values(TOWNS)) {
    const [sx, sy] = t.stop;
    const bx = sx * T + 4 - 8, by = sy * T - 22;
    ctx.fillStyle = 'rgba(10, 20, 10, .28)';
    ctx.fillRect(bx + 2, by + 14, 15, 3);
    drawMatrix(ctx, data.towns[t.art], bx, by);
  }
  return c;
}

/* ---------- route geometry ---------- */
const routePx = ROUTE.map(([x, y]) => [x * T + 4, y * T + 4]);
const segLen = routePx.slice(1).map((p, i) => Math.abs(p[0] - routePx[i][0]) + Math.abs(p[1] - routePx[i][1]));
const cum = [0];
segLen.forEach((l, i) => cum.push(cum[i] + l));

function pointAt(s) {
  s = Math.max(0, Math.min(cum[cum.length - 1], s));
  let i = 0;
  while (i < segLen.length - 1 && s > cum[i + 1]) i++;
  const t = segLen[i] ? (s - cum[i]) / segLen[i] : 0;
  const [x1, y1] = routePx[i], [x2, y2] = routePx[i + 1];
  return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, dx: Math.sign(x2 - x1), dy: Math.sign(y2 - y1) };
}

/* ---------- public init ---------- */
export function initMap({ onSelect } = {}) {
  const canvas = document.getElementById('map');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const grid = buildTerrain();
  const base = buildBase(grid);

  const waterSparks = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (grid[y][x] !== 'water') continue;
    for (let py = 1; py < T; py += 3) if (hash(x * 7 + py, y * 13) < 0.55) waterSparks.push([x * T, y * T + py, Math.floor(hash(x, y + py) * T)]);
  }

  let s = cum[TOWNS.goldman.routeIndex];
  let target = s;
  let facing = 1;
  let lastT = 0;
  let stepClock = 0;
  let frameFlip = false;
  let visible = true;
  let raf = 0;

  function draw(now) {
    ctx.drawImage(base, 0, 0);
    const phase = reduceMotion() ? 0 : Math.floor(now / 380);
    ctx.fillStyle = '#7cc0ee';
    for (const [x, y, o] of waterSparks) ctx.fillRect(x + ((o + phase) % (T - 2)), y, 2, 1);

    const p = pointAt(s);
    const walking = Math.abs(target - s) > 0.5;
    if (walking) {
      const dir = Math.sign(target - s);
      if (p.dx) facing = p.dx * dir;
    }
    const frame = walking ? (frameFlip ? data.hero.walkA : data.hero.walkB) : data.hero.front;
    const sx = Math.round(p.x - 6), sy = Math.round(p.y - 13);
    ctx.fillStyle = 'rgba(10, 20, 10, .35)';
    ctx.fillRect(sx + 2, sy + 15, 8, 2);
    drawMatrix(ctx, frame, sx, sy, { flip: walking && facing < 0 });
  }

  function tick(now) {
    const dt = lastT ? Math.min(64, now - lastT) : 16;
    lastT = now;
    if (Math.abs(target - s) > 0.5) {
      const step = 0.075 * dt;
      s += Math.sign(target - s) * Math.min(step, Math.abs(target - s));
      stepClock += dt;
      if (stepClock > 140) { stepClock = 0; frameFlip = !frameFlip; if (frameFlip) sfx.step(); }
    } else {
      s = target;
    }
    draw(now);
    if (visible && !reduceMotion()) raf = requestAnimationFrame(tick);
    else raf = 0;
  }
  const kick = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(canvas);
  draw(0);

  /* pins */
  const pins = [...document.querySelectorAll('.pin')];
  for (const pin of pins) {
    const t = TOWNS[pin.dataset.town];
    pin.style.left = `${((t.stop[0] * T + 4) / W) * 100}%`;
    pin.style.top = `${((t.stop[1] * T - 24) / H) * 100}%`;
  }
  const order = Object.keys(TOWNS).sort((a, b) => TOWNS[a].stop[0] - TOWNS[b].stop[0]);
  let current = 'goldman';

  function select(id, { focus = false } = {}) {
    if (!TOWNS[id]) return;
    current = id;
    pins.forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.town === id)));
    target = cum[TOWNS[id].routeIndex];
    if (reduceMotion()) { s = target; draw(0); } else kick();
    if (focus) pins.find((p) => p.dataset.town === id)?.focus();
    const scroller = document.getElementById('map-scroller');
    if (scroller && scroller.scrollWidth > scroller.clientWidth) {
      const x = ((TOWNS[id].stop[0] * T) / W) * scroller.scrollWidth;
      scroller.scrollTo({ left: x - scroller.clientWidth / 2, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    onSelect?.(id, TOWNS[id]);
  }

  pins.forEach((pin) => {
    pin.addEventListener('click', () => { sfx.select(); select(pin.dataset.town); });
    pin.addEventListener('mouseenter', () => sfx.hover());
  });
  document.getElementById('map-pins')?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = order.indexOf(current) + (e.key === 'ArrowRight' ? 1 : -1);
    if (i < 0 || i >= order.length) return;
    sfx.select();
    select(order[i], { focus: true });
  });

  return { select };
}
