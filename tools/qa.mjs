// QA audit: runs every key screen on emulated devices and records errors, load time, frame rate and memory.
// Usage: node tools/qa.mjs [baseUrl]   → shots/qa/<device>-<scene>.png + shots/qa/report.json
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:8767/';
const ONLY = process.argv[2]; // device name, run one device per process (memory)
const OUT = 'shots/qa';
fs.mkdirSync(OUT, { recursive: true });

const DEVICES = [
  { name: 'iphone14', w: 390, h: 844, dpr: 3, mobile: true, cpu: 4, net: 'fast4g' },
  { name: 'pixel7', w: 412, h: 915, dpr: 2.6, mobile: true, cpu: 6, net: 'fast4g' },
  { name: 'ipad', w: 820, h: 1180, dpr: 2, mobile: true, cpu: 2, net: 'wifi' },
  { name: 'laptop', w: 1440, h: 900, dpr: 2, mobile: false, cpu: 1, net: 'wifi' },
];
const NET = {
  fast4g: { download: (9 * 1024 * 1024) / 8, upload: (1.5 * 1024 * 1024) / 8, latency: 60 },
  wifi: { download: (40 * 1024 * 1024) / 8, upload: (10 * 1024 * 1024) / 8, latency: 20 },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENES = [
  { id: 'opening', url: '?at=2026-10-30T17:50:00Z', settle: 4500 },
  { id: 'home', url: '?skip&at=2026-10-30T17:50:00Z', settle: 6000 },
  { id: 'listen', url: '?at=2026-10-30T17:50:00Z', settle: 9000, act: `document.getElementById('openingListen').click()` },
  { id: 'search-card', url: '?skip&at=2026-11-15T09:00:00Z', settle: 6000, act: `(async()=>{const w=(f)=>new Promise(r=>{const t=setInterval(()=>{if(f()){clearInterval(t);r()}},200)});await w(()=>document.getElementById('searchInput')&&window.__app.live);const i=document.getElementById('searchInput');i.value='casablanca';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,300));document.querySelector('#searchResults button')?.click();await w(()=>document.querySelectorAll('#searchResults button').length>1&&!document.querySelector('#searchResults button small').textContent.includes('mapped'));document.querySelector('#searchResults button')?.click();})()` },
  { id: 'landmark-card', url: '?skip&ll=21.4,39.8,2.2', settle: 6000, act: `(async()=>{await new Promise(r=>setTimeout(r,2500));const b=[...document.querySelectorAll('.lm')].find(x=>!x.hidden&&x.textContent.includes('Ḥarām'));b?.click();})()` },
  { id: 'how', url: '?skip', settle: 4000, act: `setTimeout(()=>document.getElementById('howToggle').click(),2500)` },
  { id: 'arabic', url: '?skip&at=2026-10-30T17:50:00Z', settle: 6000, act: `setTimeout(()=>document.getElementById('langBtn').click(),2500)` },
  { id: 'ramadan', url: '?skip&at=2027-02-20T17:30:00Z', settle: 6000 },
  { id: 'dayart', url: '?skip', settle: 5000, act: `(async()=>{await new Promise(r=>{const t=setInterval(()=>{if(window.__app?.live){clearInterval(t);r()}},200)});document.getElementById('dayArtBtn').click()})()` },
  { id: 'screen', url: '?screen&id=201743', settle: 6000 },
  { id: 'no3d', url: '?no3d', settle: 5000 },
];

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'],
});
const report = [];
for (const d of DEVICES.filter((x) => !ONLY || x.name === ONLY)) {
  for (const sc of SCENES) {
    const page = await browser.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`.slice(0, 220)); });
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`.slice(0, 220)));
    page.on('requestfailed', (r) => errors.push(`[requestfailed] ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
    await page.setViewport({ width: d.w, height: d.h, deviceScaleFactor: d.dpr, isMobile: d.mobile, hasTouch: d.mobile });
    if (d.mobile) await page.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36');
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: d.cpu });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...NET[d.net], downloadThroughput: NET[d.net].download, uploadThroughput: NET[d.net].upload, latency: NET[d.net].latency });
    const t0 = Date.now();
    await page.goto(BASE + sc.url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    let readyMs = null;
    try { await page.waitForFunction('window.__ready === true', { timeout: 90000 }); readyMs = Date.now() - t0; } catch { errors.push('[timeout] never ready'); }
    if (sc.act) await page.evaluate(sc.act).catch((e) => errors.push(`[act] ${e.message}`.slice(0, 200)));
    await wait(sc.settle);
    // Frame rate over 3 s, and JS heap.
    const perf = await page.evaluate(() => new Promise((res) => {
      let n = 0; const t = performance.now();
      const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((performance.now() - t) / 1000)), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }); };
      requestAnimationFrame(f);
    }));
    // Layout checks: horizontal overflow and overlapping fixed UI boxes.
    const layout = await page.evaluate(() => {
      const overflowX = document.documentElement.scrollWidth > innerWidth + 1;
      const sel = ['.opening-line', '.wordmark', '.from-ii', '.next', '.ticker', '.counter', '.timeline', '.listen', '.toggles', '.search', '.viewing-bar', '.caption', '.credit', '.masjid', '.ramadan-chip'];
      const boxes = sel.map((s) => { const e = document.querySelector(s); if (!e || e.hidden) return null; const cs = getComputedStyle(e); if (cs.display === 'none' || +cs.opacity < 0.05 || cs.visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { s, r: [r.left, r.top, r.right, r.bottom] } : null; }).filter(Boolean);
      const overlaps = [];
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].r, b = boxes[j].r;
        const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (ox > 6 && oy > 6) overlaps.push(`${boxes[i].s}×${boxes[j].s} (${Math.round(ox)}×${Math.round(oy)})`);
      }
      const offscreen = boxes.filter((b) => b.r[0] < -2 || b.r[2] > innerWidth + 2 || b.r[3] > innerHeight + 2).map((b) => b.s);
      const tiny = [...document.querySelectorAll('button, a, input, select')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && e.closest('[hidden]') === null && (r.height < 24 || r.width < 24) && !e.closest('.landmarks'); }).length;
      return { overflowX, overlaps, offscreen, tinyTargets: tiny, status: document.getElementById('status')?.textContent?.slice(0, 80) };
    });
    const file = `${OUT}/${d.name}-${sc.id}.png`;
    await page.screenshot({ path: file });
    const row = { device: d.name, scene: sc.id, readyMs, ...perf, ...layout, errors: [...new Set(errors)].filter((e) => !/favicon|vertex count of 0/.test(e)).slice(0, 8) };
    report.push(row);
    fs.appendFileSync(`${OUT}/report.jsonl`, JSON.stringify(row) + '\n');
    console.log(`${d.name.padEnd(8)} ${sc.id.padEnd(14)} ready ${String(readyMs).padStart(6)}ms fps ${String(perf.fps).padStart(3)} heap ${perf.heapMB}MB ${layout.overlaps.length ? 'OVERLAP ' + layout.overlaps.join(', ') : ''} ${layout.offscreen.length ? 'OFFSCREEN ' + layout.offscreen.join(',') : ''} ${layout.overflowX ? 'OVERFLOW-X' : ''} ${row.errors.length ? 'ERR ' + row.errors.length : ''}`);
    await page.close();
  }
}
await browser.close();
