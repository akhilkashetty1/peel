// One scan: open the page like a visitor, watch everything, then let Lighthouse measure it.
import fs from 'node:fs';
import net from 'node:net';
import { chromium, firefox, webkit, devices } from 'playwright-core';
import lighthouse, { desktopConfig } from 'lighthouse';
import { TraceProcessor } from 'lighthouse/core/lib/tracehouse/trace-processor.js';
import { normalise, resolvePublic, Stop } from './target.js';
import { startGuard } from './guard.js';
import { wall, explainFailure } from './classify.js';
import { groupCompanies, describeCookie, securityChecks, findFeatures, latestBrowsers } from './knowledge.js';
import { buildFixes } from './fixes.js';
import { freezeEstimate, totalScore } from '../public/score.js';

const MOBILE = { ...devices['Pixel 7'] };
const DESKTOP = { viewport: { width: 1350, height: 940 } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, fallback) => Promise.race([p, wait(ms).then(() => fallback)]);
const freePort = () => new Promise((ok, no) => {
  const s = net.createServer().on('error', no).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

/** A browser server rather than a plain launch, because only that can be killed outright when it hangs. */
async function launchChrome(args, proxy) {
  // The browser gets no environment secrets. PEEL_NO_SANDBOX is for containers that are already isolated VMs.
  const { PATH, HOME, TMPDIR, LANG } = process.env;
  const env = Object.fromEntries(Object.entries({ PATH, HOME, TMPDIR, LANG }).filter(([, v]) => v));
  const opts = { host: '127.0.0.1', args, proxy, timeout: 15000, env, chromiumSandbox: process.env.PEEL_NO_SANDBOX !== '1' };
  try { return await chromium.launchServer({ ...opts, channel: 'chrome' }); } catch (first) {
    if (!fs.existsSync(chromium.executablePath())) {
      if (/not found|Executable doesn't exist/i.test(first.message)) throw new Stop('no-browser', 'Peel needs Chrome', 'Install Google Chrome, or run “npx playwright-core install chromium”, then try again.');
      throw first;
    }
    return chromium.launchServer({ ...opts, channel: 'chromium' });
  }
}

/** @param {{input:string,device:'mobile'|'desktop',force:boolean,hosted:boolean,signal:AbortSignal,emit:(type:string,data:object)=>void}} o */
export async function scan(o) {
  const { signal } = o;
  const open = []; // everything that must be gone when the scan ends, however it ends
  let tidying;
  const tidy = () => (tidying ??= within(Promise.allSettled(open.splice(0).reverse().map((close) => close())), 5000));
  let stop;
  // Lighthouse can wait forever on a browser that has gone, so an abort must win without its help.
  const aborted = new Promise((_, no) => { stop = () => tidy().then(() => no(new Stop('cancelled', 'Scan cancelled', ''))); });
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop);
  const work = run({ ...o, own: (close) => (tidying ? close() : open.push(close)) });
  work.catch(() => {});
  try { return await Promise.race([work, aborted]); } finally {
    signal.removeEventListener('abort', stop);
    await tidy();
  }
}

async function run({ input, device, force, hosted, signal, emit, own, measureMs }) {
  // A hosted copy is shared, so it lingers less. Pages still busy after that get an estimated speed score.
  const pace = hosted ? { load: 7000, idle: 2500, settle: 1000, measure: 30000 } : { load: 12000, idle: 5000, settle: 1500, measure: 45000 };
  const target = normalise(input);
  let { url } = target;
  if (hosted) {
    await resolvePublic(url.hostname.replace(/^\[|\]$/g, '')).catch((e) => {
      throw e.code === 'EPRIVATE' ? new Stop('private', 'That address is private', 'This hosted copy only visits public websites. Run Peel on your own computer to scan local ones.') : explainFailure('NAME_NOT_RESOLVED', url.host);
    });
  }
  const guard = hosted ? await startGuard() : null;
  const proxy = guard ? { server: guard.url, bypass: '<-loopback>' } : undefined;
  if (guard) own(() => guard.close());
  try {
    emit('step', { id: 'open' });
    let port, browser;
    // Now and then Chrome doesn't start, or starts but never opens a tab. Waiting doesn't help; another Chrome does.
    for (let tries = 0; !browser; tries++) {
      port = await freePort();
      let chrome;
      try {
        // WebRTC could otherwise send traffic around the guard proxy.
        chrome = await launchChrome([`--remote-debugging-port=${port}`, ...(hosted ? ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'] : [])], proxy);
        const mine = chrome;
        own(() => mine.kill());
        if (signal.aborted) throw new Stop('cancelled', 'Scan cancelled', '');
        const fresh = await chromium.connect(chrome.wsEndpoint(), { timeout: 10000 });
        if (!await within(fresh.newPage().then((p) => p.close()).then(() => true), 6000, false)) throw new Error('no tab');
        browser = fresh;
      } catch (e) {
        if (e instanceof Stop || signal.aborted) throw e;
        if (tries) throw new Stop('browser', 'Our browser didn’t start', 'That’s on us, not the site. Try again in a moment.');
        if (chrome) await within(chrome.kill(), 3000);
      }
    }

    let visit;
    try { visit = await visitPage(browser, url, device, emit, pace); } catch (e) {
      // Someone typed a bare name and the site has no https: try the old way before giving up.
      if (target.guessed && url.protocol === 'https:' && /CONNECTION_REFUSED|SSL_PROTOCOL|CONNECTION_CLOSED|TIMED_OUT|Timeout/i.test(e.message)) {
        url = new URL(url.href.replace(/^https/, 'http'));
        visit = await visitPage(browser, url, device, emit, pace);
      } else throw e;
    }
    const w = wall({ ...visit.facts, requestedUrl: url.href });
    if (w && !(force && w.canForce)) {
      const home = new URL(url).origin + '/';
      emit('wall', { ...w, shot: visit.shot, finalUrl: visit.facts.finalUrl, home: w.kind !== 'bot' && url.pathname !== '/' ? home : null });
      return null;
    }

    emit('step', { id: 'measure' });
    const measured = await lighthouse(url.href, { port, output: 'json', logLevel: 'silent', throttlingMethod: 'devtools', maxWaitForLoad: measureMs ?? pace.measure, disableFullPageScreenshot: true, onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], locale: 'en-US' }, device === 'desktop' ? desktopConfig : undefined);
    const lhr = measured?.lhr;
    if (!lhr) throw new Stop('measure', 'The measurement didn’t finish', 'The page opened, but Lighthouse couldn’t measure it. Try again.');

    emit('step', { id: 'browsers' });
    const engines = await otherEngines(url, device, proxy, visit, signal);

    emit('step', { id: 'write' });
    return assemble({ url, device, visit, lhr, trace: measured.artifacts?.Trace, film: filmstrip(measured.artifacts, lhr), engines, walled: w });
  } catch (e) {
    if (signal.aborted) throw new Stop('cancelled', 'Scan cancelled', '');
    // Our own bugs must not be blamed on the site.
    throw e instanceof Stop || e instanceof TypeError || e instanceof ReferenceError ? e : explainFailure(e, url.host);
  }
}

async function visitPage(browser, url, device, emit, pace) {
  const ctx = await browser.newContext({ ...(device === 'mobile' ? MOBILE : DESKTOP), locale: 'en-US', acceptDownloads: false });
  let settled = false;
  try {
    await ctx.addInitScript(watchForFingerprinting);
    const page = await ctx.newPage();
    const requests = [], css = [], types = new Set(), hosts = new Set();
    let errors = 0, cssBytes = 0;
    page.on('request', (r) => {
      requests.push({ url: r.url(), type: r.resourceType() });
      let host; try { host = new URL(r.url()).hostname; } catch { return; }
      if (host && !hosts.has(host) && hosts.size < 150) {
        hosts.add(host);
        const { companies } = groupCompanies([{ url: r.url() }], url.href);
        emit('host', { host, company: companies[0]?.name ?? null, tracker: companies[0]?.tracker ?? false });
      }
    });
    page.on('response', async (r) => {
      const type = r.headers()['content-type'] ?? '';
      if (/avif|webp/.test(type)) types.add(type.includes('avif') ? 'avif' : 'webp');
      if (type.includes('text/css') && cssBytes < 4e6) {
        const text = await r.text().catch(() => '');
        cssBytes += text.length;
        css.push(text);
      }
    });
    page.on('pageerror', () => errors++);
    page.on('dialog', (d) => d.dismiss().catch(() => {}));

    const jpeg = (p, o) => p.screenshot({ type: 'jpeg', quality: 62, timeout: 10000, animations: 'disabled', scale: 'css', ...o }).then((b) => `data:image/jpeg;base64,${b.toString('base64')}`).catch(() => null);
    // Show the page as soon as it has painted something, rather than after it has settled. A few looks at most, and
    // never in the way: the page is left as it is, and a slow picture is given up on.
    const glimpses = (async () => {
      for (let shown = 0; shown < 3 && !settled;) {
        const painted = await within(page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length > 0), 1000, false).catch(() => false);
        const early = painted && !settled && await jpeg(page, { animations: 'allow', timeout: 2000 });
        if (early && !settled) { emit('shot', { shot: early }); shown++; }
        for (let i = 0; i < (early ? 10 : 2) && !settled; i++) await wait(200);
      }
    })();
    const res = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('load', { timeout: pace.load }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: pace.idle }).catch(() => {});
    await wait(pace.settle);
    settled = true;
    await glimpses;

    const facts = await within(page.evaluate(readPage), 8000, null) ?? { text: '', title: '', meta: {}, tech: [], local: [], session: [], inlineCss: '' };
    const headers = await res.allHeaders().catch(() => res.headers());
    Object.assign(facts, { status: res.status(), headers, contentType: headers['content-type'], finalUrl: page.url() });
    const shot = await jpeg(page);
    if (shot) emit('shot', { shot });
    const cookies = (await ctx.cookies()).map((c) => describeCookie(c, facts.finalUrl));

    // Fetch the sharing picture here, so a reader's own browser never has to contact the scanned site.
    let ogShot = null;
    if (/^https?:/.test(facts.meta.image ?? '')) {
      const p2 = await ctx.newPage();
      const ok = await p2.goto(facts.meta.image, { timeout: 8000 }).then((r) => /image/.test(r.headers()['content-type'] ?? ''), () => false);
      if (ok) ogShot = await jpeg(p2.locator('img').first());
    }
    return { facts, requests: [...requests], cookies, shot, ogShot, errors, css: css.join('\n') + facts.inlineCss, types: [...types] };
  } finally { settled = true; await ctx.close().catch(() => {}); }
}

/* Runs inside the scanned page. */
function watchForFingerprinting() {
  const seen = new Set();
  Object.defineProperty(window, '__peelSeen', { value: seen });
  const wrap = (proto, name, label, when = () => true) => {
    const real = proto?.[name];
    if (typeof real !== 'function') return;
    proto[name] = function (...a) { try { if (when.call(this, a)) seen.add(label); } catch { /* never break the page */ } return real.apply(this, a); };
  };
  wrap(window.HTMLCanvasElement?.prototype, 'toDataURL', 'canvas', function () { return this.width > 15 && this.height > 15; });
  wrap(window.CanvasRenderingContext2D?.prototype, 'getImageData', 'canvas');
  for (const g of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) wrap(g?.prototype, 'getParameter', 'graphics', (a) => a[0] === 37446 || a[0] === 37445);
  wrap(window.OfflineAudioContext?.prototype, 'startRendering', 'audio');
}
function readPage() {
  const meta = (n) => document.querySelector(`meta[name="${n}" i],meta[property="${n}" i]`)?.content?.trim() || null;
  const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
  const html = document.documentElement;
  const has = (s) => Boolean(document.querySelector(s));
  const src = [...document.scripts].map((s) => s.src).join(' ');
  const keys = (k) => { try { return Object.keys(window[k]).slice(0, 60); } catch { return []; } };
  const abs = (u) => { try { return u ? new URL(u, document.baseURI).href : null; } catch { return null; } };
  // Styles added by script leave the <style> tag looking empty.
  const scripted = (sheet) => { try { return [...sheet.cssRules].map((r) => r.cssText).join('\n'); } catch { return ''; } };
  const roots = [...document.querySelectorAll('body *')].slice(0, 400);
  const tech = Object.entries({
    'Next.js': has('#__next,script#__NEXT_DATA__') || /_next\/static/.test(src), Nuxt: Boolean(window.__NUXT__) || /_nuxt\//.test(src),
    React: roots.some((e) => Object.keys(e).some((k) => k.startsWith('__react'))), Vue: has('[data-v-app]') || Boolean(window.__VUE__),
    Angular: has('[ng-version]'), Svelte: has('[class*="svelte-"]'), Astro: has('astro-island'), jQuery: Boolean(window.jQuery),
    WordPress: /wp-(content|includes)/.test(src) || /wordpress/i.test(meta('generator') ?? ''), Shopify: Boolean(window.Shopify), Wix: /wixstatic|parastorage/.test(src),
    Squarespace: Boolean(window.Static?.SQUARESPACE_CONTEXT), Webflow: Boolean(html.dataset.wfSite), Drupal: Boolean(window.Drupal), Tailwind: has('[class*="md:"][class*="flex"]'),
  }).filter(([, v]) => v).map(([k]) => k);
  return {
    title: document.title, lang: html.lang || null, text: (document.body?.innerText ?? '').slice(0, 5000),
    mediaCount: [...document.querySelectorAll('img,svg,canvas,video,iframe')].filter(visible).length,
    passwordVisible: [...document.querySelectorAll('input[type=password]')].some(visible),
    elements: document.querySelectorAll('*').length,
    banner: has('#onetrust-banner-sdk,#CybotCookiebotDialog,#didomi-host,.qc-cmp2-container,#usercentrics-root,#truste-consent-track,[id^="sp_message_container"],.cky-consent-container,#cookie-law-info-bar,.osano-cm-window')
      || Boolean(window.__tcfapi) || [...document.querySelectorAll('button')].some((b) => visible(b) && /^(accept|allow|agree)( all)?( cookies)?$/i.test(b.innerText.trim())),
    local: keys('localStorage'), session: keys('sessionStorage'), prints: [...(window.__peelSeen ?? [])], tech,
    meta: { description: meta('description'), ogTitle: meta('og:title'), ogDescription: meta('og:description'), image: abs(meta('og:image') ?? meta('twitter:image')), site: meta('og:site_name') },
    html: { dialog: has('dialog'), popover: has('[popover]') },
    inlineCss: [...document.querySelectorAll('style')].map((s) => s.textContent.trim() || scripted(s.sheet)).concat([...(document.adoptedStyleSheets ?? [])].map(scripted)).join('\n').slice(0, 2e6),
  };
}

async function otherEngines(url, device, proxy, visit, signal) {
  const out = [{ id: 'chrome', name: 'Chrome and Edge', installed: true, shot: visit.shot, errors: visit.errors }];
  for (const [id, name, type] of [['firefox', 'Firefox', firefox], ['safari', 'Safari', webkit]]) {
    if (!fs.existsSync(type.executablePath())) { out.push({ id, name, installed: false }); continue; }
    if (signal.aborted) break;
    let b;
    try {
      b = await type.launch({ proxy, timeout: 20000 });
      const { isMobile, ...mobile } = MOBILE; // Firefox has no isMobile switch
      const page = await b.newPage({ ...(device === 'mobile' ? { viewport: mobile.viewport, deviceScaleFactor: 2, hasTouch: true } : DESKTOP), locale: 'en-US' });
      let errors = 0;
      page.on('pageerror', () => errors++);
      await page.goto(url.href, { waitUntil: 'load', timeout: 20000 }).catch((e) => { if (!/Timeout/.test(e.message)) throw e; });
      await wait(1500);
      const buf = await page.screenshot({ type: 'jpeg', quality: 62, scale: 'css', timeout: 10000 });
      out.push({ id, name, installed: true, shot: `data:image/jpeg;base64,${buf.toString('base64')}`, errors });
    } catch { out.push({ id, name, installed: true, failed: true }); } finally { await b?.close().catch(() => {}); }
  }
  return out;
}

/** Real frames from the measured load. Lighthouse's own strip has only eight, too few to see the first paint. */
function filmstrip(artifacts, lhr) {
  const m = lhr.audits.metrics?.details?.items?.[0];
  const events = (artifacts?.Trace ?? artifacts?.traces?.defaultPass)?.traceEvents ?? [];
  const start = m?.observedNavigationStartTs;
  const fallback = (lhr.audits['screenshot-thumbnails']?.details?.items ?? []).map((i) => ({ t: i.timing, data: i.data }));
  if (!start) return fallback;
  const frames = [];
  for (const e of events) {
    if (e.name !== 'Screenshot' || !e.args?.snapshot || e.ts < start) continue;
    if (frames.at(-1)?.raw !== e.args.snapshot) frames.push({ t: Math.round((e.ts - start) / 1000), raw: e.args.snapshot });
  }
  if (!frames.length) return fallback;
  const end = Math.max(m.largestContentfulPaint ?? 0, m.speedIndex ?? 0, 1000) * 1.3;
  const inRange = frames.filter((f) => f.t <= end);
  const keep = new Set([inRange[0], inRange.at(-1)]);
  for (const at of [m.firstContentfulPaint, m.largestContentfulPaint]) keep.add(inRange.find((f) => f.t >= at));
  for (let i = 0; i < 22; i++) keep.add(inRange.findLast((f) => f.t <= (end * (i + 1)) / 22));
  for (const f of frames.filter((x) => x.t >= m.largestContentfulPaint && x.t < m.largestContentfulPaint + 2000).slice(0, 6)) keep.add(f);
  keep.delete(undefined);
  return [...keep].sort((a, b) => a.t - b.t).map((f) => ({ t: f.t, data: `data:image/jpeg;base64,${f.raw}` }));
}

/** Every stretch of work on the page's main thread, straight from the recording. */
function mainThreadTasks(trace) {
  try { return TraceProcessor.getMainThreadTopLevelEvents(TraceProcessor.processTrace(trace)).map((e) => ({ startTime: e.start, duration: e.duration })); } catch { return null; }
}

function assemble({ url, device, visit, lhr, trace, film, engines, walled }) {
  const { facts } = visit;
  const val = (id) => lhr.audits[id]?.numericValue ?? null;
  const score = (id) => (lhr.categories[id]?.score == null ? null : Math.round(lhr.categories[id].score * 100));
  const m = lhr.audits.metrics?.details?.items?.[0] ?? {};
  const metrics = { ttfb: m.timeToFirstByte ?? null, fcp: val('first-contentful-paint'), si: val('speed-index'), lcp: val('largest-contentful-paint'), tbt: val('total-blocking-time'), cls: val('cumulative-layout-shift') };
  const net = lhr.audits['network-requests']?.details?.items ?? [];
  const main = (lhr.audits['lcp-breakdown-insight']?.details?.items ?? []).find((i) => i.type === 'node');
  let tasks = lhr.audits['long-tasks']?.details?.items ?? [];
  // Pages that never go quiet get no freeze time from Lighthouse, and so no speed score. Add them up from its recording.
  let speed = score('performance'), estimated = false;
  if (metrics.tbt == null && [metrics.fcp, metrics.si, metrics.lcp, metrics.cls].every((v) => v != null)) {
    const recorded = mainThreadTasks(trace);
    metrics.tbt = freezeEstimate(recorded, metrics.fcp);
    if (recorded) tasks = recorded;
    if (metrics.tbt != null && speed == null) { speed = totalScore(metrics, device); estimated = true; }
  }
  const { own, companies } = groupCompanies(visit.requests, facts.finalUrl);
  const security = securityChecks(facts.finalUrl, facts.headers);
  const local = /^http:\/\/(localhost|127\.)/.test(facts.finalUrl);
  const notes = [];
  if (walled) notes.push(`Heads up: ${walled.title.toLowerCase()}. Everything below describes the page we were shown instead.`);
  const plain = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  if (plain(facts.finalUrl) !== plain(url.href)) notes.push(`The site sent us on to ${facts.finalUrl}.`);
  if (lhr.runtimeError?.message) notes.push('Lighthouse couldn’t measure this page fully, so some speed numbers are missing.');
  if (lhr.runWarnings?.length) notes.push(...lhr.runWarnings.filter((w) => !/was redirected to/.test(w)).map((w) => w.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).slice(0, 2));
  if (estimated) notes.push('This page never stopped working, so its speed score is our estimate. The real one could be lower.');
  if (local) notes.push('This is running on your own computer, so real visitors will wait longer than this.');
  return {
    version: 1, at: new Date().toISOString(), lighthouse: lhr.lighthouseVersion, device,
    url: url.href, finalUrl: facts.finalUrl, host: new URL(facts.finalUrl).host.replace(/^www\./, ''), notes,
    estimated, scores: { performance: speed, accessibility: score('accessibility'), practices: score('best-practices'), seo: score('seo') },
    metrics, longestTask: tasks.reduce((most, t) => Math.max(most, t.duration), 0),
    serverTime: val('server-response-time'),
    biggest: main ? { label: main.nodeLabel ?? null, snippet: main.snippet ?? null } : null,
    film,
    shot: visit.shot,
    weight: (lhr.audits['resource-summary']?.details?.items ?? []).map((i) => ({ type: i.resourceType, label: i.label, bytes: i.transferSize, count: i.requestCount })),
    waterfall: net.slice(0, 120).map((r) => ({ url: r.url.slice(0, 300), type: r.resourceType ?? 'Other', start: r.networkRequestTime, end: r.networkEndTime, bytes: r.transferSize, status: r.statusCode })),
    requests: visit.requests.length, own, companies, cookies: visit.cookies, storage: { local: facts.local, session: facts.session },
    banner: Boolean(facts.banner), prints: facts.prints ?? [], security, tech: facts.tech, elements: facts.elements, errors: Math.max(visit.errors, lhr.audits['errors-in-console']?.details?.items?.length ?? 0),
    features: findFeatures(visit.css, [...visit.types, ...(facts.html?.dialog ? ['dialog'] : []), ...(facts.html?.popover ? ['popover'] : [])]),
    releases: latestBrowsers, engines,
    page: { title: facts.title, lang: facts.lang, ...facts.meta, imageShot: visit.ogShot },
    fixes: buildFixes(lhr, metrics, device, { cookies: visit.cookies, security }),
  };
}
