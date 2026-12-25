import { h, say, picture, secs, size, choices, exhibit, calm, tell, filmAt } from '../ui.js';
import { CURVES, WEIGHTS, metricScore, totalScore, band } from '../score.js';

export function speedRoom(r, rival) {
  return h('section', { id: 'speed', class: 'room sun' }, h('h2', null, 'How long do people wait?'),
    replay(r), rivals(r, rival), frozen(r), jumpy(r), mixer(r), weight(r));
}

/* ---------- replay: tap when it feels ready ---------- */
function replay(r) {
  const m = r.metrics, film = r.film;
  if (!film.length) return exhibit('Watch it load', h('p', null, 'We couldn’t record this page loading.'), null);
  const end = Math.max(film.at(-1).t, m.lcp ?? 0, m.fcp ?? 0) * 1.05;
  const frame = h('div', { class: `phone ${r.device}` });
  const clock = h('output', { class: 'clock' }, '0.0 s');
  const result = h('p', { class: 'result', role: 'status' });
  const pin = h('span', { class: 'pin you', hidden: true }, h('i', null, 'You'));
  const slide = h('input', { type: 'range', min: 0, max: Math.round(end), value: 0, 'aria-label': 'Moment in the page load', oninput: () => { halt(); at(Number(slide.value)); } });
  const imgs = film.map((f) => picture(f.data, ''));
  let raf = 0, rate = 1, current = null;
  const at = (t) => {
    const i = film.findLastIndex((f) => f.t <= t);
    if (i !== current) { current = i; frame.replaceChildren(i < 0 ? h('div', { class: 'blank' }) : imgs[i]); }
    slide.value = t; slide.setAttribute('aria-valuetext', secs(t));
    clock.textContent = `${(t / 1000).toFixed(1)} s`;
  };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; go.textContent = 'Play'; };
  const play = () => {
    if (raf) return ready();
    let last = performance.now(), t = 0;
    pin.hidden = true; result.textContent = '';
    at(0); go.textContent = 'It’s ready!';
    const step = (now) => { t += (now - last) * rate; last = now; at(Math.min(t, end)); if (t < end) raf = requestAnimationFrame(step); else { halt(); result.textContent = 'That was the whole load. Play it again and tap when it feels ready.'; } };
    raf = requestAnimationFrame(step);
  };
  const ready = () => {
    const t = Number(slide.value);
    halt(); pin.hidden = false; pin.style.left = `${(t / end) * 100}%`;
    result.textContent = `You said ready at ${secs(t)}. Something first appeared at ${secs(m.fcp)}, and the main thing at ${secs(m.lcp)}. ${t < (m.lcp ?? 0) * 0.8 ? 'You didn’t need the main thing to feel it was ready.' : 'So the main thing is what you were waiting for.'}`;
  };
  const go = h('button', { type: 'button', class: 'solid', onclick: play }, 'Play');
  const marks = [['ttfb', 'Server answers', 'TTFB'], ['fcp', 'Something appears', 'FCP'], ['lcp', 'Main thing appears', 'LCP']].filter(([k]) => m[k] != null);
  const jump = (k) => { halt(); at(Math.min(end, k === 'ttfb' ? m[k] : filmAt.main(r, m[k]))); };
  at(0);
  return exhibit('Tap when it feels ready', h('p', null, 'Press play. Tap again the moment you’d start reading.'),
    [h('div', { class: 'replay' }, frame, h('div', null, clock, h('div', { class: 'row' }, go, choices('Playback speed', [['Real speed', 1], ['Slow', 0.35]], (v) => { rate = v; })))),
      h('div', { class: 'track' }, slide, h('div', { class: 'pins', 'aria-hidden': 'true' }, marks.map(([k]) => h('span', { class: `pin ${k}`, style: { left: `${(m[k] / end) * 100}%` } })), pin)), result],
    h('div', { class: 'moments' }, marks.map(([k, plain, dev]) => h('button', { type: 'button', onclick: () => jump(k) }, h('i', { class: k }), h('span', null, say(plain, dev)), h('b', null, secs(m[k]))))),
    h('p', { class: 'small' }, say('This is the real page, on a slowed-down connection. Tap a moment to jump to it. On busy pages the pictures can trail the clock by a second or so. These three gaps are where waiting happens: the server thinking, the first paint, then the biggest thing on screen.', `TTFB → FCP → LCP. Good is FCP under ${secs(CURVES[r.device].fcp[0])} and LCP under ${secs(CURVES[r.device].lcp[0])} for this preset. Trace screenshots can lag the paint timestamps.`),
      r.biggest?.label || r.biggest?.snippet ? [h('br'), 'The main thing here: ', h('q', null, (r.biggest.label && !/^</.test(r.biggest.label) ? r.biggest.label : r.biggest.snippet).slice(0, 110))] : null));
}

/* ---------- frozen: a real main-thread block ---------- */
function frozen(r) {
  const known = r.metrics.tbt != null, tbt = r.metrics.tbt ?? 0, longest = r.longestTask || 0;
  const ball = h('i', { class: 'ball' }), n = h('b', null, '0'), msg = h('p', { class: 'result', role: 'status' }, '');
  let taps = 0, t0 = performance.now(), alive = false;
  const stage = h('div', { class: 'bounce' }, ball);
  // Moved by script on purpose: a CSS animation would sail through the freeze and hide the lesson.
  const spin = (now) => { if (!alive) return; const x = ((now - t0) / 1100) % 2, u = x > 1 ? 2 - x : x; ball.style.left = `${u * 92}%`; ball.style.bottom = `${Math.abs(Math.sin(u * Math.PI * 2)) * 58}%`; requestAnimationFrame(spin); };
  new IntersectionObserver(([e]) => { const was = alive; alive = e.isIntersecting && !calm.matches; if (alive && !was) requestAnimationFrame(spin); }).observe(stage);
  const pad = h('button', { type: 'button', class: 'pad', onpointerdown: () => { n.textContent = ++taps; }, onkeydown: (e) => { if (['Enter', ' '].includes(e.key) && !e.repeat) n.textContent = ++taps; } }, 'Tap me ', n);
  const freeze = async (total, one) => {
    msg.textContent = 'Frozen. Keep tapping…';
    await new Promise((f) => setTimeout(f, 350));
    let left = Math.min(total, 4000);
    while (left > 20) {
      const chunk = Math.min(left, Math.max(60, one)), stop = performance.now() + chunk;
      while (performance.now() < stop); // really blocks this tab, exactly like a heavy script does
      left -= chunk;
      await new Promise((f) => setTimeout(f, 40));
    }
    msg.textContent = total < 60 ? 'Did you notice? Neither would a visitor. This page leaves the browser free.' : `That was ${secs(Math.min(total, 4000))} of freezing${total > 4000 ? ` (we stopped early, the real page froze for ${secs(total)})` : ''}. Your taps piled up and landed late.`;
  };
  return exhibit('The button that ignores you', h('p', null, say('Tap fast, then freeze it. Busy pages ignore you.', 'JavaScript runs on the main thread. Tasks over 50 ms block input, and Total Blocking Time adds up the excess.')),
    [stage, pad, h('div', { class: 'row' }, known ? h('button', { type: 'button', class: 'solid', onclick: () => freeze(tbt, longest) }, `Freeze like ${r.host}`) : null, h('button', { type: 'button', class: 'quiet', onclick: () => freeze(3000, 1500) }, 'Freeze like a terrible site')), msg],
    known ? null : h('p', { class: 'note' }, 'We couldn’t measure this one. The page never went quiet long enough, which often means it’s very busy.'),
    known && h('p', { class: 'figure' }, h('b', null, secs(tbt)), h('span', null, say('frozen in total while loading', 'Total Blocking Time (TBT)'))),
    known && h('p', { class: 'small' }, say(`A phone does one thing at a time. While it’s busy with a page’s code, it can’t react to you. The longest single freeze was ${secs(longest)}. Under ${secs(CURVES[r.device].tbt[0])} in total is good.`, `Longest task ${secs(longest)}. TBT is the lab stand-in for INP, which needs real visitors’ taps and can’t be measured here.`)));
}

/* ---------- jumpy: layout shift you can feel ---------- */
function jumpy(r) {
  if (r.metrics.cls == null) return null;
  const cls = r.metrics.cls;
  let amount = cls, timer = 0, armed = false;
  const ad = h('div', { class: 'ad' }, 'An advert arrives');
  const msg = h('p', { class: 'result', role: 'status' }, '');
  const done = (which) => { if (!armed) return; armed = false; clearTimeout(timer); msg.textContent = which === 'buy' ? 'You just bought a kettle. The page moved as you tapped.' : ad.style.height && ad.style.height !== '0px' ? 'Nicely dodged, though it did move.' : 'You were quicker than the advert.'; };
  const cancel = h('button', { type: 'button', class: 'quiet', onclick: () => done('cancel') }, 'Cancel');
  const start = () => {
    ad.style.transition = 'none'; ad.style.height = '0px'; armed = true; clearTimeout(timer);
    msg.textContent = 'Tap Cancel!';
    // Move as the finger gets close, the way late adverts always seem to.
    const jump = () => { if (!armed) return; ad.style.height = `${Math.round(Math.min(1, amount / 0.25) * 52)}px`; if (amount < 0.01) msg.textContent = 'Nothing moved, so tap Cancel in peace.'; };
    timer = setTimeout(jump, 700 + Math.random() * 700);
  };
  const setting = choices('How jumpy', [[`Like ${r.host}`, cls], ['Like a jumpy site', 0.3]], (v) => { amount = v; start(); });
  return exhibit('The page that moves as you tap', h('p', null, say('Press start, then tap Cancel. Quick!', 'Cumulative Layout Shift scores unexpected movement: how much of the screen moved, times how far.')),
    [h('div', { class: 'mini' }, ad, h('p', null, 'One kettle, $49'), h('div', { class: 'stack' }, h('button', { type: 'button', class: 'solid', onclick: () => done('buy') }, 'Buy now'), cancel)), h('div', { class: 'row' }, h('button', { type: 'button', class: 'solid', onclick: start }, 'Start'), setting), msg],
    h('p', { class: 'figure' }, h('b', null, cls.toFixed(2)), h('span', null, say('jumpiness', 'Cumulative Layout Shift (CLS)'))),
    h('p', { class: 'small' }, 'Late pictures and adverts push everything down. ', cls <= 0.1 ? 'Under 0.1 is steady, so this page is fine.' : cls <= 0.25 ? 'Under 0.1 is steady. People will notice this.' : 'Under 0.1 is steady. This is well into annoying.', ' It only counts the first load, so jumps while scrolling may be missing.'));
}

/* ---------- mixer: what if we fixed it ---------- */
function mixer(r) {
  const real = r.metrics, now = { ...real };
  const NAMES = { fcp: ['Something appears', 'FCP'], si: ['Fills in', 'Speed Index'], lcp: ['Main thing appears', 'LCP'], tbt: ['Frozen', 'TBT'], cls: ['Jumpiness', 'CLS'] };
  const keys = Object.keys(NAMES).filter((k) => real[k] != null);
  if (!keys.length) return null;
  const show = (k, v) => (k === 'cls' ? v.toFixed(2) : secs(v));
  const big = h('output', { class: 'bigscore' }), rows = {};
  const top = (k) => Math.max(CURVES[r.device][k][1] * 2.5, real[k] * 1.1);
  const paint = () => {
    const s = totalScore(now, r.device);
    big.textContent = s; big.dataset.band = band(s);
    for (const k of keys) { const b = band(metricScore(k, now[k], r.device) * 100); rows[k].row.dataset.band = b; rows[k].out.textContent = show(k, now[k]); }
  };
  const set = (k, v) => { now[k] = v; rows[k].input.value = Math.sqrt(v / top(k)) * 1000; };
  for (const k of keys) {
    const out = h('output'), good = Math.sqrt(CURVES[r.device][k][0] / top(k)) * 100;
    const input = h('input', { type: 'range', min: 0, max: 1000, id: `mix-${k}`, style: { '--good': `${good}%` }, oninput: () => { now[k] = (input.value / 1000) ** 2 * top(k); paint(); } });
    rows[k] = { input, out, row: h('div', { class: 'mix' }, h('label', { for: `mix-${k}` }, say(...NAMES[k]), h('small', null, `${WEIGHTS[k]}% of score`)), input, out) };
    set(k, real[k]);
  }
  const best = keys.map((k) => [k, totalScore({ ...real, [k]: Math.min(real[k], CURVES[r.device][k][0]) }, r.device)]).sort((a, b) => b[1] - a[1])[0];
  const base = totalScore(real, r.device);
  paint();
  return exhibit('What would make it better?', [h('p', null, 'Drag the sliders. Watch the score.'),
    best[1] > base ? h('p', null, 'One fix could take it from ', h('b', null, base), ' to ', h('b', null, best[1]), '.') : h('p', null, 'It’s already in good shape.')],
    [big, r.scores.performance == null ? h('p', { class: 'note' }, 'Part of this score couldn’t be measured, so treat it as a rough guide.') : null, keys.map((k) => rows[k].row), h('div', { class: 'row' }, h('button', { type: 'button', class: 'solid', onclick: () => { set(best[0], Math.min(real[best[0]], CURVES[r.device][best[0]][0])); paint(); tell(`Score ${big.textContent}`); } }, 'Try the biggest win'), h('button', { type: 'button', class: 'quiet', onclick: () => { keys.forEach((k) => set(k, real[k])); paint(); } }, 'Reset'))],
    h('p', { class: 'small' }, 'The green part of each slider is the good zone. This is the same maths Lighthouse uses.'));
}

/* ---------- weight ---------- */
function weight(r) {
  const NAMES = { script: ['Code', 'JavaScript'], image: ['Pictures', 'Images'], font: ['Fonts', 'Fonts'], stylesheet: ['Styling', 'CSS'], document: ['The page itself', 'HTML'], media: ['Video and sound', 'Media'], other: ['Everything else', 'Other'] };
  const parts = r.weight.filter((w) => NAMES[w.type] && w.bytes > 0).sort((a, b) => b.bytes - a.bytes);
  const total = r.weight.find((w) => w.type === 'total')?.bytes ?? 0;
  if (!total) return null;
  const out = h('p', { class: 'figure', role: 'status' });
  const boxes = parts.map((p) => h('div', { class: `crate ${p.type}`, style: { '--h': `${Math.max(30, (p.bytes / total) * 330)}px` } }, h('b', null, say(...NAMES[p.type])), h('span', null, `${size(p.bytes)}, ${p.count} ${p.count === 1 ? 'file' : 'files'}`)));
  const pile = h('div', { class: 'pile' }, boxes);
  const drop = ([mbps, name]) => {
    const t = (total * 8) / (mbps * 1e6) * 1000;
    out.replaceChildren(h('b', null, secs(t)), h('span', null, `just to download, on ${name}`));
    if (calm.matches) return;
    boxes.toReversed().forEach((b, i) => b.animate([{ transform: 'translateY(-380px)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none' }], { duration: Math.min(1400, 250 + t / 12), delay: i * Math.min(500, 60 + t / 40), easing: 'cubic-bezier(.3,0,.6,1)', fill: 'backwards' }));
  };
  const nets = [['Home Wi-Fi', [50, 'home Wi-Fi']], ['4G', [9, 'typical 4G']], ['Weak signal', [1.6, 'a weak signal']]];
  const top = parts[0];
  drop(nets[1][1]);
  return exhibit('What’s in the delivery?', h('p', null, h('b', null, size(total)), ', mostly ', say(NAMES[top.type][0].toLowerCase(), NAMES[top.type][1]), '. Pick a connection.'),
    [choices('Connection', nets, drop, 1), pile], out, h('p', { class: 'small' }, 'Download time only. Real pages take longer, because files wait for each other.'));
}

/* ---------- race another site ---------- */
function rivals(r, rival) {
  if (!r.id) return null;
  const input = h('input', { type: 'text', id: 'rival', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false', placeholder: 'rival.com' });
  const flags = h('div', { class: 'grid2', 'aria-hidden': 'true' }, h('div', { class: `phone ${r.device}` }, picture(r.shot, '')), h('div', { class: `phone ${r.device} mystery` }, '?'));
  return exhibit('Race it', h('p', null, 'Pick any other site. Same phone, same slow connection, who wins?'), [flags, h('form', { class: 'ask-row', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) rival(input.value); else input.focus(); } }, h('label', { class: 'sr', for: 'rival' }, 'Site to race against'), input, h('button', { class: 'solid' }, 'Race'))],
    h('p', { class: 'small' }, 'Tip: fix something, then race the page against itself to see before and after.'));
}
