# 04 · Prayer times

Revised after the Codex review. The biggest change: **we separate what we calculate from what actually happens.** We also replace "one method per country" with versioned **authority profiles**.

## Five different things (never blur them)

| Event | What it is | Do we know it? |
|---|---|---|
| **Calculated entry** | When the prayer's time begins, by a calculation method | Yes: computed for every point |
| **Authority timetable** | The published time from an official body for a zone (JAKIM, MUIS, Diyanet, Habous…) | Yes where we ingest it |
| **Scheduled adhān** | When a given masjid actually calls (East London Mosque, for example, calls Ẓuhr, ʿAṣr and ʿIshāʾ 15 minutes before the congregation, which can be later than entry) | Only if a masjid tells us |
| **Iqāmah** | When the congregation stands | Only if a masjid tells us |
| **Observed activity** | That an adhān is actually being called or people are actually praying | **No. Never claimed** |

Every count, label and share card names which of these it shows. The default counter reads: **"Mapped masjids entering their calculated prayer time now."** Points with masjid-provided adhān times say so, and use those times.

## Authority profiles

A profile is a versioned record:

```json
{
  "id": "MY-JAKIM-2019",
  "authority": "JAKIM / state mufti departments",
  "source": "timetable",            // "formula" | "timetable" | "formula+offsets"
  "zones": "jakim-zones.geojson",
  "fajr": 18, "isha": 18,          // used only where the timetable is unavailable
  "asr": "first-shadow",
  "offsets": {"dhuhr": 0},
  "rounding": "up",
  "highLatitude": null,
  "ramadan": null,
  "calendar": "MY-official",
  "effective": "2019-…",
  "provenance": ["https://…"], "checked": "2026-11-…"
}
```

Points map to a profile by **local practice where known** (zones, regions), then by country, then the global fallback (MWL). The country table is a starting point, not a claim about what every masjid does.

### Starting presets (checked by Codex, 30 Oct 2026)

A library preset is **not** proof of current national practice. Each row below is a starting point, to be checked against the authority's own publication before launch.

| Profile | Fajr / ʿIshāʾ | Other rules | Status |
|---|---|---|---|
| MWL | 18° / 17° | Dhuhr +1 min (adhan-js) | Preset confirmed |
| ISNA | 15° / 15° | Dhuhr +1 | Preset confirmed; not a universal North American default |
| Egypt | 19.5° / 17.5° | Dhuhr +1 | Preset confirmed; authority adjustments unverified |
| Umm al-Qura | 18.5° / 90 min | +30 min ʿIshāʾ in Ramadan, applied according to the local Ramadan calendar | Confirmed |
| Karachi | 18° / 18° | Dhuhr +1 | Preset confirmed |
| Tehran | 17.7° / 14° | Maghrib at 4.5° | Preset confirmed. **Not a proxy for all Shīʿa communities** (Qum/Leva is 16° / 14°, Maghrib 4°) |
| Gulf | 19.5° / 90 min | | A preset, not a specification for each Gulf state |
| Kuwait | 18° / 17.5° | | Preset confirmed |
| Qatar | 18° / 90 min | No automatic Saudi Ramadan adjustment | Preset confirmed |
| Singapore (MUIS) | 20° / 18° | Dhuhr +1, round up; **MUIS publishes an annual dataset → use it** | Timetable profile |
| **Malaysia (JAKIM)** | **18°** / 18° | **Fajr changed to 18° (2019 decision)**; zone-based e-Solat → use it | **Corrected**; timetable profile |
| Indonesia (KEMENAG) | 20° / 18° | (Muhammadiyah uses 18° Fajr; masjids may override) | Preset confirmed |
| Türkiye (Diyanet) | 18° / 17° | **ʿAṣr first shadow** (*asr-ı evvel*), not Ḥanafī; adhan-js offsets are an approximation → use Diyanet's timetables | **Corrected**; timetable profile |
| France (UOIF) | 12° / 12° | | Preset; French practice varies (many masjids use 18° or a mosque timetable) |
| Russia | 16° / 15° | | Preset; provenance unverified |
| Morocco (Habous) | 19° / 17° | Habous publishes monthly timetables → use them | Timetable profile |
| Tunisia | 18° / 18° | | Preset |
| **Algeria** | 18° / **17°** | Ministry publishes timetables | **Corrected** |
| Moonsighting Committee | seasonal | Seasonal Fajr *and* ʿIshāʾ, `shafaq` choice, Dhuhr +5, Maghrib +3 | Implement the full published method, not a fixed angle |
| UK | — | **No national default.** London: London Unified Prayer Timetable with Hizbul Ulama Fajr/ʿIshāʾ (East London Mosque). Elsewhere varies widely | Region profiles + masjid overrides |
| Norway | — | Islamsk Råd Norge: one-seventh, nearest normal place/date, local adaptations | Region profile |
| Sweden, Denmark, Finland | — | Not yet established | Research task in M0 |

### Timetable profiles

Where an authority publishes timetables (JAKIM, MUIS, Diyanet, Habous, Algeria, and others found in M0), the pipeline **ingests them** per zone and date, and those points use the published times. A formula is used only where no timetable exists. A constant per-country offset can't reproduce seasonal twilight differences or zones, so we don't use one.

**Ingested (31 Oct 2026, `npm run timetables`):** JAKIM (60 zones, to 31 Dec 2026; 2027 not yet published), MUIS (to 31 Dec 2026; Singapore Open Data Licence), London Unified Prayer Timetable (all of 2027, from londonsalahtimes.com; masjids within 35 km of central London), Habous (190 cities, October 2026 only: the portal publishes one month at a time). **Blocked:** Diyanet (API needs registration; public site WAF-blocked our client), Algeria (ministry site unreachable). Zone assignment, terms notes and the per-city comparison with our presets are in `pipeline/timetables/*` and `pipeline/out/timetable-vs-formula.md`. Habous times are converted with the ministry's declared GMT offset because older tzdata still has Africa/Casablanca at UTC+1.

## ʿAṣr

- From the profile (Diyanet: first shadow; South Asian profiles: Ḥanafī, twice the shadow; most others: first shadow).
- Masjids can override.
- The explain layer presents both as valid positions.

## High latitudes

- Twilight failure depends on the angle and the season: a 20° criterion becomes unreachable at around 46.6° near the summer solstice, 18° at about 48.6°.
- The engine **detects** unreachable events and applies the profile's rule: middle of the night, one-seventh, angle-based, nearest latitude, or nearest normal day.
- Polar day and night: the profile's nearest-place/latitude rule for every event, and the point's panel says "calculated by nearest latitude".

## Solar algorithm

- **Selected:** the Meeus-based solar position as used by adhan-js (which we cross-check against), computed in float64.
- **No unconditional accuracy claim.** NOAA quotes about ±1 min for sunrise/sunset within ±72° latitude, worse beyond. Near grazing twilight, small angle errors become large time errors. We report measured error against authority timetables instead.

## Days, dates and time zones

- Events are stored as integer minutes from a fixed UTC epoch for each **local** day, with explicit day offsets (ʿIshāʾ can fall after midnight).
- Local display uses the **point's** IANA zone, not the browser's.
- **Hijri date:** the religious day begins at local Maghrib. Different countries adopt different calendars (Umm al-Qura, local sighting, Diyanet's calculated calendar). Each profile has a `calendar` basis, and the globe can show different Hijri dates in different places at the same moment. Ramadan, ʿĪd and odd-night markers follow each profile's calendar and change over at local sunset. Where the calendar for a coming month isn't announced yet, it's labelled "expected".

## Display windows

A point is **entering** from its event time T to T+4 min, **recent** until T+20 min, then **ember**. These are display choices, stated on the page.

## Jumuʿah

Calculated Dhuhr does **not** tell us when Jumuʿah is held. Many masjids hold several sessions. Only masjid-provided Jumuʿah times are shown as Jumuʿah. Elsewhere Friday Dhuhr is labelled "Dhuhr (Friday)". There is no "Jumuʿah band" claim.

## Gap analysis

- Computed from interval events with difference arrays (one pass per prayer per day), **not** by checking every point every minute (that would be 525.6 billion checks a year).
- Runs when data or calculation rules change, not on every pull request.
- It shows only that the *estimated display windows* overlap continuously. Copy built on it says that, e.g. "In our map, at every minute of 2027 at least N masjids enter a prayer time." The name "Endless Adhān" stays as a poetic title, with this explanation beside it.

## Testing

1. Unit tests of the engine against hand-worked cases.
2. Cross-check against **adhan-js 4.4.x (MIT, pinned)** and **PrayTimes v3 (MIT)** with **matched settings** (angles, offsets, rounding, high-latitude rule). A mismatch is investigated, and may be a deliberate convention.
3. **Authority timetable comparison** for the 30 reference cities (08), on: both solstices, both equinoxes, Ramadan's first and last days, DST changes on both sides, polar-threshold dates, and each policy's effective date.
4. GPU display path vs. CPU canonical, if a GPU compute path is ever added.
5. Edge cases: dateline, polar day/night, ʿIshāʾ after midnight, leap years, DST.
