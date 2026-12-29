/* ProShine Solutions: scroll-driven 3D journey.
   - The hero stays on screen while scrolling moves the photo through three scenes.
   - Each service photo turns in from depth as its panel slides up.
   - Progress rail, top progress line and menu link timing.
   Only transform and opacity are changed, so the photo files are never touched.
   Visitors who ask for reduced motion, or press "Pause motion", get the page without it. */
(() => {
'use strict';
const root = document.documentElement;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const still = () => root.classList.contains('still');

/* menu links come in one after another */
$$('.nmain a').forEach((a, i) => a.style.setProperty('--k', i));

/* ---------- hero stage ---------- */
const stage = $('#stage'), hero = $('#hero'), fig = hero && hero.querySelector('.pop'),
  copy = hero && hero.querySelector('.copy'), note = hero && hero.querySelector('.note'), scenes = $$('#hero .scene');
/* photo path: [progress, x (% of width), y (px), scale, turn left/right (deg), tilt (deg)] */
const PATH = [[0, 0, 0, 1, 0, 0], [.34, -9, 12, 1.08, -15, 5], [.68, -6, -10, 1.03, 12, -4], [1, -2, 30, .88, 20, 8]];
const SMALL = [[0, 0, 0, 1, 0, 0], [.34, 0, -8, 1.06, -9, 4], [.68, 0, -16, 1.03, 8, -3], [1, 0, -4, .94, 12, 6]];
/* each scene: [fade in from, fully in, fade out from, gone] */
const WIN = [[.24, .36, .56, .66], [.6, .72, 1.01, 1.02]];
let on = false, travel = 1, wide = true;

function at(path, p) {
  let i = 1; while (i < path.length - 1 && p > path[i][0]) i++;
  const a = path[i - 1], b = path[i], t = ease(clamp((p - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => lerp(v, b[k], t));
}
function layout() {
  if (!stage) return;
  wide = innerWidth > 900 && innerWidth / innerHeight > 1;
  root.classList.remove('stage-on'); stage.style.height = '';
  const fits = hero.offsetHeight <= innerHeight - 10;
  on = !still() && fits && innerHeight >= 600;
  root.classList.toggle('stage-on', on);
  if (!on) { clear(); return; }
  travel = innerHeight * (wide ? 2.1 : 1.5);
  stage.style.height = (hero.offsetHeight + 20 + travel) + 'px';
}
function clear() {
  [fig, copy, note, ...scenes].forEach(el => { if (el) { el.style.transform = ''; el.style.opacity = ''; el.style.visibility = ''; } });
}
function heroFrame() {
  if (!on) return;
  const p = clamp(-stage.getBoundingClientRect().top / travel);
  const [, x, y, s, ry, rx] = at(wide ? PATH : SMALL, p);
  fig.style.transform = `perspective(1400px) translate3d(${(x * fig.offsetWidth / 100).toFixed(1)}px,${y.toFixed(1)}px,0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(4)})`;
  const out = ease(clamp((p - .06) / .22));
  copy.style.opacity = (1 - out).toFixed(3);
  copy.style.transform = `translate3d(0,${(-70 * out).toFixed(1)}px,0)`;
  copy.style.visibility = out > .98 ? 'hidden' : '';
  if (note) { note.style.opacity = (1 - ease(clamp((p - .02) / .16))).toFixed(3); }
  scenes.forEach((el, i) => {
    const [a, b, c, d] = WIN[i] || WIN[WIN.length - 1];
    const k = p < b ? ease(clamp((p - a) / (b - a))) : 1 - ease(clamp((p - c) / (d - c)));
    const dy = p < b ? (1 - k) * 60 : -(1 - k) * 60;
    el.style.opacity = k.toFixed(3);
    el.style.transform = wide ? `translate3d(0,calc(-50% + ${dy.toFixed(1)}px),0)` : `translate3d(0,${dy.toFixed(1)}px,0)`;
    el.setAttribute('aria-hidden', k < .5 ? 'true' : 'false');
  });
}

/* ---------- service panels: photo turns in from depth ---------- */
const panels = $$('.panel').map((el, i) => ({ el, fig: el.querySelector('.pop'), copy: el.querySelector('.copy'), side: el.matches('.sofa,.garden') ? -1 : 1, last: -1 }));
function panelFrame() {
  for (const P of panels) {
    const r = P.el.getBoundingClientRect();
    if (r.top > innerHeight * 1.05 || r.bottom < 0) continue;
    const e = still() ? 1 : ease(clamp(1 - (r.top - 10) / (innerHeight * .9)));
    if (Math.abs(e - P.last) < .001) continue; P.last = e;
    const u = 1 - e;
    if (P.fig) P.fig.style.transform = u ? `perspective(1400px) translate3d(${(P.side * u * 90).toFixed(1)}px,${(u * 110).toFixed(1)}px,${(-u * 260).toFixed(1)}px) rotateY(${(P.side * u * 32).toFixed(2)}deg) rotateX(${(u * 12).toFixed(2)}deg)` : '';
    if (P.copy) { P.copy.style.transform = u ? `translate3d(0,${(u * 70).toFixed(1)}px,0)` : ''; P.copy.style.opacity = u ? (1 - u * .75).toFixed(3) : ''; }
  }
}

/* ---------- progress rail and top line ---------- */
const fill = $('.prog i'), rail = $('.rail'), dots = $$('.rail a'), marks = dots.map(a => $(a.hash));
function progress() {
  const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? clamp(scrollY / max) : 0;
  if (fill) fill.style.transform = `scaleX(${p.toFixed(4)})`;
  if (rail) rail.style.setProperty('--p', p.toFixed(4));
  let cur = 0; marks.forEach((m, i) => { if (m && m.getBoundingClientRect().top < innerHeight * .5) cur = i; });
  dots.forEach((a, i) => a.toggleAttribute('aria-current', i === cur));
}

/* ---------- loop: only runs while scrolling ---------- */
let raf = 0;
const frame = () => { raf = 0; heroFrame(); panelFrame(); progress(); };
const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
addEventListener('scroll', ask, { passive: true });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); panels.forEach(P => P.last = -1); ask(); }, 120); });
addEventListener('proshine-motion', () => { layout(); panels.forEach(P => P.last = -1); if (still()) panels.forEach(P => { if (P.fig) P.fig.style.transform = ''; if (P.copy) { P.copy.style.transform = ''; P.copy.style.opacity = ''; } }); ask(); });
addEventListener('load', () => { layout(); ask(); });
layout(); frame();

/* "Start again": back to the first scene */
$$('[data-again]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); }));
})();
