# Tareas 005 — Envío y moderación de vídeos de creadores

Plan: `specs/005-creator-submissions/plan.md` (aprobado junto con `@astrojs/vercel`, `@supabase/supabase-js`, Supabase y Vercel Deploy Hook). Una tarea cada vez: tests primero (en rojo), luego el código, `npm test` y `npx astro check` en verde, marcar la tarea y parar. Los puntos `[VERIFICAR]` del plan se comprueban con la documentación oficial (Context7 o la web oficial) en T1; si contradicen el plan, se para y se pregunta. Nunca se cambia `status: borrador` a `aprobado` en textos legales ni se escriben secretos en el repo.

- [x] **T1. Comprobar en la documentación oficial los `[VERIFICAR]` del plan y anotar el resultado (con enlaces) en `plan.md`.** RF-19, RNF-5
  - Hecho cuando: queda anotado en `specs/005-creator-submissions/plan.md`, con enlace oficial:
    - Versión de `@astrojs/vercel` compatible con Astro 7.4.x y confirmación del modo `output: 'static'` con `export const prerender = false` en rutas concretas.
    - Lectura de `astro:env/server` en páginas `.astro` con `prerender = false` (en `dev` y `build`).
    - Dirección oficial de la política de privacidad de Supabase (e indicación de idioma).
  - Si algo contradice el plan, la tarea PARA y se pregunta al usuario.

- [x] **T2. Lógica pura, parte 1: validación de envíos (`validateSubmissionInput`) y duplicados (`findSubmissionDuplicate`) en `src/lib/submissions.ts`.** RF-2, RF-5, RF-6, RF-7, RF-8, RF-11
  - Hecho cuando: `src/lib/submissions.test.ts` (escrito primero en rojo) cubre todos los campos válidos y no válidos (recorte de espacios, todos los errores devueltos juntos en español, URLs y perfiles según spec 003, correo según spec 004, nota de 200 vs 201 caracteres, `dishId` inexistente o borrador, `marketingConsent` por defecto `false`, honeypot relleno) y duplicados por plato (mismo vídeo en distinta forma en publicados → error RF-6; en pendientes → error RF-7; en rechazados → permitido; en otro plato → permitido). `npm test` y `npx astro check` en verde.

- [x] **T3. Lógica pura, parte 2: aprobación y sustitución (`applyVideoApproval`), límite por tiempo (`evaluateRateLimit`), Basic Auth (`parseBasicAuthHeader`, `isValidBasicCredentials`), mezcla (`mergeDishVideos`) y retención (`isExpiredForCleanup`).** RF-9, RF-10, RF-12, RF-16, RF-17, RF-18
  - Hecho cuando: `src/lib/submissions.test.ts` cubre aprobación con `< 3` vídeos, sustitución obligatoria con `3` vídeos (sin selección o clave inexistente → error; clave válida → sustituye en su posición manteniendo 3), bloqueo de duplicado al aprobar (RF-18), ventana de rate limit (5 envíos / 15 min), Basic Auth (ausente, mal formada, incorrecta, contraseña con `:`), `mergeDishVideos` sin exponer correo/nota y `isExpiredForCleanup` (90 días solo si `marketingConsent === false`). `npm test` y `npx astro check` en verde.

- [x] **T4. Adaptador Vercel, variables `astro:env`, `.env.example`, `.gitignore` y esquema SQL de Supabase.** RNF-5, RF-12
  - Hecho cuando: `@astrojs/vercel` y `@supabase/supabase-js` están instalados; `astro.config.mjs` usa `adapter: vercel()` manteniendo `output: 'static'` y declara en `env.schema` las variables secretas de servidor (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MODERATION_USER`, `MODERATION_PASSWORD`, `VERCEL_DEPLOY_HOOK_URL`, `RATE_LIMIT_SALT`); `.env.example` las documenta sin valores reales; `.gitignore` ignora `.local/`; existe `src/data/submissions-schema.sql` con las 3 tablas, RLS activado sin políticas públicas e índice único parcial para pendientes. `npm test`, `npx astro check` y `npm run build` (con `ALLOW_DRAFT_LEGAL=1`) en verde.

- [x] **T5. Almacén de envíos (`src/data/submissions-store.ts`) e integración en `src/data/catalog.ts`.** RF-8, RF-9, RF-15, RF-16, RF-17, RF-18
  - Hecho cuando: `SubmissionsStore` tiene implementación `SupabaseSubmissionsStore` (solo servidor) y `LocalFileSubmissionsStore` (`.local/submissions.json` en `dev` sin Supabase), más `triggerDeployHook()`; `readSite()` en `src/data/catalog.ts` aplica `mergeDishVideos()` antes de validar el catálogo (si un override tuviera datos inválidos, falla con el mensaje único de errores). `npm test`, `npx astro check` y build local (con `ALLOW_DRAFT_LEGAL=1`) en verde.

- [x] **T6. Formulario `VideoSubmissionForm.astro`, inserción en `/platos/[id].astro` y endpoint `src/pages/enviar-video.astro`.** RF-1, RF-2, RF-3, RF-4, RF-4b, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RNF-1, RNF-2
  - Hecho cuando: en `astro dev` con Chrome DevTools (escritorio y 375 px):
    - Las fichas de platos publicados muestran el formulario con el plato preseleccionado y fijo, los 6 campos (casilla opcional desmarcada por defecto), el aviso de revisión manual y privacidad con enlace a `/privacidad-y-cookies/`, y los borradores no muestran el formulario.
    - Al cargar la ficha con caché vacía hay 0 peticiones a terceros y 0 cookies/almacenamiento.
    - Con JS y sin JS: un envío inválido conserva valores y muestra todos los errores asociados a su campo; un duplicado (publicado o pendiente) se rechaza con aviso claro; un envío válido se guarda como `pendiente` y muestra confirmación; superar el límite devuelve aviso de esperar; el correo, la nota y el consentimiento nunca aparecen en respuestas públicas ni en la ficha.
    - Navegable con teclado y sin desplazamiento horizontal a 375 px. `npm test` y `npx astro check` en verde.

- [x] **T7. Cola de moderación `src/pages/moderar.astro` (Basic Auth, listado, rechazo y aprobación con/sin sustitución).** RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RNF-1, RNF-3
  - Hecho cuando: en `astro dev` con Chrome DevTools (escritorio y 375 px):
    - Sin credenciales o con credenciales erróneas, `GET` y `POST` a `/moderar` devuelven `401` con cuerpo vacío (sin filtrar datos) y cabeceras `Cache-Control: no-store` y `X-Robots-Tag: noindex, nofollow`.
    - Con credenciales válidas, muestra estado vacío si no hay pendientes, o la lista ordenada del más antiguo al más reciente con todos los datos (incluido enlace externo al vídeo y al perfil con `target="_blank" rel="noopener noreferrer"`, correo, consentimiento, nota y contador `N / 3`).
    - Rechazar pasa a `rechazado` sin alterar la ficha; aprobar con `< 3` vídeos lo publica al recargar la ficha; aprobar con `3` vídeos exige elegir cuál sustituir y reemplaza solo ese; aprobar un vídeo ya publicado avisa y bloquea. Sin edición de nombre/perfil.
    - Navegable con teclado y sin desplazamiento horizontal a 375 px. `npm test` y `npx astro check` en verde.

- [x] **T8. Actualización de `src/content/legal/privacidad-y-cookies.md` (RF-19).** RF-19
  - Hecho cuando: `privacidad-y-cookies.md` incorpora el tratamiento de envíos de vídeos (datos recogidos, finalidad de moderación y posible aviso manual, casilla opcional de comunicaciones futuras, plazos de conservación de 90 días / hasta retirada del consentimiento, proveedor Supabase con la URL verificada en T1 y derechos del remitente), manteniendo `status: borrador`, `updated` actualizado entre comillas y las marcas `(Pendiente de revisión profesional)` donde corresponda. `npx astro check` y build con `ALLOW_DRAFT_LEGAL=1` en verde.

- [x] **T9. Verificación final completa en local y cierre técnico.** Todos los RF; criterios de finalización
  - Hecho cuando: con `ALLOW_DRAFT_LEGAL=1` y el almacén local temporal (que se borra al terminar):
    - Se verifican de punta a punta todos los criterios de finalización (1–7) en escritorio y 375 px con Chrome DevTools, incluyendo caché vacía (0 terceros y 0 cookies en la ficha), con JS y sin JS, teclado y `401` en `/moderar`.
    - `.local/` está limpio y `git status` no contiene datos temporales ni secretos.
    - `npm test`, `npx astro check` y `npm run build` (con `ALLOW_DRAFT_LEGAL=1`) en verde.
    - `MEMORY.md` actualizado.

- [ ] **T10. Configuración de producción en Supabase y Vercel (usuario) y cierre definitivo.** RNF-5, RF-12, RF-16, RF-17, RF-19
  - El usuario, no el agente:
    - Crea el proyecto en Supabase y ejecuta `src/data/submissions-schema.sql`.
    - Crea un Deploy Hook en Vercel para la rama `main`.
    - Configura en Vercel (Production y Preview) las variables secretas: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MODERATION_USER`, `MODERATION_PASSWORD`, `VERCEL_DEPLOY_HOOK_URL`, `RATE_LIMIT_SALT`.
    - Revisa el apartado nuevo de `src/content/legal/privacidad-y-cookies.md` (junto con T10 de la 004).
    - Prueba un envío real y su moderación en el despliegue de Vercel.
