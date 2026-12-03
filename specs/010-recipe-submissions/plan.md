# Plan 010 — Propuesta de recetas nuevas y moderación

Spec: `specs/010-recipe-submissions/spec.md` (aprobada; 0 dependencias nuevas, 0 servicios nuevos).

## Archivos a crear o modificar
- **`src/lib/recipe-submissions.ts` y `src/lib/recipe-submissions.test.ts`** *(nuevos, puros, TDD)*:
  - `validateRecipeSubmissionInput(raw)` (recorta espacios, valida todos los campos, vídeo opcional vía `parseVideoUrl`, perfil opcional vía `parseProfileUrl` o `https://`, correo vía `isValidEmail`, temáticas vía `isDishTag`).
  - `formatRecipeDraftYaml(record)` (genera un borrador YAML limpio listo para revisar y enlazar alimentos BEDCA/USDA).
- **`src/data/submissions-schema.sql`** *(modificado)* y **`src/data/recipe-submissions-migration.sql`** *(nuevo)*:
  - Tabla `recipe_submissions` con RLS activado sin políticas públicas + `GRANT ALL ON TABLE public.recipe_submissions TO service_role`.
- **`src/data/submissions-store.ts`** *(modificado)*:
  - Añade `listPendingRecipeSubmissions`, `getRecipeSubmissionById`, `createRecipeSubmission`, `markRecipeSubmissionStatus` en `SubmissionsStore`, `SupabaseSubmissionsStore` y `LocalFileSubmissionsStore`.
- **`src/pages/proponer-receta.astro`** *(nuevo, `prerender = false`)*:
  - `GET` y `POST` (JSON y HTML sin JS), `noindex`, `Cache-Control: no-store`, honeypot + rate limit compartido.
- **`src/layouts/Layout.astro`** *(modificado)*:
  - Enlace discreto **"Proponer receta"** en la cabecera apuntando a `/proponer-receta`.
- **`src/pages/moderar.astro`** *(modificado)*:
  - Nueva sección **"Recetas propuestas pendientes"** con acciones `approve_recipe` / `reject_recipe` y `<details>` con plantilla YAML copiable.
- **`src/content/legal/privacidad-y-cookies.md`** *(modificado, sin cambiar `status`)*:
  - Mencionar las propuestas de recetas de `/proponer-receta` en el apartado de Supabase.
