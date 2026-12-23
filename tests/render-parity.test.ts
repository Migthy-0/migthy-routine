// S6: the structured data renders exactly the visible texts of the legacy page (golden = old valHtml/altHtml/nav/meta).
import { describe, expect, it } from 'vitest';
import golden from './fixtures/legacy-visible.json';
import december from './fixtures/routine-2026-12-recomp.json';
import { altParts, formatLoad, imageAlt, navLabelText, restLabel } from '../src/lib/routine-format';
import type { Routine, RuleSection } from '../src/lib/routine-types';
import { exerciseImage } from '../src/lib/routine';

// The legacy page is the December block, so parity is checked on its frozen copy, not on the installed one.
const routine = december as unknown as Routine;

/** The golden stores " KG" for " kg" so no "<number> kg" text is committed. */
const kg = (s: string) => s.replaceAll(' KG', ' kg');
/** The legacy markup of the rules: h3 + p / ul per section, **bold** and *italic*. */
const inline = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const rulesAsLegacyHtml = (sections: RuleSection[]) =>
  sections
    .map(
      (s) =>
        `<h3>${inline(s.heading)}</h3>` +
        (s.paragraphs ?? []).map((p) => `<p>${inline(p)}</p>`).join('') +
        (s.bullets ? `<ul>${s.bullets.map((b) => `<li>${inline(b)}</li>`).join('')}</ul>` : ''),
    )
    .join('');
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

  // No longer rendered; routine.json keeps them for the skill contract, so their content is still pinned.
  it('why and rules data keep the legacy content', () => {
    expect(routine.why).toEqual(golden.why);
    expect(rulesAsLegacyHtml(routine.rules.sections)).toBe(kg(golden.rulesHtml));
  });
});
