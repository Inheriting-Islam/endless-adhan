/**
 * Authority profiles: calculation presets, their stable numeric index (used
 * by the batch path's Uint8Array), and a country → profile starting map.
 *
 * IMPORTANT: every profile here is a PRESET. A library preset is not proof of
 * what a national authority (or any given masjid) currently does. See
 * docs/04-PRAYER-TIMES.md: timetable profiles (JAKIM, MUIS, Diyanet, Habous,
 * Algeria…) must be replaced by ingested official timetables before launch.
 */

export type Prayer = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

/** Output order everywhere in this package (DayTimes fields, batch slots). */
export const PRAYERS: readonly Prayer[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/**
 * How Fajr/ʿIshāʾ are resolved when the twilight angle is unreachable (and,
 * for the night-portion rules, bounded when the angle time falls outside the
 * portion, which is the adhan-js / PrayTimes convention):
 *  - middle:  Fajr no earlier than mid-night, ʿIshāʾ no later than mid-night
 *  - seventh: last / first seventh of the night
 *  - angle:   night portion = angle/60 (PrayTimes "AngleBased")
 *  - nearestLatitude: only when unreachable; use the night fractions of the
 *    nearest latitude (from 48.5°, same hemisphere and longitude) where the
 *    twilight exists.
 */
export type HighLatRule = 'middle' | 'seventh' | 'angle' | 'nearestLatitude';

export type Shafaq = 'general' | 'ahmer' | 'abyad';

export interface Profile {
  id: string;
  label: string;
  /** Fajr depression angle, degrees below the horizon. */
  fajr: number;
  /** ʿIshāʾ depression angle in degrees, or a fixed interval after sunset. */
  isha: number | { minutes: number; ramadanMinutes?: number };
  /** Maghrib depression angle (Tehran / Jaʿfarī). Absent = sunset. */
  maghrib?: number;
  /** ʿAṣr shadow factor: 1 = first shadow (majority), 2 = Ḥanafī. */
  asr: 1 | 2;
  /** Minutes added after computation, before rounding. */
  offsets?: Partial<Record<Prayer, number>>;
  rounding: 'nearest' | 'up';
  highLat: HighLatRule;
  /** 'timetable' = an official timetable exists and should supersede this formula. */
  source: 'formula' | 'timetable';
  provenance: string;
  note: string;
  /**
   * Moonsighting Committee (Khalid Shaukat) seasonal method: Fajr/ʿIshāʾ are
   * no earlier/later than a season-dependent number of minutes from
   * sunrise/sunset, and at |lat| >= 55° the 1/7-night rule applies.
   * When set, `highLat` is ignored.
   */
  seasonal?: { shafaq: Shafaq };
}

const PRESET_NOTE =
  'Library preset, not verified national or local practice. Check against the authority\'s own publication before relying on it.';
const ADHAN = 'adhan-js 4.4.6 CalculationMethod';
const DOC04 = 'docs/04-PRAYER-TIMES.md presets table (Codex-checked 30 Oct 2026)';

function hanafi(p: Profile): Profile {
  return {
    ...p,
    id: `${p.id}-hanafi`,
    label: `${p.label} (Ḥanafī ʿAṣr)`,
    asr: 2,
    note: `${p.note} Ḥanafī ʿAṣr (shadow factor 2) variant.`,
  };
}

const MWL: Profile = {
  id: 'mwl',
  label: 'Muslim World League',
  fajr: 18,
  isha: 17,
  asr: 1,
  offsets: { dhuhr: 1 },
  rounding: 'nearest',
  highLat: 'middle',
  source: 'formula',
  provenance: `${ADHAN}.MuslimWorldLeague; ${DOC04}`,
  note: PRESET_NOTE,
};

const ISNA: Profile = {
  id: 'isna',
  label: 'Islamic Society of North America',
  fajr: 15,
  isha: 15,
  asr: 1,
  offsets: { dhuhr: 1 },
  rounding: 'nearest',
  highLat: 'middle',
  source: 'formula',
  provenance: `${ADHAN}.NorthAmerica; ${DOC04}`,
  note: `${PRESET_NOTE} Not a universal North American default; many masjids use other methods or the Moonsighting Committee.`,
};

const EGYPT: Profile = {
  id: 'egypt',
  label: 'Egyptian General Authority of Survey',
  fajr: 19.5,
  isha: 17.5,
  asr: 1,
  offsets: { dhuhr: 1 },
  rounding: 'nearest',
  highLat: 'middle',
  source: 'formula',
  provenance: `${ADHAN}.Egyptian; ${DOC04}`,
  note: `${PRESET_NOTE} Authority adjustments unverified.`,
};

const KARACHI: Profile = {
  id: 'karachi',
  label: 'University of Islamic Sciences, Karachi',
  fajr: 18,
  isha: 18,
  asr: 1,
  offsets: { dhuhr: 1 },
  rounding: 'nearest',
  highLat: 'middle',
  source: 'formula',
  provenance: `${ADHAN}.Karachi; ${DOC04}`,
  note: PRESET_NOTE,
};

const MOONSIGHTING: Profile = {
  id: 'moonsighting',
  label: 'Moonsighting Committee Worldwide',
  fajr: 18,
  isha: 18,
  asr: 1,
  offsets: { dhuhr: 5, maghrib: 3 },
  rounding: 'nearest',
  highLat: 'seventh', // informational: the seasonal method below replaces it
  source: 'formula',
  provenance: `${ADHAN}.MoonsightingCommittee (seasonal adjustment, Astronomical.seasonAdjusted*Twilight); moonsighting.com; ${DOC04}`,
  note: `${PRESET_NOTE} Seasonal Fajr/ʿIshāʾ per adhan-js; the 1/7 rule is applied at |lat| >= 55° in BOTH hemispheres (adhan-js applies it only for lat >= +55°).`,
  seasonal: { shafaq: 'general' },
};

/**
 * Ordered list. THE INDEX IS STABLE: batch inputs store it as a Uint8Array.
 * Only append; never reorder or delete (deprecate instead). Max 256 entries.
 */
export const PROFILE_LIST: Profile[] = [
  /* 0 */ MWL,
  /* 1 */ ISNA,
  /* 2 */ EGYPT,
  /* 3 */ {
    id: 'umm-al-qura',
    label: 'Umm al-Qura, Makkah',
    fajr: 18.5,
    isha: { minutes: 90, ramadanMinutes: 120 },
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `${ADHAN}.UmmAlQura (+30 min ʿIshāʾ in Ramadan per adhan-js METHODS.md); ${DOC04}`,
    note: `${PRESET_NOTE} The Ramadan +30 min applies by the local Ramadan calendar (caller passes opts.ramadan).`,
  },
  /* 4 */ KARACHI,
  /* 5 */ {
    id: 'tehran',
    label: 'Institute of Geophysics, University of Tehran',
    fajr: 17.7,
    isha: 14,
    maghrib: 4.5,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `${ADHAN}.Tehran; ${DOC04}`,
    note: `${PRESET_NOTE} Not a proxy for all Shīʿa communities (see 'jafari' for Qum/Leva 16°/14°, Maghrib 4°).`,
  },
  /* 6 */ {
    id: 'gulf',
    label: 'Gulf region',
    fajr: 19.5,
    isha: { minutes: 90 },
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `AlAdhan API method 8 "Gulf Region"; ${DOC04}`,
    note: `${PRESET_NOTE} A preset, not a specification for each Gulf state.`,
  },
  /* 7 */ {
    id: 'dubai',
    label: 'Dubai (UAE)',
    fajr: 18.2,
    isha: 18.2,
    asr: 1,
    offsets: { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 },
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `${ADHAN}.Dubai`,
    note: PRESET_NOTE,
  },
  /* 8 */ {
    id: 'kuwait',
    label: 'Kuwait',
    fajr: 18,
    isha: 17.5,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `${ADHAN}.Kuwait; ${DOC04}`,
    note: PRESET_NOTE,
  },
  /* 9 */ {
    id: 'qatar',
    label: 'Qatar',
    fajr: 18,
    isha: { minutes: 90 },
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `${ADHAN}.Qatar; ${DOC04}`,
    note: `${PRESET_NOTE} No automatic Saudi-style Ramadan adjustment.`,
  },
  /* 10 */ {
    id: 'muis',
    label: 'Majlis Ugama Islam Singapura (MUIS)',
    fajr: 20,
    isha: 18,
    asr: 1,
    offsets: { dhuhr: 1 },
    rounding: 'up',
    highLat: 'middle',
    source: 'timetable',
    provenance: `${ADHAN}.Singapore; ${DOC04}`,
    note: `${PRESET_NOTE} MUIS publishes an annual timetable dataset: ingest it; this formula is the fallback only.`,
  },
  /* 11 */ {
    id: 'jakim',
    label: 'JAKIM (Malaysia)',
    fajr: 18,
    isha: 18,
    asr: 1,
    rounding: 'up',
    highLat: 'middle',
    source: 'timetable',
    provenance: `${DOC04} (Fajr 18° since the 2019 decision)`,
    note: `${PRESET_NOTE} Zone-based e-Solat timetables supersede this; JAKIM's ihtiyāṭ minutes are NOT modelled.`,
  },
  /* 12 */ {
    id: 'kemenag',
    label: 'KEMENAG (Indonesia)',
    fajr: 20,
    isha: 18,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: DOC04,
    note: `${PRESET_NOTE} Ihtiyāṭ minutes not modelled; Muhammadiyah uses 18° Fajr; masjids may override.`,
  },
  /* 13 */ {
    id: 'diyanet',
    label: 'Diyanet (Türkiye) approximation',
    fajr: 18,
    isha: 17,
    asr: 1, // asr-ı evvel (first shadow), not Ḥanafī
    offsets: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 },
    rounding: 'nearest',
    highLat: 'middle',
    source: 'timetable',
    provenance: `${ADHAN}.Turkey (offsets are an approximation); ${DOC04}`,
    note: `${PRESET_NOTE} Diyanet publishes timetables: ingest them; the adhan-js offsets are an approximation, less accurate outside Türkiye.`,
  },
  /* 14 */ {
    id: 'uoif',
    label: 'UOIF (France)',
    fajr: 12,
    isha: 12,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: DOC04,
    note: `${PRESET_NOTE} French practice varies; many masjids use 18° or their own timetable.`,
  },
  /* 15 */ {
    id: 'russia',
    label: 'Spiritual Administration of Muslims of Russia',
    fajr: 16,
    isha: 15,
    asr: 1,
    rounding: 'nearest',
    highLat: 'seventh', // our choice: much of Russia lies above 48.6°
    source: 'formula',
    provenance: DOC04,
    note: `${PRESET_NOTE} Provenance unverified; the one-seventh high-latitude rule is our choice.`,
  },
  /* 16 */ {
    id: 'morocco',
    label: 'Ministry of Habous (Morocco)',
    fajr: 19,
    isha: 17,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'timetable',
    provenance: DOC04,
    note: `${PRESET_NOTE} Habous publishes monthly timetables: ingest them; any precautionary minutes are NOT modelled.`,
  },
  /* 17 */ {
    id: 'tunisia',
    label: 'Tunisia',
    fajr: 18,
    isha: 18,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: DOC04,
    note: PRESET_NOTE,
  },
  /* 18 */ {
    id: 'algeria',
    label: 'Ministry of Religious Affairs (Algeria)',
    fajr: 18,
    isha: 17,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'timetable',
    provenance: `${DOC04} (corrected to 18°/17°)`,
    note: `${PRESET_NOTE} The Ministry publishes timetables: ingest them.`,
  },
  /* 19 */ MOONSIGHTING,
  /* 20 */ {
    ...MWL,
    id: 'mwl-seventh',
    label: 'Muslim World League (one-seventh high-latitude rule)',
    highLat: 'seventh',
    note: `${PRESET_NOTE} Used as the starting point for the UK, Ireland and the Nordics. UK practice varies widely (London: Unified Prayer Timetable with Hizbul Ulama Fajr/ʿIshāʾ); Norway (IRN) uses one-seventh with local adaptations; Sweden/Denmark/Finland are unresearched.`,
  },
  /* 21 */ {
    id: 'jafari',
    label: 'Shia Ithna-Ashari, Leva Institute, Qum',
    fajr: 16,
    isha: 14,
    maghrib: 4,
    asr: 1,
    rounding: 'nearest',
    highLat: 'middle',
    source: 'formula',
    provenance: `PrayTimes "Jafari"; ${DOC04}`,
    note: PRESET_NOTE,
  },
  /* 22 */ hanafi(MWL),
  /* 23 */ hanafi(ISNA),
  /* 24 */ hanafi(EGYPT),
  /* 25 */ hanafi(KARACHI),
  /* 26 */ hanafi(MOONSIGHTING),
];

if (PROFILE_LIST.length > 256) throw new Error('PROFILE_LIST exceeds Uint8 index range');

export const PROFILE_INDEX: Record<string, number> = Object.fromEntries(
  PROFILE_LIST.map((p, i) => [p.id, i]),
);
if (Object.keys(PROFILE_INDEX).length !== PROFILE_LIST.length) throw new Error('duplicate profile id');

export function getProfile(id: string): Profile {
  const i = PROFILE_INDEX[id];
  if (i === undefined) throw new Error(`unknown profile: ${id}`);
  return PROFILE_LIST[i]!;
}

/** Every ISO 3166-1 alpha-2 code (249), plus XK (Kosovo, user-assigned; used by OSM). */
export const ISO_COUNTRIES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ ' +
  'BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ ' +
  'DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY ' +
  'HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY ' +
  'MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM ' +
  'PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ ' +
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ ' +
  'VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'
).split(' ');

/**
 * Country starting map. Overrides from the default (MWL); everything else is
 * MWL. Each line is a starting point, not a claim about what every masjid in
 * that country does (docs/04: local practice > country > global fallback).
 */
const COUNTRY_OVERRIDES: Record<string, string> = {
  // South Asia: Karachi with Ḥanafī ʿAṣr (majority practice). Sri Lanka and the
  // Maldives are majority Shāfiʿī, so Karachi with first-shadow ʿAṣr. Note that
  // Kerala and parts of coastal India are also Shāfiʿī: region profiles later.
  PK: 'karachi-hanafi', IN: 'karachi-hanafi', BD: 'karachi-hanafi', AF: 'karachi-hanafi', NP: 'karachi-hanafi',
  LK: 'karachi', MV: 'karachi',
  // Central Asia: Ḥanafī majority; national muftiate methods unresearched.
  UZ: 'mwl-hanafi', TJ: 'mwl-hanafi', KG: 'mwl-hanafi', KZ: 'mwl-hanafi', TM: 'mwl-hanafi',
  // Türkiye
  TR: 'diyanet',
  // Gulf (presets, not per-state specifications)
  SA: 'umm-al-qura', YE: 'umm-al-qura', AE: 'dubai', QA: 'qatar', KW: 'kuwait', BH: 'gulf', OM: 'gulf',
  // Iran
  IR: 'tehran',
  // North America and US territories
  US: 'isna', CA: 'isna', PR: 'isna', VI: 'isna', GU: 'isna', AS: 'isna', MP: 'isna', UM: 'isna',
  // South-East Asia
  MY: 'jakim', SG: 'muis', ID: 'kemenag', BN: 'kemenag', // Brunei: 20°/18° like KEMENAG; unverified
  // Maghreb
  MA: 'morocco', EH: 'morocco', DZ: 'algeria', TN: 'tunisia',
  // Europe
  FR: 'uoif', RU: 'russia',
  // UK, Ireland, Nordics and Baltics: MWL + one-seventh. UK practice varies (see profile note).
  GB: 'mwl-seventh', IE: 'mwl-seventh', IM: 'mwl-seventh', JE: 'mwl-seventh', GG: 'mwl-seventh',
  IS: 'mwl-seventh', NO: 'mwl-seventh', SE: 'mwl-seventh', DK: 'mwl-seventh', FI: 'mwl-seventh',
  FO: 'mwl-seventh', GL: 'mwl-seventh', SJ: 'mwl-seventh', AX: 'mwl-seventh',
  EE: 'mwl-seventh', LV: 'mwl-seventh', LT: 'mwl-seventh',
  // Egypt, the Levant, and much of Africa (common app practice; unverified per country)
  EG: 'egypt', SD: 'egypt', SS: 'egypt', LY: 'egypt', SY: 'egypt', LB: 'egypt', JO: 'egypt', PS: 'egypt',
  AO: 'egypt', BF: 'egypt', BI: 'egypt', BJ: 'egypt', BW: 'egypt', CD: 'egypt', CF: 'egypt', CG: 'egypt',
  CI: 'egypt', CM: 'egypt', CV: 'egypt', DJ: 'egypt', ER: 'egypt', ET: 'egypt', GA: 'egypt', GH: 'egypt',
  GM: 'egypt', GN: 'egypt', GQ: 'egypt', GW: 'egypt', KE: 'egypt', KM: 'egypt', LR: 'egypt', LS: 'egypt',
  MG: 'egypt', ML: 'egypt', MR: 'egypt', MU: 'egypt', MW: 'egypt', MZ: 'egypt', NA: 'egypt', NE: 'egypt',
  NG: 'egypt', RW: 'egypt', SC: 'egypt', SL: 'egypt', SN: 'egypt', SO: 'egypt', ST: 'egypt', SZ: 'egypt',
  TD: 'egypt', TG: 'egypt', TZ: 'egypt', UG: 'egypt', ZA: 'egypt', ZM: 'egypt', ZW: 'egypt',
  // Iraq: Sunni and Shīʿa practice differ; left on MWL deliberately until researched.
};

export const DEFAULT_PROFILE_ID = 'mwl';

export const COUNTRY_PROFILE: Record<string, string> = Object.fromEntries(
  ISO_COUNTRIES.map((cc) => [cc, COUNTRY_OVERRIDES[cc] ?? DEFAULT_PROFILE_ID]),
);

for (const [cc, id] of Object.entries(COUNTRY_OVERRIDES)) {
  if (!(cc in COUNTRY_PROFILE)) throw new Error(`override for non-ISO country ${cc}`);
  if (PROFILE_INDEX[id] === undefined) throw new Error(`country ${cc} maps to unknown profile ${id}`);
}

/** Profile index for a country code (case-insensitive); unknown → MWL. */
export function profileIndexForCountry(cc: string | null | undefined): number {
  const id = (cc && COUNTRY_PROFILE[cc.toUpperCase()]) || DEFAULT_PROFILE_ID;
  return PROFILE_INDEX[id]!;
}
