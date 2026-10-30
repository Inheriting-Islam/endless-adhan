// Stable masjid IDs (persisted across data builds) ↔ record index in this build.
import { dataUrl } from './data.ts';
let ids: Promise<Uint32Array> | null = null;
let byId: Map<number, number> | null = null;

function load() {
  ids ??= fetch(dataUrl('masjid-ids.bin')).then((r) => r.arrayBuffer()).then((b) => new Uint32Array(b));
  return ids;
}
export async function stableIdOf(index: number) { return (await load())[index] ?? 0; }
export async function indexOfStableId(id: number) {
  const a = await load();
  if (!byId) { byId = new Map(); a.forEach((v, i) => byId!.set(v, i)); }
  return byId.get(id) ?? -1;
}
