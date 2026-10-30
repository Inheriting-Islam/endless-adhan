import { describe, expect, it } from 'vitest';
import { PROFILE_LIST, UNAVAILABLE, computeDayBatch, coverageMin, minuteCoverage } from '../src/index.ts';
import { rng } from './fixtures.ts';

const DAY = 86_400_000;

function points(n: number, seed: number) {
  const r = rng(seed);
  const lat = new Float32Array(n), lon = new Float32Array(n), prof = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    lat[i] = -40 + r() * 100;
    lon[i] = -180 + r() * 360;
    prof[i] = Math.floor(r() * PROFILE_LIST.length);
  }
  return { lat, lon, prof };
}

describe('minuteCoverage', () => {
  it('equals brute force on one batch', () => {
    const { lat, lon, prof } = points(2000, 1);
    const { times } = computeDayBatch(lat, lon, prof, Date.UTC(2027, 3, 1));
    times[5] = UNAVAILABLE;
    const cov = minuteCoverage(times, 4, -600, 2400);
    for (let m = -600; m < 2400; m += 11) {
      let c = 0;
      for (let i = 0; i < times.length; i += 6) {
        for (const s of [0, 2, 3, 4, 5]) {
          const t = times[i + s]!;
          if (t !== UNAVAILABLE && t <= m && m < t + 4) c++;
        }
      }
      expect(cov[m + 600]).toBe(c);
    }
  });

  it('combines D−1, D, D+1 to cover a whole UTC day', () => {
    const { lat, lon, prof } = points(3000, 2);
    const d = Date.UTC(2027, 6, 1);
    const batches = [-1, 0, 1].map((k) => ({
      times: computeDayBatch(lat, lon, prof, d + k * DAY).times,
      baseMin: k * 1440,
    }));
    const cov = minuteCoverage(batches, 4);
    expect(cov.length).toBe(1440);
    // Each point contributes 5 prayers per local day; over a full UTC day the
    // total window-minutes is close to 5 × 4 × n (exactly, up to edge effects).
    const total = cov.reduce((a, b) => a + b, 0);
    expect(Math.abs(total - 5 * 4 * 3000) / (5 * 4 * 3000)).toBeLessThan(0.02);
    const { min } = coverageMin(cov);
    expect(min).toBeGreaterThan(0); // 3000 random points cover every minute
  });
});
