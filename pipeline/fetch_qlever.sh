#!/usr/bin/env bash
# Extract every OSM Muslim place of worship (A) and building=mosque without amenity (B) from QLever's OSM planet index.
# Fails loudly on HTTP errors; validates each result against the previous extract; only then replaces it (Codex review #7).
set -euo pipefail
cd "$(dirname "$0")/raw"
EP=https://qlever.dev/api/osm-planet
UA="EndlessAdhan/0.1 (+https://inheritingislam.com; weekly refresh)"
PFX='PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>'
SEL='SELECT ?osm ?c (SAMPLE(?n0) AS ?name) (SAMPLE(?n1) AS ?name_ar) (SAMPLE(?n2) AS ?name_en) (SAMPLE(?p0) AS ?pow) (SAMPLE(?b0) AS ?building) (SAMPLE(?d0) AS ?denomination) (SAMPLE(?ds) AS ?disused)'
OPT='?osm geo:hasGeometry/geo:asWKT ?w . BIND(geof:centroid(?w) AS ?c)
 OPTIONAL { ?osm osmkey:name ?n0 } OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:ar> ?n1 } OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:en> ?n2 }
 OPTIONAL { ?osm osmkey:place_of_worship ?p0 } OPTIONAL { ?osm osmkey:building ?b0 } OPTIONAL { ?osm osmkey:denomination ?d0 }
 OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:disused:amenity> ?ds }'

fetch() { # $1 = out file, $2 = where-clause
  local Q="$PFX
$SEL WHERE { $2 $OPT } GROUP BY ?osm ?c"
  # POST first; some networks (e.g. cloud CI) are refused POST but allowed GET.
  curl -sS -L --fail -m 1800 -A "$UA" -H "Accept: text/tab-separated-values" --data-urlencode "query=$Q" $EP -o "$1.tmp" \
    || curl -sS -L --fail -m 1800 -G -A "$UA" -H "Accept: text/tab-separated-values" --data-urlencode "query=$Q" $EP -o "$1.tmp"
  head -1 "$1.tmp" | grep -q '^?osm' || { echo "bad header in $1"; exit 1; }
  local new=$(wc -l < "$1.tmp") old=0
  [[ -f "$1" ]] && old=$(wc -l < "$1")
  # Refuse a result that shrank by more than 10% (an outage or partial index), keeping the last good extract.
  if (( old > 0 && new * 10 < old * 9 )); then echo "$1: $new rows vs $old before; refusing (kept previous)"; exit 1; fi
  echo "$1: $new rows (was $old)"
}
fetch qlever-a.tsv '?osm osmkey:amenity "place_of_worship" . ?osm osmkey:religion "muslim" .'
fetch qlever-b.tsv '?osm osmkey:building "mosque" . FILTER NOT EXISTS { ?osm osmkey:amenity "place_of_worship" }'
mv qlever-a.tsv.tmp qlever-a.tsv && mv qlever-b.tsv.tmp qlever-b.tsv
date -u +%Y-%m-%dT%H:%M:%SZ > qlever-fetched-at.txt
