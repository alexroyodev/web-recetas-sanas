# Plan 006 — Búsqueda y filtros del catálogo de platos

Spec: `specs/006-dish-filters/spec.md` (aprobada, incluido el campo opcional de temáticas en el esquema de platos).

> **Dependencias y servicios nuevos:** ninguno (RNF-4). Todo sigue siendo estático, sin cookies, sin almacenamiento en el navegador y sin peticiones a terceros (RNF-2).

---

## 1. Archivos que se crean o modifican

### Lógica pura (`src/lib/` — sin DOM, sin red, sin I/O)
- **`src/lib/exact.ts`** *(modificado)* — RF-4, RF-12:
  - Añadir `compareExact(a, b): -1 | 0 | 1` (comparación exacta por producto cruzado con `BigInt`) y helpers de serialización `serializeExact(e): [string, string]` / `deserializeExact([num, den]): Exact` para pasar las fracciones exactas al cliente sin pérdida de precisión.
- **`src/lib/tags.ts`** *(nuevo)* — RF-1, RF-2, RF-3:
  - Constante `DISH_TAGS = ['comida-rapida', 'hamburguesas', 'asiatica', 'italiana', 'bowls', 'navidenas', 'postres'] as const`, tipo `DishTag` y mapa `DISH_TAG_LABELS: Record<DishTag, string>`.
  - `validateTags(raw)`: para platos publicados (`undefined` / `null` / `[]` → `[]`; no lista → error; elemento no texto o fuera de `DISH_TAGS` → error; repetido en el mismo plato → error).
  - `draftTags(raw)`: para borradores (ignora no válidos y deduplica válidos).
- **`src/lib/nutrition.ts`** *(modificado)* — RF-4, RF-5:
  - Ampliar `NutritionView` (`kind: 'values'`) con `per100g: Record<MacroKey, Exact>` y `displayPer100g: MacroDisplay`, calculados con aritmética exacta sobre el peso total en gramos de los ingredientes con peso (`counted`, excluyendo `"al gusto"`).
- **`src/lib/dish-schema.ts` y `src/lib/catalog.ts`** *(modificados)* — RF-1, RF-2, RF-3:
  - Añadir `tags: DishTag[]` a `Dish` y `DraftDish`, y validar `tags` dentro de `validateCatalog` para que cualquier error en un plato publicado aparezca en el mensaje único de errores del catálogo con la etiqueta `"temáticas"`.
  - Guardar en `Dish` / `DraftDish` los identificadores de alimentos presentes (`ingredientFoodIds: string[]`, de todos los ingredientes que enlacen a un alimento válido de `foods.yaml`) para alimentar los selectores de incluir/excluir ingredientes.
- **`src/lib/filters.ts`** *(nuevo)* — RF-6 a RF-17:
  - `normalizeSearchText(text)`: minúsculas, sin tildes (NFD) y espacios colapsados.
  - `collectSelectableIngredients(dishes, foods)`: lista única de ingredientes presentes en los platos visibles, ordenada alfabéticamente en español (`es`).
  - `matchesFilters(dish, state)` y `filterDishIds(dishes, state)`: aplica texto (nombre + descripción + restaurante), temáticas (O), incluir ingredientes (O), excluir ingredientes (NINGUNO, prevalece si coincide con incluir), los 4 límites nutricionales por 100 g con comparación exacta `BigInt` (`<=` / `>=`, ocultando platos sin `per100g` si algún límite está activo) y combinación Y entre grupos.
  - `hasActiveFilters(state)`, `formatResultCount(shown, total, hasFilters)`.
  - `serializeFilterParams(state)` y `parseFilterParams(params, { validTags, validIngredients })`: sincronización limpia con la URL (`q`, `tematica`, `incluir`, `excluir`, `maxKcal`, `minProteina`, `maxHidratos`, `maxGrasa`), ignorando parámetros desconocidos, vacíos o negativos sin lanzar error.

### Interfaz (componentes y páginas Astro)
- **`src/components/DishCard.astro`** *(modificado)* — RF-5:
  - Mostrar las temáticas del plato como etiquetas (`DISH_TAG_LABELS[tag]`) y las calorías por 100 g (`{dish.nutrition.displayPer100g.kcal} kcal / 100 g`) cuando `dish.nutrition.kind === 'values'`.
- **`src/components/CatalogFilters.astro`** *(nuevo)* — RF-6 a RF-18, RNF-1, RNF-2:
  - Barra de búsqueda y filtros encima de la rejilla de platos:
    - Caja de búsqueda (`type="search"`).
    - Pills/checkboxes de temáticas (lista cerrada).
    - Panel desplegable o bloque limpio de **Incluir ingredientes** y **Excluir ingredientes** (con nota visible recordando que filtra por ingredientes listados y no sustituye una verificación médica de alérgenos o trazas).
    - 4 campos numéricos (`min="0"`, `step="any"`): calorías máx. (`kcal / 100 g`), proteína mín. (`g / 100 g`), hidratos máx. (`g / 100 g`), grasa máx. (`g / 100 g`).
    - Botón **"Limpiar filtros"** y contador accesible (`aria-live="polite"`).
    - Estado vacío (`"Ningún plato cumple estos filtros."`) con botón **"Limpiar filtros"**.
  - **Sin JavaScript (RF-18):** los controles interactivos nacen ocultos por defecto con una clase que el `<script>` retira al arrancar, mientras `<noscript>` muestra una nota discreta indicando que la búsqueda y los filtros requieren JavaScript y el listado completo sigue visible sin controles rotos.
  - **Con JavaScript:** lee los datos serializados en `<script type="application/json">` (sin peticiones de red), restaura el estado desde `window.location.search`, alterna el atributo `hidden` en cada `<li data-dish-id="...">` de la rejilla y sincroniza la URL con `history.replaceState` (sin cookies ni `localStorage`/`sessionStorage`).
- **`src/pages/index.astro`** *(modificado)* — RF-6, RF-7, RF-15, RF-18:
  - Carga `loadSite()` para obtener platos visibles y tabla de alimentos, construye `FilterableDish[]` y `SelectableIngredient[]`, inserta `<CatalogFilters />` encima de `<ul class="grid">` (solo si `dishes.length > 0`) y añade `data-dish-id={dish.id}` a cada `<li>`.

### Datos provisionales de ejemplo
- **`src/content/dishes/*.yaml`** *(modificado, opcional)*: asignar temáticas válidas a los 3 platos provisionales (`hamburguesa-de-ternera` → `[hamburguesas, comida-rapida]`, `poke-de-salmon` → `[bowls, asiatica]`, `pollo-teriyaki` → `[asiatica]`) para poder probar todos los filtros desde el primer día.

---

## 2. Esquemas de datos

### Campo `tags` en el YAML de un plato
```yaml
tags:
  - hamburguesas
  - comida-rapida
```
- Opcional. Si falta, es `null` o `[]` → `[]`.
- Cada elemento debe ser uno de `DISH_TAGS` (lista cerrada de 7 identificadores) y sin repetidos en el mismo plato.

### Estado de filtros y parámetros de URL (`src/lib/filters.ts`)
```ts
export type FilterState = {
  query: string;
  tags: DishTag[];
  includeIngredients: string[];
  excludeIngredients: string[];
  maxKcal?: number;
  minProtein?: number;
  maxCarbs?: number;
  maxFat?: number;
};
```
Parámetros de URL (`URLSearchParams`):
- `q`: texto de búsqueda (si no está vacío tras `.trim()`).
- `tematica`: lista separada por comas de `DishTag` válidos (p. ej. `tematica=hamburguesas,bowls`).
- `incluir`: lista separada por comas de `foodId` válidos.
- `excluir`: lista separada por comas de `foodId` válidos.
- `maxKcal`, `minProteina`, `maxHidratos`, `maxGrasa`: números finitos `>= 0`.

---

## 3. Algoritmo en pseudocódigo

### A. Cálculo de macros por 100 g (`src/lib/nutrition.ts`)
```text
totalGrams = suma exacta de gramos de todos los ingredientes en counted
Si totalGrams > 0:
  kcal100 = 0
  Para cada nutriente n en [protein, carbs, fat, alcohol]:
    totalN = suma exacta de (grams * food[n] / 100)
    per100g[n] = (totalN * 100) / totalGrams
    kcal100 = kcal100 + per100g[n] * KCAL_PER_GRAM[n]
  per100g.kcal = kcal100
```

### B. Evaluación de un plato (`matchesFilters`)
```text
1. Texto: si query.trim() !== "" y !dish.searchText.includes(normalizeSearchText(query)) -> false.
2. Temáticas (O): si tags.length > 0 y ningún t de tags está en dish.tags -> false.
3. Incluir ingredientes (O): si includeIngredients.length > 0 y ningún id está en dish.ingredientIds -> false.
4. Excluir ingredientes (NINGUNO): si algún id de excludeIngredients está en dish.ingredientIds -> false.
5. Macros por 100 g (Y): si algún límite nutricional está definido:
   - Si dish.per100g es undefined -> false.
   - Si maxKcal !== undefined y compareExact(per100g.kcal, fromNumber(maxKcal)) > 0 -> false.
   - Si minProtein !== undefined y compareExact(per100g.protein, fromNumber(minProtein)) < 0 -> false.
   - Si maxCarbs !== undefined y compareExact(per100g.carbs, fromNumber(maxCarbs)) > 0 -> false.
   - Si maxFat !== undefined y compareExact(per100g.fat, fromNumber(maxFat)) > 0 -> false.
6. Devolver true.
```

---

## 4. Decisiones técnicas justificadas (y alternativas descartadas)

| Decisión | Alternativa descartada | Por qué |
| :--- | :--- | :--- |
| **Filtrado 100 % en cliente sobre el HTML estático con `src/lib/filters.ts`** | Endpoint SSR en servidor que filtre en cada clic | Mantiene `/` 100 % estática en CDN, respuesta instantánea (0 ms de red) y 0 carga en funciones de Vercel (constitución, punto 2). |
| **Comparación exacta `BigInt` serializada como `[num, den]`** | Comparar `Number` redondeados o `float` | Cumple `CLAUDE.md` ("Macros redondeadas solo al mostrarlas, nunca al calcular") y garantiza que el límite exacto (`150,0` vs `150,04`) sea determinista. |
| **Ocultar controles interactivos sin JS y mostrar nota en `<noscript>`** | Dejar inputs que no hacen nada sin JS | Cumple RF-18: el catálogo completo sigue accesible y sin controles rotos. |
| **`history.replaceState` para reflejar filtros en la URL** | `history.pushState` en cada pulsación de tecla | Evita ensuciar el historial del botón "Atrás" mientras mantiene la URL compartible y recargable (RF-17). |

---

## 5. Estrategia de tests con Vitest

Tests primero (en rojo antes del código, constitución punto 4):
- **`src/lib/exact.test.ts`**: `compareExact`, `serializeExact` / `deserializeExact` (iguales, menores, mayores, fracciones distintas equivalentes).
- **`src/lib/tags.test.ts`**: lista ausente/`null`/`[]`, válidas, temática inventada, no texto, repetida en mismo plato, campo no lista, y comportamiento permisivo de `draftTags`.
- **`src/lib/nutrition.test.ts`**: cálculo exacto de `per100g` y `displayPer100g` (incluyendo exclusión de ingredientes `"al gusto"` del peso total y verificación de que `per100g` no depende del número de raciones).
- **`src/lib/catalog.test.ts`**: integración de errores de `tags` en `formatAllErrors` junto a errores de otras specs, `tags` en borradores y `ingredientFoodIds`.
- **`src/lib/filters.test.ts`**: búsqueda con tildes/mayúsculas/espacios, temáticas (O), incluir (O), excluir (NINGUNO), incluir+excluir el mismo ingrediente, los 4 límites nutricionales exactos (`150,0` vs `150,04`, límite `0`, plato sin `per100g`), combinación Y entre grupos, `serializeFilterParams` / `parseFilterParams` con URLs válidas y manipuladas, `formatResultCount` y `collectSelectableIngredients`.
