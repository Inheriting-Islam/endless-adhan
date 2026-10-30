import { describe, expect, it } from 'vitest';
import { EventIndex, PRAYERS, PROFILE_LIST, UNAVAILABLE, computeDayBatch } from '../src/index.ts';
import { rng } from './fixtures.ts';

const N = 50_000;
const r = rng(99);
const lat = new Float32Array(N);
const lon = new Float32Array(N);
const prof = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  lat[i] = -60 + r() * 130;
  lon[i] = -180 + r() * 360;
  prof[i] = Math.floor(r() * PROFILE_LIST.length);
}
const batch = computeDayBatch(lat, lon, prof, Date.UTC(2027, 8, 23));
// Inject a few unavailable values to make sure they are skipped.
batch.times[0] = UNAVAILABLE;
batch.times[6 * 7 + 3] = UNAVAILABLE;
const idx = new EventIndex(batch);

function brute(slot: number, pred: (t: number) => boolean): number {
  let c = 0;
  for (let i = 0; i < N; i++) {
    const t = batch.times[i * 6 + slot]!;
    if (t !== UNAVAILABLE && pred(t)) c++;
  }
  return c;
}

describe('EventIndex', () => {
  it('per-prayer arrays are sorted and complete', () => {
    for (let s = 0; s < 6; s++) {
      const a = idx.minutes[s]!;
      for (let i = 1; i < a.length; i++) expect(a[i]! >= a[i - 1]!).toBe(true);
      expect(a.length).toBe(brute(s, () => true));
      // points[] maps back to the batch
      for (let i = 0; i < a.length; i += 997) expect(batch.times[idx.points[s]![i]! * 6 + s]).toBe(a[i]);
    }
  });

  it('countBetween equals brute force', () => {
    const q = rng(5);
    for (let n = 0; n < 300; n++) {
      const s = Math.floor(q() * 6);
      const from = Math.floor(-1500 + q() * 4500);
      const to = from + Math.floor(q() * 600) - 50;
      expect(idx.countBetween(PRAYERS[s]!, from, to)).toBe(brute(s, (t) => t >= from && t < to));
    }
    expect(idx.countBetween('dhuhr', 10.5, 20.5)).toBe(brute(2, (t) => t >= 11 && t <= 20));
  });

  it('countEnteringNow equals brute force (sunrise excluded)', () => {
    for (let now = -1500; now <= 3000; now += 13) {
      for (const w of [4, 1, 20]) {
        let expected = 0;
        for (const s of [0, 2, 3, 4, 5]) expected += brute(s, (t) => t <= now && now < t + w);
        expect(idx.countEnteringNow(now, w)).toBe(expected);
      }
    }
    expect(idx.countEnteringNow(600.5)).toBe([0, 2, 3, 4, 5].reduce((a, s) => a + brute(s, (t) => t > 596.5 && t <= 600.5), 0));
  }, 120_000);

  it('nextEvents equals a brute-force sort', () => {
    for (const now of [-300, 0, 517, 1439, 2500]) {
      const all: [number, number, number][] = [];
      for (const s of [0, 2, 3, 4, 5]) {
        for (let i = 0; i < N; i++) {
          const t = batch.times[i * 6 + s]!;
          if (t !== UNAVAILABLE && t > now) all.push([t, s, i]);
        }
      }
      all.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      const got = idx.nextEvents(now, 50);
      expect(got.map((e) => [e.minute, PRAYERS.indexOf(e.prayer), e.pointIndex])).toEqual(all.slice(0, 50));
    }
    expect(idx.nextEvents(1e9, 5)).toEqual([]);
  });
});
