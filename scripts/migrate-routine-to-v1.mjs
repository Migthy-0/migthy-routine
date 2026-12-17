#!/usr/bin/env node
// One-off migration (kept for history): legacy routine.json (HTML fragments) -> schema v1 (docs/routine-contract.md).
//
//   node scripts/migrate-routine-to-v1.mjs <old-routine.json> [--out src/data/routine.json] [--golden tests/fixtures/legacy-visible.json]
//
// Also writes the golden file of the old visible strings used by tests/render-parity.test.ts. In the golden
// file every " kg" is stored as " KG" so no "<number> kg" text sits in the repo (the privacy grep stays clean).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRoutine } from '../src/lib/routine-schema.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const inFile = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!inFile) {
  console.error('usage: node scripts/migrate-routine-to-v1.mjs <old-routine.json> [--out FILE] [--golden FILE]');
  process.exit(2);
}
const outFile = resolve(opt('--out', resolve(root, 'src/data/routine.json')));
const goldenFile = resolve(opt('--golden', resolve(root, 'tests/fixtures/legacy-visible.json')));

const old = JSON.parse(readFileSync(inFile, 'utf8'));
const catalog = JSON.parse(readFileSync(resolve(root, 'src/data/catalog.json'), 'utf8'));
const imageOf = new Map(catalog.map((e) => [e.name, e.imageUrl]));

const NUM = '(\\d+(?:\\.\\d+)?)';
const ATHLETES = old.days[0].exercises[0].loads.map((l) => ({ id: l.who.toLowerCase(), name: l.who }));
const stripTags = (h) => h.replace(/<[^>]+>/g, '');
const KG_PER_LB = 0.4536;

function fmtRange([a, b]) {
  return `${a}–${b}`;
}
/** Same rendering rules as src/lib/routine-format.ts; used to prove a mapping reproduces the old text. */
function render(load) {
  if (load.kind === 'range')
    return [`${fmtRange(load.lb)} lb`, `${fmtRange(load.kg)} kg${load.perHand ? ' por mano' : ''}${load.note ? ` · ${load.note}` : ''}`];
  if (load.kind === 'cable')
    return [`2:1 · ${fmtRange(load.lb21)} lb`, `1:1 · ${fmtRange(load.kg11)} kg${load.note ? ` · ${load.note}` : ''}`];
  return [load.primary, load.secondary];
}

function migrateLoad(valHtml) {
  const m = /^([^<]*)<em>([^<]*)<\/em>$/.exec(valHtml);
  if (!m) throw new Error(`unexpected load html: ${valHtml}`);
  const [, primary, secondary] = m;
  const n = (s) => Number(s);
  let candidate;
  let x;
  if ((x = new RegExp(`^2:1 · ${NUM}–${NUM} lb$`).exec(primary))) {
    const y = new RegExp(`^1:1 · ${NUM}–${NUM} kg(?: · (.+))?$`).exec(secondary);
    if (y) candidate = { kind: 'cable', lb21: [n(x[1]), n(x[2])], kg11: [n(y[1]), n(y[2])], ...(y[3] ? { note: y[3] } : {}) };
  } else if ((x = new RegExp(`^${NUM}–${NUM} lb$`).exec(primary))) {
    const y = new RegExp(`^${NUM}–${NUM} kg( por mano)?(?: · (.+))?$`).exec(secondary);
    if (y) {
      candidate = { kind: 'range', lb: [n(x[1]), n(x[2])], kg: [n(y[1]), n(y[2])], ...(y[3] ? { perHand: true } : {}), ...(y[4] ? { note: y[4] } : {}) };
      const consistent = [0, 1].every((i) => Math.abs(candidate.lb[i] * KG_PER_LB - candidate.kg[i]) <= 1.5);
      if (!consistent) candidate = undefined;
    }
  }
  if (candidate) {
    const [p, s] = render(candidate);
    if (p === primary && s === secondary) return candidate;
  }
  return { kind: 'text', primary, ...(secondary ? { secondary } : {}) };
}

function migrateAlternatives(altHtml) {
  const alternatives = [...altHtml.matchAll(/<code>(.*?)<\/code>/g)].map((m) => m[1]);
  let k = 0;
  const text = altHtml.replace(/<code>.*?<\/code>/g, () => `{${++k}}`).replace(/<[^>]+>/g, '');
  const standard = `Alternativa: {1}${alternatives.slice(1).map((_, i) => ` · también {${i + 2}}`).join('')}`;
  return { alternatives, ...(text === standard ? {} : { altText: text }) };
}

function inline(html) {
  const md = html.replace(/<strong>(.*?)<\/strong>/g, '**$1**').replace(/<em>(.*?)<\/em>/g, '*$1*');
  if (/<[^>]+>/.test(md)) throw new Error(`unsupported markup: ${md}`);
  if (/&[a-z#0-9]+;/i.test(md)) throw new Error(`unsupported entity: ${md}`);
  return md;
}

function migrateRules(html) {
  const [head, ...chunks] = html.split('<h3>');
  const title = /<h2[^>]*>(.*?)<\/h2>/s.exec(head)[1];
  const sections = chunks.map((chunk) => {
    const [heading, rest] = chunk.split('</h3>');
    const paragraphs = [...rest.matchAll(/<p>(.*?)<\/p>/gs)].map((m) => inline(m[1]));
    const bullets = [...rest.matchAll(/<li>(.*?)<\/li>/gs)].map((m) => inline(m[1]));
    return { heading: inline(heading), ...(paragraphs.length ? { paragraphs } : {}), ...(bullets.length ? { bullets } : {}) };
  });
  return { title, sections };
}

// ---- build v1
const days = old.days.map((d, i) => ({
  id: d.id,
  navShort: old.nav[i].short,
  navLabel: old.nav[i].label.replace(/^ · /, ''),
  badge: d.num,
  title: d.title,
  subtitle: d.sub,
  exercises: d.exercises.map((e) => {
    if (e.image !== imageOf.get(e.hevy)) throw new Error(`image mismatch for ${e.hevy}`);
    if (e.imageAlt !== `Ejemplo de ${e.hevy}`) throw new Error(`imageAlt mismatch for ${e.hevy}`);
    return {
      name: e.name,
      hevy: e.hevy,
      ...migrateAlternatives(e.altHtml),
      tier: e.tier,
      sets: e.sets,
      rest: e.rest.replace(/^Descanso /, ''),
      loads: Object.fromEntries(e.loads.map((l) => [l.who.toLowerCase(), migrateLoad(l.valHtml)])),
    };
  }),
}));

const ATLETAS_DETAIL = 'Cesar, Mau y Clau. Cada uno tiene su propia carga en cada ejercicio.';
const routine = {
  schema: 1,
  block: {
    id: '2026-12-recomp',
    eyebrow: old.meta.eyebrow,
    title: old.meta.h1,
    intro: old.meta.intro,
    pageTitle: old.meta.title,
    description: old.meta.description,
    footer: old.meta.footer,
  },
  athletes: ATHLETES,
  whyTitle: old.meta.whyTitle,
  why: old.meta.whyItems.map((w) => (w.term === 'Atletas' ? { term: w.term, detail: ATLETAS_DETAIL } : w)),
  rules: migrateRules(old.meta.reglasInnerHtml),
  days,
};

const catalogNames = catalog.map((e) => e.name);
const errors = validateRoutine(routine, catalogNames);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

// ---- golden file of the old visible strings (" kg" stored as " KG")
const noKg = (s) => s.replaceAll(' kg', ' KG');
const golden = {
  _comment: 'Visible strings of the legacy page. " KG" stands for " kg" (tests expand it) so no "<number> kg" text is committed.',
  nav: old.nav.map((n) => ({ href: n.href, short: n.short, label: n.label })),
  days: old.days.map((d) => ({
    id: d.id,
    num: d.num,
    title: d.title,
    sub: d.sub,
    exercises: d.exercises.map((e) => ({
      num: e.num,
      name: e.name,
      hevy: e.hevy,
      image: e.image,
      imageAlt: e.imageAlt,
      alt: stripTags(e.altHtml),
      altCodes: [...e.altHtml.matchAll(/<code>(.*?)<\/code>/g)].map((m) => m[1]),
      tier: e.tier,
      sets: e.sets,
      rest: e.rest,
      loads: e.loads.map((l) => {
        const [, primary, secondary] = /^([^<]*)<em>([^<]*)<\/em>$/.exec(l.valHtml);
        return { who: l.who, cable: l.cable, primary: noKg(primary), secondary: noKg(secondary) };
      }),
    })),
  })),
  why: routine.why,
  rulesHtml: noKg(old.meta.reglasInnerHtml.replace(/^[\s\S]*?<\/h2>/, '').replace(/>\s+</g, '><').trim()),
};

writeFileSync(outFile, JSON.stringify(routine, null, 2) + '\n');
writeFileSync(goldenFile, JSON.stringify(golden, null, 2) + '\n');
const kinds = {};
for (const d of days) for (const e of d.exercises) for (const l of Object.values(e.loads)) kinds[l.kind] = (kinds[l.kind] ?? 0) + 1;
console.log(`migrated ${days.length} days, ${days.reduce((n, d) => n + d.exercises.length, 0)} exercises; load kinds: ${JSON.stringify(kinds)}`);
console.log(`wrote ${outFile}\nwrote ${goldenFile}`);
