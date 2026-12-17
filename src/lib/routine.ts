// Typed access to the installed routine and catalog for server-rendered components.
import catalogData from '../data/catalog.json';
import routineData from '../data/routine.json';
import type { Routine } from './routine-types';

export const routine = routineData as unknown as Routine;

const imageByName = new Map(catalogData.map((e) => [e.name, e.imageUrl]));

/** Thumbnail of an exercise: always the catalog's image for its catalog name. */
export const exerciseImage = (hevy: string): string => imageByName.get(hevy) ?? '';
