// Two real page loads, side by side, on the same slowed-down connection.
import { h, size, secs, filmAt, tell } from './ui.js';

export function race(a, b, home) {
  const pair = [a, b], timers = pair.map((r) => r.metrics.lcp ?? Infinity);
  const names = a.host === b.host ? [`${a.host} (first)`, `${b.host} (second)`] : [a.host, b.host];
  const lanes = pair.map((r, i) => ({ screen: h('div', { class: `phone ${r.device}` }), clock: h('b', { class: 'clock' }, '0.0 s'), flag: h('span', { class: 'flag', hidden: true }, 'Winner'), name: names[i] }));
  const best = Math.min(...timers), draw = Math.abs(timers[0] - timers[1]) < 100, finish = Math.max(...pair.map((r) => Math.max(r.metrics.lcp ?? 0, filmAt.main(r))));
  const result = h('p', { class: 'lead', role: 'status' });
  let raf = 0, rate = 1;
  const go = h('button', { type: 'button', class: 'solid', onclick: () => {
    cancelAnimationFrame(raf); let t = 0, last = performance.now(); result.textContent = ''; lanes.forEach((l) => { l.flag.hidden = true; });
    rate = Math.max(1, finish / 10000);
    const step = (now) => {
      t = Math.min(finish, t + (now - last) * rate); last = now;
      lanes.forEach((l, i) => { filmAt(l.screen, pair[i].film, t); l.clock.textContent = timers[i] === Infinity ? 'No time' : `${(Math.min(t, timers[i]) / 1000).toFixed(1)} s`; if (!draw && t >= timers[i] && timers[i] === best) l.flag.hidden = false; });
      if (t < finish && go.isConnected) raf = requestAnimationFrame(step);
      else { result.textContent = draw ? 'Too close to call.' : timers.includes(Infinity) ? 'One of them couldn’t be timed.' : `${names[timers.indexOf(best)]} wins by ${secs(Math.abs(timers[0] - timers[1]))}.`; tell(result.textContent); go.textContent = 'Race again'; }
    };
    raf = requestAnimationFrame(step);
  } }, 'Start the race');
  pair.forEach((r, i) => filmAt(lanes[i].screen, r.film, 0));
  const bytes = (r) => r.weight.find((w) => w.type === 'total')?.bytes ?? null;
  const rows = [['Speed score', (r) => r.scores.performance, String, true], ['Works for everyone', (r) => r.scores.accessibility, String, true], ['Main thing appears', (r) => r.metrics.lcp, secs], ['Luggage', bytes, size], ['Other companies', (r) => r.companies.length, String], ['Cookies', (r) => r.cookies.length, String]];
  return h('main', { class: 'racing' }, h('header', null, home, h('div', { class: 'row' }, pair.map((r, i) => h('a', { class: 'quiet', href: `#/report/${r.id}` }, `Open ${names[i]}`)))),
    h('h1', null, 'Which one would you wait for?'),
    h('div', { class: 'lanes' }, lanes.map((l) => h('div', null, h('h2', null, l.name), l.screen, l.clock, l.flag))), h('div', { class: 'row mid' }, go), result,
    h('div', { class: 'versus' }, rows.map(([t, get, show, high]) => {
      const v = pair.map(get), top = Math.max(1, ...v.map((x) => x ?? 0)), win = v.includes(null) || show(v[0]) === show(v[1]) ? -1 : (v[0] > v[1]) === Boolean(high) ? 0 : 1;
      return h('div', null, h('h3', null, t), v.map((x, i) => h('div', { class: win === i ? 'duel win' : 'duel' }, h('span', null, names[i]), h('i', { style: { width: `${((x ?? 0) / top) * 100}%` } }), h('b', null, x == null ? '–' : show(x)))));
    })), h('p', { class: 'small' }, 'One visit each. Close results can flip if you run it again.'));
}
