// Datsnip's little ghost. Datsnip is made by the people behind Peel, and it lends us its logo as a guide.
import { h, s } from './ui.js';

export const datsnip = (where, path = '/') => `https://datsnip.com${path}?ref=peel-${where}`;
export const outside = (href, cls, ...kids) => h('a', { href, class: cls, target: '_blank', rel: 'noopener' }, kids);

export function ghost(cls = '') {
  return s('svg', { class: `ghost ${cls}`, viewBox: '28 32 200 196', 'aria-hidden': 'true' },
    s('path', { d: 'M72 100A56 56 0 0 1 184 100C200 104 216 112 216 124S200 140 184 140V176C184 184 172 188 160 188C152 204 140 214 128 216C116 214 104 204 96 188C84 188 72 184 72 176V140C56 140 40 136 40 124S56 104 72 100Z', fill: 'currentColor' }),
    s('g', { class: 'eyes' }, s('ellipse', { cx: 110, cy: 94, rx: 8, ry: 13 }), s('ellipse', { cx: 146, cy: 94, rx: 8, ry: 13 })));
}
// Every ghost on the page watches the pointer.
addEventListener('pointermove', (e) => {
  for (const g of document.querySelectorAll('.ghost:not(.still)')) {
    const b = g.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / 120);
    g.style.setProperty('--ex', `${(x / d) * 14 * k}px`); g.style.setProperty('--ey', `${(y / d) * 11 * k}px`);
  }
}, { passive: true });

export const madeBy = (where) => outside(datsnip(where), 'madeby', h('span', null, 'by'), ghost('still'), h('b', null, 'Datsnip'));

const FACTS = [
  'Websites have been handing out cookies since 1994.',
  'Private browsing hides your history from people who share your device. The websites still see you.',
  'A page feels quick when its main thing shows up within 2.5 seconds.',
  'Tapping a dead button again and again has a name: a rage click.',
  'A picture can weigh more than every word on the page put together.',
  'Most sites can tell your rough location just from your internet address.',
  'A tracker can be a picture one pixel wide.',
];
/** Something to do while a scan runs: tap the ghost, learn a thing. */
export function companion() {
  let i = -1;
  const bubble = h('p', { class: 'bubble', role: 'status' }, 'This takes a minute. Tap me for a secret.');
  const b = h('button', { type: 'button', class: 'boo', 'aria-label': 'Tell me a web secret', onclick: () => {
    i = (i + 1) % FACTS.length; bubble.textContent = FACTS[i];
    b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop');
  } }, ghost());
  return h('div', { class: 'companion' }, b, bubble);
}
