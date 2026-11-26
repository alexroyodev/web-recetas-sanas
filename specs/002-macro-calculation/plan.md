# Plan 002 — Macros por ración

Estado: aprobado. Decisiones del usuario: el YAML roto se informa con el mensaje de Astro; `foods.yaml` vacío equivale a tabla vacía; la referencia siempre es texto; las claves quedan confirmadas; BEDCA es preferente y USDA solo se usa si el alimento no está en BEDCA.

Spec: `specs/002-macro-calculation/spec.md` (aprobada). Sin dependencias nuevas: Astro 7, Zod v4 (`astro/zod`), TypeScript y Vitest, ya instalados. La aritmética exacta usa `BigInt`, que es nativo de JavaScript.

> **A verificar con la documentación (Context7) en la implementación** (marcado como [VERIFICAR] en el texto):
> - Que el loader `glob` de Astro 7 acepta un `base` fuera de `src/` (`./data/nutrition`) y vigila sus cambios en `astro dev`.
> - Qué entrega un YAML vacío y qué hace un YAML mal escrito en ese loader.
> - `z.looseObject` y los issues de `superRefine` con `{ when }` en Zod 4.6.

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad | RF |
|---|---|---|
| `src/lib/exact.ts` (nuevo) | Números decimales exactos como fracción de `BigInt`: `fromNumber`, `add`, `mul`, `div`, `compare`, `roundHalfUp` (puras) | RF-2, RF-14, RF-16, RF-21 |
| `src/lib/format.ts` | + `formatMacroGrams`, `formatKcal`, `formatExactDecimal` (para los mensajes). `formatGrams` no cambia | RF-20, RF-21 |
| `src/lib/nutrition-table.ts` (nuevo) | Esquema Zod de un alimento, `validateFoodTable` → índice de alimentos + errores, `resolveFoodRef` | RF-1–RF-7, RF-9, RF-10 |
| `src/lib/nutrition.ts` (nuevo) | `buildNutrition`: cifras por ración, "Fuentes", "Macros incompletas" u oculto (puras) | RF-14–RF-18, RF-19–RF-28 |
| `src/lib/dish-schema.ts` | Ingrediente con `food` opcional; claves desconocidas rechazadas (publicado) o ignoradas (borrador) | RF-8, RF-11, RF-28 |
| `src/lib/catalog.ts` | `validateCatalog` recibe el índice de alimentos: errores de enlace, nombre "(sin nombre, n.º N)" y `nutrition` en cada plato. Nuevo `formatAllErrors` (tabla + platos) | RF-9–RF-13, RF-29 |
| `src/lib/test-fixtures.ts` | + alimentos de prueba (`foodData`, `foodIndex`); los platos de prueba enlazan sus ingredientes | todos los de lógica |
| `src/lib/*.test.ts` | `exact.test.ts`, `nutrition-table.test.ts`, `nutrition.test.ts` (nuevos) + ampliaciones de `format`, `dish-schema` y `catalog` | todos los de lógica |
| `data/nutrition/foods.yaml` (nuevo) | La tabla nutricional: una única lista YAML de alimentos | RF-1, RNF-4, RNF-5 |
| `src/content.config.ts` | + colección `nutrition` (laxa, `z.unknown()`) que lee `data/nutrition/foods.yaml` [VERIFICAR] | RF-6, RF-7 |
| `src/data/catalog.ts` | Lee la tabla, llama a `validateFoodTable` y `validateCatalog` y lanza un único error con todos los fallos | RF-2, RF-5, RF-7, RF-12, RF-29 |
| `src/components/MacrosPanel.astro` (nuevo) | Bloque "Macros por ración": aviso, cifras o "Macros incompletas", y "Fuentes" con `<details>` | RF-19–RF-24, RF-26, RNF-2, RNF-6 |
| `src/pages/platos/[id].astro` | Inserta `MacrosPanel` entre ingredientes y pasos | RF-19 |
| `src/content/dishes/*.yaml` | Los 3 platos publicados: `food` en cada ingrediente que cuenta | criterios de finalización |

## 2. Formatos de datos y esquemas Zod

### 2.1 Tabla — `data/nutrition/foods.yaml`
Es una única lista YAML; la posición de cada alimento es su índice + 1 (RF-3). Las claves van en inglés, como en los platos (constitución, punto 7).
```yaml
- id: salmon-crudo
  name: Salmón, crudo
  source: { database: BEDCA, reference: "12345" }   # referencia SIEMPRE entre comillas
  kcal: 182          # por 100 g de parte comestible, en la forma en que entra en la receta
  protein: 20.4
  carbs: 0           # hidratos TOTALES: USDA "Carbohydrate, by difference"; BEDCA disponibles + fibra
  fat: 11.2
  # alcohol: 0       # opcional; ausente = 0
```
Una tabla sin alimentos puede ser `[]` o un archivo completamente vacío (o solo con comentarios): ambos cuentan como tabla vacía (RF-6). Con cada alimento se anota en un comentario YAML de dónde sale `carbs` cuando hubo que sumar (p. ej. `# BEDCA: 40 disp. + 15 fibra`), para la revisión del usuario.

### 2.2 Esquema de un alimento — `nutrition-table.ts` (`foodSchema`)
- Base: `z.looseObject` [VERIFICAR] para que las claves desconocidas lleguen al refinamiento. Sus claves válidas son `id`, `name`, `source`, `kcal`, `protein`, `carbs`, `fat` y `alcohol`; dentro de `source`, `database` y `reference`.
- `id`: `z.preprocess(normalizeText, z.string())` + `regex(/^[a-z0-9-]+$/)`. Mensajes: "es obligatorio" o "solo admite letras minúsculas sin tilde, números y guiones" (RF-1).
- `name`: texto obligatorio no vacío (reutiliza `requiredText` de `dish-schema.ts`, que pasa a exportarse).
- `source`: objeto `{ database: enum(['BEDCA','USDA']), reference: texto no vacío }`. Una `reference` numérica es un error: "debe ser un texto; escríbelo entre comillas". Así no se pierden ceros a la izquierda de los códigos.
- `kcal`, `protein`, `carbs`, `fat`: `z.number().min(0)`, obligatorios. `alcohol`: `z.number().min(0).optional()` → 0.
- `superRefine` con `{ when: isObjectPayload }` (aprendizaje de la 001: se ejecuta aunque falle otro campo):
  - Una issue por cada clave desconocida (también dentro de `source`), con `path: [clave]` y el mensaje `clave desconocida "<clave>"` (RF-2).
  - Si los cuatro macronutrientes son números válidos, la suma exacta de `protein + carbs + fat + alcohol` no puede pasar de 100: si pasa, "proteínas + hidratos + grasas + alcohol suman <x> g, más de 100 g por 100 g" (RF-2).
  - Si además `kcal` es válida, se comprueba la coherencia: `|kcal − (4P + 4C + 9G + 7A)| > max(kcal / 10, 10)`, en aritmética exacta. Mensaje: "kcal de la tabla <a> y kcal calculadas <b> difieren más del margen (<m>)" (RF-2).
- Salida tipada `Food = { id, name, source: { database, reference }, kcal, protein, carbs, fat, alcohol }`, sin claves extra.

### 2.3 Ingrediente — `dish-schema.ts`
- Campo nuevo `food: z.unknown().optional()`. El esquema no lo interpreta; lo resuelve `resolveFoodRef`, que necesita la tabla (RF-8).
- Se sustituye `ingredientSchema` por una fábrica `makeIngredientSchema({ unknownKeys: 'reject' | 'ignore' })`:
  - Base `z.looseObject`.
  - Con `'reject'`, el `superRefine` existente añade una issue por cada clave fuera de `name`, `grams`, `toTaste`, `note` y `food`, con `path: [clave]` y el mensaje `clave desconocida "<clave>"` (RF-11).
  - Al final, un `transform` se queda solo con las claves conocidas.
- `ingredientSchema` (publicado) = fábrica con `'reject'`; `draftIngredientSchema` = fábrica con `'ignore'` (RF-28). Igual con los grupos: `makeIngredientGroupSchema(ingredient)`.
- El resto de reglas de la 001 no cambia. Tipo `Ingredient` = `{ name, grams?, toTaste?, note?, food?: unknown }`.

### 2.4 Tipos de salida de la lógica
```ts
type FoodSourceLine = { name: string; database: 'BEDCA' | 'USDA'; reference: string };
type MacroDisplay = { kcal: string; protein: string; carbs: string; fat: string }; // "412", "22,5 g"…
type NutritionView =
  | { kind: 'values'; perServing: Record<'kcal'|'protein'|'carbs'|'fat'|'alcohol', Exact>;
      display: MacroDisplay; sources: FoodSourceLine[] }
  | { kind: 'incomplete'; message: string }     // solo borradores (RF-26)
  | { kind: 'hidden' };                          // todos "al gusto" (RF-24)
```
`Dish` (publicado) y `DraftDish` ganan `nutrition: NutritionView`. Las cifras de `display` salen ya formateadas de `src/lib/`, así que el componente no hace cuentas.

## 3. Funciones puras de `src/lib/`
```ts
// exact.ts — fracción num/den con BigInt, den > 0, siempre simplificada
type Exact = { num: bigint; den: bigint };
fromNumber(value: number): Exact          // desde String(value), también con exponente ("1e-7")
add(a, b) / sub(a, b) / mul(a, b) / div(a, b) / abs(a) / max(a, b): Exact
compare(a: Exact, b: Exact): -1 | 0 | 1
roundHalfUp(x: Exact, decimals: number): bigint   // entero escalado: 22,45 con 1 decimal → 225n

// format.ts
formatMacroGrams(x: Exact): string        // 22,45 → "22,5 g"; 30 → "30 g"; 0,04 → "0 g"
formatKcal(x: Exact): string              // 411,5 → "412"; 0,4 → "0"
formatExactDecimal(x: Exact, maxDecimals = 2): string   // para mensajes: 60,5 → "60,5"

// nutrition-table.ts
type FoodIndex = ReadonlyMap<string, Food>;
type FoodValidationError = { foodLabel: string; field: string; fieldLabel: string; message: string };
validateFoodTable(raw: unknown, opts: { exists: boolean }): { index: FoodIndex; errors: FoodValidationError[] }
type FoodRef = { kind: 'none' } | { kind: 'found'; food: Food } | { kind: 'notFound'; shown: string };
resolveFoodRef(value: unknown, index: FoodIndex): FoodRef

// nutrition.ts
buildNutrition(rawDishData: unknown, index: FoodIndex): NutritionView

// catalog.ts (cambios)
validateCatalog(entries, availablePhotos, foods: FoodIndex): Catalog
formatAllErrors(foodErrors: FoodValidationError[], dishErrors: ValidationError[]): string
```

## 4. Algoritmos (pseudocódigo)

**fromNumber** (exacto respecto al decimal escrito):
```
t = String(value)                    // "7.25", "1e-7", "1.5e+21": forma decimal más corta de JS
[mant, exp = 0] = t.split('e')
[ent, dec = ""] = mant.split('.')
num = BigInt(ent + dec); den = 10n ** BigInt(dec.length)
si exp > 0 → num *= 10^exp ; si exp < 0 → den *= 10^-exp
simplificar por mcd
```
`String(x)` devuelve el decimal más corto que identifica al número binario. Por eso `7.25`, `22.45` o `0.1` se recuperan tal como se escribieron en el YAML, aunque en binario valgan 7.25 / 22.449999… / 0.1000…01.

**roundHalfUp(x, d)** (solo x ≥ 0, que es lo único que se muestra): `(2·num·10^d + den) / (2·den)` con división entera de BigInt. Equivale a floor(x·10^d + 1/2).
- 22,45 = 449/20; con d = 1: (2·449·10 + 20) / 40 = 9000/40 = 225 → "22,5". El valor binario 22.4499… nunca interviene.
- 411,5 = 823/2; con d = 0: (2·823 + 2) / 4 = 1648/4 = 412 → "412".
- Una ración que no da un decimal finito (p. ej. 100/3) también se redondea exacta, porque la fracción se mantiene hasta el final.

**formatMacroGrams**: `t = roundHalfUp(x, 1)`, `whole = t / 10n`, `tenth = t % 10n`. Resultado: `tenth = 0 ? "${whole} g" : "${whole},${tenth} g"`. Es el mismo texto que `formatGrams` (spec 001, RF-9). **formatKcal**: `String(roundHalfUp(x, 0))`.

**validateFoodTable(raw, { exists })** (RF-1–RF-7):
```
si !exists o raw === undefined o raw === null → { index: vacío, errors: [] }   // RF-6: sin archivo o archivo vacío
si raw no es un array → error único { foodLabel: "tabla nutricional", message:
   "debe ser una lista de alimentos" }                                         // RF-7: contenido que no es lista
para cada (item, i):
   label = id válido como texto recortado ? `alimento "${id}"` : `alimento n.º ${i+1} de la tabla`   // RF-3
   r = foodSchema.safeParse(item) → cada issue → error { foodLabel: label, field: path, ... }
   key = normalizeText(item.id) si es texto                         // recortado, con o sin formato válido
   si key: posiciones[key].push(i+1); si index no tiene key y r.success → index.set(key, r.data)
para cada key con > 1 posición → un error por alimento: `el identificador "${key}" se repite (alimentos n.º 2, 7)`  // RF-4
```
**Decisión: identificador mal formado y repetido a la vez.** Se comprueban por separado sobre el texto recortado, y salen los dos errores (RF-12: todos a la vez). Así "Salmón crudo" en las posiciones 2 y 7 da 2 errores de formato y 2 de repetido. Alternativa descartada: no buscar repetidos entre identificadores mal formados. Se ocultaría un error que el autor tendría que descubrir en una segunda pasada.

Al índice solo entran los alimentos válidos, y solo la primera vez que aparece cada identificador. Con cualquier error de tabla la web no se genera (RF-5), así que el índice parcial solo sirve para no añadir errores falsos de "alimento no encontrado" en los platos cuando el fallo real está en la tabla. Por eso, en el índice para enlazar (`linkIndex`) entra también un alimento inválido con identificador de texto, mientras que `index` (para calcular) solo tiene los válidos. `validateFoodTable` devuelve los dos.

**resolveFoodRef(value, index)** (definición de alimento indicado, RF-9, RF-10):
```
si value es undefined o null → none
si value es string: t = normalizeText(value); si !t → none; si index.has(t) → found; si no → notFound(shown: t)
si no (número, lista, objeto, booleano) → notFound(shown: typeof value === 'object' ? JSON.stringify(value) : String(value))
```
Un número nunca se busca en el índice. Por eso `123` no encaja con un alimento cuyo identificador sea el texto "123".

**validateCatalog**: añadido a lo que ya hace la 001 (RF-9–RF-13):
```
para cada plato publicado, recorrer los ingredientes en bruto (lista o grupos) con posición global n = 1, 2, 3…
   (aunque el esquema haya fallado en otros campos; si la lista no es lista o mezcla, se recorre igual entrada a entrada)
   si la entrada no es objeto → nada nuevo (ya lo informa el esquema)
   ref = resolveFoodRef(entry.food, linkIndex)
   cuenta = entry.toTaste !== true
   si cuenta y ref = none        → error [ruta…, 'food'] "sin alimento"
   si ref = notFound              → error [ruta…, 'food'] `alimento no encontrado: ${shown}`   // cuenta o "al gusto"
si el plato no tiene errores → dish.nutrition = buildNutrition(data, index)
borradores → toDraftView(...) + nutrition = buildNutrition(data, index)
```
`describeField` / `ingredientLabel`: si el ingrediente no tiene nombre o no es un objeto, se nombra `ingrediente (sin nombre, n.º N)`, con N global, en todos los errores (también los de la 001) (RF-13). Con nombre no cambia: `ingrediente 2 ("Sal")`. `INGREDIENT_LABELS` gana `food: 'alimento'`. Las claves desconocidas se muestran como `clave desconocida "<clave>"`.

**buildNutrition(raw, index)**: la misma función para publicados y borradores (RF-14–RF-18, RF-24–RF-28).
```
servingsOk = dishFieldSchemas.servings.safeParse(raw.servings).success
ingredientes en bruto:
   si no es array, está vacío, mezcla grupos y sueltos, o algún grupo tiene título no válido
   o items que no son array no vacío → ingredientsText = "los ingredientes"
   si no: aplanar en orden (n global); para cada entrada:
      nombre = normalizeText(entry.name) ?? `(sin nombre, n.º ${n})`
      si no es objeto → missing.push(nombre)
      si entry.toTaste === true: si entry.grams !== undefined → missing.push(nombre); si no → ignorar   // RF-28
      si no (cuenta): gramsOk = grams es número > 0 (esquema de grams); ref = resolveFoodRef(entry.food, index)
          si !gramsOk o ref.kind !== 'found' → missing.push(nombre)
          si no → counted.push({ grams, food })
   ingredientsText = missing.join(', ') si hay
si !servingsOk o ingredientsText → incomplete con
   "Macros incompletas: faltan " + ["las raciones" si !servingsOk, ingredientsText].filter(Boolean).join(' y ')
si counted vacío → hidden                                                                    // RF-24
para cada macro m en (protein, carbs, fat, alcohol):
   total_m = Σ mul(fromNumber(grams), fromNumber(food.m)) / 100     // exacto, sin redondeos (RF-14)
   perServing_m = div(total_m, servings)                             // RF-17
kcal = 4·P + 4·C + 9·G + 7·A sobre perServing                         // RF-16, nunca food.kcal
sources = alimentos distintos (por id) en orden de primera aparición en counted   // RF-23
values { perServing, display: formatKcal / formatMacroGrams, sources }
```
En un plato publicado válido nunca sale `incomplete`, porque las mismas reglas ya se han validado. Un test lo comprueba con los platos de los fixtures.

**formatAllErrors** (RF-12): un único texto. Cabecera: `N errores: X en la tabla nutricional y Y en Z platos` (se omite la parte que esté a 0). Siguen las líneas de la tabla (`- <foodLabel>: <campo> [<ruta>] — <mensaje>`) y luego las de los platos, con el formato actual de `formatValidationErrors`, que se reutiliza.

## 5. Puente con Astro — `src/data/catalog.ts` (no puro, sin tests unitarios)
```
nutrition = await getCollection('nutrition')               // 0 entradas = la tabla no existe [VERIFICAR]
table = validateFoodTable(nutrition[0]?.data, { exists: nutrition.length > 0 })
catalog = validateCatalog(entries, photos, table)          // recibe index y linkIndex
si table.errors o catalog.errors → throw new Error("Hay datos no válidos.\n" + formatAllErrors(...))
```
Colección en `content.config.ts`:
```
nutrition = defineCollection({
  loader: glob({ pattern: 'foods.yaml', base: './data/nutrition', generateId: () => 'foods' }),
  schema: z.unknown(),
})
```
Un YAML vacío llega como `undefined` (aprendizaje de la 001) y cuenta como tabla vacía (RF-6, decisión del usuario). Un YAML mal escrito lo para el propio Astro con su mensaje de error de lectura, que indica el archivo y la línea. El usuario acepta ese mensaje para RF-7, sin dependencias nuevas.

## 6. Interfaz
- **MacrosPanel.astro** (props: `nutrition: NutritionView`). Si `kind === 'hidden'` no pinta nada (RF-24). Si no:
  ```
  <section class="panel" aria-labelledby="macros">
    <h2 id="macros">Macros por ración</h2>
    <p class="notice">Valores estimados a partir de las tablas BEDCA y USDA</p>       RF-22
    values:     <dl class="macros"> dt "Kcal" / dd "412", dt "Proteínas" / dd "22,5 g",
                "Hidratos de carbono", "Grasas" </dl>                                   RF-20, RF-21
                <details><summary>Fuentes</summary>
                  <ul> <li>Salmón, crudo — BEDCA 12345</li> … </ul></details>          RF-23, RNF-6
    incomplete: <p class="incomplete">Macros incompletas: faltan …</p>                  RF-26
  </section>
  ```
  `<details>` está plegado por defecto y se abre con Tab + Intro/Espacio sin JavaScript (RNF-6). Las cifras en `<dl>` con una rejilla de 2 columnas (rótulo | valor) y `overflow-wrap: anywhere` en las fuentes cumplen RNF-2 a 375 px. Estilos con las variables CSS existentes (`--color-surface`, `--color-border`, `--color-muted`).
- **Ficha** (`platos/[id].astro`): el orden en el DOM es ingredientes, macros, pasos (RF-19). En escritorio (≥ 52rem) la columna izquierda de la rejilla actual agrupa ingredientes y macros (un `<div class="column">`), y la derecha tiene los pasos. En móvil queda una sola columna en ese orden. En un borrador se usa `dish.nutrition` igual.

## 7. Decisiones (con la alternativa descartada)
1. **Aritmética exacta con fracciones `BigInt`** para el cálculo, la comprobación de kcal y el redondeo. Cumple RF-21 ("coincide con la cuenta a mano"), el límite exacto del margen (50 → 60 válido) y la suma ≤ 100. Descartado: `number` con épsilon, porque 0,1 + 0,2 ≠ 0,3 y los empates (22,45) dependen del binario. Descartado también una librería decimal (`decimal.js`), porque sería una dependencia nueva para algo que `BigInt` resuelve.
2. **Tabla como colección de Astro con `glob` sobre un único `foods.yaml` y esquema `z.unknown()`**: el mismo mecanismo y el mismo formato que los platos, sin dependencias. Descartado `file()` loader de Astro, que exige `id` en cada entrada y falla por su cuenta (en inglés, sin agregarse con los demás errores). Descartado JSON importado con Vite, que es más incómodo de escribir a mano que el YAML de los platos.
3. **Validación de la tabla en una función pura aparte (`validateFoodTable`)**, cuyo resultado se pasa a `validateCatalog`. Mantiene `validateCatalog` centrado en platos y permite testear la tabla sola. Descartado meter la tabla dentro de `validateCatalog`, porque mezcla dos fuentes de datos y complica los fixtures.
4. **`buildNutrition` única para publicados y borradores**, trabajando sobre los datos en bruto. Una sola implementación de RF-24–RF-28. Descartado calcular desde `toDraftView`, que descarta en silencio los ingredientes inválidos y daría macros parciales (prohibido por RF-26).
5. **Claves desconocidas con `z.looseObject` + `superRefine`** y una fábrica con modo `reject` / `ignore`. Descartado `z.strictObject`: da una sola issue `unrecognized_keys` en inglés, sin ruta por clave, y no permite el modo borrador.
6. **`food` como `unknown` en el esquema**, resuelto con `resolveFoodRef` y la tabla. Descartado validar el identificador en el esquema del plato: el esquema no conoce la tabla, y un número debe dar "alimento no encontrado", no un error de tipo.
7. **Cifras formateadas en `src/lib/`** (`display`) y componente sin lógica. Descartado formatear en el `.astro`, porque no se podría testear con Vitest (constitución, punto 3).
8. **"Fuentes" con `<details>/<summary>`**: accesible con teclado, plegado por defecto y sin JavaScript. Descartado un botón con JS, que añade código y estado.
9. **Identificador mal formado y repetido**: se informan ambos errores (sección 4).
10. **`reference` siempre como texto en YAML**. Descartado aceptar números, porque YAML convierte `01234` en 1234 y se perdería la referencia sin aviso.

## 8. Estrategia de tests (Vitest)
Tests primero, en `src/lib/*.test.ts`. Las páginas se verifican a mano con Chrome DevTools (escritorio y 375 px).
- `exact.test.ts`:
  - `fromNumber` de 7.25, 22.45, 0.1, 1e-7, 1.5e21 y 0.
  - Suma 0.1 + 0.2 = 0.3 exacto.
  - `roundHalfUp`: 22,45 → 225 (d = 1); 411,5 → 412; 0,4 → 0; 0,04 → 0; 0,05 → 1 (d = 1); 100/3 → 33 (d = 0) y 333 (d = 1).
  - `compare` en el límite exacto.
  - (RF-14, RF-21)
- `format.test.ts` (ampliado): `formatMacroGrams` 22,45 → "22,5 g", 30 → "30 g", 0,04 → "0 g", 12,25 → "12,3 g"; `formatKcal` 411,5 → "412", 0,4 → "0". (RF-20, RF-21)
- `nutrition-table.test.ts`: un test por cada caso límite de la sección "Tabla nutricional" de la spec.
  - Sin fuente, base inválida, referencia vacía o numérica. Valor negativo o sin kcal. Alcohol ausente = 0.
  - Identificador con mayúsculas, tilde, ñ o espacio interior. " salmon-crudo " recortado y repetido. Sin id → "alimento n.º 4 de la tabla".
  - Clave desconocida (también en `source`) junto con el dato que falta → 2 errores.
  - Suma 110 g. Kcal 50 frente a 60 (válido) y 60,5 (no válido); 400 frente a 440 (válido) y 441 (no válido). Agua con todo a 0.
  - Mal formado y repetido → ambos errores. Tabla inexistente, `[]`, `undefined` o `null` (archivo vacío) → sin errores. Un objeto, un texto o un número → error de lista.
  - (RF-1–RF-7)
- `nutrition-table.test.ts` (`resolveFoodRef`): "" y "   " → none; " salmon-crudo " → found; "Salmon-crudo" → notFound; 123 → notFound "123"; `[1]`, `true` → notFound. (RF-9, RF-10)
- `dish-schema.test.ts` (ampliado):
  - `food` aceptado con cualquier valor.
  - Clave desconocida en un ingrediente publicado → error con ruta `ingredients.N.<clave>`. Con gramos bajo una clave mal escrita → 2 errores.
  - El esquema de borrador ignora claves desconocidas.
  - Sin regresiones: los tests de la 001 siguen pasando.
  - (RF-8, RF-11, RF-12, RF-28)
- `nutrition.test.ts` (`buildNutrition`):
  - 220 g × 20 g/100 g ÷ 2 = 22 g. Ingrediente de 7,25 g calculado con 7,25. Vino 100 g con alcohol 10 → 35 kcal por ración. Kcal desde macros, no desde `food.kcal`.
  - Mismo alimento dos veces → una línea en "Fuentes", en orden de primera aparición. "Al gusto" con alimento existente no cuenta ni sale en "Fuentes". Todos "al gusto" → hidden.
  - Borradores: "faltan Pepino, Edamame"; "faltan las raciones"; "faltan las raciones y Pepino"; sin ingredientes o mezcla → "faltan los ingredientes"; 0 g; "al gusto" con gramos; "(sin nombre, n.º 3)" dentro de grupos; sin nombre pero válido → values; "al gusto" con alimento inexistente o clave desconocida → ignorado; alimento "" o 123 → en la lista; todos "al gusto" y sin raciones → incomplete.
  - (RF-14–RF-18, RF-23–RF-28)
- `catalog.test.ts` (ampliado, con `foodIndex` en `test-fixtures.ts`):
  - Ingrediente sin alimento, "alimento no encontrado: Salmon-crudo" y "al gusto" con alimento inexistente en un publicado → errores con ruta `.food`. 0 g + sin alimento → 2 errores.
  - Quinto ingrediente sin nombre → "ingrediente (sin nombre, n.º 5)" también en un error de la 001.
  - Un borrador con enlaces que faltan no da errores. Un publicado válido trae `nutrition.kind === 'values'`.
  - `formatAllErrors` junta tabla y platos en un texto.
  - Tabla vacía + platos solo con "al gusto" → sin errores.
  - (RF-6, RF-9–RF-13, RF-29)
- Los fixtures de la 001 (`validDishData`) pasan a enlazar sus ingredientes con alimentos de `foodIndex` de prueba, para que los tests existentes sigan en verde.

## 9. Contenido: tabla y enlaces de los 3 platos provisionales
- Los alimentos necesarios son los ingredientes con gramos de `poke-de-salmon`, `hamburguesa-de-ternera` y `pollo-teriyaki`: unos 27 distintos (la salsa de soja se repite). El borrador `lasana-de-calabacin` **no se enlaza**: sirve de ejemplo de "Macros incompletas" (raciones 20 + ingredientes sin alimento).
- **Fuente** (decisión del usuario, ajustada durante T6): BEDCA es la fuente preferente. Se usa USDA FoodData Central si el alimento no está en BEDCA, si a la entrada de BEDCA le falta algún dato necesario, o si la entrada de BEDCA no pasa la comprobación de kcal. Caso real: zanahoria cruda, BEDCA 2424, con una diferencia de 10,3 frente a un margen de 10, porque la fórmula cuenta la fibra a 4 kcal/g. Se deja un comentario YAML con el motivo cuando se descarta BEDCA.
- **kcal de BEDCA**: BEDCA solo publica kJ. Se copia la cifra en kcal que muestra su web (0,24 · kJ redondeado a entero) y se anota el kJ en un comentario YAML (p. ej. `kcal: 182  # BEDCA: 762 kJ`).
- Por cada alimento, Claude aplica esa regla de fuente. Elige siempre la entrada en la forma en que el alimento entra en la receta (p. ej. arroz en crudo, atún escurrido) y copia kcal, proteínas, hidratos y grasas (y la fibra, si es de BEDCA, para sumarla) junto con la referencia. **No se inventa ni se aproxima ningún valor.** Si un alimento no aparece, o a su entrada le falta un dato, la tarea **para y pregunta** al usuario (RNF-5). Ejemplos de riesgo: "salsa de soja baja en sal", "pan de hamburguesa integral", "edamame".
- Si un alimento no pasa la comprobación de kcal (RF-2), también se para: no se ajustan valores para que pase (caso límite de fibra / edulcorantes → `/sdd-change`).
- El usuario revisa la tabla completa antes de cerrar la spec (criterio de finalización).

## 10. Cobertura de RF
| RF | Dónde |
|---|---|
| RF-1–RF-5 | `nutrition-table.ts` (`foodSchema`, `validateFoodTable`), `exact.ts` |
| RF-6, RF-7 | `validateFoodTable` (`exists`, no lista), colección `nutrition`, `src/data/catalog.ts` |
| RF-8, RF-11 | `dish-schema.ts` (`food`, claves desconocidas) |
| RF-9, RF-10 | `resolveFoodRef`, `validateCatalog` |
| RF-12 | `validateCatalog`, `formatAllErrors`, `src/data/catalog.ts` |
| RF-13 | `describeField` / `ingredientLabel` en `catalog.ts`, `buildNutrition` |
| RF-14–RF-18 | `buildNutrition`, `exact.ts` |
| RF-19–RF-23 | `MacrosPanel.astro`, `formatMacroGrams`, `formatKcal`, `buildNutrition` (sources), `platos/[id].astro` |
| RF-24 | `buildNutrition` (hidden), `MacrosPanel` |
| RF-25–RF-28 | `buildNutrition`, esquema de ingrediente de borrador |
| RF-29 | `validateCatalog` (borradores sin errores de enlace), `src/data/catalog.ts` (errores de tabla siempre) |
| RNF-1, RNF-2, RNF-6 | `MacrosPanel` (textos, rejilla, `<details>`) |
| RNF-3 | sin red: tabla local + funciones puras |
| RNF-4 | un `foods.yaml`; `food` en el YAML del plato |
| RNF-5 | proceso de la sección 9 + revisión del usuario |
