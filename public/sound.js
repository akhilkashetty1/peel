// Turns a page load into a tune. The page's own files are bright notes, trackers are a low buzz.
const NOTES = { page: 523.25, stylesheet: 587.33, script: 659.25, font: 783.99, image: 880, data: 1046.5, media: 440, other: 392 };
export function tune(events, span, done) {
  const ctx = new AudioContext(), out = ctx.createDynamicsCompressor(), vol = ctx.createGain();
  vol.gain.value = 0.35; out.connect(vol).connect(ctx.destination); ctx.resume();
  const t0 = ctx.currentTime + 0.06; let last = -1;
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    const at = Math.max(t0 + e.at / 1000, last + 0.028); last = at; // spread bursts out so they ripple
    const o = ctx.createOscillator(), g = ctx.createGain(), long = e.spy ? 0.28 : 0.42;
    o.type = e.spy ? 'sawtooth' : 'triangle'; o.frequency.value = e.spy ? 82 + (NOTES[e.type] ?? 392) / 40 : NOTES[e.type] ?? 392;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(e.spy ? 0.16 : 0.24, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.02);
  }
  const timer = setTimeout(() => done(), Math.max(span, (last - t0) * 1000) + 700);
  return { stop() { clearTimeout(timer); ctx.close().catch(() => {}); } };
}
