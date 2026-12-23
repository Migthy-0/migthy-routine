# routine.json contract (schema v1)

`src/data/routine.json` is the only input of the routine page. The `/gym-coach` skill writes a file with this shape, `npm run routine:import` validates it and installs it, and the app renders everything from it. **Plain JSON, UTF-8, no raw HTML anywhere.** Unknown fields are errors.

## Top level

| Field | Type | Rule |
| --- | --- | --- |
| `schema` | number | Must be `1`. |
| `block` | object | See below. |
| `athletes` | `[{id, name}]` | Non-empty. `id` is one of `cesar`, `mau`, `clau` (lowercase, unique); `name` is shown on buttons and loads. Order = order of the load boxes. |
| `whyTitle` | string | Title of the "why" notes, e.g. `¿Por qué esta rutina?`. Required, but the page no longer renders it. |
| `why` | `[{term, detail}]` | Rows of the "why" notes (term and detail). Plain text. Required, not rendered. |
| `rules` | `{title, sections}` | The "Reglas del bloque" notes. Required, not rendered. |
| `days` | array | Non-empty. Ids unique, from `lunes martes miercoles jueves viernes sabado`. Rendered in file order. |

### `block`

`id` (stable `YYYY-MM-<slug>` with month `01`–`12`: `^\d{4}-(0[1-9]|1[0-2])(-[a-z0-9]+)+$`, max 64, e.g. `2026-12-recomp`; the site shows that month in the header, `dic 2026`), `eyebrow` (small badge), `title` (the h1), `intro` (paragraph under it), `pageTitle` (`<title>`), `description` (meta description), `footer`. All strings non-empty.

### `rules.sections[]`

`{heading, paragraphs?: string[], bullets?: string[]}`; at least one of `paragraphs` / `bullets`. Not rendered by the page. Strings (and `heading`) may use a tiny inline markup: `**bold**` and `*italic*`. Raw tags (`<b>`) are rejected.

### `days[]`

`id`, `navShort` (`"Lun"`), `navLabel` (`"Push"`, shown after ` · ` on wide screens), `badge` (`"Día 1"` / `"Extra"`), `title`, `subtitle`, `exercises` (non-empty). Exercise names must be unique within a day. The page shows the day's exercises in order, numbered 1…n.

### `exercises[]`

| Field | Rule |
| --- | --- |
| `name` | Spanish title (the card's h3). Unique per day. It is part of the "done" key. |
| `hevy` | Exact exercise catalog name (`src/data/catalog.json`, 156 exercises). Case and punctuation matter. The thumbnail comes from the catalog. |
| `alternatives` | Non-empty array of exact catalog names, each different from `hevy`. |
| `altText` | Optional. Overrides the line `Alternativa: A · también B` with your own sentence using one placeholder per alternative, in order: `"Alternativa: {1} con banco a 30° · última opción: {2}"`. |
| `tier` | Free text tag, e.g. `Demanda máxima · básico pesado`. |
| `sets` | Free text tag, e.g. `4 × 8–10`. |
| `rest` | Strict `M:SS` (`2:15`, `0:45`). Displayed as `Descanso 2:15`. |
| `loads` | Object keyed by athlete id. Weekdays (`lunes`…`viernes`) must carry **every** athlete listed in `athletes`; `sabado` may carry a subset (at least one). Keys not in `athletes` are errors. |
| `altLoads` | Optional. Loads of the alternatives: `{ "<alternative name>": { "<athlete id>": Load } }`. See below. |

### `altLoads`

A swapped card shows the alternative's own loads, formatted like `loads`. Without them it keeps the original's loads, labelled "Solo referencia".

- Every key must be one of the exercise's `alternatives`. An alternative may be left out.
- Each entry carries exactly the athletes of the exercise's `loads` (on `sabado`, the same subset).
- Each value is a load of any kind below, with the same checks. A note goes in each athlete's load.

```json
"alternatives": ["Bench Press (Dumbbell)"],
"loads": {
  "cesar": { "kind": "range", "lb": [185, 205], "kg": [84, 93] },
  "mau": { "kind": "range", "lb": [135, 155], "kg": [61, 70] }
},
"altLoads": {
  "Bench Press (Dumbbell)": {
    "cesar": { "kind": "range", "lb": [65, 75], "kg": [29, 34], "perHand": true },
    "mau": { "kind": "range", "lb": [45, 55], "kg": [20, 25], "perHand": true }
  }
}
```

## Load kinds

Every load has a `kind`.

- `{"kind":"range","lb":[185,205],"kg":[84,93],"perHand":true?,"note":"…"?}` renders **185–205 lb** and, below, **84–93 kg** (plus ` por mano` when `perHand`, plus ` · note`). Checks: both pairs `[min,max]` with min ≤ max, and `|lb × 0.4536 − kg| ≤ 1.5` for both ends.
- `{"kind":"cable","lb21":[60,70],"kg11":[27,32],"note":"…"?}` renders **2:1 · 60–70 lb** and **1:1 · 27–32 kg** (plus ` · note`) for the two cable-tower setups. Only min ≤ max is checked; the pairs are not converted.
- `{"kind":"text","primary":"Peso corporal","secondary":"+10 lb si pasa de 10 reps"?}` renders the two lines as written. Use it for bodyweight, assisted, plates and anything irregular.

Numbers are printed as written (`12.5`, not `12.50`).

## Privacy rule

The repository and the site are public. **Never write athlete body weights or heights** in any string (not in `why`, `rules`, notes…). The validator rejects any string that pairs a 2–3 digit `kg` figure with an athlete name (`cesar`, `mau`, `clau`, any case), e.g. `Cesar (90 kg)` or `Mau pesa 75 kg`, and any height such as `1.80 m` or `172 cm`. Load text like `84–93 kg` is fine. The guard is a heuristic, not a proof: do not rely on it, just do not write those facts.

## Importing

```
npm run routine:import -- path/to/routine.json            # validate, then write src/data/routine.json
npm run routine:import -- path/to/routine.json --dry-run  # validate only
```

On success it writes the file (2-space JSON, trailing newline) and prints block id, athletes, day and exercise counts. On any error it prints **every** error with its JSON path, e.g. `days[2].exercises[4].hevy: "Foo" is not in the exercise catalog`, and writes nothing.

Exit codes: `0` valid · `1` invalid, unreadable or not JSON · `2` missing argument.

`npm run catalog:check -- /path/to/gym-coach/catalogo.json` exits `0` only if name, group, equipment, `search_terms` and `image_url` of every exercise match `src/data/catalog.json`; otherwise it prints the differences and exits `1`.

## Block id and progress

The browser remembers finished exercises under `<block.id>|<day id>|<exercise name>`. **A new `block.id` resets everyone's progress**; keep the id when only fixing typos or loads in the same block, change it when a new block starts. Progress stored under other ids is ignored, not deleted.

## Minimal example: weekday

```json example
{
  "schema": 1,
  "block": {
    "id": "2027-01-fuerza",
    "eyebrow": "Bloque de 4 semanas",
    "title": "Fuerza · 4 días",
    "intro": "Cargas calibradas para los tres atletas.",
    "pageTitle": "Rutina Fuerza",
    "description": "Bloque de fuerza de 4 semanas.",
    "footer": "Bloque de fuerza · Cesar, Mau y Clau."
  },
  "athletes": [
    { "id": "cesar", "name": "Cesar" },
    { "id": "mau", "name": "Mau" },
    { "id": "clau", "name": "Clau" }
  ],
  "whyTitle": "¿Por qué esta rutina?",
  "why": [{ "term": "Horario", "detail": "Lunes a jueves." }],
  "rules": {
    "title": "Reglas del bloque",
    "sections": [
      { "heading": "Progresión", "paragraphs": ["Sube **5 lb** al tope del rango."], "bullets": ["*Semana 1*: busca tu número real."] }
    ]
  },
  "days": [
    {
      "id": "lunes",
      "navShort": "Lun",
      "navLabel": "Push",
      "badge": "Día 1",
      "title": "Push",
      "subtitle": "Lunes · Pecho",
      "exercises": [
        {
          "name": "Press de banca con barra",
          "hevy": "Bench Press (Barbell)",
          "alternatives": ["Bench Press (Dumbbell)"],
          "altLoads": {
            "Bench Press (Dumbbell)": {
              "cesar": { "kind": "range", "lb": [65, 75], "kg": [29, 34], "perHand": true },
              "mau": { "kind": "range", "lb": [45, 55], "kg": [20, 25], "perHand": true },
              "clau": { "kind": "range", "lb": [30, 35], "kg": [14, 16], "perHand": true }
            }
          },
          "tier": "Demanda máxima · básico pesado",
          "sets": "4 × 8–10",
          "rest": "2:15",
          "loads": {
            "cesar": { "kind": "range", "lb": [185, 205], "kg": [84, 93] },
            "mau": { "kind": "range", "lb": [135, 155], "kg": [61, 70] },
            "clau": { "kind": "text", "primary": "Asistida −60 lb", "secondary": "bajar asistencia cada semana" }
          }
        }
      ]
    }
  ]
}
```

## Minimal example: sábado (subset of athletes)

```json example
{
  "schema": 1,
  "block": {
    "id": "2027-01-fuerza",
    "eyebrow": "Bloque de 4 semanas",
    "title": "Fuerza · 4 días",
    "intro": "Cargas calibradas para los tres atletas.",
    "pageTitle": "Rutina Fuerza",
    "description": "Bloque de fuerza de 4 semanas.",
    "footer": "Bloque de fuerza · Cesar, Mau y Clau."
  },
  "athletes": [
    { "id": "cesar", "name": "Cesar" },
    { "id": "mau", "name": "Mau" }
  ],
  "whyTitle": "¿Por qué esta rutina?",
  "why": [{ "term": "Atletas", "detail": "Cesar y Mau. Cada uno tiene su propia carga en cada ejercicio." }],
  "rules": { "title": "Reglas del bloque", "sections": [{ "heading": "Dolor", "bullets": ["Si duele, para y usa la alternativa."] }] },
  "days": [
    {
      "id": "sabado",
      "navShort": "Sáb",
      "navLabel": "Brazos",
      "badge": "Extra",
      "title": "Brazos y abdomen",
      "subtitle": "Sábado · Bíceps y abdomen. Solo Cesar.",
      "exercises": [
        {
          "name": "Curl en polea",
          "hevy": "Bicep Curl (Cable)",
          "alternatives": ["Bicep Curl (Dumbbell)", "Hammer Curl (Dumbbell)"],
          "altText": "Alternativa: {1} · también {2}",
          "tier": "Aislamiento",
          "sets": "3 × 12–15",
          "rest": "1:30",
          "loads": {
            "cesar": { "kind": "cable", "lb21": [50, 60], "kg11": [23, 27], "note": "estimado, ajusta" }
          }
        }
      ]
    }
  ]
}
```
