// Landmark masjids: well-known mosques from Wikidata, ranked by Wikipedia sitelinks (a neutral measure
// of how widely known a place is), kept only if OSM maps an ACTIVE masjid within 300 m.
//   out: apps/web/public/data/landmarks.json  [qid, name, nameAr, lat, lon, cc, sitelinks, masjidIndex, image]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'apps/web/public/data');
const unq = (s) => (s || '').replace(/^"|"(@\w+(-\w+)?|\^\^<[^>]+>)?$/g, '').replace(/^"/, '');

const rows = fs.readFileSync(path.join(ROOT, 'pipeline/raw/wikidata-mosques.tsv'), 'utf8').split('\n').slice(1);
const byQ = new Map();
for (const line of rows) {
  const f = line.split('\t');
  if (f.length < 6) continue;
  const qid = (f[0].match(/Q\d+/) || [])[0];
  const pt = f[3].match(/Point\(([-\d.]+) ([-\d.]+)\)/);
  if (!qid || !pt) continue;
  if (byQ.has(qid)) continue;
  byQ.set(qid, {
    qid, name: unq(f[1]), nameAr: unq(f[2]), lon: +pt[1], lat: +pt[2], cc: unq(f[4]), sl: +f[5],
    image: (f[6] || '').match(/Special:FilePath\/([^>]+)/)?.[1] ?? '',
  });
}

// Masjid points (active class only) for the OSM check.
const buf = fs.readFileSync(path.join(OUT, 'masjids.bin'));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const dv = new DataView(ab);
const n = dv.getUint32(8, true);
let o = 16;
const lat = new Float32Array(ab, o, n); o += n * 4;
const lon = new Float32Array(ab, o, n); o += n * 4;
o += n; const cls = new Uint8Array(ab, o, n);
const CELL = 0.01, grid = new Map();
for (let i = 0; i < n; i++) {
  if (cls[i] !== 0) continue;
  const k = `${Math.floor(lat[i] / CELL)},${Math.floor(lon[i] / CELL)}`;
  (grid.get(k) || grid.set(k, []).get(k)).push(i);
}
function nearestActive(la, lo, maxM) {
  let best = -1, bd = maxM;
  const a = Math.floor(la / CELL), b = Math.floor(lo / CELL);
  for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (const i of grid.get(`${a + da},${b + db}`) || []) {
    const d = Math.hypot((lat[i] - la) * 111320, (lon[i] - lo) * 111320 * Math.cos(la * Math.PI / 180));
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// Items Wikidata also classes as a church or cathedral (e.g. Córdoba) are not shown as masjids.
const notMosque = new Set(fs.readFileSync(path.join(ROOT, 'pipeline/raw/wikidata-not-mosques.tsv'), 'utf8').match(/Q\d+/g) || []);
// OSM names, for a looser match when the names agree.
const names = [];
for (let k = 0; fs.existsSync(path.join(OUT, 'meta', `${k}.json`)); k++) for (const r of JSON.parse(fs.readFileSync(path.join(OUT, 'meta', `${k}.json`), 'utf8'))) names.push(`${r[0]} ${r[2]}`);
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const STOP = new Set(['mosque', 'masjid', 'great', 'grand', 'the', 'of', 'national', 'al', 'el', 'jami', 'camii', 'cami', 'jamia', 'masjed', 'mesquita', 'mezquita', 'moschee', 'mosquee']);
const tokens = (s) => new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)));
function nameMatch(i, wdName) {
  const a = tokens(wdName), b = tokens(names[i] || '');
  for (const w of a) if (b.has(w)) return true;
  return false;
}
function findMasjid(m) {
  const close = nearestActive(m.lat, m.lon, 120);
  if (close >= 0) return close;
  // Up to 1 km only when the OSM name shares a distinctive word with the Wikidata name.
  let best = -1, bd = 1000;
  const a = Math.floor(m.lat / CELL), b = Math.floor(m.lon / CELL);
  for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (const i of grid.get(`${a + da},${b + db}`) || []) {
    const d = Math.hypot((lat[i] - m.lat) * 111320, (lon[i] - m.lon) * 111320 * Math.cos(m.lat * Math.PI / 180));
    if (d < bd && nameMatch(i, m.name)) { bd = d; best = i; }
  }
  return best;
}

const kept = [], dropped = [];
for (const m of [...byQ.values()].sort((a, b) => b.sl - a.sl)) {
  if (notMosque.has(m.qid)) { dropped.push(`${m.name} (${m.cc}, ${m.sl}) [church]`); continue; }
  const idx = findMasjid(m);
  if (idx < 0) { dropped.push(`${m.name} (${m.cc}, ${m.sl})`); continue; }
  if (kept.some((k) => k.idx === idx)) continue; // two Wikidata items on one OSM masjid
  kept.push({ ...m, idx });
}
// Global top 60, plus up to 3 per country so every country with a well-known masjid has an anchor.
const perCountry = new Map();
const out = [];
for (const m of kept) {
  const c = perCountry.get(m.cc) || 0;
  if (out.length < 60 || c < 3) { out.push(m); perCountry.set(m.cc, c + 1); }
}
// Display names: the masjid's own name first where the common English label is a site name.
const DISPLAY = { 'Cavern of the Patriarchs': 'Ibrahimi Mosque', 'Cave of the Patriarchs': 'Ibrahimi Mosque', 'Al-Masjid Al-Haram': 'Masjid al-Ḥarām', "Prophet's Mosque": 'Masjid an-Nabawī', 'Al-Aqsa Mosque': 'Al-Aqṣā Mosque', 'Quba Mosque': 'Masjid Qubāʾ' };
for (const m of out) m.name = DISPLAY[m.name] ?? m.name;
fs.writeFileSync(path.join(OUT, 'landmarks.json'), JSON.stringify(out.map((m) => [m.qid, m.name, m.nameAr, +m.lat.toFixed(5), +m.lon.toFixed(5), m.cc, m.sl, m.idx, decodeURIComponent(m.image)])));
fs.writeFileSync(path.join(ROOT, 'pipeline/out/landmarks-dropped.txt'), dropped.join('\n'));
console.log(`wikidata ${byQ.size} → active in OSM ${kept.length} → landmarks ${out.length} (countries ${perCountry.size}); dropped (no active OSM masjid within 300 m): ${dropped.length}`);
console.log('top:', out.slice(0, 15).map((m) => m.name).join(' · '));
console.log('dropped sample:', dropped.slice(0, 12).join(' · '));
