# Plan 004 — Privacidad, cookies e información legal

Estado: aprobado. Decisiones del usuario:
1. Los puntos [PROFESIONAL] son visibles en la web como "(Pendiente de revisión profesional)" junto a cada punto, hasta que un profesional los valide.
2. Las direcciones son `/privacidad-y-cookies/` y `/aviso-legal/`.
3. Las variables son `LEGAL_OWNER_NAME`, `LEGAL_OWNER_EMAIL` y `ALLOW_DRAFT_LEGAL`, esta última con el valor exacto `1`.
4. La fecha de última actualización es obligatoria en los dos textos.
5. `inventario.md` se conserva en `specs/004-privacy/` como prueba, sin datos personales.

Spec: `specs/004-privacy/spec.md` (aprobada). No hay dependencias nuevas ni servicios externos nuevos: se usan Astro 7 (colecciones de contenido, `astro:env`), Zod v4, TypeScript y Vitest, que ya están instalados.

> **Verificado en T1 (2026-11-26) con Astro 7.4.13 instalado** (`node_modules/astro/package.json`). Fuentes: Context7 (`/withastro/docs`), webs oficiales y el código fuente instalado. Todo se confirma: el plan B (`process.env` en `src/data/`) NO hace falta.
> - **`astro:env`** — CONFIRMADO.
>   - Declaración: `env.schema` con `envField.string({ context: 'server', access: 'secret', optional: true })`; `envField` se importa de `astro/config` (desde Astro 5.0). Las secretas de servidor "no forman parte del bundle final" y se leen con `import { X } from 'astro:env/server'`. Fuente: https://docs.astro.build/en/guides/environment-variables/ (Context7) y https://docs.astro.build/en/reference/configuration-reference/#envschema
>   - Origen de los valores: `astro build` llama a `loadEnv(mode, root, "")` de Vite. Con el prefijo vacío lee `.env`, `.env.local`, `.env.production` y `.env.production.local` (modo `production`) y también TODAS las variables del proceso, que tienen prioridad. En `buildStart` copia el resultado a `process.env`, y el módulo `astro:env/server` lee cada secreta con `process.env[key]` al ejecutar el código del servidor. En una web estática ese código es el prerenderizado del build. Fuente: código instalado `node_modules/astro/dist/env/env-loader.js` (`getEnv`), `env/vite-plugin-env.js` (`buildStart`, `getTemplates`) y `env/runtime.js`.
>   - En `astro dev` (modo `development`) se leen `.env`, `.env.local`, `.env.development` y `.env.development.local`.
>   - Una variable con valor `""` llega como `undefined` (`templates/env.mjs`, `_internalGetSecret`). Encaja con "texto vacío = falta" de RF-11.
>   - Con `optional: true` una variable ausente es `undefined` y no lanza error; Astro solo valida tipo y presencia (`validateSecrets` es `false` por defecto).
>   - Cliente: si un módulo de cliente importa `astro:env/server`, el build falla con el error `ServerOnlyModule` ("Module is only available server-side"). Fuente: `env/vite-plugin-env.js` (`load`, `isAstroClientEnvironment`) y https://docs.astro.build/en/reference/errors/server-only-module/
>   - Límite documentado: `astro:env` no puede usarse en `astro.config.mjs` ni en scripts fuera de Astro. No afecta: se usa en `src/data/` y en componentes. Fuente: guía de variables de entorno, sección "Limitations".
>   - Ojo: el valor sí aparece en el HTML de las páginas que lo pintan (nombre y correo en las legales). Es lo buscado por RF-10/RF-11; RF-15 se comprueba en `dist/` fuera de esas dos páginas (T9).
> - **`VERCEL=1`** — CONFIRMADO, con una condición. Vercel la define "en build y en runtime" con el valor `1`, pero solo si el proyecto tiene marcada la casilla **"Enable access to System Environment Variables"** (Settings → Environment Variables). Sin ella, RF-18 no detecta Vercel. Fuente: https://vercel.com/docs/environment-variables/system-environment-variables (actualizada el 2026-07-15). → Se añade a lo que el usuario revisa en el panel de Vercel (T10).
> - **`render()`** — CONFIRMADO. `import { render } from 'astro:content'`; `const { Content, headings } = await render(entry)` acepta una entrada de cualquier colección Markdown, incluida la de `glob`; después se pinta con `<Content />`. Fuente: https://docs.astro.build/en/reference/modules/astro-content/#render (Context7) y la guía de colecciones ("Rendering body content").
> - **Fechas del frontmatter** — CONFIRMADO, con un matiz. Astro 7 parsea el frontmatter con `parseYaml` (`@astrojs/internal-helpers/dist/yaml.js`: paquete `yaml`, esquema `core` + etiqueta `timestamp`).
>   - Probado con `parseFrontmatter` del paquete instalado: `updated: 2026-11-27` sin comillas llega como `Date` (medianoche UTC); `updated: "2026-11-27"` llega como texto.
>   - **Matiz**: una fecha imposible sin comillas NO da error, se desborda: `2026-02-30` llega como `Date` del 2026-03-02. Con `Date` no se puede detectar; solo con el texto entre comillas.
>   - Con `z.unknown()` el valor pasa tal cual: el almacén de contenido serializa con `devalue`, que conserva `Date`.
>   - La `Date` es medianoche UTC: `formatUpdatedDate` debe formatear con `timeZone: 'UTC'` para no cambiar de día en zonas horarias negativas.
> - **Direcciones de las políticas** (sección 8) — 3 confirmadas y 1 corregida (ver allí).

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad | RF |
|---|---|---|
| `src/lib/legal.ts` (nuevo) | Puras: `isValidEmail`, `validateOwner`, `validateLegalTexts`, `isVerificationMode`, `legalBuildIssues`, `formatUpdatedDate` | RF-6, RF-8–RF-18 |
| `src/lib/legal.test.ts` (nuevo) | Tests Vitest | todos los de lógica |
| `src/lib/catalog.ts` | `formatAllErrors` admite los errores legales en el mismo texto | RF-12, RF-14 |
| `src/content/legal/privacidad-y-cookies.md`, `src/content/legal/aviso-legal.md` (nuevos) | Textos legales: frontmatter con `status` y `updated`; cuerpo en Markdown | RF-6, RF-8, RF-9, RF-13 |
| `src/content.config.ts` | + colección `legal` (laxa, `z.unknown()`), `glob` sobre `*.md` | RF-6, RF-13 |
| `astro.config.mjs` | `env.schema` con `LEGAL_OWNER_NAME`, `LEGAL_OWNER_EMAIL`, `ALLOW_DRAFT_LEGAL` y `VERCEL` (servidor, secretas, opcionales) (verificado en T1) | RF-11, RF-17, RF-18 |
| `src/data/catalog.ts` → `loadSite()` | Puente: valida tabla, platos y textos legales con el entorno, y lanza UN error con todo | RF-12, RF-14, RF-16, RF-18 |
| `src/components/LegalPage.astro` (nuevo) | Título, etiqueta de borrador, bloque del titular (o aviso "Faltan los datos del titular"), fecha y cuerpo | RF-8–RF-10, RF-12, RF-13 |
| `src/pages/privacidad-y-cookies.astro`, `src/pages/aviso-legal.astro` (nuevos) | Páginas legales | RF-6 |
| `src/layouts/Layout.astro` | Pie de página con los dos enlaces y `aria-current="page"` | RF-7 |
| `src/components/CreatorVideos.astro` | Aviso nuevo y enlace "Más información" | RF-5 |
| `.env.example` (nuevo) | Nombres de las variables, sin datos reales | RF-11, RF-15 |
| `.gitignore` | + `.env.*` con la excepción `!.env.example` (hoy solo ignora `.env` y `.env.production`) | RF-15 |

## 2. Datos

### 2.1 Textos legales — `src/content/legal/<id>.md`
```markdown
---
status: borrador          # borrador | aprobado. Solo el usuario lo cambia a "aprobado" (RNF-4)
updated: "2026-11-27"     # fecha de última actualización, la escribe el autor (AAAA-MM-DD)
---
## Quién trata tus datos
…texto en Markdown…
```
- Ids y direcciones fijos: `privacidad-y-cookies` → `/privacidad-y-cookies/` ("Privacidad y cookies") y `aviso-legal` → `/aviso-legal/` ("Aviso legal"). Los títulos de RF-6 los pone la página, no el texto.
- Los datos del titular **no** se escriben en el Markdown. `LegalPage` pinta un bloque fijo "Titular: <nombre> · Contacto: <correo>" con los datos del entorno, y el texto se refiere a "el titular indicado arriba". Así no hacen falta plantillas dentro del Markdown, y los datos nunca están en el repositorio (RF-11, RF-15).
- Los puntos [PROFESIONAL] van marcados en el propio texto con la marca visible "(Pendiente de revisión profesional)" junto a cada punto, también en la web publicada, hasta que un profesional los valide (decisión del usuario).

### 2.2 Variables de entorno (`astro:env`, todas `context: 'server'`, `access: 'secret'`, `optional: true`) (verificado en T1)
| Variable | Uso |
|---|---|
| `LEGAL_OWNER_NAME` | Nombre del titular (RF-11) |
| `LEGAL_OWNER_EMAIL` | Correo del titular (RF-11) |
| `ALLOW_DRAFT_LEGAL` | Modo de verificación local: activo solo con el valor exacto `1` (RF-17). Nunca en Vercel |
| `VERCEL` | La define Vercel durante el build (`1`); detecta la ejecución en Vercel (RF-18). Verificado en T1: solo existe si el proyecto tiene activado "Enable access to System Environment Variables" |

Se declaran opcionales para que la validación sea nuestra: en español y en el mensaje único. `astro:env` no valida nada más. `.env.example` lista las 3 primeras vacías, con un comentario: "ALLOW_DRAFT_LEGAL=1 solo en tu equipo; nunca en Vercel".

## 3. Funciones puras de `src/lib/legal.ts`
```ts
type LegalId = 'privacidad-y-cookies' | 'aviso-legal';
type LegalStatus = 'borrador' | 'aprobado';
type LegalText = { id: LegalId; status: LegalStatus; updated?: Date };
type Owner = { name?: string; email?: string };                 // solo los válidos
type LegalIssue = { scope: 'texto' | 'titular' | 'modo'; label: string; field: string; message: string;
                    blocking: 'always' | 'publish' };           // 'publish' = bloqueos de RF-12/RF-14

isValidEmail(text: string): boolean
validateOwner(env: { name?: unknown; email?: unknown }): { owner: Owner; issues: LegalIssue[] }
validateLegalTexts(entries: { id: string; data: unknown }[]): { texts: Map<LegalId, LegalText>; issues: LegalIssue[] }
isVerificationMode(value: unknown): boolean                     // value === '1'
legalBuildIssues(input: { issues: LegalIssue[]; texts: Map<LegalId, LegalText>; isDev: boolean;
                  verificationMode: boolean; onVercel: boolean }): LegalIssue[]
formatUpdatedDate(d: Date): string                              // "27 de noviembre de 2026"
```

## 4. Algoritmos

**isValidEmail(t)** (definición de correo válido):
```
t = trim(t); si vacío → false
si contiene espacio, ?, &, <, >, ",", comilla doble o simple → false
partes = t.split('@'); si partes.length ≠ 2 → false
[local, dominio] = partes; si local vacío → false
etiquetas = dominio.split('.'); si etiquetas.length < 2 o alguna vacía → false   // sin punto inicial/final ni ".."
→ true
```

**validateOwner** (RF-11, RF-12): `name = normalizeText(env.name)` (texto vacío = falta). `email` se recorta y se valida con `isValidEmail`. Cada fallo da una issue `{ scope: 'titular', field: 'nombre' | 'correo', blocking: 'publish', message: 'falta' | 'no es un correo válido' }`. Solo los datos válidos pasan a `owner`.

**validateLegalTexts** (RF-6, RF-13):
```
para cada id esperado sin entrada → issue always "falta el texto legal <título>"
para cada entrada con id desconocido → issue always "texto legal no previsto: <id>.md"
para cada entrada:
  data no es objeto → issue always
  claves fuera de {status, updated} → issue always "clave desconocida"
  status ∉ {borrador, aprobado} → issue always "debe ser borrador o aprobado"
  updated: obligatoria en los dos textos. Solo vale un TEXTO /^\d{4}-\d{2}-\d{2}$/ que sea una fecha real
     (año, mes 1–12, día existente en ese mes; 2026-02-30 no vale). Una `Date` (fecha escrita sin comillas)
     → issue always "escribe la fecha entre comillas, p. ej. \"2026-11-27\"". Ausente u otro valor → issue always
  si status = borrador → issue publish "está en borrador" (RF-14)
```
`updated` rechaza `Date` (cambio menor tras T1, 2026-11-26). YAML convierte una fecha sin comillas en `Date`, y una fecha imposible se desborda sin error (`2026-02-30` → 2 de marzo), así que no se puede detectar. Solo con el texto entre comillas se comprueba que la fecha es real. El texto validado se convierte en `Date` a medianoche UTC para mostrarlo.

**legalBuildIssues** (RF-12, RF-14, RF-16–RF-18):
```
out = issues con blocking = always            // errores de contenido: paran siempre, también en dev
si verificationMode y onVercel → out += issue always "el modo de verificación local (ALLOW_DRAFT_LEGAL) no puede usarse en Vercel"   // RF-18
si !isDev y !verificationMode → out += issues con blocking = publish   // RF-12, RF-14
devolver out
```
En `astro dev` (vista local) y con el modo activo, los borradores y los datos del titular que faltan no paran la web: se muestran con la etiqueta y el aviso (RF-12, RF-13, RF-16). El modo solo levanta esos dos bloqueos: los errores de platos, tabla y vídeos no pasan por aquí y siguen parando la web (RF-16).

**Mensaje único**: `formatAllErrors(foodErrors, dishErrors, legalErrors)`. Las líneas legales van al principio: `- Texto legal "Privacidad y cookies": estado — está en borrador`, `- Datos del titular: correo — no es un correo válido`. Mientras falten, nunca se imprime el valor del correo ni del nombre (RF-15). La cabecera suma también los errores legales.

**loadSite()** (`src/data/catalog.ts`, sustituye a `loadCatalog`; no es puro):
```
env = { name, email, mode, vercel } desde astro:env/server (verificado en T1)
legalEntries = getCollection('legal')
{ texts, issues: textIssues } = validateLegalTexts(legalEntries)
{ owner, issues: ownerIssues } = validateOwner(env)
legalErrors = legalBuildIssues({ issues: [...textIssues, ...ownerIssues], texts, isDev: import.meta.env.DEV,
                                 verificationMode: isVerificationMode(env.mode), onVercel: env.vercel === '1' })
… tabla y platos, como hasta ahora …
si hay algún error → throw new Error(formatAllErrors(...))
devolver { catalog, legal: { texts, owner, entries } }
```
Todas las páginas que ya validan (listado, fichas) y las páginas legales usan `loadSite()`. Así el build falla aunque solo cambie un texto legal.

## 5. Interfaz
- **Pie (`Layout.astro`)**, tras `<main>`, en todas las páginas, también la 404 y los borradores en dev (RF-7):
  ```html
  <footer class="site-footer"><nav aria-label="Información legal"><ul>
    <li><a href="/privacidad-y-cookies/" aria-current={actual ? 'page' : undefined}>Privacidad y cookies</a></li>
    <li><a href="/aviso-legal/" …>Aviso legal</a></li>
  </ul></nav></footer>
  ```
  - La página actual se detecta con `Astro.url.pathname` (con o sin barra final).
  - Sin correo en el pie.
  - Estilo como la cabecera, con `overflow-wrap: anywhere` y foco visible.
- **LegalPage.astro** (props: `title`, `text: LegalText`, `owner: Owner`, cuerpo renderizado):
  - `<h1>{title}</h1>`.
  - Si `status === 'borrador'`: `<p class="draft-label"><strong>Borrador pendiente de revisión: no publicar</strong></p>` justo tras el `<h1>`. Es texto normal en el flujo de la página, así que los lectores de pantalla lo leen en orden; usa los colores de borrador de la 001 y se ajusta a 375 px (RF-13).
  - Bloque del titular: `Titular: {owner.name ?? AVISO} · Contacto: {owner.email ? <a href="mailto:…">…</a> : AVISO}`, con `AVISO = "Faltan los datos del titular"` resaltado (RF-10, RF-12).
  - "Última actualización: 27 de noviembre de 2026" (`formatUpdatedDate`, `Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' })`). Se usa `timeZone: 'UTC'` para no cambiar de día en zonas horarias negativas.
  - Cuerpo Markdown con `render()` (verificado en T1).
- **CreatorVideos.astro** (RF-5): el aviso pasa a
  ```html
  <p class="notice" hidden>Al cargarlo se descarga contenido de {label}, que puede usar cookies.
    <a href="/privacidad-y-cookies/" aria-label={`Más información sobre la privacidad de ${label}`}>Más información</a></p>
  ```
  - Sigue oculto sin JS y desaparece al cargar el vídeo, porque el marco se vacía (spec 003).
  - El nombre accesible contiene el texto visible "Más información".
  - Es un enlace interno, en la misma pestaña.

## 6. Decisiones (con la alternativa descartada)
1. **Textos legales como colección Markdown con frontmatter `status`/`updated`**: editables a mano y versionados, con el estado junto al texto. Descartado un `.astro` por página, porque mezcla texto legal y código y deja el estado fuera del contenido.
2. **Datos del titular fuera del Markdown**, en un bloque fijo que rellena la página desde el entorno. Descartadas las plantillas (`{{nombre}}`) dentro del Markdown, porque necesitan un preprocesado propio o MDX (una dependencia nueva).
3. **`astro:env` con variables `server`/`secret` opcionales y validación propia**. `astro:env` impide por diseño que lleguen al cliente, y nuestra validación da mensajes en español en el mensaje único. Descartado `import.meta.env` sin esquema, que no protege contra el uso en el cliente; queda como plan B solo si T1 no confirma `astro:env` para páginas estáticas.
4. **Modo de verificación con valor exacto `1`** y bloqueo si `VERCEL=1` (RF-17, RF-18). Descartado aceptar cualquier valor "verdadero" ("true", "yes"), porque es más fácil de activar por error.
5. **Errores de contenido legal (falta un texto, estado inválido, clave desconocida) paran siempre**, también en dev, como los de los platos. Solo los bloqueos de RF-12 y RF-14 dependen del modo y de dev.
6. **Una sola validación del sitio (`loadSite`)**: tabla, platos y textos legales en un único mensaje (spec 001, RF-25). Descartado validar los textos legales en su página, porque los errores saldrían en mensajes separados.
7. **`.gitignore` con `.env.*` y `!.env.example`**: Vite también carga `.env.local` y `.env.development`, que hoy no están ignorados.

## 7. Estrategia de tests (Vitest)
- `legal.test.ts`:
  - `isValidEmail`: válido `ana@ejemplo.es`; no válidos `anagmail.com`, `ana@gmail`, `ana @gmail.com`, `a@b@c.es`, `ana@.es`, `ana@ejemplo.`, `ana@ejemplo..es`, `ana@.ejemplo.es`, `ana?x@ejemplo.es`, `"ana"@ejemplo.es`, `ana<x>@ejemplo.es` y vacío.
  - `validateOwner`: falta, vacío, solo espacios, correo no válido; solo pasan los válidos.
  - `validateLegalTexts`:
    - Texto que falta, id no previsto, `status` ausente o inválido, clave desconocida.
    - `updated` ausente, como `Date` (sin comillas) → error; `"2026-02-30"`, `"2026-13-01"` o `"27/11/2026"` → error; `"2026-11-27"` y `"2028-02-29"` → válidas.
    - Borrador → issue `publish`.
  - `isVerificationMode`: `'1'` → true; `'true'`, `'0'`, `''`, `undefined` → false.
  - `legalBuildIssues`, la matriz:
    - dev: borradores y titular → nada.
    - build sin modo → bloqueos.
    - build con modo → nada.
    - modo + Vercel → error RF-18, también con textos aprobados.
    - errores `always` → siempre.
  - `formatUpdatedDate` con `timeZone: 'UTC'`: `"2026-11-27"` → "27 de noviembre de 2026" en cualquier zona horaria. El test fuerza una zona negativa, p. ej. `TZ=America/New_York`, o compara con el formateador en UTC.
  - (RF-6, RF-8–RF-18)
- `catalog.test.ts`: `formatAllErrors` con errores legales, de tabla y de platos en un único texto. El texto nunca contiene el valor del nombre ni del correo. (RF-12, RF-14, RF-15)
- Lo demás se verifica a mano con Chrome DevTools (red, almacenamiento, 375 px, teclado) y con builds con y sin modo (T4, T9, T10).

## 8. Políticas de terceros (propuestas por Claude, comprobadas en T1 el 2026-11-26 y a revisar por el usuario, RNF-5)
- Vercel: `https://vercel.com/legal/privacy-notice`. Verificado en T1: la dirección propuesta (`/legal/privacy-policy`) responde con una redirección 301 a esta, "Privacy Notice" (actualizada el 2026-06-01). Solo en inglés: "Privacidad y cookies" lo indica junto al enlace ("en inglés"). Incluye una sección para el EEE y el Reino Unido
- Google / YouTube: `https://policies.google.com/privacy?hl=es`. Verificado en T1: oficial y cubre YouTube de forma expresa; en vigor desde el 2026-10-16. Sin `?hl=es` el idioma depende del navegador; con él, siempre en español
- TikTok (EEE): `https://www.tiktok.com/legal/page/eea/privacy-policy/es`. Verificado en T1: oficial para el EEE, Reino Unido y Suiza, en español (responsable TikTok Technology Limited, Irlanda); actualizada el 2025-11-30
- Meta / Instagram: `https://privacycenter.instagram.com/policy/?locale=es_ES`. Verificado en T1: es la "Política de privacidad de Meta" del centro de privacidad de Instagram (la antigua página de ayuda de Instagram, `help.instagram.com/519522125107875`, redirige aquí). Sin `?locale=es_ES` el idioma depende del navegador

## 9. Cobertura de RF
| RF | Dónde |
|---|---|
| RF-1–RF-4 | Sin cambios de código: se verifica en T7 y T9 (red y almacenamiento); RF-2 incluye las rutas `/_vercel/` |
| RF-5 | `CreatorVideos.astro` |
| RF-6, RF-7 | páginas legales, `Layout.astro` (pie) |
| RF-8, RF-9 | textos (T8), `LegalPage` (titular, fecha) |
| RF-10 | `LegalPage` (`mailto:`) |
| RF-11, RF-15 | `astro:env`, `.env.example`, `.gitignore`, búsqueda en el repositorio, su historial y `dist/` (T9) |
| RF-12–RF-14, RF-16–RF-18 | `legal.ts` (`validateOwner`, `validateLegalTexts`, `legalBuildIssues`), `loadSite`, `LegalPage` |
| RNF-3, RNF-7 | T7 (inventario), T8 (redacción), T9 (verificación con modo), T10 (sin modo, tras aprobar) |
| RNF-4, RNF-5, RNF-8, RNF-9 | T10 (aprobación y revisión del usuario) |
