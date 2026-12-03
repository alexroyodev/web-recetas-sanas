# Spec 009 — SEO de recetas, Open Graph, sitemap y robots

Estado: implementada

## Contexto y objetivo
Para que las recetas de Peca Sano aparezcan en Google con datos enriquecidos (tiempo, raciones, calorías y foto) y se compartan con una tarjeta cuidada en WhatsApp y redes sociales, esta spec añade metadatos SEO estándar sin dependencias externas ni cambios en el esquema de platos.

La URL base pública se obtiene de una variable de entorno (`SITE_URL`) con respaldo automático a la URL de producción de Vercel (`VERCEL_PROJECT_PRODUCTION_URL`), de modo que funciona hoy en el dominio de Vercel y se actualiza sin tocar código si se conecta un dominio propio (p. ej. `pecasano.es`).

## Requisitos funcionales
- RF-1: EL SISTEMA resuelve la URL base pública priorizando `SITE_URL` (si es válida), luego `https://<VERCEL_PROJECT_PRODUCTION_URL>`, y `http://localhost:4321` en local.
- RF-2: EL SISTEMA incluye en todas las páginas públicas la etiqueta `<link rel="canonical">` con la URL absoluta de la página y metadatos **Open Graph** (`og:type`, `og:site_name`, `og:locale`, `og:title`, `og:description`, `og:url`, y `og:image` si hay imagen) y **Twitter Card** (`twitter:card`, `twitter:title`, `twitter:description`, y `twitter:image` si hay imagen). En la página 404 y rutas privadas (`/moderar`, `/enviar-video`) no se emite `canonical` indexable ni se incluyen en el sitemap.
- RF-3: EN cada ficha de plato publicado (`/platos/<id>/`), EL SISTEMA incluye un bloque `<script type="application/ld+json">` válido con esquema `https://schema.org` de tipo `Recipe` que contiene: nombre, descripción, idioma (`es`), autor (`Peca Sano`), URL canónica, tiempo total en formato ISO 8601 (`PT…M` / `PT…H…M`), raciones (`recipeYield`), temáticas (`keywords` / `recipeCategory`), lista plana de ingredientes (`recipeIngredient`), pasos (`HowToStep`), información nutricional por ración (`NutritionInformation`, cuando el plato tiene macros) e imagen absoluta (cuando el plato tiene foto propia).
- RF-4: EL SISTEMA genera `/sitemap.xml` estático en el build listando la portada (`/`), todas las fichas de platos publicados (`/platos/<id>/`) y las páginas legales (`/privacidad-y-cookies/`, `/aviso-legal/`), excluyendo siempre borradores, `/404.html`, `/moderar` y `/enviar-video`.
- RF-5: EL SISTEMA genera `/robots.txt` estático permitiendo el rastreo público, bloqueando `/moderar` y `/enviar-video` (`Disallow`), e indicando la ruta absoluta de `Sitemap: <siteUrl>/sitemap.xml`.

## Requisitos no funcionales
- RNF-1: **Cero dependencias ni servicios nuevos** (constitución, punto 2).
- RNF-2: **Lógica pura en `src/lib/seo.ts`** con tests unitarios Vitest antes de implementar (constitución, puntos 3 y 4).
- RNF-3: **Privacidad intacta**: nunca se exponen correos, datos privados ni rutas privadas en metadatos, JSON-LD ni sitemap; 0 cookies y 0 peticiones a terceros.

## Criterios de finalización
1. `src/lib/seo.ts` y `src/lib/seo.test.ts` cubren resolución de URL base, `canonical`, `Recipe` JSON-LD, `sitemap.xml` y `robots.txt`.
2. Las páginas construidas incluyen `canonical`, Open Graph y Twitter Card; las fichas publicadas incluyen JSON-LD `Recipe` válido; `/sitemap.xml` y `/robots.txt` se generan correctamente en el build estático.
3. `npm test`, `npx astro check` y `npm run build` en verde.

## Dudas abiertas
Ninguna.
