import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import routine from '../src/data/routine.json';
import { validateRoutine } from '../src/lib/routine-schema.mjs';

const catalogNames = new Set(catalog.map((e) => e.name));
const exercises = routine.days.flatMap((d) => d.exercises);

describe('catalog (S4, P6)', () => {
  it('has the 156 exercises of the xlsx in 16 muscle groups', () => {
    expect(catalog).toHaveLength(156);
    expect(new Set(catalog.map((e) => e.muscleGroup)).size).toBe(16);
  });

  it('keeps names unique and every image URL an https catalog thumbnail', () => {
    expect(catalogNames.size).toBe(catalog.length);
    for (const e of catalog) {
      expect(e.imageUrl).toMatch(/^https:\/\/pump-app\.s3\.eu-west-2\.amazonaws\.com\/exercise-thumbnails\//);
    }
  });
});

describe('routine (P5, S4, S6)', () => {
  it('has 6 days in order and 6 exercises per day (36 total)', () => {
    expect(routine.days.map((d) => d.id)).toEqual(['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']);
    expect(routine.days.every((d) => d.exercises.length === 6)).toBe(true);
    expect(exercises).toHaveLength(36);
  });

  it('is schema v1, valid against the catalog, with the migrated block id', () => {
    expect(routine.schema).toBe(1);
    expect(routine.block.id).toBe('2026-12-recomp');
    expect(validateRoutine(routine, catalogNames)).toEqual([]);
  });

  it('gives weekdays three loads (Cesar, Mau, Clau) and Saturday only Cesar', () => {
    expect(routine.athletes.map((a) => a.id)).toEqual(['cesar', 'mau', 'clau']);
    for (const d of routine.days.slice(0, 5)) {
      for (const ex of d.exercises) expect(Object.keys(ex.loads)).toEqual(['cesar', 'mau', 'clau']);
    }
    for (const ex of routine.days[5].exercises) expect(Object.keys(ex.loads)).toEqual(['cesar']);
  });

  it('only uses catalog names and alternatives that exist in the catalog ("No cambies por un ejercicio que no esté en el catálogo de ejercicios")', () => {
    for (const ex of exercises) {
      expect(catalogNames.has(ex.hevy), ex.hevy).toBe(true);
      for (const alt of ex.alternatives) expect(catalogNames.has(alt), alt).toBe(true);
    }
  });

  it('has loads for every alternative', () => {
    const missing = routine.days.flatMap((d) =>
      d.exercises.flatMap((ex: any) => ex.alternatives.filter((a: string) => !ex.altLoads?.[a]).map((a: string) => `${d.id} ${ex.hevy} -> ${a}`)),
    );
    expect(missing).toEqual([]);
  });

  it('preserves verbatim anchors from the source page', () => {
    expect(routine.block.pageTitle).toBe('Rutina de Recomposición · 5 días | Migthy Routine');
    expect(routine.why).toHaveLength(6);
    expect(JSON.stringify(routine.rules)).toContain('No cambies por un ejercicio que no esté en el catálogo de ejercicios.');
    expect(routine.why.find((w) => w.term === 'Atletas')?.detail).toBe(
      'Cesar, Mau y Clau. Cada uno tiene su propia carga en cada ejercicio.',
    );
    expect(exercises[0]).toMatchObject({ name: 'Press de banca con barra', hevy: 'Bench Press (Barbell)', sets: '4 × 8–10', rest: '2:15' });
    expect(exercises[0].loads.cesar).toEqual({ kind: 'range', lb: [185, 205], kg: [84, 93] });
  });

  it('holds no HTML fragments and no athlete body weights (S5, S6)', () => {
    const text = JSON.stringify(routine);
    expect(text).not.toMatch(/<[a-z/]/i);
    expect(text).not.toMatch(/altHtml|valHtml|reglasInnerHtml/);
  });
});
