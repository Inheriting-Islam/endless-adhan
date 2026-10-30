// Point → country lookup over Natural Earth 10m admin-0, exact even-odd test using
// edges bucketed by latitude band. Fast enough for ~1M points in a few seconds.
import fs from 'node:fs';

const BUCKET_DEG = 0.1;
const NB = Math.round(180 / BUCKET_DEG);

// Local calculation practice for territories Natural Earth splits out (04/05: follow
// known local practice, independent of drawn borders).
const ISO_OVERRIDES = {
  'Western Sahara': 'MA',
  'N. Cyprus': 'TR',
  'Somaliland': 'SO',
  'Dhekelia': 'CY',
  'Akrotiri': 'CY',
  'Cyprus U.N. Buffer Zone': 'CY',
  'Siachen Glacier': null,
  'Bir Tawil': 'SD',
  'Kosovo': 'XK',
};

export function loadCountries(path) {
  const g = JSON.parse(fs.readFileSync(path, 'utf8'));
  const iso = [];
  const buckets = Array.from({ length: NB }, () => []);
  g.features.forEach((f, ci) => {
    const p = f.properties;
    let code = p.ISO_A2_EH && p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2;
    if (p.NAME in ISO_OVERRIDES) code = ISO_OVERRIDES[p.NAME];
    if (code === '-99') code = null;
    iso.push(code);
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      for (const ring of poly) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [x1, y1] = ring[j], [x2, y2] = ring[i];
          if (y1 === y2) continue;
          const lo = Math.max(0, Math.floor((Math.min(y1, y2) + 90) / BUCKET_DEG));
          const hi = Math.min(NB - 1, Math.floor((Math.max(y1, y2) + 90) / BUCKET_DEG));
          for (let b = lo; b <= hi; b++) buckets[b].push(ci, x1, y1, x2, y2);
        }
      }
    }
  });
  const flat = buckets.map((b) => Float64Array.from(b));
  return { iso, buckets: flat, names: g.features.map((f) => f.properties.NAME) };
}

/** Index of the country containing (lat, lon), or -1. */
export function countryIndexAt(C, lat, lon) {
  const b = Math.min(NB - 1, Math.max(0, Math.floor((lat + 90) / BUCKET_DEG)));
  const e = C.buckets[b];
  let parity = null;
  for (let k = 0; k < e.length; k += 5) {
    const y1 = e[k + 2], y2 = e[k + 4];
    if ((y1 > lat) !== (y2 > lat)) {
      const x1 = e[k + 1], x2 = e[k + 3];
      const xi = x1 + ((lat - y1) * (x2 - x1)) / (y2 - y1);
      if (xi > lon) {
        parity ??= new Map();
        const c = e[k];
        parity.set(c, !parity.get(c));
      }
    }
  }
  if (!parity) return -1;
  for (const [c, inside] of parity) if (inside) return c;
  return -1;
}

/** Generic polygon index (same bucketed even-odd test) keyed by a property, e.g. tzid. */
export function loadPolygons(path, keyOf) {
  const g = JSON.parse(fs.readFileSync(path, 'utf8'));
  const keys = [];
  const buckets = Array.from({ length: NB }, () => []);
  g.features.forEach((f, ci) => {
    keys.push(keyOf(f.properties));
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j], [x2, y2] = ring[i];
        if (y1 === y2) continue;
        const lo = Math.max(0, Math.floor((Math.min(y1, y2) + 90) / BUCKET_DEG));
        const hi = Math.min(NB - 1, Math.floor((Math.max(y1, y2) + 90) / BUCKET_DEG));
        for (let b = lo; b <= hi; b++) buckets[b].push(ci, x1, y1, x2, y2);
      }
    }
  });
  return { iso: keys, buckets: buckets.map((b) => Float64Array.from(b)) };
}
