// Simulated time. "Live" means the displayed instant tracks the real clock;
// scrubbing or speeding up detaches it. Audio never follows simulated speed (06).

export type ClockListener = (ms: number) => void;

class Clock {
  /** Real clock correction (server time − device time); set by syncServerTime. */
  skew = 0;
  /** Simulated instant when `anchorReal` was taken. */
  private anchorSim = 0;
  private anchorReal = 0;
  speed = 1;
  live = true;

  constructor() {
    this.reset();
  }

  realNow() {
    return Date.now() + this.skew;
  }

  now() {
    if (this.live) return this.realNow();
    return this.anchorSim + (this.realNow() - this.anchorReal) * this.speed;
  }

  /** Jump to an instant (detaches from live unless it's within a second of real time and speed is 1). */
  set(ms: number) {
    this.anchorSim = ms;
    this.anchorReal = this.realNow();
    this.live = this.speed === 1 && Math.abs(ms - this.realNow()) < 1000;
  }

  setSpeed(s: number) {
    const t = this.now();
    this.speed = s;
    this.set(t);
    if (s !== 1) this.live = false;
  }

  reset() {
    this.speed = 1;
    this.live = true;
    this.anchorSim = this.realNow();
    this.anchorReal = this.anchorSim;
  }
}

export const clock = new Clock();

/** Server time sync (only when a /now endpoint exists; harmless otherwise). */
export async function syncServerTime(url = '/api/now') {
  try {
    const t0 = Date.now();
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) return;
    const { now } = await r.json();
    const t1 = Date.now();
    // Reject slow round-trips and nonsense; a live view must not jump on a bad sample.
    if (t1 - t0 > 2000 || typeof now !== 'number' || !Number.isFinite(now)) return;
    const live = clock.live, shown = clock.now();
    clock.skew = now - (t0 + t1) / 2;
    if (!live) clock.set(shown);
  } catch { /* offline or no server: use the device clock */ }
}
