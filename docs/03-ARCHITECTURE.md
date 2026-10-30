# 03 · Architecture

Revised after the Codex review (see 10). The main changes: prayer schedules are computed on the CPU in double precision and are the single source of truth. The GPU only *displays* them. The counter no longer depends on what is rendered. The dive uses its own canvas. Mobile memory has explicit budgets.

## Overview

```
 Build pipeline (GitHub Actions / container)            Browser
 ┌──────────────────────────────────────┐   ┌──────────────────────────────────────────────┐
 │ OSM extract → clean → classify → IDs │   │ Schedule engine (workers, float64)            │
 │ Authority profiles + timetables      │──▶│   → per-point event times (int32 minutes)     │
 │ Clouds (NetCDF → KTX2), audio xcode  │   │   → canonical event index → counter, ticker   │
 └──────────────┬───────────────────────┘   │ Globe canvas (Three.js WebGPURenderer→WebGL2) │
                │ R2 + CDN (versioned)       │ Dive canvas (3DTilesRenderer, Google tiles)   │
                ▼                            │ Audio graph (one foreground voice + chorus)   │
           data/v{n}/…                       └───────────┬──────────────────────┬──────────┘
                                                         │ WebSocket            │ HTTPS
                                          Durable Objects (presence)    Workers API + D1 + R2
```

Everything is hosted on Cloudflare (Pages, Workers, Durable Objects, D1, R2, Turnstile, Access). Heavy processing (cloud imagery, audio transcoding, OSM builds) runs in **GitHub Actions or a container job**, not in Workers. Workers' 128 MB memory limit rules them out for this.

## Front end

| Concern | Choice | Notes |
|---|---|---|
| Language/build | TypeScript, Vite | |
| UI shell | Preact + Signals, CSS tokens | |
| Globe | **Three.js `WebGPURenderer`** with TSL node materials and the node post-processing pipeline. It falls back to WebGL2 automatically. | Its manual still calls it experimental. No legacy `ShaderMaterial`/`onBeforeCompile`/`EffectComposer`: everything is written as node materials so both back ends work. |
| Capability check | Request adapter + device, check features and limits, handle `device.lost`, run a 1-second benchmark scene, then pick a quality tier | Never decide from `navigator.gpu` or the user agent alone |
| Dive | **3DTilesRendererJS** on a **separate canvas** that cross-fades over the globe canvas | One canvas can't host both a WebGPU and a WebGL2 context. The tiles core works on WebGPU, but several plugins (fading, batching, overlays) don't yet, so the dive canvas uses WebGL2 unless spike S1 proves the WebGPU path |
| Workers | A pool of web workers via RPC | Schedule engine, tile decode, card snapshots |
| URL state | `/at/<iso>?lat&lon&alt&mode&data=v{n}&calc=v{n}` | **Dataset and calculation versions are in every share link**, so a replayed moment doesn't change after a data refresh |

### Rendering layers (back to front)

1. **Stars:** NASA Deep Star Maps cube map, oriented to sidereal time.
2. **Sun and moon:** real positions per frame (CPU, cheap); moon phase from geometry.
3. **Earth surface:** a seasonal day texture (Blue Marble NG: a 2004 composite, used only as a seasonal backdrop, and the credits say so); Black Marble night lights; ocean specular mask; normal map; soft twilight blend at the terminator.
4. **Clouds:** a recent cloud layer, shown with its *observation-time range* and missing-data mask (05). Falls back to no clouds rather than a fake layer.
5. **Atmosphere:** precomputed scattering look-up tables (Bruneton-style) in TSL.
6. **Prayer field:** a **coarse time field**, not a solar-altitude threshold. The build computes each prayer's event time on a global grid (0.25°, using each cell's authority profile) and ships it as a small texture per day. The shader lights cells whose event is within the leading-edge window. **The bands are labelled illustrative.** The individual points carry the real schedules.
7. **Masjid points:** instanced points. Each one's state comes from the event times uploaded per day (int32 minutes from a fixed UTC epoch for that day, plus day offsets so ʿIshāʾ can cross midnight). The vertex shader only compares times. Screen-space sizing.
8. **Qibla lines:** great-circle arcs for a capped sample of active points (≤ 300 on phones).
9. **Presence glows** (post-launch, see 08).
10. **Post:** bloom, tone mapping. Each effect belongs to a quality tier.

### The dive

- **Prefetch on select:** as soon as a destination is chosen, the dive canvas creates (or reuses) the Google root session and begins fetching tiles. The camera holds above the target until coverage is adequate, then descends.
- **Precision:** camera and tile transforms are kept in float64 on the CPU. Geometry is rendered relative to a local origin near the target (subtracted *before* conversion to float32). Depth uses a logarithmic or reversed-Z buffer. At Earth-centred coordinates, float32 steps are about half a metre, so this is required.
- **Agreement:** the globe and the dive scene share the WGS84 ellipsoid, axes, units and colour space. The hand-off is a cross-fade between canvases at a fixed altitude, not a blend of NASA imagery with Google tiles in one image. (Google's terms restrict use "with or near a non-Google map"; we're asking Google in writing whether the cross-fade is acceptable. Until they confirm, the dive shows Google content only after the globe has faded out, with full Google branding.)
- **No live relighting** of Google tiles: they have lighting baked in. At night the dive shows the masjid card over a darkened view, without simulating artificial lights.
- **Coverage:** every featured destination is checked by hand for 3D coverage before it's listed. Where there's none, the dive stops at a regional altitude and shows the masjid card with a licensed photo (when we have one) instead of pretending.
- **Cost control:** reuse a root session for its ~3-hour lifetime across dives; cap root requests per visitor per day; a server-issued dive token, counted in a Durable Object, plus a Google Cloud quota cap as the hard stop (03 Cost).

## The schedule engine (canonical)

1. **Inputs per point:** latitude, longitude, authority profile id (04), optional masjid override.
2. **Engine:** a TypeScript implementation in float64, run in a worker pool. Per day it computes each point's events: Fajr, sunrise, Dhuhr, ʿAṣr, Maghrib, ʿIshāʾ, plus flags (high-latitude rule applied, authority timetable used, masjid-provided).
3. **Unavailable events** (twilight never reached) are detected explicitly and handed to the profile's high-latitude rule. An out-of-range `acos` is never clamped to invent an event.
4. **Authority timetables:** for profiles backed by a published timetable (JAKIM zones, MUIS, Diyanet, Habous, Algeria's ministry), the engine looks up the zone's published times instead of computing them (04).
5. **Throughput:** if the point count makes in-browser computation too slow (to be measured in spike S5), the build pipeline precomputes per-tile daily schedules for ±400 days and the client only fetches them. The GPU path is used only if measurements show it's needed, and must match the CPU output.
6. **Canonical event index:** from the day's schedules, build sorted arrays of event times per prayer. The counter, ticker, gap analysis and audio scheduler all read this index. **Rendering, culling, clustering and point budgets never change a count.**

## Audio engine (detail in 06)

- One `AudioContext`, created on the Listen press.
- **Foreground voice:** one complete recording, from its start or from a phrase boundary, played to its end. Captions follow its actual playhead.
- **Chorus layer (opt-in, reviewed):** at most 3 quiet background voices, also streamed.
- **Safari:** a known WebKit bug (276813) ignores `GainNode` changes on WebM Opus through `MediaElementSource`. So on WebKit we serve AAC/MP4 (or Ogg Opus if spike S3 shows it works), and test fades on real devices in week 1.
- **Memory:** streaming playback, never fully decoded buffers for long recordings (4 minutes of decoded 48 kHz mono is about 46 MB).
- **Listener basis:** a stable local tangent frame at the view centre (east/north/up), not the camera forward vector projected onto the globe, which breaks when looking straight down.

## Backend

| Piece | Product | Job |
|---|---|---|
| Static site and data | Pages + R2 + CDN, versioned prefixes | App, schedules, tiles, textures, audio |
| `/now` | Worker | Server time for clock sync |
| Presence (post-launch) | Durable Objects with WebSocket hibernation. Per-connection data in attachments; broadcasts on an **alarm**, not `setInterval` (which would stop the object from sleeping) | Coarse session counts |
| API | Worker + D1 | Claims, iqāmah times, voice submissions, moderation |
| Uploads | Presigned R2 upload (≤ 60 MB, so 6-minute WAV masters fit) → job queue → **container/Action transcoder** (FFmpeg, loudness, true-peak) → D1 status | |
| Share cards | **Client snapshot of the real globe** (canvas capture), uploaded and cached; a Satori-rendered text-and-map card as fallback for link previews. Arabic and Urdu tested in both paths | Satori can't draw the WebGPU globe |
| Clouds | Scheduled GitHub Action / container: fetch, mask, encode KTX2, upload with time-range metadata | |
| Admin | Access-protected | Moderation |

### Privacy (scoped honestly)

- **Our** systems store no visitor IPs or coordinates. Google receives request information during dives under its own terms, and the privacy page says so.
- Presence: coarse cells, a threshold of 10 *sessions* (we say "sessions", not "people"), counts updated on a 30-second cadence with small rounding, to limit differencing.

## Quality tiers and budgets

| Tier | Who | Textures | Points drawn | Effects |
|---|---|---|---|---|
| High | WebGPU desktop, passes benchmark | 8K day/night (KTX2), clouds 4K | all | bloom, scattering, qibla lines |
| Medium | WebGL2 desktop, recent phones | 4K | ≤ 300k (others aggregated *visually only*) | scattering, light bloom |
| Low | older phones, data-saver | 2K | ≤ 80k | none |
| 2D | fallback / no GPU | flat map | aggregated | none |

- Phone GPU memory target: < 350 MB total (one 8K RGBA texture is 128 MB uncompressed; with mipmaps about 171 MB. So phones never get 8K, and everything is compressed KTX2).
- Pixel ratio capped at 2 (1.5 on Low).
- First frame target: < 3 s on a good 4G connection for the Low tier; the first frame is the 2D-style globe silhouette, then upgrades. **These budgets are targets until spike S4 measures them.**

## Cost guardrails

- Google 3D tiles: 1,000 root requests free per month, then $6 per 1,000 (first tier). For example, 26,000 roots ≈ $150. Controls: session reuse, a per-visitor cap, server-issued dive tokens, **a Google Cloud API quota as the hard stop**, and a non-Google dive fallback (card plus regional view) when the quota is reached.
- **Billing jurisdiction:** the Google Cloud project must have a US billing address. New projects with EEA billing addresses can't use Photorealistic 3D Tiles. The billing account's address is what matters, not where the team is.
- Cloudflare: Workers Paid plan (the 10 ms CPU limit on Free is too low for cards and the API).

## Repository layout

```
endless-adhan/
  apps/web/            front end
  apps/worker/         API, presence, cards
  packages/schedule/   engine, authority profiles, tests
  packages/tiles/      formats
  pipeline/            OSM, timetables, clouds, audio (run in Actions/containers)
  spikes/              week-1 proofs (S1–S6)
  docs/  research/
```
