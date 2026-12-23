import { describe, expect, it } from 'vitest';
import {
  DAY_IDS,
  DONE_KEY,
  FOCUS_KEY,
  doneCount,
  doneKey,
  readDone,
  readFocus,
  resolveDay,
  todayId,
  validateFocus,
  withoutBlock,
  writeDone,
  writeFocus,
  type StorageLike,
} from '../src/lib/routine-state';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

const throwing: StorageLike = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

describe('P1 day router logic', () => {
  it('maps Mon..Sat to their section id', () => {
    expect([1, 2, 3, 4, 5, 6].map(todayId)).toEqual(['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']);
  });
  it('has no today on Sunday (0) or 7', () => {
    expect(todayId(0)).toBeUndefined();
    expect(todayId(7)).toBeUndefined();
  });
  it('keeps a hash naming a day of the block', () => {
    expect(resolveDay('jueves', 1, DAY_IDS)).toBe('jueves');
  });
  it('resolves an invalid or empty hash to today', () => {
    expect(resolveDay('nope', 2, DAY_IDS)).toBe('martes');
    expect(resolveDay('', 2, DAY_IDS)).toBe('martes');
    expect(resolveDay('domingo', 1, DAY_IDS)).toBe('lunes');
  });
  it('resolves a day the block lacks to its next upcoming day, wrapping over the week', () => {
    const days = ['lunes', 'martes', 'viernes'];
    expect(resolveDay('', 3, days)).toBe('viernes');
    expect(resolveDay('jueves', 6, days)).toBe('lunes');
    expect(resolveDay('', 0, days)).toBe('lunes');
  });
});

describe('P2 done storage', () => {
  it('builds keys as "<blockId>|<sectionId>|<h3 text>" trimming the name (S7)', () => {
    expect(doneKey('2026-12-recomp', 'lunes', '  Press de banca con barra \n')).toBe(
      '2026-12-recomp|lunes|Press de banca con barra',
    );
  });
  it('a different block id gives a different key for the same exercise', () => {
    expect(doneKey('2027-01-fuerza', 'lunes', 'A')).not.toBe(doneKey('2026-12-recomp', 'lunes', 'A'));
  });
  it('counts only the current block keys; un-namespaced and other-block keys are ignored', () => {
    const done = { 'lunes|A': true, '2027-01-fuerza|lunes|A': true, '2026-12-recomp|lunes|A': true, '2026-12-recomp|lunes|B': false };
    expect(doneCount(done, '2026-12-recomp')).toBe(1);
    expect(doneCount({ 'lunes|A': true }, '2026-12-recomp')).toBe(0);
    // a block id that is a prefix of another does not capture its keys
    expect(doneCount({ '2026-12-recomp-b|lunes|A': true }, '2026-12-recomp')).toBe(0);
  });
  it('withoutBlock drops only the current block keys and keeps every other key untouched', () => {
    const done = { 'lunes|A': true, '2027-01-fuerza|lunes|A': true, '2026-12-recomp|lunes|A': true };
    expect(withoutBlock(done, '2026-12-recomp')).toEqual({ 'lunes|A': true, '2027-01-fuerza|lunes|A': true });
  });
  it('reads an empty map when nothing is stored', () => {
    expect(readDone(memoryStorage())).toEqual({});
  });
  it('reads the legacy flat map', () => {
    const s = memoryStorage({ [DONE_KEY]: '{"b|lunes|A":true,"b|martes|B":true}' });
    expect(readDone(s)).toEqual({ 'b|lunes|A': true, 'b|martes|B': true });
  });
  it('corrupt JSON gives an empty map', () => {
    expect(readDone(memoryStorage({ [DONE_KEY]: '{oops' }))).toEqual({});
  });
  it('non-object JSON (null, array, number) gives an empty map', () => {
    for (const raw of ['null', '[1]', '5', '"x"']) {
      expect(readDone(memoryStorage({ [DONE_KEY]: raw }))).toEqual({});
    }
  });
  it('writes byte-compatible JSON under rutina-hechos', () => {
    const s = memoryStorage();
    writeDone(s, { 'b|lunes|A': true });
    expect(s.data[DONE_KEY]).toBe('{"b|lunes|A":true}');
  });
  it('swallows storage errors on read and write; null storage is tolerated', () => {
    expect(readDone(throwing)).toEqual({});
    expect(() => writeDone(throwing, { a: true })).not.toThrow();
    expect(readDone(null)).toEqual({});
    expect(() => writeDone(null, { a: true })).not.toThrow();
  });
});

describe('P3 focus', () => {
  it('accepts the four valid values', () => {
    for (const v of ['todos', 'cesar', 'mau', 'clau']) expect(validateFocus(v)).toBe(v);
  });
  it('an athlete missing from the page list becomes todos', () => {
    expect(validateFocus('clau', ['cesar', 'mau'])).toBe('todos');
    expect(validateFocus('mau', ['cesar', 'mau'])).toBe('mau');
    expect(readFocus(memoryStorage({ [FOCUS_KEY]: 'clau' }), ['cesar', 'mau'])).toBe('todos');
  });
  it('invalid values become todos', () => {
    for (const v of ['', 'CESAR', 'otro', null, undefined, 3]) expect(validateFocus(v)).toBe('todos');
  });
  it('reads a stored focus, validating it', () => {
    expect(readFocus(memoryStorage({ [FOCUS_KEY]: 'mau' }))).toBe('mau');
    expect(readFocus(memoryStorage({ [FOCUS_KEY]: 'hacker' }))).toBe('todos');
    expect(readFocus(memoryStorage())).toBe('todos');
  });
  it('writes the raw value under rutina-foco', () => {
    const s = memoryStorage();
    writeFocus(s, 'clau');
    expect(s.data[FOCUS_KEY]).toBe('clau');
  });
  it('swallows storage errors', () => {
    expect(readFocus(throwing)).toBe('todos');
    expect(() => writeFocus(throwing, 'mau')).not.toThrow();
  });
});
