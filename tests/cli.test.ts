import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import routine from './fixtures/routine-2026-12-recomp.json';

const root = resolve(__dirname, '..');
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'hevy-cli-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const run = (script: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const write = (name: string, data: unknown) => {
  const p = join(dir, name);
  writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data));
  return p;
};
const clone = () => structuredClone(routine) as any;

describe('routine-import CLI (S8)', () => {
  it('installs a valid file: exit 0, pretty JSON with a trailing newline, summary', () => {
    const src = write('ok.json', clone());
    const out = join(dir, 'installed.json');
    const r = run('routine-import.mjs', src, '--out', out);
    expect(r.code).toBe(0);
    expect(r.out).toContain('block: 2026-12-recomp · athletes: cesar, mau, clau · days: 6 · exercises: 36');
    const text = readFileSync(out, 'utf8');
    expect(text).toBe(JSON.stringify(routine, null, 2) + '\n');
  });

  it('--dry-run validates and writes nothing', () => {
    const out = join(dir, 'dry.json');
    const r = run('routine-import.mjs', write('ok2.json', clone()), '--dry-run', '--out', out);
    expect(r.code).toBe(0);
    expect(r.out).toContain('dry run');
    expect(existsSync(out)).toBe(false);
  });

  it('a catalog miss prints the path, exits 1 and writes nothing', () => {
    const bad = clone();
    bad.days[2].exercises[4].hevy = 'Foo';
    const out = join(dir, 'miss.json');
    const r = run('routine-import.mjs', write('miss-src.json', bad), '--out', out);
    expect(r.code).toBe(1);
    expect(r.err).toContain('days[2].exercises[4].hevy: "Foo" is not in the exercise catalog');
    expect(r.err).toContain('nothing was written');
    expect(existsSync(out)).toBe(false);
  });

  it('prints every error, not just the first', () => {
    const bad = clone();
    bad.days[0].exercises[0].hevy = 'Foo';
    bad.days[0].exercises[1].rest = 'x';
    const r = run('routine-import.mjs', write('multi.json', bad), '--dry-run');
    expect(r.code).toBe(1);
    expect(r.err).toContain('days[0].exercises[0].hevy');
    expect(r.err).toContain('days[0].exercises[1].rest');
    expect(r.err).toContain('(2 errors)');
  });

  it('the privacy guard rejects athlete body weights', () => {
    const bad = clone();
    bad.why[3].detail = 'Cesar (90 kg, fuerza) y Mau.';
    const out = join(dir, 'priv.json');
    const r = run('routine-import.mjs', write('priv-src.json', bad), '--out', out);
    expect(r.code).toBe(1);
    expect(r.err).toContain('why[3].detail: looks like an athlete body weight or height');
    expect(r.err).not.toContain('90');
    expect(existsSync(out)).toBe(false);
  });

  it('invalid JSON and a missing file exit 1; no argument exits 2', () => {
    expect(run('routine-import.mjs', write('broken.json', '{oops')).code).toBe(1);
    expect(run('routine-import.mjs', join(dir, 'nope.json')).code).toBe(1);
    const r = run('routine-import.mjs');
    expect(r.code).toBe(2);
    expect(r.err).toContain('usage: npm run routine:import');
  });
});

describe('catalog-check CLI (S8)', () => {
  const asGymCoach = () =>
    catalog.map((e) => ({ id: 'x', group: e.muscleGroup, name: e.name, equipment: e.equipment, search_terms: e.searchTerms, image_url: e.imageUrl }));

  it('exits 0 when the catalogs are identical', () => {
    const r = run('catalog-check.mjs', write('cat-ok.json', asGymCoach()));
    expect(r.code).toBe(0);
    expect(r.out).toContain('catalogs identical (156 exercises)');
  });

  it('reports every difference (field, missing, extra) and exits 1', () => {
    const list: any[] = asGymCoach();
    list[0].equipment = 'Otro';
    list[1].image_url = 'https://example.com/x.jpg';
    const removed = list.pop();
    list.push({ ...removed, name: 'Brand New Exercise' });
    const r = run('catalog-check.mjs', write('cat-bad.json', list));
    expect(r.code).toBe(1);
    expect(r.err).toContain(`"${catalog[0].name}" equipment: "Otro" (gym-coach)`);
    expect(r.err).toContain(`"${catalog[1].name}" image_url:`);
    expect(r.err).toContain(`only in app: "${removed.name}"`);
    expect(r.err).toContain('missing in app: "Brand New Exercise"');
  });

  it('unreadable input exits 1, no argument exits 2', () => {
    expect(run('catalog-check.mjs', write('cat-broken.json', 'nope')).code).toBe(1);
    expect(run('catalog-check.mjs').code).toBe(2);
  });
});
