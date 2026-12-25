// Turns failed checks into a to-do list a person can hand to someone.
import { totalScore } from '../public/score.js';

// audit id -> [plain title, why it matters, who can do it, effort 1-3]
const PLAIN = {
  'render-blocking-insight': ['Let the page draw before every file has arrived', 'Some files make the browser wait with a blank screen until they finish downloading.', 'Developer', 2],
  'image-delivery-insight': ['Send smaller pictures', 'Pictures are bigger than the space they fill, or saved in an older, heavier format.', 'Designer or developer', 1],
  'lcp-discovery-insight': ['Tell the browser about the main picture sooner', 'The biggest thing on screen is found late, so it starts loading late.', 'Developer', 1],
  'document-latency-insight': ['Get the first answer out faster', 'Everything waits for the server’s first reply. Redirects, slow servers and missing compression delay it.', 'Developer or hosting', 2],
  'cls-culprits-insight': ['Stop things jumping while the page loads', 'Late arrivals push content around, so people lose their place or tap the wrong thing.', 'Developer', 2],
  'unsized-images': ['Reserve space for pictures', 'Without a width and height, the page jumps when each picture arrives.', 'Developer', 1],
  'cache-insight': ['Let returning visitors reuse files', 'Browsers are told to download the same files again too soon.', 'Developer or hosting', 1],
  'unused-javascript': ['Stop sending code nobody uses', 'The page downloads scripts it never ran during this visit.', 'Developer', 3],
  'unused-css-rules': ['Trim unused styling', 'The page downloads design rules it doesn’t use here.', 'Developer', 2],
  'unminified-javascript': ['Squeeze the scripts', 'Spaces and comments meant for developers are being sent to visitors.', 'Developer', 1],
  'unminified-css': ['Squeeze the styling files', 'Spaces and comments meant for developers are being sent to visitors.', 'Developer', 1],
  'legacy-javascript-insight': ['Drop code meant for old browsers', 'Modern browsers are downloading workarounds they don’t need.', 'Developer', 2],
  'duplicated-javascript-insight': ['Remove duplicate code', 'The same library is being sent more than once.', 'Developer', 2],
  'third-parties-insight': ['Cut down on other companies’ scripts', 'Outside scripts are keeping the page busy.', 'Marketing and developer', 2],
  'bootup-time': ['Run less code at the start', 'The phone spends a long time reading and running scripts.', 'Developer', 3],
  'mainthread-work-breakdown': ['Give the browser less to do', 'The browser is busy with scripts, layout and drawing, so it can’t respond to taps.', 'Developer', 3],
  'long-tasks': ['Break long jobs into short ones', 'While one long job runs, taps and typing are ignored.', 'Developer', 3],
  'dom-size-insight': ['Simplify the page', 'The page has so many parts that each change is slow.', 'Developer', 3],
  'font-display-insight': ['Show text while fonts load', 'Words stay invisible until the custom font arrives.', 'Developer', 1],
  'total-byte-weight': ['Put the page on a diet', 'It’s heavy, which is slow and can cost people on mobile data real money.', 'Designer and developer', 2],
  'bf-cache': ['Make the Back button instant', 'Something stops browsers from keeping the page ready for when people go back.', 'Developer', 2],
  'network-dependency-tree-insight': ['Shorten the chain of files', 'Files are discovered one after another, like a treasure hunt, instead of all at once.', 'Developer', 2],
  'modern-http-insight': ['Use a faster connection type', 'Files are sent over an older method that handles fewer at once.', 'Hosting', 1],
  'color-contrast': ['Make faint text darker', 'Some text is too close to its background colour to read easily, especially outdoors.', 'Designer', 1],
  'image-alt': ['Describe the pictures', 'People who can’t see a picture hear its description. These have none.', 'Writer', 1],
  'link-name': ['Give every link a name', 'Screen readers announce these as just “link”.', 'Developer', 1],
  'button-name': ['Give every button a name', 'Screen readers announce these as just “button”.', 'Developer', 1],
  'label': ['Label the form boxes', 'Some people can’t tell what to type.', 'Developer', 1],
  'html-has-lang': ['Say which language the page is in', 'Screen readers need it to pronounce words properly.', 'Developer', 1],
  'heading-order': ['Put headings in order', 'Skipped levels make the page confusing to people who navigate by heading.', 'Writer or developer', 1],
  'landmark-one-main': ['Mark the main part of the page', 'Screen reader users can then jump straight past the menu.', 'Developer', 1],
  'target-size': ['Make small buttons bigger', 'They’re hard to tap with a thumb.', 'Designer', 1],
  'meta-viewport': ['Let people zoom in', 'The page blocks pinch-to-zoom, which people with low vision rely on.', 'Developer', 1],
  'meta-description': ['Write a summary for search results', 'Without one, search engines pick a snippet for you.', 'Writer', 1],
  'document-title': ['Give the page a title', 'It’s the name in the browser tab and in search results.', 'Writer', 1],
  'link-text': ['Say where links go', '“Click here” tells people and search engines nothing.', 'Writer', 1],
  'is-crawlable': ['Check whether search engines should see this', 'The page tells search engines to stay away. That’s fine if you meant it.', 'Developer', 1],
  'robots-txt': ['Repair the note to search engines', 'The robots.txt file has mistakes, so search engines may misread it.', 'Developer', 1],
  'errors-in-console': ['Fix the script errors', 'Something on the page is breaking behind the scenes.', 'Developer', 2],
  'third-party-cookies': ['Stop relying on other companies’ cookies', 'Many browsers already block these.', 'Developer', 2],
  'image-aspect-ratio': ['Fix stretched pictures', 'Some pictures are squashed or stretched.', 'Designer', 1],
  'image-size-responsive': ['Use sharper pictures', 'Some pictures look blurry on modern screens.', 'Designer', 1],
  'is-on-https': ['Send everything over a private connection', 'Some files travel unprotected.', 'Developer', 1],
  'inspector-issues': ['Look into the browser’s warnings', 'The browser noticed something wrong and noted it down for developers.', 'Developer', 2],
  'valid-source-maps': ['Add maps for debugging', 'Without them, developers struggle to trace errors in squeezed code.', 'Developer', 1],
  'csp-xss': ['Strengthen the guest list for scripts', 'The rules about which scripts may run are missing or too loose.', 'Developer', 2],
  'deprecations': ['Replace features browsers are removing', 'They work today but will stop.', 'Developer', 2],
};
const SKIP = new Set(['lcp-breakdown-insight', 'inp-breakdown-insight', 'forced-reflow-insight', 'user-timings', 'interactive', 'max-potential-fid', 'viewport-insight']);
const AREAS = { performance: 'Speed', accessibility: 'Accessibility', 'best-practices': 'Good habits', seo: 'Search' };
const strip = (s = '') => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, '').replace(/\s*(Learn (more|how)|Read more)[^.]*\.?\s*$/i, '').trim();

export function buildFixes(lhr, metrics, device, privacy) {
  const fixes = [];
  const before = totalScore(metrics, device);
  for (const [catId, area] of Object.entries(AREAS)) {
    const cat = lhr.categories[catId];
    if (!cat) continue;
    const total = cat.auditRefs.reduce((s, r) => s + r.weight, 0) || 1;
    for (const ref of cat.auditRefs) {
      const a = lhr.audits[ref.id];
      if (!a || a.score == null || a.score >= 0.9 || SKIP.has(ref.id) || ['metrics', 'hidden'].includes(ref.group)) continue;
      let points; const saves = {};
      if (catId === 'performance') {
        const after = { ...metrics };
        for (const [k, v] of Object.entries(a.metricSavings ?? {})) {
          const key = k.toLowerCase();
          if (after[key] != null && v > 0) { saves[key] = v; after[key] = Math.max(0, after[key] - v); }
        }
        points = Math.max(0, totalScore(after, device) - before);
      } else points = Math.round((ref.weight / total) * 100);
      const [title, why, who, effort] = PLAIN[ref.id] ?? [a.title.replace(/`/g, ''), strip(a.description).split(/(?<=\.)\s/)[0], 'Developer', 2];
      fixes.push({
        id: ref.id, area, title, why, who, effort, points, saves,
        dev: a.title.replace(/`/g, '') + (a.displayValue ? ` (${a.displayValue})` : ''),
        advice: strip(a.description),
        where: places(a),
      });
    }
  }
  const early = privacy.cookies.filter((c) => ['Advertising', 'Measuring', 'Marketing'].includes(c.purpose));
  if (early.length) {
    fixes.push({ id: 'early-cookies', area: 'Privacy', title: 'Ask before setting tracking cookies', why: `${early.length} tracking cookie${early.length > 1 ? 's were' : ' was'} set before anyone agreed to anything. Some countries require permission first.`, who: 'Marketing and legal', effort: 2, points: 0, dev: 'Tracking cookies set without interaction', advice: 'Hold tags back until the consent tool reports a choice. What the law asks for depends on where the site and its visitors are.', where: early.slice(0, 6).map((c) => `${c.name} (${c.domain})`) });
  }
  const open = privacy.security.filter((s) => !s.ok && s.id !== 'referrer');
  if (open.length) {
    const urgent = open.some((s) => s.id === 'https');
    fixes.push({ id: 'headers', area: 'Security', title: urgent ? 'Move to a private connection' : 'Turn on the browser’s built-in protections', why: urgent ? 'The page is sent unprotected, and browsers label it “Not secure”.' : `${open.length} free protection${open.length > 1 ? 's are' : ' is'} switched off.`, who: 'Developer or hosting', effort: urgent ? 2 : 1, points: 0, urgent, dev: `Missing: ${open.map((s) => s.header).join(', ')}`, advice: 'Set these on the server or CDN. Try Content-Security-Policy in report-only mode first, because a strict one can break scripts.', where: open.map((s) => s.header) });
  }
  const rank = (f) => (f.urgent ? 100 : 0) + f.points * 3 - f.effort + (f.id === 'early-cookies' ? 9 : 0) + (f.id === 'headers' ? 4 : 0);
  return fixes.sort((a, b) => rank(b) - rank(a));
}

function places(a) {
  const out = [];
  const walk = (items) => {
    for (const i of Array.isArray(items) ? items : []) {
      if (out.length >= 5) return;
      if (i?.items) { walk(i.items); continue; }
      const v = i?.node?.snippet ?? (i?.type === 'node' ? i.snippet : null) ?? (typeof i?.url === 'string' ? i.url : null) ?? i?.source?.url ?? (typeof i?.description === 'string' ? i.description : null);
      if (v && !out.includes(v)) out.push(strip(String(v)).slice(0, 220));
    }
  };
  walk(a.details?.items);
  return out;
}
