// npm run timetables — fetch each permitted authority timetable (cached; --refresh to re-fetch), then assign masjids
// and write the comparison report. A failing authority keeps its previous output file and does not stop the others.
// Only authorities marked permitted in permissions.json are fetched; outputs of the others are deleted.
// Re-run after `npm run data`: assign.bin is tied to the masjids.bin build.
import { run as jakim } from './jakim.mjs';
import { run as muis } from './muis.mjs';
import { run as lupt } from './lupt.mjs';
import { run as habous } from './habous.mjs';
import { run as assign, AUTHORITIES } from './assign.mjs';
import { OUT } from './common.mjs';
import { permittedAuthorities, prune } from './permissions.mjs';

const permitted = permittedAuthorities(AUTHORITIES);
const removed = prune(OUT, AUTHORITIES, permitted);
if (removed.length) console.log(`removed ${removed.join(', ')} (no recorded permission)`);
const fetchers = { jakim, muis, lupt, habous };
let failed = 0;
for (const name of permitted) {
  const fn = fetchers[name];
  try { await fn(); } catch (err) { failed++; console.error(`${name}: FAILED — ${err.message} (previous output kept)`); }
}
assign();
await import('./compare.mjs');
if (failed) process.exitCode = 1;
