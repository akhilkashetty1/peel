import { h, say, picture, choices, many, size, secs, face, more } from './ui.js';
import { band } from './score.js';
import { peelable } from './peel.js';
import { speedRoom } from './rooms/speed.js';
import { privacyRoom } from './rooms/privacy.js';
import { everyoneRoom } from './rooms/everyone.js';
import { hoodRoom } from './rooms/hood.js';
import { todoRoom } from './rooms/todo.js';
import { humanRoom, signoff } from './rooms/human.js';
import { madeBy } from './ghost.js';
import { story } from './story.js';
import { shareCard } from './card.js';

const WORD = { good: 'Good', ok: 'Needs work', poor: 'Poor', none: 'Not measured' };

function verdict(r) {
  const s = r.scores.performance, n = r.companies.filter((c) => c.tracker).length;
  const speed = s == null ? 'hard to time' : s >= 90 ? 'fast' : s >= 50 ? 'a bit slow' : 'slow';
  const talk = n === 0 ? 'keeps to itself' : n < 4 ? 'talks to a few trackers' : `talks to ${n} trackers`;
  return `${r.host} is ${speed} and ${talk}`;
}
export function report(r, guess, { again, rival }) {
  const total = r.weight.find((w) => w.type === 'total') ?? { bytes: 0, count: 0 };
  const peel = peelable(picture(r.shot, `How ${r.host} looked when we visited`), h('div', { class: 'underlist' },
    h('span', null, many(r.companies.length, 'other company', 'other companies')), h('span', null, many(r.cookies.length, 'cookie')),
    h('span', null, many(total.count, 'file')), h('span', null, size(total.bytes)), h('span', null, `${secs(r.metrics.lcp)} to appear`)));
  const save = () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' })), download: `peel-${r.host.replace(/[^\w.-]/g, '-')}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id).scrollIntoView(); };
  const link = (id, t) => h('a', { href: `#${id}`, onclick: jump(id) }, t);
  const real = r.companies.length;
  const scores = [['performance', say('Speed', 'Performance')], ['accessibility', say('Works for everyone', 'Accessibility')], ['practices', say('Good habits', 'Best practices')], ['seo', say('Easy to find', 'SEO')]];

  return [
    h('nav', { class: 'bar', 'aria-label': 'Report' }, h('div', { class: 'lockup' }, h('a', { class: 'wordmark', href: '#/' }, 'Peel'), madeBy('report')),
      h('div', { class: 'bar-links' }, link('speed', 'Speed'), link('privacy', 'Privacy'), link('everyone', 'Everyone'), link('people', 'People'), link('hood', 'Under the hood'), link('todo', 'To-do list')),
      choices('Wording', [[['Plain', h('span', { class: 'wide' }, ' words')], 'plain'], [['Developer', h('span', { class: 'wide' }, ' words')], 'dev']], (w) => { document.body.dataset.words = w; }, document.body.dataset.words === 'dev' ? 1 : 0)),
    h('main', null,
      h('section', { class: 'hero' }, h('div', { class: `hero-peel ${r.device}` }, peel.box, peel.button),
        h('div', { class: 'hero-talk' }, h('h1', null, verdict(r)),
          guess == null ? null : h('p', { class: 'lead' }, `You guessed ${guess === 60 ? '60 or more' : guess} other companies. It contacted ${real}${real === guess ? '. Spot on!' : Math.abs(real - guess) <= 3 ? ', so you were close.' : '.'}`),
          r.notes.map((n) => h('p', { class: 'note' }, n)),
          h('dl', { class: 'scores' }, scores.map(([k, name]) => { const v = r.scores[k], b = band(v); return h('div', { class: b }, h('dt', null, face(b), name), h('dd', null, h('b', null, v ?? '–'), h('span', { class: 'meter', style: { '--v': `${v ?? 0}%` } }), h('span', null, WORD[b]))); })),
          more('What do these mean?', h('p', { class: 'small' }, say('Scores run from 0 to 100, and 90 or more is good. They come from Lighthouse, the tool developers use. They move a few points between visits, so don’t chase a perfect 100.', `Lighthouse ${r.lighthouse}, ${r.device} preset with applied (devtools) throttling. PageSpeed Insights uses simulated throttling, so its numbers will differ somewhat.`))),
          h('div', { class: 'row' }, h('button', { class: 'solid', onclick: () => story(r, guess) }, 'Play the story'), h('a', { class: 'quiet', href: '#todo', onclick: jump('todo') }, `See ${many(r.fixes.length, 'fix', 'fixes')}`), h('button', { class: 'quiet', onclick: () => shareCard(r) }, 'Get a picture to share')), h('div', { class: 'row small' }, h('button', { class: 'link', onclick: again }, 'Scan again'), h('button', { class: 'link', onclick: save }, 'Save report')))),
      speedRoom(r, rival), privacyRoom(r), everyoneRoom(r), humanRoom(), hoodRoom(r), todoRoom(r)),
    signoff(),
  ];
}
