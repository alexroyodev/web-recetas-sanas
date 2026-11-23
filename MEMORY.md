# MEMORY.md — Platos Sanos
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Astro 7 en la raíz, con Vitest (`npm test`), `npx astro check` y build en verde. Repo git iniciado (sin commits).
- Constitución aprobada (2026-11-23).
- Spec 001-dish-catalog: IMPLEMENTACIÓN COMPLETA (T1-T10) + correcciones de validación vuelta 1 (RF-25 dentro de una entrada, mensajes en español, solo `*.yaml`) y vuelta 2 (colección `z.unknown()`: YAML vacío/texto/lista = error en español del plato junto a los demás; `photo`/`inspiredBy` no texto = error); PENDIENTE DE REVALIDAR (/sdd-validate). Lógica pura en src/lib/ (text, format, dish-schema, catalog, test-fixtures; DraftDish = { id, isDraft: true } + campos válidos, distinguir con `'isDraft' in dish`); colección laxa + puente src/data/catalog.ts; Layout, DishCard, DishPhoto, DraftBadge, IngredientList; páginas index, platos/[id] (getStaticPaths con getVisibleDishes: borradores solo en dev) y 404 ("Plato no encontrado" → dist/404.html, que sirven astro preview y Vercel). Contenido: 3 publicados + 1 borrador PROVISIONALES y sin foto. Verificado por build/preview/dev + HTTP: borrador fuera de dist/ y del listado, 404 en su dirección y en inexistentes, "Aún no hay platos" con todo en borrador, 2 inválidos rompen el build con un único mensaje. PENDIENTE: comprobación visual en navegador (escritorio y 375 px) de listado, fichas y 404, y ver el overlay de error de astro dev (el mensaje completo sí sale en el log).
- Astro 7: loader `glob` desde `astro/loaders`; id = nombre del archivo vía `generateId` (el id por defecto es un slug y lo sobrescribe un campo `slug`). El data store vive en node_modules/.astro/. Con un build fallido en Windows Node puede imprimir `Assertion failed ... UV_HANDLE_CLOSING` al salir: es ruido, el error real va antes.

## Decisiones (y por qué)
- Web estática con Astro: contenido que cambia poco, SEO bueno y hosting gratis.
- Platos como archivos en el repo: añadir uno = un archivo + push. Sin base de datos para el catálogo.
- Macros calculadas desde una tabla nutricional local: reproducibles y sin depender de una API en cada build.
- Vídeos de creadores por embed oficial: sin problemas de derechos y las visitas cuentan para el creador.

## Aprendizajes y errores a evitar
- `create-astro` sin nombre crea una subcarpeta aleatoria: el proyecto debe vivir en la raíz.
- `astro/zod` = Zod v4 (4.6.7): errores en `error.issues[]` con `path` y `message`; mensajes propios con `{ error }`. Para texto opcional recortado usar `z.preprocess(normalizeText, z.string().optional())` (con `.optional()` fuera, "   " falla).
- YAML de platos: en `{ ... }` (flujo) una coma parte el valor; un texto con comas va entre comillas.
- Zod v4 salta `refine`/`superRefine` si el objeto ya tiene errores: para validaciones cruzadas usar `{ when }` (RF-25). `z.object`/`z.string` sin `{ error }` dan mensajes en inglés.
- Ingredientes: no usar `z.union` (en v4 da un único error `invalid_union` sin ruta); se detecta lista vs. grupos y se valida con el esquema que toca, para que el error apunte a `ingredients.N.campo`.

## Próximos pasos (specs previstas, en este orden)
1. 001-dish-catalog: ficha de plato (ingredientes, pasos, raciones) y listado.
2. 002-macro-calculation: macros por ración a partir de los ingredientes.
3. 003-creator-videos: vídeos de creadores incrustados en cada plato, añadidos a mano.
4. 004-creator-submissions: formulario de envío de vídeos + cola de moderación.
5. Más adelante: filtros por macros, versión "original vs. sana" del mismo plato.
- Idea aparcada (la quiere el usuario, fuera de 001): selector de raciones en la ficha que reescale los gramos solos. Candidata a spec propia tras 002 (escalar también macros).
