// Canonical counts and the ticker, from the worker's sorted event index. Rendering never changes these (04).

export const ENTER_WINDOW = 4; // minutes a masjid counts as "entering" its prayer time

function upper(a: Int32Array, x: number) { // first index with a[i] > x
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m]! <= x) lo = m + 1; else hi = m; }
  return lo;
}

export interface CityRow { name: string; cc: string; country: string; lat: number; lon: number; pop: number; n: number; tz: string }

export class LiveIndex {
  constructor(
    public dayMs: number,
    private evMin: Int32Array[],
    public evIdx: Int32Array[],
    private cityEvents: Float64Array,
  ) {}

  /** Events with now − ENTER_WINDOW < t ≤ now, per prayer. nowMin is relative to 0h UTC of dayMs. */
  enteringByPrayer(nowMin: number): number[] {
    const f = Math.floor(nowMin);
    return this.evMin.map((a) => upper(a, f) - upper(a, f - ENTER_WINDOW));
  }

  /** Distinct masjids entering any prayer now (a masjid can enter two at once under high-latitude rules). */
  enteringDistinct(nowMin: number): number {
    const f = Math.floor(nowMin), seen = new Set<number>();
    this.evMin.forEach((a, p) => {
      const hi = upper(a, f), idx = this.evIdx[p]!;
      for (let k = upper(a, f - ENTER_WINDOW); k < hi; k++) seen.add(idx[k]!);
    });
    return seen.size;
  }

  /** Masjids whose prayer began within the last hour. */
  thisHour(nowMin: number, prayer: number) {
    const a = this.evMin[prayer]!, f = Math.floor(nowMin);
    return upper(a, f) - upper(a, f - 60);
  }

  /** Point indices entering now (for qibla lines, listening). */
  enteringPoints(nowMin: number, limit: number): { idx: number; prayer: number; t: number }[] {
    const f = Math.floor(nowMin), out: { idx: number; prayer: number; t: number }[] = [];
    this.evMin.forEach((a, p) => {
      const hi = upper(a, f), lo = upper(a, f - ENTER_WINDOW);
      const stride = Math.max(1, Math.floor((hi - lo) / limit));
      for (let k = lo; k < hi; k += stride) out.push({ idx: this.evIdx[p]![k]!, prayer: p, t: a[k]! });
    });
    return out;
  }

  /** Entries per bin for each prayer over [fromMin, fromMin + bins*binMin), from the canonical index. */
  histogram(fromMin: number, bins: number, binMin: number): Int32Array[] {
    return this.evMin.map((a) => {
      const h = new Int32Array(bins);
      for (let b = 0; b < bins; b++) {
        const lo = fromMin + b * binMin;
        h[b] = upper(a, lo + binMin - 1) - upper(a, lo - 1);
      }
      return h;
    });
  }

  /** Most recent city "first entries" at or before now (newest first). */
  recentCities(nowMin: number, k: number, maxAgeMin = 30) {
    const ce = this.cityEvents, n = ce.length / 4;
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ce[m * 4]! <= nowMin) lo = m + 1; else hi = m; }
    const out: { minute: number; prayer: number; city: number; count: number }[] = [];
    // Walk back; prefer cities with several masjids so the ticker names places people know.
    for (let i = lo - 1; i >= 0 && out.length < k * 6; i--) {
      const minute = ce[i * 4]!;
      if (nowMin - minute > maxAgeMin) break;
      out.push({ minute, prayer: ce[i * 4 + 1]!, city: ce[i * 4 + 2]!, count: ce[i * 4 + 3]! });
    }
    out.sort((a, b) => (b.minute - a.minute) || (b.count - a.count));
    const picked: typeof out = [];
    for (const e of out) {
      if (picked.length >= k) break;
      if (e.count < 3 && out.length > k * 2) continue;
      if (!picked.some((p) => p.city === e.city)) picked.push(e);
    }
    return picked;
  }
}
