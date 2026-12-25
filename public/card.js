// A picture of the result, drawn in the browser, ready to post or paste into a slide.
import { secs } from './ui.js';

export async function shareCard(r) {
  await Promise.all([document.fonts.load('800 80px Gabarito'), document.fonts.load('500 30px Atkinson')]);
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), ink = '#17213a';
  g.fillStyle = '#ffc928'; g.fillRect(0, 0, W, H);
  const img = new Image(); img.src = r.shot ?? ''; const ok = await img.decode().then(() => true, () => false);
  const pw = r.device === 'desktop' ? 470 : 300, x = W - pw - 70, y = r.device === 'desktop' ? 130 : 60, ph = r.device === 'desktop' ? 330 : 510;
  g.fillStyle = '#fff'; g.fillRect(x, y, pw, ph);
  if (ok) { const k = pw / img.width; g.save(); g.beginPath(); g.rect(x, y, pw, ph); g.clip(); g.drawImage(img, x, y, pw, img.height * k); g.restore(); }
  const f = 110; // the peeled corner
  g.fillStyle = ink; g.beginPath(); g.moveTo(x + pw, y + ph - f); g.lineTo(x + pw, y + ph); g.lineTo(x + pw - f, y + ph); g.fill();
  g.fillStyle = '#fff'; g.shadowColor = '#17213a55'; g.shadowBlur = 14; g.beginPath(); g.moveTo(x + pw, y + ph - f); g.lineTo(x + pw - f, y + ph - f); g.lineTo(x + pw - f, y + ph); g.fill(); g.shadowBlur = 0;
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  const room = x - 130; let s = 84; do { g.font = `800 ${s}px Gabarito`; s -= 3; } while (g.measureText(r.host).width > room && s > 24);
  g.fillText(r.host, 70, 150);
  const facts = [[String(r.scores.performance ?? '–'), 'speed score out of 100'], [secs(r.metrics.lcp), 'until the main thing appears'], [String(r.companies.length), 'other companies contacted'], [String(r.cookies.length), 'cookies, before any click']];
  facts.forEach(([n, t], i) => { const yy = 255 + i * 82; g.font = '800 62px Gabarito'; g.fillText(n, 70, yy); g.font = '500 28px Atkinson'; g.fillText(t, 265, yy - 6); });
  g.font = '500 24px Atkinson'; g.fillText(`Peeled ${new Date(r.at).toLocaleDateString('en', { dateStyle: 'medium' })} · ${r.device === 'desktop' ? 'laptop' : 'phone'}, one visit`, 70, 585);
  const blob = await new Promise((done) => c.toBlob(done, 'image/png'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `peel-${r.host.replace(/[^\w.-]/g, '-')}.png`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
