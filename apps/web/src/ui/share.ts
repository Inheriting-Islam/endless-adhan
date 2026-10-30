/* eslint-disable @typescript-eslint/no-explicit-any */
// "Your sunset, the world's sunset": a share card built in the browser from a snapshot of the real globe.
// Wording states what is calculated; it never claims anyone prayed (02 §7).
import { clock } from '../clock.ts';
import { PRAYER_COLORS, PRAYER_NAMES } from '../globe/globe.ts';
import { PROFILE_LIST, profileIndexForCountry } from '@schedule/profiles.ts';

const W = 1200, H = 630;

export async function makeShareCard(A: any): Promise<{ blob: Blob; text: string; url: string } | null> {
  const { globe, live, home } = A;
  if (!live || !home) return null;
  const now = clock.now();
  const nowMin = (now - live.dayMs) / 60000;
  // The prayer whose time most recently began at "home".
  const next = (await import('../main.ts')).nextPrayerForHome();
  const order = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const p = next ? (order.indexOf(next.name) + 4) % 5 : 3;
  const count = live.thisHour(nowMin, p);

  // Snapshot: render one frame and read the canvas in the same task.
  await globe.renderer.renderAsync?.(globe.scene, globe.camera).catch(() => {});
  globe.pipeline.render();
  const src = globe.renderer.domElement as HTMLCanvasElement;
  const snap = await createImageBitmap(src);

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#05070b';
  g.fillRect(0, 0, W, H);
  // Globe on the right, cropped square from the centre of the view.
  const s = Math.min(snap.width, snap.height) * 0.92;
  g.drawImage(snap, (snap.width - s) / 2, (snap.height - s) / 2, s, s, W - H + 10, 0, H, H);
  const grad = g.createLinearGradient(0, 0, W * 0.62, 0);
  grad.addColorStop(0, 'rgba(5,7,11,1)'); grad.addColorStop(0.75, 'rgba(5,7,11,0.85)'); grad.addColorStop(1, 'rgba(5,7,11,0)');
  g.fillStyle = grad; g.fillRect(0, 0, W * 0.62, H);

  await document.fonts.load('48px "Cormorant Garamond"').catch(() => {});
  g.fillStyle = '#f0cf8a';
  g.font = '500 18px Inter, sans-serif';
  g.letterSpacing = '6px';
  g.fillText('THE ENDLESS ADHĀN', 64, 84);
  g.letterSpacing = '0px';
  g.fillStyle = PRAYER_COLORS[p]!;
  g.beginPath(); g.arc(72, 168, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f3efe6';
  g.font = '500 64px "Cormorant Garamond", Georgia, serif';
  g.fillText(`${PRAYER_NAMES[p]} in ${home.name}`, 96, 190);
  g.font = '400 26px Inter, sans-serif';
  g.fillStyle = 'rgba(243,239,230,0.88)';
  wrap(g, `alongside ${count.toLocaleString()} mapped masjids entering ${PRAYER_NAMES[p]} this hour`, 64, 250, 560, 36);
  g.font = '400 17px Inter, sans-serif';
  g.fillStyle = 'rgba(243,239,230,0.55)';
  const prof = PROFILE_LIST[profileIndexForCountry(home.cc)]!;
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: home.tz }).format(now);
  g.fillText(`${date} · calculated times (${prof.label})`, 64, 520);
  g.fillText('Masjids © OpenStreetMap contributors (ODbL) · NASA imagery', 64, 548);
  g.fillStyle = '#f0cf8a';
  g.fillText(location.host || 'endless-adhan', 64, 582);

  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
  const url = `${location.origin}/?at=${new Date(now).toISOString()}&ll=${home.lat.toFixed(2)},${home.lon.toFixed(2)},2.6`;
  return { blob, text: `${PRAYER_NAMES[p]} in ${home.name}, alongside ${count.toLocaleString()} mapped masjids entering ${PRAYER_NAMES[p]} this hour.`, url };
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) g.fillText(line, x, y);
}

export async function shareMoment(A: any) {
  const card = await makeShareCard(A);
  if (!card) return;
  const file = new File([card.blob], 'endless-adhan.png', { type: 'image/png' });
  const nav = navigator as any;
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text: card.text, url: card.url }); return; } catch { /* cancelled */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(card.blob);
  a.download = 'endless-adhan.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
