// OSM gazetteer inputs for zone assignment (ODbL, same licence as our masjid data), from QLever's
// OSM planet index. Cached in pipeline/raw/timetables; --refresh re-queries.
//   places-my.tsv / places-ma.tsv : named place nodes/areas (city…hamlet) in a bbox, with name:ar / name:en
//   districts-my.tsv              : Malaysian admin_level=6 districts with WKT geometry (JAKIM zones are district-based)
import { politeGet } from './common.mjs';

const EP = 'https://qlever.dev/api/osm-planet';
const PFX = `PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>`;
const bbox = ([la0, la1, lo0, lo1]) => `FILTER(?lat > ${la0} && ?lat < ${la1} && ?lon > ${lo0} && ?lon < ${lo1})`;
const CENTROID = '?osm geo:hasGeometry/geo:asWKT ?w . BIND(geof:centroid(?w) AS ?c) BIND(geof:latitude(?c) AS ?lat) BIND(geof:longitude(?c) AS ?lon)';
const places = (b) => `${PFX}
SELECT ?osm ?place ?name ?name_ar ?name_en ?lat ?lon WHERE {
 VALUES ?place { "city" "town" "village" "suburb" "island" "locality" "quarter" "neighbourhood" "hamlet" }
 ?osm osmkey:place ?place . ?osm osmkey:name ?name . ${CENTROID} ${bbox(b)}
 OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:ar> ?name_ar } OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:en> ?name_en } }`;

const QUERIES = {
  'places-my.tsv': places([0.8, 7.6, 99.5, 119.5]),
  'places-ma.tsv': places([20.7, 36.0, -17.3, -0.9]),
  'districts-my.tsv': `${PFX}
SELECT ?osm ?name ?lat ?lon ?w WHERE {
 ?osm osmkey:boundary "administrative" . ?osm osmkey:admin_level 6 . ?osm osmkey:name ?name . ${CENTROID} ${bbox([0.8, 7.6, 99.5, 119.5])} }`,
};

export async function ensureGazetteer() {
  for (const [file, q] of Object.entries(QUERIES)) {
    const r = await politeGet(EP, file, {
      method: 'POST', accept: 'text/tab-separated-values', delayMs: 2000,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query: q }).toString(),
    });
    if (r.status !== 200) throw new Error(`QLever ${file}: HTTP ${r.status}`);
    if (!r.cached) console.log(`gazetteer: ${file} ${r.body.length} bytes`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await ensureGazetteer();
