// The line of waiting scans, tested with pretend scans so it takes no time.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createApp, CSP } from '../server/index.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function serve(t, options) {
  const app = createApp({ hosted: true, ...options });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  t.after(() => { app.closeAllConnections(); app.close(); });
  return `http://127.0.0.1:${app.address().port}`;
}
const untilCancelled = ({ signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('cancelled'))));
const quick = async ({ input }) => ({ host: input });

test('a visitor who leaves gives up their turn, even if the host never tells us', async (t) => {
  t.mock.method(console, 'error', () => {});
  const base = await serve(t, { runScan: (o) => (o.input === 'slow' ? untilCancelled(o) : quick(o)) });
  const run = 'a'.repeat(20);
  const slow = await fetch(`${base}/api/scan?url=slow&run=${run}`); // stays connected, like a proxy would
  const next = fetch(`${base}/api/scan?url=next`).then((r) => r.text());
  await wait(50);
  assert.equal((await fetch(`${base}/api/cancel?run=wrong`, { method: 'POST' })).status, 204);
  assert.equal(await Promise.race([next, wait(150).then(() => 'waiting')]), 'waiting');
  await fetch(`${base}/api/cancel?run=${run}`, { method: 'POST' });
  assert.match(await next, /event: done/);
  await slow.text();
});
test('leaving while still in line frees the place', async (t) => {
  t.mock.method(console, 'error', () => {});
  const seen = [];
  const base = await serve(t, { runScan: (o) => { seen.push(o.input); return o.input === 'slow' ? untilCancelled(o) : quick(o); } });
  const first = await fetch(`${base}/api/scan?url=slow&run=${'a'.repeat(20)}`);
  const second = await fetch(`${base}/api/scan?url=left&run=${'b'.repeat(20)}`);
  await fetch(`${base}/api/cancel?run=${'b'.repeat(20)}`, { method: 'POST' });
  await fetch(`${base}/api/cancel?run=${'a'.repeat(20)}`, { method: 'POST' });
  await Promise.all([first.text(), second.text()]);
  assert.deepEqual(seen, ['slow']);
});
test('a scan over the time limit lets the next one in', async (t) => {
  t.mock.method(console, 'error', () => {});
  const base = await serve(t, { limitMs: 80, runScan: (o) => (o.input === 'slow' ? untilCancelled(o) : quick(o)) });
  const [slow, next] = await Promise.all(['slow', 'next'].map((u) => fetch(`${base}/api/scan?url=${u}`).then((r) => r.text())));
  assert.match(slow, /timeout/);
  assert.match(next, /event: done/);
});
test('the page is just as locked down on Vercel', () => {
  const { headers } = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url)));
  assert.equal(headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value, CSP);
});
