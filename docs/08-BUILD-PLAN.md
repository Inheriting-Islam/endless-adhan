# 08 · Build plan

Revised after the Codex review. **The scope stays complete** (everything in 01–07 gets built). What changed is the honesty about time and the order of work:

- Codex estimates the full scope at **22–36 focused engineering weeks** with AI assistance. 14 weeks for everything isn't credible.
- So the full product ships in **two public releases on one continuous build**, each timed to a natural launch moment:
  - **Release 1, "Ramadan" (~28 Jan 2027):** the complete viewing and listening experience, with masjids onboarded by hand.
  - **Release 2, "ʿArafah" (by ~1 Dhū al-Ḥijjah 1448, about 7 May 2027 — expected date):** the complete community platform, all 8 languages, presence, phone qibla mode, embeds.
- The riskiest integrations are proven in the **first 10 days**, before any polish.

Ramadan 1448 is expected to begin on **8 February 2027** (Diyanet calendar; local decisions may differ by a day).

## Week 1–2 spikes (2–13 Nov 2026): prove or cut

Each spike ends with a yes/no and a short note in `spikes/`.

| # | Spike | Pass condition | If it fails |
|---|---|---|---|
| S1 | One real Google dive: Masjid al-Ḥarām and one masjid in Tétouan, on 3DTilesRendererJS, separate canvas, cross-fade | Lands sharp, no jitter, < $ budget per dive, root session reuse works. Coverage audit of all 15 proposed destinations | Dive stops at regional altitude + photo card |
| S2 | Globe on `WebGPURenderer` + WebGL2 fallback: day/night, atmosphere, 1M points from real data | 60 fps M1, 30 fps mid Android, device-loss recovery | Drop to fewer points + aggregation |
| S3 | Safari/iOS audio: streaming, gain fades, 3D panning, interruptions | Fades work on iOS 18/26 Safari | AAC path; chorus off on WebKit |
| S4 | Phone memory and first frame | Low tier < 350 MB GPU, first frame < 3 s on 4G | Smaller textures, 2D-first loading |
| S5 | Schedule engine: real OSM count, compute time for all points per day in workers | < 2 s for a day on a phone, or precompute in the build | Build-time schedules |
| S6 | Hard-city timetables: Istanbul (Diyanet), Kuala Lumpur (JAKIM), Singapore (MUIS), Casablanca (Habous), London (ELM), Oslo | Ingest each timetable, match it to ±1 min | Profile marked "formula, may differ" |
| S7 | Arabic share card (client snapshot + Satori fallback) | Correct shaping and RTL in WhatsApp/X previews | Image-only cards |

Also in weeks 1–2: count OSM masjids (the Overpass union/intersection query in 05); email Google about the cross-fade terms; set up the Google Cloud project with US billing; start recording outreach; pick the reviewing scholar; start the Nordic/UK/France research for profiles.

## Release 1: Ramadan (target ~28 Jan 2027)

### M1 · Data and engine (14–29 Nov)
- Timestamped OSM build: classify active / uncertain (`building=mosque` only) / musallā; reviewable deduplication; stable IDs; ODbL download.
- Authority profiles with timetable ingestion for the six S6 authorities; country fallbacks.
- Canonical schedule engine, event index, counter, gap analysis (difference arrays).
- **2D mode and the low-detail globe working first.**
- **Exit:** honest counter from canonical data; 2D mode usable on a cheap phone.

### M2 · Read-only alpha, English + Arabic (30 Nov–13 Dec)
- Full globe tiers, coarse prayer field, points, qibla sample, scrubber, calendar with per-profile Hijri dates.
- Listen mode, captions, interruption recovery; 6–12 approved recordings; source labels everywhere.
- Explain layer ("how we know" panel per point: source, status, method, update date; coverage view).
- **Arabic UI and RTL from this milestone**, not at the end.
- **Exit:** alpha link shared privately with 10 people; scholar hears the real Listen behaviour.

### M3 · The full experience (14–31 Dec)
- Opening sequence; 3–5 audited dives (more if S1 coverage allows); Journey mode with the commissioned recordings; Relay mode.
- Share cards: "your sunset, the world's sunset"; the full-day light trail; season comparison.
- Ramadan presentation (the iftar/Maghrib frontier, labelled as calculated, not as people fasting); last-ten-nights markers on each profile's calendar.
- Wall-screen mode (silent by default, masjid-controlled animation, one reliability contract: runs ≥ 72 h with no reload, recovers from network loss).
- Chorus mode built behind a flag, shipped only if approved.
- **Exit:** feature-complete for Release 1.

### M4 · Freeze and beta (1–27 Jan 2027)
- **10 Jan: feature freeze.** Full review of copy and listening behaviour.
- Device matrix (4 reference devices + iOS/Android browsers + a TV stick), network throttling, 72-h kiosk soak.
- Accessibility pass (it has been designed in since M2).
- Hand-onboarded masjids: 20 masjids from Hamza's network; their iqāmah times, adhān times and recordings entered by us in an admin form.
- Launch film: ≤ 30 s of any footage containing Google tiles (Google's promotional-video limit); the longer film uses only our own globe.
- **Exit:** every Release 1 acceptance test passes.

### Launch (~28 Jan 2027)
About 10 days before the first expected fast.

## Release 2: ʿArafah (Feb–early May 2027)

Built during and after Ramadan, with the live site as the testbed.

| Milestone | Window | Contents |
|---|---|---|
| M5 · Community platform | Feb–Mar | Self-serve claims with proof, magic-link login, masjid editor (method, adhān/iqāmah/Jumuʿah times), voice uploads (≤ 60 MB) → container transcode → human moderation → timing tool; reports; audit log; written inclusion policy live |
| M6 · Reach | Mar–Apr | Remaining 6 languages (fr, ur, id, tr, ms, bn) with native-speaker QA; presence (DO hibernation, alarms); phone qibla mode; embeds; MasjidBuilder integration |
| M7 · ʿArafah release | by ~7 May | Day of ʿArafah presentation (calendar-aware), polish, press push #2 |

## Acceptance tests

| Area | Test | Release |
|---|---|---|
| Truthfulness | Every counter, label and card names its event type (04); no claim of observed worship anywhere | 1 |
| Accuracy | 30 reference cities vs. authority timetables, ±1 min for timetable profiles and ±2 min for formula profiles, on the date set in 04 | 1 |
| Counter | Counts identical across all four quality tiers and the 2D mode | 1 |
| Versions | A share link replays identically after a data rebuild | 1 |
| Performance | Tier budgets in 03 met on the reference devices (M1 MacBook Pro, 3-year-old Windows integrated-GPU laptop, iPhone 13, Galaxy A54) | 1 |
| Audio | No altered voice; Listen and Relay play complete calls; captions follow the playhead; iOS interruption recovery | 1 |
| Dive | Every listed destination audited for coverage; quota hard-stop degrades gracefully; Google branding shown correctly | 1 |
| Kiosk | 72 h without reload, survives 30 min offline, silent by default, no Google content cached offline | 1 |
| i18n | English + Arabic complete, RTL correct (R1); all 8 (R2) | 1 / 2 |
| Accessibility | Keyboard-only, screen reader, reduced motion | 1 |
| Licences | Credits per source (Google, OSM, NASA product-by-product, terrain sources); ODbL download; release on file for every recording | 1 |
| Review | Listening behaviour, calendar transitions and worship-adjacent copy **approved** by the scholar, or the feature is removed. "Pending" isn't a launch gate for these | 1 |
| Community | Claim → verify → edit → upload → moderate → live, end to end | 2 |
| Privacy | No IPs or coordinates in our systems; presence ≥ 10 sessions per cell, rounded | 2 |

## CI

- Unit + cross-check (matched settings) + authority timetable report.
- Gap analysis when data/rules change.
- Bundle budget, Lighthouse, headless screenshot tests of both renderers at three fixed instants.
