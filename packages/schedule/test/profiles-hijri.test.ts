import { describe, expect, it } from 'vitest';
import {
  COUNTRY_PROFILE, ISO_COUNTRIES, PROFILE_INDEX, PROFILE_LIST, getProfile, hijriDate, isRamadan,
  isRamadanNight, profileIndexForCountry, ramadanNightMask,
} from '../src/index.ts';

describe('profiles', () => {
  it('stable index fits a Uint8 and ids are unique', () => {
    expect(PROFILE_LIST.length).toBeLessThanOrEqual(256);
    PROFILE_LIST.forEach((p, i) => expect(PROFILE_INDEX[p.id]).toBe(i));
    // Pin the first indices: changing them would corrupt stored batch inputs.
    expect(PROFILE_LIST.slice(0, 5).map((p) => p.id)).toEqual(['mwl', 'isna', 'egypt', 'umm-al-qura', 'karachi']);
  });

  it('corrected values from docs/04', () => {
    expect(getProfile('jakim').fajr).toBe(18);
    expect([getProfile('algeria').fajr, getProfile('algeria').isha]).toEqual([18, 17]);
    expect(getProfile('diyanet').asr).toBe(1);
    expect(getProfile('umm-al-qura').isha).toEqual({ minutes: 90, ramadanMinutes: 120 });
    expect(getProfile('tehran').maghrib).toBe(4.5);
    for (const id of ['mwl', 'isna', 'egypt', 'karachi', 'muis']) expect(getProfile(id).offsets?.dhuhr).toBe(1);
    expect(getProfile('karachi-hanafi').asr).toBe(2);
    expect(getProfile('moonsighting').seasonal).toBeTruthy();
    for (const p of PROFILE_LIST) expect(p.note).toMatch(/preset/i);
  });

  it('every country maps to a known profile', () => {
    expect(ISO_COUNTRIES.length).toBe(250); // 249 ISO 3166-1 + XK
    expect(new Set(ISO_COUNTRIES).size).toBe(ISO_COUNTRIES.length);
    for (const cc of ISO_COUNTRIES) expect(PROFILE_INDEX[COUNTRY_PROFILE[cc]!]).toBeDefined();
    const spot: Record<string, string> = {
      PK: 'karachi-hanafi', IN: 'karachi-hanafi', BD: 'karachi-hanafi', TR: 'diyanet', SA: 'umm-al-qura',
      AE: 'dubai', QA: 'qatar', KW: 'kuwait', US: 'isna', CA: 'isna', MY: 'jakim', SG: 'muis', ID: 'kemenag',
      EG: 'egypt', IR: 'tehran', MA: 'morocco', DZ: 'algeria', TN: 'tunisia', FR: 'uoif', RU: 'russia',
      GB: 'mwl-seventh', DE: 'mwl', SN: 'egypt',
    };
    for (const [cc, id] of Object.entries(spot)) expect(COUNTRY_PROFILE[cc]).toBe(id);
    expect(profileIndexForCountry('gb')).toBe(PROFILE_INDEX['mwl-seventh']);
    expect(profileIndexForCountry(undefined)).toBe(0);
  });
});

describe('hijri', () => {
  // Umm al-Qura: 1 Ramadan 1448 = 8 Feb 2027 (civil day).
  const first = Date.UTC(2027, 1, 8);
  const H = 3_600_000;

  it('Ramadan start by civil day and at approximate sunset', () => {
    expect(hijriDate(first + 12 * H, 0)).toEqual({ year: 1448, month: 9, day: 1 });
    expect(isRamadan(first - 12 * H, 0)).toBe(false); // 7 Feb noon
    expect(isRamadan(first - 5 * H, 0)).toBe(true); // 7 Feb 19:00 local: the first night has begun
    expect(isRamadanNight(first - 24 * H, 0)).toBe(true); // ʿIshāʾ on the eve of 1 Ramadan
    expect(isRamadanNight(first - 48 * H, 0)).toBe(false);
  });

  it('longitude shifts the local day change', () => {
    // 7 Feb 13:00 UTC: at lon +90 local solar time is 19:00 → Ramadan night has begun.
    expect(isRamadan(first - 11 * H, 90)).toBe(true);
    expect(isRamadan(first - 11 * H, 0)).toBe(false);
  });

  it('the eve of ʿĪd is not a Ramadan night', () => {
    let d = first;
    while (hijriDate(d + 12 * H, 0).month === 9) d += 24 * H; // d = 1 Shawwāl
    expect(isRamadanNight(d - 24 * H, 0)).toBe(false); // the evening before 1 Shawwāl
    expect(isRamadanNight(d - 48 * H, 0)).toBe(true);
  });

  it('mask helper', () => {
    expect(Array.from(ramadanNightMask([0, 0], first + 24 * H))).toEqual([1, 1]);
  });
});
