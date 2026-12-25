// The facts Peel uses to translate what it finds. New entries here are the easiest way to contribute.
import tpw from 'third-party-web';
import { getDomain, getDomainWithoutSuffix } from 'tldts';
import { features, browsers } from 'web-features';

/* ---------- companies ---------- */
const GROUPS = {
  ad: ['Advertising', true, 'Shows ads, or reports what you did so ads can follow you to other sites.'],
  analytics: ['Measuring visitors', true, 'Counts visitors and records what they do on the page.'],
  social: ['Social media', true, 'Adds social buttons or posts. The network can learn that you were here.'],
  'tag-manager': ['Script loader', true, 'A remote control that lets a marketing team add other scripts without a developer.'],
  marketing: ['Marketing', true, 'Pop-ups, sign-up forms, tests or email tools that profile visitors.'],
  'customer-success': ['Chat and support', false, 'Runs a chat bubble or help widget.'],
  'consent-provider': ['Cookie banner', false, 'Runs the pop-up that asks about cookies.'],
  video: ['Video', false, 'Plays video on the page.'],
  cdn: ['File delivery', false, 'Stores copies of files around the world so they arrive faster.'],
  hosting: ['Hosting', false, 'Stores and serves parts of the site.'],
  content: ['Content', false, 'Supplies fonts, maps, embeds or other content.'],
  utility: ['Tools', false, 'A helper service, such as error reports, payments or security checks.'],
  other: ['Unknown', false, 'Peel doesn’t recognise this one. It may be harmless, so ask whoever runs the site.'],
};
const REPLAY = /hotjar|fullstory|clarity|mouseflow|smartlook|logrocket|session ?cam|crazy ?egg|inspectlet|lucky orange|contentsquare|quantum metric/i;

// Services the shared list doesn't know yet. Datsnip is made by the people behind Peel, and gets the same label as its rivals.
const EXTRA = { 'datsnip.com': { name: 'Datsnip', company: 'Datsnip', category: 'analytics' } };
const entityOf = (url) => { const e = tpw.getEntity(url); if (e) return e; try { return EXTRA[domainOf(new URL(url).hostname)]; } catch { return undefined; } };

const domainOf = (host) => getDomain(host, { allowPrivateDomains: true }) ?? host;

// bbc.co.uk and bbci.co.uk on bbc.com, or githubassets.com on github.com: almost certainly the same owner.
function sameFamily(host, pageHost) {
  const a = getDomainWithoutSuffix(host), b = getDomainWithoutSuffix(pageHost);
  return Boolean(a && b) && (a === b || (b.length >= 3 && a.startsWith(b) && a.length - b.length <= 6));
}

export function groupCompanies(requests, pageUrl) {
  const pageHost = new URL(pageUrl).hostname;
  const pageDomain = domainOf(pageHost);
  const pageEntity = entityOf(pageUrl);
  const out = new Map();
  let own = 0;
  for (const r of requests) {
    let u;
    try { u = new URL(r.url); } catch { continue; }
    if (!/^(https?|wss?):$/.test(u.protocol)) continue;
    const e = entityOf(r.url);
    if (domainOf(u.hostname) === pageDomain || (e ? e.name === pageEntity?.name : sameFamily(u.hostname, pageHost))) { own++; continue; }
    const name = e?.name ?? domainOf(u.hostname);
    const [group, tracker, about] = GROUPS[e?.category] ?? GROUPS.other;
    const c = out.get(name) ?? { name, owner: e?.company ?? null, group, tracker, about, replay: REPLAY.test(name), requests: 0, domains: [] };
    c.requests++;
    if (!c.domains.includes(u.hostname)) c.domains.push(u.hostname);
    out.set(name, c);
  }
  return { own, companies: [...out.values()].sort((a, b) => b.tracker - a.tracker || b.requests - a.requests) };
}

/* ---------- cookies ---------- */
const COOKIES = [
  [/^_ga(_|$)/, 'Google Analytics', 'Measuring', 'Gives you a number so you’re counted as the same visitor next time.'],
  [/^_gid$/, 'Google Analytics', 'Measuring', 'Tells one day’s visitors apart.'],
  [/^_gat/, 'Google Analytics', 'Measuring', 'Slows down how often reports are sent.'],
  [/^_gcl_/, 'Google Ads', 'Advertising', 'Remembers which ad you clicked, so a later purchase can be credited to it.'],
  [/^(IDE|DSID|test_cookie)$/, 'Google Ads', 'Advertising', 'Recognises you across sites that show Google’s ads.'],
  [/^(NID|AEC|SOCS|__Secure-ENID)$/, 'Google', 'Preferences', 'Remembers your Google settings and consent choice.'],
  [/^_fb[pc]$/, 'Meta', 'Advertising', 'Tells Facebook and Instagram which visitor you are, to measure and target ads.'],
  [/^(_uetsid|_uetvid|MUID)$/, 'Microsoft Ads', 'Advertising', 'Recognises you for Microsoft’s ads.'],
  [/^(_clck|_clsk|CLID)$/, 'Microsoft Clarity', 'Measuring', 'Links your clicks and scrolling into a recording of your visit.'],
  [/^_hj/, 'Hotjar', 'Measuring', 'Links your clicks and scrolling into heatmaps and recordings.'],
  [/^(_ttp|_tt_enable_cookie|ttwid)$/, 'TikTok', 'Advertising', 'Recognises you to measure and target TikTok ads.'],
  [/^(li_sugr|bcookie|lidc|UserMatchHistory|AnalyticsSyncHistory)$/, 'LinkedIn', 'Advertising', 'Recognises your browser for LinkedIn’s ads and features.'],
  [/^(_pin_unauth|_pinterest_)/, 'Pinterest', 'Advertising', 'Recognises you to measure Pinterest ads.'],
  [/^(personalization_id|guest_id.*|muc_ads)$/, 'X', 'Advertising', 'Recognises you across sites with X’s content.'],
  [/^_sf_vid$/, 'Datsnip', 'Measuring', 'Tells returning visitors from new ones, using an anonymous ID.'],
  [/^(hubspotutk|__hs(tc|sc|src))$/, 'HubSpot', 'Marketing', 'Follows your visits so a sales team can see them if you fill in a form.'],
  [/^(AMCV_|s_cc|s_sq|s_vi|demdex)/, 'Adobe', 'Measuring', 'Gives you an ID for Adobe’s analytics.'],
  [/^(ajs_|amplitude|AMP_|mp_|ph_)/, 'Product analytics', 'Measuring', 'Gives you an ID so the features you use can be recorded.'],
  [/^optimizely|^_vwo|^_vis_opt/, 'A/B testing', 'Measuring', 'Remembers which version of the page you were shown.'],
  [/^(__cf_bm|cf_clearance|_cfuvid)$/, 'Cloudflare', 'Security', 'Helps tell people from bots.'],
  [/^(ak_bmsc|bm_|_abck)/, 'Akamai', 'Security', 'Helps tell people from bots.'],
  [/^(datadome|_px|incap_ses|visid_incap)/, 'Bot protection', 'Security', 'Helps tell people from bots.'],
  [/(csrf|xsrf)/i, null, 'Security', 'Stops other sites from sending forms in your name.'],
  [/^(OptanonConsent|OptanonAlertBoxClosed|CookieConsent|euconsent|cookielawinfo|didomi|usprivacy)/i, 'Cookie banner', 'Preferences', 'Remembers what you answered on the cookie banner.'],
  [/^(PHPSESSID|JSESSIONID|ASP\.NET_SessionId|connect\.sid|_session.*|sessionid|laravel_session)$/i, null, 'Essential', 'Remembers you from page to page, so a basket or login works.'],
  [/^(cart|_shopify_|_orig_referrer|_landing_page|localization)/, 'Online shop', 'Essential', 'Keeps the shop working, and counts visits for the owner.'],
  [/^(AWSALB|AWSELB|BIGipServer|ARRAffinity)/, 'Hosting', 'Essential', 'Keeps sending you to the same server.'],
  [/^(lang|locale|theme|currency|country|geo)/i, null, 'Preferences', 'Remembers a setting, such as language or region.'],
];

export function describeCookie(c, pageUrl, now = Date.now()) {
  const known = COOKIES.find(([re]) => re.test(c.name));
  const host = c.domain.replace(/^\./, '');
  const thirdParty = domainOf(host) !== domainOf(new URL(pageUrl).hostname);
  // Not in our list? The company that set it still tells us a lot.
  const e = !known && thirdParty ? entityOf(`https://${host}/`) : null;
  const purpose = { ad: 'Advertising', analytics: 'Measuring', social: 'Advertising', marketing: 'Marketing', 'tag-manager': 'Measuring' }[e?.category];
  return {
    name: c.name,
    domain: host,
    thirdParty,
    days: c.expires > 0 ? Math.max(0, (c.expires * 1000 - now) / 864e5) : 0, // 0 = gone when the browser closes
    httpOnly: c.httpOnly, secure: c.secure, sameSite: c.sameSite,
    by: known?.[1] ?? e?.name ?? null,
    purpose: known?.[2] ?? purpose ?? 'Unknown',
    plain: known?.[3] ?? (purpose ? `Set by ${e.name}. We don’t know this exact cookie, but the company’s business is ${GROUPS[e.category][0].toLowerCase()}.` : null) ?? 'Peel doesn’t recognise this one. The name is the site’s own, so ask whoever runs it what it’s for.',
  };
}

/* ---------- locks on the door (security headers) ---------- */
export function securityChecks(finalUrl, h) {
  const csp = h['content-security-policy'] ?? '';
  const local = /^http:\/\/(localhost|127\.)/.test(finalUrl);
  return [
    ['https', 'Private connection', finalUrl.startsWith('https:') || local, 'HTTPS', 'The page travels in a sealed envelope.', 'The page travels like a postcard. Anyone on the same Wi-Fi can read or change it.'],
    ['hsts', 'Always private', Boolean(h['strict-transport-security']), 'Strict-Transport-Security', 'Browsers are told never to use the unsealed version.', 'On a first visit, someone on the network could quietly switch a visitor to the unsealed version.'],
    ['csp', 'Guest list for scripts', /script-src|default-src/.test(csp), 'Content-Security-Policy', 'Only approved scripts should be able to run.', 'If an attacker slips a script into the page, nothing tells the browser to refuse it.'],
    ['frame', 'Can’t be put in a frame', Boolean(h['x-frame-options']) || /frame-ancestors/.test(csp), 'X-Frame-Options or frame-ancestors', 'Other sites can’t hide this page under fake buttons.', 'A scam site could load this page invisibly and trick people into clicking it.'],
    ['nosniff', 'Files are what they say', /nosniff/i.test(h['x-content-type-options'] ?? ''), 'X-Content-Type-Options', 'Browsers won’t guess what kind of file they’ve been given.', 'A browser could mistake an uploaded file for a script and run it.'],
    ['referrer', 'Careful with its address', Boolean(h['referrer-policy']), 'Referrer-Policy', 'The site chose how much of its address other sites see.', 'The site relies on each browser’s default. Modern defaults are sensible, so this one is minor.'],
  ].map(([id, name, ok, header, good, bad]) => ({ id, name, ok, header, plain: ok ? good : bad }));
}

/* ---------- which browsers understand it ---------- */
const CSS_FEATURES = {
  has: /:has\(/, 'container-queries': /@container\b/, 'cascade-layers': /@layer\b/, 'color-mix': /color-mix\(/,
  'backdrop-filter': /backdrop-filter\s*:/, grid: /display\s*:\s*(inline-)?grid/, subgrid: /:\s*subgrid/,
  'view-transitions': /view-transition-name\s*:|::view-transition/, 'text-wrap-balance': /text-wrap(-style)?\s*:\s*balance/,
  'viewport-unit-variants': /\d(dvh|svh|lvh|dvw|svw)\b/, 'custom-properties': /var\(--/, 'aspect-ratio': /[;{\s]aspect-ratio\s*:/,
  oklab: /okl(ab|ch)\(/, 'scroll-driven-animations': /animation-timeline\s*:/, 'starting-style': /@starting-style/,
  'anchor-positioning': /anchor-name\s*:|position-anchor\s*:/, nesting: /[{;]\s*&[\s:.[>+~]/, 'min-max-clamp': /[:\s,(]clamp\(/,
  'light-dark': /light-dark\(/, 'focus-visible': /:focus-visible/, is: /:is\(/, where: /:where\(/, 'registered-custom-properties': /@property\s+--/,
  'scrollbar-gutter': /scrollbar-gutter\s*:/, 'accent-color': /accent-color\s*:/, 'flexbox-gap': /display\s*:\s*flex[^}]*[;\s]gap\s*:/,
  'content-visibility': /content-visibility\s*:/, 'individual-transforms': /[;{\s](translate|scale|rotate)\s*:/,
};
const ENGINES = ['chrome', 'firefox', 'safari'];

export function findFeatures(css, extraIds = []) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const ids = [...Object.keys(CSS_FEATURES).filter((id) => CSS_FEATURES[id].test(clean)), ...extraIds];
  return ids.filter((id) => features[id]?.status?.support).map((id) => {
    const { support } = features[id].status;
    const since = {};
    for (const b of ENGINES) {
      const v = support[b]?.replace('≤', '');
      since[b] = v ? { version: v, date: browsers[b].releases.find((r) => r.version === v)?.date ?? null } : null;
    }
    return { id, name: features[id].name, what: features[id].description, since };
  });
}
export const knownFeatureIds = () => Object.keys(CSS_FEATURES).filter((id) => features[id]?.status);
export const missingFeatureIds = () => Object.keys(CSS_FEATURES).filter((id) => !features[id]?.status);
export const latestBrowsers = Object.fromEntries(ENGINES.map((b) => [b, browsers[b].releases
  .filter((r) => r.date >= '2017-01-01' && r.date <= new Date().toISOString().slice(0, 10)).map((r) => [r.date, r.version])]));
