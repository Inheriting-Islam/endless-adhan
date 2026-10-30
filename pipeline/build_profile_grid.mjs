// Builds the 0.5° authority-profile grid used for the illustrative prayer bands.
// Output: apps/web/public/data/profile-grid.bin
//   Uint8[720*360] profile index per cell (row 0 = 89.75°N), 255 = ocean (client uses fallback)
import fs from 'node:fs';
import path from 'node:path';
import { loadCountries, countryIndexAt } from './geo.mjs';
import { profileIndexForCountry } from '../packages/schedule/src/profiles.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = 720, H = 360, STEP = 0.5;
const C = loadCountries(path.join(ROOT, 'pipeline/raw/ne_10m_admin_0_countries.geojson'));

const grid = new Uint8Array(W * H).fill(255);
let land = 0;
for (let r = 0; r < H; r++) {
  const lat = 90 - (r + 0.5) * STEP;
  for (let c = 0; c < W; c++) {
    const lon = -180 + (c + 0.5) * STEP;
    const ci = countryIndexAt(C, lat, lon);
    if (ci >= 0) {
      grid[r * W + c] = profileIndexForCountry(C.iso[ci]);
      land++;
    }
  }
}
const out = path.join(ROOT, 'apps/web/public/data');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'profile-grid.bin'), grid);
console.log(`profile grid: ${land} land cells of ${W * H}`);
