# Plan 009 — SEO de recetas, Open Graph, sitemap y robots

Spec: `specs/009-recipe-seo/spec.md` (aprobada; 0 dependencias ni servicios nuevos).

## Archivos a crear o modificar
- **`src/lib/seo.ts` y `src/lib/seo.test.ts`** *(nuevos, puros, TDD)* — RF-1 a RF-5:
  - `resolveSiteUrl({ siteUrl, vercelProductionUrl })`
  - `buildCanonicalUrl(siteUrl, pathname)`
  - `formatIsoDuration(minutes)` (`25` → `'PT25M'`, `75` → `'PT1H15M'`, `60` → `'PT1H'`)
  - `buildRecipeJsonLd(dish, { canonicalUrl, imageUrl, siteName })`
  - `serializeJsonLd(data)` (escapa `<` como `\u003c`)
  - `buildSitemapXml(siteUrl, paths)`
  - `buildRobotsTxt(siteUrl)`
- **`astro.config.mjs` y `.env.example`** *(modificados)* — RF-1:
  - Añadir `SITE_URL` y `VERCEL_PROJECT_PRODUCTION_URL` a `env.schema` (`context: 'server', access: 'secret', optional: true`) y documentar `SITE_URL` en `.env.example`.
- **`src/data/site-url.ts`** *(nuevo)* — Helper de servidor que lee `SITE_URL` y `VERCEL_PROJECT_PRODUCTION_URL` de `astro:env/server` y llama a `resolveSiteUrl`.
- **`src/layouts/Layout.astro`** *(modificado)* — RF-2, RF-3:
  - Props opcionales `ogType?: 'website' | 'article'`, `imageUrl?: string`, `noindex?: boolean`, `jsonLd?: Record<string, unknown>`.
  - Emite `<link rel="canonical">`, Open Graph, Twitter Card y `<script type="application/ld+json">` (omitidos `canonical` en páginas `noindex` como 404).
- **`src/pages/platos/[id].astro`** y **`src/pages/404.astro`** *(modificados)* — RF-2, RF-3:
  - En `platos/[id].astro`, pasa `ogType="article"`, `imageUrl` absoluta si el plato tiene foto propia (`getPhoto(dish.photo)?.src`) y `jsonLd={buildRecipeJsonLd(...)}` para platos publicados (`!isDraft`).
  - En `404.astro`, pasa `noindex={true}`.
- **`src/pages/sitemap.xml.ts`** y **`src/pages/robots.txt.ts`** *(nuevos, estáticos prerenderizados)* — RF-4, RF-5:
  - Generan `/sitemap.xml` (`application/xml; charset=utf-8`) y `/robots.txt` (`text/plain; charset=utf-8`) en el build estático usando `getPublishedDishes()` y `getSiteUrl()`.
