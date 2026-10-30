// Add a muezzin recording (06). Normalises loudness, encodes Opus + AAC, detects phrase starts from pauses,
// and registers it in apps/web/public/audio/voices.json. The voice is never altered beyond loudness/peak.
//
// Usage:
//   node pipeline/add_voice.mjs <file> --id hamza-regular --credit "Hamza Abdul-Tawwaab" [--fajr] [--masjid "…"] [--masjid-id 201743]
//        [--place "Tétouan"] [--licence "Own recording, all rights reserved"] [--sample] [--consent "signed release on file 2026-11-01"]
// Check the printed phrase count: 12 for the regular adhān, 14 with the Fajr addition. If it differs, pass
// --phrases "0.9,18.0,…" (seconds) after listening, or the site will show untimed captions.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'apps/web/public/audio');
const REG = path.join(OUT, 'voices.json');
const args = process.argv.slice(2);
const file = args[0];
const opt = (k, d = '') => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(`--${k}`);
if (!file || !fs.existsSync(file)) { console.error('usage: node pipeline/add_voice.mjs <file> --id … --credit "…" [--fajr]'); process.exit(1); }
const id = opt('id');
const credit = opt('credit');
if (!id || !credit) { console.error('--id and --credit are required (consent and credit are part of the release, 06)'); process.exit(1); }

// Safe slug only: the id becomes file names (Codex review #18).
if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(id)) { console.error('--id must be a lowercase slug like hamza-regular'); process.exit(1); }
const fajr = flag('fajr');
const af = 'loudnorm=I=-16:TP=-1.5:LRA=11';
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-af', af, '-c:a', 'libopus', '-b:a', '64k', path.join(OUT, `${id}.ogg`)]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-af', af, '-c:a', 'aac', '-b:a', '96k', path.join(OUT, `${id}.m4a`)]);

// Phrase starts = ends of pauses ≥ 0.5 s (first phrase starts at the first non-silent moment).
let phrases;
if (opt('phrases')) phrases = opt('phrases').split(',').map(Number);
else {
  const err = spawnSync('ffmpeg', ['-hide_banner', '-i', path.join(OUT, `${id}.ogg`), '-af', 'silencedetect=noise=-30dB:d=0.5', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const ends = [...err.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(OUT, `${id}.ogg`)]).toString();
  phrases = [...new Set(ends.filter((t) => t < dur - 1).map((t) => +t.toFixed(2)))];
  if (!phrases.length || phrases[0] > 3) phrases.unshift(0);
}
const expected = fajr ? 14 : 12;

const reg = fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, 'utf8')) : [];
const entry = {
  id, src: `/audio/${id}.ogg`, srcAac: `/audio/${id}.m4a`, credit,
  sample: flag('sample'), fajr, masjid: opt('masjid') || undefined,
  // Stable masjid id (see Open wall screen link) when this is that masjid's own muezzin.
  masjidId: opt('masjid-id') ? +opt('masjid-id') : undefined, place: opt('place') || undefined,
  licence: opt('licence', 'Used with permission'), consent: opt('consent') || undefined,
  phrases: phrases.length === expected ? phrases : undefined,
  addedAt: new Date().toISOString().slice(0, 10),
};
fs.writeFileSync(REG, JSON.stringify([...reg.filter((v) => v.id !== id), entry], null, 2));
console.log(`${id}: ${phrases.length} phrase starts detected (expected ${expected})${phrases.length === expected ? ' ✓ captions timed' : ' ✗ captions will be untimed — pass --phrases after listening'}`);
console.log(phrases.join(', '));
