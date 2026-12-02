# Plan 005 — Envío y moderación de vídeos de creadores

Spec: `specs/005-creator-submissions/spec.md` (aprobada).

> **Dependencias y servicios nuevos que requieren aprobación del usuario (constitución, punto 2; RNF-5):**
> 1. **`@astrojs/vercel`** (dependencia de npm): adaptador oficial de Astro para Vercel. Permite mantener toda la web pública (`/` y `/platos/<id>/`, páginas legales, `404`) 100 % estática prerenderizada y ejecutar bajo demanda (`export const prerender = false`) únicamente los dos endpoints nuevos (`/enviar-video` y `/moderar`).
> 2. **`@supabase/supabase-js`** (dependencia de npm) + **Supabase (Postgres, plan gratuito)**: base de datos externa solo accesible desde servidor (nunca desde el navegador) para guardar los envíos, el registro de límite por tiempo (IP con hash, nunca en claro) y los vídeos aprobados por plato.
> 3. **Vercel Deploy Hook** (incluido en Vercel, sin coste ni dependencia): URL secreta de servidor a la que `/moderar` hace `POST` al aprobar un envío para regenerar la web estática en unos minutos (RF-16, RF-17).

---

## 1. Arquitectura general

La web pública sigue siendo **estática** (`output: 'static'` en Astro 7 con `@astrojs/vercel`):
- Al cargar `/platos/<id>/`, el navegador solo recibe HTML/CSS estático y un script mínimo local para mejorar el formulario: **0 peticiones a terceros y 0 cookies** (RNF-2).
- El formulario envía por `POST` a `/enviar-video` (`prerender = false`):
  - **Con JavaScript:** envía con `fetch` pidiendo JSON y muestra errores o confirmación sin recargar la página.
  - **Sin JavaScript (RF-4b):** envío HTML clásico; `/enviar-video` responde con una página HTML completa que muestra la confirmación (con enlace de vuelta al plato) o el mismo formulario con los valores conservados y todos los errores juntos (sin usar cookies de sesión).
- `/moderar` (`prerender = false`) está protegida con **HTTP Basic Auth** (sin cookies) verificada en servidor con comparación en tiempo constante (`timingSafeEqual`). Desde ahí el autor revisa `pendiente`, rechaza o aprueba (eligiendo qué vídeo sustituir si el plato ya tiene 3).
- Al **aprobar**, el servidor actualiza los vídeos efectivos del plato en el almacén y dispara el **Vercel Deploy Hook**. Cuando Vercel regenera la web estática (unos minutos), `loadSite()` combina los vídeos de los YAML con los cambios aprobados en el almacén, aplicando la misma validación de la spec 003.
- **Desarrollo local sin Supabase:** si faltan `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` en desarrollo local (`import.meta.env.DEV`), se usa un almacén local en archivo (`.local/submissions.json`, ignorado por git) detrás de la misma interfaz `SubmissionsStore`, para probar todo el flujo de extremo a extremo sin tocar producción ni red.

---

## 2. Archivos que se crean o modifican

### Lógica pura (`src/lib/` — sin DOM, sin red, sin I/O)
- **`src/lib/submissions.ts`** *(nuevo)* — RF-2, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-15, RF-16, RF-17, RF-18:
  - Esquema Zod y validación completa de envíos (`validateSubmissionInput`), reutilizando `parseVideoUrl`, `videoKey` y `parseProfileUrl` de `src/lib/video-url.ts` e `isValidEmail` de `src/lib/legal.ts`.
  - Detección de duplicados por plato (`findSubmissionDuplicate`): bloquea publicados y `pendiente`, permite `rechazado` y otros platos.
  - Regla de aprobación y sustitución (`applyVideoApproval`): comprueba duplicado en el plato (RF-18), añade si hay `< 3` (RF-16), exige `replaceVideoKey` válido si hay `3` (RF-17).
  - Regla pura de límite de envíos (`evaluateRateLimit`) y detección de campo trampa anti-bots (`isHoneypotTriggered`).
  - Helpers de retención (`RETENTION_DAYS = 90`, `isExpiredForCleanup`) y autenticación Basic Auth pura (`parseBasicAuthHeader`, `isValidBasicCredentials`).
  - Mezcla de vídeos del YAML con overrides aprobados (`mergeDishVideos`).
- **`src/lib/submissions.test.ts`** *(nuevo)* — Tests Vitest de toda la lógica pura y todos los casos límite.

### Adaptadores de datos y configuración (no puros)
- **`astro.config.mjs`** *(modificado)* — Añadir `adapter: vercel()` (manteniendo `output: 'static'`) y nuevas variables secretas de servidor en `env.schema`:
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (opcionales en local; obligatorias en producción para escribir envíos).
  - `MODERATION_USER`, `MODERATION_PASSWORD` (obligatorias para abrir `/moderar`).
  - `VERCEL_DEPLOY_HOOK_URL` (opcional; si existe, se dispara al aprobar).
  - `RATE_LIMIT_SALT` (secreto de servidor para hashear la IP antes de contar envíos).
- **`.env.example`** y **`.gitignore`** *(modificados)* — Documentar las nuevas variables (sin valores reales) e ignorar `.local/`.
- **`src/data/submissions-store.ts`** *(nuevo)* — Interfaz `SubmissionsStore` + implementación `SupabaseSubmissionsStore` (solo servidor) + `LocalFileSubmissionsStore` (solo `dev` cuando no hay Supabase) + helper `triggerDeployHook()`.
- **`src/data/submissions-schema.sql`** *(nuevo)* — Script SQL de referencia para crear las tablas en Supabase (`video_submissions`, `dish_video_overrides`, `submission_rate_limits`) con RLS activado (sin acceso `anon`, solo `service_role`).
- **`src/data/catalog.ts`** *(modificado)* — `readSite()` lee los overrides aprobados de `SubmissionsStore` (si está configurado) y los pasa a `mergeDishVideos()` antes de validar el catálogo. Si un plato aprobado tuviera datos inválidos, falla igual que en la spec 003.

### Interfaz (páginas y componentes Astro)
- **`src/components/VideoSubmissionForm.astro`** *(nuevo)* — RF-1, RF-2, RF-3, RF-4, RF-4b, RF-5, RNF-1, RNF-2:
  - Formulario accesible con los 6 campos, campo honeypot oculto (`website`), aviso de revisión manual + privacidad con enlace a `/privacidad-y-cookies/`, y mejora progresiva opcional en JS local.
- **`src/pages/platos/[id].astro`** *(modificado)* — Renderizar `<VideoSubmissionForm dishId={dish.id} dishName={name} />` solo en platos publicados (`!isDraft`), debajo de `<CreatorVideos />` (RF-1, RF-4).
- **`src/pages/enviar-video.astro`** *(nuevo, `export const prerender = false`)* — RF-4b, RF-5 a RF-11:
  - Acepta `POST` (JSON o formulario HTML clásico). Valida, comprueba honeypot y rate limit, comprueba duplicados en publicados y pendientes, guarda en estado `pendiente` (con `marketingConsent` y `marketingConsentAt` si se marcó) y responde JSON (con JS) o HTML completo con valores conservados / confirmación (sin JS).
  - Nunca devuelve `email`, `marketingConsent` ni `note` en mensajes de error ni en respuestas públicas (RF-11).
- **`src/pages/moderar.astro`** *(nuevo, `export const prerender = false`)* — RF-12 a RF-18, RNF-1, RNF-3:
  - HTTP Basic Auth + `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow` + comprobación de origen en `POST`.
  - `GET`: lista `pendiente` (más antiguos primero) con todos los datos del envío, contador `N / 3` de vídeos publicados en ese plato, enlace externo al vídeo y al perfil (`target="_blank" rel="noopener noreferrer"`), formulario de rechazo y formulario de aprobación (con radios obligatorios de sustitución cuando el plato ya tiene 3 vídeos).
  - `POST`: ejecuta `reject` o `approve` (con `replaceVideoKey` si toca), actualiza el almacén, dispara el Deploy Hook si se aprobó y redirige (PRG) a `/moderar` con mensaje de estado.

### Legal (RF-19)
- **`src/content/legal/privacidad-y-cookies.md`** *(modificado)* — Añadir apartado sobre el formulario de envío de vídeos, conservación (90 días tras moderar si no se marcó la casilla; hasta retirada del consentimiento si se marcó), proveedor Supabase (con enlace a su política de privacidad) y casilla opcional de comunicaciones futuras, manteniendo `status: borrador` y las marcas `(Pendiente de revisión profesional)`.

---

## 3. Esquemas de datos (Zod y SQL)

### Entrada del formulario (`src/lib/submissions.ts`)
```ts
// Todos los strings se recortan (.trim()) antes de validar.
export type SubmissionInput = {
  dishId: string;           // obligatorio, debe existir entre los platos publicados
  url: string;              // obligatorio, parseVideoUrl(url) válido (spec 003)
  creator: string;          // obligatorio, texto no vacío (máx. razonable p. ej. 120 chars)
  profile?: string;         // opcional; vacío => undefined; si hay valor, parseProfileUrl(..., platform)
  email: string;            // obligatorio, isValidEmail(email) (spec 004)
  note?: string;            // opcional; vacío => undefined; máx. 200 caracteres
  marketingConsent: boolean;// opcional, por defecto false
  honeypot?: string;        // campo oculto "website"; si no está vacío se descarta como bot
};
```

### Registro almacenado (`SubmissionRecord`)
```ts
export type SubmissionStatus = 'pendiente' | 'aprobado' | 'rechazado';

export type SubmissionRecord = {
  id: string;
  dishId: string;
  url: string;
  videoKey: string;               // clave canónica de spec 003 (p. ej. "youtube:TestVideo01")
  platform: Platform;             // 'youtube' | 'tiktok' | 'instagram'
  creator: string;
  profile?: string;
  email: string;
  note?: string;
  marketingConsent: boolean;
  marketingConsentAt?: string;    // ISO 8601 UTC solo si marketingConsent === true
  status: SubmissionStatus;
  createdAt: string;              // ISO 8601 UTC
  moderatedAt?: string;           // ISO 8601 UTC al aprobar/rechazar
  replacedVideoKey?: string;      // si sustituyó a uno existente al aprobar
};
```

### Tablas SQL en Supabase (`src/data/submissions-schema.sql`)
- `video_submissions`: columnas equivalentes a `SubmissionRecord`, índice único parcial `UNIQUE (dish_id, video_key) WHERE status = 'pendiente'` para evitar duplicados por doble clic simultáneo (caso límite).
- `dish_video_overrides`: `(dish_id TEXT PRIMARY KEY, videos JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL)` — guarda la lista efectiva de 0 a 3 vídeos (`{ url, creator, profile }`) de cada plato modificado desde `/moderar`. Nunca guarda `email`, `note` ni `marketingConsent`.
- `submission_rate_limits`: `(id BIGSERIAL PRIMARY KEY, ip_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL)` con índice `(ip_hash, created_at)` para consultar y purgar ventanas antiguas.
- **Row Level Security (RLS):** activado en las 3 tablas sin políticas públicas (`anon`), de modo que solo el servidor con `SUPABASE_SERVICE_ROLE_KEY` puede leer o escribir.

---

## 4. Algoritmo en pseudocódigo

### A. Envío de formulario (`POST /enviar-video`)
```text
1. Leer cuerpo (FormData o JSON) y detectar si el cliente espera JSON (Accept: application/json).
2. Si el campo honeypot ("website") tiene texto:
   - No guardar nada; responder como si se hubiera enviado correctamente (evita dar pistas a bots).
3. Calcular ipHash = SHA-256(clientIp + ":" + RATE_LIMIT_SALT).
4. Consultar timestamps recientes de ipHash en los últimos 15 min:
   - Si evaluateRateLimit(timestamps, now, { maxRequests: 5, windowMs: 15*60*1000 }) falla:
     - Responder 429 con mensaje claro en español pidiendo esperar (RF-10).
5. Validar todos los campos con validateSubmissionInput(raw, { validDishIds }):
   - Si hay errores: responder 400 con todos los errores juntos y valores conservados (RF-5).
6. Obtener vídeos publicados efectivos del plato y claves `pendiente` del plato:
   - findSubmissionDuplicate(parsed.videoKey, { publishedKeys, pendingKeys }):
     - Si ya publicado -> 409 "Este vídeo ya está publicado en este plato." (RF-6).
     - Si ya pendiente -> 409 "Este vídeo ya está pendiente de revisión para este plato." (RF-7).
7. Registrar intento en rate limit e insertar envío en estado `pendiente` con createdAt = now
   (y marketingConsentAt = now si marketingConsent === true).
   - Si salta el índice único parcial (doble clic simultáneo) -> tratar como duplicado pendiente (RF-7).
8. Responder 201 (JSON) o HTML de confirmación (sin JS) indicando revisión manual (RF-8, RF-4b).
```

### B. Moderación (`GET / POST /moderar`)
```text
1. Comprobar Authorization: Basic contra MODERATION_USER / MODERATION_PASSWORD (timingSafeEqual).
   - Si falta o no coincide -> 401 WWW-Authenticate: Basic + cuerpo vacío (RF-12).
2. Añadir cabeceras Cache-Control: no-store y X-Robots-Tag: noindex, nofollow.
3. Si GET:
   - Cargar envíos `pendiente` ordenados por createdAt ASC y vídeos publicados actuales de cada plato.
   - Renderizar cola (o estado vacío si length === 0, RF-14).
4. Si POST:
   - Verificar mismo origen (Origin/Referer) contra la URL de la petición.
   - Cargar envío por id; si no existe o no está `pendiente`, mostrar aviso y no hacer nada.
   - Si action === "reject":
     - Actualizar status = "rechazado", moderatedAt = now (RF-15).
   - Si action === "approve":
     - Leer vídeos actuales del plato (YAML + overrides previos).
     - Llamar applyVideoApproval(currentVideos, newVideo, replaceVideoKey):
       - Si error (duplicado RF-18 o falta/inválido replaceVideoKey RF-17) -> mostrar aviso sin modificar nada.
     - Guardar nueva lista de vídeos del plato en `dish_video_overrides` y actualizar envío a `aprobado`
       (con moderatedAt = now y replacedVideoKey si aplicó).
     - Si existe VERCEL_DEPLOY_HOOK_URL -> hacer POST (best-effort; si falla, avisar en pantalla que quedó guardado pero requiere redeploy).
   - Redirigir a /moderar con mensaje de resultado (patrón PRG).
```

---

## 5. Decisiones técnicas justificadas (y alternativas descartadas)

| Decisión | Alternativa descartada | Por qué |
| :--- | :--- | :--- |
| **`@astrojs/vercel` con `output: 'static'` + `prerender = false` solo en 2 rutas** | Pasar toda la web a SSR (`output: 'server'`) | Mantiene todas las páginas públicas 100 % estáticas, rápidas y sin cambios en la arquitectura existente (constitución, punto 2). |
| **Supabase (Postgres) + Vercel Deploy Hook** | Editar los `.yaml` del repo vía GitHub API | Evita un segundo servicio/token (GitHub PAT con escritura), evita conflictos de git con los commits manuales del usuario y evita reescribir YAML perdiendo comentarios. |
| **HTTP Basic Auth en `/moderar` con `timingSafeEqual`** | Sistema de login con cookies/sesiones o Supabase Auth | Un solo administrador, cero cookies nuevas, cero tablas de usuarios y funciona igual con o sin JS. |
| **Honeypot + rate limit por hash de IP en servidor** | Cloudflare Turnstile / hCaptcha / reCAPTCHA | Cumple RF-9 y RNF-2: cero peticiones a terceros, cero cookies y cero pruebas visuales al cargar la ficha. |
| **`LocalFileSubmissionsStore` en `dev` sin Supabase** | Exigir Supabase real para desarrollar y probar en local | Permite implementar y verificar todo el flujo en local con Vitest y Chrome DevTools sin exponer credenciales ni depender de red. |

---

## 6. Puntos `[VERIFICAR]` antes de implementar (T1)

Verificados frente a la documentación oficial antes de implementar:

1. **`@astrojs/vercel` con Astro 7.4.x (`^7.4.13`) y modo híbrido (`output: 'static'` + `export const prerender = false`):** **Confirmado.**
   - En Astro 7, las versiones compatibles del adaptador oficial son **`@astrojs/vercel` v11.x / v12.x** (instalable automáticamente con `npx astro add vercel` o `npm install @astrojs/vercel` alineado con `astro@^7.0.0`).
   - El modo `'hybrid'` quedó fusionado en **`output: 'static'`** (valor por defecto): con `adapter: vercel()` en `astro.config.mjs`, todas las páginas siguen prerenderizándose en estático por defecto y basta añadir `export const prerender = false` en el frontmatter de `/enviar-video.astro` y `/moderar.astro` para ejecutarlas bajo demanda como funciones en Vercel.
   - Fuentes oficiales: [Integración `@astrojs/vercel`](https://docs.astro.build/en/guides/integrations-guide/vercel/), [Renderizado bajo demanda](https://docs.astro.build/en/guides/on-demand-rendering/), [Guía de actualización a Astro v7](https://docs.astro.build/en/guides/upgrade-to/v7/).

2. **Lectura de variables `astro:env/server` en páginas `.astro` con `export const prerender = false` (`dev` y `build` con `@astrojs/vercel`):** **Confirmado con matiz importante.**
   - Las variables `context: 'server', access: 'secret'` importadas desde `astro:env/server` no entran en el bundle cliente y funcionan en rutas bajo demanda tanto en `astro dev` (leyendo `.env` / entorno local) como en `astro build` + Vercel (el adaptador implementa `envGetSecret: 'stable'` para leerlas en tiempo de ejecución).
   - **Matiz para `env.schema`:** según la documentación de `astro:env`, *todos* los secretos no opcionales del esquema se validan en cuanto cualquier archivo importa algo de `astro:env/server` (como ya hace `src/data/catalog.ts` durante el prerenderizado estático de `astro build`), y `env.validateSecrets` es `false` por defecto. Por tanto, las nuevas variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MODERATION_USER`, `MODERATION_PASSWORD`, `VERCEL_DEPLOY_HOOK_URL`, `RATE_LIMIT_SALT`) deben definirse con **`optional: true`** en `astro.config.mjs` (igual que en la spec 004) y validarse en tiempo de ejecución en el servidor, para no romper `astro build` ni `astro dev` local sin Supabase.
   - Fuentes oficiales: [Variables de entorno (`astro:env`)](https://docs.astro.build/en/guides/environment-variables/), [Referencia `astro:env`](https://docs.astro.build/en/reference/modules/astro-env/), [Referencia de adaptadores (`envGetSecret`)](https://docs.astro.build/en/reference/adapter-reference/).

3. **Política de privacidad oficial de Supabase e idioma:** **Confirmado.**
   - La URL oficial de la política/aviso de privacidad de Supabase es **`https://supabase.com/privacy`**.
   - Está disponible **únicamente en inglés** (no existe versión oficial en español), por lo que en `src/content/legal/privacidad-y-cookies.md` se enlazará indicando expresamente que está en inglés (p. ej. `Política de privacidad de Supabase (en inglés)`).

---

## 7. Estrategia de tests con Vitest (`src/lib/submissions.test.ts`)

Tests puros primero (en rojo antes del código, constitución punto 4):
- **Validación de campos (RF-2, RF-5):** todos válidos (con y sin opcionales), espacios sobrantes recortados, cada campo obligatorio vacío, múltiples errores devueltos juntos, URL no admitida / otra plataforma, perfil de otra plataforma o `http://`, correo inválido, nota de 200 caracteres (válida) vs 201 (error), `dishId` inexistente o borrador, `marketingConsent` por defecto `false`, honeypot relleno.
- **Duplicados (RF-6, RF-7):** mismo vídeo en distinta forma (`watch?v=` vs `youtu.be/` vs `/shorts/`, Instagram `/p/` vs `/reel/`) contra publicados → error RF-6; contra pendientes → error RF-7; contra rechazados → permitido; mismo vídeo en otro plato → permitido.
- **Aprobación y sustitución (RF-16, RF-17, RF-18):** plato con 0, 1 o 2 vídeos → añade al final; plato con 3 vídeos sin `replaceVideoKey` → error; con `replaceVideoKey` que no existe en el plato → error; con `replaceVideoKey` válido → sustituye en su posición manteniendo 3; vídeo ya publicado en el plato → error RF-18.
- **Rate limit (RF-9, RF-10):** 0..4 envíos en ventana → permitido; 5.º en ventana → bloqueado; envíos fuera de ventana (hace > 15 min) no cuentan.
- **Auth Basic (RF-12):** cabecera ausente, mal formada, usuario/contraseña erróneos → denegado; correctos (incluyendo contraseñas con `:`) → permitido.
- **Mezcla de vídeos (`mergeDishVideos`) y retención:** override sustituye lista del plato sin exponer correo/nota; `isExpiredForCleanup` respeta 90 días solo cuando `marketingConsent === false`.

---

## 8. Verificación visual y de privacidad (Chrome DevTools)

- Ficha de plato publicado en escritorio y **375 px** (sin desplazamiento horizontal, navegable con teclado): formulario visible con 6 campos, casilla opcional desmarcada por defecto, aviso + enlace a `/privacidad-y-cookies/`.
- Red con caché vacía al cargar la ficha: **0 peticiones a terceros** y **0 cookies/almacenamiento**.
- Envío inválido, duplicado y válido **con JS** y **sin JS** (probado enviando el formulario HTML sin ejecutar el script).
- Cola `/moderar`: acceso sin credenciales devuelve `401` sin datos; con credenciales muestra pendientes, permite rechazar y aprobar (incluyendo flujo de sustitución con 3 vídeos).
