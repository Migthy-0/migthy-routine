import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import routine from '../src/data/routine.json';
import { headerVersion } from '../src/lib/routine';
import { versionLabel } from '../src/lib/version-label';

describe('header version label', () => {
  const months = [
    ['ene', 'enero'], ['feb', 'febrero'], ['mar', 'marzo'], ['abr', 'abril'],
    ['may', 'mayo'], ['jun', 'junio'], ['jul', 'julio'], ['ago', 'agosto'],
    ['sep', 'septiembre'], ['oct', 'octubre'], ['nov', 'noviembre'], ['dic', 'diciembre'],
  ];

  it('takes the month and year from the block id, in Spanish', () => {
    months.forEach(([short, long], i) => {
      for (const year of ['2026', '2031']) {
        const id = `${year}-${String(i + 1).padStart(2, '0')}-recomp`;
        expect(versionLabel('1.3.0', id)).toEqual({
          version: 'v1.3.0',
          month: `${short} ${year}`,
          spoken: `Versión 1.3.0, rutina de ${long} de ${year}`,
        });
      }
    });
  });

  it('shows the package.json version and the installed block month', () => {
    expect(headerVersion).toEqual(versionLabel(pkg.version, routine.block.id));
    expect(headerVersion.version).toBe(`v${pkg.version}`);
  });
});
