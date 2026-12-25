// How sure can you be that B beats A? The usual textbook estimate, good enough to learn from.
export function chanceToBeat(a, b) {
  const pa = a.sold / a.seen, pb = b.sold / b.seen;
  const spread = Math.sqrt(pa * (1 - pa) / a.seen + pb * (1 - pb) / b.seen);
  if (!spread) return 0.5;
  const z = (pb - pa) / spread, t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
}
/** Under ten sales on either side, luck can still explain anything. */
export const convincing = (a, b) => { const c = chanceToBeat(a, b); return Math.min(a.sold, b.sold) >= 10 && (c >= 0.95 || c <= 0.05); };
