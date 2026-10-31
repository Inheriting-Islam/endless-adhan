import { dataUrl, initData } from './data.ts';
import './styles.css';
import { Globe, PRAYER_COLORS, PRAYER_NAMES } from './globe/globe.ts';
import { MasjidLayer, loadMasjids, type MasjidData } from './globe/masjids.ts';
import { QiblaLines } from './globe/qibla.ts';
import { Landmarks } from './globe/landmarks.ts';
import { clock, syncServerTime } from './clock.ts';
import { subsolar, guessHomeLon, toXYZ, fromXYZ, distanceKm } from './geo.ts';
import { LiveIndex, type CityRow } from './live.ts';
import { nextPrayer } from './schedule.ts';
import { PROFILE_LIST, profileIndexForCountry } from '@schedule/profiles.ts';
import { initUI, ui } from './ui/ui.ts';
import { isRamadan } from '@schedule/hijri.ts';
import { setRamadanView, ramadanView } from './ui/i18n.ts';
import { Listener } from './audio/listen.ts';
import * as THREE from 'three/webgpu';

const DAY = 86_400_000;

// ---------- worker RPC ----------
const worker = new Worker(new URL('./workers/schedule.worker.ts', import.meta.url), { type: 'module' });
let reqId = 0;
const pending = new Map<number, (v: any) => void>();
worker.onmessage = (e) => {
  const f = pending.get(e.data.id);
  pending.delete(e.data.id);
  if (e.data.error) console.error('[worker]', e.data.error);
  f?.(e.data);
};
function ask<T = any>(msg: object, transfer: Transferable[] = []): Promise<T> {
  const id = ++reqId;
  return new Promise((res) => { pending.set(id, res); worker.postMessage({ id, ...msg }, transfer); });
}

// ---------- state ----------
export const app = {
  globe: new Globe(document.getElementById('stage')!),
  masjids: null as MasjidData | null,
  layer: null as MasjidLayer | null,
  qibla: null as QiblaLines | null,
  landmarks: null as Landmarks | null,
  live: null as LiveIndex | null,
  cities: [] as CityRow[],
  home: null as null | { name: string; cc: string; country: string; lat: number; lon: number; tz: string },
  listener: new Listener(),
  focus: null as null | { idx: number; prayer: number },
  fieldDay: -1,
  fieldBusy: false,
  schedDay: -1,
  schedBusy: false,
};
(window as any).__app = app;

function nowMinRel(dayMs: number) { return (clock.now() - dayMs) / 60000; }

async function boot() {
  const { globe } = app;
  const man = await initData();
  initUI(app);
  // URL time first, so every renderer (and the fallback) shows the shared moment.
  const q0 = new URLSearchParams(location.search);
  const at0 = q0.get('at');
  if (at0 && !Number.isNaN(Date.parse(at0))) clock.set(Date.parse(at0));
  // Correct a wrong device clock (e.g. a foyer PC) against the server; repeat every 10 minutes.
  syncServerTime();
  setInterval(() => syncServerTime(), 600_000);
  try {
    await globe.init();
  } catch (e) {
    console.warn('3D unavailable, running without the globe', e);
    return bootNo3D();
  }

  const q = q0;
  const ll = q.get('ll')?.split(',').map(Number);
  if (ll && ll.length >= 2 && ll.every(Number.isFinite)) globe.lookAt(ll[0]!, ll[1]!, ll[2] ?? 4.2);
  else globe.lookAt(20, guessHomeLon() + 20, innerWidth < innerHeight ? 6.2 : 4.4);
  if (q.has('skip') || q.has('screen')) ui.skipOpening();
  if (q.has('screen')) import('./ui/screen.ts').then((m) => m.startScreen(app, q));

  const [grid, masjids, cities, tzCities, landmarks] = await Promise.all([
    fetch(dataUrl('profile-grid.bin')).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)),
    loadMasjids(),
    fetch(dataUrl('cities.json')).then((r) => r.json()),
    fetch(dataUrl('tz-cities.json')).then((r) => r.json()),
    fetch(dataUrl('landmarks.json')).then((r) => r.json()),
  ]);
  app.cities = cities.map((c: any[]) => ({ name: c[0], cc: c[1], country: c[2], lat: c[3], lon: c[4], pop: c[5], n: c[6], tz: c[7] }));
  app.masjids = masjids;
  if (masjids.n !== man.total) throw new Error(`Data mismatch: ${masjids.n} points vs manifest ${man.total}. Please reload.`);

  // Home: the largest city in the browser's time zone (no location request).
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const saved = (() => { try { return JSON.parse(localStorage.getItem('ea.home') || 'null'); } catch { return null; } })();
  const t = saved ?? (tzCities[tz] ? { name: tzCities[tz][0], cc: tzCities[tz][1], country: tzCities[tz][2], lat: tzCities[tz][3], lon: tzCities[tz][4], tz } : null);
  app.home = t;

  // Every tier draws every mapped place: thinning would make real masjids look unmapped (Codex review #16).
  const maxPts = masjids.n;
  globe.setDensity(masjids.lat, masjids.lon);
  app.layer = new MasjidLayer(globe.scene, masjids, maxPts);
  app.qibla = new QiblaLines(globe.scene);
  app.landmarks = new Landmarks(landmarks, globe.camera, globe.renderer.domElement);
  app.landmarks.onPick = (l) => ui.openLandmark(l);
  app.landmarks.setLang(document.documentElement.lang === 'ar');
  ui.initSearch();

  await ask({ kind: 'loadMasjids', data: { lat: masjids.lat, lon: masjids.lon, profile: masjids.profile, city: masjids.city, nCities: masjids.nCities } });
  // Official authority timetables (JAKIM, MUIS, Habous, London) override the formula for their masjids.
  // A missing or stale assignment just leaves the formula in place.
  await ask({ kind: 'loadTimetables', base: '/data/timetables/', build: man.build }).catch(() => null);

  // Bands draw in after the opening line (02 §1); immediate when the opening is skipped.
  const bandStart = performance.now() + (document.body.classList.contains('opening-active') ? 3800 : 0);
  globe.addFrameHook(() => { globe.uBandGain.value = Math.min(1, Math.max(0, (performance.now() - bandStart) / 2500)); });
  globe.addFrameHook(() => frame(grid));
  setInterval(tick, 1000);
  tick();
  ui.setStatus(`${globe.backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'} · ${globe.tier} · ${masjids.n.toLocaleString()} mapped places · OSM data ${new Date(man.data).toISOString().slice(0, 10)}`);
  (window as any).__ready = true;
}

function frame(grid: Uint8Array) {
  const { globe, layer } = app;
  const now = clock.now();
  const day = Math.floor(now / DAY) * DAY;
  const s = subsolar(now);
  globe.setSun(s.lat, s.lon);

  // One job in flight per kind; exact schedules take priority over the decorative field (Codex review #8).
  if (day !== app.fieldDay && !app.fieldBusy && !app.schedBusy) {
    app.fieldBusy = true;
    ask<{ tex: Uint16Array[] }>({ kind: 'field', dayMs: day, grid }).then((r) => {
      app.fieldBusy = false;
      globe.setField(r.tex);
      app.fieldDay = day; // the texture's own reference day travels with it
    });
  }
  globe.uNow.value = app.fieldDay > 0 ? (now - app.fieldDay) / 60000 : -1e6;
  if (globe.cloudTime) {
    const off = Math.abs(now - globe.cloudTime) / 3_600_000; // hours from observation
    globe.uClouds.value = Math.max(0, Math.min(1, 1 - (off - 3) / 3));
  }

  if (day !== app.schedDay && !app.schedBusy) {
    app.schedBusy = true;
    ask<any>({ kind: 'masjids', dayMs: day }).then((r) => {
      app.schedBusy = false;
      app.schedDay = day;
      layer!.setSchedules(r.slots);
      app.live = new LiveIndex(day, r.evMin, r.evIdx, r.cityEvents);
      layer!.dayMs = day;
      console.log(`schedules ${Math.round(r.ms)} ms`);
      tick();
    });
  }
  if (layer && app.schedDay > 0) layer.uNow.value = (now - app.schedDay) / 60000;
  if (layer) layer.uDist.value = globe.camera.position.length();
  app.qibla?.update(globe.camera.position.length());
  ui.placeBandLabels(globe.camera, globe.renderer.domElement);
  // Landmark labels stay clear of band labels and of the control stack (chips row on phones).
  const tg = document.querySelector('.toggles') as HTMLElement | null;
  const limit = tg && innerWidth <= 760 ? tg.getBoundingClientRect().top - 12 : Infinity;
  app.landmarks?.update(ui.bandBoxes, limit);
  ui.frame(now);
}

function tick() {
  const { live, masjids } = app;
  ui.updateClock(clock.now());
  if (!live || !masjids) return;
  const nowMin = nowMinRel(live.dayMs);
  // Schedules cover D-1..D+1 of their reference day; outside that window the numbers would be wrong.
  const stale = nowMin < -1440 + 30 || nowMin > 2880 - 30;
  document.getElementById('counter')!.classList.toggle('stale', stale);
  if (stale) return;
  // Ramadan presentation (Umm al-Qura at the view centre; local announcements may differ by a day).
  const cp = app.globe.camera.position, c = app.globe.renderer ? fromXYZ(cp.x, cp.y, cp.z) : { lon: app.home?.lon ?? 0 };
  const ram = isRamadan(clock.now(), c.lon);
  if (ram !== ramadanView) { setRamadanView(ram); document.body.classList.toggle('ramadan', ram); ui.setRamadan(ram); }
  const by = live.enteringByPrayer(nowMin);
  ui.drawPulse(live, nowMin);
  ui.setCounter(by, live.enteringDistinct(nowMin));
  const recent = live.recentCities(nowMin, 4);
  ui.setTicker(recent.map((e) => ({ ...e, c: app.cities[e.city]! })));
  ui.setNext(nextPrayerForHome());
  // Qibla lines from a sample of masjids entering now.
  // Prayer-name labels riding each band: median position of masjids entering that prayer on the visible side.
  {
    const cp = app.globe.camera.position.clone().normalize();
    const by: { lat: number; lon: number }[][] = [[], [], [], [], []];
    for (const p of live.enteringPoints(nowMin, 400)) {
      const la = masjids.lat[p.idx]!, lo = masjids.lon[p.idx]!;
      const v = toXYZ(la, lo, 1) as number[];
      if (v[0]! * cp.x + v[1]! * cp.y + v[2]! * cp.z > 0.25) by[p.prayer]!.push({ lat: la, lon: lo });
    }
    ui.setBandLabels(by.map((pts) => {
      if (pts.length < 3) return null;
      const la = pts.map((q) => q.lat).sort((a, b) => a - b), lo = pts.map((q) => q.lon).sort((a, b) => a - b);
      return { lat: la[la.length >> 1]!, lon: lo[lo.length >> 1]! };
    }));
  }
  if (app.focus) {
    // While a voice plays, show only that masjid's direction to the qibla.
    app.qibla?.setSources([[masjids.lat[app.focus.idx]!, masjids.lon[app.focus.idx]!, app.focus.prayer]]);
  } else {
    const pts = live.enteringPoints(nowMin, 60);
    app.qibla?.setSources(pts.slice(0, 260).map((p) => [masjids.lat[p.idx]!, masjids.lon[p.idx]!, p.prayer] as [number, number, number]));
  }
}

/** Devices without WebGPU or WebGL2: no globe, but the live counter, ticker and next prayer still run. */
async function bootNo3D() {
  document.body.classList.add('no-3d');
  ui.skipOpening();
  const note = document.createElement('p');
  note.className = 'no3d-note';
  note.textContent = 'This device can’t draw the 3D globe, but the live count below is the same everywhere.';
  document.body.appendChild(note);
  const [masjids, cities, tzCities] = await Promise.all([
    loadMasjids(), fetch(dataUrl('cities.json')).then((r) => r.json()), fetch(dataUrl('tz-cities.json')).then((r) => r.json()),
  ]);
  app.masjids = masjids;
  app.cities = cities.map((c: any[]) => ({ name: c[0], cc: c[1], country: c[2], lat: c[3], lon: c[4], pop: c[5], n: c[6], tz: c[7] }));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tzCities[tz]) app.home = { name: tzCities[tz][0], cc: tzCities[tz][1], country: tzCities[tz][2], lat: tzCities[tz][3], lon: tzCities[tz][4], tz };
  await ask({ kind: 'loadMasjids', data: { lat: masjids.lat, lon: masjids.lon, profile: masjids.profile, city: masjids.city, nCities: masjids.nCities } });
  await ask({ kind: 'loadTimetables', base: '/data/timetables/', build: (await initData()).build }).catch(() => null);
  const refresh = async () => {
    const day = Math.floor(clock.now() / DAY) * DAY;
    if (day === app.schedDay) return;
    const r = await ask<any>({ kind: 'masjids', dayMs: day });
    app.schedDay = day;
    app.live = new LiveIndex(day, r.evMin, r.evIdx, r.cityEvents);
  };
  await refresh();
  setInterval(async () => {
    await refresh();
    const live = app.live!, nowMin = (clock.now() - live.dayMs) / 60000;
    ui.setCounter(live.enteringByPrayer(nowMin), live.enteringDistinct(nowMin));
    ui.setTicker(live.recentCities(nowMin, 4).map((e) => ({ ...e, c: app.cities[e.city]! })));
    ui.setNext(nextPrayerForHome());
    ui.updateClock(clock.now());
  }, 1000);
  ui.setStatus(`Without 3D · ${masjids.n.toLocaleString()} mapped places`);
  (window as any).__ready = true;
}

export function nextPrayerForHome() {
  const h = app.home;
  if (!h) return null;
  const prof = PROFILE_LIST[profileIndexForCountry(h.cc)]!;
  const e = nextPrayer(h.lat, h.lon, prof, clock.now());
  return e ? { name: e.name, ms: e.ms, place: h.name, profile: prof.label } : null;
}

/** Nearest drawn masjid to a screen point (within ~14 px). */
export function pickMasjid(clientX: number, clientY: number): number {
  const { globe, masjids } = app;
  if (!masjids) return -1;
  const rect = globe.renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, globe.camera);
  const hit = ray.intersectObject(globe.earth, false)[0];
  if (!hit) return -1;
  const { lat, lon } = fromXYZ(hit.point.x, hit.point.y, hit.point.z);
  // Search radius in km from the camera's height and ~14 px.
  const h = (globe.camera.position.length() - 1) * 6371;
  const kmPerPx = (2 * h * Math.tan((globe.camera.fov * Math.PI) / 360)) / rect.height;
  const r = Math.max(0.05, 14 * kmPerPx);
  let best = -1, bd = r;
  const dLat = r / 111, dLon = r / (111 * Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  for (let i = 0; i < masjids.n; i++) {
    const a = masjids.lat[i]!, b = masjids.lon[i]!;
    if (Math.abs(a - lat) > dLat || Math.abs(b - lon) > dLon) continue;
    const d = distanceKm(lat, lon, a, b);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

export function flyTo(lat: number, lon: number, dist: number, ms = 2600) {
  const { globe } = app;
  const from = globe.camera.position.clone();
  const to = new THREE.Vector3(...(toXYZ(lat, lon, dist) as [number, number, number]));
  const r0 = from.length(), r1 = dist;
  const a = from.clone().normalize(), b = to.clone().normalize();
  const t0 = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return new Promise<void>((done) => {
    const step = () => {
      const t = reduce ? 1 : Math.min(1, (performance.now() - t0) / ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const dir = a.clone().lerp(b, e).normalize();
      // Rise a little mid-flight for a sense of travel.
      const lift = Math.sin(Math.PI * e) * Math.min(1.2, a.angleTo(b) * 0.9);
      globe.camera.position.copy(dir.multiplyScalar(r0 + (r1 - r0) * e + lift));
      globe.camera.lookAt(0, 0, 0);
      if (t < 1) requestAnimationFrame(step); else { globe.controls.update(); done(); }
    };
    step();
  });
}

export { PRAYER_COLORS, PRAYER_NAMES, ask };
boot().catch((e) => { console.error(e); ui.setStatus('Could not start: ' + e.message); });
