# 02 · Experience

Everything a visitor can see and do, in the order they meet it.

## 1. The opening (first 8 seconds)

1. Black screen, silent. One line fades in: *"Right now, somewhere on Earth, the adhān is being called."*
2. The Earth fades in from darkness, already rotating at real speed, in its **true state at this moment**: day/night line, city lights on the night side, recent cloud cover, the moon in its real phase, and an atmospheric glow at the edge.
3. The five prayer bands draw in as thin glowing arcs, then masjid lights begin to flicker on along the active band.
4. The live counter appears at the bottom: **"14,212 masjids are calling the adhān right now."**
5. A single quiet button: **"Listen"** (with a headphones hint). Nothing plays until it is pressed.

If the device can't run the full globe, the opening is the same but rendered on the 2D map (section 10).

## 2. The globe (home view)

- **Camera:** starts facing the visitor's own longitude (approximate location from the CDN, never stored), slightly tilted so the terminator is visible. Drag to rotate, scroll or pinch to zoom, double-tap to centre on a point.
- **The bands:** each of the five prayers is a soft band of colour moving west. The leading edge is sharp (the adhān *now*); the trailing glow fades over the prayer's window.
  - Fajr: pale blue-white. Dhuhr: warm gold. ʿAṣr: amber. Maghrib: deep rose. ʿIshāʾ: indigo.
  - Colours are tuned so all five stay distinguishable for the common types of colour blindness, and each band also carries its name along the edge.
- **Masjid lights:** every masjid is a point. When its calculated adhān time arrives it blooms, holds for the length of an adhān (~3–4 min), then settles to a faint ember until the next prayer.
- **The ticker (left edge):** a calm stream of real events. "Adhān al-Maghrib: Dakar, Senegal." Tapping one flies there.
- **The counter:** live count of masjids calling now, with a breakdown by prayer on hover.
- **Your card (top right):** your next prayer, time until it, and "praying this hour with you: 9,842 masjids".
- **Qibla lines:** a toggle draws faint great-circle lines from active masjids to Makkah. At wide zoom they form a slowly shifting star converging on the Kaʿbah.
- **Makkah marker:** always subtly lit; clicking it flies to Masjid al-Ḥarām.

## 3. Listening: the chorus

**Normal mode (real time).** Pressing Listen starts the nearest active adhān to the visitor's view centre at its real progress (if Dhuhr began 40 s ago in Lagos, you join at 40 s). Other active adhāns within the view are mixed in quietly, placed in 3D by direction from the camera's centre:

- West of centre (already calling) → behind and to the side.
- East of centre (arriving next) → ahead, fading in.
- Distance sets loudness; a maximum of 6 simultaneous voices keeps it a chorus, not noise.

**Wave mode (time-lapse).** A scrubber lets you speed time up to 1 hour per second. The bands race around the globe. **The audio does not speed up.** Instead, each time the band crosses a new region, a new voice begins at natural speed, layered over the ones still sounding. The result is a continuous rolling chorus.

**Captions.** While a voice plays, the current phrase of the adhān appears in Arabic, transliteration and translation, synced by phrase timing (see 06).

**Follow mode.** "Follow the Maghrib wave" locks the camera to the leading edge of one band and keeps the chorus following it, west, for as long as you watch.

## 4. The dive

1. Click any masjid light (or a ticker item).
2. The camera flies on a smooth arc from orbit down to street level over 4–6 seconds. The globe imagery hands over to photoreal 3D map tiles as it descends.
3. You land in a framed shot of the actual building. If its next adhān is within 2 minutes, the dive is timed to land on it.
4. A panel opens: name (in original script and Latin), address area, today's five calculated times, the calculation method used and why, qibla bearing, and the muezzin recording if the masjid has uploaded one (with credit).
5. "Back to orbit" reverses the arc.

Where 3D tiles don't exist (much of the world), the dive lands on high-resolution satellite imagery with terrain instead, and says nothing apologetic about it.

**Featured dives** (hand-tuned camera paths): Masjid al-Ḥarām, Masjid an-Nabawī, al-Aqṣā, the Great Mosque of Djenné, Sultan Ahmed (Istanbul), Hassan II (Casablanca), Istiqlal (Jakarta), Faisal (Islamabad), Sheikh Zayed (Abu Dhabi), Masjid Touba (Senegal), Al-Qarawiyyin (Fez), East London Mosque, Islamic Center of Washington, Dearborn, a small masjid in Tétouan. At least one dive on each inhabited continent.

## 5. The scrubber and calendar

- A timeline at the bottom: drag to any time in the last or next 7 days; buttons for −1 h, now, +1 h; speed control (real, 1 min/s, 10 min/s, 1 h/s).
- A date picker for any date ±1 Hijri year, labelled in both calendars. The Hijri date shown is the Umm al-Qura date, with a note that local moon-sighting may differ by a day.
- Leaving "now" shows a clear "Viewing 14 Ramaḍān 1448, 18:40 UTC: Return to now" bar, so the live counter is never mistaken for a replay.

## 6. Seasons (auto-switch on the right dates, also selectable)

| Season | What changes |
|---|---|
| **Ramadan** | The Maghrib band becomes the **iftar wave**: counter reads "people breaking their fast right now" (estimated, with method shown). A second, cooler band marks the end of suḥūr at Fajr. The ticker adds "Iftar in Jakarta." Nightly Tarāwīḥ glow after ʿIshāʾ. |
| **Last ten nights** | Odd nights get a quiet marker after Maghrib; no claims about which night is Laylat al-Qadr. |
| **Day of ʿArafah** | The view opens on the plain of ʿArafah, with the pilgrims' day from Fajr to Maghrib shown on the timeline. |
| **ʿĪd** | The ʿĪd prayer wave (calculated as the ishrāq/ḍuḥā window, labelled approximate) with takbīr captions. |
| **Every Friday** | The Dhuhr band becomes the **Jumuʿah band**, with its own colour and counter. |

## 7. "With you" and share cards

- At any moment, "Share this moment" builds a card: the globe at that instant from the visitor's side, the active band, and a line like *"Maghrib, 30 October 2026: I prayed in Tétouan alongside 9,842 masjids."*
- Cards are rendered on the server so they look right in WhatsApp, X, LinkedIn and iMessage previews. Each card links back to that exact moment (`/at/2026-10-30T17:41Z?lat=…`).
- Location in cards is the visitor's chosen city, never coordinates.

## 8. Phone qibla mode

On a phone: "Point to Makkah." The camera switches to a first-person horizon view using the compass and tilt sensors, with the qibla direction marked. The band you're in is shown arriving over the eastern horizon and leaving to the west. If the compass is unreliable, it says so and shows a calibration hint instead of a wrong arrow.

## 9. Masjid pages and wall screens

- Every masjid has a page (`/m/<id>`) with its card, its times, and a "this is my masjid" claim button (see 07).
- **Wall-screen mode** (`/m/<id>/screen`): full-screen, landscape, designed to be read from across a room. It shows the next prayer and countdown, the masjid's own iqāmah times if claimed, the globe turned so their city is centred, the active band, and the live counter. It runs for days without a reload and recovers by itself from network loss.

## 10. Fallbacks

| Device | What runs |
|---|---|
| Recent laptop/desktop, WebGPU | Everything |
| WebGL2 only | Full globe, CPU-computed times in workers, lower point budget |
| Low-end phone or data-saver | 2D map mode: flat projection, bands and counter, ticker, audio, no dive |
| No JavaScript / bots | A static page with today's explanation, the counter as of the last build, and a link to the share card |

## 11. Explain layer

A small "What am I looking at?" button opens a calm side panel:
- What the adhān is and what its words mean.
- Why the bands move and why they're not straight lines (latitude and season).
- How the times are calculated and why your masjid may differ.
- Where the data comes from, with attributions.
All of it is pending scholarly review until signed off.

## 12. Languages

At launch: English, Arabic (full RTL), French, Urdu, Indonesian, Turkish, Malay, Bengali. Masjid names are shown in their original script with a Latin transliteration when OSM has one.

## 13. Accessibility

- Reduced motion: no camera flights (cuts instead), no band shimmer.
- Screen readers: the ticker and counter are an `aria-live="polite"` region, rate-limited to one announcement every 30 s.
- All controls keyboard-reachable; visible focus.
- Captions on every voice.
