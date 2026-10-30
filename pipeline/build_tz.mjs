// IANA time zone per masjid from timezone-boundary-builder polygons (Codex review #3: never infer a
// display zone from a nearby city across a border). Offshore points fall back to the nearest city
// in the same country.  out: apps/web/public/data/tz.json (zone list), masjid-tz.bin (Uint16 per masjid)
import fs from 'node:fs';
import path from 'node:path';
import { loadPolygons, countryIndexAt, loadCountries } from './geo.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'apps/web/public/data');
const T = loadPolygons(path.join(ROOT, 'pipeline/raw/combined.json'), (p) => p.tzid);
const C = loadCountries(path.join(ROOT, 'pipeline/raw/ne_10m_admin_0_countries.geojson'));
const buf = fs.readFileSync(path.join(OUT, 'masjids.bin'));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const n = new DataView(ab).getUint32(8, true);
const lat = new Float32Array(ab, 16, n), lon = new Float32Array(ab, 16 + n * 4, n);
const cities = JSON.parse(fs.readFileSync(path.join(OUT, 'cities.json'), 'utf8')); // [name, cc, country, lat, lon, pop, n, tz]

const zones = [], zid = new Map();
const idOf = (tz) => { if (!zid.has(tz)) { zid.set(tz, zones.length); zones.push(tz); } return zid.get(tz); };
const out = new Uint16Array(n);
let poly = 0, fallback = 0, none = 0;
for (let i = 0; i < n; i++) {
  const k = countryIndexAt(T, lat[i], lon[i]);
  if (k >= 0) { out[i] = idOf(T.iso[k]); poly++; continue; }
  // Offshore: nearest city in the same country (or nearest city at all if the country is unknown).
  const ci = countryIndexAt(C, lat[i], lon[i]);
  const cc = ci >= 0 ? C.iso[ci] : null;
  let best = null, bd = Infinity;
  for (const c of cities) {
    if (cc && c[1] !== cc) continue;
    if (Math.abs(c[3] - lat[i]) > 4) continue;
    const d = (c[3] - lat[i]) ** 2 + ((c[4] - lon[i]) * Math.cos(lat[i] * Math.PI / 180)) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  if (best) { out[i] = idOf(best[7]); fallback++; } else { out[i] = idOf('UTC'); none++; }
}
fs.writeFileSync(path.join(OUT, 'tz.json'), JSON.stringify(zones));
fs.writeFileSync(path.join(OUT, 'masjid-tz.bin'), Buffer.from(out.buffer));
console.log(`tz: ${poly} by polygon, ${fallback} offshore via same-country city, ${none} unresolved; ${zones.length} zones`);
