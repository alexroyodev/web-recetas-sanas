# Plan 007 — Selector de raciones en la ficha del plato

Spec: `specs/007-servings-selector/spec.md` (aprobada).

> **Dependencias, servicios nuevos y cambios de esquema:** ninguno (RNF-4). Todo es estático, sin cookies, sin almacenamiento en el navegador y sin peticiones de red (RNF-2).

---

## 1. Archivos que se crean o modifican

### Lógica pura (`src/lib/` — sin DOM, sin red, sin I/O)
- **`src/lib/servings.ts`** *(nuevo)* — RF-1, RF-3, RF-4, RF-5, RF-6, RF-8, RF-9, RNF-3:
  - Constantes `SERVINGS_MIN = 1`, `SERVINGS_MAX = 12`, `SERVINGS_PARAM = 'raciones'`.
  - `clampServings(n)`: acota al entero en `[1..12]`.
  - `parseServingsParam(params, baseServings)`: lee `?raciones=N` exigiendo entero estricto en `[1..12]` (`/^\d+$/`); cualquier otro valor devuelve `baseServings` sin error.
  - `buildServingsUrl(currentUrl, selectedServings, baseServings)`: conserva el resto de parámetros y `#hash`; añade `?raciones=N` si `selectedServings !== baseServings` y lo elimina si coincide con `baseServings`.
  - `scaleGramsExact(baseGrams, baseServings, selectedServings): Exact` y `formatScaledGrams(baseGrams, baseServings, selectedServings): string` (aritmética exacta `BigInt` usando `exact.ts`, redondeo solo al mostrar: entero si es exacto, o 1 decimal con coma española + `" g"`).
  - `scaleMacrosTotal(perServing, selectedServings): MacroDisplay` (multiplica `perServing[k] × selectedServings` con `BigInt` y formatea con `formatKcal` y `formatMacroGrams`).
  - `formatServingsLabel(n)` (`"Para 1 ración"` / `"Para N raciones"`) y `formatTotalMacrosHeading(n)` (`"Total para N raciones"`).
- **`src/lib/servings.test.ts`** *(nuevo, Vitest)* — Tests TDD de toda la lógica pura y todos los casos límite.

### Interfaz (componentes y página Astro)
- **`src/components/IngredientList.astro`** *(modificado)* — RF-3, RF-4:
  - En cada ingrediente con gramos, envuelve el texto de gramos en `<span data-base-grams={String(ingredient.grams)}>...</span>` (manteniendo intacta la salida textual exacta de `formatIngredientLine`, tanto en listas planas como agrupadas). Los ingredientes `"al gusto"` no llevan `data-base-grams` y nunca se modifican.
- **`src/components/MacrosPanel.astro`** *(modificado)* — RF-5, RF-6, RF-7:
  - Recibe `baseServings?: number`.
  - Cuando `nutrition.kind === 'values'`, añade debajo de las macros por ración (y encima de "Fuentes") un subbloque `[data-macros-totals]` (`hidden` si `baseServings === undefined || baseServings <= 1`) con el título `"Total para N raciones"` y las 4 cifras exactas (`kcal`, `protein`, `carbs`, `fat`) precalculadas para `baseServings`, más un `<script type="application/json" id="macros-per-serving-data">` con `perServing` serializado (`[num, den]`) para recalcular en el cliente sin pérdida de precisión.
- **`src/components/ServingsSelector.astro`** *(nuevo)* — RF-1, RF-2, RF-8, RF-9, RF-10, RNF-1, RNF-2:
  - Muestra siempre el texto estático `"Para N raciones"` (`aria-live="polite"`), de modo que sin JavaScript no hay botones rotos (RF-10).
  - Incluye botones `−` (`aria-label="Reducir raciones"`), `+` (`aria-label="Aumentar raciones"`) y `"Restablecer"`, ocultos por defecto con `hidden` hasta que el `<script>` cliente los activa.
  - El `<script>` importa `src/lib/servings.ts` y `src/lib/exact.ts`, restaura `?raciones=N` al cargar, actualiza todos los `[data-base-grams]`, actualiza `[data-macros-totals]` (ocultándolo si `N === 1`), actualiza `disabled`/`hidden` de los controles y sincroniza la URL con `history.replaceState` (sin cookies, sin storage, sin red).
- **`src/pages/platos/[id].astro`** *(modificado)* — RF-1, RF-2, RF-5:
  - Sustituye el `<li>` estático de raciones por `<ServingsSelector baseServings={dish.servings} />` cuando `dish.servings !== undefined`, y pasa `baseServings={dish.servings}` a `<MacrosPanel />`.

---

## 2. Estrategia de tests con Vitest (`src/lib/servings.test.ts`)

- `clampServings`: `0 → 1`, `13 → 12`, `-5 → 1`, `4 → 4`.
- `parseServingsParam`: `?raciones=4` → `4`; `?raciones=1` → `1`; `?raciones=12` → `12`; valores inválidos (`0`, `13`, `2.5`, `-1`, `abc`, `""`, ausente) → `baseServings`.
- `buildServingsUrl`: añade `?raciones=4`, quita `raciones` si coincide con `baseServings`, conserva otros query params y `#hash`.
- `scaleGramsExact` / `formatScaledGrams`: `150 g` (2 → 3) = `"225 g"`, `100 g` (3 → 1) = `"33,3 g"`, ida y vuelta (3 → 1 → 3) = `"100 g"` exactos sin deriva, decimales exactos (`12,5 g` × 2 = `"25 g"`).
- `scaleMacrosTotal`: `perServing.kcal = 350.4` × 2 = `"701"` (no `700`), gramos redondeados a 1 decimal o entero si exacto.
- `formatServingsLabel` y `formatTotalMacrosHeading`: singular vs plural.
