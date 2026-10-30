/**
 * Batch timing: node packages/schedule/scripts/bench.ts [points=1000000]
 * Random points (uniform on the sphere, |lat| <= 67.5°), random profiles.
 */
import { PROFILE_LIST, computeDayBatch } from '../src/index.ts';

const N = Number(process.argv[2] ?? 1_000_000);
const lat = new Float32Array(N), lon = new Float32Array(N), prof = new Uint8Array(N);
let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
for (let i = 0; i < N; i++) {
  lat[i] = ((Math.asin(2 * rnd() - 1) * 180) / Math.PI) * 0.75;
  lon[i] = rnd() * 360 - 180;
  prof[i] = Math.floor(rnd() * PROFILE_LIST.length);
}
computeDayBatch(lat.subarray(0, 50_000), lon.subarray(0, 50_000), prof.subarray(0, 50_000), Date.UTC(2027, 0, 1)); // warm-up
for (const m of [0, 2, 5, 8, 11]) {
  const d = Date.UTC(2027, m, 21);
  const t0 = performance.now();
  computeDayBatch(lat, lon, prof, d);
  console.log(`${new Date(d).toISOString().slice(0, 10)}: ${N.toLocaleString()} points in ${(performance.now() - t0).toFixed(0)} ms`);
}
