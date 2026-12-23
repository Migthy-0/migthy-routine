import { useEffect } from 'react';
import { applyNextStep, swapMessage, swapState, type SwapState } from '../../lib/swap';
import { runEffect, type Effect } from '../../lib/swap-effect';

/** Controls that act on the page: a running effect jumps to its end before they do their job. */
const INTERRUPTS = '.done-btn, .img-btn, .reset-done, .who-filter button, nav.days a';

/** Wires the swap button of the server-rendered cards. Renders nothing itself. */
export default function CardSwap() {
  useEffect(() => {
    const states = new WeakMap<HTMLElement, SwapState>();
    let running: Effect | null = null;

    const swap = (card: HTMLElement) => {
      if (running) return;
      let state = states.get(card);
      if (!state) states.set(card, (state = swapState(card)));
      const current = state;
      const live = document.getElementById('swap-live');
      const change = () => applyNextStep(card, current);
      const announce = () => {
        if (live) live.textContent = swapMessage(current);
      };
      const plain = () => {
        change();
        announce();
        card.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 180 });
      };
      if (live) live.textContent = '';
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return plain();
      try {
        running = runEffect(card, change, () => {
          running = null;
          announce();
        });
      } catch (error) {
        console.warn(error);
        plain();
      }
    };

    const finish = () => running?.finish();
    const interrupt = (e: MouseEvent) => {
      if ((e.target as Element).closest?.(INTERRUPTS)) finish();
    };
    const onClick = (e: MouseEvent) => {
      const card = (e.target as Element).closest?.('.swap-btn')?.closest<HTMLElement>('article.ex');
      if (card) swap(card);
    };
    // Capture: runs before the handlers of the controls themselves.
    document.addEventListener('click', interrupt, true);
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', finish);
    return () => {
      finish();
      document.removeEventListener('click', interrupt, true);
      document.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', finish);
    };
  }, []);

  return null;
}
