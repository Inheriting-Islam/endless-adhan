/* eslint-disable @typescript-eslint/no-explicit-any */
// The globe: renderer + Earth + atmosphere + stars + illustrative prayer field.
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, texture, uv, positionWorld, cameraPosition, normalize, dot, vec2, vec3, vec4, float,
  mix, smoothstep, pow, max, min, exp, clamp, asin, atan, select, reflect, length, abs, positionLocal, hash, instanceIndex,
  instancedBufferAttribute,
} from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { pass } from 'three/tsl';
import { toXYZ } from '../geo.ts';

export type Tier = 'high' | 'medium' | 'low';

export const PRAYER_COLORS = ['#cfe3ff', '#f6c453', '#f39a3d', '#f0607e', '#8a7dff'];
/** Must match the worker's FIELD_BASE. */
const FIELD_BASE = [300, 735, 900, 1080, 1170];

export const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

export class Globe {
  renderer!: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.005, 200);
  controls!: OrbitControls;
  pipeline!: THREE.RenderPipeline;
  earth!: THREE.Mesh;
  backend = 'webgpu';
  tier: Tier = 'high';

  /** Simulated minutes since 0h UTC of the field/masjid reference day. */
  uNow = uniform(0);
  uSun = uniform(new THREE.Vector3(1, 0, 0));
  uBandGain = uniform(1);
  uCoverage = uniform(0);
  /** 0..1: clouds fade out when the displayed time is far from when they were observed. */
  uClouds = uniform(0);
  cloudTime = 0;
  fieldTex: THREE.DataTexture[] = [];
  /** 1° grid of mapped-masjid density (log-scaled 0..255), for the Coverage view. */
  densityTex = new THREE.DataTexture(new Uint8Array(360 * 180 * 4), 360, 180, THREE.RGBAFormat);

  private onFrame: ((dt: number) => void)[] = [];
  private last = performance.now();

  constructor(private host: HTMLElement) {}

  async init() {
    if (new URLSearchParams(location.search).has('no3d')) throw new Error('3D disabled by ?no3d (testing the fallback)');
    const r = new THREE.WebGPURenderer({ antialias: true, alpha: false });
    await r.init();
    this.renderer = r;
    this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    this.tier = this.pickTier();
    r.setPixelRatio(Math.min(window.devicePixelRatio, this.tier === 'low' ? 1.5 : 2));
    r.setClearColor(0x000000, 1);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    this.host.appendChild(r.domElement);

    const c = new OrbitControls(this.camera, r.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.06;
    c.enablePan = false;
    c.minDistance = 1.08;
    c.maxDistance = 9;
    c.rotateSpeed = 0.5;
    c.zoomSpeed = 0.8;
    this.controls = c;

    this.buildStars();
    await this.buildEarth();
    this.buildAtmosphere();

    const scenePass = pass(this.scene, this.camera);
    const color = scenePass.getTextureNode('output');
    this.pipeline = new THREE.RenderPipeline(r);
    this.pipeline.outputNode = this.tier === 'low' ? color : color.add(bloom(color, 0.55, 0.35, 0.62));

    window.addEventListener('resize', () => this.resize());
    this.resize();
    r.setAnimationLoop(() => this.frame());
  }

  private pickTier(): Tier {
    const forced = new URLSearchParams(location.search).get('tier');
    if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
    const small = Math.min(screen.width, screen.height) < 700;
    const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    if (small || mem <= 3) return 'low';
    if (this.backend !== 'webgpu') return 'medium';
    return 'high';
  }

  addFrameHook(fn: (dt: number) => void) { this.onFrame.push(fn); }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame() {
    const t = performance.now(), dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    // Slower rotation when close to the surface.
    const d = this.camera.position.length();
    this.controls.rotateSpeed = 0.12 + 0.45 * Math.min(1, (d - 1) / 2.5);
    this.controls.update();
    for (const f of this.onFrame) f(dt);
    // Hidden behind a street-level dive: don't render two scenes at once.
    if (document.body.classList.contains('diving') && this.host.style.opacity === '0') return;
    this.pipeline.render();
  }

  setSun(lat: number, lon: number) {
    const v = toXYZ(lat, lon, 1) as number[];
    this.uSun.value.set(v[0]!, v[1]!, v[2]!).normalize();
  }

  lookAt(lat: number, lon: number, dist = 3.2) {
    const v = toXYZ(lat, lon, dist) as number[];
    this.camera.position.set(v[0]!, v[1]!, v[2]!);
    this.camera.lookAt(0, 0, 0);
    this.controls.update();
  }

  private buildStars() {
    const n = this.tier === 'low' ? 2500 : 7000;
    const pos = new Float32Array(n * 3), mag = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pos.set([60 * s * Math.cos(th), 60 * u, 60 * s * Math.sin(th)], i * 3);
      mag[i] = Math.pow(Math.random(), 6); // few bright, many faint
    }
    const m = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
    const aPos = new THREE.InstancedBufferAttribute(pos, 3), aMag = new THREE.InstancedBufferAttribute(mag, 1);
    m.positionNode = instancedBufferAttribute(aPos);
    const mg: any = instancedBufferAttribute(aMag);
    m.sizeNode = float(1.2).add(mg.mul(2.6));
    const d = length(uv().sub(0.5)).mul(2);
    m.colorNode = vec4(mix(vec3(0.75, 0.82, 1), vec3(1, 0.93, 0.8), hash(instanceIndex) as any), float(1).sub(smoothstep(0, 1, d)).mul(float(0.25).add(mg.mul(0.75))));
    const s = new THREE.Sprite(m);
    s.count = n;
    s.frustumCulled = false;
    s.renderOrder = -10;
    this.scene.add(s);
  }

  private async buildEarth() {
    const loader = new THREE.TextureLoader();
    const month = new Date().getUTCMonth() + 1;
    // Seasonal backdrop (Blue Marble NG monthly composites from 2004), for the current month.
    const nearest = month;
    const res = this.tier === 'low' ? '2k' : '4k';
    const [day, night] = await Promise.all([
      loader.loadAsync(`/textures/day-${String(nearest).padStart(2, '0')}-${res}.jpg`),
      loader.loadAsync(`/textures/night-${this.tier === 'high' ? '8k' : res}.jpg`),
    ]);
    // Latest observed clouds (EUMETSAT geostationary IR mosaic); optional.
    const clouds = await loader.loadAsync(`/clouds/${this.tier === 'low' ? 'latest-2k' : 'latest'}.jpg`).catch(() => null);
    if (clouds) {
      fetch('/clouds/meta.json').then((r) => r.json()).then((m) => (this.cloudTime = Date.parse(m.time))).catch(() => {});
    }
    for (const t of [day, night]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }

    // Placeholder field until the worker delivers (all "unavailable").
    for (let p = 0; p < 5; p++) this.fieldTex.push(this.makeFieldTexture(new Uint16Array(720 * 360 * 4).fill(THREE.DataUtils.toHalfFloat(65000))));

    const mat = new THREE.MeshBasicNodeMaterial();
    const n = normalize(positionWorld);
    const sun = this.uSun;
    const ndl = dot(n, sun);
    const viewDir = normalize(cameraPosition.sub(positionWorld));

    const dayCol = texture(day, uv()).rgb;
    const nightCol = texture(night, uv()).rgb;

    // Daylight with a soft terminator and a warm twilight fringe.
    const lit = smoothstep(-0.08, 0.35, ndl);
    const twilight = smoothstep(-0.18, 0.0, ndl).mul(float(1).sub(smoothstep(0.0, 0.22, ndl)));
    const ocean = smoothstep(0.03, 0.09, dayCol.b.sub(dayCol.r)).mul(float(1).sub(smoothstep(0.2, 0.45, dayCol.g)));
    const spec = pow(max(dot(reflect(sun.negate(), n), viewDir), 0), 60).mul(ocean).mul(lit).mul(0.7);
    // Dusk warms the light that remains (multiplicative), it doesn't paint over the ground.
    const duskTint = mix(vec3(1, 1, 1), vec3(1.25, 0.85, 0.62), twilight);
    const dayLit = dayCol.mul(lit.mul(1.05).add(0.015)).mul(duskTint).add(vec3(1, 0.93, 0.82).mul(spec));
    const nightAmt = float(1).sub(smoothstep(-0.22, 0.08, ndl));
    const lights = nightCol.mul(vec3(1.0, 0.72, 0.42)).mul(pow(nightCol.r, 1.4).mul(2.6)).mul(nightAmt);
    const rim = pow(float(1).sub(max(dot(n, viewDir), 0)), 3).mul(lit.mul(0.8).add(0.08));
    const latDeg = asin(clamp(n.y, -1, 1)).mul(57.29578);
    // Cold (bright) IR = cloud tops. Fade near the poles, where the mosaic ends and ice reads as cloud.
    const cloud: any = clouds
      ? smoothstep(0.46, 0.8, texture(clouds, uv()).r).mul(float(1).sub(smoothstep(66, 78, abs(latDeg)))).mul(this.uClouds)
      : float(0);
    const cloudLit = vec3(0.96, 0.97, 1.0).mul(lit.mul(0.92).add(0.055)).mul(mix(vec3(1, 1, 1), vec3(1.3, 0.8, 0.55), twilight));
    let col = mix(dayLit.add(lights.mul(float(1).sub(cloud.mul(0.85)))), cloudLit, cloud.mul(0.88)).add(vec3(0.3, 0.55, 1.0).mul(rim).mul(0.55));

    // Prayer field (illustrative): time since each prayer began, from the 0.5° profile field.
    const lat = asin(clamp(n.y, -1, 1)).mul(57.29578);
    const lon = atan(n.z.negate(), n.x).mul(57.29578);
    const fuv = vec2(lon.add(180).div(360), float(90).sub(lat).div(180));
    const lonMin = lon.mul(4);
    const BIG = float(1e5);
    const colors = PRAYER_COLORS.map((h) => new THREE.Color(h));
    const band = Fn(() => {
      let acc: any = vec3(0, 0, 0);
      for (let p = 0; p < 5; p++) {
        const s = texture(this.fieldTex[p]!, fuv);
        const base = float(FIELD_BASE[p]!).sub(lonMin);
        const ts = [s.r.add(base).sub(1440), s.g.add(base), s.b.add(base).add(1440)];
        let past: any = BIG, fut: any = BIG;
        for (const t of ts) {
          const dt = this.uNow.sub(t);
          past = min(past, select(dt.greaterThanEqual(0), dt, BIG));
          fut = min(fut, select(dt.lessThan(0).and(t.lessThan(5000)), dt.negate(), BIG));
        }
        // Bright leading edge (the minute the time begins), short fading wake, faint anticipation.
        const edge = exp(past.div(-0.9)).mul(1.4);
        const wake = exp(past.div(-7)).mul(0.22).add(exp(past.div(-30)).mul(0.03));
        const pre = exp(fut.div(-1.2)).mul(0.25);
        const trail = wake;
        const land = mix(float(0.42), float(1), s.a);
        const c = vec3(colors[p]!.r, colors[p]!.g, colors[p]!.b);
        acc = acc.add(c.mul(edge.add(trail).add(pre)).mul(land));
      }
      return acc;
    })();
    const dayDim = mix(float(1), float(0.55), lit);
    col = col.add(band.mul(this.uBandGain).mul(dayDim).mul(0.85));
    // Coverage view: where masjids are mapped (gold, by density) vs land with none mapped (slate),
    // so empty areas read as unmapped, not as places without Muslims.
    this.densityTex.magFilter = THREE.LinearFilter;
    this.densityTex.needsUpdate = true;
    const dens = texture(this.densityTex, vec2(fuv.x, fuv.y)).r;
    const land0 = texture(this.fieldTex[0]!, fuv).a;
    const covCol = col.mul(0.18)
      .add(vec3(0.95, 0.66, 0.26).mul(pow(dens, 1.3)).mul(0.55))
      .add(vec3(0.16, 0.2, 0.28).mul(land0).mul(float(1).sub(smoothstep(0.0, 0.05, dens))).mul(0.12));
    mat.colorNode = vec4(mix(col, covCol, this.uCoverage), 1);

    const geo = new THREE.SphereGeometry(1, 256, 128);
    this.earth = new THREE.Mesh(geo, mat);
    this.earth.renderOrder = 0;
    this.scene.add(this.earth);
  }

  setDensity(lat: Float32Array, lon: Float32Array) {
    const c = new Float32Array(360 * 180);
    for (let i = 0; i < lat.length; i++) {
      const r = Math.min(179, Math.max(0, Math.floor(90 - lat[i]!))), k = Math.min(359, Math.max(0, Math.floor(lon[i]! + 180)));
      c[r * 360 + k]!++;
    }
    const d = this.densityTex.image.data as Uint8Array;
    for (let i = 0; i < c.length; i++) { const v = Math.min(255, Math.round(255 * Math.log1p(c[i]!) / Math.log1p(3000))); d[i * 4] = v; d[i * 4 + 3] = 255; }
    this.densityTex.needsUpdate = true;
  }

  makeFieldTexture(data: Uint16Array) {
    const t = new THREE.DataTexture(data, 720, 360, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }

  setField(tex: Uint16Array[]) {
    tex.forEach((d, p) => {
      const t = this.fieldTex[p]!;
      (t.image as { data: Uint16Array }).data = d;
      t.needsUpdate = true;
    });
  }

  private buildAtmosphere() {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const n = normalize(positionWorld);
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const fres = abs(dot(n, viewDir));
    // Glow peaks just outside the limb and fades into space.
    const glow = pow(smoothstep(0.0, 0.62, fres), 2.2).mul(float(1).sub(smoothstep(0.55, 0.98, fres)));
    const sunSide = smoothstep(-0.35, 0.4, dot(n, this.uSun));
    const tint = mix(vec3(0.95, 0.45, 0.25), vec3(0.32, 0.6, 1.0), smoothstep(-0.1, 0.35, dot(n, this.uSun)));
    mat.colorNode = vec4(tint.mul(glow).mul(sunSide.mul(1.4).add(0.12)), 1);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.035, 128, 64), mat);
    m.renderOrder = 5;
    this.scene.add(m);
    void positionLocal;
  }
}
