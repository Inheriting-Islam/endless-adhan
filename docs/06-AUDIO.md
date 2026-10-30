# 06 · Audio

Revised after the Codex review. The old "new voice at every crossing, all finishing naturally, max 6 channels" design was mathematically impossible: at one hour per second it would need ~180 voices at once. Listening is now **decoupled from simulated time**. The default is **one complete voice**.

## The rules

1. **A voice is never altered** in speed, pitch or content. No music, drones or effects. Only loudness normalisation, true-peak limiting and gentle noise reduction on the master.
2. **Sound never autoplays.** One press starts it, one press stops it.
3. **The default is one complete foreground voice**, start to finish.
4. **The chorus is a separate, opt-in mode** that ships only if the reviewing scholar hears the real behaviour and approves it (D3 in 09).
5. **No adhān for prayers that don't have one.** ʿĪd and Tarāwīḥ are explained visually, with no audio from the five-prayer model. Takbīr for ʿĪd only with reviewed recordings and approval.
6. **Wall screens are silent by default.**

## Listening modes

### 1. Listen (default)
- Picks a masjid near the view centre whose calculated or scheduled time has just begun.
- Plays its voice (its own if uploaded, else a labelled regional sample) **from the beginning**. If the time began more than a phrase ago, it still starts from the beginning, and the card says "Calculated Maghrib began 1 min ago in Dakar."
- Captions follow the actual playhead.
- When it ends, there's silence and a gentle "Listen to the next one?", which goes to the next masjid entering its time, usually to the east of the visitor's view on the same band. (**Direction, corrected:** for places otherwise alike, eastern places reach each prayer *earlier*, and western ones later. The band moves west.)

### 2. Journey (the signature moment)
- A named, consenting muezzin's complete recording plays while the camera travels from orbit down to his community, with stable captions and full credit. This is Codex's top-ranked idea and our launch hero moment.
- Curated: 6–12 journeys at launch, one per region where we have a commissioned recording.

### 3. Relay (curated continent relay)
- 5–7 editorial stops along one prayer's frontier (e.g. the Maghrib frontier from Jakarta to Dakar). Each stop plays **one complete call**. Between calls there's a brief silence while the camera moves on. No stacking.

### 4. Chorus (opt-in, pending approval)
- At most **one foreground voice plus two quiet background voices**, all at natural speed, each complete or entered only at a phrase boundary.
- Placement in 3D sound comes from each voice's *event time* relative to the foreground: earlier calls (east) on one side, later ones (west) on the other, using a stable east/north/up frame at the view centre.
- If not approved, it doesn't ship. The rest of the experience doesn't depend on it.

### Time-lapse and audio
When the scrubber runs faster than real time, **audio doesn't try to follow.** The foreground recording keeps playing to its end while the visuals accelerate; the next voice is chosen from wherever the timeline is when it ends.

## Recordings

### Starter library
- **Launch minimum: 6–12 commissioned, complete recordings** (Fajr and non-Fajr where possible) from named, consenting muezzins in different regions. Then grow.
- Sources in order: (1) recorded through the team's own network, (2) licensed directly from masjids, (3) open licences only if complete, named and of good quality. Codex found the available Commons/Freesound examples are short, unnamed or ambient field recordings, so we don't plan on them.
- **Never:** recordings taken from YouTube or apps.

### The release covers, explicitly
- Streaming on the site and in share media.
- Spatial placement and (if approved) overlapping playback.
- Starting at a phrase boundary.
- Use as a labelled regional sample for other masjids.
- Promotional use (with the 30-second limit for any footage containing Google tiles, see 08).
- **Withdrawal:** removal from the site and CDN within 24 hours. Media already shared by others can't be recalled, and the release says so plainly. (This replaces "perpetual licence" wording that contradicted withdrawal.)

### Per recording
Muezzin name (or chosen credit), masjid, city, year, style, prayer type, adhān variant (Sunni / Shīʿa, see 09 D8), licence and release on file, phrase timings, and loudness/true-peak report.

### Format
- Masters: 48 kHz WAV, private in R2.
- Delivery: Opus (WebM/Ogg) for Chromium/Firefox; **AAC in MP4 for WebKit** until spike S3 proves Opus fades work there (WebKit bug 276813: gain changes ignored on WebM Opus via `MediaElementSource`).
- Streamed, never fully decoded into memory.
- Targets: ~64 kbps mono, −16 LUFS integrated, −1 dBTP. Confirmed by listening tests, not assumed.

## Captions
Arabic (fully vowelled, typeset per the arabic-typesetting skill), transliteration, translation. Variant-aware (Fajr addition; Shīʿa variant with approved text). Driven by the foreground voice's playhead.

## Mobile and lifecycle
- iOS/Android: handle interruptions (calls, other apps), route changes (headphones out), and the page being backgrounded. **Media Session gives lock-screen controls, but doesn't guarantee playback continues.** The UI recovers cleanly and says "paused" honestly.
- Test matrix: AirPods (spatial on/off), wired earbuds, laptop speakers, phone speaker, a TV.
- 30-minute soak in Listen and Relay: no clicks, no memory growth.
