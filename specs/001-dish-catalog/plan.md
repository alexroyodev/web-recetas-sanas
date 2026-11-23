# Plan 001 — Catálogo de platos (ficha y listado)

Spec: `specs/001-dish-catalog/spec.md` (aprobada). Sin dependencias nuevas: solo Astro 7.4, Zod (`astro/zod`), TypeScript y Vitest, ya instalados.

> **A verificar con la documentación en la implementación** (marcado como [VERIFICAR] en el texto): API de Content Collections en Astro 7 (archivo `src/content.config.ts`, `defineCollection`, loader `glob`, soporte de YAML, forma del `id`), versión de Zod que expone `astro/zod` (v3 o v4: cambia el API de errores), `import.meta.glob` con imágenes + componente `<Image>`, comportamiento de `src/pages/404.astro` en `astro dev` y en Vercel.

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad | RF |
|---|---|---|
| `src/lib/text.ts` | `normalizeText`, `nameKey`, `compareDishNames` (puras) | RF-5, RF-20, RF-23 |
| `src/lib/format.ts` | `formatGrams`, `formatIngredientLine` (puras) | RF-8, RF-9 |
| `src/lib/dish-schema.ts` | Esquema Zod estricto de plato publicado y tipos `Dish`, `Ingredient`, `IngredientGroup` | RF-1, RF-3, RF-5, RF-6, RF-7, RF-10, RF-13, RF-22 |
| `src/lib/catalog.ts` | `validateCatalog`, `toDraftView`, `selectVisibleDishes`, `formatValidationErrors` (puras) | RF-4, RF-20, RF-22–RF-31 |
| `src/lib/*.test.ts` | Tests Vitest de cada módulo | todos los de lógica |
| `src/lib/test-fixtures.ts` | Platos de prueba (válidos, inválidos, borradores) como objetos TS; solo los usan los tests | RF-22–RF-31 |
| `src/content.config.ts` | Colección `dishes` con esquema **laxo** [VERIFICAR] | RF-26, RF-29 |
| `src/content/dishes/<id>.yaml` | Un archivo por plato; el nombre del archivo es el **identificador** | RF-14, RF-24 |
| `src/assets/dishes/` | Fotos propias de los platos (jpg/png/webp) | RF-3, RF-4 |
| `src/assets/plato-sin-foto.svg` | Imagen genérica, SVG hecho a mano | RF-16, RNF-3 |
| `src/data/catalog.ts` | Puente con Astro (no puro): lee la colección y las fotos, llama a `validateCatalog`, lanza error si hay fallos, aplica el modo (dev/publicado) | RF-22, RF-25, RF-27, RF-28 |
| `src/layouts/Layout.astro` | `lang="es"`, `<title>` por página, viewport, estilos base móviles | RNF-1, RNF-2 |
| `src/components/DishPhoto.astro` | Foto o imagen genérica con su `alt` | RF-16, RNF-3 |
| `src/components/DishCard.astro` | Tarjeta del listado | RF-18, RF-19, RF-28, RF-30 |
| `src/components/IngredientList.astro` | Lista única o por grupos | RF-8, RF-11, RF-12 |
| `src/components/DraftBadge.astro` | Etiqueta "Borrador" | RF-28 |
| `src/pages/index.astro` | Listado (sustituye a la plantilla) | RF-18–RF-21 |
| `src/pages/platos/[id].astro` | Ficha (`getStaticPaths`) | RF-14, RF-15, RF-17, RF-27, RF-28 |
| `src/pages/404.astro` | "Plato no encontrado" + enlace al listado | RF-17 |
| Se eliminan | `src/components/Welcome.astro`, `src/assets/astro.svg`, `src/assets/background.svg` | — |

## 2. Formato de un plato (YAML) y esquemas Zod

Ejemplo de `src/content/dishes/pollo-teriyaki.yaml`:
```yaml
name: Pollo teriyaki
draft: false            # opcional; true = borrador
inspiredBy: Restaurante X  # opcional, solo texto
description: Versión ligera del clásico, con salsa casera sin azúcar añadido.
totalMinutes: 30
difficulty: fácil       # fácil | media | difícil
servings: 2
photo: pollo-teriyaki.jpg  # opcional; nombre de archivo dentro de src/assets/dishes/
ingredients:            # o lista de ingredientes, o lista de grupos { title, items }
  - { name: Contramuslo de pollo, grams: 300 }
  - { name: Huevo, grams: 60, note: 1 huevo grande }
  - { name: Sal, toTaste: true }
steps:
  - Corta el pollo en dados.
  - ...
```

### 2.1 Esquema de la colección (laxo) — `src/content.config.ts` [VERIFICAR]
Todos los campos `z.unknown().optional()` (más `passthrough`/equivalente), para que **ningún** archivo haga fallar la colección. Así los borradores incompletos nunca rompen la web (RF-29) y toda la validación real ocurre en `src/lib/` (RF-25).

### 2.2 Esquema estricto — `src/lib/dish-schema.ts` (`publishedDishSchema`)
- `trimmedText` = `z.preprocess(normalizeText, z.string())` → texto vacío o con solo espacios = ausente (RF-5).
- `name`: `trimmedText` obligatorio (RF-1).
- `description`: `trimmedText`, longitud 1–160 contada en caracteres Unicode (`[...s].length`) (RF-1).
- `totalMinutes`: entero > 0. `servings`: entero 1–12. `difficulty`: `enum(['fácil','media','difícil'])` (RF-1).
- `inspiredBy`: `trimmedText` opcional (RF-2, RF-5).
- `photo`: texto opcional; regla propia: si parece enlace (`/^[a-z][a-z0-9+.-]*:|^\/\//i`) → error "la foto debe ser un archivo del proyecto, no un enlace" (RF-3). La existencia se comprueba en `validateCatalog` (RF-4), no en el esquema.
- `ingredient`: `{ name: trimmedText, grams?: number > 0 (finito, admite decimales), toTaste?: literal(true), note?: trimmedText }` + refinamiento: exactamente uno de `grams` / `toTaste` (RF-6, RF-22: "al gusto" con gramos = error; sin ninguno = error).
- `group`: `{ title: trimmedText, items: array(ingredient).min(1) }` (RF-10, RF-22).
- `ingredients`: `union([array(ingredient).min(1), array(group).min(1)])` y refinamiento previo que detecta mezcla (elementos con `items` y sin `items` en la misma lista) → error "no se pueden mezclar ingredientes sueltos y grupos" (RF-10, RF-22).
- `steps`: `array(trimmedText).min(1)` (RF-13; un paso vacío falla).
- `draft`: `boolean` opcional (por defecto `false`). Un valor que no sea `true`/`false` es error del campo `draft` (RF-26).
- Tipos exportados con `z.infer`: `Dish` (+ `id`), `Ingredient`, `IngredientGroup`.
- [VERIFICAR] API de errores de Zod (v3 `ZodError.issues` con `path` / v4 equivalente) para traducir cada fallo a `{ field, message }` en español.

## 3. Funciones puras de `src/lib/`

```ts
// text.ts
normalizeText(value: unknown): string | undefined
nameKey(name: string): string            // clave de comparación
compareDishNames(a: string, b: string): number

// format.ts
formatGrams(grams: number): string        // 12.5 → "12,5 g"; 60 → "60 g"; 7.25 → "7,3 g"
formatIngredientLine(i: Ingredient): string

// catalog.ts
type RawDishEntry = { id: string; data: Record<string, unknown> };
type ValidationError = { dishId: string; dishName?: string; field: string; message: string };
type DraftDish = { id: string; isDraft: true } & Partial<Dish>;
type Catalog = { published: Dish[]; drafts: DraftDish[]; errors: ValidationError[] };

validateCatalog(entries: RawDishEntry[], availablePhotos: ReadonlySet<string>): Catalog
toDraftView(entry: RawDishEntry, availablePhotos: ReadonlySet<string>): DraftDish
selectVisibleDishes(catalog: Catalog, opts: { includeDrafts: boolean }): (Dish | DraftDish)[]
formatValidationErrors(errors: ValidationError[]): string
```

## 4. Algoritmos (pseudocódigo)

**normalizeText**: si no es string → `undefined`; `trim()`; si queda `""` → `undefined`; si no, el texto recortado.

**nameKey** (RF-23; ñ ≠ n, sin mayúsculas ni tildes):
```
s = toLocaleLowerCase('es')(trim(name))
s = s.replaceAll('ñ', '\u0000')           // proteger la ñ
s = s.normalize('NFD').replace(/\p{M}/gu, '')   // quitar tildes y diéresis
s = s.replaceAll('\u0000', 'ñ')
```

**compareDishNames** (RF-20): `new Intl.Collator('es', { sensitivity: 'base' }).compare(a, b)` (el collator español de ICU ordena ñ tras n y trata ñ ≠ n; Node trae ICU completo). Los tests fijan el comportamiento ("Pina" < "Pinza" < "Piña"; "avena" < "Ávila" < "avión").

**formatGrams** (RF-9; redondeo hacia arriba en empates, sin errores de coma flotante):
```
d = String(grams)                     // representación decimal más corta, p. ej. "7.25", "1.45"
si d contiene 'e' → d = grams.toFixed(10) sin ceros finales  // caso extremo
[ent, dec = ""] = d.split('.')
si dec.length <= 1 → r = d
si no: decimales = enteros(ent + dec[0]); si dec[1] >= '5' → +1   // half-up sobre el texto
       r = decimales / 10 reconstruido como texto
quitar ",0"; sustituir '.' por ','; añadir " g"
```
Alternativa descartada: `toFixed(1)` / `Math.round(x*10)/10`, porque `1.45` en binario es 1.4499… y daría "1,4".

**formatIngredientLine** (RF-8): `cantidad = toTaste ? "al gusto" : formatGrams(grams)`; `${name} — ${cantidad}` + (note ? ` (${note})` : "").

**validateCatalog** (RF-22–RF-25, RF-31):
```
para cada entrada:
  isDraft = data.draft === true
  si data.draft existe y no es booleano → error (field "draft")
  si isDraft → drafts.push(toDraftView(entrada)); continuar        // RF-29: sin errores
  r = publishedDishSchema.safeParse(data)
  si falla → errors += cada issue → { dishId: id, dishName: normalizeText(data.name), field: path, message }
  si ok:
     si photo y no está en availablePhotos → error field "photo" (RF-4)
     si no hay errores de este plato → published.push({ id, ...r.data })
duplicados (RF-23): agrupar published (y los que fallaron pero tienen nombre válido) por nameKey;
  cada grupo con >1 → un error por plato con el nombre repetido y los ids implicados
published.sort(compareDishNames)
devolver { published, drafts, errors }   // nunca lanza: acumula TODO (RF-25)
```
Al pasar un borrador a `draft: false`, entra por la rama estricta sin código adicional (RF-31). Los borradores no participan en la comprobación de duplicados (RF-29, caso límite aprobado).

**toDraftView** (RF-29, RF-30): valida **campo a campo** con los subesquemas del esquema estricto; un campo inválido o ausente queda `undefined` (y por tanto no se muestra en local). Ingredientes: se conservan solo los válidos (y los grupos válidos); pasos: solo los no vacíos; foto: solo si es local y existe.

**selectVisibleDishes** (RF-20, RF-27, RF-28, RF-30): `includeDrafts=false` → solo `published`. `true` → `published` + `drafts`, ordenados juntos por `compareDishNames`; los borradores sin nombre al final, entre sí por `id`.

**formatValidationErrors** (RF-24, RF-25): un único texto, una línea por error: `Plato "<nombre>" (<id>): <campo> — <mensaje>`; si no hay nombre: `Plato <id>: <campo> — <mensaje>`. Cabecera: `N errores en M platos`.

## 5. Puente con Astro — `src/data/catalog.ts` (no puro, sin tests unitarios)
```
entries = await getCollection('dishes')                         // [VERIFICAR]
photos  = import.meta.glob('/src/assets/dishes/*.{jpg,jpeg,png,webp}', { eager: true })  // [VERIFICAR]
availablePhotos = Set(nombres de archivo de photos)
catalog = validateCatalog(entries.map(e => ({ id: e.id, data: e.data })), availablePhotos)
si catalog.errors.length → throw new Error(formatValidationErrors(catalog.errors))
includeDrafts = import.meta.env.DEV
export getVisibleDishes(), getDish(id), getPhoto(fileName)
```
Memoizado a nivel de módulo (una sola validación por build). Lo llaman `index.astro` y `getStaticPaths` de `platos/[id].astro`, así que un plato inválido hace fallar `astro build` y muestra el error en `astro dev` (RF-22).

## 6. Interfaz
- **Listado** (`/`): rejilla de `DishCard` (1 columna a 375 px, más en pantallas anchas). Tarjeta = `DishPhoto`, nombre (o "(Sin nombre)"), restaurante si existe (sin hueco si no), "30 min", dificultad y `DraftBadge` si es borrador; toda la tarjeta es un enlace a `/platos/<id>/`. Si la lista está vacía: "Aún no hay platos". (RF-16, RF-18–RF-21, RF-28, RF-30)
- **Ficha** (`/platos/<id>/`): nombre, `DraftBadge`, `DishPhoto`, restaurante, descripción, tiempo, dificultad, "Para N raciones", `IngredientList`, pasos en `<ol>`. Sin recálculos (RF-14, RF-15). En un borrador, los campos `undefined` no se pintan.
- **IngredientList**: con grupos → `<h3>` título + `<ul>`; sin grupos → un único `<ul>`; cada `<li>` = `formatIngredientLine` (RF-8, RF-11, RF-12).
- **DishPhoto**: foto con `<Image>` de Astro y `alt` = nombre del plato; si no hay foto, `plato-sin-foto.svg` con `alt="Plato sin foto"` (RF-16, RNF-3). [VERIFICAR] uso de `<Image>` con módulos de `import.meta.glob`.
- **404** (`src/pages/404.astro`): "Plato no encontrado" + enlace "Ver todos los platos" a `/`. En el sitio estático, Astro genera `404.html` y Vercel lo sirve para cualquier ruta inexistente, incluida la de un borrador (que no tiene página en la web publicada) (RF-17). [VERIFICAR] en Vercel y con `astro preview`.
- **Imagen genérica**: SVG escrito a mano en el proyecto (círculo de plato + cubiertos, colores neutros, `viewBox` cuadrado, sin texto). Propia y sin derechos de terceros (constitución, punto 6).
- Estilos: CSS en los componentes con `<style>`, sin librerías nuevas. Imágenes `max-width: 100%` y textos con `overflow-wrap: anywhere` para cumplir RNF-2.

## 7. Decisiones (con la alternativa descartada)
1. **Validación agregada en una función pura (`validateCatalog`) + esquema laxo en la colección.** Descartado: validar con el esquema de la colección (estricto o con `superRefine`). Ese esquema valida archivo por archivo, no ve duplicados entre platos (RF-23), corta en el primer archivo que falla (RF-25) y rompería con borradores incompletos (RF-29).
2. **Un esquema estricto + vista de borrador campo a campo** (reutilizando los subesquemas). Descartado: dos esquemas completos (estricto y "todo opcional"), porque duplica reglas y se desincronizan.
3. **Modo según `import.meta.env.DEV`**: borradores solo en `astro dev`. `astro build` (también en el equipo del autor) y `astro preview` = web publicada, sin borradores (RF-27, RF-28). Descartado: variable de entorno `SHOW_DRAFTS`, porque se puede dejar activada por error y publicar borradores.
4. **"La vista local no se genera" (RF-22) = en `astro dev` las páginas lanzan el error con el mensaje completo** (pantalla de error de Astro). El servidor de desarrollo no puede "no arrancar" sin código específico. **Requiere aprobación.**
5. **Fotos como nombre de archivo en `src/assets/dishes/` + conjunto de fotos disponibles pasado al validador.** Así la función sigue siendo pura (sin leer archivos) y los errores de foto se agregan con el resto (RF-3, RF-4, RF-25). Descartado: el helper `image()` del esquema de Astro, porque falla por su cuenta (no se agrega), rompería borradores con foto inexistente y no da nuestro mensaje.
6. **Platos en YAML** (`.yaml`, un archivo por plato, sin cuerpo Markdown). Más fácil de escribir a mano que JSON, y los pasos quedan como lista validable. Descartado: Markdown con los pasos en el cuerpo, porque no permite validar paso a paso (paso vacío) ni separar ingredientes. [VERIFICAR] soporte de YAML en el loader `glob` sin dependencias. **Requiere aprobación** (formato de los datos = esquema de platos, CLAUDE.md).
7. **"Al gusto" como `toTaste: true`** (sin gramos). Descartado: `grams: "al gusto"`, porque mezcla tipos y complica la spec 002.
8. **Orden con `Intl.Collator('es')`**, igualdad con `nameKey` propia. Descartado: ordenar por `nameKey`, que no garantiza el orden español completo.
9. **Identificador = nombre del archivo** (dirección `/platos/<id>/`). Descartado: generar el identificador desde el nombre del plato, porque cambiaría la URL al renombrar el plato y no existiría en platos sin nombre (RF-24).

## 8. Estrategia de tests (Vitest)
- Tests primero, en `src/lib/*.test.ts`. Solo la lógica pura; las páginas se verifican a mano con Chrome DevTools (375 px).
- `text.test.ts`: `normalizeText` ("", "   ", " a " → "a", no string → undefined). `nameKey`: "Pollo teriyaki" = "pollo teriyáki"; "Pina" ≠ "Piña". `compareDishNames`: "Pina" < "Pinza" < "Piña" < "Pizza"; mayúsculas y tildes no alteran el orden. (RF-5, RF-20, RF-23)
- `format.test.ts`: 60 → "60 g"; 12.5 → "12,5 g"; 7.25 → "7,3 g"; 1.45 → "1,5 g"; 2.04 → "2 g"; 0.05 → "0,1 g"; 1000 → "1000 g"; las cuatro variantes de línea de RF-8. (RF-8, RF-9)
- `dish-schema.test.ts`: un test por cada caso límite de la spec (raciones 0/13/2,5; tiempo 0/decimal; descripción vacía/161 caracteres; dificultad inválida; ingrediente sin nombre, 0 g, sin gramos ni "al gusto", "al gusto" con gramos; mezcla de grupos; grupo sin título / sin ingredientes; paso vacío o solo espacios; foto como enlace). (RF-1, RF-3, RF-5, RF-6, RF-10, RF-13, RF-22)
- `catalog.test.ts`, con `test-fixtures.ts`: varios platos inválidos → todos los errores en una llamada (RF-25); plato sin nombre identificado por id (RF-24); foto inexistente (RF-4); duplicados con tildes/mayúsculas (RF-23); duplicado borrador-publicado no da error (RF-29); borrador incompleto o con raciones = 20 → sin errores y campo `undefined` (RF-29); borrador pasado a publicado → errores (RF-31); `selectVisibleDishes` con y sin borradores, borradores sin nombre al final (RF-20, RF-27, RF-28, RF-30); listado vacío (RF-21: lista vacía).
- Verificación manual (tarea final): `npm run build` sin borradores en `dist/`; `npm run dev` con la etiqueta "Borrador"; un plato inválido temporal rompe build y dev con el mensaje; 404; vista de 375 px.

## 9. Contenido de ejemplo
- Los **inválidos** solo como fixtures de test (`src/lib/test-fixtures.ts`): en el contenido real romperían la web. Para la comprobación manual se añade uno temporal y se borra.
- Para los criterios de finalización hacen falta 3 platos publicados y 1 borrador en `src/content/dishes/`: uno con grupos y gramos con decimales, uno sin foto y uno con ingrediente "al gusto". Sin macros ni datos nutricionales (no aplican en esta spec). **Requiere aprobación**: ¿son contenido provisional marcado como ejemplo, que se sustituirá por platos reales elegidos por el usuario, o el usuario facilita ya sus platos? Para las fotos, el usuario aporta al menos 1 foto propia; si no, solo se prueba el caso "sin foto" y la foto se valida más adelante. Nunca fotos ajenas.

## 10. Cobertura de RF
| RF | Dónde |
|---|---|
| RF-1, RF-2 | `dish-schema.ts`; ficha y tarjeta |
| RF-3, RF-4 | `dish-schema.ts` (enlace), `validateCatalog` (existencia), `catalog.ts` de datos (fotos disponibles) |
| RF-5 | `normalizeText` + `trimmedText` |
| RF-6, RF-7, RF-10 | `dish-schema.ts` |
| RF-8, RF-9 | `format.ts`, `IngredientList` |
| RF-11, RF-12 | `IngredientList` |
| RF-13 | `dish-schema.ts`, ficha |
| RF-14, RF-15 | `platos/[id].astro` |
| RF-16 | `DishPhoto`, `plato-sin-foto.svg` |
| RF-17 | `404.astro` + `getStaticPaths` sin borradores |
| RF-18–RF-21 | `index.astro`, `DishCard`, `selectVisibleDishes`, `compareDishNames` |
| RF-22–RF-25 | `validateCatalog`, `formatValidationErrors`, `src/data/catalog.ts` |
| RF-26–RF-31 | `validateCatalog`, `toDraftView`, `selectVisibleDishes`, `import.meta.env.DEV`, `DraftBadge` |
| RNF-1–RNF-3 | `Layout.astro`, estilos, `DishPhoto` |
| RNF-4 | un YAML + su foto por plato; `availablePhotos` por glob |
| RNF-5 | fuera del sistema (revisión manual del autor) |
