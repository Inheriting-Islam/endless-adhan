/** Deterministic test fixtures shared by the test files. */

import * as adhan from 'adhan';
import { julianDayFromUtcMs, solarPosition, type Profile } from '../src/index.ts';

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface City {
  name: string;
  lat: number;
  lon: number;
}

const NAMED: City[] = [
  { name: 'Makkah', lat: 21.4225, lon: 39.8262 },
  { name: 'Madinah', lat: 24.4672, lon: 39.6111 },
  { name: 'Istanbul', lat: 41.0082, lon: 28.9784 },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Dakar', lat: 14.7167, lon: -17.4677 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Oslo', lat: 59.9139, lon: 10.7522 },
  { name: 'Toronto', lat: 43.6532, lon: -79.3832 },
  { name: 'Cape Town', lat: -33.9249, lon: 18.4241 },
  { name: 'Kuala Lumpur', lat: 3.139, lon: 101.6869 },
  { name: 'Casablanca', lat: 33.5731, lon: -7.5898 },
  { name: 'Tetouan', lat: 35.57, lon: -5.37 },
  { name: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { name: 'Karachi', lat: 24.8607, lon: 67.0011 },
  { name: 'Dhaka', lat: 23.8103, lon: 90.4125 },
  { name: 'Tehran', lat: 35.6892, lon: 51.389 },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { name: 'Doha', lat: 25.2854, lon: 51.531 },
  { name: 'Kuwait City', lat: 29.3759, lon: 47.9774 },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
  { name: 'Ushuaia', lat: -54.8019, lon: -68.303 },
  { name: 'Auckland', lat: -36.8485, lon: 174.7633 },
  { name: 'Suva', lat: -18.1248, lon: 178.4501 },
  { name: 'Apia', lat: -13.8333, lon: -171.75 },
  { name: 'Honolulu', lat: 21.3069, lon: -157.8583 },
  { name: 'Helsinki (60.0)', lat: 60.0, lon: 24.9384 }, // capped at the 60° test band
  { name: 'Moscow', lat: 55.7558, lon: 37.6173 },
  { name: 'Edmonton', lat: 53.5461, lon: -113.4938 },
  { name: 'Quito', lat: -0.1807, lon: -78.4678 },
  { name: 'Lagos', lat: 6.5244, lon: 3.3792 },
];

/** 300 cities: the named list plus a deterministic spread over latitudes −54.9..60 and all longitudes. */
export function testCities(count = 300): City[] {
  const out = [...NAMED];
  const r = rng(20270101);
  let i = 0;
  while (out.length < count) {
    // Stratified latitude so every band is represented, random longitude.
    const k = i++;
    const lat = -54.9 + ((k + r()) / (count - NAMED.length)) * (60 - -54.9);
    const lon = -180 + r() * 360;
    out.push({ name: `gen${k}`, lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4 });
  }
  return out;
}

/** 24 dates across 2027 (5th and 20th of each month), with solstices and equinoxes substituted in. */
export function testDates(): number[] {
  const out: number[] = [];
  for (let m = 0; m < 12; m++) {
    out.push(Date.UTC(2027, m, 5));
    let d = 20;
    if (m === 5) d = 21; // June solstice 2027-06-21
    if (m === 8) d = 23; // September equinox 2027-09-23
    if (m === 11) d = 22; // December solstice 2027-12-22
    out.push(Date.UTC(2027, m, d)); // March equinox 2027-03-20
  }
  return out;
}

const ADHAN_PRESET: Record<string, () => adhan.CalculationParameters> = {
  mwl: adhan.CalculationMethod.MuslimWorldLeague,
  isna: adhan.CalculationMethod.NorthAmerica,
  egypt: adhan.CalculationMethod.Egyptian,
  'umm-al-qura': adhan.CalculationMethod.UmmAlQura,
  karachi: adhan.CalculationMethod.Karachi,
  tehran: adhan.CalculationMethod.Tehran,
  dubai: adhan.CalculationMethod.Dubai,
  kuwait: adhan.CalculationMethod.Kuwait,
  qatar: adhan.CalculationMethod.Qatar,
  muis: adhan.CalculationMethod.Singapore,
  diyanet: adhan.CalculationMethod.Turkey,
  moonsighting: adhan.CalculationMethod.MoonsightingCommittee,
};

/** The adhan-js preset a profile is derived from, if any (variants share their parent's preset). */
export function adhanPresetName(p: Profile): string | null {
  const base = p.id.replace(/-hanafi$/, '').replace(/^mwl-seventh$/, 'mwl');
  return base in ADHAN_PRESET ? base : null;
}

const HL: Record<string, string | null> = {
  middle: adhan.HighLatitudeRule.MiddleOfTheNight,
  seventh: adhan.HighLatitudeRule.SeventhOfTheNight,
  angle: adhan.HighLatitudeRule.TwilightAngle,
  nearestLatitude: null,
};

/**
 * adhan-js parameters matched to a profile. When adhan-js has the preset,
 * the preset object itself is used (so our preset VALUES are tested too);
 * otherwise an 'Other' method is configured from the profile fields.
 */
export function adhanParamsFor(p: Profile, ramadan = false, unrounded = false): adhan.CalculationParameters | null {
  const rule = HL[p.highLat];
  if (rule === null) return null; // nearestLatitude has no adhan-js equivalent
  const presetName = adhanPresetName(p);
  let params: adhan.CalculationParameters;
  if (presetName) {
    params = ADHAN_PRESET[presetName]!();
  } else {
    if (p.seasonal) return null;
    const isInterval = typeof p.isha !== 'number';
    params = new adhan.CalculationParameters(
      'Other',
      p.fajr,
      isInterval ? 0 : (p.isha as number),
      isInterval ? (p.isha as { minutes: number }).minutes : 0,
      p.maghrib ?? 0,
    );
    const o = p.offsets ?? {};
    params.methodAdjustments = {
      fajr: o.fajr ?? 0, sunrise: o.sunrise ?? 0, dhuhr: o.dhuhr ?? 0,
      asr: o.asr ?? 0, maghrib: o.maghrib ?? 0, isha: o.isha ?? 0,
    };
    params.rounding = p.rounding === 'up' ? adhan.Rounding.Up : adhan.Rounding.Nearest;
  }
  params.madhab = p.asr === 2 ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  params.highLatitudeRule = rule as typeof params.highLatitudeRule;
  if (ramadan && typeof p.isha !== 'number' && p.isha.ramadanMinutes !== undefined) {
    params.adjustments.isha = p.isha.ramadanMinutes - p.isha.minutes;
  }
  if (unrounded) params.rounding = adhan.Rounding.None;
  return params;
}

/** adhan-js times (epoch ms) for the UTC calendar date of `utcMidnight`. */
export function adhanTimes(lat: number, lon: number, utcMidnight: number, params: adhan.CalculationParameters): number[] {
  const d = new Date(utcMidnight);
  // adhan-js reads LOCAL date components; build a local date with the UTC components.
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const pt = new adhan.PrayerTimes(new adhan.Coordinates(lat, lon), local, params);
  return [pt.fajr, pt.sunrise, pt.dhuhr, pt.asr, pt.maghrib, pt.isha].map((x) => x.getTime());
}

// ---------------------------------------------------------------------------
// Independent "truth" by brute force: exact (unrounded, uninterpolated)
// Meeus solar position at every sampled instant, scanned along the half-branch
// from transit to the lower culmination, then bisected. No Newton, no
// interpolation, no 0h-UT shortcuts: it shares only solarPosition() with the
// engine.


const RADS = Math.PI / 180;

export function altitudeAt(lat: number, lon: number, ms: number): number {
  const p = solarPosition(julianDayFromUtcMs(ms));
  const H = (p.apparentSiderealTime + lon - p.rightAscension) * RADS;
  return Math.asin(
    Math.sin(lat * RADS) * Math.sin(p.declination * RADS) + Math.cos(lat * RADS) * Math.cos(p.declination * RADS) * Math.cos(H),
  ) / RADS;
}

/**
 * First instant after (after=true) or before (after=false) `transitMs`, within
 * half a day, at which the Sun crosses `target` degrees. NaN if it never does.
 */
export function scanCrossing(lat: number, lon: number, transitMs: number, target: number, after: boolean, stepMs = 120_000): number {
  const dir = after ? 1 : -1;
  let prev = transitMs;
  let prevAbove = altitudeAt(lat, lon, prev) > target;
  if (!prevAbove) return NaN;
  for (let s = stepMs; s <= 12 * 3_600_000; s += stepMs) {
    const t = transitMs + dir * s;
    const above = altitudeAt(lat, lon, t) > target;
    if (!above) {
      let inside = prev, outside = t;
      for (let i = 0; i < 50; i++) {
        const mid = (inside + outside) / 2;
        if (altitudeAt(lat, lon, mid) > target) inside = mid;
        else outside = mid;
      }
      return (inside + outside) / 2;
    }
    prev = t;
    prevAbove = above;
  }
  return NaN;
}

/** Solar transit near `guessMs` by bisection on the hour angle (exact positions). */
export function scanTransit(lon: number, guessMs: number): number {
  const ha = (ms: number) => {
    const p = solarPosition(julianDayFromUtcMs(ms));
    let h = (p.apparentSiderealTime + lon - p.rightAscension) % 360;
    if (h > 180) h -= 360;
    if (h < -180) h += 360;
    return h;
  };
  let lo = guessMs - 1_800_000, hi = guessMs + 1_800_000;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (ha(mid) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** ʿAṣr target altitude from the declination at transit (noon shadow + factor × object). */
export function asrTarget(lat: number, transitMs: number, factor: number): number {
  const dec = solarPosition(julianDayFromUtcMs(transitMs)).declination;
  return Math.atan(1 / (factor + Math.tan(Math.abs(lat - dec) * RADS))) / RADS;
}
