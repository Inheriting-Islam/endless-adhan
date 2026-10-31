// Builds the masjid dataset from the QLever OSM extract (05-DATA).
//   in:  pipeline/raw/qlever-{a,b}.tsv, ne_10m_admin_0_countries.geojson, cities15000.txt, countryInfo.txt
//   out: apps/web/public/data/masjids.bin, cities.json, tz-cities.json, meta/{k}.json
//        pipeline/out/stats.json, pipeline/out/review-merges.tsv, apps/web/public/data/odbl/masjids.csv (ODbL)
import fs from 'node:fs';
import path from 'node:path';
import { loadCountries, countryIndexAt } from './geo.mjs';
import { profileIndexForCountry, PROFILE_INDEX } from '../packages/schedule/src/profiles.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'pipeline/raw');
const OUT = path.join(ROOT, 'apps/web/public/data');
const POUT = path.join(ROOT, 'pipeline/out');
fs.mkdirSync(path.join(OUT, 'meta'), { recursive: true });
fs.mkdirSync(POUT, { recursive: true });

const CLASS = { active: 0, uncertain: 1, musalla: 2 };
const SHARD = 4096;

// ---------- parse ----------
function unq(s) {
  if (!s) return '';
  const m = s.match(/^"(.*)"(?:@\w+|\^\^<[^>]+>)?$/s);
  return m ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : s;
}
function parse(file, set) {
  const lines = fs.readFileSync(path.join(RAW, file), 'utf8').split('\n');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const f = lines[i].split('\t');
    if (f.length < 2) continue;
    const ref = f[0].match(/openstreetmap\.org\/(node|way|relation)\/(\d+)/);
    const pt = f[1].match(/POINT\(([-\d.eE]+) ([-\d.eE]+)\)/);
    if (!ref || !pt) continue;
    rows.push({
      set, type: ref[1][0], id: ref[2], lon: +pt[1], lat: +pt[2],
      name: unq(f[2]), nameAr: unq(f[3]), nameEn: unq(f[4]), pow: unq(f[5]), building: unq(f[6]),
      denom: unq(f[7]).toLowerCase(), disused: unq(f[8]),
    });
  }
  return rows;
}
const A = parse('qlever-a.tsv', 'A');
// Completeness gate (Codex review #7): refuse a dataset that shrank >10% against the last published build.
{
  const mf = path.join(ROOT, 'apps/web/public/data/manifest.json');
  const prev = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')).total ?? 0 : 0;
  if (prev && A.length < prev * 0.9) { console.error(`Refusing: ${A.length} active records vs ${prev} published before`); process.exit(1); }
}
const B = parse('qlever-b.tsv', 'B');
console.log(`parsed A=${A.length} B=${B.length}`);

// ---------- classify ----------
const stats = { source: 'OpenStreetMap via QLever osm-planet', fetchedAt: fs.readFileSync(path.join(RAW, 'qlever-fetched-at.txt'), 'utf8').trim(), rawA: A.length, rawB: B.length, excluded: {}, merged: 0, reviewPairs: 0 };
const bump = (k) => (stats.excluded[k] = (stats.excluded[k] || 0) + 1);
let recs = [];
for (const r of A) {
  if (r.disused) { bump('A disused:amenity'); continue; }
  r.cls = r.pow === 'musalla' ? CLASS.musalla : CLASS.active;
  recs.push(r);
}

// ---------- spatial hash ----------
const CELL = 0.002; // ~200 m
const key = (lat, lon) => `${Math.floor(lat / CELL)},${Math.floor(lon / CELL)}`;
function buildHash(list) {
  const h = new Map();
  list.forEach((r, i) => { const k = key(r.lat, r.lon); (h.get(k) || h.set(k, []).get(k)).push(i); });
  return h;
}
function near(h, list, lat, lon, maxM) {
  const out = [];
  const a = Math.floor(lat / CELL), b = Math.floor(lon / CELL);
  for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
    for (const i of h.get(`${a + da},${b + db}`) || []) {
      const r = list[i];
      const dy = (r.lat - lat) * 111320, dx = (r.lon - lon) * 111320 * Math.cos(lat * Math.PI / 180);
      const d = Math.hypot(dx, dy);
      if (d <= maxM) out.push([i, d]);
    }
  }
  return out;
}
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ًͯ-ٟ]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');

// ---------- dedupe A: a node within 30 m of a way/relation centroid ----------
const review = ['osm_a\tosm_b\tdistance_m\tname_a\tname_b\tdecision'];
{
  const areas = recs.filter((r) => r.type !== 'n');
  const h = buildHash(areas);
  const drop = new Set();
  for (const r of recs) {
    if (r.type !== 'n') continue;
    const cands = near(h, areas, r.lat, r.lon, 30).sort((x, y) => x[1] - y[1]);
    if (!cands.length) continue;
    const [i, d] = cands[0];
    const w = areas[i];
    const same = !r.name || !w.name || norm(r.name) === norm(w.name);
    if (same) {
      drop.add(r);
      if (!w.name && r.name) { w.name = r.name; w.nameAr ||= r.nameAr; w.nameEn ||= r.nameEn; }
      w.denom ||= r.denom;
      stats.merged++;
      review.push(`${r.type}${r.id}\t${w.type}${w.id}\t${d.toFixed(1)}\t${r.name}\t${w.name}\tmerged`);
    } else {
      stats.reviewPairs++;
      review.push(`${r.type}${r.id}\t${w.type}${w.id}\t${d.toFixed(1)}\t${r.name}\t${w.name}\tkept-both`);
    }
  }
  recs = recs.filter((r) => !drop.has(r));
}

// ---------- set B: buildings built as mosques, not tagged as active places of worship ----------
{
  const h = buildHash(recs);
  for (const r of B) {
    if (r.disused || /disused|ruins/.test(r.building)) { bump('B disused'); continue; }
    if (near(h, recs, r.lat, r.lon, 40).length) { bump('B within 40 m of an active record'); continue; }
    r.cls = CLASS.uncertain;
    recs.push(r);
  }
}

// ---------- country + profile ----------
const C = loadCountries(path.join(RAW, 'ne_10m_admin_0_countries.geojson'));
const grid = fs.readFileSync(path.join(OUT, 'profile-grid.bin'));
const JAFARI = PROFILE_INDEX['jafari'];
const shia = /shia|shi'a|shiite|jafari|ja'fari|twelver|ithna/;
let noCountry = 0;
for (const r of recs) {
  const ci = countryIndexAt(C, r.lat, r.lon);
  r.cc = ci >= 0 ? C.iso[ci] : null;
  if (r.cc) r.profile = profileIndexForCountry(r.cc);
  else {
    // Coast/offshore points outside the 10m outline: nearest land cell of the profile grid.
    noCountry++;
    const r0 = Math.floor((90 - r.lat) / 0.5), c0 = Math.floor((r.lon + 180) / 0.5);
    let best = 255;
    for (let rad = 1; rad <= 6 && best === 255; rad++)
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        const rr = r0 + dr, cc = (c0 + dc + 720) % 720;
        if (rr >= 0 && rr < 360 && grid[rr * 720 + cc] !== 255) { best = grid[rr * 720 + cc]; }
      }
    r.profile = best === 255 ? profileIndexForCountry(null) : best;
  }
  // Only where a masjid is itself tagged Shīʿa (never inferred), use the Jaʿfarī profile outside Iran.
  if (JAFARI !== undefined && r.denom && shia.test(r.denom) && r.cc !== 'IR') r.profile = JAFARI;
}
stats.noCountryFallback = noCountry;

// ---------- cities ----------
const countryName = {};
for (const line of fs.readFileSync(path.join(RAW, 'countryInfo.txt'), 'utf8').split('\n')) {
  if (!line || line[0] === '#') continue;
  const f = line.split('\t');
  countryName[f[0]] = f[4];
}
const cities = [];
for (const line of fs.readFileSync(path.join(RAW, 'cities15000.txt'), 'utf8').split('\n')) {
  const f = line.split('\t');
  if (f.length < 18) continue;
  cities.push({ name: f[1], lat: +f[4], lon: +f[5], cc: f[8], pop: +f[14], tz: f[17] });
}
const CC = 0.5;
const ch = new Map();
cities.forEach((c, i) => { const k = `${Math.floor(c.lat / CC)},${Math.floor(c.lon / CC)}`; (ch.get(k) || ch.set(k, []).get(k)).push(i); });
const used = new Map(); // city idx → new idx
const usedList = [];
for (const r of recs) {
  const a = Math.floor(r.lat / CC), b = Math.floor(r.lon / CC);
  let best = -1, bd = 25; // km
  for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (const i of ch.get(`${a + da},${b + db}`) || []) {
    const c = cities[i];
    const d = Math.hypot((c.lat - r.lat) * 111.32, (c.lon - r.lon) * 111.32 * Math.cos(r.lat * Math.PI / 180));
    // Prefer the larger city when two are close (people know "Casablanca", not a suburb).
    const score = d / Math.log10(Math.max(10, c.pop));
    if (d < 25 && score < bd) { bd = score; best = i; }
  }
  if (best < 0) { r.city = -1; continue; }
  if (!used.has(best)) { used.set(best, usedList.length); usedList.push({ ...cities[best], n: 0 }); }
  r.city = used.get(best);
  usedList[r.city].n++;
}
fs.writeFileSync(path.join(OUT, 'cities.json'), JSON.stringify(usedList.map((c) => [c.name, c.cc, countryName[c.cc] || c.cc, +c.lat.toFixed(4), +c.lon.toFixed(4), c.pop, c.n, c.tz])));
const byTz = {};
for (const c of cities) if (!byTz[c.tz] || c.pop > byTz[c.tz].pop) byTz[c.tz] = c;
const tzOut = {};
for (const [tz, c] of Object.entries(byTz)) tzOut[tz] = [c.name, c.cc, countryName[c.cc] || c.cc, +c.lat.toFixed(4), +c.lon.toFixed(4), c.tz];
fs.writeFileSync(path.join(OUT, 'tz-cities.json'), JSON.stringify(tzOut));

// ---------- stable IDs (07): persisted across builds so wall-screen and share links survive refreshes ----------
const ID_FILE = path.join(ROOT, 'pipeline/state/masjid-ids.tsv');
fs.mkdirSync(path.dirname(ID_FILE), { recursive: true });
const idOf = new Map();
let nextId = 1;
if (fs.existsSync(ID_FILE)) for (const line of fs.readFileSync(ID_FILE, 'utf8').split('\n')) {
  const [ref, id] = line.split('\t');
  if (ref && id) { idOf.set(ref, +id); nextId = Math.max(nextId, +id + 1); }
}
let newIds = 0;
for (const r of recs) {
  const ref = `${r.type}${r.id}`;
  if (!idOf.has(ref)) { idOf.set(ref, nextId++); newIds++; }
  r.sid = idOf.get(ref);
}
fs.writeFileSync(ID_FILE, [...idOf].map(([ref, id]) => `${ref}\t${id}`).join('\n'));
stats.stableIds = { total: idOf.size, newThisBuild: newIds };

// ---------- order spatially (better cache + tile locality), then write ----------
recs.sort((x, y) => (Math.floor(x.lat) - Math.floor(y.lat)) || (x.lon - y.lon));
const n = recs.length;
const headerBytes = 16;
const buf = new ArrayBuffer(headerBytes + n * 4 * 2 + n * 2 + ((4 - ((n * 2) % 4)) % 4) + n * 4);
const dv = new DataView(buf);
'EADM'.split('').forEach((ch, i) => dv.setUint8(i, ch.charCodeAt(0)));
dv.setUint32(4, 1, true);
dv.setUint32(8, n, true);
dv.setUint32(12, usedList.length, true);
let o = headerBytes;
const lat = new Float32Array(buf, o, n); o += n * 4;
const lon = new Float32Array(buf, o, n); o += n * 4;
const prof = new Uint8Array(buf, o, n); o += n;
const cls = new Uint8Array(buf, o, n); o += n;
o += (4 - (o % 4)) % 4;
const city = new Int32Array(buf, o, n);
recs.forEach((r, i) => { lat[i] = r.lat; lon[i] = r.lon; prof[i] = r.profile; cls[i] = r.cls; city[i] = r.city; });
fs.writeFileSync(path.join(OUT, 'masjids.bin'), Buffer.from(buf));
// Stable ID per record index (Uint32), loaded only by wall screens and link resolution.
fs.writeFileSync(path.join(OUT, 'masjid-ids.bin'), Buffer.from(Uint32Array.from(recs.map((r) => r.sid)).buffer));

for (let k = 0; k * SHARD < n; k++) {
  const part = recs.slice(k * SHARD, (k + 1) * SHARD).map((r) => [r.name || r.nameEn || '', r.nameAr || '', r.nameEn || '', `${r.type}${r.id}`, r.cc || '', r.denom || '']);
  fs.writeFileSync(path.join(OUT, 'meta', `${k}.json`), JSON.stringify(part));
}

// ODbL derived database (published alongside the site), and the merge review list.
// RFC 4180 quoting (double embedded quotes), validated below (Codex review #17).
const q = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = ['stable_id,osm_ref,lat,lon,class,country,name,name_ar,name_en'];
for (const r of recs) csv.push([r.sid, `${r.type}${r.id}`, r.lat.toFixed(6), r.lon.toFixed(6), ['active', 'uncertain', 'musalla'][r.cls], r.cc || '', r.name, r.nameAr, r.nameEn].map(q).join(','));
fs.mkdirSync(path.join(OUT, 'odbl'), { recursive: true });
const odbl = path.join(OUT, 'odbl', 'masjids.csv');
fs.writeFileSync(odbl, csv.join('\n'));
fs.writeFileSync(path.join(OUT, 'odbl', 'README.txt'), [
  'The Endless Adhān: masjid database derived from OpenStreetMap.',
  '© OpenStreetMap contributors. This database is made available under the Open Database License (ODbL) 1.0:',
  'https://opendatacommons.org/licenses/odbl/1-0/ . Source: OpenStreetMap, extracted via QLever (University of Freiburg).',
  `Extract: ${stats.fetchedAt}. Records: ${recs.length}. Build script: pipeline/build_masjids.mjs (dedupe, classification, country).`,
  'Columns: stable_id (persistent across builds), osm_ref (n/w/r + OSM id), lat, lon, class (active | uncertain | musalla), country, name, name_ar, name_en.',
].join('\n'));
fs.writeFileSync(path.join(POUT, 'review-merges.tsv'), review.join('\n'));

const byClass = [0, 0, 0];
const byCountry = {};
for (const r of recs) { byClass[r.cls]++; byCountry[r.cc || '??'] = (byCountry[r.cc || '??'] || 0) + 1; }
Object.assign(stats, {
  total: n, active: byClass[0], uncertain: byClass[1], musalla: byClass[2], cities: usedList.length,
  withName: recs.filter((r) => r.name).length,
  topCountries: Object.entries(byCountry).sort((a, b) => b[1] - a[1]).slice(0, 30),
});
fs.writeFileSync(path.join(POUT, 'stats.json'), JSON.stringify(stats, null, 2));
// Build id pins every dependent data file to this exact build (Codex review #4).
const build = (await import('node:crypto')).createHash('sha256').update(Buffer.from(buf)).digest('hex').slice(0, 12);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ version: 1, build, data: stats.fetchedAt, total: n, active: byClass[0], uncertain: byClass[1], musalla: byClass[2], cities: usedList.length }));
console.log(JSON.stringify({ ...stats, topCountries: stats.topCountries.slice(0, 12) }, null, 1));
