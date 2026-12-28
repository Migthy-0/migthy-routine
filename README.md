# Migthy Routine

Phases 1–2 of "gym-routine": the 4-week recomposition routine for Cesar, Mau and Clau, plus the exercise catalog, as an installable offline-capable web app.

- **Routine** (`/`): rendered from `src/data/routine.json` (currently 6 days, 36 exercises, per-athlete loads). Athlete filter, "done" checks with undo. It opens on the hash's day, else today's, else the block's next upcoming day. Tapping a picture enlarges it; the swap button on a card cycles through its alternatives and back to the original (with a dust and nebula effect, skipped under reduced motion). A swapped card shows that alternative's own loads (`altLoads`); without them, the original loads stay as a labelled reference. Swaps are not saved. Saved state stays in the browser (`localStorage`: `rutina-hechos`, keyed by block id so a new block starts clean, and `rutina-foco`).
- **Privacy**: the page carries `noindex, nofollow` and `/robots.txt` disallows everything; the routine data holds no athlete body weights or heights.
- **Catalog** (`/catalogo/`): the 442 catalog exercises with search (accent- and case-insensitive), muscle-group filter, shareable URL (`?q=...&g=...`) and a copy-exact-name button.
- **PWA**: installable, works offline (pages precached; exercise thumbnails cached after first view).

## Stack

Astro 7 · Tailwind CSS v4 · React 19 islands · TypeScript · Vitest · `@vite-pwa/astro` · Lucide icons (`@lucide/astro` in Astro, `lucide-react` in islands; no emojis or hand-drawn SVGs. The PWA icons are rendered from Lucide's `Dumbbell` by `npm run icons`)

## Commands

| Command | Does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server (service worker disabled in dev) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve `dist/` (binds `localhost`, may be IPv6 only) |
| `npm test` | Run unit and jsdom tests |
| `npm run routine:import -- <routine.json> [--dry-run]` | Validate a routine file (schema v1 + exercise catalog + privacy guard) and install it as `src/data/routine.json` |
| `npm run catalog:check -- <gym-coach/catalogo.json>` | Exit 1 if gym-coach's catalog differs from `src/data/catalog.json` |
| `npm run extract` | Regenerate `src/data/catalog.json` from `legacy/`, keeping the exercises that are not in the xlsx (python3 stdlib only; needs the local `legacy/` folder) |
| `npm run icons` | Regenerate PWA icons in `public/icons/` |

## Data flow

```
/gym-coach skill ─> routine.json (schema v1) ─> npm run routine:import ─> src/data/routine.json ─> npm run build ─> deploy
                    validated against src/data/catalog.json (catalog names) + privacy guard
```

- The skill produces the structured file described in [`docs/routine-contract.md`](docs/routine-contract.md); the page renders from structured fields (no HTML in the data). `routine:import` writes nothing unless the file is fully valid. Every exercise and alternative must exist in the catalog, the routine's own rule: "No cambies por un ejercicio que no esté en el catálogo de ejercicios."
- `src/data/catalog.json` (442 exercises): 156 came from the source xlsx via `npm run extract` and 286 were appended from the fuller Hevy list, with empty `searchTerms` (and an empty `imageUrl` for the two without a picture). `npm run extract` rewrites the xlsx entries and keeps the rest.
- `npm run catalog:check` compares the app catalog with gym-coach's `catalogo.json`. The skill's catalog still needs the 286 added exercises, so the check reports differences until it is updated.
- `scripts/migrate-routine-to-v1.mjs` is the one-off that converted the Phase 1 routine (HTML fragments) to schema v1; `tests/render-parity.test.ts` proves the renderer still produces the same visible text for that block.
- Publishing a new block needs no test edits: tests of the installed `src/data/routine.json` check only the contract, and tests that need the December content read the frozen `tests/fixtures/routine-2026-12-recomp.json` (do not update it when you import).
- A new `block.id` resets everyone's progress (see the contract). `legacy/` holds the original artifacts, is gitignored and stays local.

## Versioning

The header shows `v1.4.0 | dic 2026`: the code version (`version` in `package.json`, the only source) and the month of the installed routine (from its `block.id`).

Bump the version when the code changes: **major** when the site changes radically, **minor** for a new feature, **patch** for a fix. Publishing a new monthly routine does not bump it; only the month changes.

## Layout

- `src/data/` JSON data (committed): catalog (generated) and routine (installed by `routine:import`)
- `docs/routine-contract.md` the routine schema, copied into the skill repo
- `scripts/` import/check CLIs, migration, extractor, icons
- `src/lib/` pure logic: routine schema validator, formatting, routine state, catalog filter, PWA config (unit-tested, no DOM needed)
- `src/components/` Astro components (static) and `islands/` (React: day router, athlete filter, done tracker, card swap, image dialog, catalog browser)
- `src/pages/` `index.astro`, `catalogo.astro`

## Roadmap

Priorities chosen for the next phases: **log sets/reps/weight** while training, then **create and edit routines**. Data (exercises, routines, athletes) is already separate from the screens so these plug in without rework. History and charts, and a rest timer, are later candidates.

## Known limits

- Hover styles only apply on hover-capable devices (Tailwind v4 default); the original applied them everywhere.
- Exercise thumbnails are remote (a remote CDN); offline they show only if viewed once while online. A card whose picture fails to load says "Sin imagen" (the CDN answers 403 for a few).
- A width change (rotation, window resize) or hiding the tab during the swap effect jumps straight to its end; a height-only change (mobile address bar) does not.
- The service worker uses `skipWaiting` + `clientsClaim`, so a new deploy takes effect on the next load and the first visit may reload once.
