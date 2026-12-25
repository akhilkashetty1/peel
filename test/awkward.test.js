// Pages that can't be scanned, opened in a real browser.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './site.js';
import { scan } from '../server/scan.js';
import { startGuard } from '../server/guard.js';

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
test('awkward pages are explained', async (t) => {
  for (const [path, kind] of Object.entries({ '/account': 'login', '/basic': 'login', '/gone': 'missing', '/broken': 'server', '/blank': 'blank', '/robot': 'bot', '/loop': 'loop', '/file.zip': 'download', '/file.pdf': 'not-html' })) {
    await t.test(path, async () => assert.equal((await run(path)).kind, kind));
  }
});
test('hosted mode refuses this computer', async () => assert.equal((await run('/', { hosted: true })).kind, 'private'));
test('the guard proxy refuses private addresses', async () => {
  const guard = await startGuard();
  const { default: http } = await import('node:http');
  const status = await new Promise((ok) => http.get({ host: '127.0.0.1', port: new URL(guard.url).port, path: site.url + '/' }, (r) => { r.resume(); ok(r.statusCode); }));
  guard.close();
  assert.equal(status, 403);
});
test('cancelling stops the scan', async () => {
  const a = new AbortController();
  setTimeout(() => a.abort(), 1500);
  assert.equal((await run('/', { signal: a.signal })).kind, 'cancelled');
});
