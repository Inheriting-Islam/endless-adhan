// Every data file is fetched pinned to one build id from a never-cached manifest, so files from
// different builds can't mix (a stale masjids.bin with fresh name shards would mislabel masjids).
let build = '';
export let manifest: { build: string; data: string; total: number } | null = null;
export async function initData() {
  manifest = await fetch('/data/manifest.json', { cache: 'no-store' }).then((r) => r.json());
  build = manifest!.build ?? '';
  return manifest!;
}
export const dataUrl = (p: string) => `/data/${p}${build ? `?v=${build}` : ''}`;
