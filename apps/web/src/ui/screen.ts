/* eslint-disable @typescript-eslint/no-explicit-any */
// Wall-screen mode for a masjid foyer: ?screen&m=<index> or ?screen&lat=..&lon=..&name=..
// Silent by default, calm animation, readable across a room. Reloads only on a detected fault (07).
import { dataUrl } from '../data.ts';
import { clock } from '../clock.ts';
import { localDayTimetable, nextPrayer, calcNote } from '../schedule.ts';
import { PROFILE_LIST, profileIndexForCountry } from '@schedule/profiles.ts';
import { distanceKm } from '../geo.ts';


export async function startScreen(A: any, q: URLSearchParams) {
  document.body.classList.add('screen-mode');
  const panel = document.createElement('section');
  panel.className = 'screen-panel';
  panel.innerHTML = `<div class="sc-count" id="scCount">—</div><div class="sc-rule"></div><ol class="sc-times" id="scTimes"></ol><div class="sc-name" id="scName"></div><div class="sc-note" id="scNote"></div><div class="sc-foot">The Endless Adhān · from Inheriting Islam · free for every masjid</div>`;
  document.body.appendChild(panel);

  for (let k = 0; k < 200 && !A.masjids; k++) await new Promise((r) => setTimeout(r, 100));
  let lat = +(q.get('lat') ?? NaN), lon = +(q.get('lon') ?? NaN), name = q.get('name') ?? '', profile = -1;
  // ?id=<stable masjid id> (survives data refreshes). Legacy ?m=<index> is accepted for testing only.
  let i = -1;
  if (q.get('id')) i = await (await import('../ids.ts')).indexOfStableId(+q.get('id')!);
  else if (q.get('m') !== null) i = +q.get('m')!;
  if (i >= 0 && A.masjids && i < A.masjids.n) {
    lat = A.masjids.lat[i]; lon = A.masjids.lon[i]; profile = A.masjids.profile[i];
    if (!name) {
      const rows = await fetch(dataUrl(`meta/${Math.floor(i / 4096)}.json`)).then((r) => r.json()).catch(() => []);
      name = rows[i % 4096]?.[0] || rows[i % 4096]?.[2] || '';
    }
  }
  if (!Number.isFinite(lat)) { lat = A.home?.lat ?? 21.42; lon = A.home?.lon ?? 39.83; name ||= A.home?.name ?? ''; }
  let city: any = null, bd = Infinity;
  for (const c of A.cities) { if (Math.abs(c.lat - lat) > 5) continue; const d = distanceKm(lat, lon, c.lat, c.lon); if (d < bd) { bd = d; city = c; } }
  if (!name && city) name = `Masjid · ${city.name}`;
  const tz = q.get('tz') ?? (i >= 0 ? await (await import('../tz.ts')).tzOf(i) : null) ?? city?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const prof = PROFILE_LIST[profile >= 0 ? profile : profileIndexForCountry(city?.cc)]!;
  document.getElementById('scName')!.textContent = name || (city ? city.name : '');
  A.globe.lookAt(lat, lon, 3.4);
  // Shift the globe to the right half so the panel never covers the masjid's region.
  const shift = () => { const w = innerWidth, h = innerHeight; A.globe.camera.setViewOffset(w, h, -w * 0.24, 0, w, h); };
  shift();
  addEventListener('resize', shift);
  A.globe.controls.enabled = false;
  A.qibla?.setEnabled(false);
  const motion = q.get('motion') ?? 'gentle';
  if (motion !== 'still') {
    // A slow sway around the masjid's region; it never wanders off.
    const base = A.globe.camera.position.clone();
    const t0 = performance.now();
    A.globe.addFrameHook(() => {
      const t = (performance.now() - t0) / 1000;
      const amp = motion === 'full' ? 0.22 : 0.08;
      A.globe.camera.position.copy(base).applyAxisAngle(new (base.constructor as any)(0, 1, 0), Math.sin(t / 90) * amp);
      A.globe.camera.lookAt(0, 0, 0);
    });
  }

  const fmt = (ms: number) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(ms);
  const tick = () => {
    const now = clock.now();
    const { times: t } = localDayTimetable(lat, lon, prof, now, tz);
    const next = nextPrayer(lat, lon, prof, now);
    if (next) {
      const sec = Math.max(0, Math.floor((next.ms - now) / 1000));
      const h = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
      document.getElementById('scCount')!.textContent = `${next.name} in ${h ? `${h}:${String(mm).padStart(2, '0')}` : mm}:${String(ss).padStart(2, '0')}`;
    }
    const rows: [string, number][] = [['Fajr', t.fajr], ['Dhuhr', t.dhuhr], ['Asr', t.asr], ['Maghrib', t.maghrib], ['Isha', t.isha]];
    document.getElementById('scTimes')!.innerHTML = rows
      .map(([n, ms]) => `<li class="${next && next.ms === ms ? 'next' : ''}"><span>${n}</span><span>${Number.isFinite(ms) ? fmt(ms) : '—'}</span></li>`).join('');
    const note = calcNote(t.flags);
    document.getElementById('scNote')!.textContent = `Calculated · ${prof.label}${note ? ` · ${note}` : ''} · Follow your masjid’s own timetable for iqāmah. Masjid data © OpenStreetMap contributors.`;
  };
  tick();
  setInterval(tick, 1000);

  // Fault watchdog: reload only if frames stop or the GPU device is lost.
  let lastFrame = performance.now();
  A.globe.addFrameHook(() => (lastFrame = performance.now()));
  setInterval(() => { if (performance.now() - lastFrame > 30_000 && document.visibilityState === 'visible') location.reload(); }, 10_000);
}
