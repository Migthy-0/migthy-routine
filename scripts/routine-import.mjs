#!/usr/bin/env node
// Validate a routine.json (schema v1) against the exercise catalog and install it as src/data/routine.json.
//
//   npm run routine:import -- <path-to-routine.json> [--dry-run] [--out <file>]
//
// Exit codes: 0 valid (installed, or checked with --dry-run) · 1 invalid or unreadable (nothing written) · 2 usage.
// --out is for tests/previews; the default is src/data/routine.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRoutine } from '../src/lib/routine-schema.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const outIdx = args.indexOf('--out');
const outFile = resolve(outIdx >= 0 ? (args[outIdx + 1] ?? '') : resolve(root, 'src/data/routine.json'));
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');

if (!file || (outIdx >= 0 && !args[outIdx + 1])) {
  console.error('usage: npm run routine:import -- <path-to-routine.json> [--dry-run]');
  process.exit(2);
}

let data;
try {
  data = JSON.parse(readFileSync(resolve(file), 'utf8'));
} catch (e) {
  console.error(`cannot read ${file} as JSON: ${e.message}`);
  process.exit(1);
}

const catalog = JSON.parse(readFileSync(resolve(root, 'src/data/catalog.json'), 'utf8'));
const errors = validateRoutine(data, catalog.map((e) => e.name));
if (errors.length) {
  console.error(`${file} is not a valid routine (${errors.length} error${errors.length === 1 ? '' : 's'}):`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error('nothing was written');
  process.exit(1);
}

const exercises = data.days.reduce((n, d) => n + d.exercises.length, 0);
if (!dryRun) writeFileSync(outFile, JSON.stringify(data, null, 2) + '\n');
console.log(`${dryRun ? 'valid (dry run, nothing written)' : `installed ${outFile}`}`);
console.log(`block: ${data.block.id} · athletes: ${data.athletes.map((a) => a.id).join(', ')} · days: ${data.days.length} · exercises: ${exercises}`);
