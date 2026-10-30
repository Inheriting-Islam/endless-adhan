# 04 · Prayer times

The whole product depends on these being right. This document is the specification.

## Definitions

All times come from the sun's position for a given latitude φ, longitude λ, date, and elevation h.

| Prayer | Definition (default) |
|---|---|
| **Fajr** | Sun at −α_F below the horizon in the morning (α_F depends on method) |
| **Sunrise** | Sun's upper limb at the horizon, with refraction (−0.833°), plus a dip correction for elevation only when the method uses it |
| **Dhuhr** | Solar transit (true midday) plus a small safety offset (method-dependent, typically 1–3 min) |
| **ʿAṣr** | When an object's shadow equals its noon shadow plus 1× its height (majority: Mālikī, Shāfiʿī, Ḥanbalī) or 2× (Ḥanafī) |
| **Maghrib** | Sunset (as sunrise, evening side), plus a method offset if any |
| **ʿIshāʾ** | Sun at −α_I in the evening, *or* a fixed interval after Maghrib (Umm al-Qura: 90 min, 120 min in Ramadan) |

The solar formulas are the standard ones (declination and equation of time from the low-precision solar position algorithm, accurate to well under a minute for these purposes). **[verify that the chosen solar algorithm stays < 30 s error vs. NOAA/JPL for 1900–2100]**

## Methods

Each masjid gets a method from its country, unless a claimed masjid sets its own. Visitors can override the method for their own view.

| Method | Fajr | ʿIshāʾ | Notes |
|---|---|---|---|
| Muslim World League (MWL) | 18° | 17° | Default fallback |
| Islamic Society of North America (ISNA) | 15° | 15° | US, Canada |
| Egyptian General Authority of Survey | 19.5° | 17.5° | Egypt and parts of Africa |
| Umm al-Qura (Makkah) | 18.5° | 90 min after Maghrib (120 in Ramadan) | Saudi Arabia |
| University of Islamic Sciences, Karachi | 18° | 18° | Pakistan, India, Bangladesh, Afghanistan |
| Institute of Geophysics, Tehran | 17.7° | 14°, Maghrib at 4.5° | Iran; Shīʿa Maghrib definition |
| Gulf region | 19.5° | 90 min | Gulf states other than KSA |
| Kuwait | 18° | 17.5° | |
| Qatar | 18° | 90 min | |
| Majlis Ugama Islam Singapura / JAKIM / KEMENAG | 20° | 18° | Singapore, Malaysia, Indonesia |
| Diyanet (Türkiye) | 18° | 17° | Plus Diyanet's own offsets **[verify]** |
| Union des Organisations Islamiques de France | 12° | 12° | France |
| Spiritual Administration of Muslims of Russia | 16° | 15° | |
| Morocco (Ministry of Habous) | 19° | 17° | **[verify]** |
| Tunisia, Algeria | 18° | 18° | **[verify]** |
| Moonsighting Committee Worldwide | 18° | 18° with seasonal adjustment | Used by many UK/North American masjids |

**[verify every angle and offset in this table against each authority's current published method and a widely used library (adhan-js / PrayTimes / AlAdhan); flag any where the national authority publishes timetables rather than a formula]**

The country → method table lives in `packages/prayer/methods.json` and records, for each country, the source it was taken from and the date it was checked.

### Where a country publishes official timetables

Some authorities (e.g. Diyanet, Morocco's Habous ministry, JAKIM) publish city timetables that include local adjustments a formula won't reproduce. For those countries:
- The formula still drives the globe (it must, for every point).
- Our test suite compares the formula against the official timetable for that country's major cities and records the error.
- If the error is regularly more than 2 minutes, we add a per-country (or per-region) offset table, and the explain panel says so.

## ʿAṣr school

- Default per country from the predominant madhhab (Ḥanafī for Türkiye, South Asia, Central Asia, Balkans; majority elsewhere). **[verify the per-country table]**
- Claimed masjids set their own.
- The explain layer shows both and says the difference is a valid scholarly difference.

## High latitudes

Above about 48°, the twilight angles for Fajr and ʿIshāʾ may never be reached in summer. Above the polar circles the sun may not rise or set at all.

Per country/method, one rule applies:

| Rule | How it works |
|---|---|
| **Middle of the night** | Fajr no earlier than the night's midpoint; ʿIshāʾ no later |
| **Seventh of the night** | Night split in seven; Fajr no earlier than the last seventh begins, ʿIshāʾ no later than the first seventh ends |
| **Twilight angle** (default) | Night portion = angle/60 of the night |
| **Nearest latitude (aqrab al-bilād)** | Use the times from 48° (or a set latitude) on the same meridian |
| **Nearest day** | Use the times from the last day the angles were reachable |

Where the sun doesn't set or rise at all (polar day/night), use the nearest-latitude rule for all five times and mark those masjids "calculated by nearest latitude" in the panel.

Defaults: the UK uses the Moonsighting Committee approach or the angle-based rule; the Nordic countries use nearest latitude **[verify what major Nordic and UK masjid bodies actually use]**.

## Elevation

Ignored by default (most authorities ignore it). Optional per claimed masjid.

## The "calling now" window

A masjid is **calling** from its adhān time T to T + 4 minutes. It is **recently called** until T + 20 minutes, then **ember** until the next prayer. These windows are display choices and are stated on the page.

## Jumuʿah

On Fridays the Dhuhr adhān is shown as Jumuʿah. Many masjids call the first adhān for Jumuʿah earlier than calculated Dhuhr; claimed masjids can set their own Jumuʿah time. Unclaimed masjids use calculated Dhuhr, labelled as such.

## Gap analysis (the honesty test)

Before launch, compute for every minute of a full year: how many masjids in our dataset are in the "calling" state. Publish:
- the minimum count across the year, and when it occurs,
- whether there is any minute with zero.

The copy in the opening ("Right now, somewhere on Earth, the adhān is being called") ships only if the minimum is above zero. If there are gaps, the copy changes to say what's true. This is cheap with the GPU engine and is part of CI.

## Testing

1. **Unit tests** of the reference TypeScript implementation against hand-worked examples.
2. **Cross-check** against adhan-js (and PrayTimes) for 500 cities × 365 days × all methods: every time within 1 minute. **[verify both libraries are still maintained and their licences allow use in tests]**
3. **Official timetables** for at least: Makkah, Madinah, Cairo, Istanbul, Ankara, Casablanca, Rabat, Tétouan, Karachi, Lahore, Dhaka, Jakarta, Kuala Lumpur, Singapore, Tehran, Dubai, Doha, Kuwait City, Paris, London, Birmingham, Oslo, Stockholm, Toronto, New York, Chicago, Atlanta, Dakar, Lagos, Kano. Error recorded per city; budget ±2 min, outliers explained.
4. **Path equivalence:** WGSL output == worker output == reference output, to the minute, for 1M random points.
5. **Edge cases:** dateline, polar day/night, DST transitions (times are computed in UTC and displayed in local time from the IANA zone; DST must never shift a calculated time), leap years.

## Display time zones

Times are computed in UTC. Local display uses the IANA time zone of the masjid's location (from a time-zone boundary dataset, see 05), via `Intl.DateTimeFormat`. Visitor's own times use their browser's zone.
