#!/usr/bin/env node
// Compare gym-coach's catalogo.json with the app catalog (src/data/catalog.json).
//
//   npm run catalog:check -- <path-to-gym-coach/catalogo.json>
//
// Compares name, group, equipment, search_terms and image_url per exercise. Exit 0 identical, 1 differences or unreadable, 2 usage.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) {
  console.error('usage: npm run catalog:check -- <path-to-gym-coach/catalogo.json>');
  process.exit(2);
}

let theirs;
try {
  theirs = JSON.parse(readFileSync(resolve(file), 'utf8'));
  if (!Array.isArray(theirs)) throw new Error('expected a JSON array');
} catch (e) {
  console.error(`cannot read ${file}: ${e.message}`);
  process.exit(1);
}
const ours = JSON.parse(readFileSync(resolve(root, 'src/data/catalog.json'), 'utf8'));

// [label in gym-coach file, key in the app catalog]
const FIELDS = [
  ['group', 'muscleGroup'],
  ['equipment', 'equipment'],
  ['search_terms', 'searchTerms'],
  ['image_url', 'imageUrl'],
];
const byName = (list, nameKey) => new Map(list.map((e) => [e[nameKey], e]));
const a = byName(theirs, 'name');
const b = byName(ours, 'name');

const diffs = [];
if (theirs.length !== a.size) diffs.push(`${file}: contains duplicate names`);
for (const [name] of a) if (!b.has(name)) diffs.push(`missing in app: ${JSON.stringify(name)}`);
for (const [name] of b) if (!a.has(name)) diffs.push(`only in app: ${JSON.stringify(name)}`);
for (const [name, t] of a) {
  const o = b.get(name);
  if (!o) continue;
  for (const [theirKey, ourKey] of FIELDS) {
    if (t[theirKey] !== o[ourKey]) diffs.push(`${JSON.stringify(name)} ${theirKey}: ${JSON.stringify(t[theirKey])} (gym-coach) != ${JSON.stringify(o[ourKey])} (app)`);
  }
}

if (diffs.length) {
  console.error(`catalogs differ (${diffs.length}):`);
  for (const d of diffs) console.error(`  - ${d}`);
  process.exit(1);
}
console.log(`catalogs identical (${ours.length} exercises)`);
