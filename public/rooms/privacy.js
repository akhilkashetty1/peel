import { h, s, say, many, choices, exhibit, tell } from '../ui.js';

export function privacyRoom(r) {
  return h('section', { id: 'privacy', class: 'room pink' }, h('h2', null, 'Who else is in the room?'), crowd(r), jar(r), locks(r), spotted(r));
}

/* ---------- everyone the page called ---------- */
function crowd(r) {
  const all = r.companies.slice(0, 60), trackers = r.companies.filter((c) => c.tracker);
  if (!all.length) return exhibit('Nobody else', h('p', null, `${r.host} didn’t contact a single other company. That’s rare, and very good for privacy.`), h('div', { class: 'alone' }, r.host));
  const map = h('div', { class: 'crowd' }), lines = s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const info = h('div', { class: 'info', role: 'status' });
  const dots = all.map((c, i) => {
    // Sunflower spacing: evenly spread however many there are.
    const a = i * 2.39996, d = 17 + 30 * Math.sqrt((i + 0.5) / all.length), x = 50 + d * Math.cos(a), y = 50 + d * Math.sin(a);
    const line = s('line', { x1: 50, y1: 50, x2: x, y2: y, class: c.tracker ? 'tracker' : '', 'vector-effect': 'non-scaling-stroke' });
    lines.append(line);
    const dot = h('button', { type: 'button', class: c.tracker ? 'dot tracker' : 'dot', 'aria-label': `${c.name}, ${c.group}`, style: { left: `${x}%`, top: `${y}%`, '--s': `${Math.min(34, 15 + Math.sqrt(c.requests) * 2.6)}px` }, onclick: () => pick(c, dot, line), onpointerenter: (e) => e.pointerType === 'mouse' && pick(c, dot, line) });
    return { c, dot, line };
  });
  const pick = (c, dot, line) => {
    for (const d of dots) { d.dot.classList.toggle('on', d.dot === dot); d.line.classList.toggle('on', d.line === line); }
    info.replaceChildren(h('b', null, c.name), h('span', { class: 'tag' }, c.group), h('p', null, c.about, c.replay ? ' It can record visits like a video, including mouse movement and scrolling.' : ''),
      h('small', null, `Contacted ${many(c.requests, 'time')}`, h('span', { class: 'dev' }, ` · ${c.domains.slice(0, 4).join(', ')}`)));
  };
  map.append(lines, h('span', { class: 'you-are' }, r.host), ...dots.map((d) => d.dot));
  const saved = trackers.reduce((n, c) => n + c.requests, 0);
  const result = h('p', { class: 'result', role: 'status' });
  const block = (on) => {
    map.classList.toggle('blocked', on);
    for (const d of dots) if (d.c.tracker) d.dot.disabled = on;
    result.textContent = on ? `With a blocker, at least ${many(saved, 'request')} would never leave your device.` : '';
  };
  pick(dots[0].c, dots[0].dot, dots[0].line);
  return exhibit(`${many(r.companies.length, 'other company', 'other companies')} heard about this visit`, h('p', null, 'You clicked nothing. Tap a dot to meet them.'),
    [map, info], trackers.length ? h('div', { class: 'row' }, choices('Tracker blocker', [['As it is', false], ['Block trackers', true]], block)) : null, result,
    h('p', { class: 'legend crowdkey' }, h('i', { class: 'key tracker' }), ` ${many(trackers.length, 'tracker')} `, h('i', { class: 'key' }), ` ${many(r.companies.length - trackers.length, 'helper')}`),
    h('p', { class: 'small' }, `Helpers bring things like fonts, video or file delivery. A tracker can hide behind the site’s own name, so there may be more.`));
}

/* ---------- cookies through time ---------- */
const STOPS = [[-1, 'Right now'], [0, 'You close the browser'], [1, 'A day later'], [7, 'A week later'], [30, 'A month later'], [90, 'Three months later'], [180, 'Six months later'], [364, 'A year later'], [401, 'Over a year later']];
function jar(r) {
  if (!r.cookies.length) return exhibit('An empty cookie jar', h('p', null, `${r.host} didn’t leave any cookies in our browser. Nothing here can recognise you next time.`), h('div', { class: 'jar empty' }));
  const info = h('div', { class: 'info', role: 'status' }), left = h('p', { class: 'figure', role: 'status' });
  const kind = (c) => ({ Advertising: 'ads', Marketing: 'ads', Measuring: 'measure', Unknown: 'unknown' }[c.purpose] ?? 'useful');
  const life = (d) => (d <= 0 ? 'gone when the browser closes' : d < 1 ? `lasts ${d < 1 / 24 ? `${Math.max(1, Math.round(d * 1440))} minutes` : `about ${many(Math.round(d * 24), 'hour')}`}` : d < 60 ? `lasts ${many(Math.round(d), 'day')}` : `lasts ${many(Math.round(d / 30.4), 'month')}`);
  const pick = (c, b) => {
    for (const x of buns) x.b.classList.toggle('on', x.b === b);
    info.replaceChildren(h('b', null, c.name.slice(0, 60)), h('span', { class: 'tag' }, c.purpose), h('p', null, c.plain),
      h('small', null, `${c.by ? `${c.by}, ` : ''}${life(c.days)}`, h('span', { class: 'dev' }, ` · ${c.domain} · ${c.thirdParty ? 'third-party' : 'first-party'} · HttpOnly ${c.httpOnly ? 'yes' : 'no'} · Secure ${c.secure ? 'yes' : 'no'} · SameSite ${c.sameSite}`)));
  };
  const buns = r.cookies.slice(0, 150).map((c, i) => { const b = h('button', { type: 'button', class: `bun ${kind(c)}`, 'aria-label': `Cookie ${c.name}, ${c.purpose}`, style: { '--r': `${(i * 47) % 360}deg` }, onclick: () => pick(c, b) }); return { c, b }; });
  const when = h('output', null, 'Right now');
  const go = (i) => {
    const [d, name] = STOPS[i];
    when.textContent = name; time.setAttribute('aria-valuetext', name);
    let n = 0;
    for (const { c, b } of buns) { const alive = d < 0 || (d === 0 ? c.days > 0 : c.days > d); b.classList.toggle('gone', !alive); b.disabled = !alive; n += alive; }
    left.replaceChildren(h('b', null, n), h('span', null, `of ${many(buns.length, 'cookie')} still ${n === 1 ? 'remembers' : 'remember'} this browser`));
  };
  const time = h('input', { type: 'range', min: 0, max: STOPS.length - 1, value: 0, id: 'time', oninput: (e) => go(Number(e.target.value)) });
  go(0); pick(buns[0].c, buns[0].b);
  return exhibit('The cookie jar', h('p', null, say('Notes that help sites recognise you. Drag time forward.', 'All cookies present after load with no interaction, first- and third-party. Values are never stored in the report.')),
    [h('div', { class: 'jar' }, buns.map((x) => x.b)), h('div', { class: 'time' }, h('label', { for: 'time' }, 'Time travel'), time, when), info], left,
    h('p', { class: 'legend' }, h('i', { class: 'key ads' }), ' advertising ', h('i', { class: 'key measure' }), ' measuring ', h('i', { class: 'key useful' }), ' keeps the site working ', h('i', { class: 'key unknown' }), ' not recognised'),
    h('p', { class: 'small' }, r.banner ? 'The page showed a cookie banner. We never touched it, so everything in this jar arrived before anyone said yes.' : 'We didn’t spot a cookie banner, and we never clicked anything.'));
}

/* ---------- protections ---------- */
function locks(r) {
  const on = r.security.filter((x) => x.ok).length;
  const info = h('div', { class: 'info short', role: 'status' });
  const pick = (x) => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(r.security[i] === x))); info.replaceChildren(h('b', null, say(x.name, x.header)), h('p', null, x.plain)); };
  const buttons = r.security.map((x) => h('button', { type: 'button', class: x.ok ? 'on' : 'off', onclick: () => pick(x) }, h('i', { class: 'lock', 'aria-hidden': 'true' }), h('b', null, x.name), h('span', { class: 'state' }, x.ok ? 'On' : 'Off')));
  pick(r.security.find((x) => !x.ok) ?? r.security[0]);
  return exhibit(`${on} of ${r.security.length} locks are on`, h('p', null, say('Free protections. Tap one.', 'Response headers on the main document. This checks they exist, not that the policy is strong.')),
    [h('div', { class: 'locks' }, buttons), info],
    h('p', { class: 'small' }, 'This isn’t a security test. It only reads what the site tells every visitor.'));
}
function spotted(r) {
  const items = [];
  const rec = r.companies.filter((c) => c.replay).map((c) => c.name);
  if (rec.length) items.push(`${rec.join(' and ')} can record how people move, click and scroll.`);
  if (r.prints.length) items.push(`Something read this device’s ${r.prints.map((p) => ({ canvas: 'drawing quirks', graphics: 'graphics chip', audio: 'sound quirks' }[p])).join(' and ')}. That can be used to recognise you without cookies, though it also has innocent uses.`);
  const n = r.storage.local.length + r.storage.session.length;
  if (n) items.push(`${many(n, 'extra note')} ${n === 1 ? 'was' : 'were'} kept in browser storage, which works like cookies but isn’t listed with them.`);
  return items.length ? h('div', { class: 'also' }, h('h3', null, 'Also spotted'), h('ul', null, items.map((t) => h('li', null, t)))) : null;
}
