// Typed access to the installed routine and catalog for server-rendered components.
import catalogData from '../data/catalog.json';
import routineData from '../data/routine.json';
import { formatLoad } from './routine-format';
import type { Exercise, Routine } from './routine-types';
import type { Alternative } from './swap';

export const routine = routineData as unknown as Routine;

const imageByName = new Map(catalogData.map((e) => [e.name, e.imageUrl]));

/** Thumbnail of an exercise: always the catalog's image for its catalog name. */
export const exerciseImage = (hevy: string): string => imageByName.get(hevy) ?? '';

/** What a card needs to swap: each alternative with its catalog image ('' when the catalog lacks it) and its loads, if any. */
export const cardAlternatives = (ex: Pick<Exercise, 'alternatives' | 'altLoads'>): Alternative[] =>
  ex.alternatives.map((name) => {
    const loads = ex.altLoads?.[name];
    if (!loads) return [name, exerciseImage(name)];
    return [name, exerciseImage(name), Object.fromEntries(Object.entries(loads).map(([who, load]) => [who, formatLoad(load)]))];
  });
