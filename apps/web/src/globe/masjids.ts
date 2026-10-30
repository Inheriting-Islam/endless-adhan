/* eslint-disable @typescript-eslint/no-explicit-any */
// Every mapped masjid as a GPU point. Each carries its 15 event minutes (5 prayers × D-1, D, D+1,
// relative to 0h UTC of D) from the canonical CPU engine; the shader only compares them with "now".
import { dataUrl } from '../data.ts';
import * as THREE from 'three/webgpu';
import {
  float, vec3, vec4, uv, length, smoothstep, select, min, max, exp, instancedBufferAttribute, uniform, mix, sin, hash, instanceIndex, clamp,
} from 'three/tsl';
import { toXYZ } from '../geo.ts';
import { PRAYER_COLORS } from './globe.ts';

export interface MasjidData {
  n: number;
  lat: Float32Array;
  lon: Float32Array;
  profile: Uint8Array;
  cls: Uint8Array;
  city: Int32Array;
  nCities: number;
}

export async function loadMasjids(url = dataUrl('masjids.bin')): Promise<MasjidData> {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'EADM') throw new Error('bad masjid data');
  const n = dv.getUint32(8, true), nCities = dv.getUint32(12, true);
  let o = 16;
  const lat = new Float32Array(buf, o, n); o += n * 4;
  const lon = new Float32Array(buf, o, n); o += n * 4;
  const profile = new Uint8Array(buf, o, n); o += n;
  const cls = new Uint8Array(buf, o, n); o += n;
  o += (4 - (o % 4)) % 4;
  const city = new Int32Array(buf, o, n);
  return { n, lat, lon, profile, cls, city, nCities };
}

export class MasjidLayer {
  sprite: THREE.Sprite;
  uNow = uniform(0);
  uDist = uniform(3);
  uFocus = uniform(-1);
  private slotAttrs: THREE.InstancedBufferAttribute[] = [];

  constructor(scene: THREE.Scene, public data: MasjidData, maxPoints: number) {
    const n = data.n;
    // On small tiers draw a deterministic subset; counts never depend on this (they use the event index).
    const step = Math.max(1, Math.ceil(n / maxPoints));
    const drawn = Math.ceil(n / step);
    const pos = new Float32Array(drawn * 3);
    const cls = new Float32Array(drawn);
    for (let i = 0, j = 0; i < n; i += step, j++) {
      toXYZ(data.lat[i]!, data.lon[i]!, 1.0012, pos, j * 3);
      cls[j] = data.cls[i]!;
    }
    this.step = step;
    this.drawn = drawn;
    for (let k = 0; k < 4; k++) this.slotAttrs.push(new THREE.InstancedBufferAttribute(new Float32Array(drawn * 4).fill(1e6), 4));

    const m = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
    m.positionNode = instancedBufferAttribute(new THREE.InstancedBufferAttribute(pos, 3));
    const cAttr: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(cls, 1));
    const s = this.slotAttrs.map((a) => instancedBufferAttribute(a) as any);
    const slot = (k: number) => s[k >> 2][['x', 'y', 'z', 'w'][k & 3]!];

    // Latest event at or before now (and which prayer it was).
    const BIG = float(1e6);
    let since: any = BIG, prayer: any = float(-1);
    for (let k = 0; k < 15; k++) {
      const dt = this.uNow.sub(slot(k));
      const better = dt.greaterThanEqual(0).and(dt.lessThan(since));
      since = select(better, dt, since);
      prayer = select(better, float(k % 5), prayer);
    }
    const colors = PRAYER_COLORS.map((h) => new THREE.Color(h));
    let col: any = vec3(1, 0.78, 0.5);
    colors.forEach((c, p) => { col = select(prayer.equal(p), vec3(c.r, c.g, c.b), col); });

    const entering = float(1).sub(smoothstep(3.6, 4.2, since)); // first 4 minutes
    const pulse = sin(since.mul(6.283).add(hash(instanceIndex as any).mul(6.283))).mul(0.25).add(0.75);
    const recent = exp(since.div(-9)).mul(1 - 0);
    const ember = float(0.16);
    const uncertain = select(cAttr.equal(1), float(0.45), float(1));
    const inten = max(entering.mul(pulse).mul(1.25), max(recent.mul(0.55), ember)).mul(uncertain);
    // Colour: prayer colour while recent, warm ember otherwise.
    const tint = mix(vec3(1.0, 0.72, 0.42), col, clamp(entering.add(recent.mul(1.4)), 0, 1));

    // Point size: grows as you zoom in; entering points bloom larger.
    const zoom = clamp(float(3.2).div(this.uDist), 0.6, 14);
    const base = min(float(1.6).mul(zoom.pow(0.55)), float(7));
    m.sizeNode = base.mul(float(1).add(entering.mul(2.2)).add(recent.mul(0.6)));
    const d = length(uv().sub(0.5)).mul(2);
    const shape = float(1).sub(smoothstep(0.0, 1, d)).pow(1.6);
    m.colorNode = vec4(tint.mul(inten).mul(1.6), shape.mul(clamp(inten.mul(1.8), 0, 1)));

    this.sprite = new THREE.Sprite(m);
    this.sprite.count = drawn;
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 2;
    scene.add(this.sprite);
  }

  step: number;
  dayMs = 0;
  drawn: number;

  /** slots: 16 floats per masjid (full dataset) from the worker. */
  setSchedules(slots: Float32Array) {
    const st = this.step;
    for (let k = 0; k < 4; k++) {
      const a = this.slotAttrs[k]!.array as Float32Array;
      for (let j = 0; j < this.drawn; j++) {
        const i = j * st;
        a[j * 4] = slots[i * 16 + k * 4]!;
        a[j * 4 + 1] = slots[i * 16 + k * 4 + 1]!;
        a[j * 4 + 2] = slots[i * 16 + k * 4 + 2]!;
        a[j * 4 + 3] = slots[i * 16 + k * 4 + 3]!;
      }
      this.slotAttrs[k]!.needsUpdate = true;
    }
  }
}
