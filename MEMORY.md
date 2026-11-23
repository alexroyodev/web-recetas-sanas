# MEMORY.md — Platos Sanos
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Astro 7 en la raíz, con Vitest (`npm test`), `npx astro check` y build en verde. Repo git iniciado (sin commits).
- Constitución aprobada (2026-11-23).
- Spec 001-dish-catalog: IMPLEMENTADA (2026-11-23). Validación: APROBADO CON PENDIENTES (solo verificación en navegador, ver docs/backlog.md). 179 tests. Contenido: 3 platos + 1 borrador PROVISIONALES y sin foto.
- Arquitectura 001: lógica pura en src/lib/ (text, format, dish-schema, catalog); colección `z.unknown()` + validación propia `validateCatalog` vía src/data/catalog.ts; borradores solo en `astro dev`; 404 → dist/404.html.
- Sin commits todavía: los hace el usuario.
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
1. Verificar 001 en navegador (MCP Chrome DevTools) y sustituir los platos provisionales por reales.
2. 002-macro-calculation: macros por ración a partir de los ingredientes.
3. 003-creator-videos: vídeos de creadores incrustados en cada plato, añadidos a mano.
4. 004-creator-submissions: formulario de envío de vídeos + cola de moderación.
- Ideas aparcadas (selector de raciones, buscar por ingredientes, filtros por macros, original vs. sana) y huecos de la 001: en docs/backlog.md.
