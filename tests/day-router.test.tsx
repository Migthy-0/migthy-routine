// @vitest-environment jsdom
// The visible day on load and navigation, checked through the two real callers: boot() and the DayRouter island.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DayRouter from '../src/components/islands/DayRouter';
import { boot } from '../src/lib/boot';

const FULL = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const THREE = ['lunes', 'martes', 'viernes'];
const WEEK = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** `dow` as Date#getDay(); 2026-12-06 is a Sunday. */
function page(days: string[], dow: number, hash = '') {
  vi.setSystemTime(new Date(2026, 11, 6 + dow, 12));
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname);
  document.body.innerHTML = `
    <nav class="days">${days.map((d) => `<a href="#${d}">${d}</a>`).join('')}</nav>
    <main data-block-id="b" data-athletes="cesar">${days.map((d) => `<section class="day" id="${d}"></section>`).join('')}</main>`;
}

const visible = () => [...document.querySelectorAll<HTMLElement>('main > section')].filter((s) => !s.hidden).map((s) => s.id);
const marked = (cls: string) => [...document.querySelectorAll(`nav.days a.${cls}`)].map((a) => a.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  window.scrollTo = () => {};
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

// Expected section for dow 0 (Sunday) .. 6 (Saturday), and the day that gets the "today" mark.
const BLOCKS: Array<[string, string[], string[]]> = [
  ['Mon/Tue/Fri block', THREE, ['lunes', 'lunes', 'martes', 'viernes', 'viernes', 'viernes', 'lunes']],
  ['one-day block', ['miercoles'], Array(7).fill('miercoles')],
  ['full block', FULL, ['lunes', ...FULL]],
];

describe.each(BLOCKS)('%s', (_name, days, expected) => {
  it.each(WEEK.map((name, dow) => ({ name, dow })))('without a hash on $name shows one section', ({ dow }) => {
    const today = days.filter((d) => d === FULL[dow - 1]);

    page(days, dow);
    boot();
    expect(visible()).toEqual([expected[dow]]);

    page(days, dow);
    render(<DayRouter />);
    expect(visible()).toEqual([expected[dow]]);
    expect(marked('is-active')).toEqual([expected[dow]]);
    expect(marked('is-today')).toEqual(today);
  });
});

describe('hash on a Mon/Tue/Fri block', () => {
  it.each([
    ['a day of the block wins over today', 'lunes', 'lunes'],
    ['unknown hash', 'nope', 'viernes'],
    ['a day the block does not have', 'sabado', 'viernes'],
  ])('%s', (_name, hash, expected) => {
    page(THREE, 3, hash);
    boot();
    expect(visible()).toEqual([expected]);

    page(THREE, 3, hash);
    render(<DayRouter />);
    expect(visible()).toEqual([expected]);
  });

  it('keeps one section visible through hash changes and clicks', () => {
    page(THREE, 2);
    render(<DayRouter />);
    fireEvent.click(document.querySelector('a[href="#viernes"]')!);
    expect(visible()).toEqual(['viernes']);
    expect(location.hash).toBe('#viernes');
    expect(marked('is-today')).toEqual(['martes']);

    history.replaceState(null, '', '#jueves');
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(visible()).toEqual(['martes']);
  });
});
