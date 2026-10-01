import '@fontsource/jersey-10/latin.css';
import '@fontsource/silkscreen/latin.css';
import '@fontsource/dotgothic16/latin.css';
import './styles.css';

import data from './sprite-data.json';
import { drawMatrix, iconURL, reduceMotion, sfx } from './pixels.js';
import { initSky } from './sky.js';
import { initMap } from './map.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- HUD face + status portrait ---------- */
const face = $('#hud-face');
if (face) drawMatrix(face.getContext('2d'), data.hero.front.slice(0, 9), 0, 0);

const portrait = $('#portrait');
if (portrait) {
  const ctx = portrait.getContext('2d');
  const sky = ['#2a63a6', '#3a7fc2', '#5ba2dc', '#86c4ef'];
  sky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 9, 40, 9); });
  ctx.fillStyle = '#7aa7d6';
  for (let x = 0; x < 40; x++) ctx.fillRect(x, 30 - Math.round(Math.sin(x * 0.35) * 2 + Math.sin(x * 0.9)), 1, 10);
  ctx.fillStyle = '#5aa74a'; ctx.fillRect(0, 38, 40, 14);
  ctx.fillStyle = '#6cbc58';
  for (let x = 0; x < 40; x += 3) ctx.fillRect(x + ((x / 3) % 2), 39 + ((x * 7) % 9), 1, 1);
  ctx.fillStyle = '#3f7f37'; ctx.fillRect(0, 38, 40, 1);
  ctx.fillStyle = 'rgba(10, 20, 10, .35)'; ctx.fillRect(10, 45, 20, 3);
  drawMatrix(ctx, data.hero.front, 8, 15, { scale: 2 });
}

/* ---------- icons ---------- */
$$('img[data-icon]').forEach((img) => { img.src = iconURL(img.dataset.icon, Number(img.dataset.scale) || 6); });
$$('.slot[data-icon]').forEach((btn) => {
  const img = document.createElement('img');
  img.src = iconURL(btn.dataset.icon, 3);
  img.alt = '';
  img.width = 30; img.height = 30;
  btn.prepend(img);
});

/* ---------- SFX toggle (off by default) ---------- */
const sfxBtn = $('#sfx-toggle');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
function setSfx(on) {
  sfx.setEnabled(on);
  sfxBtn?.setAttribute('aria-pressed', String(on));
  if (sfxBtn) sfxBtn.querySelector('span').textContent = on ? 'ON' : 'OFF';
}
sfxBtn?.addEventListener('click', () => {
  const on = !sfx.enabled;
  setSfx(on);
  store.set('sfx', on ? '1' : '0');
  if (on) sfx.select();
});
// Audio can only start after a click, so a remembered "on" waits for the first interaction.
if (store.get('sfx') === '1') {
  const arm = () => { setSfx(true); window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm); };
  window.addEventListener('pointerdown', arm, { once: true });
  window.addEventListener('keydown', arm, { once: true });
}
$$('.title__menu a, .hud__nav a, .slot, .sq__link, .save__v').forEach((el) => el.addEventListener('mouseenter', () => sfx.hover()));

/* ---------- mobile menu ---------- */
const nav = $('#hud-nav');
const menuBtn = $('#menu-toggle');
function setMenu(open) {
  nav?.classList.toggle('is-open', open);
  menuBtn?.setAttribute('aria-expanded', String(open));
}
menuBtn?.addEventListener('click', () => { sfx.select(); setMenu(!nav.classList.contains('is-open')); });
nav?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
document.addEventListener('click', (e) => { if (!e.target.closest('.hud')) setMenu(false); });

/* ---------- EXP bar + current area ---------- */
const fill = $('#xp-fill');
const area = $('#xp-area');
let ticking = false;
function updateXP() {
  ticking = false;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
  if (fill) fill.style.width = `${(p * 100).toFixed(1)}%`;
}
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(updateXP); } }, { passive: true });
updateXP();

const AREA_NAMES = { status: 'STATUS', quests: 'QUEST LOG', 'side-quests': 'SIDE QUESTS', items: 'ITEMS', save: 'SAVE POINT' };
const sections = $$('main > section[id]');
const navLinks = $$('.hud__nav a');
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const id = e.target.id;
    navLinks.forEach((a) => a.classList.toggle('is-here', a.dataset.sec === id));
    if (area) area.textContent = AREA_NAMES[id] || 'TITLE';
  }
}, { rootMargin: '-40% 0px -55% 0px' });
sections.forEach((s) => io.observe(s));
const titleIO = new IntersectionObserver(([e]) => {
  if (e.isIntersecting) { navLinks.forEach((a) => a.classList.remove('is-here')); if (area) area.textContent = 'TITLE'; }
}, { rootMargin: '-40% 0px -55% 0px' });
const titleSec = $('.title');
if (titleSec) titleIO.observe(titleSec);

/* ---------- typewriter for NPC dialog ---------- */
let typeTimer = 0;
function typeInto(el, text) {
  clearInterval(typeTimer);
  if (reduceMotion()) { el.textContent = text; return; }
  let i = 0;
  el.textContent = '';
  typeTimer = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) clearInterval(typeTimer);
  }, 22);
  el.dataset.full = text;
}

/* ---------- map ---------- */
const mapType = $('#map-type');
const mapLive = $('#map-live');
const mapSpeaker = $('#map-speaker');
const mapPlace = $('#map-place');
const mapJump = $('#map-jump');
initMap({
  onSelect(id, town) {
    mapSpeaker.textContent = town.name;
    mapPlace.textContent = town.place;
    mapLive.textContent = `${town.name}, ${town.place}. ${town.text}`;
    mapJump.href = `#q-${id}`;
    typeInto(mapType, town.text);
  },
});
$('#map-dialog')?.addEventListener('click', (e) => {
  if (e.target.closest('a')) return;
  clearInterval(typeTimer);
  if (mapType.dataset.full) mapType.textContent = mapType.dataset.full;
});

/* ---------- inventory ---------- */
const ITEMS = {
  python: ['Language', 'The Goldman reconciliation workflow, the RevBlack contract loader, and every side quest on this page.'],
  sql: ['Language', 'Snowflake queries at Grainger, and the Postgres schema and migrations behind the Event Update app.'],
  apis: ['Integration', 'The ClickUp importer talks to ClickUp REST API v2, with every HTTP call mocked in tests.'],
  salesforce: ['Integration', 'A contract data model change, 700+ loaded records, and interim admin work for a RevBlack client.'],
  snowflake: ['Data store', 'The warehouse at the end of the S3 to Snowflake ELT pipeline at Grainger.'],
  s3: ['Data store', 'The landing zone that replaced a legacy FTP drop at Grainger.'],
  airflow: ['Orchestration', 'A DAG that ran the Grainger ELT pipeline and cut delivery latency by 10%.'],
  git: ['Tooling', 'Version control for everything here. All of the side quests are on GitHub.'],
  pytest: ['Testing', 'Stage-by-stage coverage across 60K+ records at Goldman, plus mocked HTTP tests for the ClickUp importer.'],
  llm: ['Model', 'Pulls key fields out of LLC agreements and LPAs at Goldman. Nothing is approved until rule-based checks pass.'],
  polars: ['Dataframes', 'Loading and deduplicating 6.9M events in the batch event pipeline.'],
  pandera: ['Testing', 'Schema checks on dataframes so bad rows stop before they move downstream.'],
  postgres: ['Data store', '9 tables, 11 enums, CHECK constraints, and partial indexes for the Event Update app on Supabase.'],
  sklearn: ['Model', 'The RandomForest behind the March Madness fan predictor, 67% accurate on 76K+ brackets.'],
  streamlit: ['App', 'The March Madness simulator: enter a ZIP code and a matchup, get the predicted pick.'],
  quarto: ['Reporting', 'The event-pipeline write-up for readers who will never open a notebook.'],
};
const invName = $('#inv-name');
const invType = $('#inv-type');
const invText = $('#inv-text');
const slots = $$('.slot');
function pick(btn) {
  const [type, text] = ITEMS[btn.dataset.item] || ['', ''];
  slots.forEach((s) => s.setAttribute('aria-pressed', String(s === btn)));
  invName.textContent = btn.textContent.trim();
  invType.textContent = type;
  invText.textContent = text;
}
slots.forEach((btn) => btn.addEventListener('click', () => { sfx.select(); pick(btn); }));
if (slots[0]) pick(slots[0]);

/* ---------- save point ---------- */
const toast = $('#toast');
const copyBtn = $('#copy-email');
copyBtn?.addEventListener('click', async () => {
  const email = $('#email');
  try {
    await navigator.clipboard.writeText(email.textContent.trim());
    toast.textContent = 'Email address copied';
    copyBtn.textContent = 'Copied';
    copyBtn.classList.add('is-done');
    sfx.save();
  } catch {
    const range = document.createRange();
    range.selectNodeContents(email);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    toast.textContent = 'Email address selected. Press Ctrl+C or Cmd+C to copy';
    copyBtn.textContent = 'Selected';
  }
  setTimeout(() => { toast.textContent = ''; copyBtn.textContent = 'Copy'; copyBtn.classList.remove('is-done'); }, 2600);
});

/* ---------- night sky behind the save point ---------- */
(function stars() {
  const save = $('.save');
  if (!save) return;
  const c = document.createElement('canvas');
  c.width = 320; c.height = 320;
  const ctx = c.getContext('2d');
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 150; i++) {
    const x = 1 + Math.floor(r() * 318), y = 1 + Math.floor(r() * 318);
    const bright = r();
    ctx.fillStyle = bright > 0.9 ? '#f6c453' : bright > 0.45 ? '#e8ecff' : '#8f96c8';
    ctx.fillRect(x, y, 1, 1);
    if (bright > 0.97) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  }
  save.style.setProperty('--stars', `url(${c.toDataURL()})`);
})();

/* ---------- misc ---------- */
const year = $('#year');
if (year) year.textContent = String(new Date().getFullYear());
initSky();
