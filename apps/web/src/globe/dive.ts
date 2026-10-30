/* eslint-disable @typescript-eslint/no-explicit-any */
// The dive (03): Google Photorealistic 3D Tiles on a SEPARATE WebGL2 canvas, in a local east-north-up frame
// (metres, origin at the masjid) so street level has no float jitter. The globe fades to black first:
// Google content is never blended with our NASA imagery (terms: "with or near a non-Google map").
// Enabled only when VITE_GOOGLE_MAPS_KEY is set; otherwise the caller falls back to a close globe view.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/plugins';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const KEY = (import.meta as any).env?.VITE_GOOGLE_MAPS_KEY as string | undefined;
const DEG = Math.PI / 180;
const MAX_DIVES_PER_DAY = 12; // per visitor; the hard cap is the Google Cloud quota

export class Dive {
  static get available() { return !!KEY; }
  active = false;
  private canvas?: HTMLCanvasElement;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 1, 160_000);
  private tiles?: TilesRenderer;
  private controls?: OrbitControls;
  private attrib = document.createElement('div');
  private raf = 0;

  static allowedToday() {
    try {
      const k = `ea.dives.${new Date().toISOString().slice(0, 10)}`;
      const n = +(localStorage.getItem(k) || 0);
      if (n >= MAX_DIVES_PER_DAY) return false;
      localStorage.setItem(k, String(n + 1));
    } catch { /* storage blocked: allow */ }
    return true;
  }

  async open(lat: number, lon: number, fadeGlobe: (to: number) => Promise<void>) {
    if (!KEY || this.active) return false;
    this.active = true;
    const c = (this.canvas = document.createElement('canvas'));
    c.className = 'dive-canvas';
    document.body.appendChild(c);
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, logarithmicDepthBuffer: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.setClearColor(0x000000, 1);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();

    const tiles = (this.tiles = new TilesRenderer());
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: KEY, autoRefreshToken: true }) as any);
    tiles.setCamera(this.camera);
    tiles.setResolutionFromRenderer(this.camera, r);
    // Local frame: invert the ENU frame at the masjid so it sits at the origin, z up, y north.
    const enu = new THREE.Matrix4();
    tiles.ellipsoid.getEastNorthUpFrame(lat * DEG, lon * DEG, 0, enu);
    tiles.group.matrixAutoUpdate = false;
    tiles.group.matrix.copy(enu).invert();
    tiles.group.updateMatrixWorld(true);
    this.scene.add(tiles.group);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1));

    this.camera.up.set(0, 0, 1);
    this.camera.position.set(0, -2600, 2200);
    this.camera.lookAt(0, 0, 0);
    const ctl = (this.controls = new OrbitControls(this.camera, c));
    ctl.enableDamping = true;
    ctl.maxPolarAngle = Math.PI * 0.47;
    ctl.minDistance = 60;
    ctl.maxDistance = 9000;

    this.attrib.className = 'dive-attrib';
    document.body.appendChild(this.attrib);

    await fadeGlobe(0); // globe → black
    c.style.opacity = '1';
    const t0 = performance.now();
    let ground = 0, groundFound = false;
    const ray = new THREE.Raycaster();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      // Settle onto the real ground height once tiles under the masjid have loaded.
      if (!groundFound) {
        ray.set(new THREE.Vector3(0, 0, 9000), new THREE.Vector3(0, 0, -1));
        const hit = ray.intersectObject(tiles.group, true)[0];
        if (hit) { ground = hit.point.z; groundFound = true; ctl.target.set(0, 0, ground); }
      }
      // Descent: 6 s from 3.4 km out to ~420 m, then free orbit.
      const t = Math.min(1, (performance.now() - t0) / 6000);
      if (t < 1) {
        const e = 1 - Math.pow(1 - t, 3);
        const d = 3400 - 2980 * e;
        this.camera.position.set(0, -d * 0.62, ground + d * 0.78);
        this.camera.lookAt(0, 0, ground);
        ctl.target.set(0, 0, ground);
      } else ctl.update();
      tiles.update();
      r.render(this.scene, this.camera);
      const a: any[] = [];
      (tiles as any).getAttributions?.(a);
      const txt = a.map((x) => (typeof x.value === 'string' ? x.value : '')).filter(Boolean).join(' · ');
      this.attrib.innerHTML = `<strong>Google</strong>${txt ? ` · ${txt.replace(/</g, '&lt;')}` : ''}`;
    };
    loop();
    return true;
  }

  async close(fadeGlobe: (to: number) => Promise<void>) {
    if (!this.active) return;
    if (this.canvas) this.canvas.style.opacity = '0';
    await new Promise((r) => setTimeout(r, 700));
    cancelAnimationFrame(this.raf);
    this.tiles?.dispose();
    this.renderer?.dispose();
    this.canvas?.remove();
    this.attrib.remove();
    this.controls?.dispose();
    this.active = false;
    await fadeGlobe(1);
  }
}
