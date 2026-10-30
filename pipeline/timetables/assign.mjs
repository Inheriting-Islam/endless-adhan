// Assigns each masjid in masjids.bin to an authority timetable zone.
//   In:  apps/web/public/data/masjids.bin, apps/web/public/data/timetables/<authority>.json,
//        pipeline/out/jakim-zone-map.json + pipeline/raw/timetables/districts-my.tsv (JAKIM district polygons)
//   Out: apps/web/public/data/timetables/zones.json  combined zone table: { masjids, built, authorities, zones: [{ authority, id, name, lat, lon, z }] }
//        apps/web/public/data/timetables/assign.bin  Int16 per masjid (little-endian) = index into zones.json `zones`, -1 = formula
// Rules (approximations documented in the output and docs/04):
//   jakim  — country MY: special small zones within r km; else the OSM district's zone; districts mapping to several or no
//            zones → nearest zone reference point among the candidates (or the state's zones)
//   muis   — country SG
//   lupt   — country GB and within 35 km of 51.507, -0.128 (Greater London approximation)
//   habous — country MA (incl. Western Sahara, as the profile grid does): nearest ministry city with a point
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, RAW, OUT, wktRings, polyIndex, geojsonFeatures, km } from './common.mjs';
import { loadCountries, countryIndexAt } from '../geo.mjs';
import { stateNear, STATE_OF_PREFIX } from './jakim.mjs';

export const AUTHORITIES = ['jakim', 'muis', 'lupt', 'habous'];
/** JAKIM zones that are only small areas (summits, islands, one village): taken by radius, never by nearest reference. */
const SPECIAL_ONLY = new Set(['JHR01', 'KDH07', 'PHG01', 'PHG05', 'PRK07', 'SBH06', 'SWK09']);
export const LONDON = { lat: 51.507, lon: -0.128, km: 35 };

export function readMasjids() {
  const buf = fs.readFileSync(path.join(ROOT, 'apps/web/public/data/masjids.bin'));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const dv = new DataView(ab);
  if (String.fromCharCode(...new Uint8Array(ab, 0, 4)) !== 'EADM') throw new Error('bad masjids.bin');
  const n = dv.getUint32(8, true);
  return { n, lat: new Float32Array(ab, 16, n), lon: new Float32Array(ab, 16 + n * 4, n) };
}

/** Builds the JAKIM point → zone-id function. */
export function jakimLocator(doc) {
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'pipeline/out/jakim-zone-map.json'), 'utf8'));
  const ne = JSON.parse(fs.readFileSync(path.join(ROOT, 'pipeline/raw/ne_10m_admin_1_states_provinces.geojson'), 'utf8'));
  const states = geojsonFeatures(ne, (p) => p.iso_a2 === 'MY');
  const stIdx = polyIndex(states);
  const zoneStates = (code) => (code === 'WLY01' ? ['MY-14', 'MY-16'] : code === 'WLY02' ? ['MY-15'] : STATE_OF_PREFIX[code.slice(0, 3)]);
  // District polygons, in the same order as map.districts (matched by OSM id).
  const wkt = new Map();
  for (const l of fs.readFileSync(path.join(RAW, 'districts-my.tsv'), 'utf8').split('\n').slice(1)) {
    if (!l) continue;
    const c = l.split('\t');
    wkt.set(c[0].slice(1, -1), c[4].replace(/^"(.*)"(\^\^.*)?$/, '$1'));
  }
  const districts = map.districts.filter((d) => wkt.has(d.osm));
  const dIdx = polyIndex(districts.map((d) => ({ rings: wktRings(wkt.get(d.osm)) })));
  const allZones = doc.zones.map((z) => z.id);
  const nearestRef = (lat, lon, cands) => {
    let best = null, bd = Infinity;
    for (const z of cands) for (const [rl, ro] of map.refs[z] ?? []) {
      const d = km(lat, lon, rl, ro);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  };
  const stats = { special: 0, district: 0, nearest: 0, none: 0 };
  const locate = (lat, lon) => {
    for (const [z, pts] of Object.entries(map.special)) {
      for (const [, sl, so, r] of pts) if (km(lat, lon, sl, so) <= r) { stats.special++; return z; }
    }
    const st = stateNear(stIdx, states, lat, lon);
    const stateZones = st ? allZones.filter((z) => zoneStates(z).includes(st)) : allZones;
    if (stateZones.length === 1) { stats.district++; return stateZones[0]; }
    const di = countryIndexAt(dIdx, lat, lon);
    const dz = di >= 0 ? districts[di].zones : [];
    if (dz.length === 1) { stats.district++; return dz[0]; }
    // Ambiguous district: candidates that are not special zones (those were handled above by radius).
    const cands = (dz.length ? dz : stateZones).filter((z) => !SPECIAL_ONLY.has(z));
    const z = nearestRef(lat, lon, cands.length ? cands : stateZones);
    if (z) stats.nearest++; else stats.none++;
    return z;
  };
  return { locate, stats };
}

export function run() {
  const C = loadCountries(path.join(ROOT, 'pipeline/raw/ne_10m_admin_0_countries.geojson'));
  const m = readMasjids();
  const docs = Object.fromEntries(AUTHORITIES.filter((a) => fs.existsSync(path.join(OUT, `${a}.json`)))
    .map((a) => [a, JSON.parse(fs.readFileSync(path.join(OUT, `${a}.json`), 'utf8'))]));
  const zones = [];
  const gid = {};
  for (const [a, d] of Object.entries(docs)) {
    gid[a] = {};
    d.zones.forEach((z, k) => { gid[a][z.id] = zones.length; zones.push({ authority: a, id: z.id, name: z.name, lat: z.lat, lon: z.lon, z: k }); });
  }
  if (zones.length > 32767) throw new Error('too many zones for Int16');
  const jl = docs.jakim ? jakimLocator(docs.jakim) : null;
  const habousPts = docs.habous ? docs.habous.zones.filter((z) => !docs.habous.unplaced.includes(z.id)) : [];
  const out = new Int16Array(m.n).fill(-1);
  const count = Object.fromEntries(Object.keys(docs).map((a) => [a, 0]));
  for (let i = 0; i < m.n; i++) {
    const lat = m.lat[i], lon = m.lon[i];
    const cc = C.iso[countryIndexAt(C, lat, lon)];
    let a = null, z = null;
    if (cc === 'MY' && jl) { a = 'jakim'; z = jl.locate(lat, lon); }
    else if (cc === 'SG' && docs.muis) { a = 'muis'; z = 'SG'; }
    else if (cc === 'GB' && docs.lupt && km(lat, lon, LONDON.lat, LONDON.lon) <= LONDON.km) { a = 'lupt'; z = 'LON'; }
    else if (cc === 'MA' && habousPts.length) {
      a = 'habous';
      let bd = Infinity;
      for (const p of habousPts) { const d = km(lat, lon, p.lat, p.lon); if (d < bd) { bd = d; z = p.id; } }
    }
    if (a && z != null) { out[i] = gid[a][z]; count[a]++; }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/public/data/manifest.json'), 'utf8'));
  fs.writeFileSync(path.join(OUT, 'assign.bin'), Buffer.from(out.buffer));
  fs.writeFileSync(path.join(OUT, 'zones.json'), JSON.stringify({
    masjids: m.n, masjidData: manifest.data, masjidBuild: manifest.build ?? null, built: new Date().toISOString(),
    authorities: Object.fromEntries(Object.entries(docs).map(([a, d]) => [a, {
      file: `${a}.json`, label: d.label, source: d.source, tz: d.tz, from: d.from, days: d.days, assigned: count[a],
    }])),
    rules: {
      jakim: 'OSM districts (ODbL) matched to JAKIM zone descriptions; special small zones by radius; ambiguous districts → nearest zone reference point',
      muis: 'all of Singapore', lupt: `within ${LONDON.km} km of ${LONDON.lat}, ${LONDON.lon} (approximates Greater London)`,
      habous: 'nearest ministry city (OSM-geocoded) within Morocco',
    },
    zones,
  }));
  console.log(`assign: ${m.n} masjids → ${Object.entries(count).map(([a, c]) => `${a} ${c}`).join(', ')}; ${zones.length} zones`);
  if (jl) console.log(`assign: jakim by special ${jl.stats.special}, district/state ${jl.stats.district}, nearest ref ${jl.stats.nearest}, none ${jl.stats.none}`);
}

if (import.meta.url === `file://${process.argv[1]}`) run();
