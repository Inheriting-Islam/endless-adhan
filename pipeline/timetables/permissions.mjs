// Which authority timetables may be fetched and published. The source of truth is permissions.json:
// an authority is off unless it is explicitly marked permitted there. Anything not permitted is neither
// fetched nor left in apps/web/public/data/timetables/, so it can't end up in dist/ or a deploy.
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.join(import.meta.dirname, 'permissions.json');

/** Authorities with recorded permission (or an open licence). Unknown or missing entries are off. */
export function permittedAuthorities(all, table = JSON.parse(fs.readFileSync(FILE, 'utf8'))) {
  return all.filter((a) => table[a]?.permitted === true);
}

/**
 * Deletes published outputs of authorities that are not permitted. Returns the names removed.
 * zones.json and assign.bin are removed too when they reference one, so a stale assignment can't point at it.
 */
export function prune(outDir, all, permitted) {
  const removed = [];
  for (const a of all) {
    if (permitted.includes(a)) continue;
    const f = path.join(outDir, `${a}.json`);
    if (fs.existsSync(f)) { fs.rmSync(f); removed.push(a); }
  }
  const zonesFile = path.join(outDir, 'zones.json');
  if (fs.existsSync(zonesFile)) {
    let listed = [];
    try { listed = Object.keys(JSON.parse(fs.readFileSync(zonesFile, 'utf8')).authorities ?? {}); } catch { listed = all; }
    if (listed.some((a) => !permitted.includes(a))) {
      fs.rmSync(zonesFile);
      fs.rmSync(path.join(outDir, 'assign.bin'), { force: true });
      removed.push('zones.json');
    }
  }
  return removed;
}
