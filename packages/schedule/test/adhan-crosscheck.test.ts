/**
 * Cross-check every profile against adhan-js 4.4.6 with matched parameters:
 * 300 cities (lat −54.9..60) × 24 dates of 2027 × 6 times.
 *
 * A. Parity (compat: 'adhan-js'): our kernel in adhan-js mode must reproduce
 *    adhan-js — rounded within 1 min, unrounded (Rounding.None) within 2 s.
 *    This validates the shared machinery AND our preset values (profiles with
 *    an adhan-js preset are compared with the preset object itself). The
 *    residual: adhan-js truncates sunrise/sunset to whole seconds, so a few
 *    rounded times sit across the :30 boundary.
 *
 * B. Canonical mode (default) vs adhan-js: rounded within 1 min, except
 *    where adhan-js is wrong. Every disagreement > 1 min is adjudicated
 *    against a brute-force altitude scan (fixtures.scanCrossing) and must be
 *    OURS that matches it (within 1 s, or ours is the high-latitude bound
 *    and the true angle time lies beyond it). Two known adhan-js limitations
 *    cause them: one Newton step (ʿAṣr and anything with a slowly changing
 *    altitude, at higher latitudes), and grazing twilight, where its step can
 *    land on the wrong side of midnight (Oslo 20 Aug, 17.5°: ʿIshāʾ before
 *    sunset).
 */

import { describe, expect, it } from 'vitest';
import { PRAYERS, PROFILE_LIST, computeDay, type DayTimes, type Profile } from '../src/index.ts';
import {
  adhanParamsFor, adhanPresetName, adhanTimes, asrTarget, scanCrossing, scanTransit, testCities, testDates,
} from './fixtures.ts';

const cities = testCities(300);
const dates = testDates();

const times = (t: DayTimes) => [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha];

const cases = PROFILE_LIST.flatMap((p) => {
  const list = [{ p, ramadan: false }];
  if (typeof p.isha !== 'number' && p.isha.ramadanMinutes !== undefined) list.push({ p, ramadan: true });
  return list;
}).filter(({ p, ramadan }) => adhanParamsFor(p, ramadan) !== null);

const caseName = (p: Profile, ramadan: boolean) => p.id + (ramadan ? ' (Ramadan)' : '');

describe('A. adhan-js parity (compat mode, matched parameters)', () => {
  const rows: string[] = [];
  for (const { p, ramadan } of cases) {
    it(`${caseName(p, ramadan)}: rounded within 1 min, unrounded within 2 s`, () => {
      let maxMin = 0, maxSec = 0, oneMin = 0;
      const bad: string[] = [];
      const rounded = adhanParamsFor(p, ramadan)!;
      const raw = adhanParamsFor(p, ramadan, true)!;
      for (const c of cities) {
        for (const d of dates) {
          const ours = times(computeDay(c.lat, c.lon, d, p, { ramadan, compat: 'adhan-js' }));
          const oursRaw = times(computeDay(c.lat, c.lon, d, p, { ramadan, compat: 'adhan-js', unrounded: true }));
          const ref = adhanTimes(c.lat, c.lon, d, rounded);
          const refRaw = adhanTimes(c.lat, c.lon, d, raw);
          for (let k = 0; k < 6; k++) {
            const eMin = Math.round(Math.abs(ours[k]! - ref[k]!) / 60_000); // adhan leaves ≤1 s residue
            const eSec = Math.abs(oursRaw[k]! - refRaw[k]!) / 1000;
            if (eMin === 1) oneMin++;
            maxMin = Number.isNaN(eMin) ? Infinity : Math.max(maxMin, eMin);
            maxSec = Number.isNaN(eSec) ? Infinity : Math.max(maxSec, eSec);
            if (!(eMin <= 1 && eSec <= 2) && bad.length < 5) {
              bad.push(`${c.name} (${c.lat},${c.lon}) ${new Date(d).toISOString().slice(0, 10)} ${PRAYERS[k]}: Δ ${eMin} min / ${eSec} s`);
            }
          }
        }
      }
      rows.push(`${caseName(p, ramadan).padEnd(22)} ${(adhanPresetName(p) ? 'adhan preset' : 'custom params').padEnd(14)} ${String(maxMin).padStart(4)} ${String(oneMin).padStart(6)} ${maxSec.toFixed(3).padStart(9)}`);
      expect(bad, bad.join('\n')).toEqual([]);
    }, 60_000);
  }
  it('summary A', () => {
    console.log(`\nA. adhan-js 4.4.6 parity, ${cities.length} cities x ${dates.length} dates x 6 times = ${cities.length * dates.length * 6} per method`);
    console.log(`${'method'.padEnd(22)} ${'compared with'.padEnd(14)} ${'max'.padStart(4)} ${'1-min'.padStart(6)} ${'raw max s'.padStart(9)}`);
    for (const r of rows) console.log(r);
  });
});

/** Adjudicate one disagreement against the brute-force truth. Returns an error string or null. */
function adjudicate(p: Profile, lat: number, lon: number, d: number, k: number, ours: DayTimes, oursRaw: DayTimes): string | null {
  const off = (p.offsets?.[PRAYERS[k]!] ?? 0) * 60_000;
  const value = times(oursRaw)[k]! - off;
  const transit = scanTransit(lon, oursRaw.dhuhr - (p.offsets?.dhuhr ?? 0) * 60_000);
  let truth: number;
  let boundOk = false;
  if (k === 2) truth = transit;
  else if (k === 1) truth = scanCrossing(lat, lon, transit, -50 / 60, false);
  else if (k === 3) truth = scanCrossing(lat, lon, transit, asrTarget(lat, transit, p.asr), true);
  else if (k === 4 && p.maghrib === undefined) truth = scanCrossing(lat, lon, transit, -50 / 60, true);
  else if ((k === 0 || k === 5) && !(k === 5 && typeof p.isha !== 'number')) {
    const angle = k === 0 ? p.fajr : (p.isha as number);
    truth = scanCrossing(lat, lon, transit, -angle, k === 5);
    // A high-latitude rule (or the Moonsighting seasonal limit) may replace the
    // angle time with a bound; that is correct when the true angle time lies
    // beyond the bound (or does not exist).
    const flag = k === 0 ? ours.flags & 1 : ours.flags & 2;
    if (flag || p.seasonal) boundOk = Number.isNaN(truth) || (k === 0 ? truth < value : truth > value);
  } else {
    return `no truth available for ${PRAYERS[k]}`;
  }
  const err = Math.abs(value - truth) / 1000;
  if (err <= 1 || boundOk) return null;
  return `ours ${new Date(value).toISOString()} truth ${Number.isNaN(truth) ? 'none' : new Date(truth).toISOString()} (Δ ${err.toFixed(1)} s)`;
}

describe('B. canonical mode vs adhan-js; disagreements adjudicated by brute force', () => {
  const rows: string[] = [];
  for (const { p, ramadan } of cases) {
    it(`${caseName(p, ramadan)}: within 1 min of adhan-js, or proven right by the scan`, () => {
      const params = adhanParamsFor(p, ramadan)!;
      const perPrayer = [0, 0, 0, 0, 0, 0];
      let maxMin = 0;
      const bad: string[] = [];
      for (const c of cities) {
        for (const d of dates) {
          const ours = computeDay(c.lat, c.lon, d, p, { ramadan });
          const ref = adhanTimes(c.lat, c.lon, d, params);
          const o = times(ours);
          let raw: DayTimes | null = null;
          for (let k = 0; k < 6; k++) {
            const eMin = Math.round(Math.abs(o[k]! - ref[k]!) / 60_000);
            if (!(eMin <= 1)) {
              perPrayer[k]!++;
              maxMin = Math.max(maxMin, Number.isNaN(eMin) ? Infinity : eMin);
              raw ??= computeDay(c.lat, c.lon, d, p, { ramadan, unrounded: true });
              const why = adjudicate(p, c.lat, c.lon, d, k, ours, raw);
              if (why && bad.length < 5) bad.push(`${c.name} (${c.lat},${c.lon}) ${new Date(d).toISOString().slice(0, 10)} ${PRAYERS[k]}: ${why}`);
            }
          }
        }
      }
      rows.push(`${caseName(p, ramadan).padEnd(22)} ${String(maxMin).padStart(4)}  ${PRAYERS.map((n, k) => `${n}:${perPrayer[k]}`).join(' ')}`);
      expect(bad, bad.join('\n')).toEqual([]);
    }, 120_000);
  }
  it('summary B', () => {
    console.log('\nB. canonical vs adhan-js: max |Δ| (min) and count of >1 min disagreements per prayer (all verified against brute force)');
    for (const r of rows) console.log(r);
  });
});
