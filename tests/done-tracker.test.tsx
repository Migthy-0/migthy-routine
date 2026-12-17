// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DoneTracker from '../src/components/islands/DoneTracker';

const KEY = 'rutina-hechos';
const B = '2026-12-recomp';

function fixture() {
  document.body.innerHTML = `
    <main data-block-id="2026-12-recomp" data-athletes="cesar,mau">
      <section class="day" id="lunes">
        <article class="ex" id="a"><h3>Press de banca</h3><button type="button" class="done-btn" aria-label="Marcar como hecho: Press de banca"><span>✓</span></button></article>
        <article class="ex" id="b"><h3> Fondos </h3><button type="button" class="done-btn" aria-label="Marcar como hecho: Fondos"><span>✓</span></button></article>
      </section>
      <section class="day" id="martes">
        <article class="ex" id="c"><h3>Remo</h3><button type="button" class="done-btn" aria-label="Marcar como hecho: Remo"><span>✓</span></button></article>
      </section>
    </main>
    <div id="root"></div>`;
  return render(<DoneTracker />, { container: document.getElementById('root')! });
}

const card = (id: string) => document.getElementById(id) as HTMLElement;
const resetBtn = () => screen.getByText('Mostrar todos los ejercicios', { selector: 'button' });
const toast = () => screen.getByRole('status', { hidden: true });

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('DoneTracker island (P2)', () => {
  it('starts with nothing hidden, reset button and toast hidden', () => {
    fixture();
    expect(card('a').hidden).toBe(false);
    expect(resetBtn().hidden).toBe(true);
    expect(toast().hidden).toBe(true);
    expect(toast().getAttribute('role')).toBe('status');
  });

  it('marking done hides the card, shows the toast, shows reset and stores the block-namespaced key', () => {
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    expect(card('a').hidden).toBe(true);
    expect(card('b').hidden).toBe(false);
    expect(toast().hidden).toBe(false);
    expect(toast().textContent).toBe('Ejercicio ocultoDeshacer');
    expect(resetBtn().hidden).toBe(false);
    expect(localStorage.getItem(KEY)).toBe(`{"${B}|lunes|Press de banca":true}`);
  });

  it('keys use the block id, the section id and the trimmed h3 text', () => {
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Fondos'));
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Remo'));
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ [`${B}|lunes|Fondos`]: true, [`${B}|martes|Remo`]: true });
  });

  it('Deshacer restores the card, hides toast and reset, and removes the key', () => {
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    fireEvent.click(screen.getByText('Deshacer'));
    expect(card('a').hidden).toBe(false);
    expect(toast().hidden).toBe(true);
    expect(resetBtn().hidden).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('{}');
  });

  it('undo only remembers the last exercise', () => {
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Fondos'));
    fireEvent.click(screen.getByText('Deshacer'));
    expect(card('a').hidden).toBe(true);
    expect(card('b').hidden).toBe(false);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ [`${B}|lunes|Press de banca`]: true });
    expect(resetBtn().hidden).toBe(false);
  });

  it('toast auto-hides after 5000 ms, not before, and undo is then forgotten', () => {
    vi.useFakeTimers();
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    act(() => void vi.advanceTimersByTime(4999));
    expect(toast().hidden).toBe(false);
    act(() => void vi.advanceTimersByTime(1));
    expect(toast().hidden).toBe(true);
    expect(card('a').hidden).toBe(true);
  });

  it('restores done cards from storage on load', () => {
    localStorage.setItem(KEY, `{"${B}|martes|Remo":true}`);
    fixture();
    expect(card('c').hidden).toBe(true);
    expect(card('a').hidden).toBe(false);
    expect(resetBtn().hidden).toBe(false);
  });

  it('ignores un-namespaced and other-block keys: nothing hidden, reset hidden (S7)', () => {
    localStorage.setItem(KEY, JSON.stringify({ 'martes|Remo': true, '2027-01-fuerza|martes|Remo': true }));
    fixture();
    expect(card('c').hidden).toBe(false);
    expect(resetBtn().hidden).toBe(true);
  });

  it('keeps foreign keys in storage when marking done and when resetting', () => {
    const foreign = { 'martes|Remo': true, '2027-01-fuerza|lunes|Fondos': true };
    localStorage.setItem(KEY, JSON.stringify(foreign));
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Remo'));
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ ...foreign, [`${B}|martes|Remo`]: true });
    fireEvent.click(resetBtn());
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(foreign);
    expect(card('c').hidden).toBe(false);
  });

  it('corrupt stored JSON is treated as empty', () => {
    localStorage.setItem(KEY, '{oops');
    fixture();
    expect(card('a').hidden).toBe(false);
    expect(resetBtn().hidden).toBe(true);
  });

  it('reset clears the map, shows all cards and hides toast and itself', () => {
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Remo'));
    fireEvent.click(resetBtn());
    expect(card('a').hidden).toBe(false);
    expect(card('c').hidden).toBe(false);
    expect(toast().hidden).toBe(true);
    expect(resetBtn().hidden).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('{}');
  });

  it('keeps working when storage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    fixture();
    fireEvent.click(screen.getByLabelText('Marcar como hecho: Press de banca'));
    expect(card('a').hidden).toBe(true);
    expect(toast().hidden).toBe(false);
    spy.mockRestore();
  });
});
