# The Endless Adhān

A live, photoreal 3D Earth that shows the call to prayer moving around the planet in real time. Every mapped masjid lights up as its prayer time begins. You can follow a named muezzin's complete adhān from orbit down to his community, and dive to street level at featured masjids.

It is an Inheriting Islam product and free to use. It is one complete build, released in two stages: the full viewing and listening experience before Ramadan 1448 (~28 Jan 2027), and the full community platform by Dhū al-Ḥijjah 1448 (~May 2027).

## Planning documents

| # | Document | What it settles |
|---|---|---|
| 01 | [Vision](docs/01-VISION.md) | What it is, who it's for, the principles that can't bend, what success looks like |
| 02 | [Experience](docs/02-EXPERIENCE.md) | Every screen, mode and interaction, moment by moment |
| 03 | [Architecture](docs/03-ARCHITECTURE.md) | Stack, rendering pipeline, GPU compute, backend, performance budgets |
| 04 | [Prayer times](docs/04-PRAYER-TIMES.md) | The calculation spec, per-country methods, high latitudes, how it is checked |
| 05 | [Data](docs/05-DATA.md) | Every data source, its license and attribution, and the build pipeline |
| 06 | [Audio](docs/06-AUDIO.md) | The 3D sound design, recordings, consent and adab |
| 07 | [Community](docs/07-COMMUNITY.md) | Masjid claims, voice uploads, moderation, wall screens, live presence |

## Status

Release 1 is live at [endless-adhan.pages.dev](https://endless-adhan.pages.dev): the globe, 292,224 OSM masjids, the prayer engine, counter, ticker, landmarks, listening, share cards, wall screen, Arabic, Ramadan mode and the no-3D fallback. The default voice is the adhān recorded at Masjid an-Nabawī (CC BY 3.0).

## Run it

```bash
npm install
npm run dev          # http://127.0.0.1:8767
npm test             # prayer engine and pipeline tests
npm run typecheck
npm run build        # dist/ (Cloudflare Pages)
npm run data         # re-fetch OSM via QLever and rebuild the data (about 2 min)
npm run gap          # full-year gap analysis (about 3 min)
```

Deploy: `npm run build && npx wrangler pages deploy dist --project-name endless-adhan`.

Useful URL parameters: `?at=2027-02-20T17:30:00Z` (any moment), `&ll=lat,lon,dist` (camera), `&skip` (skip the opening), `?screen&m=<index>` (wall screen), `?no3d` (the fallback). `VITE_GOOGLE_MAPS_KEY` turns on the street-level dive for landmark masjids.

## Data not in this repo

Two inputs are left out because their publishers haven't given permission to redistribute them:

- **Official prayer timetables.** `npm run timetables` fetches them into `apps/web/public/data/timetables/`, but only for authorities marked `permitted` in [pipeline/timetables/permissions.json](pipeline/timetables/permissions.json). MUIS (Singapore Open Data Licence) is on. JAKIM, the Ministry of Habous and the London Unified Prayer Timetable stay off until written permission to redistribute is recorded there. Every build first deletes the output of any authority that isn't permitted. Masjids without an official timetable use calculated times.
- **Live cloud imagery** (© EUMETSAT). `npm run clouds` fetches the latest mosaic. Without it, the globe renders without clouds.

Masjid locations are © OpenStreetMap contributors (ODbL), and the day and night textures come from NASA.

## License

The code is under the [MIT License](LICENSE). The MIT License doesn't cover the data and media, which keep their own licenses: masjid and place data © OpenStreetMap contributors (ODbL), Earth textures from NASA, the adhān recording by ejaz215 on Freesound (CC BY 3.0), and the other sources listed in [docs/05-DATA.md](docs/05-DATA.md).
