// Gap analysis on the real masjid dataset (04): for every minute of a year, how many mapped
// places are inside their 4-minute "entering" window? Runs when data or rules change.
// Usage: node pipeline/gap.mjs [year] [window]
import fs from 'node:fs';
import path from 'node:path';
import { computeDayBatch } from '../packages/schedule/src/batch.ts';
import { minuteCoverage } from '../packages/schedule/src/coverage.ts';
import { isRamadanNight } from '../packages/schedule/src/hijri.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const year = +(process.argv[2] ?? 2027), win = +(process.argv[3] ?? 4);
const buf = fs.readFileSync(path.join(ROOT, 'apps/web/public/data/masjids.bin'));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const dv = new DataView(ab);
const n = dv.getUint32(8, true);
let o = 16;
const lat = new Float32Array(ab, o, n); o += n * 4;
const lon = new Float32Array(ab, o, n); o += n * 4;
const prof = new Uint8Array(ab, o, n);

const DAY = 86_400_000;
// Same Ramadan rule as the live worker (Umm al-Qura, bucketed by degree of longitude).
function ramadanMask(dayMs) {
  const bucket = new Uint8Array(361);
  for (let b = 0; b <= 360; b++) bucket[b] = isRamadanNight(dayMs, b - 180) ? 1 : 0;
  if (!bucket.some((v) => v)) return undefined;
  const m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = bucket[Math.round(lon[i] + 180)];
  return m;
}
const batch = (dayMs) => computeDayBatch(lat, lon, prof, dayMs, { ramadan: ramadanMask(dayMs) }).times;
const start = Date.UTC(year, 0, 1), days = (Date.UTC(year + 1, 0, 1) - start) / DAY;
let prev = batch(start - DAY);
let cur = batch(start);
let worst = { count: Infinity, at: '' };
let zeroMinutes = 0;
const daily = [];
for (let d = 0; d < days; d++) {
  const dayMs = start + d * DAY;
  const next = batch(dayMs + DAY);
  const cov = minuteCoverage([{ times: prev, baseMin: -1440 }, { times: cur, baseMin: 0 }, { times: next, baseMin: 1440 }], win, 0, 1440);
  let dmin = Infinity, dat = 0;
  for (let m = 0; m < 1440; m++) { if (cov[m] < dmin) { dmin = cov[m]; dat = m; } if (cov[m] === 0) zeroMinutes++; }
  const at = new Date(dayMs + dat * 60000).toISOString().slice(0, 16) + 'Z';
  daily.push([new Date(dayMs).toISOString().slice(0, 10), dmin, at]);
  if (dmin < worst.count) worst = { count: dmin, at };
  prev = cur; cur = next;
  if (d % 30 === 0) console.log(`${daily.at(-1)[0]} min ${dmin} at ${at}`);
}
const out = { year, windowMin: win, points: n, minimumCount: worst.count, minimumAt: worst.at, zeroMinutes, computedAt: new Date().toISOString(), daily };
fs.mkdirSync(path.join(ROOT, 'pipeline/out'), { recursive: true });
fs.writeFileSync(path.join(ROOT, `pipeline/out/gap-${year}.json`), JSON.stringify(out));
fs.writeFileSync(path.join(ROOT, 'apps/web/public/data/gap.json'), JSON.stringify({ year, windowMin: win, minimumCount: worst.count, minimumAt: worst.at, zeroMinutes }));
console.log(JSON.stringify({ year, windowMin: win, points: n, minimumCount: worst.count, minimumAt: worst.at, zeroMinutes }));
