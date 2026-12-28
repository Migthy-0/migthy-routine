import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import routine from '../src/data/routine.json';
import { validateRoutine } from '../src/lib/routine-schema.mjs';
import december from './fixtures/routine-2026-12-recomp.json';

const catalogNames = new Set(catalog.map((e) => e.name));
const exercisesOf = (r: { days: Array<{ exercises: any[] }> }) => r.days.flatMap((d) => d.exercises);

describe('catalog (S4, P6)', () => {
  it('has 442 exercises (156 from the xlsx, 286 from the Hevy list) in 19 muscle groups', () => {
    expect(catalog).toHaveLength(442);
    const groups = new Set(catalog.map((e) => e.muscleGroup));
    expect(groups.size).toBe(19);
    for (const g of ['Cardio', 'Cuerpo completo', 'Otros']) expect(groups.has(g), g).toBe(true);
    for (const g of ['Dorsales', 'Espalda alta', 'Espalda baja', 'Isquiotibiales']) expect(groups.has(g), g).toBe(false);
  });

  it('keeps names unique and every image URL an https catalog thumbnail', () => {
    expect(catalogNames.size).toBe(catalog.length);
    expect(catalog.filter((e) => !e.imageUrl).map((e) => e.name)).toEqual(['Climbing', 'Snowboarding']);
    for (const e of catalog.filter((e) => e.imageUrl)) {
      expect(e.imageUrl).toMatch(/^https:\/\/pump-app\.s3\.eu-west-2\.amazonaws\.com\/exercise-thumbnails\//);
    }
  });
});

// The installed block changes with every import: only what the contract guarantees for any valid block.
describe('installed src/data/routine.json (P5, S4, S6)', () => {
  it('is schema v1 and valid against the catalog', () => {
    expect(routine.schema).toBe(1);
    expect(validateRoutine(routine, catalogNames)).toEqual([]);
  });

  it('only uses catalog names and alternatives that exist in the catalog ("No cambies por un ejercicio que no esté en el catálogo de ejercicios")', () => {
    for (const ex of exercisesOf(routine)) {
      expect(catalogNames.has(ex.hevy), ex.hevy).toBe(true);
      for (const alt of ex.alternatives) expect(catalogNames.has(alt), alt).toBe(true);
    }
  });

  it('holds no HTML fragments (S5, S6)', () => {
    expect(JSON.stringify(routine)).not.toMatch(/<[a-z/]/i);
  });
});

// Frozen copy of the December block: the content facts of the migration, independent of what is installed.
describe('December block fixture (P5, S4, S6)', () => {
  const exercises = exercisesOf(december);
  it('has 6 days in order and 6 exercises per day (36 total)', () => {
    expect(december.days.map((d) => d.id)).toEqual(['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']);
    expect(december.days.every((d) => d.exercises.length === 6)).toBe(true);
    expect(exercises).toHaveLength(36);
  });

  it('is schema v1, valid against the catalog, with the migrated block id', () => {
    expect(december.schema).toBe(1);
    expect(december.block.id).toBe('2026-12-recomp');
    expect(validateRoutine(december, catalogNames)).toEqual([]);
  });

  it('gives weekdays three loads (Cesar, Mau, Clau) and Saturday only Cesar', () => {
    expect(december.athletes.map((a) => a.id)).toEqual(['cesar', 'mau', 'clau']);
    for (const d of december.days.slice(0, 5)) {
      for (const ex of d.exercises) expect(Object.keys(ex.loads)).toEqual(['cesar', 'mau', 'clau']);
    }
    for (const ex of december.days[5].exercises) expect(Object.keys(ex.loads)).toEqual(['cesar']);
  });

  it('only uses catalog names and alternatives that exist in the catalog ("No cambies por un ejercicio que no esté en el catálogo de ejercicios")', () => {
    for (const ex of exercises) {
      expect(catalogNames.has(ex.hevy), ex.hevy).toBe(true);
      for (const alt of ex.alternatives) expect(catalogNames.has(alt), alt).toBe(true);
    }
  });

  it('has loads for every alternative', () => {
    const missing = december.days.flatMap((d) =>
      d.exercises.flatMap((ex: any) => ex.alternatives.filter((a: string) => !ex.altLoads?.[a]).map((a: string) => `${d.id} ${ex.hevy} -> ${a}`)),
    );
    expect(missing).toEqual([]);
  });

  it('preserves verbatim anchors from the source page', () => {
    expect(december.block.pageTitle).toBe('Rutina de Recomposición · 5 días | Migthy Routine');
    expect(december.why).toHaveLength(6);
    expect(JSON.stringify(december.rules)).toContain('No cambies por un ejercicio que no esté en el catálogo de ejercicios.');
    expect(december.why.find((w) => w.term === 'Atletas')?.detail).toBe(
      'Cesar, Mau y Clau. Cada uno tiene su propia carga en cada ejercicio.',
    );
    expect(exercises[0]).toMatchObject({ name: 'Press de banca con barra', hevy: 'Bench Press (Barbell)', sets: '4 × 8–10', rest: '2:15' });
    expect(exercises[0].loads.cesar).toEqual({ kind: 'range', lb: [185, 205], kg: [84, 93] });
  });

  it('holds no HTML fragments and no athlete body weights (S5, S6)', () => {
    const text = JSON.stringify(december);
    expect(text).not.toMatch(/<[a-z/]/i);
    expect(text).not.toMatch(/altHtml|valHtml|reglasInnerHtml/);
  });
});
