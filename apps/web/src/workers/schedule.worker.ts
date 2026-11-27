// Schedule worker: runs the canonical float64 engine off the main thread.
//  • field:   0.5° illustrative prayer field for D-1, D, D+1 (half-float textures)
//  • masjids: per-point event times for D-1, D, D+1 + the canonical event index
import { DataUtils } from 'three';
import { computeDayBatch, SLOTS, UNAVAILABLE } from '@schedule/batch.ts';
import { PROFILE_INDEX } from '@schedule/profiles.ts';
import { isRamadanNight } from '@schedule/hijri.ts';
import { zoneDayMinutes, type AuthorityTimetable, type ZoneTable } from '../timetables.ts';

const DAY = 86_400_000;

/** Ramadan mask (Umm al-Qura calendar, local day by longitude), bucketed per degree: Intl per point would be slow. */
function ramadanMask(lon: ArrayLike<number>, dayMs: number) {
  const bucket = new Uint8Array(361);
  for (let b = 0; b <= 360; b++) bucket[b] = isRamadanNight(dayMs, b - 180) ? 1 : 0;
  if (!bucket.some((v) => v)) return undefined;
  const m = new Uint8Array(lon.length);
  for (let i = 0; i < lon.length; i++) m[i] = bucket[Math.round(lon[i]! + 180)]!;
  return m;
}
const P5 = [0, 2, 3, 4, 5] as const; // fajr, dhuhr, asr, maghrib, isha
const FIELD_W = 720, FIELD_H = 360;
const HALF_NONE = 65000;
/** Typical local solar minute per prayer; stored values are offsets from it (half-float precision ≈ 0.1 min). */
export const FIELD_BASE = [300, 735, 900, 1080, 1170];

let masjids: { lat: Float32Array; lon: Float32Array; profile: Uint8Array; city: Int32Array; nCities: number } | null = null;

// Official authority timetables (docs/04 "Timetable profiles"): assigned masjids take the published times.
let tt: { assign: Int16Array; zones: ZoneTable['zones']; docs: Map<string, AuthorityTimetable> } | null = null;

async function loadTimetables(base: string, build?: string) {
  const b = new URL(base.endsWith('/') ? base : base + '/', self.location.href);
  const at = (f: string) => { const u = new URL(f, b); if (build) u.searchParams.set('v', build); return u; };
  const [zones, buf] = await Promise.all([
    fetch(at('zones.json')).then((r) => { if (!r.ok) throw new Error(`zones.json HTTP ${r.status}`); return r.json() as Promise<ZoneTable>; }),
    fetch(at('assign.bin')).then((r) => { if (!r.ok) throw new Error(`assign.bin HTTP ${r.status}`); return r.arrayBuffer(); }),
  ]);
  const assign = new Int16Array(buf);
  if (masjids && assign.length !== masjids.lat.length) throw new Error(`timetable assignment is for ${assign.length} masjids, data has ${masjids.lat.length}: re-run npm run timetables`);
  if (build && zones.masjidBuild && zones.masjidBuild !== build) throw new Error(`timetable assignment is for data build ${zones.masjidBuild}, page has ${build}: re-run npm run timetables`);
  const docs = new Map<string, AuthorityTimetable>();
  await Promise.all(Object.entries(zones.authorities).filter(([, a]) => a.assigned > 0).map(async ([name, a]) => {
    // An authority file may be absent (it isn't in the public repo); static hosts can answer that with the SPA's
    // index.html and a 200, so skip anything that isn't JSON and let those masjids keep their formula times.
    try {
      const r = await fetch(at(a.file));
      if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) docs.set(name, await r.json());
    } catch { /* formula times for this authority */ }
  }));
  tt = { assign, zones: zones.zones, docs };
  return Object.fromEntries([...docs].map(([k, d]) => [k, { from: d.from, days: d.days }]));
}

/**
 * Overwrite formula times (in place) with timetable times for assigned masjids on local date D (UTC date of dayMs).
 * Returns the per-masjid source flag (0 formula, 1 timetable) when `flags` is given.
 */
function applyTimetables(times: Int16Array, dayMs: number, flags?: Uint8Array) {
  if (!tt || !masjids || tt.assign.length !== masjids.lat.length) return;
  const nz = tt.zones.length;
  const zt = new Float64Array(nz * 6).fill(NaN);
  const have = new Uint8Array(nz);
  const tmp = new Float64Array(6);
  for (let g = 0; g < nz; g++) {
    const z = tt.zones[g]!;
    const doc = tt.docs.get(z.authority);
    if (!doc || !zoneDayMinutes(doc, z.z, dayMs, tmp)) continue;
    zt.set(tmp, g * 6);
    have[g] = 1;
  }
  const a = tt.assign;
  for (let i = 0; i < a.length; i++) {
    const g = a[i]!;
    if (g < 0 || !have[g]) continue;
    for (let k = 0; k < SLOTS; k++) {
      const v = zt[g * 6 + k]!;
      if (v === v) times[i * SLOTS + k] = Math.round(v);
    }
    if (flags) flags[i] = 1;
  }
}

function fieldFor(dayMs: number, grid: Uint8Array) {
  const n = FIELD_W * FIELD_H;
  const lat = new Float32Array(n), lon = new Float32Array(n), prof = new Uint8Array(n);
  const fallback = PROFILE_INDEX['mwl'] ?? 0;
  for (let r = 0; r < FIELD_H; r++) for (let c = 0; c < FIELD_W; c++) {
    const i = r * FIELD_W + c;
    lat[i] = 90 - (r + 0.5) * 0.5;
    lon[i] = -180 + (c + 0.5) * 0.5;
    prof[i] = grid[i] === 255 ? fallback : grid[i]!;
  }
  // One RGBA16F texture per prayer: R,G,B = day D-1, D, D+1 as local-solar minutes; A = land mask.
  const tex = P5.map(() => new Uint16Array(n * 4));
  for (let d = -1; d <= 1; d++) {
    const { times } = computeDayBatch(lat, lon, prof, dayMs + d * DAY, { ramadan: ramadanMask(lon, dayMs + d * DAY) });
    for (let i = 0; i < n; i++) {
      const lonMin = lon[i]! * 4;
      for (let p = 0; p < 5; p++) {
        const t = times[i * SLOTS + P5[p]!]!;
        const v = t === UNAVAILABLE ? HALF_NONE : t + lonMin - FIELD_BASE[p]!; // offset from typical local solar time
        tex[p]![i * 4 + d + 1] = DataUtils.toHalfFloat(v);
        if (d === 0) tex[p]![i * 4 + 3] = DataUtils.toHalfFloat(grid[i] === 255 ? 0 : 1);
      }
    }
  }
  // The field is illustrative: smooth it lightly so country borders don't read as jagged steps.
  for (const t of tex) blurField(t);
  return tex;
}

function blurField(t: Uint16Array) {
  const W = FIELD_W, H = FIELD_H;
  const src = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) src[i * 3 + k] = DataUtils.fromHalfFloat(t[i * 4 + k]!);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (let k = 0; k < 3; k++) {
    const v0 = src[(r * W + c) * 3 + k]!;
    if (v0 >= 5000) continue; // unavailable
    let sum = 0, n = 0;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= H || cc < 0 || cc >= W) continue;
      const v = src[(rr * W + cc) * 3 + k]!;
      if (v >= 5000 || Math.abs(v - v0) > 60) continue;
      sum += v; n++;
    }
    t[(r * W + c) * 4 + k] = DataUtils.toHalfFloat(sum / n);
  }
}

/** Per-point slots (16 floats: 15 event minutes rel. to D midnight, prayer = k % 5; slot 15 spare) and sorted event index. */
function masjidSchedules(dayMs: number) {
  const m = masjids!;
  const n = m.lat.length;
  const slots = new Float32Array(n * 16).fill(1e6);
  // Canonical index: all events of the 3 days, per prayer, sorted by minute (relative to D midnight).
  const evMin: Int32Array[] = [], evIdx: Int32Array[] = [];
  const counts = new Int32Array(5);
  const source = new Uint8Array(n); // 0 formula, 1 official timetable (for day D)
  const all = [-1, 0, 1].map((d) => {
    const t = computeDayBatch(m.lat, m.lon, m.profile, dayMs + d * DAY, { ramadan: ramadanMask(m.lon, dayMs + d * DAY) }).times;
    applyTimetables(t, dayMs + d * DAY, d === 0 ? source : undefined);
    return t;
  });
  for (let p = 0; p < 5; p++) { evMin.push(new Int32Array(n * 3)); evIdx.push(new Int32Array(n * 3)); }
  for (let di = 0; di < 3; di++) {
    const t = all[di]!, shift = (di - 1) * 1440;
    for (let i = 0; i < n; i++) for (let p = 0; p < 5; p++) {
      const v = t[i * SLOTS + P5[p]!]!;
      if (v === UNAVAILABLE) continue;
      const mm = v + shift;
      slots[i * 16 + di * 5 + p] = mm;
      const c = counts[p]!++;
      evMin[p]![c] = mm; evIdx[p]![c] = i;
    }
  }
  // Sort by packing (minute, index) into one float64 key; native typed sort is fast.
  const IDX = 2 ** 21;
  for (let p = 0; p < 5; p++) {
    const c = counts[p]!;
    const key = new Float64Array(c);
    for (let k = 0; k < c; k++) key[k] = (evMin[p]![k]! + 4320) * IDX + evIdx[p]![k]!;
    key.sort();
    const sm = new Int32Array(c), si = new Int32Array(c);
    for (let k = 0; k < c; k++) { const q = Math.floor(key[k]! / IDX); sm[k] = q - 4320; si[k] = key[k]! - q * IDX; }
    evMin[p] = sm; evIdx[p] = si;
  }
  // City-level first entries for the ticker: earliest masjid per (city, prayer, day).
  const cityEv: number[] = []; // [minute, prayer, city, count]
  const nc = m.nCities;
  if (nc > 0) {
    const first = new Float64Array(nc * 15).fill(Infinity);
    const cnt = new Int32Array(nc);
    for (let i = 0; i < n; i++) {
      const c = m.city[i]!;
      if (c < 0) continue;
      cnt[c]!++;
      for (let k = 0; k < 15; k++) {
        const v = slots[i * 16 + k]!;
        if (v < first[c * 15 + k]!) first[c * 15 + k] = v;
      }
    }
    for (let c = 0; c < nc; c++) for (let k = 0; k < 15; k++) {
      const v = first[c * 15 + k]!;
      if (v < 1e5) cityEv.push(v, k % 5, c, cnt[c]!);
    }
  }
  const ce = new Float64Array(cityEv);
  const ord = Array.from({ length: ce.length / 4 }, (_, k) => k).sort((a, b) => ce[a * 4]! - ce[b * 4]!);
  const cityEvents = new Float64Array(ce.length);
  ord.forEach((k, j) => cityEvents.set(ce.subarray(k * 4, k * 4 + 4), j * 4));
  return { slots, evMin, evIdx, cityEvents, source };
}

self.onmessage = (e: MessageEvent) => {
  const { id, kind } = e.data;
  try {
    if (kind === 'field') {
      const tex = fieldFor(e.data.dayMs, e.data.grid);
      (self as unknown as Worker).postMessage({ id, tex }, tex.map((t) => t.buffer));
    } else if (kind === 'loadMasjids') {
      masjids = e.data.data;
      (self as unknown as Worker).postMessage({ id, ok: true });
    } else if (kind === 'masjids') {
      const t0 = performance.now();
      const r = masjidSchedules(e.data.dayMs);
      const ms = performance.now() - t0;
      (self as unknown as Worker).postMessage({ id, ...r, ms },
        [r.slots.buffer, ...r.evMin.map((a) => a.buffer), ...r.evIdx.map((a) => a.buffer), r.cityEvents.buffer, r.source.buffer]);
    } else if (kind === 'loadTimetables') {
      // { kind: 'loadTimetables', base?: '/data/timetables/', build?: manifest.build } → { ok, authorities: { name: { from, days } } }
      loadTimetables(e.data.base ?? '/data/timetables/', e.data.build).then(
        (authorities) => (self as unknown as Worker).postMessage({ id, ok: true, authorities }),
        (err) => (self as unknown as Worker).postMessage({ id, error: String(err) }),
      );
    }
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
