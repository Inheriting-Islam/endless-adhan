// Qibla convergence: faint great-circle arcs from a sample of masjids entering their time to Makkah.
// These are directions to the qibla, not observed worship (02).
import * as THREE from 'three/webgpu';
import { attribute, vec4, uniform, smoothstep } from 'three/tsl';
import { toXYZ, MAKKAH, DEG } from '../geo.ts';
import { PRAYER_COLORS } from './globe.ts';

const SEG = 40;
const MAX = 300;

export class QiblaLines {
  lines: THREE.LineSegments;
  private pos = new Float32Array(MAX * SEG * 2 * 3);
  private col = new Float32Array(MAX * SEG * 2 * 4);
  private geo = new THREE.BufferGeometry();
  uOpacity = uniform(0.5);
  enabled = true;
  private sources: [number, number, number][] = [];
  private colors = PRAYER_COLORS.map((h) => new THREE.Color(h));

  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('lcolor', new THREE.BufferAttribute(this.col, 4));
    this.geo.setDrawRange(0, 0);
    const m = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const c = attribute('lcolor', 'vec4');
    m.colorNode = vec4(c.xyz, c.w.mul(this.uOpacity));
    this.lines = new THREE.LineSegments(this.geo, m);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 3;
    scene.add(this.lines);
    void smoothstep;
  }

  setEnabled(on: boolean) { this.enabled = on; this.lines.visible = on; }

  setSources(src: [number, number, number][]) {
    this.sources = src.slice(0, MAX);
    const mk = toXYZ(MAKKAH.lat, MAKKAH.lon, 1) as number[];
    const B = new THREE.Vector3(mk[0], mk[1], mk[2]);
    let v = 0;
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    for (const [lat, lon, prayer] of this.sources) {
      const a = toXYZ(lat, lon, 1) as number[];
      const A = new THREE.Vector3(a[0], a[1], a[2]);
      const ang = A.angleTo(B);
      if (ang < 0.5 * DEG || ang > 178 * DEG) continue; // near-antipodal: direction is ill-defined
      const c = this.colors[prayer] ?? this.colors[1]!;
      const lift = Math.min(0.035, ang * 0.025);
      for (let s = 0; s < SEG; s++) {
        for (const [k, out] of [[s, p0], [s + 1, p1]] as const) {
          const t = k / SEG;
          slerp(A, B, ang, t, out).normalize();
          out.multiplyScalar(1.002 + Math.sin(Math.PI * t) * lift);
        }
        this.pos.set([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], v * 3);
        // Brighter toward Makkah: all directions converge on one point.
        const w0 = 0.15 + 0.85 * (s / SEG) ** 2, w1 = 0.15 + 0.85 * ((s + 1) / SEG) ** 2;
        this.col.set([c.r, c.g, c.b, w0 * 0.55, c.r, c.g, c.b, w1 * 0.55], v * 4);
        v += 2;
      }
    }
    this.geo.setDrawRange(0, v);
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.lcolor!.needsUpdate = true;
  }

  update(cameraDist: number) {
    // Fade out close to the ground, where arcs would clutter the view.
    this.uOpacity.value = Math.min(0.6, Math.max(0.12, (cameraDist - 1.6) * 0.35));
  }
}

function slerp(a: THREE.Vector3, b: THREE.Vector3, ang: number, t: number, out: THREE.Vector3) {
  const s = Math.sin(ang);
  const wa = Math.sin((1 - t) * ang) / s, wb = Math.sin(t * ang) / s;
  return out.set(a.x * wa + b.x * wb, a.y * wa + b.y * wb, a.z * wa + b.z * wb);
}
