import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  ALL,
  buildQuery,
  filterCatalog,
  groupCounts,
  parseQuery,
  type CatalogItem,
  type CatalogState,
} from '../../lib/catalog-filter';

interface Props {
  items: readonly CatalogItem[];
}

const pill =
  'min-h-[38px] cursor-pointer rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-[.8rem] font-semibold text-text-dim hover:border-accent focus-visible:border-accent focus-visible:outline-none aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent';

function CopyButton({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function copy() {
    const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clip?.writeText) return;
    try {
      clip.writeText(name).then(
        () => {
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 1500);
        },
        () => {},
      );
    } catch {
      /* degrade silently */
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copiar nombre exacto: ${name}`}
      className="mt-3 inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1 text-[.76rem] font-semibold text-text hover:border-accent focus-visible:border-accent focus-visible:outline-none"
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? 'Copiado' : 'Copiar nombre'}
    </button>
  );
}

export default function CatalogBrowser({ items }: Props) {
  const groups = useMemo(() => groupCounts(items), [items]);
  const [state, setState] = useState<CatalogState>({ query: '', group: ALL });

  // Restore after hydration so the server and first client render match.
  useEffect(() => {
    setState(parseQuery(window.location.search, groups.map((g) => g.group)));
  }, [groups]);

  function update(next: CatalogState) {
    setState(next);
    const url = `${window.location.pathname}${buildQuery(next)}${window.location.hash}`;
    window.history.replaceState(null, '', url);
  }

  const results = useMemo(() => filterCatalog(items, state), [items, state]);

  return (
    <div>
      <label htmlFor="catalog-search" className="mb-1.5 block text-[.78rem] font-semibold text-text-dim">
        Buscar ejercicio
      </label>
      <input
        id="catalog-search"
        type="search"
        value={state.query}
        onChange={(e) => update({ ...state, query: e.target.value })}
        placeholder="Nombre, músculo o término de búsqueda…"
        autoComplete="off"
        className="min-h-[44px] w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-[.95rem] text-text placeholder:text-muted focus-visible:border-accent focus-visible:outline-none"
      />

      <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Filtrar por grupo muscular">
        {groups.map((g) => (
          <button
            key={g.group}
            type="button"
            className={pill}
            aria-pressed={state.group === g.group}
            onClick={() => update({ ...state, group: g.group })}
          >
            {`${g.label} ${g.count}`}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="mt-4 text-[.82rem] text-text-dim">
        {results.length === 1 ? '1 ejercicio' : `${results.length} ejercicios`}
      </p>

      {results.length === 0 ? (
        <p className="mt-3 rounded-[14px] border border-dashed border-border bg-surface px-4 py-6 text-center text-[.9rem] text-text-dim">
          No hay ejercicios que coincidan con tu búsqueda. Prueba con otro término o quita el filtro de grupo.
        </p>
      ) : (
        <ul className="m-0 mt-3 grid list-none grid-cols-3 gap-3 p-0 xs:grid-cols-1 wide:grid-cols-4">
          {results.map((item) => (
            <li key={item.name} className="contents">
              <article className="flex min-w-0 flex-col rounded-[14px] border border-border bg-surface p-3.5">
                {item.imageUrl ? (
                  <img
                    className="mb-3 aspect-square w-full rounded-[10px] border border-border bg-[#f4f6f9] object-contain p-1"
                    src={item.imageUrl}
                    alt={`Ejemplo de ${item.name}`}
                    loading="lazy"
                    decoding="async"
                    width={264}
                    height={264}
                  />
                ) : (
                  // .no-img is unlayered CSS with the routine card's fixed size, hence the ! overrides.
                  <span className="no-img mb-3 aspect-square h-auto! w-full!" role="img" aria-label={`Sin imagen de ${item.name}`}>
                    Sin imagen
                  </span>
                )}
                <code className="hevy inline-block self-start rounded-md border border-accent/22 bg-accent/8 px-[7px] py-0.5 font-mono text-[.8rem] text-accent [word-break:break-word]">
                  {item.name}
                </code>
                <p className="mt-2 text-[.8rem] text-text">
                  <span className="rounded-[7px] border border-accent-2/35 bg-accent-2/10 px-[9px] py-1 text-[.74rem] text-accent-2">
                    {item.muscleGroup}
                  </span>
                </p>
                <p className="mt-2 text-[.8rem] text-text-dim">Equipo: {item.equipment}</p>
                {item.searchTerms && <p className="mt-1 text-[.8rem] text-text-dim">Términos de búsqueda: {item.searchTerms}</p>}
                <CopyButton name={item.name} />
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
