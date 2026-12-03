# Plan 011 — Panel de administración y editor completo de recetas

Spec: `specs/011-admin-dish-editor/spec.md` (aprobada; 0 dependencias, 0 servicios nuevos).

## Archivos a crear o modificar
- **`src/lib/admin-dish.ts` y `src/lib/admin-dish.test.ts`** *(nuevos, puros, TDD)*:
  - Tipo `DishOverrideData` (todos los campos editables de un plato, sin `photo` que se conserva del YAML).
  - `mergeDishOverrides(rawEntries, dishOverrides)`: aplica `dishOverrides` sobre los YAML conservando `photo` del YAML original.
  - `validateAdminDishOverride(dishId, rawOverride, { existingPhoto, photos, foods })`: valida el plato completo reutilizando `validateCatalog` (garantizando 100 % de coherencia con specs `001`–`006` y `foods.yaml`).
  - `flattenDishIngredientsForEditor(ingredients)`: convierte ingredientes planos o agrupados en una lista plana editable de filas.
- **`src/data/admin-dish-migration.sql`** *(nuevo)* y **`src/data/submissions-schema.sql`** *(modificado)*:
  - Tabla `dish_overrides (dish_id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`, `ENABLE ROW LEVEL SECURITY` y `GRANT ALL ON TABLE public.dish_overrides TO service_role;`.
- **`src/data/submissions-store.ts`** *(modificado)*:
  - Añade `getDishOverrides()`, `getDishOverride(dishId)`, `setDishOverride(dishId, data)`, `deleteDishOverride(dishId)` en `SubmissionsStore`, `SupabaseSubmissionsStore` y `LocalFileSubmissionsStore`.
- **`src/data/catalog.ts`** *(modificado)*:
  - `readSite()` aplica `mergeDishOverrides` antes de `mergeDishVideos` y `validateCatalog`, para que las ediciones del panel se reflejen en el build estático y en `astro dev`.
- **`src/data/admin-auth.ts`** *(nuevo)*:
  - Helper compartido de Basic Auth (`requireAdminAuth`), CSRF `isSameOrigin` y cabeceras `PRIVATE_HEADERS` usado por `/moderar` y `/moderar/editar/[id]`.
- **`src/pages/moderar.astro`** *(modificado)*:
  - Panel de administrador con 3 pestañas (`Vídeos propuestos`, `Recetas propuestas`, `Gestionar recetas`), botón manual **"Publicar cambios en Vercel"** y enlaces a `/moderar/editar/<id>`.
- **`src/pages/moderar/editar/[id].astro`** *(nuevo, `prerender = false`)*:
  - Editor completo del plato (datos generales, filas dinámicas de ingredientes con `<select>` de `foods.yaml`, pasos, gestor de vídeos con añadir/quitar/reordenar, guardar + publicar o solo guardar, y botón restablecer).
