/**
 * Gap analysis on a synthetic point set (the pipeline runs dayCoverage on the
 * real masjid dataset):
 *   node packages/schedule/scripts/gap.ts [points=20000] [date=2027-03-20] [windowMin=4]
 *
 * Reports, for every minute of the UTC day, how many points are inside an
 * "entering" display window, and the minimum. This measures overlap of
 * estimated display windows of CALCULATED entry times only.
 */
import { COUNTRY_PROFILE, PROFILE_INDEX, coverageMin, dayCoverage } from '../src/index.ts';

const N = Number(process.argv[2] ?? 20_000);
const date = Date.parse(`${process.argv[3] ?? '2027-03-20'}T00:00:00Z`);
const windowMin = Number(process.argv[4] ?? 4);

// Synthetic: points clustered around a few dozen Muslim-majority and diaspora
// population centres (rough), each jittered by up to ~3°.
const centres: [number, number, string][] = [
  [21.4, 39.8, 'SA'], [24.7, 46.7, 'SA'], [30.0, 31.2, 'EG'], [33.6, -7.6, 'MA'], [36.8, 3.1, 'DZ'], [36.8, 10.2, 'TN'],
  [41.0, 29.0, 'TR'], [35.7, 51.4, 'IR'], [33.3, 44.4, 'IQ'], [24.9, 67.0, 'PK'], [31.5, 74.3, 'PK'], [28.6, 77.2, 'IN'],
  [23.8, 90.4, 'BD'], [-6.2, 106.8, 'ID'], [-7.3, 112.7, 'ID'], [3.1, 101.7, 'MY'], [1.35, 103.8, 'SG'], [14.7, -17.5, 'SN'],
  [12.0, 8.5, 'NG'], [9.0, 38.7, 'ET'], [-6.8, 39.3, 'TZ'], [2.0, 45.3, 'SO'], [15.6, 32.5, 'SD'], [51.5, -0.1, 'GB'],
  [48.9, 2.35, 'FR'], [52.5, 13.4, 'DE'], [40.7, -74.0, 'US'], [41.9, -87.6, 'US'], [43.7, -79.4, 'CA'], [55.8, 37.6, 'RU'],
  [41.3, 69.2, 'UZ'], [43.2, 76.9, 'KZ'], [-33.9, 18.4, 'ZA'], [-23.5, -46.6, 'BR'], [-33.9, 151.2, 'AU'], [39.9, 116.4, 'CN'],
];
let seed = 7;
const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
const lat = new Float32Array(N), lon = new Float32Array(N), prof = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const [la, lo, cc] = centres[Math.floor(rnd() * centres.length)]!;
  lat[i] = la + (rnd() - 0.5) * 6;
  lon[i] = lo + (rnd() - 0.5) * 6;
  prof[i] = PROFILE_INDEX[COUNTRY_PROFILE[cc]!]!;
}

const t0 = performance.now();
const cov = dayCoverage(lat, lon, prof, date, windowMin);
const ms = performance.now() - t0;
const { min, atMinute, zeroMinutes } = coverageMin(cov);
const sorted = Int32Array.from(cov).sort();
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
console.log(`${N.toLocaleString()} synthetic points, ${new Date(date).toISOString().slice(0, 10)} UTC, ${windowMin}-min entering window (${ms.toFixed(0)} ms)`);
console.log(`min ${min} at ${hhmm(atMinute)} UTC; minutes with zero: ${zeroMinutes}`);
console.log(`p5 ${sorted[Math.floor(0.05 * 1440)]}, median ${sorted[720]}, max ${sorted[1439]}`);
