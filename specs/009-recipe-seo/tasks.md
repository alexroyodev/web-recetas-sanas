# Tareas 009 — SEO de recetas, Open Graph, sitemap y robots

Plan: `specs/009-recipe-seo/plan.md` (aprobado; 0 dependencias, 0 servicios nuevos).

- [x] **T1. Lógica pura de SEO en `src/lib/seo.ts` (TDD).** RF-1, RF-2, RF-3, RF-4, RF-5, RNF-2
  - Hecho cuando: `src/lib/seo.test.ts` (escrito primero en rojo) cubre `resolveSiteUrl`, `buildCanonicalUrl`, `formatIsoDuration`, `buildRecipeJsonLd` (ingredientes planos y agrupados, pasos `HowToStep`, nutrición por ración, etiquetas, foto opcional), `serializeJsonLd` (escape de `<`), `buildSitemapXml` y `buildRobotsTxt`. `npm test` y `npx astro check` en verde.

- [x] **T2. Configuración `SITE_URL` (`astro.config.mjs`, `.env.example`, `src/data/site-url.ts`) y metadatos en `Layout.astro`, `platos/[id].astro` y `404.astro`.** RF-1, RF-2, RF-3
  - Hecho cuando: todas las páginas públicas emiten `canonical`, Open Graph y Twitter Card; las fichas publicadas emiten JSON-LD `Recipe` válido; `404.astro` lleva `noindex`. `npx astro check` en verde.

- [x] **T3. Endpoints estáticos `src/pages/sitemap.xml.ts` y `src/pages/robots.txt.ts`.** RF-4, RF-5
  - Hecho cuando: el build estático genera `/sitemap.xml` (con `/`, los platos publicados y las 2 páginas legales; sin borradores, 404, `/moderar` ni `/enviar-video`) y `/robots.txt` (bloqueando `/moderar` y `/enviar-video` y apuntando al sitemap).

- [x] **T4. Verificación final (tests, build e inspección de `sitemap.xml`, `robots.txt` y JSON-LD) y cierre.** Todos los RF
  - Hecho cuando: `npm test`, `npx astro check` y `npm run build` pasan en verde, se valida el JSON-LD y XML generados, y `spec.md`, `tasks.md` y `MEMORY.md` están actualizados.
