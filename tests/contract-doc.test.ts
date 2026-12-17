import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import { validateRoutine } from '../src/lib/routine-schema.mjs';

const doc = readFileSync(resolve(__dirname, '../docs/routine-contract.md'), 'utf8');
const examples = [...doc.matchAll(/```json example\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));

describe('docs/routine-contract.md', () => {
  it('has a weekday and a sábado example, both valid against the validator', () => {
    expect(examples).toHaveLength(2);
    expect(examples.map((e) => e.days[0].id)).toEqual(['lunes', 'sabado']);
    for (const e of examples) expect(validateRoutine(e, catalog.map((c) => c.name))).toEqual([]);
  });
});
