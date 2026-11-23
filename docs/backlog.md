# Backlog — Platos Sanos

Ideas aparcadas y huecos detectados que no entran en ninguna spec todavía. Cada punto se convierte en spec (o en un cambio de una existente con `/sdd-change`) antes de implementarse.

## Ideas del usuario
- **Selector de raciones** en la ficha que reescale los gramos solos (y las macros cuando exista la spec 002). Candidata a spec propia tras la 002.
- **Buscar / filtrar platos por ingredientes.**
- Filtros por macros.
- Versión "original vs. sana" del mismo plato.

## Huecos de la spec 001 (detectados en la validación, 2026-11-23)
No incumplen la spec 001; son comportamientos que la spec no define. Decidir si se cubren.
1. **`note` de ingrediente que no es texto** (p. ej. `note: 7`): se descarta sin aviso. RF-7 dice "texto libre", pero RF-22 no recoge las notas.
2. **Claves desconocidas en el YAML** (`inspiredby`, `notes`, `photos` mal escritos): se pierden sin aviso y el plato se publica.
3. **Platos guardados como `.yml`**: se ignoran sin aviso (solo se lee `*.yaml`).
4. **Forma del identificador**: mayúsculas, espacios o ñ del nombre de archivo pasan tal cual a la URL (`/platos/Poke Ñu Grande/`). Convención actual: minúsculas y guiones.
5. **La 404 dice "Plato no encontrado"** también en direcciones que no son de platos.
6. **`formatGrams`**: 0,04 g se muestra "0 g" (RF-9 lo permite) y valores absurdos (1e21) dan texto roto. Valorar un máximo de gramos.
7. **Nombre o descripción numéricos** (`name: 1984`): el error dice "es obligatorio y no puede estar vacío", que confunde.
8. **Fotos `.JPG` en mayúsculas, `.avif` o `.gif`**: se informan como "no existe", que confunde; en Vercel (Linux) puede comportarse distinto que en Windows.

## Pendiente de verificar en navegador (spec 001)
Requiere el MCP de Chrome DevTools (aprobarlo en `/mcp`) y después `/sdd-validate 001-dish-catalog`.
- Listado, fichas y 404 a 375 px sin desplazamiento horizontal (RNF-2) y aspecto en escritorio.
- Etiqueta "Borrador" y "(Sin nombre)" en `npm run dev`.
- Overlay de error de `astro dev` con un plato publicado inválido.
- Primera foto real cuando haya una propia.
