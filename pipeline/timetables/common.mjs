// Shared helpers for the authority-timetable fetchers (docs/04 "Timetable profiles").
//  • politeGet: sequential, delayed, identified fetches with an on-disk cache in pipeline/raw/timetables
//  • normalized output writer: apps/web/public/data/timetables/<authority>.json
//  • polygon index (same latitude-bucket even-odd test as pipeline/geo.mjs) for zone polygons
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const RAW = path.join(ROOT, 'pipeline/raw/timetables');
export const OUT = path.join(ROOT, 'apps/web/public/data/timetables');
export const UA = 'EndlessAdhan/0.1 (+https://inheritingislam.com)';
export const PRAYER_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const REFRESH = process.argv.includes('--refresh');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastFetch = 0;

/**
 * GET (or POST) a URL politely: one request at a time, ≥ delayMs apart, our UA, no email.
 * Responses are cached under pipeline/raw/timetables/<cacheName>; pass --refresh to re-fetch.
 * Returns { status, body, cached }.
 */
export async function politeGet(url, cacheName, { delayMs = 1500, method = 'GET', body, headers = {}, accept } = {}) {
  const file = path.join(RAW, cacheName);
  if (!REFRESH && fs.existsSync(file)) return { status: 200, body: fs.readFileSync(file), cached: true };
  const wait = lastFetch + delayMs - Date.now();
  if (wait > 0) await sleep(wait);
  let res;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      res = await fetch(url, {
        method, body,
        headers: { 'User-Agent': UA, ...(accept ? { Accept: accept } : {}), ...headers },
        signal: AbortSignal.timeout(60_000),
      });
      break;
    } catch (err) {
      // Some government hosts (habous.gov.ma) send an incomplete certificate chain that Node rejects but the
      // system TLS stack completes (AIA). Fall back to the system curl, which still verifies the certificate.
      if (method === 'GET' && /UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT/.test(String(err.cause?.code ?? err.code))) {
        return curlGet(url, file);
      }
      if (attempt === 2) throw err;
      await sleep(5000 * (attempt + 1));
    }
  }
  lastFetch = Date.now();
  const buf = Buffer.from(await res.arrayBuffer());
  if (res.ok) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
  }
  return { status: res.status, body: buf, cached: false };
}

function curlGet(url, file) {
  const tmp = file + '.part';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let code = '0';
  try { code = execFileSync('curl', ['-sS', '-L', '-m', '60', '-A', UA, '-o', tmp, '-w', '%{http_code}', url]).toString().trim(); }
  catch (err) { console.warn(`curl ${url}: ${String(err.stderr ?? err.message).trim()}`); }
  lastFetch = Date.now();
  const status = +code;
  const buf = fs.existsSync(tmp) ? fs.readFileSync(tmp) : Buffer.alloc(0);
  if (status >= 200 && status < 300) fs.renameSync(tmp, file); else fs.rmSync(tmp, { force: true });
  return { status, body: buf, cached: false };
}

/** "05:44", "5:44", "05:44:00" → minutes after local midnight; anything else → -1. */
export function hhmm(s) {
  const m = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$/.exec(String(s ?? ''));
  if (!m) return -1;
  const h = +m[1], mi = +m[2];
  return h < 0 || h > 27 || mi > 59 ? -1 : h * 60 + mi;
}

export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dayMsOf = (iso) => Date.parse(iso + 'T00:00:00Z');

/**
 * Write the normalized timetable.
 * zoneDays: Map<zoneId, Map<'YYYY-MM-DD', number[6]>>. Days span the union of dates; gaps = -1.
 */
export function writeTimetable({ authority, source, terms, tz, zones, zoneDays, fetchedAt, extra = {} }) {
  let lo = Infinity, hi = -Infinity;
  for (const m of zoneDays.values()) for (const d of m.keys()) { const t = dayMsOf(d); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  if (!Number.isFinite(lo)) throw new Error(`${authority}: no days`);
  const days = Math.round((hi - lo) / 86_400_000) + 1;
  const times = new Array(zones.length * days * 6).fill(-1);
  let filled = 0;
  zones.forEach((z, zi) => {
    const m = zoneDays.get(z.id);
    if (!m) return;
    for (const [d, t] of m) {
      const di = Math.round((dayMsOf(d) - lo) / 86_400_000);
      for (let k = 0; k < 6; k++) times[(zi * days + di) * 6 + k] = t[k] ?? -1;
      filled++;
    }
  });
  const doc = {
    authority, source, terms, fetchedAt: fetchedAt ?? new Date().toISOString(), tz,
    zones: zones.map(({ id, name, lat, lon }) => ({ id, name, lat: +lat.toFixed(4), lon: +lon.toFixed(4) })),
    from: isoDay(lo), days, times, ...extra,
  };
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${authority}.json`);
  fs.writeFileSync(file, JSON.stringify(doc));
  console.log(`${authority}: ${zones.length} zones × ${days} days from ${doc.from} (${filled} zone-days filled) → ${path.relative(ROOT, file)}`);
  return doc;
}

/** Offset (minutes, local − UTC) of an IANA zone at a UTC instant. */
const fmtCache = new Map();
export function tzOffsetMin(tz, utcMs) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    fmtCache.set(tz, f);
  }
  const p = {};
  for (const x of f.formatToParts(utcMs)) p[x.type] = +x.value;
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60_000);
}

/** Local wall-clock minute on a local date → UTC ms (two-pass offset resolution, correct across DST). */
export function localToUtcMs(dayMs, localMin, tz) {
  const wall = dayMs + localMin * 60_000;
  const o1 = tzOffsetMin(tz, wall);
  const o2 = tzOffsetMin(tz, wall - o1 * 60_000);
  return wall - o2 * 60_000;
}

// ---------- polygons (WKT → bucket index, compatible with geo.mjs countryIndexAt) ----------
const BUCKET_DEG = 0.1, NB = Math.round(180 / BUCKET_DEG);

/** Rings of a WKT POLYGON / MULTIPOLYGON as arrays of [lon, lat]. */
export function wktRings(wkt) {
  const rings = [];
  for (const m of wkt.matchAll(/\(([^()]+)\)/g)) {
    rings.push(m[1].split(',').map((pt) => pt.trim().split(/\s+/).map(Number)));
  }
  return rings;
}

/** features: [{ rings }] → index usable with countryIndexAt(index, lat, lon). */
export function polyIndex(features) {
  const buckets = Array.from({ length: NB }, () => []);
  features.forEach((f, ci) => {
    for (const ring of f.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j], [x2, y2] = ring[i];
        if (y1 === y2) continue;
        const lo = Math.max(0, Math.floor((Math.min(y1, y2) + 90) / BUCKET_DEG));
        const hi = Math.min(NB - 1, Math.floor((Math.max(y1, y2) + 90) / BUCKET_DEG));
        for (let b = lo; b <= hi; b++) buckets[b].push(ci, x1, y1, x2, y2);
      }
    }
  });
  return { buckets: buckets.map((b) => Float64Array.from(b)) };
}

/** GeoJSON features → [{ rings, properties }]. */
export function geojsonFeatures(g, filter = () => true) {
  return g.features.filter((f) => filter(f.properties)).map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return { rings: polys.flat(), properties: f.properties };
  });
}

/** Great-circle distance in km. */
export function km(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** QLever gazetteer TSV (places-*.tsv) → [{ osm, place, name, name_ar, name_en, lat, lon }]. */
export function readPlaces(file) {
  const unq = (s) => (s ?? '').replace(/^"(.*)"(\^\^.*|@.*)?$/, '$1');
  return fs.readFileSync(file, 'utf8').split('\n').slice(1).filter(Boolean).map((l) => {
    const [osm, place, name, name_ar, name_en, lat, lon] = l.split('\t');
    return { osm: osm.slice(1, -1), place: unq(place), name: unq(name), name_ar: unq(name_ar), name_en: unq(name_en), lat: +unq(lat), lon: +unq(lon) };
  });
}
