// Only used when Peel is hosted for other people. Every connection the browser makes goes through this
// proxy, which looks the name up itself and connects to that exact address. A page therefore can't
// redirect, embed or DNS-rebind its way into the host's private network.
import http from 'node:http';
import net from 'node:net';
import { resolvePublic } from './target.js';

export async function startGuard() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url);
      if (url.protocol !== 'http:') throw new Error('unsupported');
      const host = await resolvePublic(url.hostname.replace(/^\[|\]$/g, ''));
      const up = http.request({ host, port: url.port || 80, method: req.method, path: url.pathname + url.search, headers: req.headers, setHost: false }, (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      });
      up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
      res.on('close', () => up.destroy());
      req.pipe(up);
    } catch { res.writeHead(403, { 'x-peel-guard': 'blocked' }).end(); }
  });
  server.on('connect', async (req, client, head) => {
    client.on('error', () => client.destroy());
    try {
      const url = new URL(`http://${req.url}`);
      const host = await resolvePublic(url.hostname.replace(/^\[|\]$/g, ''));
      const up = net.connect(Number(req.url.match(/:(\d+)$/)?.[1] ?? 443), host, () => {
        client.write('HTTP/1.1 200 OK\r\n\r\n');
        up.write(head);
        up.pipe(client).pipe(up);
      });
      up.on('error', () => client.destroy());
      client.on('close', () => up.destroy());
    } catch { client.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
  });
  server.on('clientError', (_, s) => s.destroy());
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.close(); server.closeAllConnections(); } };
}
