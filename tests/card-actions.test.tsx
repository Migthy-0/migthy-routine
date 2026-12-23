// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CardSwap from '../src/components/islands/CardSwap';
import DialogManager from '../src/components/islands/DialogManager';
import DoneTracker from '../src/components/islands/DoneTracker';
import { cardAlternatives, routine } from '../src/lib/routine';
import { applyFocus } from '../src/lib/dom';
import type { Load } from '../src/lib/routine-types';
import { nextStep } from '../src/lib/swap';

const B = '2026-12-recomp';
const LOADS = '<div class="load" data-who="cesar"><span class="who">Cesar</span><span class="val">135–155 lb<em>61–70 kg</em></span></div>';

function card(id: string, title: string, hevy: string, alts: Array<[string, string]>) {
  return `<article class="ex" id="${id}" data-alts='${JSON.stringify(alts)}'>
    <div class="c-head"><span class="ex-num">1</span><h3>${title}</h3></div>
    <div class="c-mid">
      <button type="button" class="img-btn" data-name="${hevy}" aria-label="Ampliar imagen de ${hevy}" aria-haspopup="dialog"><img class="ex-img" src="https://img.test/${id}.jpg" alt="Ejemplo de ${hevy}"></button>
      <div class="c-info"><code class="hevy">${hevy}</code><div class="tags"><span class="tag">4 × 8</span></div></div>
    </div>
    <div class="loads">${LOADS}</div>
    <div class="c-alt"><button type="button" class="swap-btn" aria-label="Cambiar a la alternativa ${alts[0][0]}"><svg></svg></button><p class="alt"><span>Alternativa: <code>${alts[0][0]}</code></span></p></div>
    <button type="button" class="done-btn" aria-label="Marcar como hecho: ${title}"></button>
  </article>`;
}

let reducedMotion = true;

function fixture(extra = '') {
  document.body.innerHTML = `
    <nav class="days"><a href="#martes">Mar</a></nav>
    <div class="who-filter"><button type="button" data-who="cesar">Cesar</button></div>
    <main data-block-id="${B}" data-athletes="cesar">
      <section class="day" id="lunes">
        ${card('one', 'Press de banca', 'Bench Press (Barbell)', [['Bench Press (Dumbbell)', 'https://img.test/db.jpg']])}
        ${card('many', 'Hip thrust', 'Hip Thrust (Barbell)', [
          ['Hip Thrust (Dumbbell)', 'https://img.test/htd.jpg'],
          ['Not In Catalog', ''],
          ['Hip Thrust (Smith Machine)', 'https://img.test/hts.jpg'],
        ])}
        ${extra}
      </section>
    </main>
    <dialog id="img-dialog"><button type="button" class="dialog-close" aria-label="Cerrar"></button><h2></h2><code></code><img alt=""></dialog>
    <p id="swap-live" aria-live="polite"></p>
    <div id="root"></div>`;
  return render(
    <>
      <CardSwap />
      <DialogManager />
      <DoneTracker />
    </>,
    { container: document.getElementById('root')! },
  );
}

const el = (id: string) => document.getElementById(id) as HTMLElement;
const q = (id: string, sel: string) => el(id).querySelector(sel) as HTMLElement;
const title = (id: string) => q(id, 'h3').textContent;
const tap = (id: string) => fireEvent.click(q(id, '.swap-btn'));
const live = () => el('swap-live').textContent;
const fx = () => document.querySelector('canvas.fx');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const dialog = () => el('img-dialog') as HTMLDialogElement;

beforeEach(() => {
  localStorage.clear();
  reducedMotion = true;
  window.matchMedia = ((query: string) => ({ matches: reducedMotion && query.includes('reduce') })) as typeof window.matchMedia;
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.documentElement.className = '';
});

describe('card alternatives from data (S4)', () => {
  it('lists every alternative of every exercise with its catalog image', () => {
    for (const ex of routine.days.flatMap((d) => d.exercises)) {
      expect(cardAlternatives(ex).map(([name]) => name)).toEqual(ex.alternatives);
      for (const [, image] of cardAlternatives(ex)) expect(image).toMatch(/^https:/);
    }
  });

  it('gives an empty image to a name the catalog does not have', () => {
    expect(cardAlternatives({ alternatives: ['Nope'] })).toEqual([['Nope', '']]);
  });

  it('cycles through every step and back to the original', () => {
    expect([0, 1].map((s) => nextStep(s, 1))).toEqual([1, 0]);
    expect([0, 1, 2, 3].map((s) => nextStep(s, 3))).toEqual([1, 2, 3, 0]);
  });
});

describe('swap without motion (S4)', () => {
  it('one alternative: shows it with the original loads labelled as reference, then restores the original', () => {
    fixture();
    const before = el('one').innerHTML;
    tap('one');
    expect(fx()).toBeNull();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    expect(q('one', '.instead').textContent).toBe('En lugar de Press de banca');
    expect(el('one').querySelector('code.hevy')).toBeNull();
    expect(q('one', '.img-btn img').getAttribute('src')).toBe('https://img.test/db.jpg');
    expect(q('one', '.img-btn').getAttribute('aria-label')).toBe('Ampliar imagen de Bench Press (Dumbbell)');
    expect(q('one', '.loads').classList.contains('ref')).toBe(true);
    expect(q('one', '.ref-note').textContent).toBe('Solo referencia: cargas de Press de banca (original), no de esta alternativa.');
    expect(q('one', '.load .val').textContent).toBe('135–155 lb61–70 kg');
    expect(q('one', 'p.alt').textContent).toBe('Volver al original: Bench Press (Barbell)');
    expect(q('one', '.swap-btn').getAttribute('aria-label')).toBe('Volver al ejercicio original Bench Press (Barbell)');
    expect(q('one', '.done-btn').getAttribute('aria-label')).toBe('Marcar como hecho: Bench Press (Dumbbell)');
    expect(live()).toBe('Cambiado a Bench Press (Dumbbell), alternativa de Press de banca.');
    expect(document.activeElement).toBe(q('one', '.swap-btn'));
    tap('one');
    expect(el('one').innerHTML).toBe(before);
    expect(live()).toBe('De vuelta al ejercicio original: Press de banca.');
  });

  it('several alternatives, one without image: walks them in order and returns to the original', () => {
    fixture();
    const before = el('many').innerHTML;
    tap('many');
    expect(title('many')).toBe('Hip Thrust (Dumbbell)');
    expect(q('many', 'p.alt').textContent).toBe('Siguiente: Not In Catalog');
    expect(q('many', '.swap-btn').getAttribute('aria-label')).toBe('Cambiar a la alternativa Not In Catalog');
    tap('many');
    expect(title('many')).toBe('Not In Catalog');
    expect(el('many').querySelector('.img-btn')).toBeNull();
    expect(q('many', '.no-img').textContent).toBe('Sin imagen');
    expect(q('many', '.no-img').getAttribute('aria-label')).toBe('Sin imagen de Not In Catalog');
    tap('many');
    expect(title('many')).toBe('Hip Thrust (Smith Machine)');
    expect(q('many', '.img-btn img').getAttribute('src')).toBe('https://img.test/hts.jpg');
    expect(el('many').querySelectorAll('.ref-note')).toHaveLength(1);
    tap('many');
    expect(el('many').innerHTML).toBe(before);
  });

  it('done after a swap stores the original slot, survives a filter change and undo keeps the swap', () => {
    fixture();
    tap('one');
    fireEvent.click(q('one', '.done-btn'));
    expect(el('one').hidden).toBe(true);
    expect(JSON.parse(localStorage.getItem('rutina-hechos')!)).toEqual({ [`${B}|lunes|Press de banca`]: true });
    fireEvent.click(screen.getByText('Cesar', { selector: '.who-filter button' }));
    fireEvent.click(screen.getByText('Deshacer'));
    expect(el('one').hidden).toBe(false);
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    expect(q('one', '.loads').classList.contains('ref')).toBe(true);
  });
});

describe('swap with the effect (S4)', () => {
  beforeEach(() => {
    reducedMotion = false;
    vi.useFakeTimers();
    const gradient = { addColorStop() {} };
    const context = new Proxy({}, { get: () => () => gradient, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  });

  it('runs about 2.3 s: the card swaps mid-way and ends visible and clean', () => {
    fixture();
    tap('one');
    expect(fx()).not.toBeNull();
    expect(el('one').style.opacity).toBe('0');
    expect(title('one')).toBe('Press de banca');
    advance(1200);
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    expect(fx()).not.toBeNull();
    expect(live()).toBe('');
    advance(1200);
    expect(fx()).toBeNull();
    expect(el('one').getAttribute('style')).toBeFalsy();
    expect(live()).toBe('Cambiado a Bench Press (Dumbbell), alternativa de Press de banca.');
  });

  it('ignores a repeated tap, on the same card or another, while the effect runs', () => {
    fixture();
    tap('one');
    tap('one');
    tap('many');
    expect(document.querySelectorAll('canvas.fx')).toHaveLength(1);
    advance(3000);
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    expect(title('many')).toBe('Hip thrust');
  });

  it.each([
    ['day change', () => fireEvent.click(screen.getByText('Mar'))],
    ['filter change', () => fireEvent.click(screen.getByText('Cesar', { selector: '.who-filter button' }))],
    ['hash change', () => fireEvent(window, new HashChangeEvent('hashchange'))],
  ])('%s mid-effect finishes it in the swapped state', (_name, interrupt) => {
    fixture();
    tap('one');
    advance(100);
    interrupt();
    expect(fx()).toBeNull();
    expect(el('one').getAttribute('style')).toBeFalsy();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    advance(3000);
    expect(title('one')).toBe('Bench Press (Dumbbell)');
  });

  it('marking another card done mid-effect finishes it and records that card', () => {
    fixture();
    tap('one');
    fireEvent.click(q('many', '.done-btn'));
    expect(fx()).toBeNull();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    expect(el('many').hidden).toBe(true);
  });

  it('keeps running through a height-only resize (mobile address bar) and ends normally', () => {
    const { innerHeight } = window;
    fixture();
    tap('one');
    advance(500);
    window.innerHeight = innerHeight + 56;
    fireEvent(window, new Event('resize'));
    const canvas = fx() as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    expect(canvas.height).toBe(innerHeight + 56);
    expect(canvas.style.height).toBe(`${innerHeight + 56}px`);
    expect(title('one')).toBe('Press de banca');
    advance(700);
    expect(fx()).not.toBeNull();
    advance(1200);
    expect(fx()).toBeNull();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    window.innerHeight = innerHeight;
  });

  it('finishes at once when the width changes (rotation, window resize)', () => {
    const { innerWidth } = window;
    fixture();
    tap('one');
    advance(500);
    window.innerWidth = innerWidth - 300;
    fireEvent(window, new Event('resize'));
    expect(fx()).toBeNull();
    expect(el('one').getAttribute('style')).toBeFalsy();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
    window.innerWidth = innerWidth;
  });

  it('swaps without the effect under reduced motion', () => {
    reducedMotion = true;
    fixture();
    tap('one');
    expect(fx()).toBeNull();
    expect(title('one')).toBe('Bench Press (Dumbbell)');
  });
});

describe('loads of the alternatives', () => {
  const range = (lb: [number, number], kg: [number, number], note?: string): Load => ({ kind: 'range', lb, kg, note });
  const alts = cardAlternatives({
    alternatives: ['Hack Squat', 'Lat Pulldown (Cable)', 'Crunch', 'Landmine Row'],
    altLoads: {
      'Hack Squat': { cesar: range([180, 220], [82, 100], 'solo <discos>'), mau: range([120, 150], [54, 68]) },
      'Lat Pulldown (Cable)': {
        cesar: { kind: 'cable', lb21: [130, 150], kg11: [59, 68] },
        mau: { kind: 'cable', lb21: [95, 115], kg11: [43, 52] },
      },
      Crunch: { cesar: { kind: 'text', primary: 'Peso corporal' }, mau: { kind: 'text', primary: 'Peso corporal' } },
    },
  });
  const rows = ['cesar', 'mau']
    .map((id) => `<div class="load" data-who="${id}"><span class="who">${id}</span><span class="val font-semibold">original ${id}</span></div>`)
    .join('');
  const own = () => {
    fixture(card('own', 'Sentadilla', 'Full Squat', alts.map(([n]) => [n, ''])).replace(LOADS, rows));
    el('own').dataset.alts = JSON.stringify(alts);
  };
  const vals = () => [...el('own').querySelectorAll('.load .val')].map((v) => v.textContent);
  const classes = () => q('own', '.load .val').className;
  const noNotice = () => {
    expect(el('own').querySelector('.ref-note')).toBeNull();
    expect(q('own', '.loads').classList.contains('ref')).toBe(false);
  };

  it('shows each alternative with its own loads, the notice only without them, and restores the original', () => {
    own();
    const before = el('own').innerHTML;
    tap('own');
    expect(vals()).toEqual(['180–220 lb82–100 kg · solo <discos>', '120–150 lb54–68 kg']);
    expect(classes()).toBe('val font-semibold');
    noNotice();
    tap('own');
    expect(vals()).toEqual(['2:1 · 130–150 lb1:1 · 59–68 kg', '2:1 · 95–115 lb1:1 · 43–52 kg']);
    expect(classes()).toBe('val cable font-medium');
    noNotice();
    tap('own');
    expect(vals()).toEqual(['Peso corporal', 'Peso corporal']);
    expect(classes()).toBe('val font-semibold');
    noNotice();
    tap('own');
    expect(vals()).toEqual(['original cesar', 'original mau']);
    expect(q('own', '.ref-note').textContent).toBe('Solo referencia: cargas de Sentadilla (original), no de esta alternativa.');
    expect(q('own', '.loads').classList.contains('ref')).toBe(true);
    tap('own');
    expect(el('own').innerHTML).toBe(before);
  });

  it('the athlete filter applies to a swapped card', () => {
    own();
    tap('own');
    applyFocus('cesar');
    const shown = [...el('own').querySelectorAll('.load')].filter(
      (l) => !l.matches('body[data-focus="cesar"] .load:not([data-who="cesar"])'),
    );
    expect(shown.map((l) => l.querySelector('.val')!.textContent)).toEqual(['180–220 lb82–100 kg · solo <discos>']);
  });
});

describe('image dialog and missing images (S3)', () => {
  it('opens on the card image with the exercise, closes with the button and returns focus', () => {
    fixture();
    const opener = q('one', '.img-btn');
    fireEvent.click(opener.querySelector('img')!);
    expect(dialog().open).toBe(true);
    expect(dialog().querySelector('h2')!.textContent).toBe('Press de banca');
    expect(dialog().querySelector('code')!.textContent).toBe('Bench Press (Barbell)');
    expect(dialog().querySelector('img')!.getAttribute('src')).toBe('https://img.test/one.jpg');
    expect(dialog().querySelector('img')!.alt).toBe('Ejemplo de Bench Press (Barbell)');
    expect(document.documentElement.classList.contains('modal-open')).toBe(true);
    fireEvent.click(screen.getByLabelText('Cerrar'));
    expect(dialog().open).toBe(false);
    expect(document.documentElement.classList.contains('modal-open')).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('closes on a backdrop tap but not on a tap inside', () => {
    fixture();
    fireEvent.click(q('one', '.img-btn'));
    fireEvent.click(dialog().querySelector('h2')!);
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
  });

  it('replaces an image that fails to load with "Sin imagen", originals and alternatives', () => {
    fixture();
    fireEvent.error(q('one', '.img-btn img'));
    expect(el('one').querySelector('.img-btn')).toBeNull();
    expect(q('one', '.no-img').getAttribute('aria-label')).toBe('Sin imagen de Bench Press (Barbell)');
    tap('many');
    fireEvent.error(q('many', '.img-btn img'));
    expect(q('many', '.no-img').textContent).toBe('Sin imagen');
  });

  it('also replaces an image that had already failed before hydration', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    fixture();
    expect(document.querySelectorAll('main .img-btn')).toHaveLength(0);
    expect(document.querySelectorAll('main .no-img')).toHaveLength(2);
  });
});

describe('removed buttons and dialogs (S2)', () => {
  const source = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

  it('the routine page has no why, rules or catalog buttons and no text dialogs', () => {
    const page = source('components/Header.astro') + source('pages/index.astro');
    expect(page).not.toMatch(/whyTitle|routine\.why|routine\.rules|por-que|reglas|why-open|href="\/catalogo/);
    expect(source('styles/global.css')).not.toMatch(/why-|reglas/);
  });
});
