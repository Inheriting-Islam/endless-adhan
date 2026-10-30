/**
 * Fast path for ~1M points. The day's solar constants (Sun at 0h UT of
 * D-1..D+2) are global for a UTC date, so they are computed once; each point
 * then runs the same allocation-free kernel as computeDay. There is no
 * approximation on this path: batch output equals computeDay to the minute
 * by construction (the per-event Meeus interpolation is kept, it is cheap).
 */

import { compiledProfiles, kernel, kernelDay } from './engine.ts';

/** Int16 sentinel for "not computable". */
export const UNAVAILABLE = -32768;

/** Slots per point in `times`, in PRAYERS order. */
export const SLOTS = 6;

export interface BatchResult {
  /** 6 per point: minutes relative to utcDateMidnightMs (fajr, sunrise, dhuhr, asr, maghrib, isha); -32768 = unavailable. */
  times: Int16Array;
  /** HIGHLAT_FAJR | HIGHLAT_ISHA | POLAR | NEAR_POLAR per point. */
  flags: Uint8Array;
}

export interface BatchOptions {
  /** Ramadan rules for every point (boolean) or per point (non-zero = Ramadan). */
  ramadan?: boolean | Uint8Array;
}

export function computeDayBatch(
  lat: Float64Array | Float32Array,
  lon: Float64Array | Float32Array,
  profileIdx: Uint8Array,
  utcDateMidnightMs: number,
  opts?: BatchOptions,
): BatchResult {
  const n = lat.length;
  if (lon.length !== n || profileIdx.length !== n) throw new Error('lat, lon and profileIdx must have equal length');
  const kd = kernelDay(utcDateMidnightMs);
  const profiles = compiledProfiles();
  for (let i = 0; i < n; i++) {
    if (profileIdx[i]! >= profiles.length) throw new Error(`profileIdx[${i}] = ${profileIdx[i]} out of range`);
  }
  const r = opts?.ramadan;
  const ramadanAll = r === true;
  const ramadanMask = r instanceof Uint8Array ? r : null;
  if (ramadanMask && ramadanMask.length !== n) throw new Error('ramadan mask length mismatch');

  const times = new Int16Array(n * SLOTS);
  const flags = new Uint8Array(n);
  const out = new Float64Array(SLOTS);
  for (let i = 0; i < n; i++) {
    const ramadan = ramadanAll || (ramadanMask !== null && ramadanMask[i] !== 0);
    flags[i] = kernel(lat[i]!, lon[i]!, kd, profiles[profileIdx[i]!]!, ramadan, out, 0);
    const b = i * SLOTS;
    for (let k = 0; k < SLOTS; k++) {
      const m = out[k]!;
      times[b + k] = m === m ? m : UNAVAILABLE;
    }
  }
  return { times, flags };
}
