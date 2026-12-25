// Lighthouse's own scoring maths, shared by the server and the "what if" mixer.
// Each metric is scored on a log-normal curve: hitting `good` earns 90, hitting `median` earns 50.
export const CURVES = {
  mobile: { fcp: [1800, 3000], si: [3387, 5800], lcp: [2500, 4000], tbt: [200, 600], cls: [0.1, 0.25] },
  desktop: { fcp: [934, 1600], si: [1311, 2300], lcp: [1200, 2400], tbt: [150, 350], cls: [0.1, 0.25] },
};
export const WEIGHTS = { fcp: 10, si: 10, lcp: 25, tbt: 30, cls: 25 };

function erf(x) {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
}
export function metricScore(key, value, device = 'mobile') {
  if (!(value > 0)) return 1;
  const [good, median] = CURVES[device][key];
  const z = (Math.log(value / median) * 0.9061938024368232) / Math.log(median / good);
  let score = (1 - erf(z)) / 2;
  // Same guard rails as Lighthouse, so rounding never lands on the wrong side of a colour band.
  if (value <= good) score = Math.max(0.9, score);
  else if (value <= median) score = Math.max(0.5, Math.min(0.8999, score));
  else score = Math.min(0.4999, score);
  return Math.min(1, Math.max(0, score));
}
export function totalScore(m, device = 'mobile') {
  let sum = 0, weight = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) {
    if (m[k] == null) continue;
    sum += Math.round(metricScore(k, m[k], device) * 100) / 100 * w;
    weight += w;
  }
  return weight ? Math.round((sum / weight) * 100) : null;
}
/** Total freezing after something first appeared. Only the part of each task beyond 50 ms counts, as in Lighthouse. */
export function freezeEstimate(tasks, fcp) {
  if (!tasks || fcp == null) return null;
  return tasks.reduce((sum, t) => sum + Math.max(0, t.startTime + t.duration - Math.max(t.startTime, fcp) - 50), 0);
}
export const band = (score) => (score == null ? 'none' : score >= 90 ? 'good' : score >= 50 ? 'ok' : 'poor');
