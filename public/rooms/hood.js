import { h, say, secs, size, many, exhibit, calm } from '../ui.js';
import { tune } from '../sound.js';

export function hoodRoom(r) {
  return h('section', { id: 'hood', class: 'room ink' }, h('h2', null, 'Under the hood'), waterfall(r), h('div', { class: 'also' }, h('h3', null, 'What it’s built with'),
    h('p', null, r.tech.length ? `We recognised ${r.tech.join(', ')}. ` : 'We didn’t recognise any common tools. ', `The page has ${many(r.elements ?? 0, 'part')}`, h('span', { class: 'dev' }, ' (DOM elements)'), r.errors ? ` and logged ${many(r.errors, 'error')} while loading.` : ' and loaded without logging any errors.')), dictionary(r));
}

const KIND = { Document: ['page', 'Page'], Script: ['script', 'Code'], Stylesheet: ['stylesheet', 'Styling'], Image: ['image', 'Picture'], Font: ['font', 'Font'], Fetch: ['data', 'Data'], XHR: ['data', 'Data'], Media: ['media', 'Media'] };
function waterfall(r) {
  const rows = r.waterfall.filter((x) => x.end > x.start && !x.url.startsWith('data:'));
  if (!rows.length) return null;
  const end = Math.max(...rows.map((x) => x.end));
  const info = h('div', { class: 'info', role: 'status' });
  const name = (u) => { try { const x = new URL(u); return x.pathname.split('/').filter(Boolean).at(-1) || x.hostname; } catch { return u; } };
  const list = h('div', { class: 'falls' }), bars = [];
  const pick = (x, el) => {
    for (const b of bars) b.classList.toggle('on', b === el);
    let host = ''; try { host = new URL(x.url).hostname; } catch { /* odd address */ }
    info.replaceChildren(h('b', null, name(x.url).slice(0, 70)), h('span', { class: 'tag' }, (KIND[x.type] ?? ['', 'Other'])[1]), h('p', null, `From ${host}. Asked for at ${secs(x.start)}, finished ${secs(x.end - x.start)} later. ${size(x.bytes)}.`), h('small', { class: 'dev' }, `HTTP ${x.status} · ${x.url}`));
  };
  for (const x of rows) {
    const el = h('button', { type: 'button', 'aria-label': `${name(x.url).slice(0, 60)}, ${secs(x.end - x.start)}`, onclick: () => pick(x, el) }, h('span', null, name(x.url)), h('i', { class: (KIND[x.type] ?? ['other'])[0], style: { left: `${(x.start / end) * 100}%`, width: `${Math.max(0.6, ((x.end - x.start) / end) * 100)}%` } }));
    bars.push(el); list.append(el);
  }
  pick(rows[0], bars[0]);
  const spies = new Set(r.companies.filter((c) => c.tracker).flatMap((c) => c.domains));
  const spy = rows.map((x) => { try { return spies.has(new URL(x.url).hostname); } catch { return false; } });
  const SPAN = 9000; let song = null;
  const quiet = () => { song?.stop(); song = null; play.textContent = 'Play it as music'; bars.forEach((b) => b.lastChild.getAnimations().forEach((x) => x.cancel())); };
  const play = h('button', { type: 'button', class: 'solid', onclick: () => {
    if (song) return quiet();
    play.textContent = 'Stop';
    song = tune(rows.map((x, i) => ({ at: (x.start / end) * SPAN, type: (KIND[x.type] ?? ['other'])[0], spy: spy[i] })), SPAN, quiet);
    if (!calm.matches) bars.forEach((b, i) => { const x = rows[i]; b.lastChild.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { delay: (x.start / end) * SPAN, duration: Math.max(90, ((x.end - x.start) / end) * SPAN), fill: 'backwards' }); });
  } }, 'Play it as music');
  return exhibit('The order things arrive', h('p', null, say('Every bar is one file. Now listen to them.', 'Network waterfall from the throttled Lighthouse run. Look for long chains before LCP.')),
    [list, info], h('div', { class: 'row' }, play),
    h('p', { class: 'legend' }, [['page', 'page'], ['script', 'code'], ['stylesheet', 'styling'], ['image', 'pictures'], ['font', 'fonts'], ['data', 'data']].map(([c, t]) => [h('i', { class: `key ${c}` }), ` ${t} `])), h('p', { class: 'small' }, 'Bright notes belong to the page. Low buzzes are trackers. Left is earlier and longer is slower, and big steps to the right mean one file waited for another.'), r.requests > rows.length ? h('p', { class: 'small' }, `Showing the first ${rows.length} files.`) : null);
}

function dictionary(r) {
  const m = r.metrics, bytes = r.weight.find((w) => w.type === 'total');
  const WORDS = [
    ['TTFB', 'Time to First Byte', 'You ring a doorbell. This is how long until you hear footsteps.', secs(m.ttfb)],
    ['FCP', 'First Contentful Paint', 'The first moment anything shows up instead of a blank screen.', secs(m.fcp)],
    ['LCP', 'Largest Contentful Paint', 'The moment the biggest thing on screen shows up. Usually when people feel it has loaded.', secs(m.lcp)],
    ['CLS', 'Cumulative Layout Shift', 'How much things jump around while you’re trying to read.', m.cls?.toFixed(2)],
    ['TBT', 'Total Blocking Time', 'How long the page was too busy to notice you during loading.', secs(m.tbt)],
    ['INP', 'Interaction to Next Paint', 'You tap, and this is how long until something visibly happens. It needs real visitors to measure.', null],
    ['Speed Index', 'How quickly it fills in', 'Two pages can finish together, yet one fills in steadily and feels faster.', secs(m.si)],
    ['Core Web Vitals', 'LCP, CLS and INP', 'The three numbers Google uses to sum up how a page feels to real people.', null],
    ['Lighthouse', 'The testing tool', 'A driving test for web pages. It gives marks out of 100.', r.scores.performance == null ? null : `${r.scores.performance}`],
    ['Request', 'One file being fetched', 'Each picture, font or script is its own trip to the shop.', bytes ? `${bytes.count}` : null],
    ['CDN', 'Content Delivery Network', 'Copies of a site kept in many cities, so it arrives from nearby.', null],
    ['Cache', 'Saved copies', 'Keeping files from last time, so you don’t fetch them again.', null],
    ['Third party', 'Someone else’s code', 'Anything on the page that comes from another company.', `${r.companies.length}`],
    ['Cookie', 'A saved note', 'Like a cloakroom ticket. The site reads it to know which visitor you are.', `${r.cookies.length}`],
    ['Fingerprinting', 'Recognising a device', 'Telling you apart by your device’s quirks, with no ticket needed.', null],
    ['Tag manager', 'A script loader', 'A socket on the wall that marketing can plug new trackers into.', null],
    ['CSP', 'Content Security Policy', 'A guest list at the door. Scripts not on it can’t come in.', r.security.find((x) => x.id === 'csp')?.ok ? 'On' : 'Off'],
    ['DOM', 'Document Object Model', 'The page’s family tree. Every heading, picture and button is on it.', `${(r.elements ?? 0).toLocaleString('en')}`],
    ['Render-blocking', 'Files that hold things up', 'The curtain stays closed until these props arrive.', null],
    ['Lazy loading', 'Fetch it when needed', 'Don’t cook every dish on the menu. Wait until someone scrolls to it.', null],
    ['Minify', 'Squeeze the code', 'Taking out spaces and notes that only help developers.', null],
    ['Hydration', 'Making it come alive', 'The shop window is lit, but the door only opens once the code arrives.', null],
    ['SSR', 'Server-side rendering', 'The meal arrives cooked, instead of as ingredients with a recipe.', null],
    ['Alt text', 'Words for a picture', 'What a screen reader says aloud in place of the picture.', null],
    ['SEO', 'Search engine optimisation', 'Helping search engines understand the page, so people can find it.', r.scores.seo == null ? null : `${r.scores.seo}`],
    ['Baseline', 'Safe to use', 'A web feature that every major browser now understands.', null],
  ];
  const cards = WORDS.map(([w, long, plain, mine]) => {
    const card = h('button', { type: 'button', class: 'flip', 'aria-expanded': 'false', onclick: () => { const on = card.classList.toggle('on'); card.setAttribute('aria-expanded', String(on)); back.hidden = !on; } });
    const back = h('span', { class: 'back', hidden: true }, plain, mine && mine !== '–' ? h('small', null, `Here: ${mine}`) : null);
    card.append(h('span', { class: 'front' }, h('b', null, w), h('small', null, long)), back);
    return { card, text: `${w} ${long} ${plain}`.toLowerCase() };
  });
  const none = h('p', { hidden: true }, 'No word matches that yet.');
  const find = h('input', { type: 'search', id: 'find', placeholder: 'cache', oninput: () => { const q = find.value.trim().toLowerCase(); let n = 0; for (const c of cards) { const ok = c.text.includes(q); c.card.hidden = !ok; n += ok; } none.hidden = n > 0; } });
  return h('div', { class: 'dictionary' }, h('h3', null, 'Developer words, translated'), h('p', null, 'Tap to flip.'), h('div', { class: 'field' }, h('label', { for: 'find' }, 'Find a word'), find), h('div', { class: 'flips' }, cards.map((c) => c.card)), none);
}
