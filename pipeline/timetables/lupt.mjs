// London — London Unified Prayer Timetable (LUPT): one timetable for Greater London, agreed in 2011 by
// London mosques and Islamic centres; Fajr/ʿIshāʾ from Hizbul Ulama UK observations. Published by
// londonsalahtimes.com (East London Mosque's own pages say "Prayer times produced by London Salah Times").
//   Source: https://londonsalahtimes.com/downloads/LUPT-<year>.xlsx  (annual workbook, 24-hr sheet)
//   Out:    apps/web/public/data/timetables/lupt.json   (ʿAṣr = mithl 1; mithl 2 kept as `asrMithl2`)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { politeGet, writeTimetable, RAW } from './common.mjs';
import { FROM } from './jakim.mjs';

const URL_OF = (y) => `https://londonsalahtimes.com/downloads/LUPT-${y}.xlsx`;
const TERMS = 'londonsalahtimes.com: robots.txt "Allow: /"; annual workbooks offered as public downloads; no licence or reuse terms stated '
  + '(contact website@londonsalahtimes.com). Not taken from eastlondonmosque.org.uk, whose terms prohibit publication without ELMT authorisation. '
  + 'Reproduced unmodified with attribution; ask LUPT for written permission before public launch.';

function sheetRows(xlsx) {
  const xml = execFileSync('unzip', ['-p', xlsx, 'xl/worksheets/sheet2.xml'], { maxBuffer: 1 << 26 }).toString('utf8');
  const rows = [];
  for (const r of xml.matchAll(/<row [^>]*>(.*?)<\/row>/gs)) {
    const cells = {};
    for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      if (/t="s"/.test(c[2])) continue; // shared strings (headers, Hijri dates)
      const v = /<v>([^<]*)<\/v>/.exec(c[3] ?? '');
      if (v) cells[c[1]] = +v[1];
    }
    rows.push(cells);
  }
  return rows;
}

export async function run() {
  const zoneDays = new Map([['LON', new Map()]]);
  const asr2 = new Map();
  const y0 = +FROM.slice(0, 4);
  const got = [];
  for (let y = y0; y <= y0 + 1; y++) {
    const r = await politeGet(URL_OF(y), `lupt/LUPT-${y}.xlsx`);
    if (r.status !== 200) { console.log(`lupt: ${y} not published (HTTP ${r.status})`); continue; }
    const file = path.join(RAW, `lupt/LUPT-${y}.xlsx`);
    let n = 0;
    for (const c of sheetRows(file)) {
      // B = date (Excel serial), D Fajr, E Sunrise, F Zuhr, G ʿAṣr mithl 1, H ʿAṣr mithl 2, I Maghrib, J ʿIshāʾ (local GMT/BST)
      if (!(c.B > 40000 && c.D > 0)) continue;
      const date = new Date((c.B - 25569) * 86_400_000).toISOString().slice(0, 10);
      if (date < FROM) continue;
      const m = (v) => (v > 0 ? Math.round(v * 1440) : -1);
      zoneDays.get('LON').set(date, [m(c.D), m(c.E), m(c.F), m(c.G), m(c.I), m(c.J)]);
      asr2.set(date, m(c.H));
      n++;
    }
    got.push(`${y}: ${n} days`);
  }
  const days = [...asr2.keys()].sort();
  writeTimetable({
    authority: 'lupt', tz: 'Europe/London', zones: [{ id: 'LON', name: 'Greater London', lat: 51.5072, lon: -0.1276 }], zoneDays,
    source: 'https://londonsalahtimes.com/downloads/', terms: TERMS,
    extra: {
      label: 'London Unified Prayer Timetable (londonsalahtimes.com)', workbooks: got,
      coverage: 'Greater London: masjids within 35 km of 51.507, -0.128 (approximation of the Greater London boundary)',
      asrMithl2: days.map((d) => asr2.get(d)),
    },
  });
}

if (import.meta.url === `file://${process.argv[1]}`) await run();
