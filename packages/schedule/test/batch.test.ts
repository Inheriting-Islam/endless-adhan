import { describe, expect, it } from 'vitest';
import { PROFILE_LIST, UNAVAILABLE, computeDay, computeDayBatch } from '../src/index.ts';
import { rng } from './fixtures.ts';

const N = 100_000;

function randomPoints(n: number, seed: number) {
  const r = rng(seed);
  const lat = new Float32Array(n);
  const lon = new Float32Array(n);
  const prof = new Uint8Array(n);
  const ram = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    // Half uniform on the sphere, half concentrated at |lat| 45..90 to exercise high-latitude paths.
    lat[i] = i % 2 === 0 ? (Math.asin(2 * r() - 1) * 180) / Math.PI : (r() < 0.5 ? -1 : 1) * (45 + r() * 45);
    lon[i] = -180 + r() * 360;
    prof[i] = Math.floor(r() * PROFILE_LIST.length);
    ram[i] = r() < 0.2 ? 1 : 0;
  }
  return { lat, lon, prof, ram };
}

describe('computeDayBatch', () => {
  for (const [label, date] of [
    ['June solstice', Date.UTC(2027, 5, 21)],
    ['Ramadan (Feb)', Date.UTC(2027, 1, 20)],
    ['December solstice', Date.UTC(2027, 11, 22)],
  ] as const) {
    it(`${label}: equals computeDay to the minute for ${N.toLocaleString()} random points`, () => {
      const { lat, lon, prof, ram } = randomPoints(N, date);
      const { times, flags } = computeDayBatch(lat, lon, prof, date, { ramadan: ram });
      let mismatches = 0, unavailable = 0;
      const first: string[] = [];
      for (let i = 0; i < N; i++) {
        const t = computeDay(lat[i]!, lon[i]!, date, prof[i]!, { ramadan: ram[i] === 1 });
        const ref = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((ms) =>
          Number.isNaN(ms) ? UNAVAILABLE : (ms - date) / 60_000,
        );
        for (let k = 0; k < 6; k++) {
          if (times[i * 6 + k] === UNAVAILABLE) unavailable++;
          if (times[i * 6 + k] !== ref[k]) {
            mismatches++;
            if (first.length < 3) first.push(`#${i} (${lat[i]},${lon[i]}) slot ${k}: batch ${times[i * 6 + k]} single ${ref[k]}`);
          }
        }
        if (flags[i] !== t.flags) mismatches++;
      }
      expect(mismatches, first.join('\n')).toBe(0);
      expect(unavailable).toBe(0); // every point resolves, including the poles
    }, 60_000);
  }

  it('Float64 input and a boolean Ramadan flag also work', () => {
    const lat = Float64Array.from([21.4225, 51.5]);
    const lon = Float64Array.from([39.8262, -0.12]);
    const prof = Uint8Array.from([3, 20]);
    const d = Date.UTC(2027, 1, 20);
    const a = computeDayBatch(lat, lon, prof, d, { ramadan: true });
    const t = computeDay(21.4225, 39.8262, d, 3, { ramadan: true });
    expect(a.times[5]).toBe((t.isha - d) / 60_000);
  });

  it('rejects bad input', () => {
    expect(() => computeDayBatch(new Float32Array(2), new Float32Array(1), new Uint8Array(2), 0)).toThrow();
    expect(() => computeDayBatch(new Float32Array(1), new Float32Array(1), Uint8Array.from([250]), 0)).toThrow();
  });

  it('performance: 1,000,000 points (reported, generous CI bound)', () => {
    const { lat, lon, prof } = randomPoints(1_000_000, 7);
    const d = Date.UTC(2027, 2, 20);
    computeDayBatch(lat.subarray(0, 50_000), lon.subarray(0, 50_000), prof.subarray(0, 50_000), d); // warm-up
    const t0 = performance.now();
    computeDayBatch(lat, lon, prof, d);
    const ms = performance.now() - t0;
    console.log(`computeDayBatch: 1,000,000 points in ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(5000);
  }, 60_000);
});
