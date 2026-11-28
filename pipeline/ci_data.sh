#!/usr/bin/env bash
# CI data refresh. If QLever refuses this network, keep the committed masjid list and refresh everything
# that doesn't depend on a new OSM extract (time zones, landmarks + credits, official timetables, permitted ones only).
set -euo pipefail
cd "$(dirname "$0")/.."

# Some authority servers (habous.gov.ma) send an incomplete certificate chain. macOS fills the gap itself;
# on Linux we fetch the missing intermediate from the address in the server's own certificate (AIA) and add
# it to the trust bundle. Verification stays fully on.
complete_chain() {
  local host=$1 aia
  aia=$(echo | openssl s_client -connect "$host:443" -servername "$host" 2>/dev/null | openssl x509 -noout -text 2>/dev/null | grep -m1 "CA Issuers" | sed 's/.*URI://') || true
  [[ -n "$aia" ]] || return 0
  curl -sS -m 30 "$aia" -o /tmp/inter.crt && (openssl x509 -inform DER -in /tmp/inter.crt -out /tmp/inter.pem 2>/dev/null || cp /tmp/inter.crt /tmp/inter.pem)
  cat /etc/ssl/certs/ca-certificates.crt /tmp/inter.pem > /tmp/ca-bundle.pem && export CURL_CA_BUNDLE=/tmp/ca-bundle.pem NODE_EXTRA_CA_CERTS=/tmp/inter.pem
  echo "completed certificate chain for $host via $aia"
}
# A single authority failing keeps its previous timetable; warn instead of failing the whole refresh.
timetables_ci() {
  [[ -f /etc/ssl/certs/ca-certificates.crt ]] && complete_chain www.habous.gov.ma
  npm run timetables || echo "::warning::One or more timetable authorities failed this week; their previous timetables were kept."
}
if bash pipeline/fetch_qlever.sh; then
  npm run data:build && timetables_ci
else
  echo "::warning::QLever unavailable from this network; keeping the committed masjid data (refresh it locally with npm run data)."
  node --max-old-space-size=4096 pipeline/build_tz.mjs
  if [[ -s pipeline/raw/wikidata-mosques.tsv && -s pipeline/raw/wikidata-not-mosques.tsv ]]; then
    node pipeline/build_landmarks.mjs && node pipeline/build_landmark_credits.mjs
  else
    echo "::warning::Wikidata unavailable; keeping the committed landmarks."
  fi
  timetables_ci
fi
