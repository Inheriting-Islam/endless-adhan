# 02 · Experience

Everything a visitor can see and do, in the order they meet it. Revised after the Codex review: honest wording throughout, the direction of travel corrected, one complete voice by default, and no invented adhāns for seasons. **R1** = Release 1 (Ramadan), **R2** = Release 2 (ʿArafah); see 08.

## 1. The opening (R1)

1. Black screen, silent. One line fades in: *"Right now, somewhere on Earth, a prayer time is beginning."* (Final wording follows the gap analysis in 04.)
2. The Earth fades in at this moment's true geometry: day/night line, sun and moon positions and the moon's phase, city lights on the night side, recent clouds (with their observation time), and the atmosphere's glow.
3. The prayer frontiers draw in, then masjid lights begin to bloom along them.
4. The counter appears: **"14,212 mapped masjids are entering their calculated prayer time now."**
5. One quiet button: **"Listen"**. Nothing plays until it is pressed.

On devices that can't run the globe, the same opening plays on the 2D map.

## 2. The globe (R1)

- **Camera:** starts facing the visitor's approximate longitude (from the CDN, not stored), tilted so the terminator shows.
- **Prayer frontiers:** five soft bands, drawn from a coarse time field built from each region's authority profile. They are **labelled illustrative**; the points carry the real schedules. The bands move **west**. Eastern places reach each prayer first.
  - Fajr: pale blue-white. Dhuhr: warm gold. ʿAṣr: amber. Maghrib: deep rose. ʿIshāʾ: indigo. All five stay distinguishable with common colour-vision differences, and each band carries its name.
- **Masjid lights:** bloom when their time begins (4 min), glow while recent (20 min), then settle to an ember. Points with masjid-provided adhān times use those, and are marked.
- **Ticker:** "Calculated Maghrib began · Dakar, Senegal." Tapping one flies there.
- **Counter:** honest wording, a breakdown by prayer, and a link to "how we count".
- **Your card:** your next calculated prayer and time until it (your local profile, which you can change; your change affects your card only, **never the global counter**).
- **Qibla convergence:** a toggle reveals a restrained sample of great-circle directions converging on Makkah, then traces your own city's. Labelled "directions to the qibla", not worship.
- **Makkah:** subtly lit; clicking flies to the Masjid al-Ḥarām dive.
- **Coverage view:** shows where OpenStreetMap mapping is thin, so empty areas read as missing data, not missing Muslims.

## 3. Listening (R1, details in 06)

- **Listen:** one complete adhān from a masjid near the view centre that has just entered its time. It plays from the beginning, with captions following the voice. It ends in silence with "Listen to the next one?"
- **Journey:** a named muezzin's complete recording while the camera travels from orbit to his community. **The hero moment.**
- **Relay:** 5–7 curated stops along one frontier, one complete call each, with silence between.
- **Chorus:** opt-in, at most three voices at natural speed. **Ships only if approved** (09 D3).
- Time-lapse never changes audio: the voice plays out at its natural pace while the visuals speed up.

## 4. The dive (R1: 3–5+ audited destinations; R2: more)

1. Choose a featured masjid (or one in a covered area). Tiles start loading immediately; the camera holds above the target until it's ready.
2. The globe fades out, and the Google photoreal view fades in with Google's branding. From orbit to the building takes 4–6 seconds.
3. The masjid card: name in original script and Latin, today's times with **their source** (authority timetable / calculated with method X / masjid-provided), qibla bearing, its voice if it has one.
4. Where there's no 3D coverage, the dive stops at regional altitude and shows the card (with a licensed photo if we have one).

**Candidate destinations** (each must pass the coverage audit in spike S1): Masjid al-Ḥarām, Masjid an-Nabawī, al-Aqṣā, Great Mosque of Djenné, Sultan Ahmed, Hassan II, Istiqlal, Faisal, Sheikh Zayed, Grand Mosque of Touba, al-Qarawiyyīn, East London Mosque, Islamic Center of Washington, Islamic Center of America (Dearborn), a masjid in Tétouan.

## 5. Timeline and calendar (R1)

- Scrubber ±7 days; −1 h / now / +1 h; speeds up to 1 h/s.
- Date picker across a Hijri year. **Hijri dates are shown per place**: the religious day begins at local Maghrib, and different profiles follow different calendars, so the globe can show two Hijri dates at once. Upcoming months not yet announced are labelled "expected".
- Leaving "now" shows "Viewing … · Return to now".

## 6. Seasons

| Season | What changes | Release |
|---|---|---|
| **Ramadan** | The Maghrib frontier is presented as **the iftar time moving west**, labelled "calculated iftar (Maghrib) time", with no estimate of people fasting. Fajr frontier labelled "end of suḥūr time (calculated)" | R1 |
| **Last ten nights** | Quiet markers on odd nights, per each profile's calendar. No claim about which night is Laylat al-Qadr | R1 |
| **ʿĪd** | A visual explainer of the ʿĪd prayer; **no adhān audio** (there is none for ʿĪd). Reviewed takbīr recordings only if approved | R1 explainer |
| **Day of ʿArafah** | Opens on the plain of ʿArafah, with the day on the timeline, calendar-aware | R2 |
| **Friday** | Masjid-provided Jumuʿah times are shown as Jumuʿah. Elsewhere it reads "Dhuhr (Friday)". No invented Jumuʿah band | R1 |

## 7. Sharing (R1)

- **"Your sunset, the world's sunset":** your chosen city pulsing on the Maghrib frontier. Export as a still image or a silent loop showing time, method and data date. Wording: *"Maghrib in Tétouan, 30 Oct 2026, alongside 9,842 mapped masjids entering Maghrib this hour."* There are **no "I prayed" claims** written for the user.
- **A full day's light trail:** a luminous trace of every mapped prayer event across a day, revealed as one image.
- **Season comparison:** your city at both solstices: why the frontier bends, and where high-latitude rules take over.
- Cards are a snapshot of the real globe taken in the browser, cached, with a server-rendered fallback for link previews. Links pin the data and calculation versions.

## 8. Masjid pages and wall screens

- `/m/<id>` card and times with sources (R1). Self-serve claims arrive in R2 (07); before that, onboarding is by hand.
- `/m/<id>/screen` (R1): readable across a room. Next prayer + countdown dominate. **Silent by default**, animation level set by the masjid, runs ≥ 72 h with no reload, survives network loss. No Google content in its offline cache.

## 9. Phone qibla mode (R2)

A first-person horizon view using the compass, with the qibla marked and the visitor's frontier coming over the horizon. If the compass is unreliable, it says so instead of pointing wrongly.

## 10. Fallbacks (R1, built first)

| Device | Experience |
|---|---|
| WebGPU, passes benchmark | High tier |
| WebGL2 / recent phones | Medium tier |
| Older phones, data-saver | Low tier |
| No GPU / failed benchmark | 2D map: frontiers, counter, ticker, Listen, cards; no dive |
| No JavaScript / bots | Static explainer + last-build counter + card |

## 11. "How we know" (R1)

Tap any light: its source (OpenStreetMap object, last edit), the schedule's status (authority timetable / calculated / masjid-provided), method or profile, calendar basis, data date. Plus the explain panel: what the adhān says and means, why the frontiers bend, why your masjid may differ, data credits.

## 12. Languages

R1: English + Arabic (full RTL from milestone M2). R2: French, Urdu, Indonesian, Turkish, Malay, Bengali, with native-speaker QA.

## 13. Accessibility (R1, designed in from M2)

Reduced motion (cuts, no shimmer); `aria-live="polite"` counter and ticker, at most one announcement every 30 s; full keyboard use; captions on by default.
