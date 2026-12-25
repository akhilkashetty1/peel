import { h, say, choices, copy, many, face } from '../ui.js';
import { totalScore, band } from '../score.js';

const EFFORT = ['', 'Small job', 'Medium job', 'Big job'];
const gain = (f) => (f.points > 0 ? `up to +${f.points} ${f.area === 'Speed' ? 'speed' : f.area.toLowerCase()}` : null);
const ticket = (r, f) => [`## ${f.title}`, '', f.why, '', `- Page: ${r.finalUrl}`, `- Area: ${f.area}`, `- Who: ${f.who}`, `- Effort: ${EFFORT[f.effort]}`, gain(f) && `- Possible gain: ${gain(f)} points`, `- Technical name: ${f.dev}`, '', f.advice, ...(f.where.length ? ['', 'Where:', ...f.where.map((w) => `- \`${w.replace(/`/g, '')}\``)] : [])].filter((x) => x !== null && x !== false).join('\n');

export function todoRoom(r) {
  const list = h('div', { class: 'todos' });
  let quick = 'all', shown = r.fixes;
  const people = { all: () => true, quick: (f) => f.effort === 1, words: (f) => /Writer|Designer|Marketing/.test(f.who), dev: (f) => /Developer|developer|osting/.test(f.who) };
  // Tick a fix and the scores climb. Speed fixes overlap, so per number we count only the biggest saving.
  const done = new Set(), GOALS = [['Speed', 'performance'], ['Accessibility', 'accessibility'], ['Good habits', 'practices'], ['Search', 'seo']].filter(([, k]) => r.scores[k] != null);
  const dials = GOALS.map(([area, k]) => { const n = h('b'), f = h('span'), bar = h('span', { class: 'meter' }); return { area, k, n, f, bar, el: h('div', null, f, h('div', null, h('span', null, area), n, bar)) }; });
  const count = () => {
    for (const d of dials) {
      const now = r.scores[d.k], mine = r.fixes.filter((f) => done.has(f.id) && f.area === d.area); let v = now;
      if (d.k === 'performance') { const m = { ...r.metrics }, best = {}; for (const f of mine) for (const [k, x] of Object.entries(f.saves ?? {})) best[k] = Math.max(best[k] ?? 0, x); for (const k in best) m[k] = Math.max(0, m[k] - best[k]); v = now + Math.max(0, totalScore(m, r.device) - totalScore(r.metrics, r.device)); } else v = now + mine.reduce((s, f) => s + f.points, 0);
      v = Math.min(100, v); const b = band(v);
      d.n.textContent = v > now ? `${now} → ${v}` : now; d.el.className = b; d.bar.style.setProperty('--v', `${v}%`); d.f.replaceChildren(face(b));
    }
  };
  const go = () => {
    shown = r.fixes.filter(people[quick]);
    list.replaceChildren(...(shown.length ? shown : []).map((f) => {
      const c = h('button', { type: 'button', class: 'quiet', onclick: () => copy(ticket(r, f), c) }, 'Copy as a ticket');
      const tick = h('input', { type: 'checkbox', 'aria-label': `Pretend this is fixed: ${f.title}`, onchange: () => { if (tick.checked) done.add(f.id); else done.delete(f.id); row.classList.toggle('done', tick.checked); count(); } });
      tick.checked = done.has(f.id);
      const row = h('div', { class: tick.checked ? 'todo done' : 'todo' }, tick, h('details', null, h('summary', null, h('span', { class: 't' }, say(f.title, f.dev)), h('span', { class: 'meta' }, [f.area, EFFORT[f.effort], gain(f)].filter(Boolean).join(' · '))),
        h('div', { class: 'more' }, h('p', null, f.why), h('p', null, h('b', null, 'Who can do it: '), f.who), h('p', { class: 'dev' }, f.advice),
          f.where.length ? [h('b', null, 'Where'), h('ul', null, f.where.map((w) => h('li', null, h('code', null, w))))] : null, c)));
      return row;
    }));
    if (!shown.length) list.append(h('p', null, r.fixes.length ? 'Nothing in this group.' : 'Nothing to fix. Lovely work.'));
  };
  go(); count();
  const all = h('button', { type: 'button', class: 'solid', onclick: () => copy(`# Fixes for ${r.finalUrl}\n\n${shown.map((f) => ticket(r, f)).join('\n\n')}`, all) }, 'Copy this list');
  return h('section', { id: 'todo', class: 'room paper' }, h('h2', null, 'What to fix, in order'),
    h('p', { class: 'lead' }, r.fixes.length ? 'Tick one to pretend it’s fixed.' : ''), h('div', { class: 'dials', role: 'status' }, dials.map((d) => d.el)),
    h('div', { class: 'row' }, choices('Show', [['Everything', 'all'], ['Small jobs', 'quick'], ['For writers and designers', 'words'], ['For developers', 'dev']], (v) => { quick = v; go(); }), all), list,
    h('p', { class: 'small' }, `Scanned ${new Date(r.at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}, signed out, one visit from one place. Predicted scores are estimates. Your visitors’ experience will vary.`));
}
