# 05 · Data

Every source, what it's used for, its licence, and how it's built. Items marked **[verify]** are for Codex.

## Sources

| Data | Source | Licence / terms | Use |
|---|---|---|---|
| Masjid locations and names | OpenStreetMap: `amenity=place_of_worship` + `religion=muslim`, plus `building=mosque`, nodes, ways (centroid) and relations | ODbL 1.0: attribution, share-alike on the derived *database* | Every point on the globe |
| Country boundaries | Natural Earth admin-0 (or geoBoundaries) | Public domain (Natural Earth) | Point → country → method |
| Time zones | timezone-boundary-builder | ODbL (derived from OSM) | Local display of masjid times |
| Cities (ticker, search) | GeoNames cities15000 | CC BY 4.0 | Ticker labels, search, fallback when a masjid has no name |
| Day Earth | NASA Blue Marble Next Generation (monthly) | NASA imagery: free to use with credit **[verify]** | Day surface |
| Night lights | NASA Black Marble (VIIRS) | Same **[verify]** | Night side |
| Recent clouds | NASA GIBS (daily VIIRS/MODIS corrected reflectance or a cloud layer) and/or geostationary composites **[verify which layer gives near-real-time global cloud with the shortest latency, and its terms]** | NASA EOSDIS open data **[verify]** | Cloud shell, refreshed every few hours |
| Elevation | Terrarium/Mapzen terrain tiles (SRTM, GMTED etc.) on AWS Open Data | Mixed open licences, attribution required **[verify]** | Normal maps, imagery-over-terrain dives |
| Street-level 3D | Google Photorealistic 3D Tiles (Map Tiles API) | Google Maps Platform terms: attribution and logo shown, caching limits, no scraping, billing per session **[verify current terms, especially: use in a non-Google renderer, mixing with other base maps, and caching]** | The dive |
| High-res imagery fallback | Esri World Imagery or Mapbox satellite, or Sentinel-2 cloudless (EOX) **[verify which has terms compatible with a free public site at scale; prefer Sentinel-2 cloudless if the resolution is acceptable]** | Varies | Dive where no 3D tiles exist |
| Hijri calendar | `Intl.DateTimeFormat` with `islamic-umalqura` | Built in | Hijri date display |
| Stars | ESA Gaia / NASA Deep Star Maps | Free with credit **[verify]** | Background |
| Adhān text and translations | The adhān's words are standard; translations written in-house and reviewed | Ours | Captions |
| Muezzin recordings | Uploaded by masjids with consent (07); a starter set commissioned or licensed (06) | Per-recording licence to us | Audio |

Attribution for all of the above appears on a credits page and in a small corner overlay ("© OpenStreetMap contributors · NASA · Google" as applicable to what's on screen).

## OSM: the masjid pipeline

### Extract

1. Download the latest planet PBF (or Geofabrik continent extracts) weekly.
2. Filter with `osmium tags-filter` for:
   - `amenity=place_of_worship` with `religion=muslim`
   - `building=mosque` (even without amenity)
   - Exclude `disused:*`, `abandoned:*`, `historic=ruins` unless still tagged active.
3. For ways and relations, take the centroid of the footprint (and keep the footprint for featured masjids).

**Expected count:** unknown until measured. **[verify: current count of OSM features matching the filter above, e.g. from taginfo or an Overpass count]**. Plan for 300k–1M.

### Clean

- **Deduplicate**: a node and a building way for the same masjid within 50 m → one record (prefer the one with a name).
- **Musallā vs masjid**: OSM tags `place_of_worship` loosely (prayer rooms in airports, universities). Keep them, but flag `musalla` when tagged `place_of_worship=musalla`/room-level or inside another building, and let the UI filter. **[verify common tagging for prayer rooms]**
- **Names**: keep `name`, `name:ar`, `name:en`, `name:fr`, `int_name`; pick a display name per UI language.
- **Country**: point-in-polygon against admin-0; points in disputed areas get the de facto administering country's method only for calculation, with no political label in the UI.

### Coverage honesty

OSM coverage varies hugely (dense in Türkiye and Indonesia, thin in parts of Africa and South Asia). The globe will under-represent some places. Mitigations:
- The explain layer says so and links to "add your masjid" (which, for unclaimed additions, goes to OSM itself; see 07).
- **No fabricated points.** We never add synthetic masjids to fill gaps.
- Optional density layer: a faint population-weighted Muslim population estimate (Pew-style country figures × population grid) shown as a soft underglow, labelled as an estimate, so thinly mapped regions don't look empty. **[verify a usable, licensable population grid: e.g. WorldPop or GHS-POP]**

### ODbL obligations

The cleaned masjid tiles are a derived database of OSM. We will:
- Attribute OSM everywhere masjid data is shown.
- Publish the derived masjid database (the tiles plus a downloadable GeoPackage/CSV) under ODbL, with the build script.
- Keep claimed-masjid extras (iqāmah times, voices) in a separate database, not merged into the OSM-derived one, so they aren't forced under share-alike. **[verify this "collective database" reading of ODbL is sound]**

### Build output

```
data/
  global-aggregate.bin       all points, positions only, coarse quantisation
  tiles/{z}/{id}.bin         per-tile points (see 03 for format)
  meta/{shard}.json          names and fields, sharded by id prefix
  methods.json               country → method, ʿAṣr school, high-latitude rule
  manifest.json              version, counts, build date, source hashes
```

Built by a GitHub Action weekly; uploaded to R2 with a versioned prefix, so clients pin a version per session.

## Earth textures

- Day: 12 monthly Blue Marble mosaics, cut into a cube-map or tiled at several levels (8K base, higher tiles streamed when zoomed).
- Night: Black Marble at 8K base.
- Encoded as KTX2 with Basis Universal (UASTC for normals, ETC1S for colour) so GPUs keep them compressed. **[verify Three.js KTX2 loader support on the WebGPU renderer]**

## Clouds

A cron Worker (every 3 h) fetches the most recent global cloud imagery, re-projects it to equirectangular, converts to a single-channel cloud mask, encodes it, and writes `clouds/latest.ktx2` plus a timestamp. The client shows "Clouds as of 14:00 UTC". If the fetch fails, the previous texture stays. **[verify: whether this re-projection fits in Worker CPU limits, or whether it must run in a GitHub Action / container instead]**

## Search

Client-side search over GeoNames cities and masjid names, loaded lazily (a compact prefix index per language). No server search.
