# Tareas 008 — Comodidad al cocinar

Plan: `specs/008-cooking-comfort/plan.md` (aprobado; 0 dependencias, 0 servicios nuevos).

- [x] **T1. Lógica pura de ordenación y `?orden=` en `src/lib/filters.ts` (TDD).** RF-1, RF-2, RF-3
  - Hecho cuando: `filters.test.ts` cubre `sortDishIds` para los 4 criterios (`az`, `kcal-asc`, `protein-desc`, `time-asc`), platos sin dato al final, desempates A–Z, y `serializeFilterParams`/`parseFilterParams` con `orden` válido e inválido. `npm test` en verde.

- [x] **T2. Selector "Ordenar por" en `CatalogFilters.astro` e `index.astro`.** RF-1, RF-2, RF-3, RNF-1, RNF-2
  - Hecho cuando: `/` muestra el selector discreto junto al contador, reordena el DOM de `#dish-grid` al cambiarlo, sincroniza `?orden=` vía `history.replaceState` y funciona a 375 px con teclado. `npx astro check` en verde.

- [x] **T3. Checklist de ingredientes y pasos (en memoria) en `IngredientList.astro` y `platos/[id].astro`.** RF-4, RF-5, RF-6, RF-7, RNF-1, RNF-2
  - Hecho cuando: con JS se pueden marcar/desmarcar ingredientes (planos y agrupados) y pasos con clic o teclado, aparece "Desmarcar todo", los `[data-base-grams]` siguen reescalando al cambiar raciones, sin JS no hay controles rotos y no se usan cookies ni storage.

- [x] **T4. Botón "Imprimir receta" y estilos `@media print` en `Layout.astro` y `platos/[id].astro`.** RF-8, RF-9
  - Hecho cuando: el botón "Imprimir receta" (oculto sin JS) llama a `window.print()` y `@media print` oculta cabecera, pie, vídeos, CTA de vídeo y botones dejando una receta limpia con las raciones activas.

- [x] **T5. Verificación final (tests, typecheck, build e inspección del HTML generado) y cierre.** Todos los RF
  - Hecho cuando: `npm test`, `npx astro check` y `npm run build` pasan en verde, el HTML generado cumple RF-1–RF-9 sin fugas de privacidad, y `spec.md`, `tasks.md` y `MEMORY.md` están actualizados.
