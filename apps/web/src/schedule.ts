// One schedule function for every display (card, countdown, wall screen, share), with the same rules the
// worker uses (Ramadan, profile, flags), so the globe and the panels can never disagree. (Codex review #1, #2, #6)
import { computeDay, POLAR, HIGHLAT_FAJR, HIGHLAT_ISHA, NEAREST_LATITUDE, type DayTimes } from '@schedule/engine.ts';
import { isRamadanNight } from '@schedule/hijri.ts';
import type { Profile } from '@schedule/profiles.ts';

const DAY = 86_400_000;
export const EVENT_NAMES = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export function dayTimes(lat: number, lon: number, solarDayMs: number, prof: Profile): DayTimes {
  return computeDay(lat, lon, solarDayMs, prof, { ramadan: isRamadanNight(solarDayMs, lon) });
}

export interface Ev { name: EventName; ms: number; day: number; flags: number }

/** All events of the solar days around `ms`, sorted by absolute time. */
export function eventsAround(lat: number, lon: number, prof: Profile, ms: number, before = 1, after = 1): Ev[] {
  const d0 = Math.floor(ms / DAY) * DAY;
  const out: Ev[] = [];
  for (let d = -before; d <= after; d++) {
    const t = dayTimes(lat, lon, d0 + d * DAY, prof);
    [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].forEach((v, k) => {
      if (Number.isFinite(v)) out.push({ name: EVENT_NAMES[k]!, ms: v, day: d0 + d * DAY, flags: t.flags });
    });
  }
  return out.sort((a, b) => a.ms - b.ms);
}

/** First prayer (not sunrise) after `ms`. */
export function nextPrayer(lat: number, lon: number, prof: Profile, ms: number) {
  return eventsAround(lat, lon, prof, ms, 1, 2).find((e) => e.name !== 'Sunrise' && e.ms > ms) ?? null;
}

/** Latest prayer (not sunrise) that began at or before `ms` within `withinMin` minutes. */
export function prayerJustBegan(lat: number, lon: number, prof: Profile, ms: number, withinMin = 20) {
  const evs = eventsAround(lat, lon, prof, ms, 1, 0).filter((e) => e.name !== 'Sunrise' && e.ms <= ms);
  const e = evs[evs.length - 1];
  return e && ms - e.ms <= withinMin * 60000 ? e : null;
}

/** Local civil date string (YYYY-MM-DD) of `ms` in `tz`. */
export function localDate(ms: number, tz: string) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms); }
  catch { return new Date(ms).toISOString().slice(0, 10); }
}

/**
 * The timetable for the masjid's LOCAL civil date containing `ms`: the solar day whose Dhuhr falls on that
 * local date (handles UTC rollover and dateline zones like Samoa).
 */
export function localDayTimetable(lat: number, lon: number, prof: Profile, ms: number, tz: string) {
  const want = localDate(ms, tz);
  const d0 = Math.floor(ms / DAY) * DAY;
  for (const d of [0, -1, 1, -2, 2]) {
    const t = dayTimes(lat, lon, d0 + d * DAY, prof);
    if (Number.isFinite(t.dhuhr) && localDate(t.dhuhr, tz) === want) return { times: t, date: want };
  }
  return { times: dayTimes(lat, lon, d0, prof), date: want };
}

/** Plain-language qualification of how a day was calculated, or '' when ordinary. */
export function calcNote(flags: number) {
  if (flags & POLAR) return `The sun doesn’t rise or set normally here today, so all times are taken from latitude ${NEAREST_LATITUDE}° (nearest-latitude rule).`;
  const f = flags & HIGHLAT_FAJR, i = flags & HIGHLAT_ISHA;
  if (f || i) return `High-latitude rule applied to ${f && i ? 'Fajr and Isha' : f ? 'Fajr' : 'Isha'} (twilight doesn’t reach the method’s angle).`;
  return '';
}
