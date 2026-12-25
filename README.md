# Peel

Paste a website address. A real browser visits it, and you get to play with what it found: how fast it is, who it talks to, what it remembers, who it locks out, and what to fix first. No developer knowledge needed.

**Try it: [peel.datsnip.com](https://peel.datsnip.com)**

## Run it

You need [Node.js](https://nodejs.org) 22.19 or newer and Google Chrome.

```bash
npm install
```

```bash
npm start
```

Then open <http://localhost:4321>. A scan usually takes 20 to 70 seconds. Heavy sites can take up to two minutes on the hosted copy.

To also get real pictures from Firefox and Safari's engine:

```bash
npx playwright-core install firefox webkit
```

## Start with the story

When a scan finishes, Peel plays a short story: seven screens, one picture and a few words each. After that you can explore everything below. Longer explanations are tucked behind "Tell me more".

## What you can play with

| Question | Exhibit | Developer words |
| --- | --- | --- |
| How long do people wait? | Replay the real load and tap when it feels ready | TTFB, FCP, LCP |
| | Race any other site, or the same page before and after a fix | LCP, side by side |
| | Freeze a button for as long as the page freezes | TBT, INP, long tasks |
| | Try to tap Cancel while the page jumps | CLS |
| | Mix the numbers and watch the score move | Lighthouse scoring |
| | Drop the page's files on different connections | Page weight |
| Who else is in the room? | Map of every company contacted, with a blocker switch | Third parties, trackers |
| | Drag time forward and see which cookies survive | Cookies, storage |
| | Six locks, on or off | HTTPS, HSTS, CSP and other headers |
| Does it work for everyone? | Look through other people's eyes | Accessibility, contrast |
| | Take browsers back in time | Browser support, Baseline |
| | Rewrite the search result and sharing card | SEO, Open Graph |
| What can't a robot see? | Get stuck in a broken shop and watch Peel catch you | Rage clicks, dead clicks, hesitation |
| Under the hood | Hear the page load as music (trackers buzz), flip 26 word cards | Waterfall, DOM, hydration… |
| What to fix | Tick a fix and watch the scores climb, or copy it as a ticket | Lighthouse audits |

A switch at the top changes the main explanations between plain words and developer words.

## When a page can't be scanned

Peel says why in plain language. It handles login pages, bot checks, missing pages, server errors, blank pages, downloads, PDFs, redirect loops, bad certificates, timeouts, typos, searches, email addresses and links containing passwords. Where it makes sense you can scan what we were shown anyway, and the report says so.

Peel does not log in for you and does not try to get around bot checks.

## Know the limits

- It is one signed-out visit from one computer. Scores vary by a few points between runs.
- Peel really slows the connection down (Lighthouse's `devtools` throttling) so the replay matches the numbers. PageSpeed Insights simulates it instead, so its scores differ.
- INP needs real visitors, so Peel explains it but cannot measure it.
- Trackers disguised behind the site's own address can be missed.
- Automatic accessibility checks find only some barriers. The privacy and security sections are observations, not legal advice or a security test.

## About Datsnip

Peel is made by the people behind [Datsnip](https://datsnip.com), and wears its branding: the ghost, the "by Datsnip" mark, the footer, and the broken-shop game in "What can't a robot see?", which follows Datsnip's own three steps. Links to Datsnip carry `?ref=peel-…` so we can see where a click came from.

It never affects scores or fixes, no scan data is sent to Datsnip, and Peel labels Datsnip as a tracker like any other. The MIT licence covers Peel's code. The Datsnip name and ghost logo are not part of it, so please swap them out in your own version (`public/ghost.js`).

## Hosting it for other people

By default Peel only listens on your own computer. Setting `HOST=0.0.0.0` (or `PEEL_HOSTED=1`) switches on hosted mode, which sends all page traffic through a proxy that refuses private network addresses. Scans run one at a time so they don't spoil each other's timing, and each visitor gets 8 scans per ten minutes on each server instance. A scan stops when its visitor leaves, and after 110 seconds at most. Reports are never stored on the server. They live in the visitor's browser (the latest 20).

On [Vercel](https://vercel.com/docs/services), `vercel.json` serves `public/` from the CDN and sends only `/api` to a container with Chromium, built from `Dockerfile.vercel`. The tests run while that image is built, so a failing test stops the deploy. The same image also runs on its own on any other container host.

```bash
vercel deploy --prod
```

In the image Peel drops root before visiting anything and hides environment variables from the browser. Chromium's own sandbox is off (`PEEL_NO_SANDBOX=1`), so only run it where each container is an isolated VM, as on Vercel, or allow the sandbox and remove that line. For a busy public copy, add a firewall rate limit in front as well.

Small servers have slow processors, so speed scores there can come out lower than on your own computer.

## How it fits together

```
server/target.js     what someone typed -> a safe address
server/guard.js      private-network guard for hosted mode
server/classify.js   did we really reach the page?
server/scan.js       the visit, then Lighthouse, then the report
server/knowledge.js  companies, cookies, headers, CSS features
server/fixes.js      failed checks -> plain to-do items
public/score.js      Lighthouse's scoring maths (shared with the server)
public/story.js      the short story; race.js, card.js and sound.js sit beside it
public/rooms/        one file per part of the report
test/site.js         a deliberately terrible website to test against
```

There is no build step. The easiest first contribution is a cookie in `server/knowledge.js` or a plain-language fix in `server/fixes.js`.

```bash
npm test
```

## Ideas for next

- Sign in yourself in a visible window, then scan the page behind the login
- Real-visitor numbers (including INP) from the Chrome UX Report
- Compare cookies before and after accepting the banner
- More languages

## Credits

Built on [Lighthouse](https://github.com/GoogleChrome/lighthouse), [Playwright](https://playwright.dev), [third-party-web](https://github.com/patrickhulce/third-party-web) and [web-features](https://github.com/web-platform-dx/web-features). Fonts are Gabarito and Atkinson Hyperlegible Next, served locally, so Peel itself contacts nobody but the site you scan.

MIT licensed.
