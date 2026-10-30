// Morocco — Ministry of Habous and Islamic Affairs monthly timetables (190 cities).
//   Source: https://www.habous.gov.ma/  — the portal is "en maintenance" (Oct 2026) and serves the current
//           month as data/horaires-YYYY-MM.json for its own prayer-times widget; older /prieres/ URLs 404.
//   Out:    apps/web/public/data/timetables/habous.json
// City coordinates: the ministry gives names only (Arabic). We geocode them against OSM place names
// (name / name:ar, ODbL) inside Morocco; unmatched cities are listed and left without a point.
import fs from 'node:fs';
import path from 'node:path';
import { politeGet, hhmm, writeTimetable, ROOT, RAW, readPlaces } from './common.mjs';
import { ensureGazetteer } from './gazetteer.mjs';
import { FROM } from './jakim.mjs';
import { loadCountries, countryIndexAt } from '../geo.mjs';
import { computeDay } from '../../packages/schedule/src/engine.ts';

const URL_OF = (ym) => `https://www.habous.gov.ma/data/horaires-${ym}.json`;
const TERMS = 'habous.gov.ma: footer "© Royaume du Maroc — Ministère des Habous et des Affaires Islamiques"; no reuse terms published and no '
  + 'robots.txt (404) on 31 Oct 2026. Monthly JSON served publicly for the ministry\'s own widget during site maintenance; only the current '
  + 'month is published. Reproduced unmodified with attribution; ask the ministry for written permission before public launch.';

/** Hand coordinates where OSM naming differs from the ministry's spelling (checked against OSM / maps). */
const MANUAL = {
  'الرحامنة': [32.24, -7.95], // province (seat Benguerir); the ministry lists it beside بنجرير
  'اكودال املشيل ميدلت': [32.05, -5.36],
  'كرسيف': [34.226, -3.353], 'يفرن': [33.533, -5.110], 'قلعة مكونة': [31.240, -6.128], 'أحفير': [34.951, -2.103],
  'العيون الشرقية': [34.585, -2.505], 'واد لاو': [35.448, -5.093], 'الجبهة': [35.208, -4.667], 'القصر الصغير': [35.843, -5.558],
  'مولاي بوسلهام': [34.877, -6.287], 'المنزل بني يازغة': [33.837, -4.537], 'إموزار كندر': [33.731, -5.012], 'خميس الزمامرة': [32.629, -8.701],
  'بني تجيت': [32.290, -3.470], 'تمنار': [31.000, -9.668], 'بويكرة': [30.215, -9.372], 'تفاريتي': [26.155, -10.567],
  'الكويرة': [20.833, -17.100], 'زاوية مولاي ابراهيم': [31.288, -8.000], 'تيسنت': [29.902, -7.320], 'فم لحصن': [29.015, -8.893],
};

const RANK = { city: 0, town: 1, village: 2, suburb: 3, quarter: 4, locality: 4, neighbourhood: 5, hamlet: 6, island: 6 };
/** Loose key: drops articles, alef/hamza forms and spaces (spelling variants like بنصالح / بن صالح, واد / وادي). */
const looseAr = (s) => normAr(s).replace(/(^|\s)ال/g, '$1').replace(/وادي/g, 'واد').replace(/[اأإآءئؤ\s-]/g, '').replace(/^ابن/, 'بن');
const normAr = (s) => (s ?? '').normalize('NFC').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

export async function run() {
  await ensureGazetteer();
  // Months from FROM to 15 months ahead; the ministry publishes one month at a time.
  const months = [];
  const d0 = new Date(FROM + 'T00:00:00Z');
  for (let k = 0; k <= 15; k++) {
    const d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + k, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const cities = new Map(); // code → name
  const zoneDays = new Map();
  const got = [];
  let miss = 0, fuseau = '';
  for (const ym of months) {
    const r = await politeGet(URL_OF(ym), `habous/horaires-${ym}.json`, { delayMs: 2000 });
    if (r.status !== 200) { if (++miss >= 2) break; continue; } // stop after two missing months in a row
    miss = 0;
    const j = JSON.parse(r.body);
    got.push(`${ym} (generated ${j.genere_le})`);
    fuseau = j.fuseau ?? fuseau;
    for (const v of j.villes) {
      const id = String(v.code_ville);
      cities.set(id, v.nom);
      const m = zoneDays.get(id) ?? new Map();
      for (const h of v.horaires) m.set(h.date, [h.Fajr, h.Chorouq, h.Dhuhr, h.Asr, h.Maghrib, h.Ishae].map(hhmm));
      zoneDays.set(id, m);
    }
  }
  if (!cities.size) throw new Error('habous: no month published');

  // Geocode
  const C = loadCountries(path.join(ROOT, 'pipeline/raw/ne_10m_admin_0_countries.geojson'));
  const inMA = (lat, lon) => C.iso[countryIndexAt(C, lat, lon)] === 'MA';
  const byName = new Map(), byLoose = new Map();
  const add = (m, k, p) => { if (!m.has(k)) m.set(k, []); m.get(k).push(p); };
  for (const p of readPlaces(path.join(RAW, 'places-ma.tsv'))) {
    for (const nm of new Set([p.name_ar, ...p.name.split(/\s*[\/|]\s*|\s+-\s+/)])) {
      const k = normAr(nm);
      if (!k || !/[\u0600-\u06FF]/.test(k)) continue;
      add(byName, k, p);
      if ((RANK[p.place] ?? 9) <= 2) add(byLoose, looseAr(nm), p); // loose matches only for city/town/village
    }
  }
  const zones = [], ungeocoded = [];
  for (const [id, name] of cities) {
    let pt = MANUAL[name];
    if (!pt) {
      const k = normAr(name);
      let c = (byName.get(k) ?? []).filter((p) => inMA(p.lat, p.lon));
      if (!c.length) c = (byLoose.get(looseAr(name)) ?? []).filter((p) => inMA(p.lat, p.lon));
      c.sort((a, b) => (RANK[a.place] ?? 9) - (RANK[b.place] ?? 9));
      if (c[0]) pt = [c[0].lat, c[0].lon];
    }
    if (!pt && !['سبتة', 'مليلية'].includes(name)) ungeocoded.push(name);
    zones.push({ id, name, lat: pt ? pt[0] : NaN, lon: pt ? pt[1] : NaN });
  }
  // Longitude check: the ministry's Dhuhr carries a constant safety margin, so Dhuhr − formula Dhuhr is the same
  // everywhere (≈ +5 min). A city whose difference strays > 2 min from the national median was geocoded to the wrong
  // place (1 min ≈ 25 km of longitude): drop its point rather than misassign masjids.
  const dz = [];
  for (const z of zones) {
    if (!Number.isFinite(z.lat)) continue;
    const ds = [];
    for (const [d, t] of zoneDays.get(z.id)) {
      if (t[2] < 0) continue;
      const day = Date.parse(d + 'T00:00:00Z');
      ds.push(t[2] - (computeDay(z.lat, z.lon, day, 'morocco').dhuhr - day) / 60_000);
    }
    z.dDhuhr = ds.reduce((a, b) => a + b, 0) / ds.length;
    dz.push(z.dDhuhr);
  }
  dz.sort((a, b) => a - b);
  const median = dz[dz.length >> 1];
  const rejected = [];
  for (const z of zones) {
    if (Number.isFinite(z.lat) && Math.abs(z.dDhuhr - median) > 2) {
      rejected.push(`${z.name} (${(z.dDhuhr - median).toFixed(1)} min)`);
      z.lat = NaN; z.lon = NaN;
    }
  }
  console.log(`habous: Dhuhr margin median ${median.toFixed(2)} min; rejected geocodes: ${rejected.join('، ') || 'none'}`);
  // The ministry states the offset of its times ("GMT (UTC+0), heure légale du Maroc depuis le 20/09/2026"). Morocco
  // left the UTC+1 regime on 20 Sept 2026 and ICU/tzdata builds older than that still put Africa/Casablanca at +1,
  // so we convert with the declared fixed offset rather than the IANA zone.
  const off = /UTC\s*([+-]\d+)/.exec(fuseau);
  const h = off ? +off[1] : NaN;
  if (!Number.isFinite(h)) throw new Error(`habous: unknown time-zone note "${fuseau}"`);
  const tz = h === 0 ? 'Etc/UTC' : `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`;
  const doc = writeTimetable({
    authority: 'habous', tz, zones: zones.map((z) => ({ ...z, lat: Number.isFinite(z.lat) ? z.lat : 0, lon: Number.isFinite(z.lon) ? z.lon : 0 })),
    zoneDays, source: 'https://www.habous.gov.ma/', terms: TERMS,
    extra: {
      label: 'Ministère des Habous et des Affaires Islamiques (Maroc)', months: got, tzNote: fuseau,
      // zones without a usable point (ungeocoded, or Sebta/Melilla, which are outside Morocco) are not assigned
      unplaced: zones.filter((z) => !Number.isFinite(z.lat) || !inMA(z.lat, z.lon)).map((z) => z.id),
    },
  });
  console.log(`habous: months ${got.join(', ')}; ${zones.length - doc.unplaced.length}/${zones.length} cities placed; ungeocoded: ${ungeocoded.join('، ') || 'none'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await run();
