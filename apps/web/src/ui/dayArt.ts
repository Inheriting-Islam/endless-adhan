/* eslint-disable @typescript-eslint/no-explicit-any */
// "A day of prayer": every calculated prayer entry of one UTC day, x = longitude, y = time of day.
// Five luminous rivers fall diagonally because the sun moves west. Accumulated additively, log tone-mapped.
import { PRAYER_COLORS, PRAYER_NAMES } from '../globe/globe.ts';

// Smaller canvas on phones (memory: the accumulation planes scale with area).
const SMALL = Math.min(screen.width, screen.height) < 700;
const W = SMALL ? 1600 : 2400, H = SMALL ? 1000 : 1500, PAD = { l: 90, r: 40, t: 150, b: 90 };

export function renderDayArt(A: any): HTMLCanvasElement {
  const { live, masjids } = A;
  const pw = W - PAD.l - PAD.r, ph = H - PAD.t - PAD.b;
  const acc = [0, 1, 2].map(() => new Float32Array(pw * ph));
  const rgb = PRAYER_COLORS.map((h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]);
  let total = 0;
  live.evMin.forEach((mins: Int32Array, p: number) => {
    const idx = live.evIdx[p] as Int32Array;
    const c = rgb[p]!;
    for (let k = 0; k < mins.length; k++) {
      const m = mins[k]!;
      if (m < 0 || m >= 1440) continue;
      const i = idx[k]!;
      const x = Math.floor(((masjids.lon[i] + 180) / 360) * pw);
      const y = Math.floor((m / 1440) * ph);
      if (x < 0 || x >= pw || y < 0 || y >= ph) continue;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        if (x + dx >= pw || y + dy >= ph) continue;
        const o = (y + dy) * pw + x + dx;
        acc[0]![o]! += c[0]!; acc[1]![o]! += c[1]!; acc[2]![o]! += c[2]!;
      }
      total++;
    }
  });

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#05070b';
  g.fillRect(0, 0, W, H);
  const img = g.createImageData(pw, ph);
  for (let o = 0; o < pw * ph; o++) {
    for (let ch = 0; ch < 3; ch++) {
      const v = acc[ch]![o]!;
      img.data[o * 4 + ch] = Math.min(255, Math.round(255 * Math.log1p(v * 5) / Math.log1p(40)));
    }
    img.data[o * 4 + 3] = 255;
  }
  // Soft glow: draw the plot, then a blurred copy additively.
  const plot = document.createElement('canvas');
  plot.width = pw; plot.height = ph;
  plot.getContext('2d')!.putImageData(img, 0, 0);
  g.drawImage(plot, PAD.l, PAD.t);
  g.globalCompositeOperation = 'lighter';
  g.filter = 'blur(6px)';
  g.globalAlpha = 0.55;
  g.drawImage(plot, PAD.l, PAD.t);
  g.filter = 'none';
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  // Axes
  g.fillStyle = 'rgba(243,239,230,0.55)';
  g.font = '400 20px Inter, sans-serif';
  g.textAlign = 'center';
  for (const lon of [-150, -90, -30, 0, 30, 90, 150]) {
    const x = PAD.l + ((lon + 180) / 360) * pw;
    g.fillText(lon === 0 ? '0°' : `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}`, x, H - PAD.b + 36);
  }
  g.textAlign = 'right';
  for (const h of [0, 6, 12, 18, 24]) g.fillText(`${String(h).padStart(2, '0')}:00`, PAD.l - 14, PAD.t + (h / 24) * ph + 7);
  g.textAlign = 'left';
  g.fillText('UTC', 20, PAD.t - 18);

  // Title + legend
  const date = new Date(live.dayMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  g.fillStyle = '#f0cf8a';
  g.font = '500 20px Inter, sans-serif';
  g.fillText('THE ENDLESS ADHĀN', PAD.l, 58);
  g.fillStyle = '#f3efe6';
  g.font = '500 54px "Cormorant Garamond", Georgia, serif';
  g.fillText(`A day of prayer · ${date}`, PAD.l, 112);
  g.font = '400 20px Inter, sans-serif';
  g.textAlign = 'right';
  let lx = W - PAD.r;
  for (let p = 4; p >= 0; p--) {
    const label = PRAYER_NAMES[p]!;
    g.fillStyle = 'rgba(243,239,230,0.85)';
    g.fillText(label, lx, 108);
    const tw = g.measureText(label).width;
    g.fillStyle = PRAYER_COLORS[p]!;
    g.beginPath(); g.arc(lx - tw - 14, 101, 7, 0, Math.PI * 2); g.fill();
    lx -= tw + 46;
  }
  g.textAlign = 'left';
  g.fillStyle = 'rgba(243,239,230,0.5)';
  g.font = '400 18px Inter, sans-serif';
  g.fillText(`${total.toLocaleString()} calculated prayer-time entries at ${masjids.n.toLocaleString()} mapped masjids (© OpenStreetMap contributors, ODbL). Each point is one masjid entering one prayer time.`, PAD.l, H - 22);
  return cv;
}

export function openDayArt(A: any) {
  if (!A.live) return;
  const cv = renderDayArt(A);
  const wrap = document.createElement('div');
  wrap.className = 'dayart';
  wrap.innerHTML = `<div class="dayart-inner panel"><button class="close" type="button" aria-label="Close">×</button></div>`;
  const inner = wrap.firstElementChild as HTMLElement;
  cv.className = 'dayart-canvas';
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'A day of prayer: calculated prayer-time entries by longitude and time of day, forming five diagonal bands.');
  inner.appendChild(cv);
  const dl = document.createElement('button');
  dl.className = 'pill small';
  dl.type = 'button';
  dl.textContent = 'Download image';
  dl.onclick = () => cv.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b!); a.download = 'a-day-of-prayer.png'; a.click(); });
  inner.appendChild(dl);
  (inner.querySelector('.close') as HTMLElement).onclick = () => wrap.remove();
  wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
  document.body.appendChild(wrap);
}
