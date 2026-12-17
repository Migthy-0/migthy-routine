export interface CatalogItem {
  name: string;
  muscleGroup: string;
  equipment: string;
  searchTerms: string;
  imageUrl: string;
}

export interface CatalogState {
  query: string;
  group: string;
}

export interface GroupCount {
  group: string;
  label: string;
  count: number;
}

export const ALL = 'all';

/** Lowercase, trimmed, diacritics stripped. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();
}

/** Every whitespace-separated token must appear in name + searchTerms + muscleGroup. */
export function filterCatalog<T extends CatalogItem>(items: readonly T[], { query, group }: CatalogState): T[] {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (group !== ALL && item.muscleGroup !== group) return false;
    if (!tokens.length) return true;
    const haystack = normalize(`${item.name} ${item.searchTerms} ${item.muscleGroup}`);
    return tokens.every((t) => haystack.includes(t));
  });
}

export function groupCounts(items: readonly CatalogItem[]): GroupCount[] {
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i.muscleGroup, (counts.get(i.muscleGroup) ?? 0) + 1);
  const groups = [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([group, count]) => ({ group, label: group, count }));
  return [{ group: ALL, label: 'Todos', count: items.length }, ...groups];
}

export function parseQuery(search: string, groups: readonly string[]): CatalogState {
  const params = new URLSearchParams(search);
  const g = params.get('g') ?? ALL;
  return { query: params.get('q') ?? '', group: groups.includes(g) ? g : ALL };
}

export function buildQuery({ query, group }: CatalogState): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (group !== ALL) params.set('g', group);
  const s = params.toString();
  return s ? `?${s}` : '';
}
