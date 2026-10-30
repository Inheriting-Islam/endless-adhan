// Singapore — MUIS Muslim Prayer Timetable (one national timetable).
//   Source: data.gov.sg collection 2312 "Muslim Prayer Timetables" (Majlis Ugama Islam Singapura)
//   Licence: Singapore Open Data Licence v1.0 (data.gov.sg terms) — reuse permitted with attribution.
//   Out: apps/web/public/data/timetables/muis.json
import { politeGet, hhmm, writeTimetable } from './common.mjs';
import { FROM } from './jakim.mjs';

const COLLECTION = 'https://api-production.data.gov.sg/v2/public/api/collections/2312/metadata';
const META = (id) => `https://api-production.data.gov.sg/v2/public/api/datasets/${id}/metadata`;
const ROWS = (id) => `https://data.gov.sg/api/action/datastore_search?resource_id=${id}&limit=400`;
const TERMS = 'Contains information from the Muslim Prayer Timetable datasets accessed from data.gov.sg (MUIS), made available under the '
  + 'terms of the Singapore Open Data Licence version 1.0 (https://data.gov.sg/open-data-licence). robots.txt: Allow /.';

export async function run() {
  const col = JSON.parse((await politeGet(COLLECTION, 'muis/collection.json')).body);
  const ids = col.data.collectionMetadata.childDatasets;
  const zoneDays = new Map([['SG', new Map()]]);
  const used = [];
  for (const id of ids) {
    const meta = JSON.parse((await politeGet(META(id), `muis/${id}-meta.json`)).body).data;
    // Per-year datasets only (the consolidated one duplicates them); skip years that end before FROM.
    if (!/^Muslim Prayer Timetable \d{4}$/.test(meta.name) || meta.coverageEnd.slice(0, 10) < FROM) continue;
    const r = JSON.parse((await politeGet(ROWS(id), `muis/${id}-rows.json`)).body);
    if (!r.success) throw new Error(`MUIS ${id}: datastore_search failed`);
    for (const row of r.result.records) {
      if (row.Date < FROM) continue;
      // Times are 24-hour local (SGT); guard against a 12-hour sheet by lifting afternoon values.
      const t = [row.Subuh, row.Syuruk, row.Zohor, row.Asar, row.Maghrib, row.Isyak].map(hhmm);
      for (const k of [2, 3, 4, 5]) if (t[k] >= 0 && t[k] < 11 * 60) t[k] += 12 * 60;
      zoneDays.get('SG').set(row.Date, t);
    }
    used.push(`${meta.name} (${id}, updated ${meta.lastUpdatedAt.slice(0, 10)})`);
  }
  writeTimetable({
    authority: 'muis', tz: 'Asia/Singapore', zones: [{ id: 'SG', name: 'Singapore', lat: 1.3521, lon: 103.8198 }], zoneDays,
    source: 'https://data.gov.sg/collections/2312/view', terms: TERMS,
    extra: { label: 'MUIS (Majlis Ugama Islam Singapura) via data.gov.sg', datasets: used },
  });
}

if (import.meta.url === `file://${process.argv[1]}`) await run();
