#!/usr/bin/env bash
# Static inputs for the data build (downloaded once, refreshed weekly in CI). Everything lands in pipeline/raw/.
set -euo pipefail
cd "$(dirname "$0")/raw" 2>/dev/null || { mkdir -p "$(dirname "$0")/raw"; cd "$(dirname "$0")/raw"; }
UA="EndlessAdhan/0.1 (+https://inheritingislam.com)"
get() { [[ -s "$2" && -z "${FORCE:-}" ]] || curl -sS -L --fail -A "$UA" -o "$2" "$1"; }

# Country borders (Natural Earth, public domain) and admin-1 (used by timetable zone matching)
get https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson ne_10m_admin_0_countries.geojson
get https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson ne_10m_admin_1_states_provinces.geojson
# Gazetteer for timetable zone matching (OSM places/districts, ODbL): committed snapshot, so CI never needs QLever for it
mkdir -p timetables
for f in places-my.tsv places-ma.tsv districts-my-list.tsv places-fetched-at.txt; do [[ -s timetables/$f ]] || cp ../state/gazetteer/$f timetables/; done
[[ -s timetables/districts-my.tsv ]] || gunzip -c ../state/gazetteer/districts-my.tsv.gz > timetables/districts-my.tsv
# Cities (GeoNames, CC BY 4.0)
if [[ ! -s cities15000.txt || -n "${FORCE:-}" ]]; then get https://download.geonames.org/export/dump/cities15000.zip cities15000.zip && unzip -o -q cities15000.zip; fi
get https://download.geonames.org/export/dump/countryInfo.txt countryInfo.txt
# Time-zone boundaries (timezone-boundary-builder, ODbL)
if [[ ! -s combined.json || -n "${FORCE:-}" ]]; then get https://github.com/evansiroky/timezone-boundary-builder/releases/latest/download/timezones.geojson.zip tz-full.zip && unzip -o -q tz-full.zip; fi

# Wikidata: well-known mosques, and those also classed as churches/cathedrals (CC0)
WD=https://query.wikidata.org/sparql
# Wikidata's query service times out under load (504): retry, and leave the previous file in place on failure.
wd() { for i in 1 2 3; do curl -sS -m 300 --fail -G "$WD" -H "Accept: text/tab-separated-values" -A "$UA" --data-urlencode "query=$1" -o "$2.tmp" && mv "$2.tmp" "$2" && return 0; sleep $((20 * i)); done; echo "::warning::Wikidata unavailable for $2"; return 0; }
wd 'SELECT ?m ?mLabel ?arLabel ?coord ?cc ?sl ?img WHERE {
  ?m wdt:P31/wdt:P279* wd:Q32815 ; wdt:P625 ?coord ; wikibase:sitelinks ?sl .
  FILTER(?sl >= 8)
  OPTIONAL { ?m wdt:P17 ?c . ?c wdt:P297 ?cc }
  OPTIONAL { ?m rdfs:label ?arLabel FILTER(LANG(?arLabel) = "ar") }
  OPTIONAL { ?m wdt:P18 ?img }
  FILTER NOT EXISTS { ?m wdt:P576 ?dissolved }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY DESC(?sl)' wikidata-mosques.tsv
wd 'SELECT DISTINCT ?m WHERE { ?m wdt:P31/wdt:P279* wd:Q32815 ; wikibase:sitelinks ?sl . FILTER(?sl >= 8) { ?m wdt:P31/wdt:P279* wd:Q16970 } UNION { ?m wdt:P31/wdt:P279* wd:Q2977 } }' wikidata-not-mosques.tsv
echo "inputs ready"
