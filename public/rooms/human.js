// What a speed test can't see. The reader gets stuck in a broken shop, we catch it, they fix it and prove it:
// the same three steps Datsnip uses on real sites, here with a pretend shop and pretend visitors.
import { h, exhibit, many, calm } from '../ui.js';
import { ghost, datsnip, outside } from '../ghost.js';
import { chanceToBeat, convincing } from '../odds.js';

const NAMES = { rage: ['Rage clicks', 'Again and again. Surely it must work.'], dead: ['Dead clicks', 'You clicked. Nothing happened.'], pause: ['Hesitation', 'Hovering, unsure what will happen.'] };
const STEPS = [['spot', 'Spot'], ['help', 'Help'], ['prove', 'Prove']];

function game() {
  let found, recent, repair, days, stopRun = () => {};
  const steps = h('ol', { class: 'spots' }, STEPS.map(([id, name]) => h('li', { 'data-id': id }, name)));
  const shop = h('div', { class: 'shop' }), says = h('p', { class: 'bubble', role: 'status' }), list = h('ul', { class: 'signals' }), acts = h('div', { class: 'acts' });
  const side = h('div', { class: 'side' }, h('div', { class: 'companion' }, ghost(), says), list, acts);
  const stage = h('div', { class: 'stuck' }, shop, side), root = h('div', { class: 'snipgame' }, steps, stage);
  const at = (id) => { let past = true; for (const li of steps.children) { if (li.dataset.id === id) past = false; li.className = li.dataset.id === id ? 'now' : past ? 'past' : ''; } root.dataset.step = id; };
  const act = (name, note, onclick) => h('button', { type: 'button', class: 'act', onclick }, h('b', null, name), h('span', null, note));

  function shelf() {
    const apply = h('button', { type: 'button', class: 'quiet', 'data-hot': 'apply' }, 'Apply'), buy = h('button', { type: 'button', class: 'solid', 'data-hot': 'buy' }, 'Place order');
    shop.replaceChildren(h('div', { class: 'kettle', 'aria-hidden': 'true' }, '🫖'), h('p', null, h('b', null, 'Tea kettle'), ' $49'),
      repair === 'hide' ? '' : h('div', { class: 'coupon' }, h('span', null, 'TEA10'), apply),
      repair === 'hint' ? h('p', { class: 'hint' }, 'Codes are having a day off. You can order without one.') : '', buy);
  }
  function note(kind, el) {
    const key = `${kind}:${el.dataset.hot}`; found.set(key, (found.get(key) ?? 0) + 1);
    el.classList.add('ring'); el.dataset.kind = NAMES[kind][0];
    const sum = {}; for (const [k, n] of found) sum[k.split(':')[0]] = (sum[k.split(':')[0]] ?? 0) + n;
    list.replaceChildren(...Object.entries(sum).map(([k, n]) => h('li', { class: k }, h('b', null, n), h('div', null, h('strong', null, NAMES[k][0]), h('span', null, NAMES[k][1])))));
    if (root.dataset.step === 'spot' && (found.size >= 2 || sum.rage || sum.dead > 2)) help();
  }

  function spot() {
    stopRun(); clearInterval(days); found = new Map(); recent = []; repair = null;
    at('spot'); stage.replaceChildren(shop, side); list.replaceChildren(); acts.replaceChildren(); shelf();
    says.textContent = 'Use your coupon, then buy the kettle. I’ll just watch.';
  }
  function help() {
    at('help');
    says.textContent = 'Spotted! You’re stuck, and a speed test would never know. What now?';
    const fix = (how) => () => { clearInterval(days); repair = how; list.replaceChildren(); acts.replaceChildren(); shelf(); says.textContent = 'Done, and nobody waited for a release. Try buying now.'; shop.querySelector('[data-hot=buy]').focus({ preventScroll: true }); };
    acts.replaceChildren(act('Hide the broken box', 'One click', fix('hide')), act('Leave visitors a hint', 'One sentence', fix('hint')),
      act('File a ticket', 'And wait', (e) => {
        e.currentTarget.disabled = true; let d = 0;
        const tick = () => { d++; says.textContent = d < 14 ? `Day ${d}. Still broken. Visitors still stuck.` : 'Two weeks later: “moved to next sprint”. Pick another?'; if (d >= 14) clearInterval(days); };
        tick(); days = setInterval(tick, calm.matches ? 900 : 380);
      }));
  }
  function sold() {
    shop.replaceChildren(h('div', { class: 'sold' }, h('b', null, 'Sold!'), h('span', null, 'One happy visitor.')));
    says.textContent = 'But was it the fix, or just luck? Let’s find out.';
    acts.replaceChildren(h('button', { type: 'button', class: 'solid', onclick: prove }, 'Prove it'));
    acts.firstChild.focus({ preventScroll: true });
  }
  function prove() {
    at('prove');
    const lane = (name, sub) => { const n = h('b', null, '0'), of = h('span', null, 'sales'), crowd = h('div', { class: 'people', 'aria-hidden': 'true' }); return { n, of, crowd, el: h('div', { class: 'half' }, h('strong', null, name), h('small', null, sub), crowd, h('p', null, n, ' ', of)) }; };
    const A = lane('A', 'Broken box'), B = lane('B', repair === 'hide' ? 'Box hidden' : 'With a hint');
    const chance = h('b', null, '–'), bar = h('span', { class: 'meter' }), word = h('span', null, 'Chance that B is really better');
    const run = (count) => {
      stopRun(); const a = { seen: 0, sold: 0 }, b = { seen: 0, sold: 0 }, half = count / 2, turns = calm.matches ? 1 : 40;
      A.crowd.replaceChildren(); B.crowd.replaceChildren(); says.textContent = 'Half see A, half see B. Watch…';
      for (const x of acts.querySelectorAll('.act')) x.disabled = true;
      let i = 0; const timer = setInterval(() => {
        i++;
        for (const [side, lane, odds] of [[a, A, 0.05], [b, B, 0.08]]) {
          const upto = Math.round(half * i / turns); let won = 0;
          while (side.seen < upto) { side.seen++; if (Math.random() < odds) won++; }
          side.sold += won; lane.n.textContent = side.sold; lane.of.textContent = `sold to ${many(side.seen, 'visitor')}`;
          for (let k = 0; k < Math.min(won, 3) && lane.crowd.childElementCount < 60; k++) lane.crowd.append(h('i'));
        }
        const c = chanceToBeat(a, b); chance.textContent = `${Math.min(99, Math.max(1, Math.round(c * 100)))}%`; bar.style.setProperty('--v', chance.textContent);
        if (i < turns) return;
        stopRun(); const sure = convincing(a, b);
        bar.dataset.sure = sure;
        says.textContent = sure ? (c > 0.5 ? 'B wins. That’s very unlikely to be luck.' : 'A won?! It happens now and then. Run it again.') : 'Too early to call. Could still be luck. Try more visitors.';
      }, 70);
      stopRun = () => { clearInterval(timer); stopRun = () => {}; for (const x of acts.querySelectorAll('.act')) x.disabled = false; };
    };
    stage.replaceChildren(h('div', { class: 'halves' }, A.el, B.el, h('div', { class: 'chance' }, word, h('div', null, bar, chance))), side);
    list.replaceChildren(); says.textContent = 'How many pretend visitors should we ask?';
    acts.replaceChildren(act('100 visitors', 'Quick look', () => run(100)), act('4,000 visitors', 'Be patient', () => run(4000)), h('button', { type: 'button', class: 'link', onclick: spot }, 'Break the shop again'));
  }

  shop.addEventListener('click', (e) => {
    const el = e.target.closest('[data-hot]'); if (!el) return;
    if (repair && el.dataset.hot === 'buy') return sold();
    el.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 120);
    const now = performance.now(); recent = recent.filter((x) => x.el === el && now - x.t < 1200); recent.push({ el, t: now });
    if (repair) return;
    if (recent.length >= 3) { note('rage', el); recent = []; } else note('dead', el);
  });
  let timer; const hush = () => clearTimeout(timer);
  shop.addEventListener('pointerover', (e) => { hush(); const el = e.target.closest?.('[data-hot]'); if (el && !repair && e.pointerType === 'mouse') timer = setTimeout(() => el.isConnected && !repair && note('pause', el), 2000); });
  shop.addEventListener('pointerdown', hush); shop.addEventListener('pointerleave', hush);
  addEventListener('hashchange', () => { stopRun(); clearInterval(days); hush(); }, { once: true });
  spot();
  return root;
}

export function humanRoom({ alone = false } = {}) {
  return h('section', { id: 'people', class: 'room snip' }, h(alone ? 'h1' : 'h2', null, alone ? 'Break our shop' : 'What can’t a robot see?'),
    exhibit(alone ? 'Then fix it in a minute' : 'You, getting stuck', h('p', null, 'Robots measure speed. They never get annoyed. You do, so have a go.'), [game()],
      h('p', { class: 'made' }, 'This is ', h('b', null, 'Datsnip'), ' in miniature. On a real site it takes one snippet, then the same three steps.'),
      h('div', { class: 'row' }, outside(datsnip('shop', '/play'), 'solid', 'Try the real thing'), outside(datsnip('shop'), 'quiet', 'Visit Datsnip')),
      h('p', { class: 'small' }, 'We make both Peel and Datsnip, so we’re biased. The shop, its visitors and their odds are made up. Datsnip won’t make a slow page load faster, and lasting fixes still belong in your code. If a site uses Datsnip, Peel counts it as a tracker like any other.')));
}

/** The bottom of every page: what Peel is, and who it comes from. */
export const signoff = () => h('footer', { class: 'signoff' }, ghost(), h('div', null,
  h('p', { class: 'big' }, 'Peel shows what a page does.', h('br'), h('em', null, 'Datsnip shows where people get stuck on it.')),
  h('div', { class: 'row' }, outside(datsnip('footer', '/play'), 'solid', 'Try Datsnip live'), h('a', { class: 'quiet', href: 'https://github.com/akhilkashetty1/peel', target: '_blank', rel: 'noopener' }, 'Peel’s code on GitHub')),
  h('p', { class: 'small' }, 'Peel is a free, open source tool made by Datsnip. It never changes a score or a fix.')));
