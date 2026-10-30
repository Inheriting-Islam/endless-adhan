/**
 * Accuracy of the canonical (default) mode against a brute-force altitude
 * scan that shares only solarPosition() with the engine. Any event the
 * engine reports without a high-latitude flag must sit within 1 s of the
 * true crossing (relative to the Meeus solar model; the model itself is
 * accurate to well under a minute below ±72°).
 */

import { describe, expect, it } from 'vitest';
import { HIGHLAT_FAJR, HIGHLAT_ISHA, POLAR, computeDay, getProfile } from '../src/index.ts';
import { asrTarget, scanCrossing, scanTransit, testCities, testDates } from './fixtures.ts';

describe('canonical mode vs brute-force truth', () => {
  for (const id of ['mwl', 'isna-hanafi', 'egypt']) {
    it(`${id}: unflagged events within 1 s (100 cities x 24 dates)`, () => {
      const p = getProfile(id);
      const off = (k: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => (p.offsets?.[k] ?? 0) * 60_000;
      let max = 0, n = 0;
      const bad: string[] = [];
      for (const c of testCities(300).filter((_, i) => i % 3 === 0)) {
        for (const d of testDates()) {
          const t = computeDay(c.lat, c.lon, d, p, { unrounded: true });
          const transit = scanTransit(c.lon, t.dhuhr - off('dhuhr'));
          const checks: [string, number, number][] = [
            ['dhuhr', t.dhuhr - off('dhuhr'), transit],
            ['sunrise', t.sunrise - off('sunrise'), scanCrossing(c.lat, c.lon, transit, -50 / 60, false)],
            ['maghrib', t.maghrib - off('maghrib'), scanCrossing(c.lat, c.lon, transit, -50 / 60, true)],
            ['asr', t.asr - off('asr'), scanCrossing(c.lat, c.lon, transit, asrTarget(c.lat, transit, p.asr), true)],
          ];
          if (!(t.flags & HIGHLAT_FAJR)) checks.push(['fajr', t.fajr - off('fajr'), scanCrossing(c.lat, c.lon, transit, -p.fajr, false)]);
          if (!(t.flags & HIGHLAT_ISHA)) checks.push(['isha', t.isha - off('isha'), scanCrossing(c.lat, c.lon, transit, -(p.isha as number), true)]);
          for (const [name, ours, truth] of checks) {
            const e = Math.abs(ours - truth) / 1000;
            n++;
            max = Math.max(max, Number.isNaN(e) ? Infinity : e);
            if (!(e <= 1) && bad.length < 5) bad.push(`${c.name} (${c.lat},${c.lon}) ${new Date(d).toISOString().slice(0, 10)} ${name}: Δ ${e} s`);
          }
        }
      }
      console.log(`truth ${id}: ${n} events, max |Δ| = ${max.toFixed(3)} s`);
      expect(bad, bad.join('\n')).toEqual([]);
    }, 120_000);
  }

  it('grazing twilight regressions (adhan-js is 33–263 min off here)', () => {
    const cases: [string, number, number, number][] = [
      ['egypt', 59.9139, 10.7522, Date.UTC(2027, 7, 20)], // Oslo: min altitude −17.8°, ʿIshāʾ 17.5° near midnight
      ['mwl', -52.7747, -28.8074, Date.UTC(2027, 0, 20)],
      ['egypt', 59.9527, -157.8325, Date.UTC(2027, 7, 20)],
      ['karachi', 59.4831, -56.4375, Date.UTC(2027, 7, 20)],
    ];
    for (const [id, lat, lon, d] of cases) {
      const p = getProfile(id);
      const t = computeDay(lat, lon, d, p, { unrounded: true });
      expect(t.flags & (HIGHLAT_ISHA | POLAR)).toBe(0);
      const transit = scanTransit(lon, t.dhuhr - (p.offsets?.dhuhr ?? 0) * 60_000);
      const truth = scanCrossing(lat, lon, transit, -(p.isha as number), true);
      expect(Math.abs(t.isha - truth) / 1000).toBeLessThan(1);
      expect(t.isha).toBeGreaterThan(t.maghrib);
    }
  });
});
