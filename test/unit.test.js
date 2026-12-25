import test from 'node:test';
import assert from 'node:assert/strict';
import { normalise, isPrivate } from '../server/target.js';
import { wall, explainFailure } from '../server/classify.js';
import { groupCompanies, describeCookie, findFeatures, missingFeatureIds, securityChecks } from '../server/knowledge.js';
import { chanceToBeat, convincing } from '../public/odds.js';
import { freezeEstimate, metricScore, totalScore } from '../public/score.js';

const code = (s) => { try { return normalise(s).url.href; } catch (e) { return e.code; } };
test('addresses people actually type', () => {
  for (const [typed, want] of [
    ['example.com', 'https://example.com/'], ['  "http://example.com/a#b" ', 'http://example.com/a'], ['localhost:3000', 'http://localhost:3000/'],
    ['192.168.1.5', 'http://192.168.1.5/'], ['münchen.de', 'https://xn--mnchen-3ya.de/'], ['example.com:8080/x', 'https://example.com:8080/x'],
    ['', 'empty'], ['best shoes', 'search'], ['me@example.com', 'email'], ['https://me:pw@example.com', 'credentials'],
    ['javascript:alert(1)', 'scheme'], ['file:///etc/passwd', 'scheme'], ['google', 'invalid'], ['https://', 'invalid'],
  ]) assert.equal(code(typed), want, typed);
});
test('private networks are recognised however they are written', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1']) assert.ok(isPrivate(ip), ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700::1111', '::ffff:8.8.8.8']) assert.ok(!isPrivate(ip), ip);
});
test('knows when it did not reach the page', () => {
  const base = { requestedUrl: 'https://a.com/account', finalUrl: 'https://a.com/account', status: 200, contentType: 'text/html', title: 'A', text: 'word '.repeat(400) };
  const kind = (o) => wall({ ...base, ...o })?.kind ?? 'fine';
  assert.equal(kind({}), 'fine');
  assert.equal(kind({ passwordVisible: true }), 'fine', 'a full page with a small login box is still a page');
  assert.equal(kind({ finalUrl: 'https://a.com/login?next=/account' }), 'login');
  assert.equal(kind({ finalUrl: 'https://accounts.google.com/v3/x', text: 'Sign in' }), 'login');
  assert.equal(kind({ requestedUrl: 'https://a.com/login', finalUrl: 'https://a.com/login', passwordVisible: true, text: 'Sign in here' }), 'fine', 'they asked for the login page');
  assert.equal(kind({ requestedUrl: 'https://a.com/blog', finalUrl: 'https://a.com/authors' }), 'fine', '“authors” is not “auth”');
  assert.equal(kind({ headers: { 'cf-mitigated': 'challenge' }, status: 403 }), 'bot');
  assert.equal(kind({ text: 'How to answer: are you a robot? ' + 'word '.repeat(400) }), 'fine', 'an article about robots');
  assert.equal(explainFailure(new Error('net::ERR_NAME_NOT_RESOLVED'), 'x.com').code, 'dns');
});
test('companies, cookies and features', () => {
  const { own, companies } = groupCompanies(['https://www.bbc.com/a', 'https://static.bbci.co.uk/b', 'https://www.google-analytics.com/g', 'data:x', 'https://odd.example.net/x'].map((url) => ({ url })), 'https://bbc.com/');
  assert.equal(own, 2);
  assert.deepEqual(companies.map((c) => c.tracker), [true, false]);
  const [ours] = groupCompanies([{ url: 'https://api.datsnip.com/sdk/tracker.js' }], 'https://bbc.com/').companies;
  assert.equal(ours.name, 'Datsnip'); assert.ok(ours.tracker, 'our own product gets no special treatment');
  const c = describeCookie({ name: '_ga_X', domain: '.bbc.com', expires: 864000, httpOnly: false, secure: true, sameSite: 'Lax', value: 'secret' }, 'https://www.bbc.com/', 0);
  assert.equal(c.purpose, 'Measuring'); assert.equal(c.thirdParty, false); assert.equal(c.days, 10);
  assert.ok(!JSON.stringify(c).includes('secret'), 'cookie values never leave the scan');
  assert.deepEqual(missingFeatureIds(), []);
  assert.deepEqual(findFeatures('/* :has( */ a{color:oklch(1 0 0)}').map((f) => f.id), ['oklab']);
  assert.equal(securityChecks('http://a.com/', {}).filter((x) => x.ok).length, 0);
});
test('scoring curve hits its published anchor points', () => {
  assert.ok(Math.abs(metricScore('lcp', 2500) - 0.9) < 0.005);
  assert.ok(Math.abs(metricScore('lcp', 4000) - 0.5) < 0.005);
  assert.equal(totalScore({ fcp: 0, si: 0, lcp: 0, tbt: 0, cls: 0 }), 100);
});
test('freezes are added up when Lighthouse gives no total', () => {
  const tasks = [{ startTime: 0, duration: 900 }, { startTime: 900, duration: 300 }, { startTime: 2000, duration: 150 }, { startTime: 3000, duration: 40 }];
  assert.equal(freezeEstimate(tasks, 1000), 150 + 100); // before 1000 ms nobody could have noticed
  assert.equal(freezeEstimate(undefined, 1000), null);
  assert.equal(freezeEstimate([], 1000), 0);
});
test('the A/B game does not crown lucky versions', () => {
  assert.ok(Math.abs(chanceToBeat({ seen: 100, sold: 5 }, { seen: 100, sold: 5 }) - 0.5) < 1e-6);
  assert.ok(Math.abs(chanceToBeat({ seen: 2000, sold: 100 }, { seen: 2000, sold: 130 }) - 0.9785) < 0.002);
  assert.equal(convincing({ seen: 50, sold: 1 }, { seen: 50, sold: 9 }), false); // too few sales to trust
  assert.equal(convincing({ seen: 2000, sold: 100 }, { seen: 2000, sold: 160 }), true);
});
