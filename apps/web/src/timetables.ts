// Official authority timetables (JAKIM, MUIS, LUPT, Habous …) — docs/04 "Timetable profiles".
// Data: /data/timetables/zones.json (combined zone table), assign.bin (Int16 per masjid → zone, -1 = formula),
// and one <authority>.json per authority with times as minutes after LOCAL midnight (zone × day × 6).
// Pure helpers here are shared with the schedule worker; timetableFor() is the main-thread entry point.
import { dataUrl, manifest } from './data.ts';

export const TT_PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type TtPrayer = (typeof TT_PRAYERS)[number];
const DAY = 86_400_000;

export interface AuthorityTimetable {
  authority: string;
  label?: string;
  source: string;
  sourcePage?: string;
  terms: string;
  fetchedAt: string;
  tz: string;
  zones: { id: string; name: string; lat: number; lon: number }[];
  from: string;
  days: number;
  times: number[];
}

export interface ZoneTable {
  masjids: number;
  masjidData: string;
  /** manifest.build of the masjids.bin the assignment was made for. */
  masjidBuild: string | null;
  authorities: Record<string, { file: string; label?: string; source: string; tz: string; from: string; days: number; assigned: number }>;
  zones: { authority: string; id: string; name: string; lat: number; lon: number; z: number }[];
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
/** Offset (minutes, local − UTC) of an IANA zone at a UTC instant. */
export function tzOffsetMin(tz: string, utcMs: number): number {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    fmtCache.set(tz, f);
  }
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(utcMs)) p[x.type] = +x.value;
  const asUtc = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour! % 24, p.minute!, p.second!);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60_000);
}

/** Wall-clock minute `localMin` on the local date whose UTC-midnight is `dayMs` → UTC ms (DST-safe, two-pass). */
export function localToUtcMs(dayMs: number, localMin: number, tz: string): number {
  const wall = dayMs + localMin * 60_000;
  const o1 = tzOffsetMin(tz, wall);
  const o2 = tzOffsetMin(tz, wall - o1 * 60_000);
  return wall - o2 * 60_000;
}

/** UTC midnight of the UTC calendar date containing `ms`. */
export const utcMidnight = (ms: number) => Math.floor(ms / DAY) * DAY;

/**
 * The 6 times of zone `z` on local date D (D = the UTC calendar date of `dayMs`), as minutes relative to
 * 0h UTC of D — the same convention as computeDayBatch. Missing values are NaN; null if D is not covered.
 */
export function zoneDayMinutes(doc: AuthorityTimetable, z: number, dayMs: number, out = new Float64Array(6)): Float64Array | null {
  const d0 = utcMidnight(dayMs);
  const di = Math.round((d0 - Date.parse(doc.from + 'T00:00:00Z')) / DAY);
  if (di < 0 || di >= doc.days || z < 0 || z >= doc.zones.length) return null;
  const b = (z * doc.days + di) * 6;
  const fixed = dayOffset(doc.tz, d0);
  let any = false;
  for (let k = 0; k < 6; k++) {
    const v = doc.times[b + k]!;
    if (v < 0) { out[k] = NaN; continue; }
    out[k] = fixed !== null ? v - fixed : (localToUtcMs(d0, v, doc.tz) - d0) / 60_000;
    any = true;
  }
  return any ? out : null;
}

/** The zone's UTC offset if it is constant over local date D (no DST change that day), else null. Cached. */
const offCache = new Map<string, number | null>();
function dayOffset(tz: string, d0: number): number | null {
  const key = tz + d0;
  let v = offCache.get(key);
  if (v === undefined) {
    // Local date D spans roughly [d0 − 14 h, d0 + 38 h] in UTC; sample its local start, noon and end.
    const noon = tzOffsetMin(tz, d0 + 12 * 3_600_000);
    const a = tzOffsetMin(tz, d0 - noon * 60_000), c = tzOffsetMin(tz, d0 + DAY - noon * 60_000 - 60_000);
    v = a === noon && c === noon ? noon : null;
    if (offCache.size > 4096) offCache.clear();
    offCache.set(key, v);
  }
  return v;
}

// ---------------------------------------------------------------- main thread

export interface TimetableHit {
  authority: string;
  label: string;
  zoneId: string;
  zoneName: string;
  sourceUrl: string;
  terms: string;
  fetchedAt: string;
  tz: string;
  /** UTC ms per prayer; NaN where the timetable has no value. */
  times: Record<TtPrayer, number>;
}

let base = '';
let index: Promise<{ zones: ZoneTable; assign: Int16Array } | null> | null = null;
const docs = new Map<string, Promise<AuthorityTimetable>>();

/** Optional: point the loader somewhere else (default: dataUrl('timetables/…'), pinned to the data build). */
export function setTimetableBase(url: string) { base = url.endsWith('/') ? url : url + '/'; index = null; docs.clear(); }

const url = (f: string) => (base ? base + f : dataUrl('timetables/' + f));

/** True when the assignment was built for the masjids.bin the page loaded (same build id, else same count). */
export function assignmentMatches(z: ZoneTable, assignLength: number): boolean {
  if (assignLength !== z.masjids) return false;
  const b = manifest?.build;
  return !b || !z.masjidBuild || b === z.masjidBuild;
}

function loadIndex() {
  index ??= Promise.all([
    fetch(url('zones.json')).then((r) => (r.ok ? r.json() : null)),
    fetch(url('assign.bin')).then((r) => (r.ok ? r.arrayBuffer() : null)),
  ]).then(([zones, buf]) => (zones && buf ? { zones: zones as ZoneTable, assign: new Int16Array(buf) } : null))
    .catch(() => null);
  return index;
}

export function loadAuthority(authority: string, file = `${authority}.json`): Promise<AuthorityTimetable> {
  let p = docs.get(authority);
  if (!p) {
    p = fetch(url(file)).then((r) => { if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`); return r.json(); });
    docs.set(authority, p);
  }
  return p;
}

/**
 * Official timetable for masjid `masjidIndex` (index into masjids.bin) on the local date D = UTC calendar date of
 * `dayMs` (same day convention as the engine), or null where the masjid uses a formula or D is outside the coverage.
 */
export async function timetableFor(masjidIndex: number, dayMs: number): Promise<TimetableHit | null> {
  const ix = await loadIndex();
  if (!ix || !assignmentMatches(ix.zones, ix.assign.length)) return null; // stale build: data and assignment disagree
  const g = ix.assign[masjidIndex] ?? -1;
  if (g < 0) return null;
  const zone = ix.zones.zones[g]!;
  const meta = ix.zones.authorities[zone.authority]!;
  const doc = await loadAuthority(zone.authority, meta.file);
  const m = zoneDayMinutes(doc, zone.z, dayMs);
  if (!m) return null;
  const d0 = utcMidnight(dayMs);
  const times = {} as Record<TtPrayer, number>;
  TT_PRAYERS.forEach((p, k) => { times[p] = Number.isNaN(m[k]!) ? NaN : d0 + m[k]! * 60_000; });
  return {
    authority: zone.authority, label: doc.label ?? zone.authority, zoneId: zone.id, zoneName: zone.name,
    sourceUrl: doc.sourcePage ?? doc.source, terms: doc.terms, fetchedAt: doc.fetchedAt, tz: doc.tz, times,
  };
}

/** Which timetable zone (if any) a masjid uses, without loading the authority file. */
export async function timetableZoneOf(masjidIndex: number): Promise<{ authority: string; zoneId: string; zoneName: string } | null> {
  const ix = await loadIndex();
  if (!ix || !assignmentMatches(ix.zones, ix.assign.length)) return null;
  const g = ix.assign[masjidIndex] ?? -1;
  if (g < 0) return null;
  const z = ix.zones.zones[g]!;
  return { authority: z.authority, zoneId: z.id, zoneName: z.name };
}
