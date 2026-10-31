#!/usr/bin/env bash
# CI data refresh. If QLever refuses this network, keep the committed masjid list and refresh everything
# that doesn't depend on a new OSM extract (time zones, landmarks + credits, official timetables).
set -euo pipefail
cd "$(dirname "$0")/.."
if bash pipeline/fetch_qlever.sh; then
  npm run data
else
  echo "::warning::QLever unavailable from this network; keeping the committed masjid data (refresh it locally with npm run data)."
  node --max-old-space-size=4096 pipeline/build_tz.mjs
  if [[ -s pipeline/raw/wikidata-mosques.tsv && -s pipeline/raw/wikidata-not-mosques.tsv ]]; then
    node pipeline/build_landmarks.mjs && node pipeline/build_landmark_credits.mjs
  else
    echo "::warning::Wikidata unavailable; keeping the committed landmarks."
  fi
  npm run timetables
fi
