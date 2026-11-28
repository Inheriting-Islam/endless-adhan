// Runs before every build: removes timetables without recorded permission from the public data folder.
// If it removed the zone table, run `npm run timetables` to rebuild it for the permitted authorities.
import { OUT } from './common.mjs';
import { AUTHORITIES } from './assign.mjs';
import { permittedAuthorities, prune } from './permissions.mjs';

const removed = prune(OUT, AUTHORITIES, permittedAuthorities(AUTHORITIES));
if (removed.length) console.log(`timetables: removed ${removed.join(', ')} (no recorded permission; see pipeline/timetables/permissions.json)`);
