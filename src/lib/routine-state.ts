// Pure logic for the routine page (no DOM). Storage formats are byte-compatible with legacy/index.html.

export const DAY_IDS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'] as const;
export type DayId = (typeof DAY_IDS)[number];

/** Athlete ids the app knows (CSS colors and load filters exist for these). The page passes the ones present in routine.json. */
export const ATHLETE_IDS = ['cesar', 'mau', 'clau'] as const;
export const FOCUS_VALUES = ['todos', ...ATHLETE_IDS] as const;
export type Focus = (typeof FOCUS_VALUES)[number];

export const DONE_KEY = 'rutina-hechos';
export const FOCUS_KEY = 'rutina-foco';

export type DoneMap = Record<string, unknown>;
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** The day id of Date#getDay(): Mon..Sat have one, Sunday has none. */
export function todayId(dow: number): DayId | undefined {
  return DAY_IDS[dow - 1];
}

/**
 * The section to show: a candidate (hash) naming a day of the block wins; otherwise today, or else the next
 * upcoming day of the block, wrapping over the week. `blockDays` are the day ids present on the page.
 */
export function resolveDay(candidate: string, dow: number, blockDays: readonly string[]): string {
  if (blockDays.includes(candidate)) return candidate;
  for (let ahead = 0; ahead < 7; ahead++) {
    const id = todayId((dow + ahead) % 7);
    if (id && blockDays.includes(id)) return id;
  }
  return '';
}

/** `allowed` = the athlete ids present on the page; anything else (or 'todos') resolves to 'todos'. */
export function validateFocus(value: unknown, allowed: readonly string[] = ATHLETE_IDS): Focus {
  return value !== 'todos' && allowed.includes(value as string) && (FOCUS_VALUES as readonly unknown[]).includes(value)
    ? (value as Focus)
    : 'todos';
}

/** Key of a done exercise: "<blockId>|<sectionId>|<h3 text>". A new block id makes every old key inert. */
export function doneKey(blockId: string, sectionId: string, name: string): string {
  return `${blockId}|${sectionId}|${name.trim()}`;
}

const blockPrefix = (blockId: string) => `${blockId}|`;

/** Done keys of the current block only; keys of other blocks (or un-namespaced legacy keys) never count. */
export function doneCount(done: DoneMap, blockId: string): number {
  return Object.keys(done).filter((k) => k.startsWith(blockPrefix(blockId)) && done[k]).length;
}

/** The map without the current block's keys; other keys are kept untouched (never migrated, never deleted). */
export function withoutBlock(done: DoneMap, blockId: string): DoneMap {
  return Object.fromEntries(Object.entries(done).filter(([k]) => !k.startsWith(blockPrefix(blockId))));
}

export function isDone(done: DoneMap, key: string): boolean {
  return Boolean(done[key]);
}

export function getStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readDone(storage: StorageLike | null): DoneMap {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(DONE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as DoneMap) : {};
  } catch {
    return {};
  }
}

export function writeDone(storage: StorageLike | null, done: DoneMap): void {
  try {
    storage?.setItem(DONE_KEY, JSON.stringify(done));
  } catch {
    /* storage unavailable */
  }
}

export function readFocus(storage: StorageLike | null, allowed: readonly string[] = ATHLETE_IDS): Focus {
  try {
    return validateFocus(storage?.getItem(FOCUS_KEY) || 'todos', allowed);
  } catch {
    return 'todos';
  }
}

export function writeFocus(storage: StorageLike | null, who: Focus): void {
  try {
    storage?.setItem(FOCUS_KEY, who);
  } catch {
    /* storage unavailable */
  }
}
