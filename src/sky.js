// Title-screen sky: banded 16-bit gradient, distant ridgelines, and pixel clouds drifting at three speeds.
import { reduceMotion } from './pixels.js';

const BANDS = ['#2a63a6', '#3170b3', '#3a7fc2', '#4a90cf', '#5ba2dc', '#6fb3e6', '#86c4ef', '#a1d5f7'];
const LOGICAL_W = 256;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCloud(rand, size) {
  const blobs = [];
  const n = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const mid = 1 - Math.abs(i - (n - 1) / 2) / n;
    blobs.push({ x: i * size * 0.75, y: size * (0.55 - mid * 0.55) + rand() * size * 0.15, r: size * (0.42 + mid * 0.38 + rand() * 0.12) });
  }
  const w = Math.ceil(n * size * 0.7 + size * 1.6), h = Math.ceil(size * 1.6);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const floor = h - 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let inside = false, shade = false;
    for (const b of blobs) {
      const dx = x - (b.x + size * 0.8), dy = y - (b.y + size * 0.8);
      if (dx * dx + dy * dy <= b.r * b.r && y <= floor) {
        inside = true;
        if (dy > b.r * 0.35) shade = true;
      }
    }
    if (!inside) continue;
    ctx.fillStyle = shade || y > floor - 3 ? '#cfe3f7' : '#ffffff';
    ctx.fillRect(x, y, 1, 1);
  }
  return c;
}

export function initSky() {
  const canvas = document.getElementById('sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const rand = rng(24);
  const clouds = [];
  const layers = [{ n: 3, size: 5, speed: 0.004 }, { n: 3, size: 8, speed: 0.008 }, { n: 2, size: 11, speed: 0.013 }];
  for (const L of layers) for (let i = 0; i < L.n; i++) {
    clouds.push({ img: makeCloud(rand, L.size), x: rand() * LOGICAL_W, yf: 0.06 + rand() * 0.5, speed: L.speed });
  }
  let H = 120;
  let ridge = [];

  function resize() {
    const r = canvas.getBoundingClientRect();
    H = Math.max(60, Math.round(LOGICAL_W * (r.height / Math.max(1, r.width))));
    canvas.width = LOGICAL_W;
    canvas.height = H;
    ridge = [];
    for (let x = 0; x < LOGICAL_W; x++) {
      const far = Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13 + 1) * 2 + Math.sin(x * 0.31) * 1;
      const near = Math.sin(x * 0.03 + 2) * 5 + Math.sin(x * 0.09) * 2.5;
      ridge.push([Math.round(far), Math.round(near)]);
    }
    draw();
  }

  function draw() {
    const band = H / BANDS.length;
    BANDS.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, Math.floor(i * band), LOGICAL_W, Math.ceil(band) + 1);
      if (i > 0) {
        ctx.fillStyle = BANDS[i - 1];
        const y = Math.floor(i * band);
        for (let x = 0; x < LOGICAL_W; x += 2) ctx.fillRect(x + (Math.floor(y) % 2), y, 1, 1);
      }
    });
    for (const c of clouds) {
      const y = Math.round(c.yf * H);
      const x = Math.round(c.x);
      ctx.drawImage(c.img, x, y);
    }
    const baseFar = H - 18, baseNear = H - 9;
    for (let x = 0; x < LOGICAL_W; x++) {
      const [f, n] = ridge[x];
      ctx.fillStyle = '#7aa7d6';
      ctx.fillRect(x, baseFar - f, 1, H);
      ctx.fillStyle = '#5c8cc2';
      ctx.fillRect(x, baseNear - n, 1, H);
    }
  }

  let raf = 0, last = 0, visible = true;
  function loop(now) {
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > LOGICAL_W) c.x -= LOGICAL_W + c.img.width;
    }
    draw();
    raf = visible && !reduceMotion() ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf && !reduceMotion()) { last = 0; raf = requestAnimationFrame(loop); } };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(canvas);
  resize();
  kick();
}
