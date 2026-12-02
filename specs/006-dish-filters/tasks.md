# Tareas 006 — Búsqueda y filtros del catálogo de platos

Plan: `specs/006-dish-filters/plan.md` (aprobado; 0 dependencias ni servicios nuevos). Una tarea cada vez (o en paralelo sin solapamiento de archivos): tests primero (en rojo), luego el código, `npm test` y `npx astro check` en verde.

- [x] **T1. Lista cerrada de temáticas y validación en `src/lib/tags.ts`.** RF-1, RF-2, RF-3
  - Hecho cuando: `src/lib/tags.test.ts` (escrito primero en rojo) cubre `DISH_TAGS` (7 temáticas cerradas), `DISH_TAG_LABELS`, `validateTags` (ausente/`null`/`[]` → `[]`, válidas, no lista, elemento no texto, temática fuera de lista, duplicadas en el mismo plato) y `draftTags` (ignora no válidas y deduplica). `npm test` y `npx astro check` en verde.

- [x] **T2. Comparación exacta en `src/lib/exact.ts` y macros por 100 g en `src/lib/nutrition.ts`.** RF-4, RF-5, RF-12
  - Hecho cuando: `exact.test.ts` cubre `compareExact`, `serializeExact` y `deserializeExact`; `nutrition.test.ts` cubre `per100g` y `displayPer100g` en `NutritionView` (`kind: 'values'`), verificando aritmética exacta, exclusión de ingredientes `"al gusto"` del peso total e independencia del número de raciones. `npm test` y `npx astro check` en verde.

- [x] **T3. Integración de `tags` e `ingredientFoodIds` en `src/lib/dish-schema.ts`, `src/lib/catalog.ts` y platos provisionales.** RF-1, RF-2, RF-3, RF-10, RF-11
  - Hecho cuando: `catalog.test.ts` demuestra que un plato publicado con temática inválida o repetida añade el error con etiqueta `"temáticas"` al mensaje único de `formatAllErrors` junto a errores de otras specs; un borrador conserva solo las temáticas válidas sin repetir; `Dish` y `DraftDish` exponen `tags` e `ingredientFoodIds`; los 3 platos provisionales en `src/content/dishes/*.yaml` tienen temáticas válidas asignadas. `npm test` y `npx astro check` en verde.

- [x] **T4. Lógica pura de filtrado, ingredientes seleccionables y sincronización con la URL en `src/lib/filters.ts`.** RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17
  - Hecho cuando: `src/lib/filters.test.ts` (escrito primero en rojo) cubre `normalizeSearchText` (tildes, mayúsculas, espacios), `collectSelectableIngredients` (orden español), `matchesFilters` / `filterDishIds` (texto, temáticas O, incluir O, excluir NINGUNO, mismo ingrediente en incluir+excluir, 4 límites exactos por 100 g incluyendo `0` y `150,0` vs `150,04`, plato sin `per100g`, combinación Y entre grupos), `serializeFilterParams` / `parseFilterParams` (URLs válidas y manipuladas) y `formatResultCount`. `npm test` y `npx astro check` en verde.

- [x] **T5. Tarjeta de plato actualizada (`src/components/DishCard.astro`).** RF-5, RNF-1
  - Hecho cuando: `DishCard.astro` muestra las temáticas del plato (`DISH_TAG_LABELS`) y sus `kcal / 100 g` (cuando `dish.nutrition.kind === 'values'`), manteniendo el diseño limpio y sin desbordamiento desde 375 px. `npx astro check` en verde.

- [x] **T6. Componente `src/components/CatalogFilters.astro` e integración en `src/pages/index.astro`.** RF-6 a RF-18, RNF-1, RNF-2
  - Hecho cuando: `/` muestra la barra de búsqueda y filtros encima de la rejilla (caja de búsqueda, temáticas, incluir/excluir ingredientes con nota de alérgenos, 4 límites por 100 g, "Limpiar filtros", contador `aria-live`, estado vacío con "Limpiar filtros"), sincroniza con la URL vía `history.replaceState` sin cookies ni almacenamiento ni peticiones de red, y sin JS muestra el listado completo con nota discreta en `<noscript>` sin controles rotos. `npm test` y `npx astro check` en verde.

- [x] **T7. Verificación final completa (tests, build y comprobaciones funcionales) y cierre.** Todos los RF; criterios de finalización
  - Hecho cuando: `npm test`, `npx astro check` y `npm run build` pasan en verde; el HTML generado de `/` incluye tarjetas con temáticas y `kcal / 100 g`, los datos serializados, la nota de alérgenos, el `<noscript>`, 0 referencias a terceros y 0 cookies; `spec.md`, `tasks.md` y `MEMORY.md` quedan actualizados.
