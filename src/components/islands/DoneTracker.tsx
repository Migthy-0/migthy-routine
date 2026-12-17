import { useEffect, useRef, useState } from 'react';
import { blockId, cardKey, syncDoneCards } from '../../lib/dom';
import { doneCount, getStorage, readDone, withoutBlock, writeDone, type DoneMap } from '../../lib/routine-state';

const TOAST_MS = 5000;

/**
 * Done tracker. The ✓ buttons and cards are server-rendered; this island owns the persisted map,
 * the card visibility, the reset button and the undo toast.
 */
export default function DoneTracker() {
  const [done, setDone] = useState<DoneMap>({});
  const [block, setBlock] = useState(''); // read from the DOM after mount (SSR has no document)
  const [toastOpen, setToastOpen] = useState(false);
  const doneRef = useRef<DoneMap>({});
  const last = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const commit = (next: DoneMap) => {
    doneRef.current = next;
    setDone(next);
    writeDone(getStorage(), next);
    syncDoneCards(next);
  };

  const closeToast = () => {
    clearTimeout(timer.current);
    last.current = null;
    setToastOpen(false);
  };

  useEffect(() => {
    const initial = readDone(getStorage());
    doneRef.current = initial;
    setBlock(blockId());
    setDone(initial);
    syncDoneCards(initial);

    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest?.('.done-btn');
      const card = btn?.closest('article.ex');
      if (!btn || !card) return;
      const key = cardKey(card);
      commit({ ...doneRef.current, [key]: true });
      last.current = key;
      setToastOpen(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(closeToast, TOAST_MS);
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      clearTimeout(timer.current);
    };
  }, []);

  const undo = () => {
    const key = last.current;
    if (!key) return;
    const { [key]: _removed, ...rest } = doneRef.current;
    commit(rest);
    closeToast();
  };

  const reset = () => {
    commit(withoutBlock(doneRef.current, blockId()));
    closeToast();
  };

  return (
    <>
      <button
        type="button"
        className="reset-done mt-2 inline-block min-h-0 cursor-pointer rounded-full border border-accent/45 bg-transparent px-3.5 py-[7px] text-[.8rem] font-semibold text-accent hover:bg-accent/12 focus-visible:bg-accent/12 focus-visible:outline-none phone:min-h-10"
        hidden={doneCount(done, block) === 0}
        onClick={reset}
      >
        Mostrar todos los ejercicios
      </button>
      <div
        className="toast fixed bottom-4 left-1/2 z-20 flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-3.5 rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-[.86rem] shadow-[0_8px_24px_rgba(0,0,0,.4)]"
        role="status"
        hidden={!toastOpen}
      >
        <span>Ejercicio oculto</span>
        <button
          type="button"
          onClick={undo}
          className="min-h-9 cursor-pointer rounded-full border border-accent/45 bg-transparent px-3 py-1.5 font-bold text-accent"
        >
          Deshacer
        </button>
      </div>
    </>
  );
}
