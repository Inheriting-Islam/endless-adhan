// Fetch author + licence for each landmark photo from Wikimedia Commons at build time (Codex review #9):
// the site shows a photo only when its credit is known. Adds [artist, licence, licenceUrl] to landmarks.json rows.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const P = path.join(ROOT, 'apps/web/public/data/landmarks.json');
const rows = JSON.parse(fs.readFileSync(P, 'utf8'));
const UA = 'EndlessAdhan/0.1 (+https://inheritingislam.com)';
const strip = (h = '') => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const files = [...new Set(rows.map((r) => r[8]).filter(Boolean))];
const credit = new Map();
for (let i = 0; i < files.length; i += 40) {
  const titles = files.slice(i, i + 40).map((f) => `File:${f}`).join('|');
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&titles=${encodeURIComponent(titles)}`;
  const d = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
  const norm = new Map((d.query.normalized || []).map((x) => [x.to, x.from]));
  for (const pg of Object.values(d.query.pages)) {
    const m = pg.imageinfo?.[0]?.extmetadata;
    if (!m) continue;
    const title = (norm.get(pg.title) || pg.title).replace(/^File:/, '');
    const artist = strip(m.Artist?.value), lic = strip(m.LicenseShortName?.value), licUrl = m.LicenseUrl?.value || '';
    if (artist && lic) credit.set(title.replace(/_/g, ' '), [artist.slice(0, 120), lic, licUrl]);
  }
  await new Promise((r) => setTimeout(r, 300));
}
let withCredit = 0;
const out = rows.map((r) => {
  const c = r[8] ? credit.get(r[8].replace(/_/g, ' ')) : null;
  if (c) withCredit++;
  return [...r.slice(0, 9), ...(c ?? ['', '', ''])];
});
// Without a known credit, drop the photo rather than show it uncredited.
for (const r of out) if (!r[9]) r[8] = '';
fs.writeFileSync(P, JSON.stringify(out));
console.log(`landmark photos: ${files.length}, credited ${withCredit}`);
