"""Fetch every OSM Muslim place of worship (set A) and building=mosque without the amenity tag (set B),
tile by tile, from public Overpass mirrors. Output: raw/tiles/{set}_{s}_{w}.tsv, then merged files.
Records the Overpass base timestamp of each tile in raw/tiles/meta.tsv."""
import os, subprocess, time

MIRRORS = ["https://overpass-api.de/api/interpreter",
           "https://overpass.private.coffee/api/interpreter",
           "https://overpass.kumi.systems/api/interpreter"]
UA = "EndlessAdhan/0.1 (+https://inheritingislam.com)"
HEAD_A = '[out:csv(::type,::id,::lat,::lon,name,"name:en","name:ar",place_of_worship,building,denomination,"disused";true;"\\t")][timeout:600];'
HEAD_B = '[out:csv(::type,::id,::lat,::lon,name,"name:en","name:ar",amenity,religion,"disused";true;"\\t")][timeout:600];'
OUT = os.path.join(os.path.dirname(__file__), "raw", "tiles")
os.makedirs(OUT, exist_ok=True)

def q(kind, s, w, n, e):
    bbox = f"({s},{w},{n},{e})"
    if kind == "a":
        return HEAD_A + f'nwr["amenity"="place_of_worship"]["religion"="muslim"]{bbox};out center qt;'
    return HEAD_B + f'nwr["building"="mosque"]["amenity"!="place_of_worship"]{bbox};out center qt;'

def fetch(query):
    for attempt in range(8):
        url = MIRRORS[attempt % len(MIRRORS)]
        try:
            r = subprocess.run(["curl", "-sS", "--fail", "-m", "700", "-A", UA, "--data-urlencode", "data=" + query, url],
                               capture_output=True, text=True)
            if r.returncode != 0:
                raise RuntimeError(r.stderr.strip() or f"curl exit {r.returncode}")
            body = r.stdout
            if "runtime error" in body or "Too Many Requests" in body:
                raise RuntimeError(body[:200])
            return body
        except Exception as ex:
            print(f"  retry {attempt} on {url}: {str(ex)[:120]}", flush=True)
            time.sleep(15 * (attempt + 1))
    raise RuntimeError("failed")

def tiles(step):
    for s in range(-90, 90, step):
        for w in range(-180, 180, step):
            yield s, w, s + step, w + step

def run(kind, s, w, n, e, depth=0):
    path = os.path.join(OUT, f"{kind}_{s}_{w}_{n}_{e}.tsv")
    if os.path.exists(path):
        return
    try:
        body = fetch(q(kind, s, w, n, e))
    except RuntimeError:
        if depth < 2 and (n - s) > 5:  # split dense tiles into quarters
            ms, mw = (s + n) / 2, (w + e) / 2
            for a, b, c, d in [(s, w, ms, mw), (s, mw, ms, e), (ms, w, n, mw), (ms, mw, n, e)]:
                run(kind, a, b, c, d, depth + 1)
            return
        raise
    with open(path, "w") as f:
        f.write(body)
    print(f"{kind} {s},{w}: {body.count(chr(10)) - 1} rows", flush=True)
    time.sleep(3)

import sys
REVERSE = "--reverse" in sys.argv
if REVERSE:
    MIRRORS.reverse()
for kind in (("b", "a") if REVERSE else ("a", "b")):
    ts = list(tiles(30))
    for t in (reversed(ts) if REVERSE else ts):
        run(kind, *t)
print("ALL DONE", flush=True)
