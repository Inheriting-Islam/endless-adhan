/**
 * Canonical event index: per-prayer sorted event minutes for counting
 * "entering now" and driving a ticker, independent of rendering.
 *
 * Conventions (minutes are relative to the batch's utcDateMidnightMs):
 *  - countBetween(p, from, to) counts events T with from <= T < to.
 *  - A point is "entering" a prayer at instant `now` when T <= now < T + window,
 *    i.e. T in (now − window, now]. Display windows are a presentation choice
 *    (docs/04: entering = T..T+4 min).
 */

import { PRAYERS, type Prayer } from './profiles.ts';
import { SLOTS, UNAVAILABLE, type BatchResult } from './batch.ts';

/** Slots counted as prayers (sunrise excluded). */
export const PRAYER_SLOTS: readonly number[] = [0, 2, 3, 4, 5];

export interface TickerEvent {
  prayer: Prayer;
  pointIndex: number;
  minute: number;
}

function slotOf(p: Prayer | number): number {
  const s = typeof p === 'number' ? p : PRAYERS.indexOf(p);
  if (!(s >= 0 && s < SLOTS)) throw new Error(`unknown prayer ${String(p)}`);
  return s;
}

/** First index with a[i] >= x. */
function lowerBound(a: Int16Array, x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** First index with a[i] > x. */
function upperBound(a: Int16Array, x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid]! <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export class EventIndex {
  /** Sorted event minutes per slot (PRAYERS order). Unavailable events are omitted. */
  readonly minutes: Int16Array[];
  /** Point index for each entry of `minutes` (ties ordered by point index). */
  readonly points: Int32Array[];

  constructor(batch: BatchResult) {
    const { times } = batch;
    const n = times.length / SLOTS;
    this.minutes = [];
    this.points = [];
    for (let s = 0; s < SLOTS; s++) {
      // Counting sort: the minute range is small (about −1500..3000).
      let min = 32767, max = -32768, count = 0;
      for (let i = 0; i < n; i++) {
        const t = times[i * SLOTS + s]!;
        if (t === UNAVAILABLE) continue;
        if (t < min) min = t;
        if (t > max) max = t;
        count++;
      }
      const mins = new Int16Array(count);
      const pts = new Int32Array(count);
      if (count > 0) {
        const buckets = new Int32Array(max - min + 2);
        for (let i = 0; i < n; i++) {
          const t = times[i * SLOTS + s]!;
          if (t !== UNAVAILABLE) buckets[t - min + 1]!++;
        }
        for (let b = 1; b < buckets.length; b++) buckets[b]! += buckets[b - 1]!;
        for (let i = 0; i < n; i++) {
          const t = times[i * SLOTS + s]!;
          if (t === UNAVAILABLE) continue;
          const pos = buckets[t - min]!++;
          mins[pos] = t;
          pts[pos] = i;
        }
      }
      this.minutes.push(mins);
      this.points.push(pts);
    }
  }

  /** Events of `prayer` with fromMin <= T < toMin. */
  countBetween(prayer: Prayer | number, fromMin: number, toMin: number): number {
    const a = this.minutes[slotOf(prayer)]!;
    if (!(toMin > fromMin)) return 0;
    return lowerBound(a, toMin) - lowerBound(a, fromMin);
  }

  /** Points entering any of the five prayers at `nowMin`: T in (now − window, now]. Sunrise excluded. */
  countEnteringNow(nowMin: number, windowMin = 4): number {
    let total = 0;
    for (const s of PRAYER_SLOTS) {
      const a = this.minutes[s]!;
      total += upperBound(a, nowMin) - upperBound(a, nowMin - windowMin);
    }
    return total;
  }

  /** The k next events strictly after `nowMin`, ordered by minute, then prayer, then point index. */
  nextEvents(nowMin: number, k: number, opts?: { includeSunrise?: boolean }): TickerEvent[] {
    const slots = opts?.includeSunrise ? [0, 1, 2, 3, 4, 5] : PRAYER_SLOTS;
    const heads = slots.map((s) => upperBound(this.minutes[s]!, nowMin));
    const out: TickerEvent[] = [];
    while (out.length < k) {
      let best = -1;
      let bestMin = Infinity;
      for (let j = 0; j < slots.length; j++) {
        const a = this.minutes[slots[j]!]!;
        if (heads[j]! < a.length && a[heads[j]!]! < bestMin) {
          bestMin = a[heads[j]!]!;
          best = j;
        }
      }
      if (best < 0) break;
      const s = slots[best]!;
      out.push({ prayer: PRAYERS[s]!, pointIndex: this.points[s]![heads[best]!]!, minute: bestMin });
      heads[best]!++;
    }
    return out;
  }
}

export function buildEventIndex(batch: BatchResult): EventIndex {
  return new EventIndex(batch);
}
