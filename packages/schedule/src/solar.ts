/**
 * Low-precision solar position (Meeus, "Astronomical Algorithms", ch. 25 and
 * ch. 15), computed in float64. This is the same algorithm adhan-js 4.4.x uses,
 * term for term, so the engine can be cross-checked against it.
 *
 * All angles are in degrees unless a name says otherwise.
 */

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

/** Wrap to [0, max). */
export function normalizeToScale(x: number, max: number): number {
  return x - max * Math.floor(x / max);
}

/** Wrap an angle to [0, 360). */
export function unwindAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}

/** Wrap an angle to [-180, 180]. */
export function quadrantShiftAngle(a: number): number {
  if (a >= -180 && a <= 180) return a;
  return a - 360 * Math.round(a / 360);
}

/** Julian day for a Gregorian calendar date (month 1..12) at `hours` UT. */
export function julianDay(year: number, month: number, day: number, hours = 0): number {
  const Y = month > 2 ? year : year - 1;
  const M = month > 2 ? month : month + 12;
  const D = day + hours / 24;
  const A = Math.trunc(Y / 100);
  const B = 2 - A + Math.trunc(A / 4);
  return Math.trunc(365.25 * (Y + 4716)) + Math.trunc(30.6001 * (M + 1)) + D + B - 1524.5;
}

/** Julian day for an instant given as epoch milliseconds (UTC). */
export function julianDayFromUtcMs(ms: number): number {
  return ms / 86_400_000 + 2440587.5;
}

/** Julian centuries since J2000.0. */
export function julianCentury(jd: number): number {
  return (jd - 2451545.0) / 36525;
}

export interface SolarPosition {
  /** Apparent declination of the Sun, degrees. */
  declination: number;
  /** Apparent right ascension, degrees in [0, 360). */
  rightAscension: number;
  /** Apparent sidereal time at Greenwich, degrees. */
  apparentSiderealTime: number;
  /** Equation of time, minutes (apparent solar time minus mean solar time). */
  equationOfTime: number;
}

/** Solar position at Julian day `jd` (Meeus low-precision). */
export function solarPosition(jd: number): SolarPosition {
  const T = julianCentury(jd);
  const T2 = T * T;

  const L0 = unwindAngle(280.4664567 + 36000.76983 * T + 0.0003032 * T2); // mean longitude
  const Lp = unwindAngle(218.3165 + 481267.8813 * T); // mean lunar longitude
  const Omega = unwindAngle(125.04452 - 1934.136261 * T + 0.0020708 * T2 + (T2 * T) / 450000);
  const M = unwindAngle(357.52911 + 35999.05029 * T - 0.0001537 * T2); // mean anomaly
  const Mr = M * DEG;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(Mr) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) +
    0.000289 * Math.sin(3 * Mr);
  const O = 125.04 - 1934.136 * T;
  const lambda = unwindAngle(L0 + C - 0.00569 - 0.00478 * Math.sin(O * DEG)) * DEG; // apparent longitude

  const JD = T * 36525 + 2451545.0;
  const theta0 = unwindAngle(
    280.46061837 + 360.98564736629 * (JD - 2451545) + 0.000387933 * T2 - (T2 * T) / 38710000,
  );
  const dPsi =
    (-17.2 / 3600) * Math.sin(Omega * DEG) -
    (1.32 / 3600) * Math.sin(2 * L0 * DEG) -
    (0.23 / 3600) * Math.sin(2 * Lp * DEG) +
    (0.21 / 3600) * Math.sin(2 * Omega * DEG);
  const dEps =
    (9.2 / 3600) * Math.cos(Omega * DEG) +
    (0.57 / 3600) * Math.cos(2 * L0 * DEG) +
    (0.1 / 3600) * Math.cos(2 * Lp * DEG) -
    (0.09 / 3600) * Math.cos(2 * Omega * DEG);
  const eps0 = 23.439291 - 0.013004167 * T - 0.0000001639 * T2 + 0.0000005036 * T2 * T;
  const epsApp = (eps0 + 0.00256 * Math.cos(O * DEG)) * DEG;

  const declination = Math.asin(Math.sin(epsApp) * Math.sin(lambda)) * RAD;
  const rightAscension = unwindAngle(
    Math.atan2(Math.cos(epsApp) * Math.sin(lambda), Math.cos(lambda)) * RAD,
  );
  const apparentSiderealTime = theta0 + (dPsi * 3600 * Math.cos((eps0 + dEps) * DEG)) / 3600;

  // Meeus eq. 28.1: E = L0 - 0.0057183° - α + Δψ·cos ε (degrees → minutes: ×4).
  const E = quadrantShiftAngle(L0 - 0.0057183 - rightAscension + dPsi * Math.cos(epsApp));
  return { declination, rightAscension, apparentSiderealTime, equationOfTime: E * 4 };
}

/**
 * Hour angle (degrees, >= 0) at which the Sun reaches `altitude` for an
 * observer at `latitude` with solar `declination`. Returns NaN when the Sun
 * never reaches that altitude that day (|cos H| > 1). It is never clamped:
 * callers must detect NaN and apply a high-latitude rule.
 */
export function hourAngleForAltitude(latitude: number, declination: number, altitude: number): number {
  const cosH =
    (Math.sin(altitude * DEG) - Math.sin(latitude * DEG) * Math.sin(declination * DEG)) /
    (Math.cos(latitude * DEG) * Math.cos(declination * DEG));
  if (!(cosH >= -1 && cosH <= 1)) return NaN;
  return Math.acos(cosH) * RAD;
}

/**
 * Precomputed solar constants for one UTC calendar date: the Sun at 0h UT on
 * D-1, D, D+1 and D+2 (D+2 is needed for "tomorrow's sunrise", which bounds
 * the night). Every point on Earth shares these, which is what makes the
 * batch path cheap.
 */
export interface DaySolar {
  /** Epoch ms of 0h UTC of the date. */
  midnightMs: number;
  year: number;
  /** 1..12 */
  month: number;
  day: number;
  /** Day of the year, 1..366. */
  dayOfYear: number;
  leapYear: boolean;
  /** Positions at 0h UT of D-1, D, D+1, D+2. */
  prev: SolarPosition;
  cur: SolarPosition;
  next: SolarPosition;
  next2: SolarPosition;
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

const daySolarCache = new Map<number, DaySolar>();

/**
 * Solar constants for the UTC calendar date containing `utcMs`. Cached (the
 * cache is small: one entry per distinct date requested).
 */
export function daySolar(utcMs: number): DaySolar {
  const midnightMs = Math.floor(utcMs / 86_400_000) * 86_400_000;
  const hit = daySolarCache.get(midnightMs);
  if (hit) return hit;
  const d = new Date(midnightMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const jd = julianDay(year, month, day, 0);
  const dayOfYear = Math.round((midnightMs - Date.UTC(year, 0, 1)) / 86_400_000) + 1;
  const ds: DaySolar = {
    midnightMs,
    year,
    month,
    day,
    dayOfYear,
    leapYear: isLeapYear(year),
    prev: solarPosition(jd - 1),
    cur: solarPosition(jd),
    next: solarPosition(jd + 1),
    next2: solarPosition(jd + 2),
  };
  if (daySolarCache.size > 4096) daySolarCache.clear();
  daySolarCache.set(midnightMs, ds);
  return ds;
}
