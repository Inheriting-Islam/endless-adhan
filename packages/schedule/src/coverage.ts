/**
 * Gap analysis via difference arrays (docs/04 "Gap analysis"): for each
 * minute, how many points are inside an "entering" display window. One pass
 * per event, never points × minutes.
 *
 * Note this measures overlap of ESTIMATED DISPLAY WINDOWS of calculated entry
 * times, nothing about actual adhāns.
 */

import { SLOTS, UNAVAILABLE, computeDayBatch, type BatchOptions } from './batch.ts';
import { PRAYER_SLOTS } from './eventIndex.ts';

export interface CoverageBatch {
  /** Batch `times` (6 slots per point). */
  times: Int16Array;
  /** Minutes from the coverage reference midnight to this batch's utcDateMidnightMs (e.g. −1440 for the previous day). */
  baseMin?: number;
}

/**
 * counts[m − fromMin] = number of events T (five prayers, sunrise excluded)
 * with T <= m < T + windowMin, for integer minutes m in [fromMin, toMin).
 * Pass several batches (D−1, D, D+1 with baseMin −1440, 0, 1440) to cover a
 * whole UTC day: local days spill over the UTC date on both sides.
 */
export function minuteCoverage(
  input: Int16Array | CoverageBatch[],
  windowMin = 4,
  fromMin = 0,
  toMin = 1440,
): Int32Array {
  const batches: CoverageBatch[] = input instanceof Int16Array ? [{ times: input }] : input;
  const len = toMin - fromMin;
  const diff = new Int32Array(len + 1);
  for (const { times, baseMin = 0 } of batches) {
    const n = times.length / SLOTS;
    for (let i = 0; i < n; i++) {
      for (const s of PRAYER_SLOTS) {
        const t = times[i * SLOTS + s]!;
        if (t === UNAVAILABLE) continue;
        let a = t + baseMin - fromMin;
        let b = a + windowMin;
        if (b <= 0 || a >= len) continue;
        if (a < 0) a = 0;
        if (b > len) b = len;
        diff[a]!++;
        diff[b]!--;
      }
    }
  }
  const counts = new Int32Array(len);
  let run = 0;
  for (let m = 0; m < len; m++) {
    run += diff[m]!;
    counts[m] = run;
  }
  return counts;
}

/** Minimum of a coverage array and the first minute where it occurs. */
export function coverageMin(counts: Int32Array): { min: number; atMinute: number; zeroMinutes: number } {
  let min = Infinity, at = -1, zeros = 0;
  for (let m = 0; m < counts.length; m++) {
    const c = counts[m]!;
    if (c < min) { min = c; at = m; }
    if (c === 0) zeros++;
  }
  return { min, atMinute: at, zeroMinutes: zeros };
}

/**
 * Coverage of one whole UTC day `utcDateMidnightMs` for a point set: runs the
 * batch for D−1, D and D+1 (local days spill over the UTC date on both sides)
 * and returns counts for each minute 0..1439 of D.
 */
export function dayCoverage(
  lat: Float64Array | Float32Array,
  lon: Float64Array | Float32Array,
  profileIdx: Uint8Array,
  utcDateMidnightMs: number,
  windowMin = 4,
  opts?: BatchOptions,
): Int32Array {
  const day = Math.floor(utcDateMidnightMs / 86_400_000) * 86_400_000;
  const batches = [-1, 0, 1].map((k) => ({
    times: computeDayBatch(lat, lon, profileIdx, day + k * 86_400_000, opts).times,
    baseMin: k * 1440,
  }));
  return minuteCoverage(batches, windowMin, 0, 1440);
}
