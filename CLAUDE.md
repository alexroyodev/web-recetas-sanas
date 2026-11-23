# CLAUDE.md — Platos Sanos (nombre provisional)

Web de recetas: platos de restaurante elegidos a mano, recreados en versión sana, con ingredientes en gramos, pasos y macros por ración. Cada plato puede tener vídeos de creadores (TikTok, Instagram, YouTube) aprobados manualmente.

## Stack y estructura
- Astro + TypeScript (modo estricto). Web estática; desplegada en Vercel.
- `src/content/dishes/`: un archivo por plato (Content Collections, esquema validado con Zod).
- `src/lib/`: lógica pura (cálculo de macros, escalado de raciones). Sin DOM, sin red, sin I/O.
- `data/nutrition/`: tabla nutricional local (BEDCA / USDA) con la fuente de cada alimento.
- `docs/constitution.md`: principios innegociables. `specs/NNN-nombre/`: spec, plan y tareas.

## Comandos
- Desarrollo: `npm run dev` · Build: `npm run build` · Tipos: `npx astro check`
- Tests: `npm test` (Vitest)

## Convenciones
- Código, y nombres en inglés; interfaz, specs y documentación en español.
- Los commits los hago yo, Claude no hace ninguno.
- Gramos en crudo como unidad base. Macros redondeadas solo al mostrarlas, nunca al calcular.
- Vídeos siempre incrustados con el embed oficial de la plataforma (guardamos la URL, nunca el archivo).

## Reglas de dominio / trampas conocidas
- Las macros son estimaciones: cada ingrediente debe enlazar a un alimento de `data/nutrition/`; si no existe, se para y se pregunta.
- Kcal = 4·proteína + 4·carbohidratos + 9·grasa (+ 7·alcohol si aplica). Comprobar coherencia con la kcal de la tabla.
- Fotos: solo propias. Nunca imágenes de restaurantes ni de Google.

## Forma de trabajar (SDD)
- Lee `docs/constitution.md`, `MEMORY.md` y la spec activa antes de tocar código.
- Toda funcionalidad pasa por el flujo de la skill `sdd` (comandos `/sdd-*`). Cambios triviales (typos, estilos) no necesitan spec.
- Una tarea cada vez. Al terminar: resume cambios y decisiones que deba revisar yo.

## Límites
- ✅ Siempre: tests en verde antes de cerrar una tarea; actualizar `MEMORY.md` al terminar.
- ⚠️ Pregunta antes: dependencias nuevas, servicios externos (Supabase, analítica…), cambios en el esquema de platos.
- 🚫 Nunca: claves o tokens en el repo, descargar o resubir vídeos de terceros, inventar valores nutricionales.

## Verificación
- `npm test` y `npx astro check` en verde. Cambios visuales: comprobar con el MCP de Chrome DevTools, incluida la vista móvil (375 px).

## Memoria
- `MEMORY.md` guarda estado, decisiones (con su porqué) y errores a evitar. Máx. ~50 líneas.
- Si algo se vuelve regla permanente, propón moverlo a este archivo.
