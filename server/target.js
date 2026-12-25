// Turns whatever someone typed into a safe address, or a friendly explanation of why we can't.
import net from 'node:net';
import dns from 'node:dns/promises';

export class Stop extends Error {
  /** @param {string} code @param {string} title @param {string} message @param {object} [extra] */
  constructor(code, title, message, extra = {}) {
    super(message);
    Object.assign(this, { code, title, extra });
  }
}

export function normalise(input) {
  let raw = String(input ?? '').trim().replace(/^["'<]+|["'>]+$/g, '');
  if (!raw) throw new Stop('empty', 'Nothing to open yet', 'Type a website address, like wikipedia.org.');
  if (raw.length > 2000) throw new Stop('too-long', 'That address is too long', 'Try the page’s address without everything after the “?”.');
  if (/^[^\s/@:]+@[^\s/@]+\.[a-z]+$/i.test(raw)) {
    throw new Stop('email', 'That’s an email address', `Did you mean the website ${raw.split('@')[1]}?`, { suggest: raw.split('@')[1] });
  }
  const scheme = raw.match(/^([a-z][a-z0-9+.-]*):(?!\d)/i)?.[1]?.toLowerCase();
  if (scheme && !['http', 'https'].includes(scheme)) {
    throw new Stop('scheme', 'That isn’t a web page', `Addresses starting with “${scheme}:” can’t be scanned. Use one that starts with http or https.`);
  }
  if (!scheme && /\s/.test(raw)) {
    throw new Stop('search', 'That looks like a search', 'Peel needs the address of one page, like example.com/pricing.');
  }
  const guessed = !scheme;
  if (guessed) raw = 'https://' + raw.replace(/^\/+/, '');
  let url;
  try { url = new URL(raw); } catch {
    throw new Stop('invalid', 'That address doesn’t look right', 'Check for typos. It should look like example.com.');
  }
  if (url.username || url.password) {
    throw new Stop('credentials', 'There’s a password in that link', 'Take out the part before the @ sign. Peel never handles sign-in details.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const local = isLocalName(host) || (net.isIP(host) && isPrivate(host));
  if (!local && !net.isIP(host) && !host.includes('.')) {
    throw new Stop('invalid', 'That address is missing its ending', `Did you mean ${host}.com?`, { suggest: `${host}.com` });
  }
  if (guessed && local) url.protocol = 'http:';
  url.hash = '';
  return { url, guessed, local: Boolean(local) };
}

const isLocalName = (h) => h === 'localhost' || /\.(localhost|local|internal|test)$/.test(h);

const blocked = new net.BlockList();
for (const [ip, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(ip, bits, 'ipv4');
for (const [ip, bits] of [['::', 128], ['::1', 128], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2001:db8::', 32], ['2002::', 16]]) {
  blocked.addSubnet(ip, bits, 'ipv6');
}

export function isPrivate(ip) {
  if (net.isIPv4(ip)) return blocked.check(ip, 'ipv4');
  if (!net.isIPv6(ip)) return true;
  // ::ffff:127.0.0.1 and its hex spelling both arrive here; the URL parser gives one canonical form.
  const canon = new URL(`http://[${ip.split('%')[0]}]`).hostname.slice(1, -1);
  const mapped = canon.match(/^::ffff:([0-9a-f]+):([0-9a-f]+)$/);
  if (mapped) {
    const [hi, lo] = [parseInt(mapped[1], 16), parseInt(mapped[2], 16)];
    return blocked.check([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'), 'ipv4');
  }
  return blocked.check(canon, 'ipv6');
}

export async function resolvePublic(host) {
  const found = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!found.length || found.some((a) => isPrivate(a.address))) {
    throw Object.assign(new Error('private address'), { code: 'EPRIVATE' });
  }
  return found[0].address;
}
