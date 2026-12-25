import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { scan } from './scan.js';
import { Stop } from './target.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const LIMIT_MS = 150_000;
const HOSTED_LIMIT_MS = 110_000;
const WINDOW_MS = 600_000;
const PER_WINDOW = 8;

export function createApp({ hosted = false, runScan = scan, limitMs = hosted ? HOSTED_LIMIT_MS : LIMIT_MS } = {}) {
  const running = new Map(); // the visitor's own random id for a scan -> how to cancel it
  const visits = new Map(); // visitor address -> recent scan times, hosted mode only
  const queue = []; // one scan at a time: two at once would slow each other down and spoil the scores
  let busy = false;

  function tooMany(req) {
    const who = req.headers['x-real-ip'] ?? req.socket.remoteAddress, now = Date.now();
    if (visits.size > 5000) visits.clear();
    const recent = (visits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
    const over = recent.length >= PER_WINDOW;
    if (!over) recent.push(now);
    visits.set(who, recent);
    return over;
  }

  const next = async () => {
    if (busy || !queue.length) return;
    busy = true;
    const job = queue.shift();
    queue.forEach((j, i) => j.emit('queued', { ahead: i + 1 }));
    try { await job.run(); } finally { busy = false; next(); }
  };

  function startScan(req, res, q) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    res.flushHeaders(); // otherwise someone waiting in line hears nothing until the first heartbeat
    const abort = new AbortController();
    const emit = (type, data) => { if (!res.writableEnded && !res.destroyed) res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`); };
    const beat = setInterval(() => res.write(': still here\n\n'), 15000);
    const job = {
      emit,
      run: async () => {
        if (abort.signal.aborted) return;
        let late = false;
        const timer = setTimeout(() => { late = true; abort.abort(); }, limitMs);
        try {
          const report = await runScan({ input: q.get('url'), device: q.get('device') === 'desktop' ? 'desktop' : 'mobile', force: q.get('force') === '1', hosted, signal: abort.signal, emit });
          if (report) {
            // Nothing is stored here: the report lives in the visitor's own browser.
            emit('done', { id: randomUUID(), ...report });
          }
        } catch (e) {
          if (!(e instanceof Stop)) console.error(e);
          if (late) emit('stop', { code: 'timeout', title: 'This page never settled down', message: 'We stopped so the next person could have a turn. It may be loading things endlessly.' });
          else if (e instanceof Stop) emit('stop', { code: e.code, title: e.title, message: e.message, ...e.extra });
          else emit('stop', { code: 'unknown', title: 'The scan broke', message: 'That’s our fault, not yours. Try once more.' });
        } finally { clearTimeout(timer); clearInterval(beat); res.end(); }
      },
    };
    const id = q.get('run');
    const cancel = () => {
      clearInterval(beat);
      abort.abort();
      if (running.get(id) === cancel) running.delete(id);
      const i = queue.indexOf(job);
      if (i >= 0) { queue.splice(i, 1); res.end(); }
    };
    if (/^[\w-]{16,64}$/.test(id ?? '') && !running.has(id)) running.set(id, cancel);
    res.on('close', cancel);
    if (hosted && tooMany(req)) { emit('stop', { code: 'limit', title: 'Time for a breather', message: `That’s ${PER_WINDOW} scans in ten minutes. Try again shortly, or run Peel on your own computer without limits.` }); return res.end(); }
    if (queue.length >= (hosted ? 4 : 20)) { emit('stop', { code: 'full', title: 'Lots of people are scanning', message: 'Try again in a few minutes.' }); return res.end(); }
    queue.push(job);
    if (busy) emit('queued', { ahead: queue.length });
    next();
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    // Stops other websites from driving a copy running on someone's own computer.
    const hostOk = hosted || /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '');
    const siteOk = !url.pathname.startsWith('/api/') || ['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site']);
    if (!hostOk || !siteOk) return res.writeHead(403).end('Not allowed');
    // Some hosts never tell us a visitor has left, so the page says so itself.
    if (url.pathname === '/api/cancel' && req.method === 'POST') { running.get(url.searchParams.get('run'))?.(); req.resume(); return res.writeHead(204).end(); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (url.pathname === '/api/scan') return startScan(req, res, url.searchParams);
    const base = path.join(root, 'public');
    let file;
    try { file = path.join(base, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)); } catch { return res.writeHead(400).end(); }
    if (!file.startsWith(base + path.sep)) return res.writeHead(404).end('Not found');
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': url.pathname.startsWith('/fonts/') ? 'max-age=31536000, immutable' : 'no-cache' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 4321);
  // Listening beyond this computer switches on the private-network guard.
  const hosted = process.env.PEEL_HOSTED === '1' || !['127.0.0.1', 'localhost', '::1'].includes(host);
  createApp({ hosted }).listen(port, host, () => {
    // In a container we start as root only to open port 80, then give that power up before any page is visited.
    if (process.env.PEEL_USER && process.getuid?.() === 0) {
      process.initgroups(process.env.PEEL_USER, process.env.PEEL_USER);
      process.setgid(process.env.PEEL_USER);
      process.setuid(process.env.PEEL_USER);
    }
    console.log(`Peel is ready at http://localhost:${port}${hosted ? ' (hosted mode: private addresses blocked)' : ''}`);
  });
}
