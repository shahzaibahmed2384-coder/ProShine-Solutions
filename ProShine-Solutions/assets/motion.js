/* ProShine Solutions: live water, steam and shine on real photos.
   Each <figure class="pop" data-scene="..."> keeps its photo file untouched.
   The subject is drawn again above the frame edge on its own layer, and the
   shadow, light and spray sit at other depths, so it stands out in 3D. */
(() => {
'use strict';
const root = document.documentElement, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

/* All numbers are pixels of the original photo. cut = where the frame starts; shape = outline of the subject. */
const SCENES = {
  worker: { w: 932, h: 552, cut: 104, shape: [[116,139],[118,120],[121,98],[128,76],[142,58],[162,46],[186,41],[208,44],[226,53],[240,68],[249,86],[254,104],[270,107],[283,112],[268,116],[252,118],[258,140],[264,160],[258,172],[256,192],[250,212],[238,219],[222,217],[212,232],[235,246],[268,252],[300,290],[345,294],[380,305],[430,322],[462,328],[520,333],[545,345],[690,268],[835,205],[842,184],[930,183],[932,218],[880,214],[720,270],[690,292],[555,362],[520,390],[480,385],[440,405],[240,490],[215,502],[228,552],[0,552],[0,262],[40,230],[75,222],[120,205],[138,190],[145,168],[130,158]] },
  panel: { w: 800, h: 500, cut: 0 },
  garden: { w: 1000, h: 667, cut: 108, front: 1, shape: [[610,108],[609,92],[609,84],[611,77],[612,70],[616,65],[623,62],[628,61],[634,57],[641,55],[646,53.5],[654,55],[662,59],[669,65],[674,73],[677,82],[678,89],[687,93],[694,97],[697,101],[695,105],[690,107],[684,108],[682,118],[675,126],[650,130],[620,128],[612,116]] },
  factory: { w: 1920, h: 1080, cut: 0 },
  sofa: { w: 1280, h: 800, cut: 100, front: 1, shape: [[527,106],[528,96],[531,83],[537,69],[545,56],[551,46],[559,36],[570,26],[583,19],[595,16],[608,15],[621,17],[634,19],[647,21],[660,25],[672,32],[681,41],[688,52],[694,67],[700,85],[705,100],[707,115],[700,146],[672,150],[650,180],[640,205],[645,250],[646,310],[650,370],[645,465],[560,480],[440,460],[380,420],[250,400],[208,350],[215,315],[240,270],[300,180],[350,128],[400,110],[460,103]] },
  car: { w: 678, h: 423, cut: 84, front: 1, shape: [[0,84],[11,78],[22,72.5],[45,64.5],[67,59],[90,56],[121,53.7],[157,52.8],[188,53.7],[224,56.8],[250,60],[262,60.5],[284,62],[300,69],[312,90],[320,126],[300,140],[150,140],[0,140]] }
};

const ctxOf = c => c.getContext('2d');
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* soft puff, reused for steam and mist */
const puff = make(128, 128); {
  const g = ctxOf(puff), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(.45, 'rgba(255,255,255,.17)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
}
/* one drop of water: dark upper rim, bright lower edge, small highlight */
const drop = make(48, 64); {
  const g = ctxOf(drop); g.translate(24, 34); g.scale(1, 1.22);
  const b = g.createLinearGradient(0, -20, 0, 20);
  b.addColorStop(0, 'rgba(18,30,46,.5)'); b.addColorStop(.5, 'rgba(150,180,205,.2)'); b.addColorStop(1, 'rgba(255,255,255,.75)');
  g.fillStyle = b; g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(-6, -8, 4.5, 3, -.6, 0, TAU); g.fill();
}
const soft = (g, x, y, r, a) => { g.globalAlpha = a; g.drawImage(puff, x - r, y - r, r * 2, r * 2); };

/* beads that slide down the glass, stop, and slide again */
function water(area, n, lean, size) {
  const D = Array.from({ length: n }, () => born({}, true));
  function born(d, any) {
    const [x0, y0, x1, y1] = area; d.x = rnd(x0, x1); d.y = any ? rnd(y0, y1) : y0 + rnd(0, 30);
    d.r = rnd(.35, 1) ** 2 * size; d.v = 0; d.wait = rnd(0, 3); d.age = 0; d.trail = []; return d;
  }
  return (g, dt) => {
    for (const d of D) {
      d.age += dt; d.wait -= dt;
      if (d.wait < 0) { d.v += (d.r * 26 - d.v) * dt * 2; if (Math.random() < dt * .7) { d.wait = rnd(.2, 1.6); d.v = 0; } }
      else d.v *= .9;
      d.y += d.v * dt; d.x += d.v * dt * lean + Math.sin(d.y * .07 + d.r) * d.v * dt * .12;
      if (d.v > 8) d.trail.push(d.x, d.y); if (d.trail.length > 44 || (d.v < 8 && d.trail.length)) d.trail.splice(0, 2);
      if (d.y > area[3] + 20) born(d);
      const a = Math.min(1, d.age * 2);
      if (d.trail.length > 4) {
        g.globalAlpha = .34 * a; g.strokeStyle = '#fff'; g.lineWidth = d.r * .9; g.lineCap = 'round'; g.beginPath();
        g.moveTo(d.trail[0], d.trail[1]); for (let i = 2; i < d.trail.length; i += 2) g.lineTo(d.trail[i], d.trail[i + 1]); g.stroke();
      }
      const s = Math.min(1.5, 1 + d.v * .004); g.globalAlpha = .9 * a;
      g.drawImage(drop, d.x - d.r, d.y - d.r * 1.3 * s, d.r * 2, d.r * 2.6 * s);
    }
  };
}
/* light travelling over the glass */
function glint(s, every) {
  let t = every * .55;
  return (g, dt) => {
    t = (t + dt) % every; const p = t / 2.4; if (p > 1) return;
    const x = -s.w * .4 + p * s.w * 1.8, G = g.createLinearGradient(x, 0, x + s.w * .3, s.h * .22);
    G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(.5, 'rgba(255,255,255,.42)'); G.addColorStop(.56, 'rgba(255,255,255,.12)'); G.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = Math.sin(p * Math.PI); g.fillStyle = G; g.fillRect(0, s.cut, s.w, s.h - s.cut);
  };
}
/* puffs: born at a point, drift, grow, fade */
function cloud(n, spawn) {
  const P = Array.from({ length: n }, () => { const p = spawn({}); p.t = rnd(0, p.life); return p; });
  return (g, dt) => { for (const p of P) {
    p.t += dt; if (p.t > p.life) { spawn(p); p.t = 0; }
    const k = p.t / p.life, e = 1 - (1 - k) ** 2;
    soft(g, p.x + p.vx * e + Math.sin(p.t * 1.6 + p.s) * p.sway * k, p.y + p.vy * e, p.r * (1 + p.grow * k), p.a * Math.sin(Math.PI * Math.min(1, k * 1.02 + .02)));
  } };
}
/* pressure washer: fine streaks from the nozzle, mist and splashes where they land */
function jet(nx, ny, tx, ty, spread) {
  const L = Array.from({ length: 260 }, () => ({ k: Math.random(), o: rnd(-1, 1), v: rnd(2.2, 3.6), a: rnd(.25, .8), w: rnd(.6, 1.9) }));
  const S = Array.from({ length: 46 }, () => ({ t: 9 }));
  const dx = tx - nx, dy = ty - ny, len = Math.hypot(dx, dy), px = -dy / len, py = dx / len;
  const mist = cloud(26, p => Object.assign(p, { x: tx + rnd(-26, 26), y: ty + rnd(-40, 40), vx: rnd(-70, 60), vy: rnd(-70, 12), r: rnd(16, 34), grow: 1.7, life: rnd(1.1, 2.3), a: .95, s: rnd(0, 6), sway: 5 }));
  return (g, dt, T) => {
    mist(g, dt); const wob = Math.sin(T * 1.3) * 7; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (const l of L) {
      l.k += l.v * dt; if (l.k > 1) { l.k = 0; l.o = rnd(-1, 1); }
      const q = Math.min(1, l.k + .07), f = k => { const s = l.o * spread * k + wob * k; return [nx + dx * k + px * s, ny + dy * k + py * s + k * k * 6]; };
      const [ax, ay] = f(l.k), [bx, by] = f(q); g.globalAlpha = l.a * (1 - l.k * .45); g.lineWidth = l.w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.fillStyle = '#fff';
    for (const s of S) {
      s.t += dt; if (s.t > s.life || !s.life) { s.t = 0; s.life = rnd(.35, .8); s.x = tx + rnd(-20, 20); s.y = ty + rnd(-34, 34); s.vx = rnd(-120, 70); s.vy = rnd(-130, 10); s.r = rnd(.5, 1.5); }
      g.globalAlpha = .85 * (1 - s.t / s.life); g.beginPath(); g.arc(s.x + s.vx * s.t, s.y + s.vy * s.t + 190 * s.t * s.t, s.r, 0, TAU); g.fill();
    }
  };
}
const steam = (x, y, n, r) => cloud(n, p => Object.assign(p, { x: x + rnd(-34, 34), y: y + rnd(-10, 12), vx: rnd(-70, 150), vy: rnd(-380, -150), r: rnd(r * .5, r), grow: 2.2, life: rnd(2.6, 5), a: .8, s: rnd(0, 6), sway: 26 }));
/* dry leaves pushed along by the blower: lift, tumble, land */
function leaves(x, y, n) {
  const C = ['#8a5a2b', '#a8662c', '#6f4a26', '#b98442', '#7d6a35'];
  const born = l => Object.assign(l, { t: 0, life: rnd(1.1, 2.4), x: x - rnd(0, 110), y: y + rnd(5, 55), vx: rnd(-330, -120), vy: rnd(-190, -30), r: rnd(2.6, 5.4), a: rnd(0, TAU), spin: rnd(-7, 7), f: rnd(4, 9), c: C[Math.random() * C.length | 0] });
  const L = Array.from({ length: n }, () => { const l = born({}); l.t = rnd(0, l.life); return l; });
  return (g, dt) => { for (const l of L) {
    l.t += dt; if (l.t > l.life) born(l);
    const k = l.t / l.life, px = l.x + l.vx * l.t * (1 - k * .3), py = Math.min(l.y + 60, l.y + l.vy * l.t + 130 * l.t * l.t);
    g.save(); g.translate(px, py); g.rotate(l.a + l.spin * l.t); g.scale(1, .25 + .75 * Math.abs(Math.cos(l.f * l.t)));
    g.globalAlpha = Math.min(1, k * 8, (1 - k) * 4); g.fillStyle = l.c;
    g.beginPath(); g.moveTo(-l.r * 1.5, 0); g.quadraticCurveTo(-l.r * .2, -l.r * 1.1, l.r * 1.5, 0); g.quadraticCurveTo(-l.r * .2, l.r * 1.1, -l.r * 1.5, 0); g.fill();
    g.strokeStyle = 'rgba(40,22,8,.55)'; g.lineWidth = .5; g.beginPath(); g.moveTo(-l.r * 1.7, 0); g.lineTo(l.r * 1.3, 0); g.stroke(); g.restore();
  } };
}
function motes(n, x0, y0, x1, y1) {
  const M = Array.from({ length: n }, () => ({ x: rnd(x0, x1), y: rnd(y0, y1), s: rnd(0, 6), r: rnd(1.4, 4) }));
  return (g, dt, T) => { for (const m of M) { m.y -= dt * 7; if (m.y < y0) m.y = y1; soft(g, m.x + Math.sin(T * .5 + m.s) * 18, m.y, m.r * 2, .5 + .5 * Math.sin(T + m.s)); } };
}
const EFFECTS = {
  worker: s => [water([300, 110, 932, 540], 78, -.2, 8), glint(s, 6), cloud(9, p => Object.assign(p, { x: rnd(850, 930), y: rnd(205, 235), vx: rnd(-60, 10), vy: rnd(10, 60), r: rnd(14, 28), grow: 1.4, life: rnd(1, 2), a: .4, s: rnd(0, 6), sway: 6 }))],
  panel: s => [water([20, 10, 780, 490], 84, -.2, 7.5), glint(s, 5)],
  garden: () => [cloud(12, p => Object.assign(p, { x: rnd(300, 395), y: rnd(545, 600), vx: rnd(-280, -120), vy: rnd(-60, 10), r: rnd(16, 34), grow: 2, life: rnd(1.2, 2.6), a: .42, s: rnd(0, 6), sway: 8 })), leaves(400, 550, 44)],
  factory: s => [glint(s, 5), cloud(7, p => Object.assign(p, { x: rnd(-200, 1700), y: rnd(100, 1100), vx: rnd(260, 520), vy: rnd(-60, 10), r: rnd(150, 300), grow: .6, life: rnd(7, 13), a: .38, s: rnd(0, 6), sway: 20 }))],
  sofa: () => [motes(34, 700, 60, 1240, 520), steam(700, 725, 54, 66)],
  car: () => [jet(337, 134, 196, 236, 38), water([20, 120, 190, 200], 7, -.1, 2)]
};

/* smooth outline through the points */
function trace(g, P) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = P.length; let m = mid(P[n - 1], P[0]);
  g.beginPath(); g.moveTo(...m); for (let i = 0; i < n; i++) { m = mid(P[i], P[(i + 1) % n]); g.quadraticCurveTo(...P[i], ...m); } g.closePath();
}

const pops = [];
function build(fig) {
  const s = SCENES[fig.dataset.scene], img = fig.querySelector('img'); if (!s || !img.naturalWidth) return;
  const body = document.createElement('div'); body.className = 'body'; const frame = document.createElement('div'); frame.className = 'frame';
  const shade = document.createElement('div'), glare = document.createElement('div'); shade.className = 'shade'; glare.className = 'glare';
  const cut = s.cut / s.h * 100; frame.style.top = shade.style.top = cut + '%'; fig.style.aspectRatio = s.w + '/' + s.h;
  img.replaceWith(body); frame.append(img, glare); body.append(shade, frame);
  const fx = make(1, 1); fx.className = 'fx'; if (!s.front) fx.style.clipPath = `inset(${cut}% 0 0 0 round 26px)`;
  let out = null;
  if (s.shape) { out = make(s.w * 2, s.h * 2); out.className = 'out'; const g = ctxOf(out); g.imageSmoothingQuality = 'high'; g.scale(2, 2); trace(g, s.shape); g.clip(); g.drawImage(img, 0, 0, s.w, s.h); }
  s.front ? body.append(...(out ? [out] : []), fx) : body.append(fx, ...(out ? [out] : []));
  if (out) out.style.transform = lift(24); fx.style.transform = lift(s.front ? 40 : 10);
  fig.classList.add('on');
  const p = { fig, s, body, fx, img, shade, glare, out, sy: 0, vy: 0, g: ctxOf(fx), run: EFFECTS[fig.dataset.scene](s), seen: false, T: rnd(0, 5), mx: 0, my: 0, tx: 0, ty: 0 };
  const size = () => { const w = fig.clientWidth, k = Math.min(devicePixelRatio || 1, 1.5); fx.width = Math.max(1, w * k); fx.height = Math.max(1, w * s.h / s.w * k); p.k = fx.width / s.w; };
  new ResizeObserver(() => { size(); if (still()) paint(p, .016); }).observe(fig); size();
  new IntersectionObserver(e => { p.seen = e[e.length - 1].isIntersecting; wake(); }).observe(fig);
  const zone = fig.closest('section, .panel') || fig;
  for (let n = fig.closest(".panel"); n && (n = n.nextElementSibling);) if (n.matches(".panel")) { p.next = n; break; }
  zone.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = fig.getBoundingClientRect(); p.mx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); p.my = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)); });
  zone.addEventListener('pointerleave', () => { p.mx = p.my = 0; });
  pops.push(p); paint(p, .016);
}
function paint(p, dt) {
  const g = p.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, p.fx.width, p.fx.height); g.setTransform(p.k, 0, 0, p.k, 0, 0);
  for (const f of p.run) f(g, dt, p.T); g.globalAlpha = 1;
}

/* a panel leans back and darkens while the next one slides over it */
const PER = 1300, stack = [...document.querySelectorAll('.panel')].map((el, i, a) => ({ el, next: a[i + 1], k: -1 }));
function recede(reset) {
  for (const s of stack) {
    if (!s.next) continue;
    const top = s.next.offsetTop - s.el.offsetTop, H = s.el.offsetHeight, k = reset || getComputedStyle(s.el).position !== 'sticky' ? 0 : Math.max(0, Math.min(1, 1 - top / H));
    if (Math.abs(k - s.k) < .002) continue; s.k = k;
    s.el.style.transform = k ? `perspective(1600px) rotateX(${(-k * 7).toFixed(2)}deg) scale(${(1 - k * .07).toFixed(4)})` : '';
    s.el.style.setProperty('--dim', (k * .55).toFixed(3));
  }
}
/* lifts a layer towards the viewer without changing its size at rest */
const lift = z => `translateZ(${z}px) scale(${((PER - z) / PER).toFixed(4)})`;
const still = () => root.classList.contains('still');
let raf = 0, last = 0;
function loop(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let any = false;
  for (const p of pops) if (p.seen) {
    any = true; if (p.next && p.next.getBoundingClientRect().top <= p.fig.getBoundingClientRect().top) continue; /* covered by the next panel */
    p.T += dt; paint(p, dt);
    p.tx += (p.mx - p.tx) * Math.min(1, dt * 4); p.ty += (p.my - p.ty) * Math.min(1, dt * 4);
    const r = p.fig.getBoundingClientRect(), v = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    const vel = Math.max(-1, Math.min(1, (r.top - p.sy) / 40)); p.sy = r.top; p.vy += (vel - p.vy) * Math.min(1, dt * 5);
    const lean = Math.max(-1, Math.min(1, v)), rx = -p.ty * 8 + lean * 15 + p.vy * 5, ry = p.tx * 13 + Math.sin(p.T * .55) * 3.6;
    p.body.style.transform = `perspective(${PER}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(${(Math.sin(p.T * .8) * 6).toFixed(1)}px)`;
    p.shade.style.transform = `translateZ(-70px) translate(${(-ry * 1.6).toFixed(1)}px,${(34 + rx * 1.2).toFixed(1)}px)`;
    p.glare.style.transform = `translate(${(ry * 3.2).toFixed(1)}%,${(-rx * 2.4).toFixed(1)}%)`;
    if (!p.s.shape) p.img.style.transform = `scale(1.09) translate(${(-ry * .22).toFixed(2)}%,${(rx * .16).toFixed(2)}%)`;
  }
  recede(still()); if (any && !still() && !document.hidden) raf = requestAnimationFrame(loop);
}
const wake = () => { if (!raf && !still() && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
document.addEventListener('visibilitychange', wake);
addEventListener('proshine-motion', () => { if (still()) recede(true); wake(); });

document.querySelectorAll('figure.pop').forEach(f => { const i = f.querySelector('img'); i.complete && i.naturalWidth ? build(f) : i.addEventListener('load', () => build(f), { once: true }); });
})();
