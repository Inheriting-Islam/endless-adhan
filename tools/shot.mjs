// Usage: node tools/shot.mjs <url> <out.png> [width] [height] [waitMs] [evalJs]
import puppeteer from 'puppeteer-core';
const [url, out, w = '1536', h = '1024', wait = '6000', js = ''] = process.argv.slice(2);
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: process.env.NO3D ? ['--disable-webgl', '--disable-webgpu', '--disable-features=WebGPU', '--disable-3d-apis'] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 60000 }).catch(() => logs.push('[timeout] __ready'));
if (js) await page.evaluate(js);
await new Promise((r) => setTimeout(r, +wait));
await page.screenshot({ path: out });
console.log(logs.slice(0, 40).join('\n'));
await browser.close();
