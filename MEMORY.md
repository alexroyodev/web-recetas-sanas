# MEMORY.md — Platos Sanos
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Astro 7 en la raíz, con Vitest (`npm test`), `npx astro check` y build en verde. Commits: los hace el usuario. Constitución aprobada (2026-11-23).
- 001-dish-catalog: IMPLEMENTADA y VALIDADA (2026-11-23). Contenido: 3 platos + 1 borrador PROVISIONALES y sin foto; la rama con foto real aún no se ha visto en navegador.
- 002-macro-calculation: IMPLEMENTADA (T1–T10, 2026-11-26; 373 tests). Pendiente: validación del reviewer y revisión de `data/nutrition/foods.yaml` (26 alimentos) por el usuario. Macros por ración: poke 614 / 31,2 / 64,9 / 25,5; hamburguesa 395 / 37,8 / 38,4 / 10,1; pollo 505 / 38,6 / 61,4 / 11,7 (poke y hamburguesa comprobados a mano).
- Arquitectura: lógica pura en src/lib/ (text, format, exact, dish-schema, nutrition-table, nutrition, catalog); colecciones `z.unknown()` + validación propia (`validateFoodTable`, `validateCatalog`) vía src/data/catalog.ts, con un único mensaje de errores; borradores solo en `astro dev`; panel en src/components/MacrosPanel.astro.
- Astro 7: loader `glob` desde `astro/loaders`; id = nombre del archivo vía `generateId`. Data store en node_modules/.astro/. Con un build fallido en Windows puede salir `Assertion failed ... UV_HANDLE_CLOSING`: es ruido, el error real va antes.

## Decisiones (y por qué)
- Web estática con Astro y platos como archivos en el repo: contenido que cambia poco, SEO, hosting gratis, sin base de datos.
- Macros desde una tabla nutricional local: reproducibles y sin depender de una API en cada build.
- Vídeos de creadores por embed oficial: sin problemas de derechos y las visitas cuentan para el creador.
- Hidratos TOTALES (con fibra): es lo que da USDA ("by difference"); en BEDCA se suman disponibles + fibra, para que ambas fuentes sean comparables.
- BEDCA preferente (base española); USDA si el alimento no está, le falta un dato o no pasa la comprobación de kcal (motivo en un comentario del YAML).
- Kcal de BEDCA = la cifra que muestra su web (0,24 · kJ redondeado), con el kJ en un comentario: BEDCA solo publica kJ.
- Aritmética con fracciones BigInt (src/lib/exact.ts): redondeo exacto al mostrar, sin errores de coma flotante (0,1 + 0,2).
- La tabla es una colección `glob` con `z.unknown()`: así los errores son nuestros (en español y juntos con los de los platos) y no los de Zod/Astro.

## Aprendizajes y errores a evitar
- `create-astro` sin nombre crea una subcarpeta aleatoria: el proyecto debe vivir en la raíz.
- `astro/zod` = Zod v4: errores en `error.issues[]`; mensajes propios con `{ error }` (sin él salen en inglés). Texto opcional recortado: `z.preprocess(normalizeText, z.string().optional())`.
- Zod v4 salta `refine`/`superRefine` si el objeto ya tiene errores: para validaciones cruzadas usar `{ when }`. No usar `z.union` en ingredientes (da un `invalid_union` sin ruta).
- YAML de platos: en `{ ... }` una coma parte el valor; un texto con comas va entre comillas.
- USDA con DEMO_KEY: límite de ~10 peticiones/hora. Las entradas Foundation pueden no traer energía ni macros: usar SR Legacy.
- La fórmula 4/4/9 no cuenta la fibra ni el ácido acético: zanahoria y brócoli de BEDCA no pasan la comprobación de kcal; los vinagres nunca pasan (van "al gusto").
- Chrome DevTools: `resize_page` no baja de ~500 px; para 375 px usar `emulate` con viewport `375x812x2,mobile`.

## Próximos pasos (specs previstas, en este orden)
1. Sustituir los platos provisionales por reales, con al menos una foto propia (verificar la rama con foto y su alt).
2. 003-creator-videos: vídeos de creadores incrustados en cada plato, añadidos a mano.
3. 004-creator-submissions: formulario de envío de vídeos + cola de moderación.
- Ideas aparcadas y huecos detectados (001 y 002): en docs/backlog.md.
