import { describe, expect, it } from 'vitest';
import {
  HIGHLAT_FAJR, HIGHLAT_ISHA, NEAREST_LATITUDE, POLAR, PROFILE_LIST, computeDay, getProfile,
  hourAngleForAltitude, julianDay, julianDayFromUtcMs, solarPosition, type DayTimes, type Profile,
} from '../src/index.ts';

const DAY = 86_400_000;
const order = (t: DayTimes) => [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha];
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16);

function expectOrdered(t: DayTimes, label: string) {
  const v = order(t);
  let ok = v.every((x) => Number.isFinite(x));
  for (let k = 1; k < 6; k++) ok &&= v[k]! > v[k - 1]!;
  // expect() only on failure: the sweep calls this ~200k times.
  if (!ok) expect.fail(`${label}: not finite and strictly ordered: ${v.map(iso).join(' ')}`);
}

describe('solar', () => {
  it('julian day matches Meeus examples', () => {
    expect(julianDay(2000, 1, 1, 12)).toBe(2451545.0);
    expect(julianDay(1957, 10, 4.81)).toBeCloseTo(2436116.31, 6); // Meeus ex. 7.a
    expect(julianDayFromUtcMs(Date.UTC(2000, 0, 1, 12))).toBe(2451545.0);
  });

  it('declination and equation of time are sane (Meeus ex. 25.a / 28.b)', () => {
    // 1992 Oct 13.0 TD: δ = −7.78507°; EoT on 1992 Oct 13 ≈ +13.71 min
    const p = solarPosition(2448908.5);
    expect(p.declination).toBeCloseTo(-7.785, 2);
    expect(p.equationOfTime).toBeCloseTo(13.71, 0);
  });

  it('hour angle is NaN (not clamped) when the altitude is unreachable', () => {
    expect(hourAngleForAltitude(60, 23.44, -18)).toBeNaN();
    expect(hourAngleForAltitude(0, 0, -0.833)).toBeCloseTo(90.83, 1);
  });
});

describe('high latitude', () => {
  const places = [
    { name: 'Oslo', lat: 59.9139, lon: 10.7522 },
    { name: 'Stockholm', lat: 59.3293, lon: 18.0686 },
    { name: 'Reykjavik', lat: 64.1466, lon: -21.9426 },
    { name: 'Tromsø', lat: 69.6492, lon: 18.9553 },
  ];
  const june = Date.UTC(2027, 5, 21);
  const dec = Date.UTC(2027, 11, 22);

  for (const pl of places) {
    for (const [label, d] of [['June', june], ['December', dec]] as const) {
      it(`${pl.name} ${label}: no NaN, ordered, POLAR only at Tromsø`, () => {
        for (const p of PROFILE_LIST) {
          const t = computeDay(pl.lat, pl.lon, d, p);
          expectOrdered(t, `${pl.name} ${label} ${p.id}`);
          expect(!!(t.flags & POLAR), `${pl.name} ${label} ${p.id} POLAR`).toBe(pl.name === 'Tromsø');
        }
      });
    }
  }

  it('Tromsø midsummer and midwinter fall back to 48.5° same longitude', () => {
    for (const d of [june, dec]) {
      for (const p of PROFILE_LIST) {
        const t = computeDay(69.6492, 18.9553, d, p);
        const ref = computeDay(NEAREST_LATITUDE, 18.9553, d, p);
        expect(order(t)).toEqual(order(ref));
        expect(t.flags).toBe(ref.flags | POLAR);
      }
    }
    const s = computeDay(-75, 0, june, 'mwl'); // Antarctic midwinter
    expect(s.flags & POLAR).toBeTruthy();
    expect(order(s)).toEqual(order(computeDay(-NEAREST_LATITUDE, 0, june, 'mwl')));
  });

  it('Oslo June: twilight unreachable at 18° is flagged and resolved', () => {
    const t = computeDay(59.9139, 10.7522, june, 'mwl');
    expect(t.flags & HIGHLAT_FAJR).toBeTruthy();
    expect(t.flags & HIGHLAT_ISHA).toBeTruthy();
    expect(t.flags & POLAR).toBe(0);
  });

  it('sweep 40..72°N/S, every 3rd day of 2027, all profiles: no NaN and ordered', () => {
    let checked = 0;
    for (let lat = 40; lat <= 72; lat += 1) {
      for (const sign of [1, -1]) {
        for (let day = 0; day < 365; day += 3) {
          const d = Date.UTC(2027, 0, 1) + day * DAY;
          for (const p of PROFILE_LIST) {
            expectOrdered(computeDay(sign * lat, 7.5, d, p), `${sign * lat} day ${day} ${p.id}`);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100_000);
  }, 60_000);

  it('nearestLatitude rule: only when unreachable; uses the nearest latitude where twilight exists', () => {
    const base = getProfile('mwl');
    const nl: Profile = { ...base, id: 'test-nl', highLat: 'nearestLatitude' };
    // Reachable: identical to the plain angle result (mid-latitude, middle rule never binds there).
    const a = computeDay(40, 0, june, nl);
    const b = computeDay(40, 0, june, base);
    expect(order(a)).toEqual(order(b));
    expect(a.flags).toBe(0);
    // Unreachable at 55°N in June: flagged, finite, ordered, Fajr after ʿIshāʾ.
    const t = computeDay(55, 0, june, nl);
    expect(t.flags & (HIGHLAT_FAJR | HIGHLAT_ISHA)).toBe(HIGHLAT_FAJR | HIGHLAT_ISHA);
    expectOrdered(t, 'nl 55N');
    // 20° Fajr is unreachable even at 48.5° in June: the search must keep stepping toward the equator.
    const k: Profile = { ...getProfile('kemenag'), id: 'test-nl-20', highLat: 'nearestLatitude' };
    expectOrdered(computeDay(52, 13.4, june, k), 'nl 20° Berlin');
  });

  it('Umm al-Qura Ramadan adds 30 minutes to ʿIshāʾ only', () => {
    const d = Date.UTC(2027, 1, 15);
    const n = computeDay(21.4225, 39.8262, d, 'umm-al-qura');
    const r = computeDay(21.4225, 39.8262, d, 'umm-al-qura', { ramadan: true });
    expect(r.isha - n.isha).toBe(30 * 60_000);
    expect([r.fajr, r.dhuhr, r.maghrib]).toEqual([n.fajr, n.dhuhr, n.maghrib]);
  });
});

describe('dateline and local solar day', () => {
  const dates = [Date.UTC(2027, 0, 1), Date.UTC(2027, 1, 11), Date.UTC(2027, 5, 21), Date.UTC(2027, 10, 3), Date.UTC(2027, 11, 31)];
  for (const lon of [179.9, -179.9, 170, -170, 0, 90, -90]) {
    it(`lon ${lon}: Dhuhr within 20 min of 12h − lon/15 of the requested UTC date`, () => {
      for (const d of dates) {
        for (const lat of [-40, -10, 0, 15, 35, 55]) {
          const t = computeDay(lat, lon, d, 'mwl');
          const expected = d + (12 - lon / 15) * 3_600_000;
          expect(Math.abs(t.dhuhr - expected) / 60_000, `${lat},${lon} ${iso(d)} dhuhr ${iso(t.dhuhr)}`).toBeLessThan(20);
          expectOrdered(t, `${lat},${lon}`);
        }
      }
    });
  }

  it('lon +170 Dhuhr is near 00:40 UTC and lon −170 near 23:20 UTC of the date', () => {
    const d = Date.UTC(2027, 3, 15); // EoT ≈ 0 mid-April
    const e = computeDay(0, 170, d, 'mwl').dhuhr - d;
    const w = computeDay(0, -170, d, 'mwl').dhuhr - d;
    expect(Math.abs(e / 60_000 - 41)).toBeLessThan(3);
    expect(Math.abs(w / 60_000 - (23 * 60 + 21))).toBeLessThan(3);
  });

  it('any instant within the UTC date selects the same day', () => {
    const d = Date.UTC(2027, 6, 4);
    expect(computeDay(33, -7, d + 17 * 3_600_000, 'morocco')).toEqual(computeDay(33, -7, d, 'morocco'));
  });
});
