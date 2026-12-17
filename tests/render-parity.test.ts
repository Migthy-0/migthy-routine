// S6: the structured data renders exactly the visible texts of the legacy page (golden = old valHtml/altHtml/nav/meta).
import { describe, expect, it } from 'vitest';
import golden from './fixtures/legacy-visible.json';
import { altParts, formatLoad, imageAlt, navLabelText, restLabel, rulesSectionsHtml } from '../src/lib/routine-format';
import { exerciseImage, routine } from '../src/lib/routine';

/** The golden stores " KG" for " kg" so no "<number> kg" text is committed. */
const kg = (s: string) => s.replaceAll(' KG', ' kg');
const altText = (ex: (typeof routine.days)[number]['exercises'][number]) =>
  altParts(ex)
    .map((p) => ('code' in p ? p.code : p.text))
    .join('');

describe('render parity with the legacy page (S6)', () => {
  it('still has 6 sections and 36 cards', () => {
    expect(routine.days).toHaveLength(6);
    expect(golden.days).toHaveLength(6);
    expect(routine.days.flatMap((d) => d.exercises)).toHaveLength(36);
  });

  it('day heads and nav render the legacy texts', () => {
    routine.days.forEach((d, i) => {
      const g = golden.days[i];
      expect({ id: d.id, num: d.badge, title: d.title, sub: d.subtitle }).toEqual({ id: g.id, num: g.num, title: g.title, sub: g.sub });
      expect({ href: `#${d.id}`, short: d.navShort, label: navLabelText(d.navLabel) }).toEqual(golden.nav[i]);
    });
  });

  it('every exercise renders the legacy name, hevy, alternatives, tags, image and loads', () => {
    routine.days.forEach((d, i) => {
      d.exercises.forEach((ex, j) => {
        const g = golden.days[i].exercises[j];
        const at = `${d.id} #${j + 1} ${ex.name}`;
        expect({ at, num: String(j + 1), name: ex.name, hevy: ex.hevy }).toEqual({ at, num: g.num, name: g.name, hevy: g.hevy });
        expect(exerciseImage(ex.hevy), at).toBe(g.image);
        expect(imageAlt(ex.hevy), at).toBe(g.imageAlt);
        expect(altText(ex), at).toBe(g.alt);
        expect(ex.alternatives, at).toEqual(g.altCodes);
        expect([ex.tier, ex.sets, restLabel(ex.rest)], at).toEqual([g.tier, g.sets, g.rest]);
        const loads = routine.athletes
          .filter((a) => ex.loads[a.id])
          .map((a) => {
            const t = formatLoad(ex.loads[a.id]!);
            return { who: a.name, primary: t.primary, secondary: t.secondary };
          });
        expect(loads, at).toEqual(g.loads.map((l) => ({ who: l.who, primary: kg(l.primary), secondary: kg(l.secondary) })));
      });
    });
  });

  it('cable styling only changes for the cable loads of the weekdays (documented)', () => {
    // Legacy flagged only the weekday cable loads; the saturday cable loads (with a note) were not flagged.
    let changed = 0;
    routine.days.forEach((d, i) =>
      d.exercises.forEach((ex, j) =>
        routine.athletes
          .filter((a) => ex.loads[a.id])
          .forEach((a, k) => {
            if (formatLoad(ex.loads[a.id]!).cable !== golden.days[i].exercises[j].loads[k].cable) changed++;
          }),
      ),
    );
    expect(changed).toBe(2);
  });

  it('why dialog and rules dialog render the legacy content', () => {
    expect(routine.why).toEqual(golden.why);
    expect(rulesSectionsHtml(routine.rules.sections)).toBe(kg(golden.rulesHtml));
  });

  it('the rules renderer escapes HTML and only turns **bold** and *italic* into tags', () => {
    expect(rulesSectionsHtml([{ heading: 'A & B', paragraphs: ['x <script>alert(1)</script> **b** *i*'] }])).toBe(
      '<h3>A &amp; B</h3><p>x &lt;script&gt;alert(1)&lt;/script&gt; <strong>b</strong> <em>i</em></p>',
    );
  });
});
