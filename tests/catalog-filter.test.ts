import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import { buildQuery, filterCatalog, groupCounts, normalize, parseQuery } from '../src/lib/catalog-filter';

const items = [
  { name: 'Bicep Curl (Dumbbell)', muscleGroup: 'Bíceps', equipment: 'Mancuernas', searchTerms: 'curl', imageUrl: 'a' },
  { name: 'Leg Curl', muscleGroup: 'Isquiotibiales / femorales', equipment: 'Máquina', searchTerms: 'hamstring curl', imageUrl: 'b' },
  { name: 'Squat', muscleGroup: 'Cuádriceps', equipment: 'Barra', searchTerms: 'sentadilla', imageUrl: 'c' },
];

describe('normalize', () => {
  it('strips diacritics, lowercases and trims', () => {
    expect(normalize('  BÍceps Cuádriceps ')).toBe('biceps cuadriceps');
  });
});

describe('filterCatalog', () => {
  it('returns everything for empty query and group "all"', () => {
    expect(filterCatalog(items, { query: '', group: 'all' })).toHaveLength(3);
    expect(filterCatalog(items, { query: '   ', group: 'all' })).toHaveLength(3);
  });
  it('matches name, searchTerms and muscleGroup accent/case-insensitively', () => {
    expect(filterCatalog(items, { query: 'SQUAT', group: 'all' }).map((i) => i.name)).toEqual(['Squat']);
    expect(filterCatalog(items, { query: 'sentadilla', group: 'all' })).toHaveLength(1);
    expect(filterCatalog(items, { query: 'biceps', group: 'all' }).map((i) => i.name)).toEqual(['Bicep Curl (Dumbbell)']);
    expect(filterCatalog(items, { query: 'cuadriceps', group: 'all' })).toHaveLength(1);
  });
  it('requires every token to match', () => {
    expect(filterCatalog(items, { query: 'curl femoral', group: 'all' }).map((i) => i.name)).toEqual(['Leg Curl']);
    expect(filterCatalog(items, { query: 'curl zzz', group: 'all' })).toEqual([]);
  });
  it('combines query and exact group', () => {
    expect(filterCatalog(items, { query: 'curl', group: 'Bíceps' })).toHaveLength(1);
    expect(filterCatalog(items, { query: 'squat', group: 'Bíceps' })).toEqual([]);
  });
});

describe('groupCounts', () => {
  it('puts Todos first then groups sorted with es collation', () => {
    expect(groupCounts(items)).toEqual([
      { group: 'all', label: 'Todos', count: 3 },
      { group: 'Bíceps', label: 'Bíceps', count: 1 },
      { group: 'Cuádriceps', label: 'Cuádriceps', count: 1 },
      { group: 'Isquiotibiales / femorales', label: 'Isquiotibiales / femorales', count: 1 },
    ]);
  });
});

describe('parseQuery / buildQuery', () => {
  const groups = ['Bíceps', 'Pecho'];
  it('parses q and g', () => {
    expect(parseQuery('?q=curl&g=B%C3%ADceps', groups)).toEqual({ query: 'curl', group: 'Bíceps' });
  });
  it('unknown group falls back to all; missing values default', () => {
    expect(parseQuery('?g=Nope', groups)).toEqual({ query: '', group: 'all' });
    expect(parseQuery('', groups)).toEqual({ query: '', group: 'all' });
  });
  it('builds an empty string for the default state and a query otherwise', () => {
    expect(buildQuery({ query: '', group: 'all' })).toBe('');
    expect(buildQuery({ query: '  ', group: 'all' })).toBe('');
    expect(buildQuery({ query: 'curl', group: 'all' })).toBe('?q=curl');
    expect(buildQuery({ query: 'a b', group: 'Bíceps' })).toBe('?q=a+b&g=B%C3%ADceps');
  });
  it('round-trips', () => {
    const s = { query: 'press banca', group: 'Pecho' };
    expect(parseQuery(buildQuery(s), groups)).toEqual(s);
  });
});

describe('real catalog', () => {
  it('"bicep" without accent finds Bíceps-group items', () => {
    const res = filterCatalog(catalog, { query: 'bicep', group: 'all' });
    expect(res.length).toBeGreaterThanOrEqual(27);
    expect(res.filter((i) => i.muscleGroup === 'Bíceps')).toHaveLength(27);
    expect(filterCatalog(catalog, { query: 'BÍCEPS', group: 'all' })).toEqual(res.filter((i) => normalize(i.name + i.searchTerms + i.muscleGroup).includes('biceps')));
  });
  it('"curl femoral" finds only hamstring-group curls', () => {
    const res = filterCatalog(catalog, { query: 'curl femoral', group: 'all' });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((i) => i.muscleGroup === 'Isquiotibiales / femorales')).toBe(true);
  });
  it('group counts sum to total', () => {
    const [all, ...rest] = groupCounts(catalog);
    expect(all).toEqual({ group: 'all', label: 'Todos', count: 156 });
    expect(rest.reduce((n, g) => n + g.count, 0)).toBe(156);
  });
});
