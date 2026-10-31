/* eslint-disable @typescript-eslint/no-explicit-any */
// DOM layer: opening, counter, ticker, next prayer, timeline, listening captions, masjid card, explain panel.
import { dataUrl } from '../data.ts';
import { clock } from '../clock.ts';
import { PRAYER_COLORS, PRAYER_NAMES } from '../globe/globe.ts';
import { loadVoices, pickVoice } from '../audio/listen.ts';
import { localDayTimetable, prayerJustBegan, calcNote } from '../schedule.ts';
import { PROFILE_LIST } from '@schedule/profiles.ts';
import { distanceKm, qiblaBearing, fromXYZ } from '../geo.ts';
import { explainHTML, countHTML } from './explain.ts';
import type { CityRow } from '../live.ts';
import { t as tr, pn, num, applyLang, lang } from './i18n.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const DAY = 86_400_000;
let A: any; // app (set in initUI)
let main: any; // lazy main-module functions (pickMasjid, flyTo)

const fmtTime = (ms: number, tz?: string) => {
  try { return new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar' : undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(ms); }
  catch { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(ms); }
};
const metaCache = new Map<number, Promise<any[]>>();
function masjidMeta(i: number): Promise<string[]> {
  const k = Math.floor(i / 4096);
  if (!metaCache.has(k)) metaCache.set(k, fetch(dataUrl(`meta/${k}.json`)).then((r) => r.json()));
  return metaCache.get(k)!.then((rows) => rows[i % 4096]);
}
function nearestCity(lat: number, lon: number): CityRow | null {
  let best: CityRow | null = null, bd = Infinity;
  for (const c of A.cities as CityRow[]) {
    if (Math.abs(c.lat - lat) > 6) continue;
    const d = distanceKm(lat, lon, c.lat, c.lon);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

// The dive module (Google tiles + a WebGL renderer) loads only when a dive starts.
const DIVE_ON = !!(import.meta as any).env?.VITE_GOOGLE_MAPS_KEY;
let dive: any = null;
let lastAnnounce = 0;
let currentListen: { idx: number; prayer: number; city: CityRow | null } | null = null;
const wave: Uint8Array<ArrayBuffer> = new Uint8Array(512);

export const ui = {
  openingDone: false,

  skipOpening() {
    this.openingDone = true;
    document.body.classList.remove('opening-active');
    $('opening').hidden = true;
  },

  endOpening() {
    if (this.openingDone) return;
    this.openingDone = true;
    $('opening').classList.add('done');
    document.body.classList.remove('opening-active');
    setTimeout(() => ($('opening').hidden = true), 1500);
  },

  setStatus(s: string) {
    $('status').innerHTML = `${s} · <a href="#" id="creditsLink">Credits &amp; data</a>`;
    $('creditsLink').onclick = (e) => { e.preventDefault(); openHow('credits'); };
  },

  /** total = distinct masjids (canonical); by = entries per prayer (shown in the tooltip). */
  setCounter(by: number[], distinct?: number) {
    const total = distinct ?? by.reduce((a, b) => a + b, 0);
    // Screen readers: at most one announcement every 30 s.
    const t = Date.now();
    if (t - lastAnnounce > 30_000) {
      lastAnnounce = t;
      $('srLive').textContent = `${num(total)} ${tr().counter}.`;
    }
    $('counterNum').textContent = num(total);
    $('counter').title = by.map((n, p) => `${PRAYER_NAMES[p]}: ${n.toLocaleString()}`).join(' · ');
  },

  setTicker(rows: { minute: number; prayer: number; c: CityRow; count: number }[]) {
    const ol = $('tickerList');
    const key = rows.map((r) => `${r.prayer}-${r.c.name}`).join('|');
    if (ol.dataset.key === key) return;
    ol.dataset.key = key;
    ol.innerHTML = '';
    if (!rows.length) {
      ol.innerHTML = `<li class="what" style="cursor:default">${tr().waiting}</li>`;
      return;
    }
    for (const r of rows) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tick-btn';
      btn.innerHTML = `<span class="dot" style="color:${PRAYER_COLORS[r.prayer]}"></span><span class="what">${pn(r.prayer)}</span><span class="where">· ${esc(r.c.name)}, ${esc(r.c.country)}</span>`;
      btn.title = `Calculated ${PRAYER_NAMES[r.prayer]} began here · ${r.c.n} mapped masjid${r.c.n === 1 ? '' : 's'} in this area`;
      btn.onclick = () => main.flyTo(r.c.lat, r.c.lon, 1.6);
      li.appendChild(btn);
      ol.appendChild(li);
    }
  },

  setNext(n: null | { name: string; ms: number; place: string }) {
    if (!n) { $('nextMain').textContent = '—'; return; }
    const mins = Math.max(0, Math.round((n.ms - clock.now()) / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    const pi = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].indexOf(n.name);
    $('nextMain').textContent = tr().inTime(pi >= 0 ? pn(pi) : n.name, h, m);
    $('nextPlace').textContent = `${n.place} · ${fmtTime(n.ms, A.home?.tz)}`;
  },

  updateClock(now: number) {
    const live = clock.live;
    $('viewingBar').hidden = live;
    if (!live) {
      const d = new Date(now);
      let hijri = '';
      try { hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch { /* */ }
      const when = d.toISOString().slice(0, 16).replace('T', ' ');
      $('viewingText').innerHTML = lang === 'ar'
        ? `عرض ${esc(when)} UTC<span class="vb-hijri">${hijri ? ` · ${esc(new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d))}` : ''}</span>`
        : `Viewing ${esc(when)} UTC<span class="vb-hijri">${hijri ? ` · ${esc(hijri)} (Umm al-Qura)` : ''}</span>`;
    }
    const off = Math.round((now - clock.realNow()) / 60000);
    const r = $<HTMLInputElement>('tlRange');
    if (document.activeElement !== r) r.value = String(Math.max(-10080, Math.min(10080, off)));
    $('tlLabel').textContent = live ? 'Now' : `${off > 0 ? '+' : '−'}${fmtOffset(Math.abs(off))}`;
  },

  openLandmark(l: any) { ui.endOpening(); openMasjid(l.idx, l); },

  initSearch() {
    import('./search.ts').then((m) => m.initSearch(A, (i, lm) => { ui.endOpening(); openMasjid(i, lm); }, (la, lo, d) => main.flyTo(la, lo, d)));
  },

  /** Draw 24 h of entries (stacked by prayer) centred on the displayed time. */
  drawPulse(live: any, nowMin: number) {
    const cv = $<HTMLCanvasElement>('pulse');
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w) return;
    const dpr = Math.min(2, devicePixelRatio);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const BIN = 10, BINS = 144;
    const from = Math.floor(nowMin) - 720;
    const hist = live.histogram(from, BINS, BIN) as Int32Array[];
    let max = 1;
    for (let b = 0; b < BINS; b++) max = Math.max(max, hist.reduce((s, a) => s + a[b]!, 0));
    const bw = w / BINS;
    for (let b = 0; b < BINS; b++) {
      let y = h;
      for (let p = 0; p < 5; p++) {
        const v = hist[p]![b]!;
        if (!v) continue;
        const bh = (v / max) * (h - 4);
        g.fillStyle = PRAYER_COLORS[p]!;
        g.globalAlpha = b * BIN + from <= nowMin ? 0.85 : 0.35;
        g.fillRect(b * bw + 0.5, y - bh, Math.max(1, bw - 1), bh);
        y -= bh;
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f0cf8a';
    g.fillRect(w / 2 - 0.75, 0, 1.5, h);
  },

  bandAnchors: [] as ({ lat: number; lon: number } | null)[],
  bandBoxes: [] as number[][],
  setBandLabels(anchors: ({ lat: number; lon: number } | null)[]) { this.bandAnchors = anchors; },
  placeBandLabels(camera: any, canvas: HTMLCanvasElement) {
    let host = document.getElementById('bandLabels');
    if (!host) {
      host = document.createElement('div');
      host.id = 'bandLabels';
      host.className = 'band-labels';
      host.setAttribute('aria-hidden', 'true');
      for (let p = 0; p < 5; p++) {
        const el = document.createElement('div');
        el.className = 'band-label';
        el.style.color = PRAYER_COLORS[p]!;
        host.appendChild(el);
      }
      document.body.appendChild(host);
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const placedLabels: number[][] = (this.bandBoxes = []);
    this.bandAnchors.forEach((a, p) => {
      const el = host!.children[p] as HTMLElement;
      if (!a) { el.style.opacity = '0'; return; }
      const v = fromXYZ(0, 0, 0); void v;
      const c = Math.cos(a.lat * Math.PI / 180);
      const pos = { x: c * Math.cos(a.lon * Math.PI / 180) * 1.02, y: Math.sin(a.lat * Math.PI / 180) * 1.02, z: -c * Math.sin(a.lon * Math.PI / 180) * 1.02 };
      const vec = camera.position.clone().set(pos.x, pos.y, pos.z).project(camera);
      el.textContent = pn(p);
      const x = (vec.x * 0.5 + 0.5) * w, y = (-vec.y * 0.5 + 0.5) * h;
      // Keep labels apart and on screen: skip one that would collide with an earlier label.
      const bw = el.offsetWidth || 120, box = [x - bw / 2, y - 60, x + bw / 2, y - 20];
      const hit = placedLabels.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
      if (hit || box[0] < 4 || box[2] > w - 4) { el.style.opacity = '0'; return; }
      placedLabels.push(box);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -190%)`;
      el.style.opacity = '1';
    });
  },

  setRamadan(on: boolean) {
    let chip = document.getElementById('ramadanChip');
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'ramadanChip';
      chip.className = 'chip ramadan-chip';
      chip.title = 'Umm al-Qura calendar; your local Ramadan may begin or end a day apart.';
      document.body.appendChild(chip);
    }
    chip.textContent = tr().ramadanChip;
    chip.hidden = !on;
    $('tickerList').dataset.key = '';
  },

  frame(_now: number) {
    const L = A.listener;
    if (!L.playing && $('caption').hidden) return;
    const i = L.phraseIndex();
    const ph = L.phrases;
    if (i >= 0 && ph[i]) {
      $('capTranslit').textContent = ph[i].tr;
      $('capTrans').textContent = ph[i].en;
    }
    // Waveform
    const cv = $<HTMLCanvasElement>('wave'), g = cv.getContext('2d')!;
    L.levels(wave);
    g.clearRect(0, 0, cv.width, cv.height);
    const bars = 56, w = cv.width / bars;
    for (let b = 0; b < bars; b++) {
      let peak = 0;
      for (let k = 0; k < 9; k++) peak = Math.max(peak, Math.abs((wave[(b * 9 + k) % 512]! - 128) / 128));
      const fall = 1 - Math.abs(b - bars / 2) / (bars / 2);
      const h = Math.max(1.5, peak * cv.height * (0.35 + 0.65 * fall));
      g.fillStyle = `rgba(240, 207, 138, ${0.35 + 0.65 * fall})`;
      g.fillRect(b * w + w * 0.3, (cv.height - h) / 2, w * 0.4, h);
    }
  },
};

function fmtOffset(m: number) {
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return [d ? `${d}d` : '', h ? `${h}h` : '', !d && mm ? `${mm}m` : ''].filter(Boolean).join(' ') || '0m';
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// ---------- listening ----------
async function startListening(target?: { idx: number; prayer: number }) {
  ui.endOpening();
  // Schedules may still be loading right after the page opens.
  for (let k = 0; k < 100 && !A.live; k++) await new Promise((r) => setTimeout(r, 100));
  const { listener, live, masjids, globe } = A;
  if (!live || !masjids) return;
  let pick = target;
  if (!pick) {
    // A masjid near the view centre that has just entered its time (else the nearest recent one anywhere in view).
    const c = globe.camera.position.clone().normalize();
    const { lat, lon } = fromXYZ(c.x, c.y, c.z);
    const nowMin = (clock.now() - live.dayMs) / 60000;
    const cands = live.enteringPoints(nowMin, 400);
    // Prefer places people know: distance discounted by how many masjids the city has.
    let bd = Infinity;
    for (const e of cands) {
      const d = distanceKm(lat, lon, masjids.lat[e.idx], masjids.lon[e.idx]);
      const c = A.cities[masjids.city[e.idx]];
      const score = d / (1 + Math.log10(1 + (c?.n ?? 0)) * 2 + Math.log10(1 + (c?.pop ?? 0)) * 0.5);
      if (score < bd) { bd = score; pick = e; }
    }
  }
  const prayer = pick ? pick.prayer : -1;
  const voice = pickVoice(prayer === 0);
  if (!voice) return;
  const city = pick ? (A.cities[masjids.city[pick.idx]] ?? nearestCity(masjids.lat[pick.idx], masjids.lon[pick.idx])) : null;
  currentListen = pick ? { idx: pick.idx, prayer, city } : null;
  A.focus = currentListen;
  $('caption').hidden = false;
  document.body.classList.add('listening');
  $('capTranslit').textContent = 'Allāhu akbar, Allāhu akbar';
  $('capTrans').textContent = 'God is the Greatest, God is the Greatest';
  const cr = $('voiceCredit');
  cr.hidden = false;
  // "This masjid's muezzin" only when the recording is linked to this exact masjid (stable id); otherwise it's a sample.
  const own = !!(pick && (voice as any).masjidId && (voice as any).masjidId === (await import('../ids.ts').then((m) => m.stableIdOf(pick!.idx))));
  cr.innerHTML = `<div>Voice: ${esc(voice.credit)}</div><div class="sample">${own ? tr().own : tr().sample}</div>` +
    (city ? `<div class="where">${prayer >= 0 ? `${tr().began(pn(prayer))} · ` : ''}${esc(city.name)}</div>` : '');
  try {
    await listener.play(voice, prayer === 0);
  } catch (e) {
    console.error(e);
    stopListening();
    return;
  }
  // Journey: travel gently toward the community while the voice plays (camera only; audio is never sped up).
  if (pick) main.flyTo(masjids.lat[pick.idx], masjids.lon[pick.idx], 1.9, 9000);
}
function stopListening() {
  A.listener.stop();
  $('caption').hidden = true;
  $('voiceCredit').hidden = true;
  document.body.classList.remove('listening');
  currentListen = null;
  A.focus = null;
}

// ---------- masjid card ----------
let cardGen = 0;
let lastFocus: HTMLElement | null = null;
async function exitDive() {
  if (!dive?.active) return;
  const fadeGlobe = (to: number) => new Promise<void>((r) => { $('stage').style.opacity = String(to); setTimeout(r, 850); });
  await dive.close(fadeGlobe);
  document.body.classList.remove('diving');
}
function closeCard() {
  cardGen++; // cancels any pending flight/dive for this card
  $('masjidCard').hidden = true;
  document.body.classList.remove('card-open');
  exitDive();
  lastFocus?.focus();
}
async function openMasjid(i: number, lm?: any) {
  const gen = ++cardGen;
  lastFocus = document.activeElement as HTMLElement;
  const { masjids } = A;
  const lat = masjids.lat[i], lon = masjids.lon[i];
  const prof = PROFILE_LIST[masjids.profile[i]]!;
  const city = A.cities[masjids.city[i]] ?? nearestCity(lat, lon);
  // Time zone from boundary polygons for this exact masjid (not from a nearby city across a border).
  const tz = (await (await import('../tz.ts')).tzOf(i)) ?? city?.tz;
  const now = clock.now();
  // The timetable of the masjid's own local date (not the UTC date), with the same rules as the globe.
  const { times: t, date: localDay } = localDayTimetable(lat, lon, prof, now, tz ?? 'UTC');
  const polar = (t.flags & 4) !== 0;
  let evs: [string, number][] = [['Fajr', t.fajr], [polar ? 'Sunrise (reference latitude)' : 'Sunrise', t.sunrise], ['Dhuhr', t.dhuhr], ['Asr', t.asr], ['Maghrib', t.maghrib], ['Isha', t.isha]];
  // Official authority timetable for this masjid's local date, where we have one.
  const official = await (await import('../timetables.ts')).timetableFor(i, Date.parse(`${localDay}T00:00:00Z`)).catch(() => null);
  if (gen !== cardGen) return;
  if (official) {
    const o = official.times;
    evs = [['Fajr', o.fajr], ['Sunrise', o.sunrise], ['Dhuhr', o.dhuhr], ['Asr', o.asr], ['Maghrib', o.maghrib], ['Isha', o.isha]];
  }
  const began = prayerJustBegan(lat, lon, prof, now);
  const nowName = began ? began.name : '';
  const meta = await masjidMeta(i).catch(() => null);
  if (gen !== cardGen) return; // a newer selection superseded this one
  const name = lm ? (lang === 'ar' && lm.nameAr ? lm.nameAr : lm.name) : (meta?.[0] || meta?.[2] || 'Masjid');
  const photo = $('mPhoto') as HTMLImageElement | null;
  if (photo) photo.remove();
  document.getElementById('mPhotoCredit')?.remove();
  if (lm?.image) {
    // Wikimedia Commons photo, credited from the file's own metadata.
    const img = document.createElement('img');
    img.id = 'mPhoto'; img.className = 'm-photo'; img.alt = lm.name; img.loading = 'lazy';
    img.src = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(lm.image)}?width=720`;
    $('masjidCard').insertBefore(img, $('mName'));
    const cr = document.createElement('div');
    cr.id = 'mPhotoCredit'; cr.className = 'm-photo-credit';
    $('masjidCard').insertBefore(cr, $('mName'));
    // Credit fetched at build time; photos without one aren't shipped.
    cr.innerHTML = `Photo: ${esc(lm.artist)} · ${lm.licenceUrl ? `<a href="${esc(lm.licenceUrl)}" target="_blank" rel="noopener">${esc(lm.licence)}</a>` : esc(lm.licence)} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(lm.image)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
  }
  $('mName').textContent = name;
  $('mName').lang = meta?.[0] && /[؀-ۿ]/.test(meta[0]) ? 'ar' : '';
  $('mSub').textContent = [meta?.[1] && meta[1] !== name ? meta[1] : '', city ? `${city.name}, ${city.country}` : ''].filter(Boolean).join(' · ');
  $('mTimes').innerHTML = evs.map(([n, ms]) => `<li class="${n === nowName ? 'now' : ''}"><span>${n}${n === nowName ? '<span class="tag">now</span>' : ''}</span><span>${Number.isFinite(ms) ? fmtTime(ms, tz) : '—'}</span></li>`).join('');
  const cls = ['Active place of worship', 'Built as a mosque (current use unconfirmed)', 'Musallā (prayer space)'][masjids.cls[i]];
  const osm = meta?.[3] ? `https://www.openstreetmap.org/${({ n: 'node', w: 'way', r: 'relation' } as any)[meta[3][0]]}/${meta[3].slice(1)}` : '';
  $('mMeta').innerHTML = [
    official
      ? `${esc(localDay)} · source: <strong>official timetable</strong> · ${esc(official.label)}${official.zoneName ? ` (${esc(official.zoneName)})` : ''}${official.sourceUrl ? ` · <a href="${esc(official.sourceUrl)}" target="_blank" rel="noopener">source</a>` : ''}`
      : `${esc(localDay)} · source: calculated · ${esc(prof.label)}`,
    !official && calcNote(t.flags) ? `<strong>${esc(calcNote(t.flags))}</strong>` : '',
    official ? '' : `<span title="${esc(prof.provenance ?? '')}">Method is a country preset; this masjid’s own timetable may differ.</span>`,
    `Qibla ${Math.round(qiblaBearing(lat, lon))}° from north`,
    `${cls}${osm ? ` · <a href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>` : ''}`,
    tz ? `Times shown in ${esc(tz.replace(/_/g, ' '))}` : '',
    `<a href="#" id="mScreen">Open wall screen for this masjid</a>`,
  ].filter(Boolean).join('<br>') +
    `<div class="m-offer"><a href="https://inheritingislam.com/contact/?topic=masjid-screen&amp;masjid=${encodeURIComponent(name)}" target="_blank" rel="noopener">${tr().screenOffer} →</a></div>`;
  $('mScreen').onclick = async (e) => {
    e.preventDefault();
    const id = await (await import('../ids.ts')).stableIdOf(i);
    window.open(`/?screen&id=${id}`, '_blank', 'noopener');
  };
  $('masjidCard').hidden = false;
  document.body.classList.add('card-open');
  $('masjidClose').focus();
  $('mListen').onclick = () => {
    const e = prayerJustBegan(lat, lon, prof, clock.now());
    const p = e ? ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].indexOf(e.name) : -1;
    startListening({ idx: i, prayer: p });
  };
  const fadeGlobe = (to: number) => new Promise<void>((r) => { $('stage').style.opacity = String(to); setTimeout(r, 850); });
  $('mOrbit').onclick = async () => {
    $('masjidCard').hidden = true;
    document.body.classList.remove('card-open');
    await exitDive();
    main.flyTo(lat, lon, 4.2, 2200);
  };
  await main.flyTo(lat, lon, DIVE_ON ? 1.06 : 1.12, 2800);
  if (gen !== cardGen) return;
  // Street level only for landmark masjids (audited coverage) and only with a key; otherwise stay on the globe.
  if (DIVE_ON && lm) {
    const { Dive } = await import('../globe/dive.ts');
    if (gen !== cardGen || !Dive.allowedToday()) return;
    dive ??= new Dive();
    document.body.classList.add('diving');
    const ok = await dive.open(lat, lon, fadeGlobe);
    if (!ok) document.body.classList.remove('diving');
  }
}

// ---------- explain ----------
function openHow(section?: string) {
  $('howBody').innerHTML = section === 'count' ? countHTML(A) : explainHTML(A);
  lastFocus = document.activeElement as HTMLElement;
  $('howPanel').hidden = false;
  $('howClose').focus();
  fetch(dataUrl('gap.json')).then((r) => r.json()).then((g) => {
    const el = document.getElementById('gapLine');
    if (!el) return;
    const when = new Date(g.minimumAt).toUTCString().replace(':00 GMT', ' UTC');
    el.textContent = g.zeroMinutes === 0
      ? `In our map, at every one of the ${(365 * 1440).toLocaleString()} minutes of ${g.year}, at least ${g.minimumCount} mapped masjids enter a calculated prayer time (within a ${g.windowMin}-minute window). The quietest minute is ${when}. That is what “endless” means here: a measurement of calculated times on mapped masjids, not of adhāns heard.`
      : `In our map, ${g.zeroMinutes.toLocaleString()} minutes of ${g.year} have no mapped masjid entering a calculated prayer time.`;
  }).catch(() => {});
  if (section === 'credits') $('howBody').querySelector('#credits')?.scrollIntoView();
}

// ---------- init ----------
export function initUI(app: any) {
  A = app;
  import('../main.ts').then((m) => (main = m));

  applyLang(lang);
  loadVoices();
  $('langBtn').onclick = () => { applyLang(lang === 'ar' ? 'en' : 'ar'); A.landmarks?.setLang(lang === 'ar'); A.listener.onState(A.listener.playing); $('tickerList').dataset.key = ''; };
  $('openingListen').onclick = () => { ui.endOpening(); startListening(); };
  $('openingEnter').onclick = () => ui.endOpening();
  setTimeout(() => { if (!ui.openingDone && clock.live) ui.endOpening(); }, 12000);

  $('listenBtn').onclick = () => (A.listener.playing ? stopListening() : startListening());
  A.listener.onState = (p: boolean) => {
    $('listenBtn').classList.toggle('playing', p);
    $('listenText').textContent = p ? tr().stop : tr().listen;
  };
  A.listener.onEnd = () => {
    $('capTranslit').textContent = '';
    $('capTrans').innerHTML = `<div class="end-links"><button class="link-btn" id="nextListen" type="button">${tr().nextOne}</button><a href="https://inheritingislam.com/quran/" target="_blank" rel="noopener">${tr().learn}</a></div>`;
    $('nextListen').onclick = () => startListening();
    setTimeout(() => { if (!A.listener.playing) stopListening(); }, 12000);
  };

  // Timeline
  const r = $<HTMLInputElement>('tlRange');
  r.oninput = () => clock.set(clock.realNow() + +r.value * 60000);
  $('tlBack').onclick = () => clock.set(clock.now() - 3600_000);
  $('tlFwd').onclick = () => clock.set(clock.now() + 3600_000);
  $<HTMLSelectElement>('tlSpeed').onchange = (e) => clock.setSpeed(+(e.target as HTMLSelectElement).value);
  $('returnNow').onclick = () => { clock.reset(); $<HTMLSelectElement>('tlSpeed').value = '1'; };

  // Toggles
  const toggle = (id: string, fn: (on: boolean) => void, init: boolean) => {
    const b = $(id);
    b.setAttribute('aria-pressed', String(init));
    fn(init);
    b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); fn(on); };
  };
  queueMicrotask(() => {
    toggle('qiblaToggle', (on) => A.qibla?.setEnabled(on), true);
    toggle('coverageToggle', (on) => (A.globe.uCoverage.value = on ? 1 : 0), false);
  });
  $('howToggle').onclick = () => openHow();
  $('dayArtBtn').onclick = async () => (await import('./dayArt.ts')).openDayArt(A);
  $('shareBtn').onclick = async () => {
    const b = $('shareBtn');
    b.textContent = 'Preparing…';
    try { await (await import('./share.ts')).shareMoment(A); } finally { b.textContent = 'Share this moment'; }
  };
  $('howCount').onclick = () => openHow('count');
  $('howClose').onclick = () => { $('howPanel').hidden = true; lastFocus?.focus(); };
  $('masjidClose').onclick = () => closeCard();

  // Click a light → masjid card (ignore drags).
  let down: [number, number] | null = null;
  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  stage.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    ui.endOpening();
    const i = main?.pickMasjid(e.clientX, e.clientY) ?? -1;
    if (i >= 0) openMasjid(i);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('masjidCard').hidden || dive?.active) closeCard(); $('howPanel').hidden = true; document.querySelector('.dayart')?.remove(); return; }
    // Keyboard globe controls (when focus isn't in a form control): arrows rotate, +/- zoom.
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const cam = A.globe?.camera;
    if (!cam) return;
    const step = 0.06 * Math.max(0.15, cam.position.length() - 1);
    const up = cam.up.clone(), right = cam.position.clone().cross(up).normalize();
    let moved = true;
    if (e.key === 'ArrowLeft') cam.position.applyAxisAngle(up, -step);
    else if (e.key === 'ArrowRight') cam.position.applyAxisAngle(up, step);
    else if (e.key === 'ArrowUp') cam.position.applyAxisAngle(right, -step);
    else if (e.key === 'ArrowDown') cam.position.applyAxisAngle(right, step);
    else if (e.key === '+' || e.key === '=') cam.position.multiplyScalar(Math.max(1.08 / cam.position.length(), 0.9));
    else if (e.key === '-' || e.key === '_') cam.position.multiplyScalar(Math.min(9 / cam.position.length(), 1.1));
    else moved = false;
    if (moved) { e.preventDefault(); cam.lookAt(0, 0, 0); A.globe.controls.update(); ui.endOpening(); }
  });
}
