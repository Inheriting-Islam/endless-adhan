// IANA time zone of each masjid (from boundary polygons, built by pipeline/build_tz.mjs).
import { dataUrl } from './data.ts';
let data: Promise<{ zones: string[]; idx: Uint16Array }> | null = null;
function load() {
  data ??= Promise.all([
    fetch(dataUrl('tz.json')).then((r) => r.json()),
    fetch(dataUrl('masjid-tz.bin')).then((r) => r.arrayBuffer()),
  ]).then(([zones, b]) => ({ zones, idx: new Uint16Array(b) }));
  return data;
}
export async function tzOf(i: number): Promise<string | null> {
  const d = await load().catch(() => null);
  return d ? d.zones[d.idx[i]!] ?? null : null;
}
