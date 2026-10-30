#!/bin/zsh
# Extract every OSM Muslim place of worship (A) and building=mosque without amenity (B) from QLever's OSM planet index.
set -e
cd "$(dirname "$0")/raw"
EP=https://qlever.dev/api/osm-planet
PFX='PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>'
SEL='SELECT ?osm ?c (SAMPLE(?n0) AS ?name) (SAMPLE(?n1) AS ?name_ar) (SAMPLE(?n2) AS ?name_en) (SAMPLE(?p0) AS ?pow) (SAMPLE(?b0) AS ?building) (SAMPLE(?d0) AS ?denomination) (SAMPLE(?ds) AS ?disused)'
OPT='?osm geo:hasGeometry/geo:asWKT ?w . BIND(geof:centroid(?w) AS ?c)
 OPTIONAL { ?osm osmkey:name ?n0 } OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:ar> ?n1 } OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:en> ?n2 }
 OPTIONAL { ?osm osmkey:place_of_worship ?p0 } OPTIONAL { ?osm osmkey:building ?b0 } OPTIONAL { ?osm osmkey:denomination ?d0 }
 OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:disused:amenity> ?ds }'
curl -sS -L -m 1800 -H "Accept: text/tab-separated-values" --data-urlencode "query=$PFX
$SEL WHERE { ?osm osmkey:amenity \"place_of_worship\" . ?osm osmkey:religion \"muslim\" . $OPT } GROUP BY ?osm ?c" $EP -o qlever-a.tsv
curl -sS -L -m 1800 -H "Accept: text/tab-separated-values" --data-urlencode "query=$PFX
$SEL WHERE { ?osm osmkey:building \"mosque\" . FILTER NOT EXISTS { ?osm osmkey:amenity \"place_of_worship\" } $OPT } GROUP BY ?osm ?c" $EP -o qlever-b.tsv
date -u +%Y-%m-%dT%H:%M:%SZ > qlever-fetched-at.txt
wc -l qlever-a.tsv qlever-b.tsv
