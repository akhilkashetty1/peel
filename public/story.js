// The whole report in a few taps: one picture and a handful of words per screen.
import { h, picture, many, size, face, calm, filmAt } from './ui.js';
import { band } from './score.js';
import { ghost } from './ghost.js';

const later = (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); };
function countUp(el, to, ms = 1400, show = (v) => Math.round(v).toLocaleString('en')) {
  if (calm.matches) { el.textContent = show(to); return () => {}; }
  let raf; const t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / ms); el.textContent = show(to * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

function screens(r, guess, leave) {
  const total = r.weight.find((w) => w.type === 'total')?.bytes ?? 0, out = [];
  const add = (colour, title, art, enter) => out.push({ colour, title, art, enter });

  add('sun', `Let’s peel ${r.host}`, h('div', { class: `phone ${r.device}` }, picture(r.shot, `${r.host} on our visit`)));

  if (r.film.length && r.metrics.lcp != null) {
    const screen = h('div', { class: `phone ${r.device}` }), clock = h('b', { class: 'huge' }), foot = h('p', { class: 'after' });
    const rate = Math.max(1, r.metrics.lcp / 6000), until = Math.max(r.metrics.lcp, filmAt.main(r));
    add('sun', 'How long until you see it?', [screen, h('div', null, clock, foot)], () => {
      let raf; const t0 = performance.now(); foot.textContent = rate > 1.05 ? `Playing ${rate.toFixed(1)}× faster` : '';
      const step = (now) => {
        const t = calm.matches ? until : Math.min(until, (now - t0) * rate);
        clock.textContent = `${(Math.min(t, r.metrics.lcp) / 1000).toFixed(1)} s`;
        filmAt(screen, r.film, t);
        if (t < until) raf = requestAnimationFrame(step); else foot.replaceChildren(face(band(r.scores.performance)), r.metrics.lcp > 4000 ? 'Many people would have left.' : r.metrics.lcp > 2500 ? 'A bit of a wait.' : 'Nice and quick.');
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    });
  }

  const n = r.companies.length, num = h('b', { class: 'huge' }, '0');
  const swarm = h('div', { class: 'swarm', 'aria-hidden': 'true' }, r.companies.slice(0, 60).map((c, i) => h('i', { class: c.tracker ? 'tracker' : '', style: { '--a': `${i * 137.5}deg`, '--d': `${4.6 + 5.6 * Math.sqrt((i + 1) / Math.min(60, n))}rem`, '--w': `${i * 40}ms` } })), num);
  const said = guess == null ? '' : `You guessed ${guess === 60 ? '60+' : guess}. `;
  add('pink', n ? 'You visited one site. How many found out?' : 'Nobody else found out', [swarm, h('p', { class: 'after' }, said, n ? `${many(r.companies.filter((c) => c.tracker).length, 'is a tracker', 'are trackers')}.` : 'That’s rare. Lovely.')], () => countUp(num, n, 600 + Math.min(n, 60) * 40));

  if (r.cookies.length) {
    const c = h('b', { class: 'huge' }, '0'), long = r.cookies.filter((x) => x.days > 30).length;
    add('pink', 'They left you some cookies', [h('div', { class: 'rain', 'aria-hidden': 'true' }, r.cookies.slice(0, 70).map((_, i) => h('i', { class: 'bun measure', style: { left: `${(i % 9) * 10.2 + (Math.floor(i / 9) % 2) * 4 + (i * 7) % 3}%`, '--b': `${Math.floor(i / 9) * 30 + (i * 5) % 7}px`, '--w': `${i * 35}ms`, '--r': `${i * 47}deg` } }))), h('div', null, c, h('p', { class: 'after' }, long ? `${long} will still know you next month.` : 'All gone within a month.'))], () => countUp(c, r.cookies.length));
  }

  if (r.shot) {
    const lens = h('div', { class: `phone lens ${r.device}` }, picture(r.shot, ''), h('div', { class: 'blurred' }, picture(r.shot, '')));
    const at = (e) => { const b = lens.getBoundingClientRect(); lens.style.setProperty('--x', `${e.clientX - b.left}px`); lens.style.setProperty('--y', `${e.clientY - b.top}px`); };
    lens.addEventListener('pointermove', at); lens.addEventListener('pointerdown', at);
    add('sky', 'Now look through blurry eyes', [lens, h('p', { class: 'after' }, face(band(r.scores.accessibility)), 'Move the lens. Can you still read it?')]);
  }

  if (total) {
    const books = Math.max(1, Math.round(total / 540000));
    const pile = h('div', { class: 'books', 'aria-hidden': 'true' }, Array.from({ length: Math.min(books, 24) }, (_, i) => h('i', { style: { '--w': `${i * 70}ms`, '--l': `${(i * 37) % 26}px`, '--c': ['var(--red)', 'var(--blue)', 'var(--green)', 'var(--plum)'][i % 4] } })));
    const w = h('b', { class: 'huge' });
    add('sun', 'One page, this much luggage', [pile, h('div', null, w, h('p', { class: 'after' }, `That’s the text of about ${many(books, 'novel')}.`))], () => countUp(w, total, 1400, size));
  }

  add('snip', 'Robots never get annoyed', [ghost('huge-ghost'), h('div', { class: 'after' }, h('p', null, 'People do. Could you buy a kettle from a broken shop?'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'solid', onclick: () => leave('people') }, 'Try the broken shop')))]);

  const top = r.fixes.slice(0, 3);
  add('ink', top.length ? 'Start with these' : 'Nothing to fix!', [h('ol', { class: 'topfix' }, top.map((f) => h('li', null, f.title))), h('div', { class: 'row' }, h('button', { type: 'button', class: 'solid', onclick: () => leave('todo') }, 'Show me how'), h('button', { type: 'button', class: 'quiet', onclick: () => leave() }, 'Play with everything'))]);
  return out;
}

export function story(r, guess) {
  let i = -1, stop = () => {};
  const leave = (id) => { box.close(); if (id) document.getElementById(id)?.scrollIntoView(); };
  const all = screens(r, guess, leave);
  const bars = h('div', { class: 'ticks', 'aria-hidden': 'true' }, all.map(() => h('i')));
  const title = h('h2', { id: 'story-title', tabindex: '-1' }), art = h('div', { class: 'art' });
  const back = h('button', { type: 'button', class: 'quiet', onclick: () => go(i - 1) }, 'Back'), next = h('button', { type: 'button', class: 'solid', onclick: () => go(i + 1) }, 'Next');
  const box = h('dialog', { class: 'story', 'aria-labelledby': 'story-title' }, bars, h('button', { type: 'button', class: 'link skip', onclick: () => leave() }, 'Skip'), title, art, h('div', { class: 'row steer' }, back, next));
  function go(to) {
    if (to < 0 || to >= all.length) return;
    stop(); i = to;
    const x = all[i];
    box.dataset.colour = x.colour;
    [...bars.children].forEach((b, k) => b.classList.toggle('on', k <= i));
    title.textContent = x.title; art.replaceChildren(...[x.art].flat());
    back.hidden = i === 0; next.hidden = i === all.length - 1;
    // Restart the entrance animations, and wait a beat so the title is read first.
    art.classList.remove('go'); void art.offsetWidth; art.classList.add('go');
    let undo = () => {}; const cancel = later(() => { undo = x.enter?.() ?? undo; }, 250);
    stop = () => { cancel(); undo(); };
    title.focus({ preventScroll: true });
  }
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
  box.addEventListener('close', () => { stop(); box.remove(); });
  addEventListener('hashchange', () => box.open && box.close(), { once: true });
  document.body.append(box);
  box.showModal(); go(0);
}
