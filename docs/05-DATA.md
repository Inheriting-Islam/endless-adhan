# 05 · Data

Every source, what it's used for, its licence, and how it's built. Revised after the Codex review (findings and sources in 10).

## Sources

| Data | Source | Licence / terms | Use |
|---|---|---|---|
| Masjid locations and names | OpenStreetMap: `amenity=place_of_worship` + `religion=muslim`, plus `building=mosque`, nodes, ways (centroid) and relations | ODbL 1.0: attribution, share-alike on the derived *database* | Every point on the globe |
| Country boundaries | Natural Earth admin-0 (or geoBoundaries) | Public domain (Natural Earth) | Point → country → method |
| Time zones | timezone-boundary-builder | ODbL (derived from OSM) | Local display of masjid times |
| Cities (ticker, search) | GeoNames cities15000 | CC BY 4.0 | Ticker labels, search, fallback when a masjid has no name |
| Day Earth | NASA Blue Marble Next Generation (monthly) | NASA media: reusable with credit; no implied endorsement; check third-party credits per asset | Day surface. **These composites show 2004**, so they're used as a seasonal backdrop only, and say so |
| Night lights | NASA Black Marble (VIIRS), specific product credited | NASA media terms | Night side (a corrected composite, not live lights) |
| Recent clouds | **NASA SatCORPS Global Cloud Composite** (hourly, global, 3 km; v2 global from May 2026; early-access NetCDF). GIBS corrected reflectance is *not* a cloud mask (it includes land, snow and ocean) | NASA: free to use; latency unverified | Cloud shell, with its observation-time range and missing-data mask shown |
| Elevation | Terrarium/Mapzen terrain tiles on AWS Open Data | Mixed open licences; credit each source per Tilezen's attribution list | Normal maps, regional dive stops |
| Street-level 3D | Google Photorealistic 3D Tiles (Map Tiles API) | Third-party renderers allowed. Show Google branding plus per-tile copyright. Follow cache headers; no mirrors or offline copies. Billed per root request (1,000 free/month, then $6 per 1,000). **Use "with or near a non-Google map" is restricted, so the NASA→Google cross-fade needs Google's written OK.** No EEA billing address. Promo video ≤ 30 s | The dive |
| High-res imagery fallback | **None at launch.** EOX 2018+ is CC BY-NC-SA or paid (the commercial global product is about €6,000); Esri/Mapbox need paid licences; Sentinel-2 is 10 m (a building is about 2 pixels), too coarse for a street-level dive | — | The dive stops at regional altitude where there are no 3D tiles |
| Hijri calendar | Per-profile calendar basis (Umm al-Qura via `Intl`, Diyanet's calendar, local announcements) with local-Maghrib day change (04) | Built in + authority data | Hijri dates per place |
| Stars | NASA Deep Star Maps (SVS 4851) | NASA media terms | Background |
| Adhān text and translations | The adhān's words are standard; translations written in-house and reviewed | Ours | Captions |
| Muezzin recordings | 6–12 commissioned at launch (06); masjid uploads from R2 (07) | Per-recording release (06) | Audio |
| Authority timetables | JAKIM e-Solat zones, MUIS annual dataset, Diyanet, Habous monthly, Algeria's ministry, London Unified Timetable, and others found in M0 | **Terms checked per source before ingesting** | Timetable profiles (04) |

Attribution: a credits page listing every source product by product, and an on-screen overlay that shows **only what's currently visible**. When Google tiles are on screen, that means Google's required logo and the per-tile copyright text, not a generic one-line credit.

## OSM: the masjid pipeline

### Extract

1. Download the latest planet PBF (or Geofabrik continent extracts) weekly.
2. Filter for `amenity=place_of_worship` **AND** `religion=muslim` (set A), and `building=mosque` (set B). `osmium tags-filter` ORs its expressions, so the AND is done explicitly in a second pass (pyosmium), and objects pulled in only as references are excluded from counts.
3. Classify: **active** (A), **uncertain** (B only, because `building=mosque` describes how a building was built, and some are no longer used as masjids), **musallā** (`place_of_worship=musalla`, which includes standalone and outdoor prayer places; `indoor=room` + `level` for rooms). Exclude `disused:*`/`abandoned:*`/ruins.
4. Position: a point *inside* the footprint (pole of inaccessibility), not the centroid, which can fall outside a concave building.

**Count:** not yet measured (taginfo couldn't answer the AND). Run this in M0 and record `osm3s.timestamp_osm_base`:

```overpass
[out:json][timeout:900];
nwr["amenity"="place_of_worship"]["religion"="muslim"]->.a;
nwr["building"="mosque"]->.b;
.a out count; .b out count;
nwr.a["building"="mosque"] out count;
(.a;.b;); out count;
```

These are raw OSM objects, not distinct masjids; we publish the counts, exclusions and merges. 300k–1M remains a capacity envelope, not a measurement.

### Clean

- **Deduplicate (reviewable):** a node *inside* a mosque building way, or sharing its name within 30 m, merges into one record. Anything ambiguous goes to a review list instead of being merged automatically, because two congregations can be close neighbours. Every merge is logged.
- **Identity:** OSM identity = element type + 64-bit id. On top of that we keep our own stable uint32 surrogate id, so a masjid's page, voice and claims survive OSM edits (with replacement rules when objects are split or merged).
- **Names**: keep `name`, `name:ar`, `name:en`, `name:fr`, `int_name`; pick a display name per UI language.
- **Profile assignment:** by authority zone where we have one (JAKIM zones, etc.), then region, then country. In disputed areas, follow **known local timetable practice**, independent of the borders drawn; place labels stay neutral.

### Coverage honesty

OSM coverage varies hugely (dense in Türkiye and Indonesia, thin in parts of Africa and South Asia). The globe will under-represent some places. Mitigations:
- The explain layer says so and links to "add your masjid" (which, for unclaimed additions, goes to OSM itself; see 07).
- **No fabricated points.** We never add synthetic masjids to fill gaps.
- A **coverage view** shows mapping density honestly. (The population-estimate underglow is dropped: a national percentage multiplied by a population grid can't say where Muslims are.)

### ODbL obligations

The cleaned masjid tiles are a derived database of OSM. We will:
- Attribute OSM everywhere masjid data is shown.
- Publish the derived masjid database (the tiles plus a downloadable GeoPackage/CSV) under ODbL, with the build script.
- Claimed-masjid extras (iqāmah times, recordings) are **independently collected** and only *linked* to OSM records, so they can sit as a collective database (OSMF Collective Database Guideline). What decides it is independence, not a separate table. Any location corrections or additions derived from OSM go back to OSM, not into our tables. Provenance is recorded for every extra.

### Build output

```
data/
  global-aggregate.bin       all points: position (int32 fixed-point, ~1 cm), profile id, class, surrogate id. Global 16-bit longitude would be ~611 m steps, too coarse to select a building
  tiles/{z}/{id}.bin         per-tile points (see 03 for format)
  meta/{shard}.json          names and fields, sharded by id prefix
  methods.json               country → method, ʿAṣr school, high-latitude rule
  manifest.json              version, counts, build date, source hashes
```

Built by a GitHub Action weekly; uploaded to R2 with a versioned prefix, so clients pin a version per session.

## Earth textures

- Day: 12 monthly Blue Marble mosaics, cut into a cube-map or tiled at several levels (8K base, higher tiles streamed when zoomed).
- Night: Black Marble at 8K base.
- Encoded as KTX2 with Basis Universal (UASTC for normals, ETC1S for colour). Three.js's KTX2Loader supports both renderers: initialise the renderer, call `detectSupport`, pin loader and transcoder versions.
- Only the current month's day texture is loaded.

## Clouds

A scheduled **GitHub Action / container job** (hourly or 3-hourly) fetches the latest SatCORPS composite (NetCDF), derives a cloud-fraction mask plus a missing-data mask, encodes KTX2 at 4K and 2K, and writes them to R2 with the observation-time range. (A Worker can't do this: one 8192×4096 RGBA buffer alone is 128 MiB, the Worker memory limit.) The client shows "Clouds observed 11:00–14:00 UTC". If a run fails, the previous texture stays, and after 12 h the clouds are hidden rather than shown stale.

## Search

Client-side search over GeoNames cities and masjid names, loaded lazily (a compact prefix index per language). No server search.
