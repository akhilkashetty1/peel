// Decides whether we really reached the page someone asked about. Pure functions, so every case is testable.
import { Stop } from './target.js';

const LOGIN_PATH = /(^|[/._-])(log-?in|sign-?in|sso|oauth2?|auth(enticate|orize)?|sessions?\/new|accounts?\/login)([/._?-]|$)/i;
const LOGIN_HOST = /^(login|signin|auth|sso|accounts?|id|idp)\./i;

const looksLikeLogin = (u) => LOGIN_PATH.test(u.pathname) || LOGIN_HOST.test(u.hostname);

/** @returns {null | {kind:string,title:string,message:string,canForce:boolean}} */
export function wall(f) {
  const asked = new URL(f.requestedUrl);
  const got = new URL(f.finalUrl);
  const text = (f.text ?? '').trim();
  const say = (kind, title, message, canForce = true) => ({ kind, title, message, canForce });

  if (f.contentType && !/html|xml/i.test(f.contentType)) {
    return say('not-html', 'That’s a file, not a page', `The address opens a ${f.contentType.split(';')[0]} file. Peel reads web pages, so try the page that links to it.`, false);
  }
  const challenge = f.headers?.['cf-mitigated'] === 'challenge'
    || /^(just a moment|attention required|access denied|pardon our interruption|security check|robot check|are you a (robot|human))/i.test(f.title ?? '')
    || (text.length < 1200 && /(verify(ing)? (that )?you are (a )?human|are you a robot|unusual traffic|enable javascript and cookies to continue|complete the captcha)/i.test(text));
  if (challenge) {
    return say('bot', 'This site turned our robot away', 'It checks that visitors are human, and Peel uses an automated browser. Peel won’t try to sneak past that. If it’s your site, allow the scan or run Peel against a test copy.');
  }
  if (f.status === 401 || f.status === 407) {
    return say('login', 'This page needs a login', 'The site asked for a username and password before showing anything. Peel only sees what a signed-out visitor sees.', false);
  }
  const bounced = looksLikeLogin(got) && !looksLikeLogin(asked);
  if (bounced || (f.passwordVisible && text.length < 700 && !looksLikeLogin(asked))) {
    return say('login', 'This page needs a login', bounced
      ? `You asked for ${asked.host}${asked.pathname}, but the site sent us to its sign-in page. Any score would describe the sign-in page, not the page you wanted.`
      : 'All we can see is a sign-in form. Any score would describe the form, not what’s behind it.');
  }
  if (f.status === 429) return say('busy', 'The site asked us to slow down', 'It’s limiting how often it can be visited. Wait a few minutes and try again.', false);
  if (f.status === 403 || f.status === 451) return say('forbidden', 'The site refused to show this page', 'It may block automated visits, certain countries or signed-out visitors.');
  if (f.status === 404 || f.status === 410) return say('missing', 'That page doesn’t exist', 'The site works, but nothing lives at this address. Check the link for typos.');
  if (f.status >= 500) return say('server', 'The site is having trouble', `Its server answered with error ${f.status}. That’s on their side, so try again later.`);
  if (f.status >= 400) return say('http', 'The site didn’t accept the visit', `It answered with error ${f.status}.`);
  if (text.length < 20 && !f.mediaCount && !f.passwordVisible) {
    return say('blank', 'The page came up blank', 'Nothing had appeared after several seconds. It may be broken, very slow, or need a sign-in.');
  }
  return null;
}

/** Turns Chrome's error names into sentences. */
export function explainFailure(err, host) {
  const m = String(err?.message ?? err);
  const has = (re) => re.test(m);
  if (has(/NAME_NOT_RESOLVED|ADDRESS_INVALID/)) return new Stop('dns', 'We can’t find that website', `No website answers to ${host}. Check the spelling, or your internet connection.`);
  if (has(/INVALID_AUTH_CREDENTIALS/)) return new Stop('login', 'This page needs a login', 'The site asked for a username and password before showing anything. Peel only sees what a signed-out visitor sees.');
  if (has(/INTERNET_DISCONNECTED|NETWORK_CHANGED/)) return new Stop('offline', 'You seem to be offline', 'Peel visits the site from this computer, so it needs a connection.');
  if (has(/UNSAFE_PORT/)) return new Stop('port', 'Browsers won’t open that port', 'It’s reserved for something other than websites. Check the number after the colon.');
  if (has(/CERT_DATE/)) return new Stop('cert', 'The site’s security certificate has expired', 'Browsers show visitors a full-page warning here. Renewing the certificate is the first thing to fix.');
  if (has(/CERT_|SSL|BAD_SSL/)) return new Stop('cert', 'The site’s security certificate has a problem', 'Browsers show visitors a full-page warning here. Fix the certificate before anything else.');
  if (has(/CONNECTION_REFUSED/)) return new Stop('refused', 'Nothing is listening at that address', /^(localhost|127\.|\[)/.test(host) ? 'Is your development server running, and is the port number right?' : `${host} exists, but it isn’t accepting visitors.`);
  if (has(/TOO_MANY_REDIRECTS/)) return new Stop('loop', 'The site sends visitors in circles', 'The page keeps redirecting and never arrives. Real visitors get stuck here too.');
  if (has(/ERR_ABORTED|Download is starting/)) return new Stop('download', 'That link is a download', 'The address starts a file download instead of opening a page.');
  if (has(/TUNNEL_CONNECTION_FAILED|EPRIVATE/)) return new Stop('private', 'We can’t reach that address', 'It’s missing, or it’s on a private network that this hosted copy isn’t allowed to visit.');
  if (has(/Timeout|TIMED_OUT/i)) return new Stop('timeout', 'The site took too long to answer', 'We waited 30 seconds. It may be down, or it may be ignoring automated visits.');
  if (has(/CONNECTION_(RESET|CLOSED)|EMPTY_RESPONSE|HTTP2|QUIC/)) return new Stop('dropped', 'The site hung up on us', 'It closed the connection without sending a page. Some sites do this to automated visitors.');
  if (process.env.PEEL_DEBUG) console.error(err);
  return new Stop('unknown', 'Something went wrong opening that page', 'Try again. If it keeps happening, please report the address as a bug.');
}
