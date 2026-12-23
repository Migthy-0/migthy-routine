import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import { PRIVACY_PATTERNS, validateRoutine } from '../src/lib/routine-schema.mjs';

const names = catalog.map((e) => e.name);

/** Small valid routine: 2 days, a weekday with every athlete and a sabado with a subset. */
function valid(): any {
  const ex = (name: string, hevy: string, alt: string, loads: any) => ({
    name,
    hevy,
    alternatives: [alt],
    tier: 'Demanda máxima · básico pesado',
    sets: '4 × 8–10',
    rest: '2:15',
    loads,
  });
  const range = { kind: 'range', lb: [185, 205], kg: [84, 93] };
  return {
    schema: 1,
    block: {
      id: '2026-12-recomp',
      eyebrow: 'Bloque de 4 semanas',
      title: 'Recomposición · 5 días',
      intro: 'Intro.',
      pageTitle: 'Rutina Recomp',
      description: 'Descripción.',
      footer: 'Pie.',
    },
    athletes: [
      { id: 'cesar', name: 'Cesar' },
      { id: 'mau', name: 'Mau' },
    ],
    whyTitle: '¿Por qué esta rutina?',
    why: [{ term: 'Horario', detail: 'Lunes a viernes.' }],
    rules: {
      title: 'Reglas del bloque',
      sections: [
        { heading: 'Cómo leer', paragraphs: ['Sube **5 lb** si *puedes*.'], bullets: ['Uno'] },
        { heading: 'Solo bullets', bullets: ['Dos'] },
      ],
    },
    days: [
      {
        id: 'lunes',
        navShort: 'Lun',
        navLabel: 'Push',
        badge: 'Día 1',
        title: 'Push',
        subtitle: 'Lunes · Pecho',
        exercises: [
          ex('Press de banca con barra', 'Bench Press (Barbell)', 'Bench Press (Dumbbell)', {
            cesar: range,
            mau: { kind: 'cable', lb21: [60, 70], kg11: [27, 32] },
          }),
        ],
      },
      {
        id: 'sabado',
        navShort: 'Sáb',
        navLabel: 'Brazos',
        badge: 'Extra',
        title: 'Brazos',
        subtitle: 'Sábado',
        exercises: [
          ex('Press de banca con barra', 'Bench Press (Barbell)', 'Bench Press (Dumbbell)', {
            cesar: { kind: 'text', primary: 'Peso corporal', secondary: 'sin carga extra' },
          }),
        ],
      },
    ],
  };
}

const check = (mutate: (r: any) => void) => {
  const r = valid();
  mutate(r);
  return validateRoutine(r, names);
};

describe('validateRoutine', () => {
  it('accepts a valid routine', () => {
    expect(validateRoutine(valid(), names)).toEqual([]);
  });

  it('rejects non-objects and a wrong schema version', () => {
    expect(validateRoutine(null, names)).toEqual(['(root): must be an object']);
    expect(check((r) => (r.schema = 2))).toEqual(['schema: must be 1']);
  });

  it('reports a catalog miss with its JSON path (S4)', () => {
    expect(check((r) => (r.days[0].exercises[0].hevy = 'Foo'))).toEqual([
      'days[0].exercises[0].hevy: "Foo" is not in the exercise catalog',
    ]);
    expect(check((r) => r.days[1].exercises[0].alternatives.push('Bar'))).toEqual([
      'days[1].exercises[0].alternatives[1]: "Bar" is not in the exercise catalog',
    ]);
  });

  it('requires at least one alternative, different from the primary', () => {
    expect(check((r) => (r.days[0].exercises[0].alternatives = []))).toEqual([
      'days[0].exercises[0].alternatives: must be a non-empty array',
    ]);
    expect(check((r) => (r.days[0].exercises[0].alternatives = ['Bench Press (Barbell)']))).toEqual([
      'days[0].exercises[0].alternatives[0]: must differ from "hevy"',
    ]);
  });

  it('enforces rest as M:SS', () => {
    for (const bad of ['Descanso 2:15', '2:5', '2:60', '215', '']) {
      expect(check((r) => (r.days[0].exercises[0].rest = bad))).toEqual([
        'days[0].exercises[0].rest: must match M:SS (e.g. "2:15")',
      ]);
    }
    expect(check((r) => (r.days[0].exercises[0].rest = '0:45'))).toEqual([]);
  });

  it('requires unique day ids from the known set and unique exercise names in a day', () => {
    expect(check((r) => (r.days[1].id = 'lunes'))).toContain('days[1].id: duplicate day id "lunes"');
    expect(check((r) => (r.days[1].id = 'domingo'))[0]).toMatch(/^days\[1\]\.id: must be one of lunes, martes/);
    expect(
      check((r) => r.days[0].exercises.push({ ...r.days[0].exercises[0] })),
    ).toEqual(['days[0].exercises[1].name: duplicate exercise name "Press de banca con barra" in day "lunes"']);
  });

  const idError = 'block.id: must be "YYYY-MM-<slug>" in lowercase with month 01-12, like "2026-12-recomp" (the site shows that month)';

  it('requires the month in block.id, which the site shows', () => {
    for (const ok of ['2026-01-recomp', '2026-09-fuerza', '2031-10-a', '2027-12-full-body-2']) {
      expect(check((r) => (r.block.id = ok)), ok).toEqual([]);
    }
    const tooLong = `2026-12-${'a'.repeat(57)}`;
    for (const bad of ['recomp', '2026-recomp', '2026-00-recomp', '2026-13-recomp', '2026-1-recomp', '2026-12', '2026-12-', '26-12-recomp', tooLong]) {
      expect(check((r) => (r.block.id = bad)), bad).toEqual([idError]);
    }
    expect(check((r) => (r.block.id = tooLong.slice(0, 64)))).toEqual([]);
  });

  it('validates block.id as a slug and the athlete list', () => {
    for (const bad of ['2026 12', 'Recomp', 'a_b', '-x', '']) {
      expect(check((r) => (r.block.id = bad))).toEqual([idError]);
    }
    expect(check((r) => (r.athletes[0].id = 'Cesar'))[0]).toMatch(/^athletes\[0\]\.id: must be one of cesar, mau, clau/);
    expect(check((r) => r.athletes.push({ id: 'mau', name: 'Mau' }))).toContain('athletes[2].id: duplicate athlete id "mau"');
  });

  it('requires every athlete on weekdays, allows a subset on sabado, rejects unknown load keys', () => {
    expect(check((r) => delete r.days[0].exercises[0].loads.mau)).toEqual([
      'days[0].exercises[0].loads: missing load for athlete "mau"',
    ]);
    expect(check((r) => (r.days[1].exercises[0].loads.mau = { kind: 'text', primary: 'x' }))).toEqual([]);
    expect(check((r) => (r.days[1].exercises[0].loads = {}))).toEqual([
      'days[1].exercises[0].loads: must have at least one athlete',
    ]);
    expect(check((r) => (r.days[0].exercises[0].loads.clau = { kind: 'text', primary: 'x' }))).toEqual([
      'days[0].exercises[0].loads.clau: unknown athlete id (not in athletes)',
    ]);
  });

  it('validates range loads: min <= max, shape, and kg consistent with lb', () => {
    const set = (load: any) => check((r) => (r.days[0].exercises[0].loads.cesar = load));
    expect(set({ kind: 'range', lb: [205, 185], kg: [84, 93] })).toEqual([
      'days[0].exercises[0].loads.cesar.lb: min must be <= max',
    ]);
    expect(set({ kind: 'range', lb: [185, 205], kg: [93, 84] })).toEqual([
      'days[0].exercises[0].loads.cesar.kg: min must be <= max',
    ]);
    expect(set({ kind: 'range', lb: [185, 205], kg: [60, 93] })[0]).toMatch(
      /^days\[0\]\.exercises\[0\]\.loads\.cesar\.kg\[0\]: 60 kg is not consistent with 185 lb/,
    );
    expect(set({ kind: 'range', lb: [185, 205], kg: [84, 100] }).join('\n')).toMatch(/kg\[1\]: 100 kg is not consistent with 205 lb/);
    expect(set({ kind: 'range', lb: [185], kg: [84, 93] })).toEqual([
      'days[0].exercises[0].loads.cesar.lb: must be [min, max] numbers',
    ]);
    expect(set({ kind: 'range', lb: [12.5, 17.5], kg: [6, 8], perHand: true, note: 'estimado, ajusta' })).toEqual([]);
    expect(set({ kind: 'range', lb: [185, 205], kg: [84, 93], perHand: 'yes' })).toEqual([
      'days[0].exercises[0].loads.cesar.perHand: must be a boolean',
    ]);
  });

  it('does not cross-validate cable pairs', () => {
    expect(check((r) => (r.days[0].exercises[0].loads.mau = { kind: 'cable', lb21: [60, 70], kg11: [1, 2] }))).toEqual([]);
    expect(check((r) => (r.days[0].exercises[0].loads.mau = { kind: 'cable', lb21: [70, 60], kg11: [1, 2] }))).toEqual([
      'days[0].exercises[0].loads.mau.lb21: min must be <= max',
    ]);
  });

  it('rejects unknown kinds, text loads without primary and unknown fields', () => {
    expect(check((r) => (r.days[0].exercises[0].loads.mau = { kind: 'zzz' }))).toEqual([
      'days[0].exercises[0].loads.mau.kind: must be "range", "cable" or "text"',
    ]);
    expect(check((r) => (r.days[0].exercises[0].loads.mau = { kind: 'text' }))).toEqual([
      'days[0].exercises[0].loads.mau.primary: must be a non-empty string',
    ]);
    expect(check((r) => (r.days[0].exercises[0].extra = 1))).toEqual(['days[0].exercises[0].extra: unknown field']);
  });

  describe('altLoads', () => {
    const ex = 'days[0].exercises[0]';
    const alt = 'Bench Press (Dumbbell)';
    const loads = () => ({
      cesar: { kind: 'range', lb: [65, 75], kg: [29, 34], perHand: true, note: 'por mano' },
      mau: { kind: 'text', primary: 'Peso corporal' },
    });
    const withAlt = (altLoads: unknown) => check((r) => (r.days[0].exercises[0].altLoads = altLoads));

    it('is optional and accepts loads per alternative, leaving others out', () => {
      expect(withAlt({})).toEqual([]);
      expect(withAlt({ [alt]: loads() })).toEqual([]);
      expect(
        check((r) => {
          r.days[0].exercises[0].alternatives.push('Chest Press (Machine)');
          r.days[0].exercises[0].altLoads = { 'Chest Press (Machine)': loads() };
        }),
      ).toEqual([]);
      // sabado: same subset as the exercise's own loads.
      expect(check((r) => (r.days[1].exercises[0].altLoads = { [alt]: { cesar: loads().cesar } }))).toEqual([]);
    });

    it('rejects a key that is not one of the alternatives', () => {
      expect(withAlt({ 'Chest Press (Machine)': loads() })).toEqual([
        `${ex}.altLoads.Chest Press (Machine): is not in this exercise's "alternatives"`,
      ]);
    });

    it('rejects unknown athletes, invalid loads and non-objects', () => {
      expect(withAlt({ [alt]: { ...loads(), clau: { kind: 'text', primary: 'x' } } })).toEqual([
        `${ex}.altLoads.${alt}.clau: unknown athlete id (not in athletes)`,
      ]);
      expect(withAlt({ [alt]: { ...loads(), mau: { kind: 'range', lb: [75, 65], kg: [29, 34] } } })).toEqual([
        `${ex}.altLoads.${alt}.mau.lb: min must be <= max`,
      ]);
      expect(withAlt([])).toEqual([`${ex}.altLoads: must be an object keyed by alternative name`]);
      expect(withAlt({ [alt]: null })).toEqual([`${ex}.altLoads.${alt}: must be an object keyed by athlete id`]);
    });

    it('rejects athletes that differ from those in "loads"', () => {
      expect(withAlt({ [alt]: { cesar: loads().cesar } })).toEqual([
        `${ex}.altLoads.${alt}: must have the same athletes as "loads" (cesar, mau)`,
      ]);
      expect(check((r) => (r.days[1].exercises[0].altLoads = { [alt]: loads() }))).toEqual([
        `days[1].exercises[0].altLoads.${alt}: must have the same athletes as "loads" (cesar)`,
      ]);
    });
  });

  it('validates altText placeholders (one per alternative, in order)', () => {
    const withAlts = (altText: string) =>
      check((r) => {
        r.days[0].exercises[0].alternatives = ['Bench Press (Dumbbell)', 'Bench Press (Smith Machine)'];
        r.days[0].exercises[0].altText = altText;
      });
    expect(withAlts('Alternativa: {1} · última opción: {2}')).toEqual([]);
    for (const bad of ['Alternativa: {1}', '{2} {1}', '{1} {1} {2}', 'Sin placeholders']) {
      expect(withAlts(bad)).toEqual([
        'days[0].exercises[0].altText: must be a string containing {1}, {2} once each, in order',
      ]);
    }
  });

  it('rejects raw HTML tags in any string', () => {
    expect(check((r) => (r.rules.sections[0].paragraphs[0] = 'a <b>x</b>'))).toEqual([
      'rules.sections[0].paragraphs[0]: raw HTML is not allowed (use **bold** / *italic*)',
    ]);
  });

  it('collects several errors at once', () => {
    const errors = check((r) => {
      r.days[0].exercises[0].hevy = 'Foo';
      r.days[0].exercises[0].rest = 'x';
      r.block.id = 'BAD';
    });
    expect(errors).toHaveLength(3);
  });
});

describe('privacy guard', () => {
  const flagged = (text: string) => check((r) => (r.why[0].detail = text));
  const guardError = 'why[0].detail: looks like an athlete body weight or height; routine files must not contain them';

  it('flags body weight next to an athlete name, in both orders', () => {
    expect(flagged('Cesar (90 kg, fuerza)')).toEqual([guardError]);
    expect(flagged('Mau pesa 75 kg')).toEqual([guardError]);
    expect(flagged('el peso de 75kg es de clau')).toEqual([guardError]);
  });

  it('flags heights', () => {
    expect(flagged('mide 1.80 m')).toEqual([guardError]);
    expect(flagged('mide 1,65 m')).toEqual([guardError]);
    expect(flagged('mide 172 cm')).toEqual([guardError]);
  });

  it('flags the string wherever it is, including loads and rules', () => {
    expect(check((r) => (r.days[0].exercises[0].loads.cesar = { kind: 'text', primary: 'Cesar (90 kg)' }))).toEqual([
      'days[0].exercises[0].loads.cesar.primary: looks like an athlete body weight or height; routine files must not contain them',
    ]);
  });

  it('does not flag legitimate load text', () => {
    for (const ok of [
      '84–93 kg',
      '2:1 · 60–70 lb',
      '1:1 · 36–45 kg',
      'Sube 5 lb (2.5 kg) en tren superior',
      'Cesar: baja 10% si llegó sin dormir',
      'Mau: asistencia de −40 lb',
      'Cesar sube 10 lb',
      '2.5 m de cuerda',
      'Disco 45 lb',
    ]) {
      expect(flagged(ok), ok).toEqual([]);
    }
  });

  it('exposes its patterns', () => {
    expect(PRIVACY_PATTERNS.length).toBeGreaterThan(0);
  });
});
