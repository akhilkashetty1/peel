// Full scans of the terrible test site with a real browser. Needs Chrome, not the internet.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './site.js';
import { scan } from '../server/scan.js';
import { totalScore } from '../public/score.js';

let site;
before(async () => { site = await startSite(); });
after(() => site.close());
async function run(path, o = {}) {
  const events = [];
  try {
    const report = await scan({ input: site.url + path, device: 'mobile', force: false, hosted: false, signal: new AbortController().signal, emit: (type, d) => events.push({ type, ...d }), ...o });
    return { report, kind: events.find((e) => e.type === 'wall')?.kind, events };
  } catch (e) { if (!e.code) throw e; return { kind: e.code, events }; }
}
test('a full report finds what was planted', async () => {
  const { report: r, events } = await run('/');
  const before = events.slice(0, events.findIndex((e) => e.id === 'measure')).filter((e) => e.type === 'shot');
  assert.ok(before.length >= 2, 'the page is shown while it is still loading, then again once settled');
  assert.ok(r.metrics.tbt > 400, `freeze ${r.metrics.tbt}`);
  assert.ok(r.metrics.cls > 0.1, `jump ${r.metrics.cls}`);
  assert.deepEqual(r.cookies.map((c) => c.name).sort(), ['PHPSESSID', '_ga']);
  assert.deepEqual(r.prints, ['canvas']);
  assert.deepEqual(r.storage.local, ['visitor']);
  assert.ok(r.film.length >= 1 && r.shot);
  for (const id of ['image-alt', 'button-name', 'early-cookies', 'headers']) assert.ok(r.fixes.some((f) => f.id === id), id);
  assert.ok(Math.abs(totalScore(r.metrics, 'mobile') - r.scores.performance) <= 1, 'our mixer agrees with Lighthouse');
});
test('a page that never goes quiet still gets a speed score, marked as an estimate', async () => {
  const { report: r } = await run('/busy', { measureMs: 12000 });
  assert.equal(r.estimated, true);
  assert.ok(r.metrics.tbt > 500 && r.longestTask >= 100, `froze ${r.metrics.tbt}, longest ${r.longestTask}`);
  assert.equal(typeof r.scores.performance, 'number');
  assert.ok(r.notes.some((n) => /our estimate/.test(n)));
});
