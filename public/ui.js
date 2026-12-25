// Tiny DOM helpers. Everything from a scanned site goes in as text, never as HTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  fill(el, props, kids);
  return el;
}
export function s(tag, props, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  fill(el, props, kids);
  return el;
}
function fill(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((c) => c != null && c !== false));
}
/** Says the same thing twice: once for everyone, once in developer words. CSS shows one of them. */
export const say = (plain, dev) => [h('span', { class: 'plain' }, plain), h('span', { class: 'dev' }, dev)];
/** Only pictures embedded in the report are allowed, so opening one never contacts another site. */
export const picture = (src, alt, cls) => (/^data:image\/(jpeg|png|webp);base64,/.test(src ?? '') ? h('img', { src, alt, class: cls, draggable: 'false' }) : h('div', { class: `nopic ${cls ?? ''}` }, 'No picture'));

export const secs = (ms) => (ms == null ? '–' : ms < 95 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 59950 ? 1 : 0)} s`);
export const size = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round((b ?? 0) / 1e3))} KB`);
export const many = (n, one, more = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const tell = (msg) => { document.getElementById('live').textContent = msg; };

export const more = (label, ...kids) => h('details', { class: 'tuck' }, h('summary', null, label), kids);
/** A result you can read at a glance. Always sits next to words or a number that say the same. */
export function face(b) {
  const mouth = { good: 'M9 19q7 7 14 0', ok: 'M10 21h12', poor: 'M9 23q7-7 14 0', none: 'M13 21h6' }[b];
  return s('svg', { class: `face ${b}`, viewBox: '0 0 32 32', 'aria-hidden': 'true' }, s('circle', { cx: 16, cy: 16, r: 15, fill: 'var(--c)' }), s('path', { d: `M11 11v3M21 11v3${mouth}`, fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round' }));
}
/** Shows the frame of a recorded load at time t. */
export function filmAt(screen, film, t) {
  const f = film.findLast((x) => x.t <= t) ?? null;
  if (screen.shown === f && screen.childNodes.length) return;
  screen.shown = f;
  screen.replaceChildren(f ? picture(f.data, '') : h('div', { class: 'blank' }));
}
/** When the main thing is first visible in the pictures. Chrome's snapshots can trail the real paint by a
 *  second, so look for one that clearly gained something: a fuller picture makes a bigger file. */
filmAt.main = (r, at = r.metrics.lcp ?? 0) => {
  const before = r.film.findLast((x) => x.t < at)?.data.length ?? 0, near = r.film.filter((x) => x.t >= at && x.t < at + 2000);
  return (near.find((x) => x.data.length > before * 1.15) ?? near[0])?.t ?? at;
};

/** A row of buttons where one is chosen. */
export function choices(label, options, pick, start = 0) {
  const row = h('div', { class: 'choices', role: 'group', 'aria-label': label });
  options.forEach(([name, value], i) => row.append(h('button', {
    type: 'button', 'aria-pressed': String(i === start),
    onclick: (e) => { for (const b of row.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); pick(value); },
  }, name)));
  return row;
}
export function exhibit(title, intro, toy, ...after) {
  // Fine print folds away, so the toy speaks first.
  const rest = after.flat(3).filter(Boolean), small = rest.filter((n) => n.classList?.contains('small'));
  return h('article', { class: 'exhibit' }, h('div', { class: 'talk' }, h('h3', null, title), intro, rest.filter((n) => !small.includes(n)), small.length ? more('Tell me more', small) : null), h('div', { class: 'toy' }, toy));
}
export async function copy(text, button) {
  const was = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = 'Couldn’t copy'; }
  setTimeout(() => { button.textContent = was; }, 1600);
}
