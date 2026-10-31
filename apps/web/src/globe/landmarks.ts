/* eslint-disable @typescript-eslint/no-explicit-any */
// Landmark masjids: labelled anchors (Wikidata fame × active OSM masjid). Labels are HTML, placed each
// frame, shown by rank and zoom with simple collision avoidance so the globe never gets cluttered.
import * as THREE from 'three/webgpu';
import { toXYZ } from '../geo.ts';

export interface Landmark { qid: string; name: string; nameAr: string; lat: number; lon: number; cc: string; sl: number; idx: number; image: string; artist: string; licence: string; licenceUrl: string; pos: THREE.Vector3; el: HTMLButtonElement }

export class Landmarks {
  list: Landmark[] = [];
  private host = document.createElement('div');
  private v = new THREE.Vector3();
  onPick: (l: Landmark) => void = () => {};
  enabled = true;

  constructor(rows: any[], private camera: THREE.PerspectiveCamera, private canvas: HTMLCanvasElement) {
    this.host.className = 'landmarks';
    this.host.setAttribute('aria-label', 'Landmark masjids');
    document.body.appendChild(this.host);
    rows.forEach((r, rank) => {
      const p = toXYZ(r[3], r[4], 1.0015) as number[];
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'lm';
      el.innerHTML = `<span class="lm-dot"></span><span class="lm-name"></span>`;
      el.querySelector('.lm-name')!.textContent = r[1];
      el.dataset.rank = String(rank);
      const l: Landmark = { qid: r[0], name: r[1], nameAr: r[2], lat: r[3], lon: r[4], cc: r[5], sl: r[6], idx: r[7], image: r[8], artist: r[9] ?? '', licence: r[10] ?? '', licenceUrl: r[11] ?? '', pos: new THREE.Vector3(p[0], p[1], p[2]), el };
      el.onclick = (e) => { e.stopPropagation(); this.onPick(l); };
      this.host.appendChild(el);
      this.list.push(l);
    });
  }

  setLang(ar: boolean) {
    for (const l of this.list) l.el.querySelector('.lm-name')!.textContent = ar && l.nameAr ? l.nameAr : l.name;
  }

  /** avoid: screen boxes already taken (band labels); bottomLimit: keep labels above the UI stack. */
  update(avoid: number[][] = [], bottomLimit = Infinity) {
    const cam = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const dist = cam.position.length();
    // How many labels to allow: few from orbit, more as you approach.
    const budget = !this.enabled ? 0 : dist > 5 ? 8 : dist > 3.5 ? 14 : dist > 2.2 ? 28 : dist > 1.5 ? 60 : 140;
    const camDir = cam.position.clone().normalize();
    const placed: number[][] = avoid.map((b) => [...b]);
    let shown = 0;
    for (const l of this.list) {
      const facing = l.pos.dot(camDir) - 1 / dist; // > 0 when on the visible hemisphere
      let show = false, x = 0, y = 0;
      if (shown < budget && facing > 0.02) {
        this.v.copy(l.pos).project(cam);
        x = (this.v.x * 0.5 + 0.5) * w; y = (-this.v.y * 0.5 + 0.5) * h;
        const bw = 8 + l.name.length * 6.6, bh = 20;
        if (x > 8 && x + bw < w - 8 && y > 70 && y < Math.min(h - 150, bottomLimit)) {
          const box = [x - 6, y - bh / 2, x + bw, y + bh / 2];
          if (!placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) {
            placed.push(box); show = true; shown++;
          }
        }
      }
      if (show) {
        l.el.style.transform = `translate(${x - 5}px, ${y - 10}px)`;
        l.el.style.opacity = String(Math.min(1, facing * 12));
        if (l.el.hidden) l.el.hidden = false;
      } else if (!l.el.hidden) l.el.hidden = true;
    }
  }
}
