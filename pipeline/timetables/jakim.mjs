// Malaysia — JAKIM e-Solat zone timetables (60 zones).
//   Source: https://www.e-solat.gov.my  (public JSON API: index.php?r=esolatApi/takwimsolat)
//   Out:    apps/web/public/data/timetables/jakim.json
//           pipeline/out/jakim-zone-map.json  (district → zone mapping + reference points, for assign.mjs)
//
// Zone geometry: JAKIM zones are lists of districts (daerah). We take Malaysian admin_level=6
// districts from OpenStreetMap (ODbL) and match their names to the zone descriptions within the
// same state (Natural Earth admin-1, public domain). Districts that match one zone take that zone.
// Districts that match several or none, and the small special zones (summits, islands), fall back
// to the nearest zone reference point (geocoded from OSM place names) — see assign.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { politeGet, hhmm, writeTimetable, ROOT, RAW, readPlaces, wktRings, polyIndex, geojsonFeatures, km } from './common.mjs';
import { ensureGazetteer } from './gazetteer.mjs';
import { countryIndexAt } from '../geo.mjs';

export const FROM = '2026-10-01';

/** State (ISO 3166-2) at a point; coastal points just outside Natural Earth's coastline take the nearest state within ~10 km. */
export function stateNear(stIdx, states, lat, lon) {
  for (const r of [0, 0.02, 0.05, 0.1]) {
    for (let a = 0; a < (r ? 8 : 1); a++) {
      const i = countryIndexAt(stIdx, lat + r * Math.sin((a * Math.PI) / 4), lon + r * Math.cos((a * Math.PI) / 4));
      if (i >= 0) return states[i].properties.iso_3166_2;
    }
  }
  return null;
}
const BASE = 'https://www.e-solat.gov.my/index.php';
const PAGE = `${BASE}?siteId=24&pageId=24`;
const API = `${BASE}?r=esolatApi/takwimsolat`;
const TERMS = 'JAKIM e-Solat public API; site footer "Hak Cipta Terpelihara Jabatan Kemajuan Islam Malaysia" (all rights reserved). '
  + 'No published API licence or reuse terms found and no robots.txt (404) on 31 Oct 2026. Times are reproduced unmodified with attribution; '
  + 'ask JAKIM for written permission before public launch.';

export const STATE_OF_PREFIX = {
  JHR: ['MY-01'], KDH: ['MY-02'], KTN: ['MY-03'], MLK: ['MY-04'], NGS: ['MY-05'], PHG: ['MY-06'], PNG: ['MY-07'],
  PRK: ['MY-08'], PLS: ['MY-09'], SGR: ['MY-10'], TRG: ['MY-11'], SBH: ['MY-12'], SWK: ['MY-13'],
};
const zoneStates = (code) => (code === 'WLY01' ? ['MY-14', 'MY-16'] : code === 'WLY02' ? ['MY-15'] : STATE_OF_PREFIX[code.slice(0, 3)]);

/** Small zones inside larger districts: a masjid within r km of one of these points takes the zone. */
const SPECIAL = {
  JHR01: [['Pulau Aur', 2.45, 104.52, 8], ['Pulau Pemanggil', 2.58, 104.33, 6]],
  KDH07: [['Gunung Jerai', 5.789, 100.435, 4]],
  KTN01: [['FELDA Chiku 1', 4.91, 102.173, 5], ['FELDA Chiku 2', 4.93, 102.183, 5], ['FELDA Chiku 3', 4.979, 102.202, 5]], // Mukim Chiku inside Gua Musang
  PHG01: [['Pulau Tioman', 2.79, 104.16, 16]],
  PHG05: [['Genting Sempah', 3.366, 101.79, 4], ['Janda Baik', 3.33, 101.865, 4], ['Bukit Tinggi', 3.35, 101.825, 4]],
  PHG06: [['Genting Highlands', 3.423, 101.793, 3], ['Bukit Fraser', 3.712, 101.739, 4]], // + Cameron Highlands district
  PRK07: [['Bukit Larut', 4.862, 100.793, 3]],
  SBH06: [['Gunung Kinabalu', 6.075, 116.558, 6]],
  SWK09: [['Kampung Patarikan', null, null, 3]], // geocoded from OSM below
};

/** Districts whose JAKIM zone is given by towns rather than the district name (from the zone descriptions). */
export const MANUAL_DISTRICTS = {
  // Perak: zones list towns
  'batang padang': ['PRK01'], muallim: ['PRK01'], kinta: ['PRK02'], kampar: ['PRK02'], 'kuala kangsar': ['PRK02'],
  'hulu perak': ['PRK03', 'PRK04'], manjung: ['PRK05'], 'hilir perak': ['PRK05'], 'bagan datuk': ['PRK05'], 'perak tengah': ['PRK05'],
  kerian: ['PRK06'], 'larut, matang dan selama': ['PRK06'],
  // Kelantan (Gua Musang = Galas + Bertam → KTN02, except Mukim Chiku → KTN01, handled as a special zone)
  'gua musang': ['KTN02'], jeli: ['KTN02'],
  // Sabah
  sandakan: ['SBH01', 'SBH02'], tawau: ['SBH03', 'SBH04'], tongod: ['SBH02'], kinabatangan: ['SBH01'],
  // Sarawak: post-2015 districts named after their division towns
  pakan: ['SWK05'], meradong: ['SWK05'], 'tanjung manis': ['SWK05'], tebedu: ['SWK07'], asajaya: ['SWK07'], gedong: ['SWK07'],
  'telang usan': ['SWK02'], beluru: ['SWK02'], subis: ['SWK02'], 'bukit mabong': ['SWK04'], selangau: ['SWK04'], pantu: ['SWK06'],
};
const ALIAS = { grik: 'gerik', labuan: 'pulau labuan', 'kota setar': 'alor setar', 'gemas johor': 'gemas', 'sri aman': 'simanggang' };

const norm = (s) => s.replace(/^.*\/\s*/, '').toLowerCase()
  .replace(/\bsg\.\s*/g, 'sungai ').replace(/\bs\.\s*alam\b/g, 'shah alam').replace(/\bkg\.?\s+/g, 'kampung ')
  .replace(/\bulu\b/g, 'hulu').replace(/higlands/g, 'highlands').replace(/[’'`]/g, '')
  .replace(/\s+district$/, '').replace(/^(daerah kecil|daerah|jajahan kecil|jajahan|bahagian|mukim|bandar|zon khas|pekan)\s+/, '')
  .replace(/\s+/g, ' ').trim();

function zoneTokens(desc) {
  return desc.replace(/[()]/g, ',').split(/,|\s+dan\s+/i).map((t) => norm(t.trim()))
    .map((t) => t.replace(/\s+(timur|barat|atas|bawah)$/, '').replace(/^(daerah kecil|daerah)$/, ''))
    .filter((t) => t && !['timur', 'barat', 'atas', 'bawah', 'kecil', 'seluruh negeri melaka', 'seluruh negeri pulau pinang'].includes(t));
}

async function zoneList() {
  const r = await politeGet(PAGE, 'jakim/esolat-page.html');
  if (r.status !== 200) throw new Error(`e-Solat page HTTP ${r.status}`);
  const html = r.body.toString('utf8');
  const zones = new Map();
  for (const m of html.matchAll(/'([A-Z]{3}\d{2})' class='hs'>\1 - ([^<]+)/g)) zones.set(m[1], m[2].trim().replace(/\s+/g, ' '));
  return [...zones].map(([id, name]) => ({ id, name }));
}

const MONTHS = { jan: 0, feb: 1, mac: 2, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, ogos: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dis: 11, dec: 11 };
function parseDate(s) {
  const m = /^(\d{1,2})-([A-Za-z]+)-(\d{4})$/.exec(s);
  if (!m || MONTHS[m[2].toLowerCase()] === undefined) throw new Error(`bad JAKIM date ${s}`);
  return new Date(Date.UTC(+m[3], MONTHS[m[2].toLowerCase()], +m[1])).toISOString().slice(0, 10);
}

async function fetchZoneTimes(zones) {
  const zoneDays = new Map();
  const yearNow = new Date().getUTCFullYear();
  const record = (id, rows) => {
    const m = zoneDays.get(id) ?? new Map();
    for (const p of rows) {
      const d = parseDate(p.date);
      if (d < FROM) continue;
      m.set(d, [hhmm(p.fajr), hhmm(p.syuruk), hhmm(p.dhuhr), hhmm(p.asr), hhmm(p.maghrib), hhmm(p.isha)]);
    }
    zoneDays.set(id, m);
  };
  // Next year: probe one zone first; only fetch every zone once JAKIM has published it.
  const nextYear = yearNow + 1;
  const probe = await politeGet(`${API}&period=duration&zone=SGR01`, `jakim/SGR01-${nextYear}.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `datestart=${nextYear}-01-01&dateend=${nextYear}-12-31`,
  });
  const nextOk = probe.status === 200 && JSON.parse(probe.body).status?.startsWith('OK');
  if (!nextOk) fs.rmSync(path.join(RAW, `jakim/SGR01-${nextYear}.json`), { force: true });
  console.log(`jakim: ${nextYear} ${nextOk ? 'published' : 'not yet published (NO_RECORD)'}`);
  for (const z of zones) {
    const r = await politeGet(`${API}&period=year&zone=${z.id}`, `jakim/${z.id}-${yearNow}.json`);
    const j = JSON.parse(r.body);
    if (r.status !== 200 || !j.status?.startsWith('OK')) { console.warn(`jakim: ${z.id} ${r.status} ${j.status}`); continue; }
    record(z.id, j.prayerTime);
    if (nextOk) {
      const n = await politeGet(`${API}&period=duration&zone=${z.id}`, `jakim/${z.id}-${nextYear}.json`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `datestart=${nextYear}-01-01&dateend=${nextYear}-12-31`,
      });
      const nj = JSON.parse(n.body);
      if (nj.status?.startsWith('OK')) record(z.id, nj.prayerTime);
    }
  }
  return zoneDays;
}

const RANK = { city: 0, town: 1, suburb: 2, island: 2, village: 3, quarter: 4, locality: 4, neighbourhood: 5, hamlet: 6 };

function buildZoneMap(zones) {
  const ne = JSON.parse(fs.readFileSync(path.join(ROOT, 'pipeline/raw/ne_10m_admin_1_states_provinces.geojson'), 'utf8'));
  const states = geojsonFeatures(ne, (p) => p.iso_a2 === 'MY');
  const stIdx = polyIndex(states);
  const stateAt = (lat, lon) => stateNear(stIdx, states, lat, lon);

  // Districts (OSM admin_level 6) whose centroid is in a Malaysian state.
  const unq = (s) => s.replace(/^"(.*)"(\^\^.*)?$/, '$1');
  const districts = [];
  for (const l of fs.readFileSync(path.join(RAW, 'districts-my.tsv'), 'utf8').split('\n').slice(1)) {
    if (!l) continue;
    const [osm, name, lat, lon, w] = l.split('\t');
    const ci = countryIndexAt(stIdx, +unq(lat), +unq(lon)); // strict: centroid inside a Malaysian state
    const st = ci < 0 ? null : states[ci].properties.iso_3166_2;
    if (!st || /boundary/i.test(name)) continue;
    districts.push({ osm: osm.slice(1, -1), name: unq(name), state: st, lat: +unq(lat), lon: +unq(lon), wkt: unq(w) });
  }

  const tokens = new Map(zones.map((z) => [z.id, zoneTokens(z.name)]));
  for (const d of districts) {
    const n = norm(d.name);
    d.zones = MANUAL_DISTRICTS[n] ?? zones.filter((z) => zoneStates(z.id).includes(d.state) && tokens.get(z.id).includes(n)).map((z) => z.id);
    // States with a single zone (Melaka, Pulau Pinang, Perlis, KL/Putrajaya, Labuan) need no name match.
    const stateZones = zones.filter((z) => zoneStates(z.id).includes(d.state)).map((z) => z.id);
    if (stateZones.length === 1) d.zones = stateZones;
  }

  // Reference points: geocoded zone tokens (OSM places in the zone's state) + centroids of matched districts.
  const places = readPlaces(path.join(RAW, 'places-my.tsv'));
  const byName = new Map();
  for (const p of places) for (const nm of [p.name, p.name_en]) {
    if (!nm) continue;
    const k = norm(nm);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(p);
  }
  const geocode = (name, sts) => {
    const k = ALIAS[norm(name)] ?? norm(name);
    const c = (byName.get(k) ?? byName.get('kampung ' + k) ?? []).filter((p) => sts.includes(stateAt(p.lat, p.lon)));
    c.sort((a, b) => (RANK[a.place] ?? 9) - (RANK[b.place] ?? 9));
    return c[0] ?? null;
  };
  const refs = {}, missed = [];
  for (const z of zones) {
    const sts = zoneStates(z.id);
    refs[z.id] = [];
    for (const t of tokens.get(z.id)) {
      const p = geocode(t, sts);
      if (p) refs[z.id].push([+p.lat.toFixed(4), +p.lon.toFixed(4), t]);
      else missed.push(`${z.id}:${t}`);
    }
    for (const d of districts) if (d.zones.length === 1 && d.zones[0] === z.id) refs[z.id].push([+d.lat.toFixed(4), +d.lon.toFixed(4), `district ${d.name}`]);
  }
  // PRK04 (Temengor, Belum) are lake/forest areas in Hulu Perak: reference points by hand.
  refs.PRK04.push([5.5512, 101.3421, 'Pulau Banding (Temengor)'], [5.70, 101.45, 'Belum (manual)']);
  const special = {};
  for (const [zid, pts] of Object.entries(SPECIAL)) {
    special[zid] = pts.map(([name, lat, lon, r]) => {
      const p = geocode(name, zoneStates(zid));
      // Prefer the OSM point when it is close to our hand-entered one (or when we have none).
      if (p && (lat === null || km(lat, lon, p.lat, p.lon) < r)) return [name, +p.lat.toFixed(4), +p.lon.toFixed(4), r, 'osm'];
      return [name, lat, lon, r, 'manual'];
    }).filter((s) => s[1] !== null);
    for (const s of special[zid]) refs[zid].unshift([s[1], s[2], s[0]]);
  }
  return { districts, refs, special, missed };
}

export async function run() {
  await ensureGazetteer();
  const zones = await zoneList();
  if (zones.length < 50) throw new Error(`only ${zones.length} JAKIM zones parsed`);
  const zoneDays = await fetchZoneTimes(zones);
  const map = buildZoneMap(zones);
  const out = zones.map((z) => {
    const r = map.refs[z.id][0];
    return { ...z, lat: r ? r[0] : NaN, lon: r ? r[1] : NaN };
  });
  for (const z of out) if (!Number.isFinite(z.lat)) console.warn(`jakim: zone ${z.id} has no reference point`);
  writeTimetable({
    authority: 'jakim', tz: 'Asia/Kuala_Lumpur', zones: out.map((z) => ({ ...z, lat: z.lat || 0, lon: z.lon || 0 })), zoneDays,
    source: `${API}&period=year&zone=<ZONE>`, terms: TERMS,
    extra: { label: 'JAKIM e-Solat (Jabatan Kemajuan Islam Malaysia)', sourcePage: 'https://www.e-solat.gov.my/' },
  });
  const unmatched = map.districts.filter((d) => d.zones.length !== 1);
  fs.mkdirSync(path.join(ROOT, 'pipeline/out'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'pipeline/out/jakim-zone-map.json'), JSON.stringify({
    note: 'District→zone by name match within state (OSM admin_level 6, ODbL; states: Natural Earth admin-1). '
      + 'Districts with zones.length !== 1 use the nearest reference point among the candidate zones (or all zones of the state). '
      + 'special: small zones taken within r km of the point.',
    districts: map.districts.map(({ wkt, ...d }) => d), refs: map.refs, special: map.special, ungeocoded: map.missed,
  }, null, 1));
  console.log(`jakim: ${map.districts.length} districts, ${map.districts.length - unmatched.length} matched to one zone; ambiguous/unmatched: ${unmatched.map((d) => `${d.name}[${d.state}:${d.zones.join('/')}]`).join(', ')}`);
  console.log(`jakim: ${map.missed.length} zone-description tokens not geocoded as places (fine where the district matched; listed in pipeline/out/jakim-zone-map.json)`);
}

if (import.meta.url === `file://${process.argv[1]}`) await run();
