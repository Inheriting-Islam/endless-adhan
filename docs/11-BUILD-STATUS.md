# 11 · Build status

Last updated: 31 October 2026 (night session, second half).

## Run it

```bash
npm install
npm run dev          # http://127.0.0.1:8767
npm test             # 106 engine tests
npm run build        # dist/ (Cloudflare Pages)
npm run data         # re-fetch OSM via QLever and rebuild all data (≈ 2 min)
npm run gap          # full-year gap analysis (≈ 3 min)
```

Useful URL parameters: `?at=2027-02-20T17:30:00Z` (any moment), `&ll=lat,lon,dist` (camera), `&skip` (skip the opening), `?screen&m=<index>` (wall screen; `&motion=still|gentle|full`), `?no3d` (test the fallback).

Optional: `VITE_GOOGLE_MAPS_KEY=…` enables the street-level dive for landmark masjids.

## Built and working (Release 1 scope)

| Area | State | Notes |
|---|---|---|
| Prayer engine | ✅ | float64, 27 authority profiles, Ramadan rule, high-latitude detection, batch 1M points in about 1 s. 106 tests: parity with adhan-js (≤ 1.24 s) plus a brute-force truth test. It found two adhan-js errors (grazing-twilight ʿIshāʾ, high-latitude ʿAṣr), where our engine is correct |
| Masjid data | ✅ | **292,224 places** from OSM via QLever: 283,088 active, 7,331 uncertain (`building=mosque` only), 1,805 musallās. 6,912 merges, 1,283 close pairs kept for review (`pipeline/out/review-merges.tsv`). ODbL CSV in `pipeline/out` |
| Gap analysis | ✅ | **No minute of 2027 without a mapped masjid entering a calculated prayer time.** Quietest: 19 Jun 2027 05:49 UTC, with 3 masjids. Shown in the explain panel |
| Globe | ✅ | three.js WebGPURenderer (WebGL2 fallback): seasonal Blue Marble (12 months), Black Marble night lights, live sun, atmosphere, ocean glint, stars, bloom |
| Prayer frontiers | ✅ | Illustrative 0.5° time field from the authority profiles, half-float stored as offsets (≈ 0.1 min precision), lightly smoothed |
| Masjid lights | ✅ | Every mapped place on the GPU; it blooms on entering, glows while recent, embers otherwise. Exact per-point schedules for D-1, D, D+1 |
| Counter | ✅ | Canonical, from the CPU event index; identical across tiers and the fallback |
| Ticker | ✅ | City-level first entries (11,564 cities), prefers known places |
| Landmarks | ✅ | **270 landmark masjids in 113 countries** (Wikidata fame × active OSM masjid; churches and cathedrals excluded), with Commons photos and credits on the cards |
| Qibla | ✅ | Convergence arcs to Makkah, focused to one line while listening |
| Listening | ✅ | One complete voice, never altered; phrase-timed captions (Arabic, transliteration, translation); Journey camera; AAC on WebKit |
| Masjid card | ✅ | Times with their source, method, qibla bearing, class, OSM link, local time zone |
| Dive | ⚠️ built, untested | Google 3D tiles on their own canvas in a local ENU frame, fade-through-black, lazy chunk. **Needs a Google Maps key to test** |
| Share card | ✅ | Client snapshot of the real globe, honest wording, Web Share or download |
| Wall screen | ✅ | Silent, calm sway, countdown and times, fault-only watchdog |
| Ramadan | ✅ | Iftar / end-of-suḥūr labels, Umm al-Qura +30 ʿIshāʾ, calendar note |
| Arabic | ✅ | RTL layout and core strings; Arabic landmark names |
| Phone layout | ✅ | |
| No-3D fallback | ✅ | Counter, ticker and next prayer without a globe |
| Accessibility | ◐ | Live region every 30 s, keyboard focus, reduced motion. Full audit pending |
| Hosting | ◐ | Cloudflare Pages config, `/api/now` function, cache headers. **Not deployed** |
| Bundle | ✅ | 268 KB gzipped main, 122 KB dive (lazy), 23 KB worker |

## Added in the second half of the night

| Area | State | Notes |
|---|---|---|
| Live clouds | ✅ | EUMETSAT geostationary IR mosaic (global, 3-hourly) via `pipeline/fetch_clouds.sh`; fades out away from observation time. **EUMETSAT reuse terms still to confirm** |
| Pulse of the ummah | ✅ | 24 h stacked chart of entries in the timeline |
| Band labels + opening choreography | ✅ | |
| A day of prayer | ✅ | Downloadable poster of every calculated entry in a UTC day |
| Stable masjid IDs | ✅ | `pipeline/state/masjid-ids.tsv` (commit it); wall screens use `?screen&id=` |
| Voice tool | ✅ | `node pipeline/add_voice.mjs file --id … --credit "…" [--fajr] [--masjid-id N]` |
| Search | ✅ | City or landmark → every masjid in that city (keyboard and screen-reader access) |
| Real coverage layer | ✅ | Gold = mapped density, slate = land with none mapped; every tier draws all 292k points |
| Codex code review | ✅ fixed | 20 findings (`research/codex-code-review.md`); all P1s and most P2s fixed: shared schedule with Ramadan/local-date/polar notes, distinct-masjid counter, IANA zone per masjid from boundary polygons, build-pinned data URLs, hardened QLever fetch, valid ODbL CSV published at `/data/odbl/`, safe voice tool, server clock sync, coalesced worker jobs, stale-card tokens, dive exit, focus management |
| Gap analysis | ✅ re-run | Same Ramadan rules as live: still 0 empty minutes in 2027 (minimum 3) |

Still open from the review: Google's official logo asset in the dive; the poster renders on the main thread (smaller on phones); EUMETSAT terms.

## Not yet done

1. **Authority timetables:** ✅ JAKIM (60 zones), MUIS, Habous (190 cities), London Unified → 11,094 masjids on official times (cards say so). Coverage: JAKIM/MUIS/Habous to end 2026 (re-run `npm run timetables` when they publish 2027); London all of 2027. **Blocked:** Diyanet (API registration), Algeria (site down). Preset error found: London Fajr was up to 62 min off. Permissions needed (09 D10). Report: `pipeline/out/timetable-vs-formula.md`.
2. **Recordings:** the voice is a CC0 development placeholder, labelled as one. Needs Hamza's recording, then commissioned voices.
3. **Clouds:** none yet (the SatCORPS pipeline is planned for a GitHub Action).
4. **Dive testing** with a real key; per-landmark coverage audit.
5. **Scholar review** of the listening behaviour, the explain text and the Arabic wording.
6. Remaining 6 languages, presence, phone qibla mode, self-serve claims and uploads (Release 2).
7. Point identity: masjid `m=<index>` links are tied to the data build; a stable surrogate-ID table comes before public wall-screen links.

## Decisions needed from Hamza

- **Domain:** recommended endlessadhan.com (+ .org); adhan.earth if the price is reasonable. All were unregistered on 30 Oct 2026.
- **Google Cloud project + Maps key** (US billing address) to turn on the dive, with a quota cap.
- **His own adhān recording** (regular + Fajr), to replace the placeholder.
- **The reviewing scholar.**
- **Deploy go-ahead.**

## Automation (31 Oct 2026)

| Job | Schedule | What it does | Status |
|---|---|---|---|
| `clouds` | every 3 h | EUMETSAT cloud mosaic → build → deploy | Dormant until `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` secrets exist |
| `data` | Mondays 03:00 UTC | inputs → time zones, landmarks + photo credits, official timetables (JAKIM, MUIS, London, Habous), clouds, gap analysis, 113 tests → commit stable IDs → build → deploy (once secrets exist) | ✅ green on GitHub (run 41202259983) |

**Known limits in CI:**
- **QLever refuses GitHub's servers (403).** The weekly job keeps the committed masjid list, so refresh the OSM masjid list itself from a Mac with `npm run data` (monthly is plenty) and commit `apps/web/public/data` + `pipeline/state`.
- **Habous sends an incomplete certificate chain.** CI completes it from the certificate's own AIA address, and verification stays on.
- **Wikidata time-outs:** retried, otherwise the committed landmarks are kept.

Any single authority failing keeps its previous timetable and raises a warning.
