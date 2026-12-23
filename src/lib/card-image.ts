// Client-side picture of a card (swap, load error). The server renders the same markup in ExerciseCard.astro.
import { imageAlt } from './routine-format';

export function noImage(name: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'no-img';
  span.setAttribute('role', 'img');
  span.setAttribute('aria-label', `Sin imagen de ${name}`);
  span.textContent = 'Sin imagen';
  return span;
}

/** The enlarge button of a card. Without a URL there is nothing to enlarge. */
export function cardImage(name: string, src: string): HTMLElement {
  if (!src) return noImage(name);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'img-btn';
  button.dataset.name = name;
  button.setAttribute('aria-label', `Ampliar imagen de ${name}`);
  button.setAttribute('aria-haspopup', 'dialog');
  const img = document.createElement('img');
  img.className = 'ex-img';
  img.alt = imageAlt(name);
  img.width = img.height = 264;
  img.decoding = 'async';
  img.src = src;
  button.append(img);
  return button;
}
