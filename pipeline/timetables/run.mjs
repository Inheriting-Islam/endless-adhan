// npm run timetables — fetch every authority timetable (cached; --refresh to re-fetch), then assign masjids and
// write the comparison report. A failing authority keeps its previous output file and does not stop the others.
// Re-run after `npm run data`: assign.bin is tied to the masjids.bin build.
import { run as jakim } from './jakim.mjs';
import { run as muis } from './muis.mjs';
import { run as lupt } from './lupt.mjs';
import { run as habous } from './habous.mjs';
import { run as assign } from './assign.mjs';

let failed = 0;
for (const [name, fn] of [['jakim', jakim], ['muis', muis], ['lupt', lupt], ['habous', habous]]) {
  try { await fn(); } catch (err) { failed++; console.error(`${name}: FAILED — ${err.message} (previous output kept)`); }
}
assign();
await import('./compare.mjs');
if (failed) process.exitCode = 1;
