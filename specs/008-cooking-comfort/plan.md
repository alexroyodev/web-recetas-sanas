# Plan 008 — Comodidad al cocinar

Spec: `specs/008-cooking-comfort/spec.md` (aprobada; 0 dependencias, 0 servicios externos, 0 cambios de esquema).

## Archivos a crear o modificar
- **`src/lib/filters.ts` y `src/lib/filters.test.ts`** *(modificados, puros)* — RF-1, RF-2, RF-3:
  - `SORT_OPTIONS = ['az', 'kcal-asc', 'protein-desc', 'time-asc'] as const`, `SortOption`, `SORT_LABELS`.
  - Ampliar `FilterableDish` con `name: string` y `totalMinutes?: number`; ampliar `FilterState` con `sort: SortOption` (defecto `'az'`).
  - `sortDishIds(dishes, sort)`: ordenación determinista con `compareExact` para `kcal-asc` y `protein-desc`, poniendo platos sin el dato al final y desempatando por `name` (`localeCompare(..., 'es')`).
  - `serializeFilterParams` / `parseFilterParams` con parámetro `orden` (omitido en `'az'`, valores inválidos → `'az'`).
- **`src/pages/index.astro` y `src/components/CatalogFilters.astro`** *(modificados)* — RF-1, RF-2, RF-3:
  - Pasar `name` y `totalMinutes` en `FilterableDish[]`.
  - Añadir `<select name="orden">` discreto junto al contador de resultados; reordenar los `<li data-dish-id>` de `#dish-grid` mediante `grid.appendChild(li)`.
- **`src/components/IngredientList.astro` y `src/pages/platos/[id].astro`** *(modificados)* — RF-4 a RF-9:
  - Checklist progresivo activado por JS en ingredientes y pasos (envuelve el contenido del `<li>` preservando los `<span data-base-grams>` intactos para que el selector de raciones siga funcionando), con botón `"Desmarcar todo"` oculto hasta que haya elementos marcados.
  - Botón `"Imprimir receta"` (oculto sin JS) que llama a `window.print()`.
- **`src/layouts/Layout.astro` y `src/pages/platos/[id].astro`** *(modificados)* — RF-9:
  - Estilos `@media print` limpios que ocultan `.site-header`, `.site-footer`, `.back`, `.propose-video`, `.videos`, controles interactivos de raciones, botón de imprimir y botones de desmarcar, dejando una hoja limpia y legible con las raciones activas.
