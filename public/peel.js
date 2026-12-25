// A page whose corner you can pull back. The fold is the line halfway between the corner and your finger.
import { h, s, calm } from './ui.js';

function halfPlane(poly, m, n, keep) {
  const side = ([x, y]) => ((x - m[0]) * n[0] + (y - m[1]) * n[1]) * keep;
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = side(p), b = side(q);
    if (a <= 0) out.push(p);
    if (a < 0 !== b < 0 && a !== b) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}
let uid = 0;
export function peelable(front, under, { label = 'Peel it back', open = [-0.3, 0.04] } = {}) {
  const id = `fold${uid++}`;
  const flap = s('polygon', { fill: `url(#${id})` });
  const g = s('linearGradient', { id, gradientUnits: 'userSpaceOnUse' },
    s('stop', { offset: '0', 'stop-color': '#c9d2e4' }), s('stop', { offset: '.18', 'stop-color': '#ffffff' }), s('stop', { offset: '1', 'stop-color': '#e4e9f4' }));
  const sheet = h('div', { class: 'peel-front' }, front);
  const box = h('div', { class: 'peel' }, h('div', { class: 'peel-under' }, under), sheet, s('svg', { class: 'peel-flap', 'aria-hidden': 'true' }, s('defs', null, g), flap));
  const button = h('button', { type: 'button', class: 'quiet', 'aria-expanded': 'false', onclick: () => go(!opened) }, label);
  let W = 0, H = 0, at = null, goal = null, opened = false, raf = 0, drag = null;

  const rest = () => [W - 46, H - 40];
  function draw() {
    const [px, py] = [Math.min(at[0], W - 4), Math.min(at[1], H - 4)];
    const n = [W - px, H - py], m = [(W + px) / 2, (H + py) / 2], len = n[0] ** 2 + n[1] ** 2;
    const rect = [[0, 0], [W, 0], [W, H], [0, H]];
    sheet.style.clipPath = `polygon(${halfPlane(rect, m, n, 1).map((p) => p.map((v) => v.toFixed(1) + 'px').join(' ')).join(',')})`;
    const mirrored = halfPlane(rect, m, n, -1).map(([x, y]) => { const d = (2 * ((x - m[0]) * n[0] + (y - m[1]) * n[1])) / len; return [x - d * n[0], y - d * n[1]]; });
    flap.setAttribute('points', mirrored.map((p) => p.map((v) => v.toFixed(1)).join()).join(' '));
    for (const [k, v] of Object.entries({ x1: m[0], y1: m[1], x2: px, y2: py })) g.setAttribute(k, v);
  }
  function tick() {
    if (!at) { raf = 0; return; } // the pointer can arrive before the box has a size
    const k = calm.matches ? 1 : drag ? 0.45 : 0.13;
    at = at.map((v, i) => v + (goal[i] - v) * k);
    draw();
    raf = Math.hypot(goal[0] - at[0], goal[1] - at[1]) > 0.4 ? requestAnimationFrame(tick) : 0;
  }
  const move = (to) => { goal = to; if (!raf) raf = requestAnimationFrame(tick); };
  function go(yes) {
    opened = yes;
    button.setAttribute('aria-expanded', String(yes));
    button.textContent = yes ? 'Put it back' : label;
    move(yes ? [W * open[0], H * open[1]] : rest());
  }
  new ResizeObserver(() => {
    if (!box.clientWidth || (box.clientWidth === W && box.clientHeight === H)) return;
    const first = !at;
    W = box.clientWidth; H = box.clientHeight;
    at = first ? [W - 5, H - 5] : opened ? [W * open[0], H * open[1]] : rest();
    draw();
    if (first) move(rest());
  }).observe(box);

  const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', (e) => { if (e.button) return; drag = local(e); drag.moved = false; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (!drag) { if (!opened && e.pointerType === 'mouse') move([W - 46 - (p[0] / W) * 40, H - 40 - (p[1] / H) * 40]); return; }
    if (Math.hypot(p[0] - drag[0], p[1] - drag[1]) > 6) drag.moved = true;
    if (drag.moved) move([Math.max(-W * 0.5, p[0]), Math.max(-H * 0.2, p[1])]);
  });
  const end = (e) => { if (!drag) return; const { moved } = drag; drag = null; go(moved ? local(e)[0] < W * 0.55 || local(e)[1] < H * 0.6 : !opened); };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', () => { drag = null; go(opened); });
  box.addEventListener('pointerleave', () => { if (!drag && !opened && at) move(rest()); });
  return { box, button, go };
}
