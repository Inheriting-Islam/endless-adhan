// Timetables without recorded permission must never be fetched or left where the build would publish them.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// @ts-ignore: plain ESM pipeline module without type declarations
import { permittedAuthorities, prune } from '../../../pipeline/timetables/permissions.mjs';

const ALL = ['jakim', 'muis', 'lupt', 'habous'];

describe('timetable permissions', () => {
  it('the committed table allows only MUIS (open licence) until written permission is recorded', () => {
    expect(permittedAuthorities(ALL)).toEqual(['muis']);
  });

  it('treats missing, unknown or non-true entries as off', () => {
    expect(permittedAuthorities(ALL, { jakim: { permitted: 'yes' }, lupt: {}, muis: { permitted: true } })).toEqual(['muis']);
    expect(permittedAuthorities(ALL, {})).toEqual([]);
  });

  it('prune removes unpermitted outputs and a zone table that references them', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-tt-'));
    for (const a of ALL) fs.writeFileSync(path.join(dir, `${a}.json`), '{}');
    fs.writeFileSync(path.join(dir, 'zones.json'), JSON.stringify({ authorities: { jakim: {}, muis: {} } }));
    fs.writeFileSync(path.join(dir, 'assign.bin'), '');
    const removed = prune(dir, ALL, ['muis']);
    expect(removed.sort()).toEqual(['habous', 'jakim', 'lupt', 'zones.json']);
    expect(fs.readdirSync(dir)).toEqual(['muis.json']);
    fs.rmSync(dir, { recursive: true });
  });

  it('prune keeps a zone table that lists only permitted authorities', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-tt-'));
    fs.writeFileSync(path.join(dir, 'muis.json'), '{}');
    fs.writeFileSync(path.join(dir, 'zones.json'), JSON.stringify({ authorities: { muis: {} } }));
    fs.writeFileSync(path.join(dir, 'assign.bin'), '');
    expect(prune(dir, ALL, ['muis'])).toEqual([]);
    expect(fs.readdirSync(dir).sort()).toEqual(['assign.bin', 'muis.json', 'zones.json']);
    fs.rmSync(dir, { recursive: true });
  });
});
