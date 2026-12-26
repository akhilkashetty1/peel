import { companion, ghost, madeBy } from './ghost.js';
import { humanRoom, signoff } from './rooms/human.js';
import { h, choices, many, picture, tell } from './ui.js';
import { peelable } from './peel.js';
import { report } from './report.js';
import { story } from './story.js';
import { race } from './race.js';

const app = document.getElementById('app');
let stream = null;
addEventListener('pagehide', () => { stream?.leave(); });

/* Reports stay in this browser and are never kept on the server. */
const kept = new Map();
const shelf = new Promise((ok) => {
  try { const q = indexedDB.open('peel', 1); q.onupgradeneeded = () => q.result.createObjectStore('reports'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); }
});
async function keep(r) {
  kept.set(r.id, r);
  const db = await shelf; if (!db) return;
  const store = db.transaction('reports', 'readwrite').objectStore('reports');
  store.put({ at: Date.now(), r }, r.id);
  const all = store.getAll(), keys = store.getAllKeys(); // keep the 20 newest
  keys.onsuccess = () => keys.result.map((k, i) => [k, all.result[i].at]).sort((a, b) => b[1] - a[1]).slice(20).forEach(([k]) => store.delete(k));
}
const show = (...nodes) => { app.replaceChildren(...nodes); scrollTo(0, 0); };
const wordmark = (where = 'top') => h('div', { class: 'lockup' }, h('a', { class: 'wordmark', href: '#/' }, 'Peel'), madeBy(where));

/* ---------- start ---------- */
function form(value = '', device = 'mobile', against) {
  const input = h('input', { type: 'text', id: 'url', name: 'url', inputmode: 'url', autocomplete: 'url', autocapitalize: 'none', spellcheck: 'false', placeholder: 'yourwebsite.com', value });
  return h('form', { class: 'ask', novalidate: true, onsubmit: (e) => { e.preventDefault(); start(input.value, device, { against }); } },
    h('label', { for: 'url' }, 'Website address'),
    h('div', { class: 'ask-row' }, input, h('button', { class: 'solid' }, 'Peel it')),
    h('div', { class: 'ask-as' }, h('span', null, 'Visit on a'), choices('Device', [['Phone', 'mobile'], ['Laptop', 'desktop']], (d) => { device = d; }, device === 'desktop' ? 1 : 0)));
}
function home(value = '') {
  const front = h('div', { class: 'fake' }, h('div', { class: 'fake-pic' }), h('b', null, 'A lovely, ordinary website'), h('i'), h('i'), h('i', { style: { width: '60%' } }), h('span', { class: 'fake-btn' }, 'Shop now'));
  const under = h('div', { class: 'underlist' }, ghost('peek'), ...['Who is watching', 'What it remembers', 'Why it’s slow', 'Who it locks out', 'What to fix'].map((t) => h('span', null, t)));
  const p = peelable(front, under);
  const pick = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', onchange: async () => {
    try { open(JSON.parse(await pick.files[0].text())); } catch { stopped({ title: 'That file didn’t open', message: 'Choose a report you downloaded from Peel.' }); }
  } });
  show(h('main', { class: 'home' }, h('header', null, wordmark()),
    h('div', { class: 'home-grid' },
      h('div', null, h('h1', null, 'See what a website is really doing'),
        h('p', { class: 'lead' }, 'Paste an address. Then play with what we find.'),
        form(value),
        h('p', { class: 'small' }, 'Try ', ...['wikipedia.org', 'bbc.com', 'github.com'].flatMap((u, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'link', onclick: () => start(u, 'mobile') }, u)]), '. Or ', h('label', { class: 'link file' }, pick, 'open a saved report'), '.'),
        h('a', { class: 'dare', href: '#/shop' }, ghost(), h('span', null, h('b', null, 'No website? Break ours.'), ' A one-minute game about getting stuck.'))),
      h('div', { class: 'home-peel' }, p.box, p.button))), signoff());
}

/* ---------- scanning ---------- */
const STEPS = { open: 'Opening the page', measure: 'Timing it on a slow connection', browsers: 'Checking other browsers', write: 'Writing it up' };
function start(raw, device, { force = false, against = null } = {}) {
  if (location.hash !== '#/scan') history.pushState(null, '', '#/scan');
  stream?.leave();
  let guess = 5, hosts = 0;
  const named = new Set();
  const steps = h('ol', { class: 'steps' }, ...Object.entries(STEPS).map(([id, t]) => h('li', { 'data-step': id }, t)));
  const feed = h('div', { class: 'feed' });
  // The chosen device from the first moment, holding a sketch of a page until the real one turns up.
  const screen = h('div', { class: `phone ${device}` }, h('div', { class: 'sketch', 'aria-hidden': 'true' }, ['s-bar', 's-pic', '', '', 's-short', 's-button'].map((c) => h('i', { class: c }))));
  const count = h('strong', null, 'Knocking on the door…');
  const name = raw.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0].slice(0, 60) || 'the page';
  const title = h('h1', { class: name.length > 20 ? 'long' : '' }, h('span', null, 'Visiting '), name);
  const said = h('output', null, '5');
  const range = h('input', { type: 'range', min: 0, max: 60, value: 5, id: 'guess', oninput: (e) => { guess = Number(e.target.value); said.textContent = guess === 60 ? '60+' : guess; } });
  show(h('main', { class: 'scan' }, h('header', null, wordmark(), h('a', { class: 'quiet', href: '#/' }, 'Cancel')),
    h('div', { class: 'scan-grid' }, h('div', { class: `scan-side ${device}` }, h('div', { class: 'device' }, screen), companion()), h('div', null, title,
      h('p', null, 'About a minute. We’re loading it for real.'), steps,
      h('div', { class: 'guess' }, h('label', { for: 'guess' }, 'Take a guess: how many other companies will find out?'), h('div', null, range, said)),
      h('p', { class: 'feed-title' }, count), feed))));

  const runId = crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint32Array(4))].join('-');
  const q = new URLSearchParams({ url: raw, device, run: runId, ...(force && { force: '1' }) });
  const es = stream = new EventSource(`/api/scan?${q}`);
  es.leave = () => { es.close(); navigator.sendBeacon(`/api/cancel?run=${runId}`); };
  const on = (type, fn) => es.addEventListener(type, (e) => { if (stream === es) fn(JSON.parse(e.data)); });
  const finish = () => { es.close(); if (stream === es) stream = null; };
  on('queued', ({ ahead }) => { count.textContent = `Waiting for ${many(ahead, 'scan')} ahead of yours`; });
  on('step', ({ id }) => {
    let past = true;
    for (const li of steps.children) { if (li.dataset.step === id) past = false; li.className = li.dataset.step === id ? 'now' : past ? 'past' : ''; }
    tell(STEPS[id]);
  });
  on('host', ({ host, company, tracker }) => {
    count.textContent = `Your one visit has reached ${many(++hosts, 'address', 'addresses')} so far`;
    if (named.has(company ?? host)) return;
    named.add(company ?? host);
    if (named.size <= 45) feed.append(h('span', { class: tracker ? 'tracker' : '' }, company ?? host));
  });
  on('shot', ({ shot }) => { const first = !screen.querySelector('img'); screen.replaceChildren(picture(shot, 'The page we just opened')); if (first) screen.firstChild.classList.add('arrive'); });
  on('wall', (d) => { finish(); walled(d, raw, device, against); });
  on('stop', (d) => { finish(); stopped(d, raw, device, [], against); });
  on('done', async (r) => { finish(); const { id } = r; await keep(r); sessionStorage.setItem(`guess:${id}`, guess); if (!against) sessionStorage.setItem(`story:${id}`, '1'); location.hash = against ? `#/race/${against}/${id}` : `#/report/${id}`; });
  es.onerror = () => { if (stream !== es) return; finish(); stopped({ title: 'We lost the connection', message: 'Check your connection, then try again.' }, raw, device); };
}

/* ---------- when it can't be done ---------- */
function stopped(d, raw = '', device = 'mobile', extra = [], against) {
  tell(d.title);
  show(h('main', { class: 'stopped' }, h('header', null, wordmark()),
    h('div', { class: 'scan-grid' }, d.shot ? h('div', { class: `phone ${device}` }, picture(d.shot, 'What we were shown')) : null,
      h('div', null, h('h1', null, d.title), h('p', { class: 'lead' }, d.message),
        d.suggest ? h('p', null, h('button', { class: 'solid', onclick: () => start(d.suggest, device, { against }) }, `Scan ${d.suggest}`)) : null, extra, form(raw, device, against)))));
}
function walled(d, raw, device, against) {
  const anyway = { login: 'Scan the sign-in page anyway', bot: 'Scan what we were shown' }[d.kind] ?? 'Scan it anyway';
  stopped(d, raw, device, [h('div', { class: 'row' },
    d.home ? h('button', { class: 'solid', onclick: () => start(d.home, device, { against }) }, 'Scan the homepage instead') : null,
    d.canForce ? h('button', { class: 'quiet', onclick: () => start(raw, device, { force: true, against }) }, anyway) : null)], against);
}

/* ---------- report ---------- */
function open(r, guess = null) {
  if (r?.version !== 1 || !r.metrics || !Array.isArray(r.companies)) throw new Error('not a report');
  history.replaceState(null, '', r.id ? `#/report/${r.id}` : '#/saved');
  document.title = `${r.host} · Peel`;
  r.id ??= crypto.randomUUID();
  keep(r);
  show(...report(r, guess, { again: () => start(r.url, r.device), rival: (u) => start(u, r.device, { against: r.id }) }));
  if (sessionStorage.getItem(`story:${r.id}`)) { sessionStorage.removeItem(`story:${r.id}`); story(r, guess); }
}
async function load(id) {
  if (kept.has(id)) return kept.get(id);
  const db = await shelf;
  const found = db && await new Promise((ok) => { const q = db.transaction('reports').objectStore('reports').get(id); q.onsuccess = () => ok(q.result?.r); q.onerror = () => ok(null); });
  if (!found) throw new Error('gone');
  kept.set(id, found);
  return found;
}
async function route() {
  const id = location.hash.match(/^#\/report\/([\w-]+)$/)?.[1];
  if (location.hash === '#/scan' && stream) return;
  stream?.leave(); stream = null;
  document.title = 'Peel: see what a website is really doing';
  const pair = location.hash.match(/^#\/race\/([\w-]+)\/([\w-]+)$/);
  if (location.hash === '#/shop') { document.title = 'Break our shop · Peel'; return show(h('header', { class: 'bar' }, wordmark('shop'), h('a', { class: 'quiet', href: '#/' }, 'Peel a website')), h('main', null, humanRoom({ alone: true })), signoff()); }
  // An address handed over by a link. Only Datsnip's own box starts a scan by itself: there, someone already pressed the button.
  const given = location.hash.match(/^#\/try\/(.{1,2000})$/)?.[1];
  if (given) {
    let url = ''; try { url = decodeURIComponent(given); } catch { /* a broken link just opens the start page */ }
    history.replaceState(null, '', '#/');
    if (url && /^https:\/\/(www\.)?datsnip\.com\//.test(document.referrer) && performance.getEntriesByType('navigation')[0]?.type === 'navigate') return start(url, 'mobile');
    return home(url);
  }
  if (!id && !pair) return home();
  try {
    if (pair) return show(race(await load(pair[1]), await load(pair[2]), wordmark()));
    const r = await load(id);
    const g = sessionStorage.getItem(`guess:${id}`);
    open(r, g == null ? null : Number(g));
  } catch (e) {
    if (e.message !== 'gone') console.error(e);
    stopped({ title: 'That report isn’t here any more', message: 'Reports are saved only in the browser that made them. Scan the page again, or open a report you downloaded.' });
  }
}
addEventListener('hashchange', route);
addEventListener('popstate', () => { if (!location.hash) route(); });
route();
