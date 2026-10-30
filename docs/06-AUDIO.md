# 06 · Audio

## The rule

**A voice is never altered in speed, pitch or content.** No music, no drones, no sound effects under or around it. Time on the globe can be compressed; a voice always plays at its natural pace from where it is in the adhān. Light, consistent loudness normalisation and gentle noise reduction are the only processing allowed.

Sound never autoplays. It starts only when the visitor presses Listen, and a single press stops it.

*(The etiquette of listening to a recorded adhān, and whether to show the response to each phrase, goes to scholarly review. See 09.)*

## Recordings

### Starter library (needed at launch)

We need a set of good recordings so every region has a voice before masjids upload their own.

- **Target:** 60–100 recordings, at least 3 per major region (West Africa, North Africa, Levant, Gulf, Türkiye, Iran, South Asia, Southeast Asia, East Africa, Europe, North America), covering both Fajr (with *aṣ-ṣalātu khayrun min an-nawm*) and the other prayers, and the main regional styles (Hijazi, Egyptian, Turkish makam, Maghribi, South Asian, West African).
- **Sources, in order of preference:**
  1. Recorded by consenting muezzins the team knows or can reach, with a signed release.
  2. Recordings licensed directly from masjids or muezzins.
  3. Openly licensed recordings (Wikimedia Commons, Freesound CC0/CC BY) **[verify that enough exist at usable quality and with clear licences]**.
- **Not acceptable:** recordings ripped from YouTube or apps, or anything without a clear licence and the muezzin's name.

### Each recording carries

- Muezzin name (or "Muezzin of X masjid" if they prefer), masjid, city, year, style tag.
- Prayer type (Fajr or general).
- Licence and the signed release on file.
- **Phrase timings:** the start time of each of the adhān's phrases, marked once by hand in a small tool (07), used for captions and for joining a voice at the correct phrase.

### Format

- Master: 48 kHz WAV kept privately in R2.
- Delivery: Opus at ~64 kbps mono, loudness-normalised to −16 LUFS, with an AAC fallback where Opus isn't supported. **[verify]**
- Mono source; the space comes from the 3D panning.

## Assigning voices to masjids

1. A claimed masjid with an approved upload uses its own voice.
2. Otherwise, the nearest starter recording from the same region and style, labelled clearly: *"Voice: Muezzin Ahmad, Tétouan (sample voice for this region)."* We never imply a sample is that masjid's own muezzin.

## The 3D mix

- **Listener:** at the camera, facing the camera's forward direction projected on the globe.
- **Placement:** each audible masjid's direction from the view centre is mapped to an azimuth around the listener; distance (great-circle, in km at the current zoom) maps to gain, with a smooth roll-off.
- **Channels:** at most 6. Priority = nearest to view centre, then most recent start, then featured.
- **Joining:** a voice starts at `now − adhānTime` into the recording, snapped back to the start of the current phrase (so we never start mid-word). If that offset is beyond the recording's end, it isn't played.
- **Fades:** 1.5 s in and out; never a hard cut.
- **Master:** a gentle limiter and a single shared, very light room reverb (send level low) so overlapping voices blend instead of clashing. **[decision: whether even a light shared reverb is acceptable under the "no alteration" rule; default is off]**

### Wave mode

When the scrubber runs fast, a new voice is triggered each time the leading edge of the active band crosses a new region (about every 15° of longitude), at the phrase it would be on. Older voices keep playing until they finish naturally. The listener hears a continuous, overlapping chorus moving around them.

### Follow mode

The camera rides the leading edge of one band; the mixer keeps whichever voices are nearest that edge.

## Captions

The adhān has fixed phrases (with the Fajr addition). Each phrase is shown in:
- Arabic (fully vowelled, typeset per the arabic-typesetting skill),
- transliteration,
- the visitor's language.

The caption track is driven by the phrase timings of the currently loudest voice. Captions are on by default, with a toggle.

## Testing

- Listening sessions on: AirPods (spatial on and off), cheap wired earbuds, laptop speakers, a phone speaker, a masjid's wall-screen speakers.
- 30-minute soak test with wave mode at full speed: no clicks, no memory growth, no runaway voice count.
- iOS: confirm audio keeps playing with the screen locked if the user wants it to (Media Session API), and stops cleanly when they press stop.
