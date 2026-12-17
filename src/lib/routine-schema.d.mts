export const SCHEMA_VERSION: 1;
export const ATHLETE_IDS: readonly ['cesar', 'mau', 'clau'];
export const DAY_IDS: readonly ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
export const KG_PER_LB: number;
export const KG_TOLERANCE: number;
export const PRIVACY_PATTERNS: RegExp[];

/** Validates a parsed routine.json (schema v1) against the exercise catalog names. Returns errors with JSON paths; [] = valid. */
export function validateRoutine(data: unknown, catalogNames: Iterable<string>): string[];
