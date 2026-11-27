# The Endless Adhān

A live, photoreal 3D Earth that shows the call to prayer moving around the planet in real time. Every mapped masjid lights up as its prayer time begins. You can follow a named muezzin's complete adhān from orbit down to his community, and dive to street level at featured masjids.

It is an Inheriting Islam product (not Musayyir client work). It is free to use. It is one complete build, released in two stages: the full viewing and listening experience before Ramadan 1448 (~28 Jan 2027), and the full community platform by Dhū al-Ḥijjah 1448 (~May 2027).

## Planning documents

| # | Document | What it settles |
|---|---|---|
| 01 | [Vision](docs/01-VISION.md) | What it is, who it's for, the principles that can't bend, what success looks like |
| 02 | [Experience](docs/02-EXPERIENCE.md) | Every screen, mode and interaction, moment by moment |
| 03 | [Architecture](docs/03-ARCHITECTURE.md) | Stack, rendering pipeline, GPU compute, backend, performance budgets |
| 04 | [Prayer times](docs/04-PRAYER-TIMES.md) | The calculation spec, per-country methods, high latitudes, how it is checked |
| 05 | [Data](docs/05-DATA.md) | Every data source, its licence and attribution, and the build pipeline |
| 06 | [Audio](docs/06-AUDIO.md) | The 3D sound design, recordings, consent and adab |
| 07 | [Community](docs/07-COMMUNITY.md) | Masjid claims, voice uploads, moderation, wall screens, live presence |
| 08 | [Build plan](docs/08-BUILD-PLAN.md) | Workstreams, milestones, acceptance tests, launch |
| 09 | [Risks and decisions](docs/09-RISKS.md) | What could sink it, and the decisions Hamza needs to make |
| 10 | [Codex validation](docs/10-CODEX-VALIDATION.md) | The independent review and what changed because of it |
| 11 | [Build status](docs/11-BUILD-STATUS.md) | What's built, how to run it, what's left |

Raw research and Codex output go in `research/` (kept out of the public repo).

## Status

Working prototype of Release 1, built on 30–31 Oct 2026: live globe, 292,224 OSM masjids, canonical prayer engine (106 tests), counter, ticker, landmarks, listening, share cards, wall screen, Arabic, Ramadan, fallback. Not deployed yet. See [docs/11-BUILD-STATUS.md](docs/11-BUILD-STATUS.md). Run with `npm install && npm run dev`.

## Data not in this repo

Two inputs are left out because their publishers haven't given permission to redistribute them:

- **Official prayer timetables** (JAKIM, MUIS, Ministry of Habous, London Unified Prayer Timetable). `npm run timetables` fetches them into `apps/web/public/data/timetables/`. Without them, every masjid uses calculated times.
- **Live cloud imagery** (© EUMETSAT). `npm run clouds` fetches the latest mosaic. Without it, the globe renders without clouds.

Masjid locations are © OpenStreetMap contributors (ODbL), and the day and night textures come from NASA.

## License

The code is under the [MIT License](LICENSE). The MIT License doesn't cover the data and media, which keep their own licences: masjid and place data © OpenStreetMap contributors (ODbL), Earth textures from NASA, the adhān recording by ejaz215 on Freesound (CC BY 3.0), and the other sources listed in [docs/05-DATA.md](docs/05-DATA.md).
