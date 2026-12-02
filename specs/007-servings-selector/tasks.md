# Tareas 007 — Selector de raciones en la ficha del plato

Plan: `specs/007-servings-selector/plan.md` (aprobado; 0 dependencias, 0 servicios externos, 0 cambios de esquema).

- [x] **T1. Lógica pura de escalado y URL en `src/lib/servings.ts` (TDD).** RF-1, RF-3, RF-4, RF-5, RF-6, RF-8, RF-9, RNF-3
  - Hecho cuando: `src/lib/servings.test.ts` (escrito primero en rojo) cubre `clampServings`, `parseServingsParam`, `buildServingsUrl`, `scaleGramsExact`, `formatScaledGrams`, `scaleMacrosTotal`, `formatServingsLabel` y `formatTotalMacrosHeading`, incluidos casos de fracciones periódicas (`100 g` / 3 → `33,3 g` y vuelta a `100 g`), redondeo de totales (`350,4 × 2 → 701`) y parámetros inválidos en la URL. `npm test` y `npx astro check` en verde.

- [x] **T2. Marcado de gramos en `IngredientList.astro` y total para N raciones en `MacrosPanel.astro`.** RF-3, RF-4, RF-5, RF-6, RF-7
  - Hecho cuando: `IngredientList.astro` marca cada cantidad en gramos con `data-base-grams` (sin alterar la salida ni tocar `"al gusto"`), y `MacrosPanel.astro` muestra el subbloque `"Total para N raciones"` cuando `baseServings > 1` (oculto si `1` o sin macros) y serializa `perServing` exacto en JSON. `npm test` y `npx astro check` en verde.

- [x] **T3. Componente `ServingsSelector.astro` e integración en `src/pages/platos/[id].astro`.** RF-1, RF-2, RF-8, RF-9, RF-10, RNF-1, RNF-2
  - Hecho cuando: la ficha muestra el selector `−` / `+` (1–12) y "Restablecer" cuando hay JS, oculta los botones sin JS dejando el texto estático intacto, reescala ingredientes planos y agrupados, actualiza el total de macros (ocultándolo en 1 ración), sincroniza `?raciones=N` vía `history.replaceState` sin cookies ni storage ni red, y se ve bien desde 375 px con teclado. `npm test` y `npx astro check` en verde.

- [x] **T4. Verificación final (tests, build e inspección del HTML generado) y cierre.** Todos los RF; criterios de finalización
  - Hecho cuando: `npm test`, `npx astro check` y `npm run build` pasan en verde; el HTML construido de una ficha contiene los atributos `data-base-grams`, el subbloque de totales, el selector oculto por defecto para respaldo sin JS, 0 peticiones a terceros y 0 cookies/storage; `spec.md`, `tasks.md` y `MEMORY.md` actualizados.
