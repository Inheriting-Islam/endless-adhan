# 10 · Codex validation

**Reviewer:** OpenAI Codex (CLI, web search on, high reasoning effort), 30 October 2026.
**Full report with every source URL:** [`research/codex-validation-raw.md`](../research/codex-validation-raw.md). The prompt it was given: [`research/codex-prompt.md`](../research/codex-prompt.md).

## Verdict

> "The globe is technically viable. The complete fourteen-week plan is not credible for one person contributing 15–20 hours a week… The largest problem is **what the product claims to know**."

Both points were right, and the plan has been changed to answer them. The scope is still complete; the timeline and the claims are now honest.

## What it found wrong, and what we changed

### The claims
| Finding | Change | Where |
|---|---|---|
| Calculated prayer entry ≠ scheduled adhān ≠ iqāmah ≠ actual activity (East London Mosque calls 15 min before congregation) | Five-event model; counter reads "mapped masjids entering their calculated prayer time now"; no "calling", "praying" or "fasting" claims | 01, 02, 04 |
| "I prayed alongside…" and "people breaking their fast" assert behaviour we can't measure | Share wording rewritten; iftar shown as calculated Maghrib time | 02 |
| The gap analysis can't prove "endless" literally | Name kept as a poetic title, with what the analysis shows written beside it | 01, 04 |
| A population underglow implies where Muslims are | Dropped; replaced by an honest OSM coverage view | 05, 09 |

### Prayer times
| Finding | Change |
|---|---|
| **Malaysia** Fajr changed to 18° (2019); Malaysia must be split from Singapore | Corrected; JAKIM and MUIS are timetable profiles |
| **Algeria** preset is 18°/17°, not 18°/18° | Corrected |
| **Türkiye**: Diyanet uses first-shadow ʿAṣr, not Ḥanafī | Corrected; Diyanet is a timetable profile |
| UK and Nordic "defaults" were wrong (London uses the Unified Timetable with Hizbul Ulama; Norway uses one-seventh / nearest normal place) | Region profiles; Sweden/Denmark/Finland are an M0 research task |
| Library presets ≠ national practice; a constant per-country offset can't fix seasonal or zone differences | **Authority profiles**, versioned, with timetable ingestion where published |
| Tehran isn't a proxy for all Shīʿa communities | Noted; D8 expanded |
| Moonsighting Committee is seasonal for Fajr *and* ʿIshāʾ | Implement the full method |
| No unconditional solar-accuracy claim is possible | Removed; measured error against timetables reported instead |
| Hijri dates change at local Maghrib and differ by country | Per-profile calendar basis; multiple Hijri dates on the globe |
| Calculated Dhuhr doesn't identify Jumuʿah | Only masjid-provided Jumuʿah times are shown as Jumuʿah |

### Architecture
| Finding | Change |
|---|---|
| A solar-altitude surface shader can't express ʿAṣr, fixed-interval ʿIshāʾ, timetables or overrides | Coarse time field from authority profiles; bands labelled illustrative |
| **I had the direction backwards**: eastern places reach each prayer first | Fixed everywhere; audio placement comes from event times |
| GPU-computed times: f32 trig accuracy not guaranteed | CPU float64 schedules are canonical; the GPU only displays them |
| Counter via GPU readback would change with culling and clustering | Canonical event index, independent of rendering |
| One canvas can't host both WebGPU and WebGL2 | Separate dive canvas with a cross-fade |
| Earth-scale float32 ≈ 0.5 m steps | float64 transforms, local origin before conversion, log/reversed-Z depth |
| Several 3D-tiles plugins don't work on WebGPU | Dive canvas on WebGL2 unless spike S1 proves otherwise |
| Mobile memory (8K texture = 128 MB; decoded audio 46 MB per 4 min) | Quality tiers with explicit budgets; streamed audio |
| Clouds and audio transcoding can't run in Workers (128 MB) | GitHub Actions / container jobs |
| Durable Object `setInterval` stops hibernation | Alarms + connection attachments |
| Satori can't render the WebGPU globe | Client snapshot + Satori fallback |
| 10 MB upload cap vs. WAV masters (34.6 MB for 6 min) | 60 MB |
| Daily wall-screen reload contradicted the 72 h target | One contract: no timed reloads, fault watchdog only |
| uint16 global quantisation ≈ 611 m; uint32 OSM ids are wrong | int32 fixed-point positions; type + 64-bit OSM id + our surrogate id |
| Share links would change after a data rebuild | Data and calculation versions in every link |

### Audio
| Finding | Change |
|---|---|
| "New voice per crossing + all finish naturally + max 6 channels" is impossible (~180 voices at 1 h/s) | Listening decoupled from simulated time; one complete voice by default |
| Overlapping and partial calls are an adab question, not settled by "no pitch shift" | Chorus only behind a flag and only if the scholar approves after hearing it |
| WebKit bug 276813: gain changes ignored for WebM Opus via `MediaElementSource` | AAC on WebKit until spike S3 proves otherwise |
| Media Session doesn't guarantee lock-screen playback | Honest pause/recovery UI |
| Commons/Freesound examples are short, unnamed or ambient | Commission 6–12 complete recordings |
| "Perpetual licence" contradicted withdrawal | Release covers each use explicitly; revocable for the site |
| No adhān exists for ʿĪd or Tarāwīḥ | No audio for those; visual explainers only |

### Data and licences
| Finding | Change |
|---|---|
| Blue Marble NG depicts 2004 | Used and labelled as a seasonal backdrop |
| GIBS corrected reflectance isn't a cloud mask | NASA SatCORPS Global Cloud Composite as the candidate |
| EOX 2018+ is non-commercial or paid (~€6k); Esri/Mapbox need licences; Sentinel-2 is 10 m | No imagery fallback at launch; the dive stops higher |
| `building=mosque` ≠ active masjid; osmium ORs its expressions | Active / uncertain / musallā classes; explicit AND; Overpass count query ready |
| ODbL: what matters is independence, not a separate table | Rewritten |
| Generic "© OSM · NASA · Google" credit is not enough | Google logo + per-tile copyright when visible; credits product by product |

### Google 3D tiles
| Finding | Change |
|---|---|
| Pricing: 1,000 root requests free, then $6 per 1,000 (26k ≈ $150) | Session reuse, dive tokens, Google quota as the hard stop |
| "With or near a non-Google map" clause makes the NASA→Google cross-fade uncleared | Written query to Google; Google-only frames until answered |
| New projects with EEA billing addresses can't use the API | Bill through the US (Georgia) LLC |
| Promo video limit is 30 s | Launch film keeps Google footage ≤ 30 s |

### Plan and timeline
| Finding | Change |
|---|---|
| Full scope ≈ 22–36 engineering weeks, not 14 | One continuous build, two releases: **Ramadan (~28 Jan 2027)** with the full experience, **ʿArafah (~May 2027)** with the full community platform |
| Risky integrations came too late (Google in weeks 8–10, fallback in M3, RTL at the end) | Seven spikes in the first 10 days; 2D mode first; Arabic/RTL from M2 |
| The cut order was too timid | Release 1 has no self-serve writes at all; masjids onboarded by hand |
| "Pending scholarly review" is not a launch gate for core behaviour | Approve or remove: listening, calendar transitions, worship-adjacent copy |
| Inclusion disputes (Ahmadiyya, sectarian reports, disputed territories) | Published inclusion policy, named adjudicator, local timetable practice independent of borders |

## Ideas from Codex adopted

| Codex rank | Idea | Status |
|---|---|---|
| 1 | One complete voice, one masjid, one journey | **Adopted as the hero moment** (Journey mode) |
| 2 | "Your sunset, the world's sunset" share | Adopted (R1) |
| 3 | A full day's light trail | Adopted (R1) |
| 4 | Global view plus precise local card | Adopted (dive fallback + masjid card) |
| 5 | Season comparison | Adopted (R1) |
| 6 | Curated continent relay | Adopted (Relay mode) |
| 7 | "How we know" panel + coverage view | Adopted (R1) |
| 8 | Qibla convergence reveal | Adopted, replacing plain qibla lines |

## Still unverified (to settle in M0)

- The real OSM masjid count (query ready in 05).
- Exact current official rules for every authority profile, and the terms for each timetable source.
- SatCORPS composite latency in practice.
- Google's written answer on the cross-fade.
- Nordic (Sweden, Denmark, Finland) and French high-latitude/method practice.
- Every performance budget in 03 (spikes S2, S4).
