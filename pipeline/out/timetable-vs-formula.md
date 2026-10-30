# Official timetables vs our formula presets

Generated 2026-10-30 23:46 UTC by `pipeline/timetables/compare.mjs`. Each cell: **max |Δ| / mean |Δ| (mean signed Δ)** in minutes, Δ = official − formula, over every date the timetable covers. The formula is the country preset masjids used before ingestion (`COUNTRY_PROFILE`), computed at the city point. docs/04 acceptance for timetable profiles is ±1 min once ingested — after ingestion assigned masjids use the official times exactly; these numbers measure how far the presets were off (and where a zone covers a large area, how far a point is from the zone's reference).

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

Zones whose reference point's Dhuhr differs by > 4 min on average (reference point far from where the authority computes the zone, or a geocoding error): SBH02 Beluran, Telupid, Pinangah, Terusan, Kuamut, Bahagian Sandakan (Barat) (Dhuhr mean |Δ| 4.0); SWK03 Pandan, Belaga, Suai, Tatau, Sebauh, Bintulu (Dhuhr mean |Δ| 4.8); TRG02 Besut, Setiu (Dhuhr mean |Δ| 5.1).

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
| **all 168 zones** (reference points) | | 13 / 0.6 (−0.5) | 16 / 5.1 (−5.1) | 11 / 5.1 (+5.0) | 14 / 0.3 (+0.2) | 15 / 5.8 (+5.7) | 13 / 0.2 (−0.0) |

Zones whose reference point's Dhuhr differs by > 4 min on average (reference point far from where the authority computes the zone, or a geocoding error): 1 الرباط (Dhuhr mean |Δ| 5.0); 2 الخميسات (Dhuhr mean |Δ| 5.0); 3 تيفلت (Dhuhr mean |Δ| 5.1); 4 الرماني (Dhuhr mean |Δ| 5.0); 5 والماس (Dhuhr mean |Δ| 5.0); 6 بوزنيقة (Dhuhr mean |Δ| 5.0); 7 القنيطرة (Dhuhr mean |Δ| 5.1); 8 سيدي قاسم (Dhuhr mean |Δ| 5.0); 9 سيدي يحيى الغرب (Dhuhr mean |Δ| 5.0); 10 سيدي سليمان (Dhuhr mean |Δ| 5.2); 11 سوق أربعاء الغرب (Dhuhr mean |Δ| 6.2); 12 عرباوة (Dhuhr mean |Δ| 5.0); 13 مولاي بوسلهام (Dhuhr mean |Δ| 5.0); 14 طنجة (Dhuhr mean |Δ| 5.0); 15 تطوان (Dhuhr mean |Δ| 5.0); 16 العرائش (Dhuhr mean |Δ| 5.0); 17 أصيلة (Dhuhr mean |Δ| 5.1); 18 شفشاون (Dhuhr mean |Δ| 5.0); 19 مرتيل (Dhuhr mean |Δ| 5.0); 20 المضيق (Dhuhr mean |Δ| 5.0); 21 القصر الكبير (Dhuhr mean |Δ| 5.0); 23 الحسيمة (Dhuhr mean |Δ| 5.0); 25 الفنيدق (Dhuhr mean |Δ| 5.0); 26 الجبهة (Dhuhr mean |Δ| 5.0); 27 واد لاو (Dhuhr mean |Δ| 5.0); 28 باب برد (Dhuhr mean |Δ| 4.9); 29 وزان (Dhuhr mean |Δ| 5.0); 31 وجدة (Dhuhr mean |Δ| 5.0); 32 بركان (Dhuhr mean |Δ| 5.1); 33 فكيك (Dhuhr mean |Δ| 5.0); 34 بوعرفة (Dhuhr mean |Δ| 5.0); 35 كرسيف (Dhuhr mean |Δ| 5.0); 36 جرادة (Dhuhr mean |Δ| 5.0); 37 عين الشعير (Dhuhr mean |Δ| 5.0); 38 تاوريرت (Dhuhr mean |Δ| 4.9); 39 الناظور (Dhuhr mean |Δ| 5.1); 41 دبدو (Dhuhr mean |Δ| 4.9); 42 سلوان (Dhuhr mean |Δ| 5.0); 43 بني أنصار (Dhuhr mean |Δ| 4.9); 44 فرخانة (Dhuhr mean |Δ| 5.0); 45 تالسينت (Dhuhr mean |Δ| 5.0); 46 تندرارة (Dhuhr mean |Δ| 5.0); 47 العيون الشرقية (Dhuhr mean |Δ| 5.0); 48 بني ادرار (Dhuhr mean |Δ| 4.9); 49 السعيدية (Dhuhr mean |Δ| 5.1); 50 رأس الماء (Dhuhr mean |Δ| 5.0); 51 تافوغالت (Dhuhr mean |Δ| 5.0); 52 فزوان (Dhuhr mean |Δ| 5.0); 53 أحفير (Dhuhr mean |Δ| 5.0); 54 زايو (Dhuhr mean |Δ| 4.9); 55 دريوش (Dhuhr mean |Δ| 4.9); 56 بني تجيت (Dhuhr mean |Δ| 5.0); 57 بوعنان (Dhuhr mean |Δ| 5.0); 58 الدار البيضاء (Dhuhr mean |Δ| 5.2); 59 المحمدية (Dhuhr mean |Δ| 5.0); 60 بن سليمان (Dhuhr mean |Δ| 5.0); 61 سطات (Dhuhr mean |Δ| 5.1); 62 الكارة (Dhuhr mean |Δ| 5.0); 63 البروج (Dhuhr mean |Δ| 5.1); 64 ابن أحمد (Dhuhr mean |Δ| 5.0); 65 برشيد (Dhuhr mean |Δ| 5.0); 66 الجديدة (Dhuhr mean |Δ| 5.1); 67 أزمور (Dhuhr mean |Δ| 5.0); 68 سيدي بنور (Dhuhr mean |Δ| 5.1); 69 خميس الزمامرة (Dhuhr mean |Δ| 5.1); 70 خنيفرة (Dhuhr mean |Δ| 5.1); 71 مولاي بوعزة (Dhuhr mean |Δ| 5.0); 72 زاوية أحنصال (Dhuhr mean |Δ| 5.0); 73 بني ملال (Dhuhr mean |Δ| 5.0); 74 أزيلال (Dhuhr mean |Δ| 5.0); 75 الفقيه بنصالح (Dhuhr mean |Δ| 5.1); 76 دمنات (Dhuhr mean |Δ| 5.1); 77 القصيبة (Dhuhr mean |Δ| 5.1); 78 قصبة تادلة (Dhuhr mean |Δ| 5.0); 79 خريبكة (Dhuhr mean |Δ| 5.0); 80 وادي زم (Dhuhr mean |Δ| 5.0); 81 فاس (Dhuhr mean |Δ| 5.0); 82 صفرو (Dhuhr mean |Δ| 5.1); 83 مولاي يعقوب (Dhuhr mean |Δ| 5.0); 84 بولمان (Dhuhr mean |Δ| 5.0); 85 ميسور (Dhuhr mean |Δ| 5.1); 86 رباط الخير (Dhuhr mean |Δ| 5.0); 87 المنزل بني يازغة (Dhuhr mean |Δ| 5.1); 88 إموزار كندر (Dhuhr mean |Δ| 5.0); 89 تازة (Dhuhr mean |Δ| 5.0); 90 تاونات (Dhuhr mean |Δ| 5.0); 91 أكنول (Dhuhr mean |Δ| 5.1); 92 تيزي وسلي (Dhuhr mean |Δ| 5.0); 93 بورد (Dhuhr mean |Δ| 5.0); 94 تاهلة (Dhuhr mean |Δ| 5.1); 95 تيسة (Dhuhr mean |Δ| 5.1); 96 قرية با محمد (Dhuhr mean |Δ| 5.0); 97 كتامة (Dhuhr mean |Δ| 5.1); 98 واد أمليل (Dhuhr mean |Δ| 5.0); 99 مكناس (Dhuhr mean |Δ| 5.2); 100 يفرن (Dhuhr mean |Δ| 5.0); 101 الحاجب (Dhuhr mean |Δ| 5.1); 102 زرهون (Dhuhr mean |Δ| 6.5); 103 آزرو (Dhuhr mean |Δ| 5.0); 104 مراكش (Dhuhr mean |Δ| 5.1); 105 قلعة السراغنة (Dhuhr mean |Δ| 5.0); 106 الصويرة (Dhuhr mean |Δ| 5.0); 107 شيشاوة (Dhuhr mean |Δ| 5.0); 108 بنجرير (Dhuhr mean |Δ| 5.1); 109 الرحامنة (Dhuhr mean |Δ| 4.8); 110 تمنار (Dhuhr mean |Δ| 5.1); 111 آسفي (Dhuhr mean |Δ| 5.0); 112 الوليدية (Dhuhr mean |Δ| 5.0); 113 اليوسفية (Dhuhr mean |Δ| 5.0); 115 تامصلوحت (Dhuhr mean |Δ| 5.0); 117 أكادير (Dhuhr mean |Δ| 4.9); 118 تارودانت (Dhuhr mean |Δ| 4.7); 119 تزنيت (Dhuhr mean |Δ| 5.0); 120 إغرم (Dhuhr mean |Δ| 5.0); 121 تالوين (Dhuhr mean |Δ| 5.1); 122 تافراوت (Dhuhr mean |Δ| 5.0); 123 طاطا (Dhuhr mean |Δ| 5.1); 124 أقا (Dhuhr mean |Δ| 5.0); 125 فم لحصن (Dhuhr mean |Δ| 5.0); 126 بويكرة (Dhuhr mean |Δ| 5.0); 127 أولاد تايمة (Dhuhr mean |Δ| 5.0); 128 الرشيدية (Dhuhr mean |Δ| 5.1); 129 الريصاني (Dhuhr mean |Δ| 5.0); 130 أرفود (Dhuhr mean |Δ| 5.0); 132 كلميمة (Dhuhr mean |Δ| 5.0); 133 إملشيل (Dhuhr mean |Δ| 4.9); 134 تنجداد (Dhuhr mean |Δ| 5.0); 135 الريش (Dhuhr mean |Δ| 4.9); 136 ميدلت (Dhuhr mean |Δ| 5.0); 137 زاكورة (Dhuhr mean |Δ| 5.1); 138 ورزازات (Dhuhr mean |Δ| 5.1); 139 تنغير (Dhuhr mean |Δ| 5.0); 141 قلعة مكونة (Dhuhr mean |Δ| 5.1); 142 أكدز (Dhuhr mean |Δ| 5.0); 143 بومالن دادس (Dhuhr mean |Δ| 5.0); 144 النيف (Dhuhr mean |Δ| 5.1); 145 أسول (Dhuhr mean |Δ| 4.9); 146 أمسمرير (Dhuhr mean |Δ| 5.0); 147 تازارين (Dhuhr mean |Δ| 5.0); 148 سيدي إفني (Dhuhr mean |Δ| 5.1); 149 كلميم (Dhuhr mean |Δ| 5.0); 150 أسا (Dhuhr mean |Δ| 5.1); 151 الزاك (Dhuhr mean |Δ| 5.0); 152 طانطان (Dhuhr mean |Δ| 5.1); 153 بويزكارن (Dhuhr mean |Δ| 5.1); 154 المحبس (Dhuhr mean |Δ| 5.0); 155 لمسيد (Dhuhr mean |Δ| 7.1); 156 العيون (Dhuhr mean |Δ| 5.2); 157 السمارة (Dhuhr mean |Δ| 5.1); 158 بوجدور (Dhuhr mean |Δ| 5.2); 159 طرفاية (Dhuhr mean |Δ| 5.1); 161 بوكراع (Dhuhr mean |Δ| 5.0); 162 كلتة زمور (Dhuhr mean |Δ| 5.0); 164 أخفنير (Dhuhr mean |Δ| 5.0); 165 الداخلة (Dhuhr mean |Δ| 5.2); 167 أوسرد (Dhuhr mean |Δ| 5.0); 168 بئر كندوز (Dhuhr mean |Δ| 5.0); 169 بئر أنزاران (Dhuhr mean |Δ| 5.0); 302 أولاد عياد (Dhuhr mean |Δ| 5.0); 304 مطماطة (Dhuhr mean |Δ| 5.0); 305 إيمنتانوت (Dhuhr mean |Δ| 5.0); 306 سيدي غانم (Dhuhr mean |Δ| 10.8); 310 اكودال املشيل ميدلت (Dhuhr mean |Δ| 5.5); 312 عين العودة (Dhuhr mean |Δ| 4.9); 314 آيت ورير (Dhuhr mean |Δ| 5.0); 315 زاوية مولاي ابراهيم (Dhuhr mean |Δ| 4.9); 319 تيسنت (Dhuhr mean |Δ| 4.9); 320 فم زكيد (Dhuhr mean |Δ| 5.0).

## Not ingested

- **Türkiye (Diyanet):** the official Awqat Salah API (awqatsalah.diyanet.gov.tr) requires a registered account; namazvakitleri.diyanet.gov.tr returned a WAF block page to our identified client ("İsteğiniz güvenlik kurallarına takılmıştır"); vakithesaplama.diyanet.gov.tr is the calculation portal behind a member login. Not scraped around. Next step: register for Awqat Salah API credentials.
- **Algeria (Ministry of Religious Affairs):** marw.gov.dz / www.marw.gov.dz / marw.dz all timed out (no connection) on 31 Oct 2026.
- **East London Mosque pages:** their terms prohibit publication without ELMT authorisation, so the LUPT is taken from its producer, londonsalahtimes.com, instead.
