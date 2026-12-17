import { useEffect, useState } from 'react';
import { applyFocus } from '../../lib/dom';
import { getStorage, readFocus, writeFocus, type Focus } from '../../lib/routine-state';

// Full class names so Tailwind sees them.
const COLOR: Record<string, string> = {
  todos: 'aria-pressed:border-accent-2 aria-pressed:bg-accent-2',
  cesar: 'aria-pressed:border-cesar aria-pressed:bg-cesar',
  mau: 'aria-pressed:border-mau aria-pressed:bg-mau',
  clau: 'aria-pressed:border-clau aria-pressed:bg-clau',
};

export default function WhoFilter({ athletes }: { athletes: Array<{ id: string; name: string }> }) {
  const BUTTONS = [{ id: 'todos', name: 'Todos' }, ...athletes];
  const ids = athletes.map((a) => a.id);
  const [who, setWho] = useState<Focus>('todos');

  useEffect(() => {
    const saved = readFocus(getStorage(), ids);
    setWho(saved);
    applyFocus(saved);
    writeFocus(getStorage(), saved);
  }, []);

  const choose = (next: Focus) => {
    setWho(next);
    applyFocus(next);
    writeFocus(getStorage(), next);
  };

  return (
    <div className="who-filter mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Ver cargas de">
      <span className="label mr-1 text-[.74rem] text-muted">Ver cargas de:</span>
      {BUTTONS.map((b) => (
        <button
          key={b.id}
          type="button"
          data-who={b.id}
          aria-pressed={who === b.id}
          onClick={() => choose(b.id as Focus)}
          className={`min-h-9 cursor-pointer rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[.8rem] text-text-dim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:font-bold aria-pressed:text-[#1b1333] ${COLOR[b.id]}`}
        >
          {b.name}
        </button>
      ))}
    </div>
  );
}
