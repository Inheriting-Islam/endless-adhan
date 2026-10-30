# Official timetables vs our formula presets

Generated 2026-10-30 23:50 UTC by `pipeline/timetables/compare.mjs`. Each cell: **max |Δ| / mean |Δ| (mean signed Δ)** in minutes, Δ = official − formula, over every date the timetable covers. The formula is the country preset masjids used before ingestion (`COUNTRY_PROFILE`), computed at the city point. docs/04 acceptance for timetable profiles is ±1 min once ingested — after ingestion assigned masjids use the official times exactly; these numbers measure how far the presets were off (and where a zone covers a large area, how far a point is from the zone's reference).

## Summary (main cities pooled)

| Authority | preset | Fajr | Sunrise | Dhuhr | ʿAṣr | Maghrib | ʿIshāʾ |
|---|---|---|---|---|---|---|---|
| JAKIM e-Solat (Jabatan Kemajuan Islam Malaysia) | jakim | 3 / 1.2 (+1.2) | 3 / 1.3 (−0.9) | 4 / 2.1 (+2.1) | 3 / 1.1 (+1.1) | 4 / 1.1 (+1.1) | 4 / 1.2 (+0.8) |
| MUIS (Majlis Ugama Islam Singapura) via data.gov.sg | muis | 1 / 0.3 (+0.0) | 1 / 0.3 (+0.1) | 1 / 0.3 (+0.2) | 1 / 0.3 (+0.3) | 1 / 0.3 (+0.2) | 1 / 0.3 (+0.2) |
| London Unified Prayer Timetable (londonsalahtimes.com) | mwl-seventh | 62 / 21.7 (−6.5) | 6 / 3.0 (−3.0) | 6 / 4.0 (+4.0) | 4 / 2.0 (+2.0) | 5 / 3.0 (+3.0) | 26 / 13.5 (−9.4) |
| Ministère des Habous et des Affaires Islamiques (Maroc) | morocco | 1 / 0.4 (−0.4) | 6 / 3.9 (−3.9) | 6 / 5.1 (+5.1) | 1 / 0.3 (+0.3) | 7 / 4.9 (+4.9) | 1 / 0.1 (+0.1) |

## JAKIM e-Solat (Jabatan Kemajuan Islam Malaysia)

Source: https://www.e-solat.gov.my/ · fetched 2026-10-30 · covers 2026-10-01 → 2026-12-31 (92 days) · tz Asia/Kuala_Lumpur · preset compared: `jakim`

| City | zone | Fajr | Sunrise | Dhuhr | ʿAṣr | Maghrib | ʿIshāʾ |
|---|---|---|---|---|---|---|---|
| Kuala Lumpur | WLY01 | 3 / 2.0 (+2.0) | 2 / 1.2 (−1.2) | 3 / 2.3 (+2.3) | 2 / 1.3 (+1.3) | 2 / 1.0 (+1.0) | 2 / 1.0 (+1.0) |
| Shah Alam | SGR01 | 2 / 1.3 (+1.3) | 3 / 2.7 (−2.7) | 2 / 1.7 (+1.7) | 2 / 0.6 (+0.6) | 1 / 0.2 (+0.2) | 1 / 0.2 (+0.2) |
| Klang | SGR03 | 2 / 1.2 (+1.2) | 3 / 2.1 (−2.1) | 2 / 1.8 (+1.8) | 2 / 0.8 (+0.8) | 1 / 0.8 (+0.8) | 1 / 0.7 (+0.7) |
| Johor Bahru | JHR02 | 2 / 1.2 (+1.2) | 1 / 0.2 (+0.1) | 2 / 1.9 (+1.9) | 1 / 0.8 (+0.8) | 1 / 0.6 (+0.6) | 1 / 0.6 (+0.6) |
| George Town | PNG01 | 1 / 0.7 (+0.7) | 3 / 2.3 (−2.3) | 2 / 1.6 (+1.6) | 2 / 0.8 (+0.8) | 1 / 0.8 (+0.8) | 1 / 0.7 (+0.7) |
| Ipoh | PRK02 | 2 / 1.5 (+1.5) | 3 / 2.3 (−2.3) | 3 / 2.5 (+2.5) | 2 / 1.6 (+1.6) | 2 / 1.6 (+1.6) | 2 / 1.6 (+1.6) |
| Kota Bharu | KTN01 | 1 / 0.9 (+0.9) | 1 / 0.0 (−0.0) | 3 / 2.2 (+2.2) | 2 / 1.0 (+1.0) | 2 / 1.1 (+1.1) | 4 / 3.1 (−3.1) |
| Kuala Terengganu | TRG01 | 1 / 0.6 (+0.6) | 1 / 0.3 (−0.3) | 2 / 1.8 (+1.8) | 1 / 0.8 (+0.8) | 1 / 0.8 (+0.8) | 1 / 0.8 (+0.8) |
| Kuantan | PHG02 | 2 / 1.3 (+1.3) | 1 / 0.4 (+0.3) | 4 / 3.2 (+3.2) | 3 / 2.0 (+2.0) | 4 / 3.1 (+3.1) | 4 / 3.0 (+3.0) |
| Alor Setar | KDH01 | 2 / 1.0 (+1.0) | 3 / 1.9 (−1.9) | 3 / 1.8 (+1.8) | 1 / 0.8 (+0.8) | 1 / 0.8 (+0.8) | 1 / 0.6 (+0.6) |
| Melaka | MLK01 | 2 / 1.3 (+1.3) | 1 / 0.5 (+0.5) | 3 / 2.3 (+2.3) | 2 / 1.2 (+1.2) | 2 / 0.9 (+0.9) | 2 / 0.8 (+0.8) |
| Seremban | NGS03 | 1 / 0.9 (+0.9) | 2 / 1.8 (−1.8) | 3 / 2.0 (+2.0) | 2 / 1.2 (+1.2) | 2 / 1.1 (+1.1) | 2 / 1.1 (+1.1) |
| Kota Kinabalu | SBH07 | 1 / 0.4 (+0.4) | 1 / 0.7 (−0.7) | 2 / 1.6 (+1.6) | 1 / 0.7 (+0.7) | 1 / 0.8 (+0.8) | 1 / 0.8 (+0.8) |
| Kuching | SWK08 | 3 / 2.7 (+2.7) | 2 / 1.7 (+1.7) | 4 / 3.4 (+3.4) | 3 / 2.5 (+2.5) | 3 / 2.0 (+2.0) | 3 / 2.0 (+2.0) |
| **all 60 zones** (reference points) | | 7 / 1.3 (+1.1) | 9 / 1.7 (−1.1) | 6 / 2.1 (+2.1) | 6 / 1.1 (+1.1) | 8 / 1.4 (+1.4) | 6 / 1.1 (+0.8) |

Zones whose reference-point Dhuhr Δ strays > 2 min from the authority median (1.9): the reference point is far from where the authority computes the zone. Masjids are still assigned by district/zone; this only affects the "all zones" row: SBH02 Beluran, Telupid, Pinangah, Terusan, Kuamut, Bahagian Sandakan (Barat) (+2.1 min); SWK03 Pandan, Belaga, Suai, Tatau, Sebauh, Bintulu (+2.9 min); TRG02 Besut, Setiu (+3.2 min).

## MUIS (Majlis Ugama Islam Singapura) via data.gov.sg

Source: https://data.gov.sg/collections/2312/view · fetched 2026-10-30 · covers 2026-10-01 → 2026-12-31 (92 days) · tz Asia/Singapore · preset compared: `muis`

| City | zone | Fajr | Sunrise | Dhuhr | ʿAṣr | Maghrib | ʿIshāʾ |
|---|---|---|---|---|---|---|---|
| Singapore | SG | 1 / 0.3 (+0.0) | 1 / 0.3 (+0.1) | 1 / 0.3 (+0.2) | 1 / 0.3 (+0.3) | 1 / 0.3 (+0.2) | 1 / 0.3 (+0.2) |

## London Unified Prayer Timetable (londonsalahtimes.com)

Source: https://londonsalahtimes.com/downloads/ · fetched 2026-10-30 · covers 2027-01-01 → 2027-12-31 (365 days) · tz Europe/London · preset compared: `mwl-seventh`

| City | zone | Fajr | Sunrise | Dhuhr | ʿAṣr | Maghrib | ʿIshāʾ |
|---|---|---|---|---|---|---|---|
| London (central) | LON | 61 / 21.7 (−6.5) | 4 / 3.0 (−3.0) | 5 / 4.0 (+4.0) | 3 / 2.0 (+2.0) | 4 / 3.0 (+3.0) | 25 / 13.5 (−9.4) |
| London (Heathrow, 22 km W) | LON | 62 / 21.7 (−7.9) | 6 / 4.3 (−4.3) | 3 / 2.7 (+2.7) | 2 / 0.6 (+0.6) | 3 / 1.7 (+1.7) | 26 / 14.3 (−10.6) |
| London (Romford, 22 km E) | LON | 59 / 21.8 (−5.2) | 3 / 1.7 (−1.7) | 6 / 5.2 (+5.2) | 4 / 3.3 (+3.3) | 5 / 4.3 (+4.3) | 23 / 12.7 (−8.2) |

## Ministère des Habous et des Affaires Islamiques (Maroc)

Source: https://www.habous.gov.ma/ · fetched 2026-10-30 · covers 2026-10-01 → 2026-10-31 (31 days) · tz Etc/UTC · preset compared: `morocco`

| City | zone | Fajr | Sunrise | Dhuhr | ʿAṣr | Maghrib | ʿIshāʾ |
|---|---|---|---|---|---|---|---|
| Rabat | 1 | 1 / 0.5 (−0.5) | 3 / 2.9 (−2.9) | 6 / 5.0 (+5.0) | 1 / 0.2 (+0.2) | 4 / 4.0 (+4.0) | 1 / 0.0 (+0.0) |
| Casablanca | 58 | 1 / 0.2 (−0.2) | 4 / 3.1 (−3.1) | 6 / 5.3 (+5.3) | 1 / 0.5 (+0.5) | 5 / 4.7 (+4.7) | 1 / 0.3 (+0.3) |
| Fès | 81 | 1 / 0.4 (−0.4) | 5 / 4.5 (−4.5) | 6 / 5.1 (+5.1) | 1 / 0.2 (+0.2) | 6 / 5.5 (+5.5) | 1 / 0.1 (+0.1) |
| Marrakech | 104 | 1 / 0.3 (−0.3) | 5 / 4.8 (−4.8) | 6 / 5.2 (+5.2) | 1 / 0.4 (+0.4) | 6 / 5.9 (+5.9) | 1 / 0.2 (+0.2) |
| Tanger | 14 | 1 / 0.5 (−0.5) | 5 / 4.1 (−4.1) | 5 / 4.9 (+4.9) | 1 / 0.0 (+0.0) | 5 / 4.8 (+4.8) | 1 / 0.1 (−0.1) |
| Tétouan | 15 | 1 / 0.5 (−0.5) | 5 / 4.9 (−4.9) | 5 / 5.0 (+5.0) | 1 / 0.4 (+0.4) | 6 / 5.6 (+5.6) | 0 / 0.0 (+0.0) |
| Agadir | 117 | 1 / 0.6 (−0.6) | 5 / 4.0 (−4.0) | 5 / 4.9 (+4.9) | 1 / 0.1 (+0.1) | 5 / 4.7 (+4.7) | 1 / 0.3 (−0.3) |
| Oujda | 31 | 1 / 0.4 (−0.4) | 6 / 5.4 (−5.4) | 6 / 5.1 (+5.1) | 1 / 0.3 (+0.3) | 7 / 6.2 (+6.2) | 0 / 0.0 (+0.0) |
| Laâyoune | 156 | 1 / 0.1 (−0.1) | 3 / 2.4 (−2.4) | 6 / 5.4 (+5.4) | 1 / 0.4 (+0.4) | 4 / 3.9 (+3.9) | 1 / 0.3 (+0.3) |
| Dakhla | 165 | 1 / 0.4 (−0.4) | 3 / 2.8 (−2.8) | 6 / 5.1 (+5.1) | 1 / 0.3 (+0.3) | 4 / 4.0 (+4.0) | 1 / 0.1 (+0.1) |
| **all 166 zones** (reference points) | | 2 / 0.5 (−0.5) | 10 / 5.0 (−5.0) | 7 / 5.0 (+5.0) | 3 / 0.2 (+0.2) | 10 / 5.7 (+5.7) | 2 / 0.1 (+0.0) |

## Not ingested

- **Türkiye (Diyanet):** the official Awqat Salah API (awqatsalah.diyanet.gov.tr) requires a registered account; namazvakitleri.diyanet.gov.tr returned a WAF block page to our identified client ("İsteğiniz güvenlik kurallarına takılmıştır"); vakithesaplama.diyanet.gov.tr is the calculation portal behind a member login. Not scraped around. Next step: register for Awqat Salah API credentials.
- **Algeria (Ministry of Religious Affairs):** marw.gov.dz / www.marw.gov.dz / marw.dz all timed out (no connection) on 31 Oct 2026.
- **East London Mosque pages:** their terms prohibit publication without ELMT authorisation, so the LUPT is taken from its producer, londonsalahtimes.com, instead.
