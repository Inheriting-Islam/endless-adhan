import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage();
await p.goto('http://127.0.0.1:8767/?at=2027-02-20T17:30:00Z&skip');
await p.waitForFunction('window.__app && window.__app.live', { timeout: 60000 });
await new Promise(r => setTimeout(r, 3000));
const r = await p.evaluate(() => {
  const g = window.__app.qibla.lines.geometry, pos = g.attributes.position.array, n = g.drawRange.count;
  let max = 0, bad = [];
  for (let i = 0; i < n; i++) { const r = Math.hypot(pos[i*3], pos[i*3+1], pos[i*3+2]); if (r > max) max = r; if (r > 1.05 || !(r > 0.9)) bad.push([i, r]); }
  return { n, max, bad: bad.slice(0, 5), nbad: bad.length };
});
console.log(JSON.stringify(r));
await b.close();
