// Applies the persisted/initial state before the islands hydrate, so the page never flashes wrong content.
import { applyDay, applyFocus, athleteIds, blockDays, blockId, syncDoneCards } from './dom';
import { doneCount, getStorage, readDone, readFocus, resolveDay } from './routine-state';

export function boot(): void {
  try {
    const storage = getStorage();
    applyDay(resolveDay(location.hash.slice(1), new Date().getDay(), blockDays()));
    applyFocus(readFocus(storage, athleteIds()));
    const done = readDone(storage);
    syncDoneCards(done);
    const reset = document.querySelector<HTMLElement>('.reset-done');
    if (reset) reset.hidden = doneCount(done, blockId()) === 0;
  } finally {
    document.documentElement.classList.remove('boot');
  }
}
