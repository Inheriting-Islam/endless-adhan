# 08 · Build plan

The full product, built in one go, with a public launch before Ramadan 1448 (which starts around 8 February 2027 **[verify]**). The work is ordered so the hardest, riskiest parts are proven first, and every milestone ends with something that runs.

Capacity assumption: Hamza ~15–20 h/week of his Inheriting Islam time on this (review, decisions, recordings, outreach), with Claude doing most of the engineering. Recording collection and scholar review start in week 1 because they have the longest lead time and don't depend on code.

## Workstreams

| # | Workstream | Owner | Depends on |
|---|---|---|---|
| A | Prayer engine (reference, WGSL, worker, tests, gap analysis) | Claude | — |
| B | Data pipeline (OSM masjids, countries, time zones, cities, tiles) | Claude | — |
| C | Globe renderer (Earth, atmosphere, clouds, bands, points, post) | Claude | A, B formats |
| D | Dive (3D tiles, imagery fallback, camera paths, featured masjids) | Claude | C |
| E | Audio (engine, mixer, captions, timing tool) | Claude | A |
| F | Recordings (starter library, releases, phrase timings) | Hamza (+Khadija) | E's timing tool for the last step |
| G | Backend (Workers, D1, R2, Durable Objects presence, cards, cron) | Claude | — |
| H | Community (claims, uploads, moderation, wall screens, embeds) | Claude; Hamza moderates | G |
| I | Content (explain layer, translations ×8, copy, scholar review) | Hamza + translators + scholar | — |
| J | Launch (domain, press kit, launch film, outreach, masjid onboarding) | Hamza | Everything |

## Milestones

### M0 · Foundations (week 1: 2–8 Nov 2026)
- Repo, CI, Cloudflare projects, the domain decision.
- Count the OSM masjids (decides point budgets and tile format).
- Prayer reference implementation + test harness against adhan-js for 500 cities.
- Start recording outreach (F) and pick the reviewing scholar (I).
- **Exit:** reference maths passes the cross-check; real masjid count known.

### M1 · The live globe (weeks 2–4: 9–29 Nov)
- Data pipeline producing the global aggregate and tiles.
- WGSL prayer engine + worker fallback, path-equivalence tests green.
- Globe: day/night textures, terminator, atmosphere, bands in the surface shader, every masjid point with state, the live counter (GPU reduction), server-time sync.
- **Gap analysis** for a full year runs in CI.
- **Exit:** open the page on an M1 laptop and a mid-range Android, and see every OSM masjid lit correctly to the minute, at budget frame rates. Times for the 30 reference cities within ±2 min of their official timetables (or the deviation is explained).

### M2 · Sound and story (weeks 5–7: 30 Nov–20 Dec)
- Audio engine, HRTF mixer, joining by phrase, wave mode, follow mode, captions.
- Phrase-timing tool; first 20 starter recordings timed.
- The opening sequence, ticker, your card, scrubber, calendar, qibla lines, clouds (cron), moon, stars, post-processing.
- Explain layer v1 (English), sent to the scholar.
- **Exit:** the five moments work end to end except the dive. A 30-minute wave-mode soak test passes.

### M3 · The dive and the world (weeks 8–10: 21 Dec–10 Jan)
- 3D tiles dive with cost caps; imagery-over-terrain fallback; 15 featured dives tuned.
- Masjid pages, share cards, URL state for every moment.
- Presence (Durable Objects), coarse glows and counter.
- Seasons: Ramadan (iftar and suḥūr waves), last ten nights, ʿArafah, ʿĪd, Jumuʿah.
- Phone qibla mode. 2D fallback map.
- **Exit:** feature-complete on desktop and mobile.

### M4 · Community and polish (weeks 11–12: 11–24 Jan)
- Claims, magic-link logins, iqāmah times, voice uploads, moderation queues, timing tool in admin, wall screens with offline cache, embeds.
- All 8 languages, RTL pass, accessibility pass, reduced motion.
- Performance pass against every budget in 03. Wall-screen 72-hour soak.
- Scholar review comments resolved.
- Private beta: 20 masjids (Hamza's network, MasjidBuilder, Al-Maun, Tétouan) claim, upload and run screens.
- **Exit:** every acceptance test below passes.

### M5 · Launch (weeks 13–14: 25 Jan–7 Feb 2027)
- Launch film (a 60-second screen capture of the five moments with the chorus), press kit, outreach to Muslim media, tech press, and design/WebGPU communities.
- Masjid onboarding push: email to every masjid in the beta network and MasjidBuilder leads.
- Launch day: a weekday about 10 days before Ramadan, so it's settled when the iftar wave goes live.
- **Exit:** public, stable, monitored.

### During Ramadan
- Daily check of counter accuracy, cloud refresh and costs.
- Feature one masjid's voice per night (social posts with share cards).
- Score the success targets on 01 at ʿĪd.

## Acceptance tests (the definition of done)

| Area | Test |
|---|---|
| Accuracy | 30 reference cities within ±2 min of official timetables (or a documented, explained offset) on 12 sampled days across the year |
| Accuracy | WGSL = worker = reference to the minute for 1M random points |
| Honesty | Gap analysis published; the opening copy matches its result |
| Performance | Every budget in 03 met on the four reference devices: M1 MacBook Pro, a 3-year-old Windows laptop with integrated GPU, iPhone 13, a mid-range Android (e.g. Galaxy A54) |
| Audio | No altered voice anywhere; joins snap to phrase starts; 30-min soak clean |
| Dive | Featured dives land on the right building; fallback works where no 3D tiles exist; cost cap trips and degrades gracefully |
| Privacy | No visitor coordinates or IPs stored; presence shows nothing below 10 per cell |
| Community | Claim → approve → edit → wall screen → upload → approve → playing on the globe, end to end |
| Resilience | Wall screen runs 72 h, survives 30 min network loss |
| Accessibility | Keyboard-only run-through; screen reader announces counter and ticker; reduced motion honoured |
| i18n | All 8 languages complete; Arabic UI fully RTL; Arabic typesetting checks pass |
| Licences | Credits page lists every source; ODbL download published; every recording has a release on file |
| Review | Every fiqh-adjacent text either signed off by the scholar or marked "pending scholarly review" |

## What runs in CI

- Unit + cross-check + path-equivalence tests.
- Official timetable comparison report (artefact).
- Gap analysis report (artefact).
- Bundle-size check against the 350 KB budget.
- Lighthouse and a headless WebGPU smoke render (screenshot diff of the globe at three fixed instants).
