/**
 * Hijri date / Ramadan test using the Umm al-Qura calendar from Intl
 * (`islamic-umalqura`, ICU tables for 1300–1600 AH).
 *
 * LIMITATIONS (by design, keep simple):
 *  - One calendar for everyone. Real practice differs by country (local
 *    sighting, Diyanet's calculated calendar, ...), and announced dates can
 *    differ from Umm al-Qura by a day. docs/04 requires a per-profile
 *    calendar basis; this function is the default until those exist.
 *  - The religious day begins at Maghrib. Here sunset is approximated as
 *    18:00 local mean solar time (UTC + lon/15 h), not the true sunset, so
 *    results within roughly an hour or two of sunset (more at high
 *    latitudes) may be on the wrong side of the day change.
 */

const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

const DAY_MS = 86_400_000;
const APPROX_SUNSET_HOUR = 18;

export interface HijriDate {
  year: number;
  month: number;
  day: number;
}

const cache = new Map<number, HijriDate>();

/** Umm al-Qura date for a civil day number (days since 1970-01-01). */
function hijriForCivilDay(dayNumber: number): HijriDate {
  const hit = cache.get(dayNumber);
  if (hit) return hit;
  const parts = fmt.formatToParts(new Date(dayNumber * DAY_MS + DAY_MS / 2));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const h: HijriDate = { year: get('year'), month: get('month'), day: get('day') };
  if (cache.size > 10_000) cache.clear();
  cache.set(dayNumber, h);
  return h;
}

/**
 * Hijri date at an instant for a place at longitude `lon`, with the day
 * changing at approximate local sunset (18:00 local solar time).
 */
export function hijriDate(dateUTC: Date | number, lon: number): HijriDate {
  const t = typeof dateUTC === 'number' ? dateUTC : dateUTC.getTime();
  const localSolar = t + (lon / 15) * 3_600_000;
  let day = Math.floor(localSolar / DAY_MS);
  const hour = (localSolar - day * DAY_MS) / 3_600_000;
  if (hour >= APPROX_SUNSET_HOUR) day += 1;
  return hijriForCivilDay(day);
}

/** Whether the instant falls in Ramadan (Umm al-Qura) at longitude `lon`. */
export function isRamadan(dateUTC: Date | number, lon: number): boolean {
  return hijriDate(dateUTC, lon).month === 9;
}

/**
 * Whether ʿIshāʾ of the local day `utcDateMidnightMs` (the evening of that
 * day) falls in a Ramadan night, evaluated at 20:00 local solar time. Use
 * this for the Umm al-Qura +30 min rule: it starts on the eve of 1 Ramadan
 * and stops on the eve of ʿĪd.
 */
export function isRamadanNight(utcDateMidnightMs: number, lon: number): boolean {
  const midnight = Math.floor(utcDateMidnightMs / DAY_MS) * DAY_MS;
  return isRamadan(midnight + (20 - lon / 15) * 3_600_000, lon);
}

/** Per-point Ramadan-night mask for computeDayBatch's opts.ramadan. */
export function ramadanNightMask(lon: ArrayLike<number>, utcDateMidnightMs: number): Uint8Array {
  const m = new Uint8Array(lon.length);
  for (let i = 0; i < lon.length; i++) m[i] = isRamadanNight(utcDateMidnightMs, lon[i]!) ? 1 : 0;
  return m;
}
