/**
 * Canonical prayer-time engine (CPU, float64).
 *
 * The astronomy is the adhan-js 4.4.x scheme (Meeus ch. 15: approximate
 * transit at 0h UT of the date, corrected with solar coordinates interpolated
 * from D-1/D/D+1) with two accuracy fixes in the default mode:
 *   1. the correction is iterated to convergence (adhan-js: one step), and
 *   2. ʿAṣr's noon shadow uses the declination at local transit (adhan-js:
 *      at 0h UT).
 * `compat: 'adhan-js'` (MODE_ADHAN) reproduces adhan-js exactly; the tests
 * use it to cross-check the shared machinery with matched parameters.
 *
 * One kernel (`kernel`) is shared by `computeDay` and the batch path, so the
 * two agree bit-for-bit by construction.
 */

import { DEG, RAD, daySolar, normalizeToScale, quadrantShiftAngle, unwindAngle, type DaySolar, type SolarPosition } from './solar.ts';
import { PROFILE_LIST, getProfile, type Profile, type Shafaq } from './profiles.ts';

/** Fajr was resolved by the high-latitude rule (unreachable angle, or bounded by the rule). */
export const HIGHLAT_FAJR = 1;
/** ʿIshāʾ was resolved by the high-latitude rule. */
export const HIGHLAT_ISHA = 2;
/**
 * The whole day was computed at the nearest latitude (48.5°, same hemisphere
 * and longitude): polar day/night, or a near-polar day (see NEAR_POLAR).
 * The point's panel should say "calculated by nearest latitude".
 */
export const POLAR = 4;
/**
 * Set together with POLAR when the Sun does rise and set locally but the day
 * degenerates (events out of order, typically ʿAṣr within minutes of transit
 * beside polar night), so the nearest-latitude day was used instead.
 */
export const NEAR_POLAR = 8;

/** Reference latitude for polar fallback and the start of the nearest-latitude search. */
export const NEAREST_LATITUDE = 48.5;

export interface DayTimes {
  /** Epoch milliseconds (whole minutes unless opts.unrounded), or NaN when not computable. */
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  /** Bitmask of HIGHLAT_FAJR | HIGHLAT_ISHA | POLAR | NEAR_POLAR. */
  flags: number;
}

export interface ComputeOptions {
  /** Apply Ramadan rules (Umm al-Qura +30 min ʿIshāʾ) for this local day. */
  ramadan?: boolean;
  /** Diagnostic only: skip the final rounding to whole minutes (used to measure sub-minute error). */
  unrounded?: boolean;
  /** Diagnostic only: reproduce adhan-js 4.4.x arithmetic exactly (see MODE_ADHAN). */
  compat?: 'adhan-js';
}

// ---------------------------------------------------------------------------
// Precomputed per-day solar constants

/** Solar coordinates at 0h UT of one date plus Meeus interpolation differences to its neighbours. */
interface SolarSet {
  sid: number; // apparent sidereal time at 0h UT
  ra2: number;
  raA: number;
  raB: number;
  raC: number;
  d2: number;
  dA: number;
  dB: number;
  dC: number;
  sinD2: number;
  cosD2: number;
}

function solarSet(p1: SolarPosition, p2: SolarPosition, p3: SolarPosition): SolarSet {
  const raA = unwindAngle(p2.rightAscension - p1.rightAscension);
  const raB = unwindAngle(p3.rightAscension - p2.rightAscension);
  const dA = p2.declination - p1.declination;
  const dB = p3.declination - p2.declination;
  return {
    sid: p2.apparentSiderealTime,
    ra2: p2.rightAscension,
    raA,
    raB,
    raC: raB - raA,
    d2: p2.declination,
    dA,
    dB,
    dC: dB - dA,
    sinD2: Math.sin(p2.declination * DEG),
    cosD2: Math.cos(p2.declination * DEG),
  };
}

export interface KernelDay {
  midnightMs: number;
  year: number;
  dayOfYear: number;
  leapYear: boolean;
  today: SolarSet;
  tomorrow: SolarSet;
}

const kdayCache = new Map<number, KernelDay>();

/** Kernel constants for the UTC calendar date containing `utcMs` (cached). */
export function kernelDay(utcMs: number): KernelDay {
  const ds: DaySolar = daySolar(utcMs);
  const hit = kdayCache.get(ds.midnightMs);
  if (hit) return hit;
  const kd: KernelDay = {
    midnightMs: ds.midnightMs,
    year: ds.year,
    dayOfYear: ds.dayOfYear,
    leapYear: ds.leapYear,
    today: solarSet(ds.prev, ds.cur, ds.next),
    tomorrow: solarSet(ds.cur, ds.next, ds.next2),
  };
  if (kdayCache.size > 4096) kdayCache.clear();
  kdayCache.set(ds.midnightMs, kd);
  return kd;
}

// ---------------------------------------------------------------------------
// Compiled profiles

const RULE_MIDDLE = 0;
const RULE_SEVENTH = 1;
const RULE_ANGLE = 2;
const RULE_NEAREST = 3;

export interface CompiledProfile {
  profile: Profile;
  fajrAngle: number; // altitude (negative)
  sinFajr: number;
  ishaIsInterval: boolean;
  ishaAngle: number;
  sinIsha: number;
  ishaMinutes: number;
  ishaRamadanMinutes: number;
  hasMaghribAngle: boolean;
  maghribAngle: number;
  sinMaghrib: number;
  shadow: number;
  /** Offsets in minutes, PRAYERS order. */
  off: Float64Array;
  roundUp: boolean;
  rule: number;
  fajrPortion: number;
  ishaPortion: number;
  /** -1 = not seasonal; else 0 general, 1 ahmer, 2 abyad. */
  seasonal: number;
}

const compiledCache = new WeakMap<Profile, CompiledProfile>();

export function compileProfile(p: Profile): CompiledProfile {
  const hit = compiledCache.get(p);
  if (hit) return hit;
  const ishaIsInterval = typeof p.isha !== 'number';
  const ishaDeg = typeof p.isha === 'number' ? p.isha : 0;
  const ishaMinutes = typeof p.isha === 'number' ? 0 : p.isha.minutes;
  const ishaRamadanMinutes = typeof p.isha === 'number' ? 0 : (p.isha.ramadanMinutes ?? p.isha.minutes);
  const o = p.offsets ?? {};
  const rule = { middle: RULE_MIDDLE, seventh: RULE_SEVENTH, angle: RULE_ANGLE, nearestLatitude: RULE_NEAREST }[p.highLat];
  const portions =
    rule === RULE_MIDDLE ? [1 / 2, 1 / 2] : rule === RULE_SEVENTH ? [1 / 7, 1 / 7] : [p.fajr / 60, ishaDeg / 60];
  const shafaqCode: Record<Shafaq, number> = { general: 0, ahmer: 1, abyad: 2 };
  const c: CompiledProfile = {
    profile: p,
    fajrAngle: -p.fajr,
    sinFajr: Math.sin(-p.fajr * DEG),
    ishaIsInterval,
    ishaAngle: -ishaDeg,
    sinIsha: Math.sin(-ishaDeg * DEG),
    ishaMinutes,
    ishaRamadanMinutes,
    hasMaghribAngle: p.maghrib !== undefined && p.maghrib > 0,
    maghribAngle: -(p.maghrib ?? 0),
    sinMaghrib: Math.sin(-(p.maghrib ?? 0) * DEG),
    shadow: p.asr,
    off: Float64Array.from([o.fajr ?? 0, o.sunrise ?? 0, o.dhuhr ?? 0, o.asr ?? 0, o.maghrib ?? 0, o.isha ?? 0]),
    roundUp: p.rounding === 'up',
    rule,
    fajrPortion: portions[0]!,
    ishaPortion: portions[1]!,
    seasonal: p.seasonal ? shafaqCode[p.seasonal.shafaq] : -1,
  };
  compiledCache.set(p, c);
  return c;
}

let compiledList: CompiledProfile[] | null = null;
/** Compiled PROFILE_LIST, by stable index. */
export function compiledProfiles(): CompiledProfile[] {
  if (!compiledList || compiledList.length !== PROFILE_LIST.length) compiledList = PROFILE_LIST.map(compileProfile);
  return compiledList;
}

// ---------------------------------------------------------------------------
// Astronomy primitives (hours are UT relative to 0h of the date)

const SUN_ALT = -50 / 60; // refraction + semi-diameter
const SIN_SUN_ALT = Math.sin(SUN_ALT * DEG);

/**
 * Approximate transit as a fraction of the UTC day. The dateline correction
 * (adhan-js 4.4.x) keeps the transit within half a day of 12h − lon/15, so the
 * "day" is the local solar day matching the UTC calendar date.
 */
function approxTransit(lon: number, s: SolarSet): number {
  const m0 = normalizeToScale((s.ra2 - lon - s.sid) / 360, 1);
  const expected = normalizeToScale((12 - lon / 15) / 24, 1);
  if (m0 - expected > 0.5) return m0 - 1;
  if (expected - m0 > 0.5) return m0 + 1;
  return m0;
}

/** Max Newton steps per event in the default mode. adhan-js takes exactly one (MODE_ADHAN). */
const MAX_ITER = 6;
/** Convergence threshold in days (≈ 0.09 s; the final step is far smaller). */
const EPS_DAY = 1e-6;
/** Hour-angle rate used by the correction step, radians per day (Meeus uses 360°). */
const TWO_PI = 2 * Math.PI;

function correctedTransit(m0: number, lon: number, s: SolarSet, iter: number): number {
  let m = m0;
  for (let i = 0; i < iter; i++) {
    const theta = unwindAngle(s.sid + 360.985647 * m);
    const a = unwindAngle(s.ra2 + (m / 2) * (s.raA + s.raB + m * s.raC));
    const dm = -quadrantShiftAngle(theta + lon - a) / 360;
    m += dm;
    if (Math.abs(dm) < EPS_DAY) break;
  }
  return m * 24;
}

// Derivative of sin(altitude) w.r.t. m (per day) from the last sinAltAt call.
let lastDeriv = 0;

/** sin(altitude) of the Sun at day-fraction m; also sets lastDeriv. */
function sinAltAt(m: number, sinLat: number, cosLat: number, lon: number, s: SolarSet): number {
  const theta = s.sid + 360.985647 * m;
  const a = s.ra2 + (m / 2) * (s.raA + s.raB + m * s.raC);
  // sin/cos of δ by 3rd-order expansion about δ(0h): |Δδ| < 0.6°, error < 1e-9.
  const e = (m / 2) * (s.dA + s.dB + m * s.dC) * DEG;
  const e2 = e * e;
  const ce = 1 - e2 / 2;
  const se = e - (e2 * e) / 6;
  const sd = s.sinD2 * ce + s.cosD2 * se;
  const cd = s.cosD2 * ce - s.sinD2 * se;
  const Hr = (theta + lon - a) * DEG;
  lastDeriv = -TWO_PI * cosLat * cd * Math.sin(Hr);
  return sinLat * sd + cosLat * cd * Math.cos(Hr);
}

/**
 * Bracketed solve on the half-branch between transit `mt` and the adjacent
 * lower culmination (after: [mt, mt+½]; before: [mt−½, mt]). Altitude is
 * monotonic there, so the root is unique and Newton-with-bisection is safe.
 * Existence is decided by the real altitude at transit and lower
 * culmination — the correct test in grazing cases, where the 0h-UT
 * declination can say the opposite.
 */
function bracketSolve(
  mt: number, sinH0: number, sinLat: number, cosLat: number, lon: number, s: SolarSet,
  after: boolean, guess: number,
): number {
  const fT = sinAltAt(mt, sinLat, cosLat, lon, s) - sinH0;
  const culm = after ? mt + 0.5 : mt - 0.5;
  const fC = sinAltAt(culm, sinLat, cosLat, lon, s) - sinH0;
  if (!(fT > 0 && fC < 0)) return NaN;
  let lo = after ? mt : culm;
  let hi = after ? culm : mt;
  let m = guess > lo && guess < hi ? guess : (lo + hi) / 2;
  for (let i = 0; i < 100; i++) {
    const f = sinAltAt(m, sinLat, cosLat, lon, s) - sinH0;
    if (after ? f > 0 : f < 0) lo = m;
    else hi = m;
    let next = m - f / lastDeriv;
    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    if (Math.abs(next - m) < EPS_DAY || hi - lo < EPS_DAY) return next * 24;
    m = next;
  }
  return m * 24;
}

/** |cos H0| above 1 by less than this is re-checked with the exact altitude (grazing). */
const GRAZE = 0.05;

/**
 * Time (hours) at which the Sun reaches altitude h0 before/after transit
 * (`mt` = transit as a day fraction). NaN when unreachable — detected,
 * never clamped.
 *
 *  - iter = 1 (MODE_ADHAN): Meeus' single correction from the 0h-UT hour
 *    angle, term for term as adhan-js. Note it can fail badly at grazing
 *    twilight (e.g. Oslo, 20 Aug, 17.5°: ʿIshāʾ before sunset).
 *  - otherwise: Newton on sin(altitude) from the same start; accepted only
 *    if it converges on the correct half-branch, else (and for grazing
 *    cases) the bracketed solver decides. Iterating matters where altitude
 *    changes slowly (ʿAṣr; high latitudes in winter), where one step can be
 *    minutes off.
 */
function altitudeTime(
  m0: number, mt: number, sinH0: number, h0: number, sinLat: number, cosLat: number,
  lon: number, s: SolarSet, after: boolean, iter: number,
): number {
  const cosH0 = (sinH0 - sinLat * s.sinD2) / (cosLat * s.cosD2);

  if (iter === 1) {
    if (!(cosH0 >= -1 && cosH0 <= 1)) return NaN;
    const H0 = Math.acos(cosH0) * RAD;
    const m = after ? m0 + H0 / 360 : m0 - H0 / 360;
    const theta = unwindAngle(s.sid + 360.985647 * m);
    const a = unwindAngle(s.ra2 + (m / 2) * (s.raA + s.raB + m * s.raC));
    const delta = s.d2 + (m / 2) * (s.dA + s.dB + m * s.dC);
    const Hr = (theta + lon - a) * DEG;
    const dr = delta * DEG;
    const cd = Math.cos(dr);
    const h = Math.asin(sinLat * Math.sin(dr) + cosLat * cd * Math.cos(Hr)) * RAD;
    return (m + (h - h0) / (360 * cd * cosLat * Math.sin(Hr))) * 24;
  }

  if (!(cosH0 > -1 - GRAZE && cosH0 < 1 + GRAZE)) return NaN; // far from reachable
  const grazing = !(cosH0 > -1 + GRAZE && cosH0 < 1 - GRAZE);
  const guess = cosH0 >= -1 && cosH0 <= 1 ? m0 + ((after ? 1 : -1) * Math.acos(cosH0)) / TWO_PI : NaN;
  if (!grazing) {
    let m = guess;
    for (let i = 0; i < MAX_ITER; i++) {
      const dm = -(sinAltAt(m, sinLat, cosLat, lon, s) - sinH0) / lastDeriv;
      m += dm;
      if (Math.abs(dm) < EPS_DAY) {
        if (after ? m > mt && m < mt + 0.5 : m > mt - 0.5 && m < mt) return m * 24;
        break;
      }
    }
  }
  return bracketSolve(mt, sinH0, sinLat, cosLat, lon, s, after, guess);
}

// Moonsighting Committee seasonal adjustment (port of adhan-js Astronomical.*)

function daysSinceSolstice(doy: number, leap: boolean, lat: number): number {
  const daysInYear = leap ? 366 : 365;
  if (lat >= 0) {
    let d = doy + 10;
    if (d >= daysInYear) d -= daysInYear;
    return d;
  }
  let d = doy - (leap ? 173 : 172);
  if (d < 0) d += daysInYear;
  return d;
}

function seasonalCurve(dyy: number, a: number, b: number, c: number, d: number): number {
  if (dyy < 91) return a + ((b - a) / 91) * dyy;
  if (dyy < 137) return b + ((c - b) / 46) * (dyy - 91);
  if (dyy < 183) return c + ((d - c) / 46) * (dyy - 137);
  if (dyy < 229) return d + ((c - d) / 46) * (dyy - 183);
  if (dyy < 275) return c + ((b - c) / 46) * (dyy - 229);
  return b + ((a - b) / 91) * (dyy - 275);
}

/** Minutes before sunrise (rounded to whole seconds, as adhan-js). */
function seasonalMorningHours(lat: number, doy: number, leap: boolean): number {
  const L = Math.abs(lat);
  const adj = seasonalCurve(
    daysSinceSolstice(doy, leap, lat),
    75 + (28.65 / 55) * L, 75 + (19.44 / 55) * L, 75 + (32.74 / 55) * L, 75 + (48.1 / 55) * L,
  );
  return Math.round(adj * 60) / 3600;
}

function seasonalEveningHours(lat: number, doy: number, leap: boolean, shafaq: number): number {
  const L = Math.abs(lat);
  let a: number, b: number, c: number, d: number;
  if (shafaq === 1) {
    a = 62 + (17.4 / 55) * L; b = 62 - (7.16 / 55) * L; c = 62 + (5.12 / 55) * L; d = 62 + (19.44 / 55) * L;
  } else if (shafaq === 2) {
    a = 75 + (25.6 / 55) * L; b = 75 + (7.16 / 55) * L; c = 75 + (36.84 / 55) * L; d = 75 + (81.84 / 55) * L;
  } else {
    a = 75 + (25.6 / 55) * L; b = 75 + (2.05 / 55) * L; c = 75 - (9.21 / 55) * L; d = 75 + (6.14 / 55) * L;
  }
  const adj = seasonalCurve(daysSinceSolstice(doy, leap, lat), a, b, c, d);
  return Math.round(adj * 60) / 3600;
}

/**
 * Nearest-latitude rule: the fraction of the night between sunset and the
 * twilight event (after = ʿIshāʾ) or between the event and sunrise (Fajr), at
 * the nearest latitude toward the equator (starting at 48.5°, 0.5° steps,
 * same hemisphere and longitude) where the twilight angle is reached.
 */
function nearestLatitudeFraction(
  lat: number, lon: number, kd: KernelDay, sinAlt: number, alt: number, after: boolean, iter: number,
): number {
  const sign = lat < 0 ? -1 : 1;
  // Transit does not depend on latitude.
  const m0 = approxTransit(lon, kd.today);
  const mt = correctedTransit(m0, lon, kd.today, iter) / 24;
  const tm0 = approxTransit(lon, kd.tomorrow);
  const tmt = correctedTransit(tm0, lon, kd.tomorrow, iter) / 24;
  for (let r = Math.min(NEAREST_LATITUDE, Math.abs(lat) - 0.5); r >= 0; r -= 0.5) {
    const la = sign * r * DEG;
    const sinLat = Math.sin(la);
    const cosLat = Math.cos(la);
    const ev = altitudeTime(m0, mt, sinAlt, alt, sinLat, cosLat, lon, kd.today, after, iter);
    if (ev !== ev) continue;
    const rise = altitudeTime(m0, mt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, kd.today, false, iter);
    const set = altitudeTime(m0, mt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, kd.today, true, iter);
    const trise = 24 + altitudeTime(tm0, tmt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, kd.tomorrow, false, iter);
    const night = trise - set;
    const f = after ? (ev - set) / night : (rise - ev) / night;
    if (f === f) return f;
  }
  return NaN;
}

function roundMinutes(min: number, up: boolean): number {
  // 'up' mirrors adhan-js: truncate to the minute and add one (an exact
  // whole-minute time therefore also moves up; measure-zero in practice).
  return up ? Math.floor(min) + 1 : Math.floor(min + 0.5);
}

// ---------------------------------------------------------------------------
// The kernel

/** Kernel mode bit: skip rounding (diagnostic). */
export const MODE_UNROUNDED = 1;
/**
 * Kernel mode bit: reproduce adhan-js 4.4.x exactly (one correction step per
 * event; ʿAṣr noon shadow from the 0h-UT declination). Used to cross-check
 * the shared machinery; the default mode is more accurate.
 */
export const MODE_ADHAN = 2;

/**
 * Compute one point. Writes six values (minutes relative to 0h UTC of the
 * date, already offset and rounded; NaN = unavailable) into out[o..o+5] in
 * PRAYERS order and returns the flags.
 */
export function kernel(
  lat: number, lon: number, kd: KernelDay, cp: CompiledProfile, ramadan: boolean,
  out: Float64Array, o: number, allowPolar = true, mode = 0,
): number {
  const iter = mode & MODE_ADHAN ? 1 : MAX_ITER;
  const unrounded = (mode & MODE_UNROUNDED) !== 0;
  const sinLat = Math.sin(lat * DEG);
  const cosLat = Math.cos(lat * DEG);
  const T = kd.today;
  const m0 = approxTransit(lon, T);
  const transit = correctedTransit(m0, lon, T, iter);
  const mt = transit / 24;
  const sunrise = altitudeTime(m0, mt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, T, false, iter);
  const sunset = altitudeTime(m0, mt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, T, true, iter);
  const tm0 = approxTransit(lon, kd.tomorrow);
  const tmt = correctedTransit(tm0, lon, kd.tomorrow, iter) / 24;
  const tomorrowSunrise = 24 + altitudeTime(tm0, tmt, SIN_SUN_ALT, SUN_ALT, sinLat, cosLat, lon, kd.tomorrow, false, iter);

  // ʿAṣr: shadow = factor × object + noon shadow. The noon shadow uses the
  // declination at local transit (adhan-js uses 0h UT, up to ~0.2° off near
  // the equinoxes, which moves ʿAṣr by up to ~1.5 min at mid-latitudes).
  const noonDec = mode & MODE_ADHAN ? T.d2 : T.d2 + (mt / 2) * (T.dA + T.dB + mt * T.dC);
  const asrAlt = Math.atan(1 / (cp.shadow + Math.tan(Math.abs(lat - noonDec) * DEG))) * RAD;
  const asr = altitudeTime(m0, mt, Math.sin(asrAlt * DEG), asrAlt, sinLat, cosLat, lon, T, true, iter);

  // Polar day/night (or an event the Sun cannot reach at all): recompute the
  // whole day at the nearest latitude, same hemisphere and longitude.
  if (sunrise !== sunrise || sunset !== sunset || tomorrowSunrise !== tomorrowSunrise || asr !== asr) {
    if (allowPolar && Math.abs(lat) > NEAREST_LATITUDE) {
      const f = kernel(lat < 0 ? -NEAREST_LATITUDE : NEAREST_LATITUDE, lon, kd, cp, ramadan, out, o, false, mode);
      return f | POLAR;
    }
    // Not resolvable (should not happen below 48.5°): report what exists.
  }

  const night = tomorrowSunrise - sunset;
  const absLat = Math.abs(lat);
  let flags = 0;

  // Fajr
  let fajr = altitudeTime(m0, mt, cp.sinFajr, cp.fajrAngle, sinLat, cosLat, lon, T, false, iter);
  if (cp.seasonal >= 0) {
    if (fajr !== fajr) flags |= HIGHLAT_FAJR;
    if (absLat >= 55) {
      fajr = sunrise - night / 7;
      flags |= HIGHLAT_FAJR;
    }
    const safe = sunrise - seasonalMorningHours(lat, kd.dayOfYear, kd.leapYear);
    if (fajr !== fajr || safe > fajr) fajr = safe;
  } else if (cp.rule === RULE_NEAREST) {
    if (fajr !== fajr) {
      fajr = sunrise - nearestLatitudeFraction(lat, lon, kd, cp.sinFajr, cp.fajrAngle, false, iter) * night;
      flags |= HIGHLAT_FAJR;
    }
  } else {
    const safe = sunrise - cp.fajrPortion * night;
    if (fajr !== fajr || safe > fajr) {
      fajr = safe;
      flags |= HIGHLAT_FAJR;
    }
  }

  // ʿIshāʾ
  let isha: number;
  if (cp.ishaIsInterval) {
    isha = sunset + (ramadan ? cp.ishaRamadanMinutes : cp.ishaMinutes) / 60;
  } else {
    isha = altitudeTime(m0, mt, cp.sinIsha, cp.ishaAngle, sinLat, cosLat, lon, T, true, iter);
    if (cp.seasonal >= 0) {
      if (isha !== isha) flags |= HIGHLAT_ISHA;
      if (absLat >= 55) {
        isha = sunset + night / 7;
        flags |= HIGHLAT_ISHA;
      }
      const safe = sunset + seasonalEveningHours(lat, kd.dayOfYear, kd.leapYear, cp.seasonal);
      if (isha !== isha || safe < isha) isha = safe;
    } else if (cp.rule === RULE_NEAREST) {
      if (isha !== isha) {
        isha = sunset + nearestLatitudeFraction(lat, lon, kd, cp.sinIsha, cp.ishaAngle, true, iter) * night;
        flags |= HIGHLAT_ISHA;
      }
    } else {
      const safe = sunset + cp.ishaPortion * night;
      if (isha !== isha || safe < isha) {
        isha = safe;
        flags |= HIGHLAT_ISHA;
      }
    }
  }

  // Maghrib: sunset, or the Maghrib angle when it falls between sunset and ʿIshāʾ.
  let maghrib = sunset;
  if (cp.hasMaghribAngle) {
    const m = altitudeTime(m0, mt, cp.sinMaghrib, cp.maghribAngle, sinLat, cosLat, lon, T, true, iter);
    if (sunset < m && isha > m) maghrib = m;
  }

  const off = cp.off;
  const up = cp.roundUp;
  const r0 = roundMinutes(fajr * 60 + off[0]!, up);
  const r1 = roundMinutes(sunrise * 60 + off[1]!, up);
  const r2 = roundMinutes(transit * 60 + off[2]!, up);
  const r3 = roundMinutes(asr * 60 + off[3]!, up);
  const r4 = roundMinutes(maghrib * 60 + off[4]!, up);
  const r5 = roundMinutes(isha * 60 + off[5]!, up);

  // Near-polar days (the Sun clears the horizon for only a short time, e.g.
  // |lat| >= ~66° beside polar night): the ʿAṣr construction degenerates and
  // the one-step correction can diverge, so the day comes out unordered.
  // Such a day cannot be shown; compute it at the nearest latitude instead.
  // (Not in MODE_ADHAN, which reproduces adhan-js, faults included.)
  if (!(r0 < r1 && r1 < r2 && r2 < r3 && r3 < r4 && r4 < r5) && allowPolar && absLat > NEAREST_LATITUDE && !(mode & MODE_ADHAN)) {
    const f = kernel(lat < 0 ? -NEAREST_LATITUDE : NEAREST_LATITUDE, lon, kd, cp, ramadan, out, o, false, mode);
    return f | POLAR | NEAR_POLAR;
  }

  if (unrounded) {
    out[o] = fajr * 60 + off[0]!;
    out[o + 1] = sunrise * 60 + off[1]!;
    out[o + 2] = transit * 60 + off[2]!;
    out[o + 3] = asr * 60 + off[3]!;
    out[o + 4] = maghrib * 60 + off[4]!;
    out[o + 5] = isha * 60 + off[5]!;
    return flags;
  }
  out[o] = r0;
  out[o + 1] = r1;
  out[o + 2] = r2;
  out[o + 3] = r3;
  out[o + 4] = r4;
  out[o + 5] = r5;
  return flags;
}

// ---------------------------------------------------------------------------
// Public single-point API

const scratch = new Float64Array(6);

function resolveProfile(profile: Profile | string | number): Profile {
  if (typeof profile === 'string') return getProfile(profile);
  if (typeof profile === 'number') {
    const p = PROFILE_LIST[profile];
    if (!p) throw new Error(`unknown profile index ${profile}`);
    return p;
  }
  return profile;
}

/**
 * Prayer times for the local solar day whose date equals the UTC calendar
 * date of `utcDateMidnightMs` (any instant within that UTC date works). For
 * lon = +170 Dhuhr falls near 00:40 UTC of that date; for lon = −170 near 23:20.
 */
export function computeDay(
  lat: number, lon: number, utcDateMidnightMs: number, profile: Profile | string | number,
  opts?: ComputeOptions,
): DayTimes {
  const kd = kernelDay(utcDateMidnightMs);
  const flags = kernel(lat, lon, kd, compileProfile(resolveProfile(profile)), !!opts?.ramadan, scratch, 0, true,
    (opts?.unrounded ? MODE_UNROUNDED : 0) | (opts?.compat === 'adhan-js' ? MODE_ADHAN : 0));
  const base = kd.midnightMs;
  const ms = (m: number) => (m === m ? base + m * 60_000 : NaN);
  return {
    fajr: ms(scratch[0]!),
    sunrise: ms(scratch[1]!),
    dhuhr: ms(scratch[2]!),
    asr: ms(scratch[3]!),
    maghrib: ms(scratch[4]!),
    isha: ms(scratch[5]!),
    flags,
  };
}
