# Plan 012 — Newsletter y utensilios recomendados (afiliados)

Spec: `specs/012-newsletter-and-affiliates/spec.md` (aprobada; 0 dependencias, 0 servicios nuevos).

## Archivos a crear o modificar
- **`src/lib/newsletter.ts` y `src/lib/newsletter.test.ts`** *(nuevos, puros, TDD)*: `validateNewsletterInput`, `normalizeSubscriberEmail`, `formatSubscribersCsv`.
- **`src/lib/recommended.ts` y `src/lib/recommended.test.ts`** *(nuevos, puros, TDD)*: `MAX_RECOMMENDED = 6`, `RecommendedItem`, `validateRecommended`, `draftRecommended`.
- **`src/lib/dish-schema.ts`, `src/lib/catalog.ts`, `src/lib/admin-dish.ts`** *(modificados)*: integrar `recommended` en `DISH_KEYS`, `Dish`, `DraftDish`, `validateCatalog`, `DishOverrideData` y `mergeDishOverrides`.
- **`src/data/newsletter-migration.sql`** *(nuevo)* y **`src/data/submissions-schema.sql`** *(modificado)*: tabla `newsletter_subscribers` (`id`, `email`, `email_normalized UNIQUE`, `consented_at`, `created_at`) con RLS + `GRANT ALL TO service_role`.
- **`src/data/submissions-store.ts`** *(modificado)*: `subscribeNewsletter` y `listNewsletterSubscribers` en Supabase y `LocalFileSubmissionsStore`.
- **`src/components/NewsletterBox.astro`**, **`src/pages/index.astro`** y **`src/pages/suscribirse.astro`** *(nuevos/modificado)*: caja discreta en `/` y endpoint `prerender = false` con soporte JSON + HTML sin JS.
- **`src/components/RecommendedProducts.astro`** y **`src/pages/platos/[id].astro`** *(nuevo/modificado)*: bloque opcional con aviso transparente de afiliado y `rel="sponsored noopener noreferrer"`, oculto en `@media print`.
- **`src/pages/moderar.astro`** y **`src/pages/moderar/editar/[id].astro`** *(modificados)*: 4.ª pestaña `Suscriptores` con exportación CSV + sección de `recommended` en el editor de recetas.
- **`src/content/legal/privacidad-y-cookies.md`** *(modificado, sin tocar `status`)*: mención a la newsletter.
