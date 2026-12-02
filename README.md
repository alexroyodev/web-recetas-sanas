# Platos Sanos

Web de recetas dedicada a recrear **platos de restaurante en versión sana**, con ingredientes medidos en gramos en crudo, cálculo exacto de macronutrientes desde una tabla nutricional local (BEDCA / USDA), vídeos oficiales de creadores y privacidad desde el diseño.

## Funcionalidades

- **Catálogo estático con búsqueda y filtros (`/`):**
  - Búsqueda de texto insensible a mayúsculas y tildes (nombre, descripción y restaurante de inspiración).
  - Filtro por **temáticas** (lista cerrada validada al construir la web: *Comida rápida*, *Hamburguesas*, *Asiática*, *Italiana*, *Bowls*, *Navideñas*, *Postres*).
  - Filtro de **incluir ingredientes** (lógica O) y **excluir ingredientes** (lógica NINGUNO, con aviso de alérgenos/trazas).
  - Filtros nutricionales **por 100 g** (calorías máximas, proteína mínima, hidratos máximos y grasa máxima) comparados con aritmética exacta (`BigInt`).
  - Sincronización en la URL para compartir o recargar búsquedas sin cookies ni almacenamiento local, y respaldo limpio sin JavaScript.
- **Fichas de platos (`/platos/<id>/`):**
  - Ingredientes en gramos en crudo (o *"al gusto"*), pasos numerados y fotos propias optimizadas.
  - **Macros exactas** por ración y por 100 g calculadas con fracciones `BigInt` (sin errores de coma flotante; redondeo solo al mostrar) y citando la fuente nutricional de cada alimento (BEDCA / USDA).
- **Vídeos de creadores (YouTube, TikTok, Instagram):**
  - Hasta 3 vídeos por plato con reproductor oficial incrustado, crédito al creador y enlace opcional a su perfil.
  - **Carga bajo clic:** 0 peticiones a terceros al abrir una ficha; funciona también sin JavaScript con enlace directo *"Ver en \<plataforma\>"*.
- **Envío y moderación de vídeos (`/enviar-video`, `/moderar`):**
  - Formulario integrado en cada ficha publicada (funcional con y sin JavaScript), validación estricta, detección de duplicados por plataforma/ID, honeypot y límite de envíos por hash de IP (sin CAPTCHAs ni rastreadores de terceros).
  - Cola de moderación privada en `/moderar` protegida con HTTP Basic Auth (comparación en tiempo constante, `Cache-Control: no-store`, `noindex`), aprobación directa o con elección de sustitución cuando un plato ya tiene 3 vídeos, y regeneración automática en Vercel mediante Deploy Hook.
- **Privacidad y cumplimiento legal:**
  - Sin cookies propias, sin analítica y sin recursos de terceros al navegar.
  - Páginas legales en `/privacidad-y-cookies/` y `/aviso-legal/`, con bloqueo de build en producción si algún texto sigue en `borrador` o faltan los datos del titular.

## Stack y arquitectura

- **[Astro 7](https://astro.build/)** + **TypeScript** en modo estricto (`output: 'static'` con `@astrojs/vercel`; únicamente `/enviar-video` y `/moderar` se ejecutan bajo demanda con `prerender = false`).
- **Lógica pura en `src/lib/`:** validación de esquemas (Zod v4), aritmética exacta (`BigInt`), cálculo de macros, normalización de URLs de vídeo, filtros y reglas de moderación — sin DOM, red ni I/O.
- **[Vitest](https://vitest.dev/):** batería de tests unitarios (681 tests) como puerta obligatoria antes de cerrar cualquier tarea.
- **[Supabase](https://supabase.com/) (Postgres con RLS):** usado exclusivamente desde servidor para envíos, rate limit por hash de IP y vídeos aprobados. En desarrollo local funciona sin Supabase mediante un almacén temporal en `.local/submissions.json`.

## Estructura del proyecto

```text
.
├── data/nutrition/            # Tabla nutricional local (foods.yaml, fuentes BEDCA / USDA)
├── docs/                      # Constitución del proyecto y backlog
├── specs/                     # Especificaciones SDD (001 a 006: spec, plan y tasks)
└── src/
    ├── assets/dishes/         # Fotos propias de los platos
    ├── components/            # Componentes Astro (DishCard, CatalogFilters, MacrosPanel, CreatorVideos, VideoSubmissionForm…)
    ├── content/
    │   ├── dishes/            # Un archivo .yaml por plato
    │   └── legal/             # Textos legales en Markdown
    ├── data/                  # Carga del catálogo, almacén de envíos (Supabase / local) y esquema SQL
    ├── layouts/               # Layout principal con pie legal
    ├── lib/                   # Lógica pura y tests unitarios (*.test.ts)
    └── pages/                 # Rutas estáticas y endpoints bajo demanda (/enviar-video, /moderar)
```

## Desarrollo en local

Requisitos: **Node.js `>= 22.23.4`**.

1. Instala las dependencias:
   ```sh
   npm install
   ```
2. Crea un archivo `.env` a partir de `.env.example` (opcional en `dev`; para probar `/moderar` en local define `MODERATION_USER` y `MODERATION_PASSWORD`).
3. Arranca el servidor de desarrollo:
   ```sh
   npm run dev
   ```
   En `astro dev` se muestran también los platos con `draft: true` y, si no configuras Supabase, los envíos se guardan localmente en `.local/submissions.json` (ignorado por git).

### Comandos disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Servidor local de desarrollo en `http://localhost:4321` |
| `npm test` | Ejecuta toda la suite de tests unitarios (Vitest) |
| `npm run test:watch` | Vitest en modo observación |
| `npm run check` | Verificación de tipos TypeScript y Astro (`astro check`) |
| `npm run build` | Genera la web de producción con el adaptador de Vercel |
| `npm run preview` | Previsualiza el build estático en local |

## Despliegue en producción (Vercel + Supabase)

1. Crea un proyecto en **Supabase** y ejecuta el contenido de [src/data/submissions-schema.sql](src/data/submissions-schema.sql) en el **SQL Editor** (crea las 3 tablas con RLS activado y permisos explícitos para `service_role`).
2. Conecta el repositorio en **Vercel** (preset **Astro**; Web Analytics y Speed Insights desactivados).
3. Crea un **Deploy Hook** en *Settings → Git → Deploy Hooks* apuntando a `main`.
4. Configura estas variables en *Settings → Environment Variables* (**Production** y **Preview**) con *"Automatically expose System Environment Variables"* activado:

| Variable | Tipo recomendado | Uso |
| :--- | :--- | :--- |
| `LEGAL_OWNER_NAME` | Config | Nombre del titular en el Aviso Legal |
| `LEGAL_OWNER_EMAIL` | Config | Correo de contacto en el Aviso Legal |
| `SUPABASE_URL` | Config | Project URL de Supabase (*Data API*) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Secret key de Supabase (`sb_secret_…`) |
| `MODERATION_USER` | Config | Usuario HTTP Basic Auth para `/moderar` |
| `MODERATION_PASSWORD` | Secret | Contraseña HTTP Basic Auth para `/moderar` |
| `VERCEL_DEPLOY_HOOK_URL` | Secret | URL del Deploy Hook para regenerar tras aprobar |
| `RATE_LIMIT_SALT` | Secret | Cadena aleatoria para hashear IPs del anti-spam |

> No definas `ALLOW_DRAFT_LEGAL` en Vercel: el build está protegido para fallar si detecta esa variable en un despliegue de Vercel.

## Metodología (Spec-Driven Development)

El proyecto sigue un flujo **SDD** guiado por [docs/constitution.md](docs/constitution.md). Cada funcionalidad se define y aprueba en `specs/NNN-nombre/` (`spec.md` → `plan.md` → `tasks.md`) antes de escribir código:

- `001-dish-catalog` — Catálogo de platos y fichas
- `002-macro-calculation` — Tabla nutricional local y cálculo exacto de macros
- `003-creator-videos` — Vídeos oficiales de creadores con carga bajo clic
- `004-privacy` — Privacidad, cookies e información legal
- `005-creator-submissions` — Formulario de envío de vídeos y cola de moderación
- `006-dish-filters` — Búsqueda y filtros por temáticas, ingredientes y macros por 100 g
