// Cycles a server-rendered card through its alternatives and back to the original. Swaps are not persisted.
import { cardImage } from './card-image';
import { loadStyle, type LoadText } from './routine-format';

/** [catalog name, image URL or '', its formatted loads by athlete id], as ExerciseCard.astro puts them in data-alts. */
export type Alternative = [name: string, image: string, loads?: Record<string, LoadText>];

/** 0 is the original, 1..count the alternatives. */
export const nextStep = (step: number, count: number): number => (step + 1) % (count + 1);

export interface SwapState {
  step: number;
  /** The server markup, restored verbatim at step 0. */
  original: string;
  title: string;
  hevy: string;
  alts: Alternative[];
}

export function swapState(card: HTMLElement): SwapState {
  return {
    step: 0,
    original: card.innerHTML,
    title: card.querySelector('h3')!.textContent!.trim(),
    hevy: card.querySelector('code.hevy')!.textContent!.trim(),
    alts: JSON.parse(card.dataset.alts!) as Alternative[],
  };
}

export const swapMessage = ({ step, title, alts }: SwapState): string =>
  step ? `Cambiado a ${alts[step - 1][0]}, alternativa de ${title}.` : `De vuelta al ejercicio original: ${title}.`;

function element(tag: string, className: string, ...content: Array<Node | string>): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...content);
  return el;
}

/** The alternative's own loads in the server-rendered rows: the validator gives it the same athletes. */
function showLoads(rows: HTMLElement, loads: Record<string, LoadText>): void {
  rows.querySelectorAll<HTMLElement>('.load').forEach((row) => {
    const { primary, secondary, cable } = loads[row.dataset.who!];
    const val = row.querySelector<HTMLElement>('.val')!;
    val.classList.remove(...loadStyle(!cable).split(' '));
    val.classList.add(...loadStyle(cable).split(' '));
    val.replaceChildren(primary, ...(secondary ? [element('em', '', secondary)] : []));
  });
}

function showAlternative(card: HTMLElement, { step, title, hevy, alts }: SwapState): void {
  const [name, image, own] = alts[step - 1];
  const next = alts[step]?.[0];
  const $ = (selector: string) => card.querySelector<HTMLElement>(selector)!;

  $('h3').textContent = name;
  $('code.hevy').replaceWith(element('span', 'instead', `En lugar de ${title}`));
  $('.img-btn, .no-img').replaceWith(cardImage(name, image));

  const loads = $('.loads');
  if (own) showLoads(loads, own);
  else {
    loads.classList.add('ref');
    loads.prepend(
      element('p', 'ref-note', element('strong', '', 'Solo referencia:'), ` cargas de ${title} (original), no de esta alternativa.`),
    );
  }

  $('p.alt').replaceChildren(next ? 'Siguiente: ' : 'Volver al original: ', element('code', '', next ?? hevy));
  $('.swap-btn').setAttribute('aria-label', next ? `Cambiar a la alternativa ${next}` : `Volver al ejercicio original ${hevy}`);
  $('.done-btn').setAttribute('aria-label', `Marcar como hecho: ${name}`);
}

export function applyNextStep(card: HTMLElement, state: SwapState): void {
  // Keep the keyboard where it was, unless the person already moved somewhere else.
  const refocus = document.activeElement === document.body || card.contains(document.activeElement);
  // The done tracker keys the slot by its original title, whatever the heading says now.
  card.dataset.slot = state.title;
  state.step = nextStep(state.step, state.alts.length);
  card.innerHTML = state.original;
  if (state.step) showAlternative(card, state);
  if (refocus) card.querySelector<HTMLElement>('.swap-btn')?.focus({ preventScroll: true });
}
