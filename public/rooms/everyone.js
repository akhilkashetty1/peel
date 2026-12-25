import { h, say, picture, choices, exhibit, many, more } from '../ui.js';

export function everyoneRoom(r) {
  return h('section', { id: 'everyone', class: 'room sky' }, h('h2', null, 'Does it work for everyone?'), glasses(r), years(r), sharing(r));
}

function glasses(r) {
  const LOOK = {
    clear: ['', 'This is the page as designed.'],
    blur: ['blur(2.6px)', 'About one in four people worldwide has a vision problem of some kind. Can you still find the main button?'],
    colour: ['url(#deutan)', 'Around 1 in 12 men see red and green as similar colours. Does anything rely on colour alone?'],
    sun: ['contrast(.42) brightness(1.55)', 'This is a phone on a bright day. Pale text vanishes first.'],
    grey: ['grayscale(1)', 'With no colour at all, is it still clear what you can tap?'],
  };
  const view = h('div', { class: `phone ${r.device}` }, picture(r.shot, `${r.host} seen through different eyes`));
  const note = h('p', { class: 'result', role: 'status' }, LOOK.clear[1]);
  const put = (k) => { view.style.setProperty('--look', LOOK[k][0] || 'none'); note.textContent = LOOK[k][1]; };
  const issues = r.fixes.filter((f) => f.area === 'Accessibility');
  return exhibit('Try someone else’s eyes', [h('p', null, 'Pick a pair of glasses.'), choices('Glasses', [['Clear', 'clear'], ['Blurry', 'blur'], ['Colour-blind', 'colour'], ['Bright sun', 'sun'], ['No colour', 'grey']], put), note], view,
    issues.length ? more(`${many(issues.length, 'barrier')} found`, h('ul', { class: 'plainlist' }, issues.slice(0, 6).map((f) => h('li', null, h('b', null, say(f.title, f.dev)), ' ', h('span', { class: 'plain' }, f.why))))) : h('p', null, 'The automatic checks found no barriers.'),
    h('p', { class: 'small' }, 'Automatic checks catch only some problems. Trying the page with just a keyboard, or with a screen reader, finds many more.'));
}

/* ---------- browsers over time ---------- */
const NAMES = { chrome: 'Chrome and Edge', firefox: 'Firefox', safari: 'Safari' };
function years(r) {
  const now = new Date(r.at).getFullYear(), from = 2018;
  const cols = {}, chips = h('div', { class: 'feats', role: 'status' }), out = h('output');
  const grid = h('div', { class: 'browsers' }, Object.keys(NAMES).map((b) => { cols[b] = { v: h('span'), bar: h('i'), n: h('b') }; return h('div', null, h('strong', null, NAMES[b]), cols[b].v, h('div', { class: 'fill' }, cols[b].bar), cols[b].n); }));
  const go = (y) => {
    out.textContent = y; const cut = `${y}-12-31`, broken = new Map();
    for (const b of Object.keys(NAMES)) {
      const v = r.releases[b].findLast(([d]) => d <= cut);
      let ok = 0;
      for (const f of r.features) { const d = f.since[b]; if (d && (!d.date || d.date <= cut)) ok++; else broken.set(f, [...(broken.get(f) ?? []), b]); }
      cols[b].v.textContent = v ? `version ${v[1]}` : 'older version';
      cols[b].bar.style.width = `${r.features.length ? (ok / r.features.length) * 100 : 100}%`;
      cols[b].n.textContent = ok === r.features.length ? 'Understands it all' : `Misses ${r.features.length - ok} of ${r.features.length}`;
    }
    chips.replaceChildren(...(broken.size ? [h('p', null, 'Not understood everywhere:'), ...[...broken].map(([f, bs]) => h('span', { title: f.what }, f.name, h('small', null, bs.length === 3 ? ' in any of them' : ` in ${bs.map((b) => NAMES[b]).join(', ')}`)))] : [h('p', null, 'Browsers from this year understand every styling feature we spotted.')]));
  };
  const slide = h('input', { type: 'range', min: from, max: now, value: now, id: 'year', oninput: (e) => go(Number(e.target.value)) });
  go(now);
  const got = r.engines.filter((e) => e.installed), need = r.engines.filter((e) => !e.installed);
  return exhibit('The browser time machine', h('p', null, say('Drag back to an older browser. When does this page stop making sense?', 'CSS features and image formats found in the page, checked against web-features (Baseline) support data.')),
    [h('div', { class: 'time' }, h('label', { for: 'year' }, 'Browsers from'), slide, out), grid, chips],
    h('p', { class: 'small' }, 'Missing a feature doesn’t always mean broken, because many sites include a backup. We look at styling and picture formats, not scripts.'),
    got.length > 1 ? h('div', { class: 'engines' }, got.map((e) => h('figure', null, h('div', { class: `phone ${r.device}` }, e.failed ? h('div', { class: 'nopic' }, 'It didn’t open here') : picture(e.shot, `${r.host} in ${e.name}`)), h('figcaption', null, e.name, e.errors ? `, ${many(e.errors, 'script error')}` : '')))) : null,
    need.length ? h('p', { class: 'small' }, `Peel can also take real pictures in ${need.map((e) => e.name).join(' and ')}. Whoever installed Peel can add them with `, h('code', null, `npx playwright-core install ${need.map((e) => (e.id === 'safari' ? 'webkit' : e.id)).join(' ')}`), '.') : null);
}

/* ---------- search and sharing ---------- */
function sharing(r) {
  const p = r.page, host = r.host;
  const gT = h('b'), gD = h('p'), cT = h('b'), hintT = h('small'), hintD = h('small');
  const judge = (n, lo, hi) => (n === 0 ? 'Missing' : n < lo ? 'Quite short' : n > hi ? 'Will probably be cut off' : 'Good length');
  const cut = (t, n) => (t.length > n ? t.slice(0, n).trimEnd() + '…' : t);
  const title = h('input', { type: 'text', id: 'seo-t', value: p.title ?? '', oninput: () => go() });
  const desc = h('textarea', { id: 'seo-d', rows: 3, oninput: () => go() });
  desc.value = p.description ?? '';
  const go = () => {
    gT.textContent = cut(title.value, 60) || 'Untitled page'; gD.textContent = cut(desc.value, 155) || 'No summary, so the search engine will pick some text from the page.';
    cT.textContent = cut(title.value === p.title ? p.ogTitle ?? title.value : title.value, 70) || host;
    hintT.textContent = `${title.value.length} letters. ${judge(title.value.length, 15, 60)}`; hintD.textContent = `${desc.value.length} letters. ${judge(desc.value.length, 60, 155)}`;
  };
  go();
  return exhibit('First impressions', [h('p', null, 'Rewrite the words. Watch the search result and the chat preview change.'),
    h('div', { class: 'field' }, h('label', { for: 'seo-t' }, say('Page title', '<title>')), title, hintT), h('div', { class: 'field' }, h('label', { for: 'seo-d' }, say('Summary', 'meta description')), desc, hintD)],
    [h('div', { class: 'google' }, h('small', null, host), gT, gD), h('div', { class: 'chat' }, h('div', { class: 'card' }, p.imageShot ? picture(p.imageShot, 'Sharing picture') : h('div', { class: 'nopic' }, p.image ? 'The sharing picture didn’t load' : 'No sharing picture set'), h('small', null, host), cT))],
    h('p', { class: 'small' }, 'Nothing you type here changes the real site. Search engines sometimes choose their own words.'));
}
