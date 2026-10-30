// Geography helpers. Scene frame: Earth-fixed, unit sphere, y = north pole,
// lon 0 on +x, lon +90°E on −z (matches THREE.SphereGeometry's UV layout).
import { julianDayFromUtcMs, solarPosition } from '@schedule/solar.ts';

export const DEG = Math.PI / 180;
export const MAKKAH = { lat: 21.4225, lon: 39.8262 };

export function toXYZ(lat: number, lon: number, r = 1, out: Float32Array | number[] = [0, 0, 0], o = 0) {
  const la = lat * DEG, lo = lon * DEG, c = Math.cos(la);
  out[o] = r * c * Math.cos(lo);
  out[o + 1] = r * Math.sin(la);
  out[o + 2] = -r * c * Math.sin(lo);
  return out;
}

export function fromXYZ(x: number, y: number, z: number) {
  const r = Math.hypot(x, y, z);
  return { lat: Math.asin(y / r) / DEG, lon: Math.atan2(-z, x) / DEG };
}

/** Sub-solar point (where the Sun is overhead) at `ms`. */
export function subsolar(ms: number) {
  const p = solarPosition(julianDayFromUtcMs(ms));
  let lon = p.rightAscension - p.apparentSiderealTime;
  lon = ((lon + 540) % 360) - 180;
  return { lat: p.declination, lon };
}

/** Initial great-circle bearing from a point toward Makkah, degrees from north. */
export function qiblaBearing(lat: number, lon: number) {
  const φ1 = lat * DEG, φ2 = MAKKAH.lat * DEG, Δλ = (MAKKAH.lon - lon) * DEG;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

/** Great-circle distance in km. */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const a = Math.sin(((lat2 - lat1) * DEG) / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(((lon2 - lon1) * DEG) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Approximate home longitude from the browser's UTC offset (nothing leaves the device). */
export function guessHomeLon() {
  return Math.max(-180, Math.min(180, (-new Date().getTimezoneOffset() / 60) * 15));
}
