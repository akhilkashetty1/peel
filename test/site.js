// A deliberately terrible website, so every part of Peel has something to find without touching the internet.
import http from 'node:http';

const svg = (w, h, c) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/></svg>`;
const page = `<!doctype html><html><head><title>Terrible Tea Shop</title><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="/slow.css"><style>.card:has(img){container-type:inline-size;color:oklch(.4 .1 200)}body{font-family:sans-serif}</style></head>
<body><h1>Terrible Tea Shop</h1><p style="color:#ccc">Faint text nobody can read, about our finest teas from around the world.</p>
<div id="ad"></div><img src="/hero.svg"><p>Our tea is delivered late, and so is this page. Please enjoy the wait while everything moves.</p><a href="/x"></a><button></button>
<script>
localStorage.setItem('visitor','42');
setTimeout(()=>{const e=performance.now()+700;while(performance.now()<e);},300);
setTimeout(()=>{document.getElementById('ad').innerHTML='<div style="height:260px;background:gold">Surprise!</div>'},1200);
const c=document.createElement('canvas');c.width=200;c.height=50;c.getContext('2d').fillText('hi',5,5);c.toDataURL();
</script></body></html>`;

const html = (body, extra = {}) => ({ status: 200, type: 'text/html', body, ...extra });
const ROUTES = {
  '/': html(page, { headers: { 'set-cookie': ['_ga=GA1.1.1; Max-Age=63072000', 'PHPSESSID=abc; HttpOnly'] } }),
  '/slow.css': { type: 'text/css', body: 'body{margin:20px}', delay: 500 },
  '/hero.svg': { type: 'image/svg+xml', body: svg(360, 300, '#7a4'), delay: 400 },
  '/account': { status: 302, headers: { location: '/login?next=/account' }, body: '' },
  '/login': html('<title>Sign in</title><h1>Sign in</h1><form><input type="email"><input type="password"><button>Go</button></form>'),
  '/basic': html('no', { status: 401, headers: { 'www-authenticate': 'Basic' } }),
  '/gone': html('<h1>Not found</h1><p>Sorry, there is nothing here at all.</p>', { status: 404 }),
  '/broken': html('<h1>Oops, something broke</h1>', { status: 503 }),
  '/blank': html('<div id="root"></div>'),
  '/robot': html('<title>Just a moment...</title>Verifying you are human', { status: 403 }),
  '/busy': html('<title>Busy</title><h1>Busy page</h1><p>This page keeps itself occupied and never lets the browser rest.</p><script>setInterval(()=>{const e=performance.now()+120;while(performance.now()<e);},500)</script>'),
  '/loop': { status: 302, headers: { location: '/loop' }, body: '' },
  '/file.pdf': { type: 'application/pdf', body: '%PDF-1.4' },
  '/file.zip': { type: 'application/zip', headers: { 'content-disposition': 'attachment' }, body: 'PK' },
};
export function startSite(port = 0) {
  const server = http.createServer((req, res) => {
    const r = ROUTES[new URL(req.url, 'http://x').pathname] ?? { status: 404, type: 'text/plain', body: 'no' };
    setTimeout(() => res.writeHead(r.status ?? 200, { ...(r.type && { 'content-type': r.type }), ...r.headers }).end(r.body), r.delay ?? 0);
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => { server.close(); server.closeAllConnections(); } })));
}
