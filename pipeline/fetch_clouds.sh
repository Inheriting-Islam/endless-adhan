#!/usr/bin/env bash
# Latest global geostationary IR 10.8 µm mosaic (EUMETSAT "Geostationary Ring", 3-hourly) → clouds/latest.jpg + meta.json.
# Run every 3 h (GitHub Action / cron). Attribution: © EUMETSAT. [Terms to verify before launch]
set -e
OUT="$(dirname "$0")/../apps/web/public/clouds"
TMP=$(mktemp -d)
CAP=$(curl -sS -m 60 "https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.3.0&request=GetCapabilities")
T=$(printf "%s\n" "$CAP" | python3 -c "
import sys,re
x=sys.stdin.read(); i=x.find('<Name>mumi:worldcloudmap_ir108</Name>')
m=re.search(r'<Dimension name=\"time\" default=\"([^\"]+)\"', x[i:x.find('</Layer>', i)])
print(m.group(1) if m else '')")
[[ -z "$T" ]] && { echo "no time found"; exit 1; }
curl -sS -m 120 -o "$TMP/ir.png" "https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=mumi:worldcloudmap_ir108&styles=&crs=EPSG:4326&bbox=-90,-180,90,180&width=4096&height=2048&format=image/png&time=$T"
ffmpeg -v error -y -i "$TMP/ir.png" -vf "format=gray" -q:v 3 "$OUT/latest.jpg"
ffmpeg -v error -y -i "$TMP/ir.png" -vf "format=gray,scale=2048:1024" -q:v 4 "$OUT/latest-2k.jpg"
printf "%s\n" "{\"time\":\"$T\",\"source\":\"EUMETSAT Geostationary Ring IR10.8 (mumi:worldcloudmap_ir108)\",\"credit\":\"© EUMETSAT\"}" > "$OUT/meta.json"
rm -rf "$TMP"
echo "clouds $T"
