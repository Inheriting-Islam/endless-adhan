# 03 · Architecture

Items marked **[verify]** are assumptions for Codex to confirm or correct.

## Overview

```
                    ┌────────────────────────── Browser ──────────────────────────┐
 R2 / CDN  ───────▶ │  Masjid tiles (binary)  ─▶  GPU buffers                       │
 (static data)      │  Earth imagery          ─▶  Globe renderer (Three.js WebGPU)  │
                    │  Audio (Opus)           ─▶  Web Audio graph (HRTF panners)    │
 Google Map Tiles ─▶│  Photoreal 3D tiles     ─▶  3DTilesRenderer (dive only)       │
                    │  Prayer engine: WGSL compute  |  CPU worker fallback (same math)│
                    └──────────────┬───────────────────────────────┬───────────────┘
                                   │ WebSocket                     │ HTTPS
                     ┌─────────────▼────────────┐     ┌────────────▼──────────────┐
                     │ Durable Objects: presence │     │ Workers API: claims,       │
                     │ (sharded by region)       │     │ uploads, cards, admin      │
                     └──────────────────────────┘     └──┬─────────┬─────────┬────┘
                                                         D1        R2        Queues
```

Everything runs on Cloudflare (Pages, Workers, Durable Objects, D1, R2, Queues, Turnstile, Access), which the house already deploys to. There is no always-on server.

## Front end

| Concern | Choice | Why |
|---|---|---|
| Language/build | TypeScript, Vite | Fast, simple, matches existing projects |
| UI shell | Preact + Signals (small), plain CSS with tokens | The 3D canvas is most of the app; the UI must stay light |
| 3D | **Three.js `WebGPURenderer`** with TSL node materials; it falls back to WebGL2 automatically **[verify: maturity of the fallback in current r17x/r18x]** | One codebase for both back ends; Manāsik 3D already uses Three.js |
| Photoreal tiles | **3DTilesRendererJS** (NASA-AMMOS) with its Google Cloud auth plugin **[verify: WebGPU compatibility; else render the dive on a WebGL2 renderer sharing the canvas]** | Native Google Photorealistic 3D Tiles support on a globe ellipsoid |
| Globe coordinates | Earth-centred, Earth-fixed (WGS84) in metres; camera-relative rendering to avoid float jitter at street level | Needed for an orbit-to-street dive without precision loss |
| Workers | Comlink-style RPC to a pool of web workers | Prayer fallback, tile decode, card snapshot |
| State/URL | Every view state round-trips to the URL (`/at/<iso>?lat&lon&alt&mode`) | Share links, back button, wall screens |

### Rendering layers (back to front)

1. **Stars and Milky Way:** static cube map, oriented to real sidereal time.
2. **Sun and moon:** real positions (astronomy computed per frame on CPU; cheap). Moon phase from the actual geometry.
3. **Earth surface:** day texture (Blue Marble class, monthly so seasons look right), night lights (Black Marble), specular ocean mask, normal map from elevation, blended across the terminator with a soft twilight band.
4. **Clouds:** recent global cloud layer as a separate shell with its own shadow on the ground. Updated every few hours by a scheduled Worker (see 05).
5. **Atmosphere:** precomputed atmospheric scattering (Bruneton-style transmittance and in-scatter look-up tables, ported to TSL), so sunrise and sunset on the limb look correct from orbit and at low altitude.
6. **Prayer bands:** drawn in the surface shader, not as geometry: for each fragment, compute the sun's altitude at that lat/lon/time and light it if it is inside a prayer's leading-edge window. This gives exact, smooth band shapes for free.
7. **Masjid points:** instanced points from GPU buffers; size and glow from each point's state (calling / recently called / ember). Screen-space-sized so they read at every zoom.
8. **Qibla lines:** great-circle arcs generated in a vertex shader for the top N active masjids in view.
9. **Presence lights:** coarse-area glows from the presence feed.
10. **Post-processing:** bloom on lit points and bands, tone mapping, subtle film grain off by default.

### The dive

- Below about 30 km altitude, start loading Google Photorealistic 3D Tiles around the target; fade them in between 8 km and 2 km while fading out the globe surface locally.
- Where Google has no 3D coverage, use a high-res imagery layer over terrain from the elevation source (05).
- Camera path: a precomputed arc (great-circle approach, then a pitch-down) with easing; user input cancels it.
- Google tiles are **only** loaded during and after a dive, never on the home globe, to keep cost per visitor bounded (see Cost below).

## The prayer engine

The heart of the product. The exact maths is in 04; this is how it runs.

1. **Per day, globally (CPU):** sun declination and equation of time for the UTC day and its neighbours. A handful of numbers.
2. **Per masjid, per day (GPU compute):** for each masjid, compute the five times from its lat/lon, its method parameters (angles, Asr factor, high-latitude rule, offsets) and the day constants. Write 5 × f32 minutes-since-UTC-midnight to a storage buffer. Recompute when the visible UTC day changes or the method override changes.
3. **Per frame (GPU, vertex stage):** each point reads its five times and the current time and derives its state. No CPU per-point work per frame.
4. **The counter:** a GPU reduction pass counts points in the "calling" state per prayer, read back asynchronously every second (a few frames of latency is fine).
5. **CPU fallback:** the identical algorithm in a worker pool (typed arrays, SIMD where available), producing the same buffer, uploaded to WebGL2.
6. **Reference implementation:** a plain TypeScript version of the same maths is the source of truth; both the WGSL and the worker paths are tested against it, and it is tested against external references (04).

**Precision:** f32 is enough for minute-level output if the computation is done in minutes-of-day relative to the day constants, not in absolute Unix time. **[verify]**

**Time:** the client clock is never trusted alone. On load, fetch server time from a Worker (`/now`) and keep an offset; re-sync every 10 minutes. The counter is only as correct as the clock.

## Masjid data on the client

- The world is cut into tiles (quadkey or H3 cells, decided in 05). Each tile is a compact binary file:
  - header (count, tile id, version)
  - positions as quantised int16/uint16 relative to the tile bounds
  - country index (uint16) → method table
  - a stable masjid id (uint32)
  - flags (claimed, has voice, featured)
- Names, addresses and voice metadata are **not** in the point tiles; they load on demand per masjid.
- Load strategy: at startup load a precomputed **global aggregate** (all masjids, positions only, maybe 2–4 MB with Brotli **[verify against the real count]**) so the whole planet lights up immediately. Finer tiles stream in as you zoom.
- Point budget: up to ~1M points on WebGPU desktop, 250k on WebGL2, 100k on low-end mobile; beyond that, aggregate into weighted clusters.

## Audio engine (detail in 06)

- One `AudioContext`, created on the Listen press.
- Up to 6 voice channels, each `MediaElementSource` or decoded buffer → gain → `PannerNode` (`panningModel: 'HRTF'`) → master bus → gentle compressor → output.
- A scheduler ticks every 250 ms: picks which active adhāns are audible from the camera, assigns channels, starts each at its correct offset, ramps gains.
- Voices stream as Opus in WebM/Ogg, with an AAC fallback for Safari if needed **[verify current Safari Opus support]**.

## Backend (Cloudflare)

| Piece | Product | Job |
|---|---|---|
| Static site and data | Pages + R2 behind the CDN | App bundle, masjid tiles, textures, audio |
| `/now` | Worker | Server time |
| Presence | Durable Objects with WebSocket hibernation, one object per region shard | Receive heartbeats, publish coarse per-cell counts every 5 s |
| API | Worker + D1 | Masjid claims, iqāmah times, voice submissions, moderation queue, featured lists |
| Uploads | Worker → R2 (presigned), then a Queue consumer | Transcode check, loudness normalise, store; status to D1 |
| Share cards | Worker rendering SVG → PNG (Satori + resvg-wasm) **[verify CPU-time limits for this on Workers]** | Open Graph images for every shared moment |
| Cloud layer refresh | Cron Worker | Fetch recent cloud imagery, re-project, write texture to R2 |
| Admin | Access-protected pages on the Worker | Moderation, claims review, featured dives |
| Abuse | Turnstile on every write | Bots |

### Presence privacy

- The client sends only an H3 cell at coarse resolution (about country-region size), derived on the client from the CDN's approximate location; no IP or coordinates are stored.
- A cell is shown only if it has at least 10 visitors; otherwise it's merged into its parent.
- Nothing about presence is persisted beyond a rolling 5-minute window.

## Performance budgets

| Budget | Target |
|---|---|
| First meaningful frame (globe visible) on 4G mid-range phone | < 3 s |
| JS before first frame (compressed) | < 350 KB |
| Data before first frame (compressed) | < 4 MB |
| Frame rate, M1 laptop, full scene | 60 fps |
| Frame rate, mid-range Android, WebGL2 | 30 fps |
| GPU memory, full scene, desktop | < 1 GB |
| Wall-screen mode, 72-hour run | No memory growth > 10%, no reload needed |

## Cost guardrails

- Home globe uses only our own static assets from R2 (no per-request third-party cost).
- Google 3D tiles: billed per root-tile session **[verify current pricing, free allowance and terms]**; cap dives per visitor per day, and fall back to imagery-over-terrain when a monthly budget is reached (a Worker flag).
- Durable Objects and Workers: presence sharded so a viral spike scales horizontally; heartbeats every 30 s, not every second.
- Monthly budget alarm at a fixed ceiling Hamza sets (see 09).

## Observability

- Privacy-friendly analytics (Cloudflare Web Analytics) plus a small custom event stream: renderer path (WebGPU/WebGL2/2D), fps buckets, dive count, listen count, share count. No personal data.
- Error reporting via a Worker endpoint, sampled.
- A public `/status` page: data build date, last cloud refresh, current renderer share.

## Repository layout (planned)

```
endless-adhan/
  apps/web/            front end (Vite)
  apps/worker/         API, presence, cards, cron
  packages/prayer/     reference maths + WGSL + worker paths + tests
  packages/tiles/      tile format, encoder, decoder
  pipeline/            data build scripts (OSM, cities, imagery, audio)
  docs/  research/
```
