// What a speed test can't see. The reader gets stuck in a broken shop, and we catch it happening.
import { h, exhibit, many } from '../ui.js';

export function humanRoom() {
  const NAMES = { rage: ['Rage clicks', 'Clicking again and again, because surely it must work.'], dead: ['Dead clicks', 'Clicking something that does nothing.'], pause: ['Hesitation', 'Hovering, unsure what will happen.'] };
  let found, recent, fixed;
  const list = h('ul', { class: 'signals' }), msg = h('p', { class: 'result', role: 'status' }), shop = h('div', { class: 'shop' });
  const fix = h('button', { type: 'button', class: 'solid', onclick: () => { fixed = true; fix.hidden = true; build(); msg.textContent = 'The broken box is hidden. Try buying now.'; } }, 'Hide the broken box');

  function note(kind, el) {
    if (fixed) return;
    const key = `${kind}:${el.dataset.hot}`; found.set(key, (found.get(key) ?? 0) + 1);
    el.classList.add('ring'); el.dataset.kind = NAMES[kind][0];
    const sum = {}; for (const [k, n] of found) sum[k.split(':')[0]] = (sum[k.split(':')[0]] ?? 0) + n;
    list.replaceChildren(...Object.entries(sum).map(([k, n]) => h('li', { class: k }, h('b', null, n), h('div', null, h('strong', null, NAMES[k][0]), h('span', null, NAMES[k][1])))));
    if (found.size >= 2 || sum.rage || sum.dead > 2) { fix.hidden = false; msg.textContent = 'Caught you struggling. A speed test never taps, so it would miss this.'; }
  }
  function build() {
    const apply = h('button', { type: 'button', class: 'quiet', 'data-hot': 'apply' }, 'Apply');
    const buy = h('button', { type: 'button', class: 'solid', 'data-hot': 'buy' }, 'Place order');
    shop.replaceChildren(h('div', { class: 'kettle', 'aria-hidden': 'true' }, '🫖'), h('p', null, h('b', null, 'Tea kettle'), ' $49'),
      fixed ? '' : h('div', { class: 'coupon' }, h('span', null, 'TEA10'), apply), buy);
    buy.addEventListener('click', () => { if (fixed) { shop.replaceChildren(h('div', { class: 'sold' }, h('b', null, 'Sold!'), h('span', null, 'Fixed without waiting for a new release.'))); msg.textContent = ''; again.hidden = false; } });
  }
  shop.addEventListener('click', (e) => {
    const el = e.target.closest('[data-hot]'); if (!el || fixed) return;
    el.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 120);
    const now = performance.now(); recent = recent.filter((x) => x.el === el && now - x.t < 1200); recent.push({ el, t: now });
    if (recent.length >= 3) { note('rage', el); recent = []; } else note('dead', el);
  });
  let timer; const over = (e) => { clearTimeout(timer); const el = e.target.closest?.('[data-hot]'); if (el && e.pointerType === 'mouse') timer = setTimeout(() => el.isConnected && note('pause', el), 2000); };
  shop.addEventListener('pointerover', over); shop.addEventListener('pointerdown', () => clearTimeout(timer)); shop.addEventListener('pointerleave', () => clearTimeout(timer));
  const again = h('button', { type: 'button', class: 'quiet', onclick: () => reset() }, 'Break it again');
  function reset() { found = new Map(); recent = []; fixed = false; fix.hidden = again.hidden = true; list.replaceChildren(); msg.textContent = 'Go on, use your coupon.'; build(); }
  reset();
  return h('section', { id: 'people', class: 'room mint' }, h('h2', null, 'What can’t a robot see?'),
    exhibit('Buy this kettle with your coupon', h('p', null, 'Peel sends one robot, and it never taps anything. You’re a person. Have a go.'),
      [h('div', { class: 'stuck' }, shop, h('div', null, msg, list, h('div', { class: 'row' }, fix, again)))],
      h('p', { class: 'made' }, h('a', { href: 'https://datsnip.com/?ref=peel', target: '_blank', rel: 'noopener' }, 'Datsnip'), ' spots this on real sites, with real visitors, and lets you hide or fix it on the spot. We make it, so we’re biased.'),
      h('p', { class: 'small' }, 'It’s a different job from the rest of this page. It won’t make a slow page load faster, and the lasting fix still belongs in your code. If a site uses Datsnip, Peel counts it as a tracker like any other, because it measures visitors.')));
}
