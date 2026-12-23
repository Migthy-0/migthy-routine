// DOM helpers shared by the boot script and the islands. They operate on the server-rendered markup.
import { doneKey, isDone, type DoneMap, type Focus } from './routine-state';

const daySections = () => document.querySelectorAll<HTMLElement>('main > section[id]');

/** The block's day ids, as server-rendered. */
export function blockDays(): string[] {
  return Array.from(daySections(), (s) => s.id);
}

export function applyDay(id: string): void {
  daySections().forEach((s) => {
    s.hidden = s.id !== id;
  });
  document.querySelectorAll<HTMLAnchorElement>('nav.days a').forEach((a) => {
    const on = a.getAttribute('href') === `#${id}`;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

export function markToday(today: string | undefined): void {
  document.querySelectorAll<HTMLAnchorElement>('nav.days a').forEach((a) => {
    if (a.getAttribute('href') === `#${today}`) a.classList.add('is-today');
  });
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function applyFocus(who: Focus): void {
  if (who === 'todos') document.body.removeAttribute('data-focus');
  else document.body.setAttribute('data-focus', who);
  document.querySelectorAll<HTMLButtonElement>('.who-filter button').forEach((b) => {
    b.setAttribute('aria-pressed', b.getAttribute('data-who') === who ? 'true' : 'false');
  });
}

export function cardKey(card: Element): string {
  const section = card.closest('section.day');
  // A swapped card keeps its original title in data-slot: the slot is the same exercise for the tracker.
  const name = (card as HTMLElement).dataset.slot ?? card.querySelector('h3')?.textContent ?? '';
  return doneKey(blockId(), section?.id ?? '', name);
}

/** Block id and athlete ids are server-rendered on <main> so the client never imports routine.json. */
export function blockId(): string {
  return document.querySelector<HTMLElement>('[data-block-id]')?.dataset.blockId ?? '';
}

export function athleteIds(): string[] {
  const raw = document.querySelector<HTMLElement>('[data-athletes]')?.dataset.athletes ?? '';
  return raw ? raw.split(',') : [];
}

/** Hide the cards whose key is in the done map, show the rest. */
export function syncDoneCards(done: DoneMap): void {
  document.querySelectorAll<HTMLElement>('main section.day article.ex').forEach((card) => {
    card.hidden = isDone(done, cardKey(card));
  });
}
