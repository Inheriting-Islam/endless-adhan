// Official timetable vs our formula preset, per authority and main city, over every covered date.
//   Out: pipeline/out/timetable-vs-formula.md
// The formula side is exactly what a masjid there got before ingestion: computeDay with the country's profile
// (profileIndexForCountry), at the city's point. Differences are official − formula, in minutes.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUT, km } from './common.mjs';
import { computeDay } from '../../packages/schedule/src/engine.ts';
import { COUNTRY_PROFILE } from '../../packages/schedule/src/profiles.ts';
import { zoneDayMinutes } from '../../apps/web/src/timetables.ts';

const P = ['Fajr', 'Sunrise', 'Dhuhr', 'ʿAṣr', 'Maghrib', 'ʿIshāʾ'];
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const DAY = 86_400_000;

// Main cities: [label, zone id (or zone name for Habous), lat, lon]
const CITIES = {
  jakim: { cc: 'MY', list: [
    ['Kuala Lumpur', 'WLY01', 3.1390, 101.6869], ['Shah Alam', 'SGR01', 3.0738, 101.5183], ['Klang', 'SGR03', 3.0449, 101.4456],
    ['Johor Bahru', 'JHR02', 1.4927, 103.7414], ['George Town', 'PNG01', 5.4141, 100.3288], ['Ipoh', 'PRK02', 4.5975, 101.0901],
    ['Kota Bharu', 'KTN01', 6.1254, 102.2381], ['Kuala Terengganu', 'TRG01', 5.3302, 103.1408], ['Kuantan', 'PHG02', 3.8077, 103.3260],
    ['Alor Setar', 'KDH01', 6.1248, 100.3678], ['Melaka', 'MLK01', 2.1896, 102.2501], ['Seremban', 'NGS03', 2.7259, 101.9424],
    ['Kota Kinabalu', 'SBH07', 5.9804, 116.0735], ['Kuching', 'SWK08', 1.5535, 110.3593],
  ] },
  muis: { cc: 'SG', list: [['Singapore', 'SG', 1.3521, 103.8198]] },
  lupt: { cc: 'GB', list: [['London (central)', 'LON', 51.5072, -0.1276], ['London (Heathrow, 22 km W)', 'LON', 51.47, -0.4543], ['London (Romford, 22 km E)', 'LON', 51.5754, 0.1824]] },
  habous: { cc: 'MA', list: [
    ['Rabat', 'الرباط', 34.0209, -6.8416], ['Casablanca', 'الدار البيضاء', 33.5731, -7.5898], ['Fès', 'فاس', 34.0331, -5.0003],
    ['Marrakech', 'مراكش', 31.6295, -7.9811], ['Tanger', 'طنجة', 35.7595, -5.8340], ['Tétouan', 'تطوان', 35.5785, -5.3684],
    ['Agadir', 'أكادير', 30.4278, -9.5981], ['Oujda', 'وجدة', 34.6814, -1.9086], ['Laâyoune', 'العيون', 27.1253, -13.1625], ['Dakhla', 'الداخلة', 23.6848, -15.9580],
  ] },
};

function stats(rows) {
  const s = P.map(() => ({ n: 0, sumAbs: 0, sum: 0, max: 0 }));
  for (const r of rows) r.forEach((d, k) => { if (!Number.isFinite(d)) return; const x = s[k]; x.n++; x.sumAbs += Math.abs(d); x.sum += d; x.max = Math.max(x.max, Math.abs(d)); });
  return s;
}
const fmt = (x) => (x.n ? `${x.max.toFixed(0)} / ${(x.sumAbs / x.n).toFixed(1)} (${x.sum >= 0 ? '+' : '−'}${Math.abs(x.sum / x.n).toFixed(1)})` : '—');

function diffs(doc, z, lat, lon, profile) {
  const rows = [];
  const d0 = Date.parse(doc.from + 'T00:00:00Z');
  for (let di = 0; di < doc.days; di++) {
    const day = d0 + di * DAY;
    const m = zoneDayMinutes(doc, z, day);
    if (!m) continue;
    const f = computeDay(lat, lon, day, profile);
    rows.push(KEYS.map((k, i) => m[i] - (f[k] - day) / 60_000));
  }
  return rows;
}

const md = [];
md.push('# Official timetables vs our formula presets', '');
md.push(`Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`pipeline/timetables/compare.mjs\`. `
  + 'Each cell: **max |Δ| / mean |Δ| (mean signed Δ)** in minutes, Δ = official − formula, over every date the timetable covers. '
  + 'The formula is the country preset masjids used before ingestion (`COUNTRY_PROFILE`), computed at the city point. '
  + 'docs/04 acceptance for timetable profiles is ±1 min once ingested — after ingestion assigned masjids use the official times exactly; '
  + 'these numbers measure how far the presets were off (and where a zone covers a large area, how far a point is from the zone\'s reference).', '');

const summary = [];
for (const [a, cfg] of Object.entries(CITIES)) {
  const file = path.join(OUT, `${a}.json`);
  if (!fs.existsSync(file)) continue;
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const profile = COUNTRY_PROFILE[cfg.cc];
  const last = new Date(Date.parse(doc.from) + (doc.days - 1) * DAY).toISOString().slice(0, 10);
  md.push(`## ${doc.label ?? a}`, '');
  md.push(`Source: ${doc.sourcePage ?? doc.source} · fetched ${doc.fetchedAt.slice(0, 10)} · covers ${doc.from} → ${last} (${doc.days} days) · tz ${doc.tz} · preset compared: \`${profile}\``, '');
  md.push(`| City | zone | ${P.join(' | ')} |`, `|---|---|${P.map(() => '---').join('|')}|`);
  const all = [];
  for (const [label, zid, lat, lon] of cfg.list) {
    const z = doc.zones.findIndex((x) => x.id === zid || x.name === zid);
    if (z < 0) { md.push(`| ${label} | (zone ${zid} missing) |`); continue; }
    const rows = diffs(doc, z, lat, lon, profile);
    all.push(...rows);
    md.push(`| ${label} | ${doc.zones[z].id}${a === 'habous' ? '' : ''} | ${stats(rows).map(fmt).join(' | ')} |`);
  }
  // Every zone at its own reference point (where it has one)
  const unplaced = new Set(doc.unplaced ?? []);
  const every = [];
  const perZone = [];
  doc.zones.forEach((zz, z) => {
    if (unplaced.has(zz.id) || (!zz.lat && !zz.lon)) return;
    const rows = diffs(doc, z, zz.lat, zz.lon, profile);
    every.push(...rows);
    const s = stats(rows)[2];
    if (s.n) perZone.push([zz, s.sum / s.n]);
  });
  // Dhuhr is a longitude check: flag zones whose mean Dhuhr Δ strays > 2 min from the authority's median Δ.
  const med = perZone.map((p) => p[1]).sort((a, b) => a - b)[perZone.length >> 1];
  const outliers = perZone.filter(([, d]) => Math.abs(d - med) > 2).map(([zz, d]) => `${zz.id} ${zz.name} (${(d - med) >= 0 ? '+' : ''}${(d - med).toFixed(1)} min)`);
  if (doc.zones.length > 1) md.push(`| **all ${every.length ? doc.zones.length - unplaced.size : 0} zones** (reference points) | | ${stats(every).map(fmt).join(' | ')} |`);
  md.push('');
  if (outliers.length) md.push(`Zones whose reference-point Dhuhr Δ strays > 2 min from the authority median (${med.toFixed(1)}): the reference point is far from where the authority computes the zone. Masjids are still assigned by district/zone; this only affects the "all zones" row: ${outliers.join('; ')}.`, '');
  const s = stats(all);
  summary.push(`| ${doc.label ?? a} | ${profile} | ${s.map(fmt).join(' | ')} |`);
}
md.splice(4, 0, '## Summary (main cities pooled)', '', `| Authority | preset | ${P.join(' | ')} |`, `|---|---|${P.map(() => '---').join('|')}|`, ...summary, '');
md.push('## Not ingested', '',
  '- **Türkiye (Diyanet):** the official Awqat Salah API (awqatsalah.diyanet.gov.tr) requires a registered account; namazvakitleri.diyanet.gov.tr returned a WAF block page to our identified client ("İsteğiniz güvenlik kurallarına takılmıştır"); vakithesaplama.diyanet.gov.tr is the calculation portal behind a member login. Not scraped around. Next step: register for Awqat Salah API credentials.',
  '- **Algeria (Ministry of Religious Affairs):** marw.gov.dz / www.marw.gov.dz / marw.dz all timed out (no connection) on 31 Oct 2026.',
  '- **East London Mosque pages:** their terms prohibit publication without ELMT authorisation, so the LUPT is taken from its producer, londonsalahtimes.com, instead.', '');
fs.writeFileSync(path.join(ROOT, 'pipeline/out/timetable-vs-formula.md'), md.join('\n'));
console.log(md.slice(4, 6 + summary.length + 2).join('\n'));
