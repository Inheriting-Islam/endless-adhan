// Authority timetables: local → UTC conversion across DST, and the ingested files against known published values.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { localToUtcMs, tzOffsetMin, zoneDayMinutes, type AuthorityTimetable } from '../../../apps/web/src/timetables.ts';
import { computeDay } from '../src/engine.ts';

const DIR = path.resolve(import.meta.dirname, '../../../apps/web/public/data/timetables');
const load = (a: string): AuthorityTimetable | null =>
  fs.existsSync(path.join(DIR, `${a}.json`)) ? JSON.parse(fs.readFileSync(path.join(DIR, `${a}.json`), 'utf8')) : null;
const day = (iso: string) => Date.parse(iso + 'T00:00:00Z');
const hm = (h: number, m: number) => h * 60 + m;

describe('local → UTC conversion', () => {
  it('Europe/London across the March 2027 change (BST from 01:00 UTC, 28 Mar)', () => {
    expect(tzOffsetMin('Europe/London', Date.parse('2027-03-28T00:59:00Z'))).toBe(0);
    expect(tzOffsetMin('Europe/London', Date.parse('2027-03-28T01:00:00Z'))).toBe(60);
    expect(new Date(localToUtcMs(day('2027-03-27'), hm(4, 10), 'Europe/London')).toISOString()).toBe('2027-03-27T04:10:00.000Z');
    expect(new Date(localToUtcMs(day('2027-03-28'), hm(5, 9), 'Europe/London')).toISOString()).toBe('2027-03-28T04:09:00.000Z');
    expect(new Date(localToUtcMs(day('2027-03-28'), hm(0, 30), 'Europe/London')).toISOString()).toBe('2027-03-28T00:30:00.000Z');
  });
  it('Europe/London across the October 2027 change (GMT from 01:00 UTC, 31 Oct)', () => {
    expect(new Date(localToUtcMs(day('2027-10-30'), hm(18, 0), 'Europe/London')).toISOString()).toBe('2027-10-30T17:00:00.000Z');
    expect(new Date(localToUtcMs(day('2027-10-31'), hm(18, 0), 'Europe/London')).toISOString()).toBe('2027-10-31T18:00:00.000Z');
  });
  it('fixed-offset zones and after-midnight values', () => {
    expect(new Date(localToUtcMs(day('2026-12-31'), hm(6, 6), 'Asia/Kuala_Lumpur')).toISOString()).toBe('2026-12-30T22:06:00.000Z');
    expect(new Date(localToUtcMs(day('2026-11-01'), hm(24, 30), 'Asia/Singapore')).toISOString()).toBe('2026-11-01T16:30:00.000Z');
    expect(tzOffsetMin('Etc/UTC', Date.parse('2026-10-15T12:00:00Z'))).toBe(0);
  });
});

describe('ingested timetables', () => {
  const lupt = load('lupt');
  it.skipIf(!lupt)('LUPT: the BST change shifts UTC minutes by one hour, not the local times', () => {
    const z = lupt!.zones.findIndex((x) => x.id === 'LON');
    const sat = zoneDayMinutes(lupt!, z, day('2027-03-27'))!, sun = zoneDayMinutes(lupt!, z, day('2027-03-28'))!;
    // Published (londonsalahtimes.com LUPT-2027.xlsx): 27 Mar Fajr 04:10 GMT; 28 Mar Fajr 05:09 BST
    expect(sat[0]).toBe(hm(4, 10));
    expect(sun[0]).toBe(hm(5, 9) - 60);
    expect(Math.abs(sun[2]! - sat[2]!)).toBeLessThanOrEqual(1); // Dhuhr in UTC is continuous
  });

  const jakim = load('jakim');
  it.skipIf(!jakim)('JAKIM SGR01 on 31 Dec 2026 matches e-Solat (Subuh 06:06, Isyak 20:31) and our engine within 3 min', () => {
    const z = jakim!.zones.findIndex((x) => x.id === 'SGR01');
    const m = zoneDayMinutes(jakim!, z, day('2026-12-31'))!;
    expect(m[0]).toBe(hm(6, 6) - 480);
    expect(m[5]).toBe(hm(20, 31) - 480);
    // Same day convention as the engine: Shah Alam (SGR01), JAKIM profile
    const f = computeDay(3.0738, 101.5183, day('2026-12-31'), 'jakim');
    for (const [k, key] of [[0, 'fajr'], [2, 'dhuhr'], [4, 'maghrib']] as const) {
      expect(Math.abs(m[k]! - (f[key] - day('2026-12-31')) / 60_000)).toBeLessThanOrEqual(3);
    }
  });

  const habous = load('habous');
  it.skipIf(!habous)('Habous converts with the ministry\'s declared offset (GMT since 20 Sept 2026), not a possibly stale Africa/Casablanca', () => {
    expect(habous!.tz).toBe('Etc/UTC');
    const z = habous!.zones.findIndex((x) => x.name === 'الرباط');
    const m = zoneDayMinutes(habous!, z, day('2026-10-01'))!;
    expect(m[0]).toBe(hm(4, 53)); // Rabat, 1 Oct 2026: Fajr 04:53 (habous.gov.ma)
    expect(m[5]).toBe(hm(19, 30));
  });

  const muis = load('muis');
  it.skipIf(!muis)('MUIS covers Nov–Dec 2026 with ordered times', () => {
    for (const d of ['2026-11-01', '2026-12-31']) {
      const m = zoneDayMinutes(muis!, 0, day(d))!;
      expect(m).not.toBeNull();
      for (let k = 1; k < 6; k++) expect(m[k]!).toBeGreaterThan(m[k - 1]!);
    }
  });
});
