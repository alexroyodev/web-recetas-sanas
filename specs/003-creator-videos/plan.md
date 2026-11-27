# Plan 003 — Vídeos de creadores en la ficha del plato

Estado: aprobado. Decisiones del usuario:
1. Las claves son `videos` y, en cada vídeo, `url`, `creator` y `profile`.
2. Instagram usa el iframe `/p/<id>/embed/` aunque la documentación oficial no lo recoja para usarlo solo, sin `embed.js`. Es una decisión tomada: T1 no se para por ese motivo.
3. Tamaños: horizontal 16:9 hasta 640 px de ancho, con un alto mínimo de 200 px (cambio tras T1); vertical 9:16 hasta 320 px; Instagram 320 × 640 px fijos, con desplazamiento interno.

Spec: `specs/003-creator-videos/spec.md` (aprobada). No hay dependencias nuevas: se usan Astro 7, Zod v4 (`astro/zod`), TypeScript y Vitest, que ya están instalados, y la clase `URL` estándar de JavaScript. Los únicos servicios externos son los reproductores oficiales que aprueba la spec, y solo se cargan tras el clic del visitante.

> **Verificado en T1 (2026-11-26)** con la documentación oficial (web; Context7 no tiene estas páginas). El resultado está en la sección 5 y en "5.1 Verificación T1". Lo que la documentación no cubre (foco en el iframe, `/p/<id>/embed/` para reels) queda para comprobarlo a mano en T7 y T9.

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad | RF |
|---|---|---|
| `src/lib/video-url.ts` (nuevo) | `parseVideoUrl`, `parseProfileUrl`, `videoKey`, `embedUrl`, `watchUrl`, `PLATFORM_LABELS`, `creditText` (puras; solo `URL` estándar, sin red) | RF-2, RF-4, RF-9–RF-13, RF-16 |
| `src/lib/videos.ts` (nuevo) | Esquema Zod de un vídeo (claves desconocidas con modo publicar/borrador), `validateVideos` (publicado → vídeos + errores) y `draftVideos` (borrador → vídeos válidos) | RF-1–RF-4, RF-14–RF-20 |
| `src/lib/catalog.ts` | `validateCatalog` añade los errores de `validateVideos` y pone `videos` en cada plato; `toDraftView` usa `draftVideos`; `describeField` nombra "vídeo N: dirección" | RF-14–RF-20 |
| `src/lib/dish-schema.ts` | Tipo `Dish` con `videos: Video[]`. La validación de vídeos no entra en `publishedDishSchema` (sección 7, decisión 2) | RF-1 |
| `src/lib/test-fixtures.ts` | + direcciones de prueba (inventadas, solo para tests: nunca en `src/content/`) | — |
| `src/lib/video-url.test.ts`, `src/lib/videos.test.ts` (nuevos), `catalog.test.ts` (ampliado) | Tests Vitest | todos los de lógica |
| `src/components/CreatorVideos.astro` (nuevo) | Sección "Vídeos de creadores": lista de tarjetas, mejora progresiva y `<script>` del componente | RF-7–RF-13, RNF-2, RNF-3, RNF-6 |
| `src/pages/platos/[id].astro` | Inserta `CreatorVideos` después de `.recipe`, a todo el ancho | RF-7, RF-8 |
| `src/content/dishes/prueba-videos.yaml` (temporal, T9) | Borrador de prueba con los 3 vídeos reales que da el usuario. Se BORRA al cerrar la spec | criterios de finalización |

## 2. Formato en el YAML del plato y esquema Zod

```yaml
videos:                       # opcional; 0 a 3; ausente, vacío o [] = sin vídeos
  - url: https://www.youtube.com/watch?v=TestVideo01
    creator: Ana Cocina
    profile: https://www.youtube.com/@anacocina   # opcional
```
Claves en inglés, como el resto del esquema: `url`, `creator` y `profile` (ver pregunta 1).

### 2.1 `videoSchema` — `videos.ts` (fábrica `makeVideoSchema({ unknownKeys: 'reject' | 'ignore' })`)
Sigue el mismo patrón que `makeIngredientSchema` de la 002:
- La base es `z.looseObject` con el mensaje "debe ser un vídeo con dirección y nombre del creador". Un vídeo que no es un objeto falla con ese mensaje (RF-14).
- `url`: `z.unknown()`. Se valida en el `superRefine` con `parseVideoUrl`, que devuelve un motivo legible si falla.
- `creator`: `requiredText()` de `dish-schema.ts`. Da el mismo trato que la 001 a un vacío, a "   " y a un número (RF-3).
- `profile`: `z.preprocess(blankToUndefined, z.unknown().optional())`. Vacío o con solo espacios = no indicado (RF-4). Se valida en el `superRefine` con `parseProfileUrl(platform)`.
- `superRefine` con `{ when: isObjectPayload }` (aprendizaje de Zod v4: así se ejecuta aunque falle otro campo):
  - `url` ausente o vacía → issue en `['url']` "es obligatoria".
  - Si `parseVideoUrl` falla → issue en `['url']` con su motivo (p. ej. "debe empezar por https://").
  - Si la URL es válida y hay perfil, `parseProfileUrl(profile, platform)`; si falla → issue en `['profile']` ("debe ser una dirección https:// de <plataforma>").
  - En modo `reject`, una issue por cada clave fuera de `url`, `creator` y `profile`: `clave desconocida "<clave>"` (RF-14).
- `transform` → `Video = { url: ParsedVideo; creator: string; profile?: string }` (sin claves extra).

## 3. Funciones puras de `src/lib/`

```ts
// video-url.ts
type Platform = 'youtube' | 'tiktok' | 'instagram';
type VideoShape = 'horizontal' | 'vertical' | 'instagram';        // 16:9 | 9:16 | altura fija
type ParsedVideo = {
  platform: Platform; id: string; shape: VideoShape;
  kind: 'watch' | 'short' | 'tiktok' | 'post' | 'reel';            // para el enlace "Ver en"
  tiktokUser?: string;                                            // "@usuario", para el enlace de TikTok
};
type ParseResult<T> = { ok: true; value: T } | { ok: false; reason: string };

PLATFORM_LABELS: Record<Platform, 'YouTube' | 'TikTok' | 'Instagram'>
parseVideoUrl(value: unknown): ParseResult<ParsedVideo>
parseProfileUrl(value: unknown, platform: Platform): ParseResult<string>   // devuelve la URL recortada
videoKey(v: ParsedVideo): string                 // `${platform}:${id}` — "mismo vídeo" (RF-16)
embedUrl(v: ParsedVideo): string                 // src del iframe (sección 5, verificado en T1)
watchUrl(v: ParsedVideo): string                 // destino de "Ver en <plataforma>" (forma canónica)
creditText(creator: string, platform: Platform): string   // "Vídeo de Ana en YouTube"

// videos.ts
type Video = { url: ParsedVideo; creator: string; profile?: string };
type VideoIssue = { path: (string | number)[]; message: string };   // path relativo al plato: ['videos', 1, 'url']
validateVideos(raw: unknown): { videos: Video[]; issues: VideoIssue[] }    // plato publicado
draftVideos(raw: unknown): Video[]                                          // borrador
```

## 4. Algoritmos (pseudocódigo)

**parseVideoUrl(value)** (definición de dirección admitida, RF-2):
```
si value no es string → fail "debe ser una dirección web"
t = trim(value); si t vacío → fail "es obligatoria"
si !t.startsWith('https://') (comparación sin mayúsculas solo del esquema) → fail "debe empezar por https://"
authority = texto entre "https://" y el primer '/', '?' o '#'
si authority contiene ':' o '@' → fail "no puede llevar puerto ni usuario"      // caso límite :443 y x@
   (se mira en el texto porque `new URL` borra el puerto por defecto: new URL('https://a.com:443').port === '')
u = new URL(t) (try/catch → fail "no es una dirección web válida")
host = u.hostname                                   // `URL` ya lo pasa a minúsculas
segs = u.pathname.split('/').slice(1); si el último es '' y hay más de 1 → quitarlo (una barra final)
   si queda algún '' (doble barra) → fail forma
YouTube   host ∈ {youtube.com, www.youtube.com, m.youtube.com}:
   segs = ['watch'] (exacto, sin barra final: `/watch/` no vale) → vs = u.searchParams.getAll('v');
        vs.length === 1 y /^[A-Za-z0-9_-]{11}$/ → { youtube, id, horizontal, watch }
   segs = ['shorts', id] y id con el patrón de 11 → { youtube, id, vertical, short }
host = 'youtu.be' (solo así): segs = [id] con el patrón de 11 → { youtube, id, horizontal, watch }
TikTok    host ∈ {tiktok.com, www., m.}: segs = [user, 'video', id], user /^@[^/]+$/, id /^\d+$/
          → { tiktok, id, vertical, tiktok, tiktokUser: user }
Instagram host ∈ {instagram.com, www., m.}:
   segs = [k, id] o [user, k, id], k ∈ {p, reel, reels}, user ∉ {p, reel, reels},
   id /^[A-Za-z0-9_-]+$/ → { instagram, id, instagram, k === 'p' ? post : reel }
cualquier otro caso → fail "no es una dirección admitida de YouTube, TikTok o Instagram"
```
- `u.search` y `u.hash` se ignoran, salvo `v` en `/watch`.
- `segs` distingue mayúsculas: `/Watch` y `/SHORTS` no valen.
- Los casos no válidos de la spec (`embed/`, `live/`, `music.youtube.com`, `/tv/`, `/photo/`, `vm.tiktok.com`, `/p/<id>/embed/`, `/shorts/<id>/extra`, `www.youtu.be`) caen en "otro caso".
- Alternativa descartada: expresiones regulares sobre la URL entera. Son frágiles con parámetros, fragmentos y mayúsculas del dominio; `URL` lo resuelve de forma estándar.

**parseProfileUrl(value, platform)** (RF-4): mismo control de texto, https, puerto y usuario. `host` debe estar en los dominios de la plataforma: YouTube `youtube.com` con `www.` o `m.` (nunca `youtu.be`); TikTok `tiktok.com`; Instagram `instagram.com`. El camino puede ser cualquiera. Devuelve la URL recortada.

**videoKey**: `${platform}:${id}`. El `id` se compara tal cual, distinguiendo mayúsculas.

**watchUrl** (enlace "Ver en", RF-11): la forma canónica. Así no se arrastran parámetros de seguimiento (`si`, `igsh`):
- YouTube: `https://www.youtube.com/watch?v=<id>`, o `/shorts/<id>` si era un Short.
- TikTok: `https://www.tiktok.com/<@usuario>/video/<id>`.
- Instagram: `https://www.instagram.com/p/<id>/` o `/reel/<id>/`.

**validateVideos(raw)** (RF-1, RF-14–RF-17):
```
si raw es undefined o null → { videos: [], issues: [] }                      // RF-1
si !Array.isArray(raw) → issue ['videos'] "debe ser una lista de vídeos"     // RF-15
si raw.length > 3 → issue ['videos'] "puede tener como máximo 3 vídeos (tiene N)"   // RF-15, y se sigue
para cada (item, i): r = videoSchema(reject).safeParse(item); sus issues → ['videos', i, ...path]
repetidos: agrupar por videoKey las entradas cuya url es válida (aunque fallen otros campos)
   para cada grupo con posiciones [p1, p2, …]: por cada aparición desde la segunda →
   issue ['videos', pk, 'url'] "el mismo vídeo aparece en las posiciones 1, 2 y 3"   // RF-16, como la 002
videos = los items válidos si no hay ninguna issue; si las hay, []   (el plato no se publica)
```
Todas las issues salen en una sola pasada (RF-17).

**draftVideos(raw)** (RF-18, RF-19):
```
si !Array.isArray(raw) → []                                       // se ignora entera
para cada item: u = parseVideoUrl(item.url); c = requiredText(item.creator)
   si item no es objeto, !u.ok o !c → saltar
   p = parseProfileUrl(item.profile, u.platform); profile = p.ok ? p.value : undefined   // solo se descarta el perfil
   si videoKey ya visto → saltar (vale la primera aparición válida)
   añadir; parar al llegar a 3                                      // RF-19
```
Las claves desconocidas no se miran (modo `ignore`).

**validateCatalog / toDraftView** (integración):
- Publicado: `for (issue of validateVideos(data.videos).issues) addError(issue.path, issue.message)`, junto al resto (RF-17). Un plato sin errores guarda `videos`.
- Borrador: `videos = draftVideos(data.videos)`.
- `describeField`: `['videos']` → "vídeos"; `['videos', i]` → "vídeo i+1"; `['videos', i, k]` → "vídeo i+1: <etiqueta>", con `VIDEO_LABELS = { url: 'dirección', creator: 'nombre del creador', profile: 'enlace al perfil' }`. Una clave desconocida se muestra tal cual.
- `formatAllErrors` no cambia.

## 5. Reproductores oficiales (verificado en T1)
`embedUrl(v)`:
- YouTube (watch y Shorts): `https://www.youtube-nocookie.com/embed/<id>?playsinline=1`, SIN `autoplay` (cambio menor tras T1, 2026-11-26: las reproducciones automáticas no suman visitas al creador; el visitante reproduce con un segundo clic, como en Instagram). Hallazgo original de T1, que se conserva como referencia: Confirmado: modo de privacidad mejorada = mismo `/embed/<id>` en `www.youtube-nocookie.com`; `autoplay` y `playsinline` admiten `0`/`1`. Sin `mute` (la reproducción la inicia el clic del visitante). Sin `origin` ni `enablejsapi`: solo sirven para la IFrame Player API, que no usamos.
- TikTok: `https://www.tiktok.com/player/v1/<id>?autoplay=1`. Confirmado: es el TikTok Embed Player oficial, un iframe sin script ni token. Solo se cambia `autoplay` (por defecto `0`); el resto de parámetros (`controls`, `progress_bar`, `play_button`, `volume_control`, `fullscreen_button`, `timestamp`, `loop`, `music_info`, `description`, `rel`, `native_context_menu`, `closed_caption`, `force_muted`) se dejan por defecto.
- Instagram (post y reel): `https://www.instagram.com/p/<id>/embed/`. NO documentado: Meta solo documenta el botón "Insertar" y oEmbed (blockquote + `embed.js`; oEmbed exige App Review y token). Tampoco documenta si `/p/<id>/embed/` sirve para reels. Decisión del usuario: se usa este iframe igualmente; que funcione con un reel real se comprueba en T9.

Atributos del iframe, creado por el script del componente:
```
src = embedUrl, title = creditText(...)   (RNF-3)
allow = "autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write; web-share"
allowfullscreen
referrerpolicy = "strict-origin-when-cross-origin"   // YouTube exige el Referer (confirmado)
loading = "eager"                                     // se crea tras el clic: tiene que cargar ya
```
Sin `sandbox`: ninguna de las tres plataformas lo pide ni lo documenta, y restringiría sus reproductores.

### 5.1 Verificación T1 (fuentes)
| Punto | Resultado | Fuente |
|---|---|---|
| URL `youtube-nocookie.com/embed/<id>` | Confirmado (modo de privacidad mejorada, solo para webs) | https://support.google.com/youtube/answer/171780 |
| `autoplay=1`, `playsinline=1` | Confirmado, valores `0`/`1` | https://developers.google.com/youtube/player_parameters |
| `referrerpolicy` en YouTube | Obligatorio enviar `Referer`; recomiendan `strict-origin-when-cross-origin`. Sin él el reproductor da "Error 153" (esto último no lo dice la documentación oficial; sale de informes de usuarios, p. ej. https://til.simonwillison.net/youtube/fixing-153-embed) | https://developers.google.com/youtube/terms/required-minimum-functionality |
| Reglas de YouTube para el reproductor incrustado | Mínimo 200 × 200 px (recomiendan 480 × 270 en 16:9); como mucho un reproductor reproduciéndose solo a la vez; autoplay solo con más de la mitad visible; nada encima del reproductor | ídem |
| Autoplay y visitas | "Los vídeos incrustados reproducidos automáticamente no suman visualizaciones" | https://support.google.com/youtube/answer/171780 |
| TikTok `/player/v1/<id>` y parámetros | Confirmado; sin token ni registro; ejemplo oficial con `allow="fullscreen"` y `title`; TikTok puede limitar el uso por dominio; error 3002 si el navegador bloquea el autoplay | https://developers.tiktok.com/doc/embed-player (actualizada el 28-10-2026) |
| Términos de TikTok | Sin cláusulas sobre el reproductor incrustado; solo no alterar avisos legales ni de marca | https://www.tiktok.com/legal/page/global/tik-tok-developer-terms-of-service/en |
| Instagram | Solo botón "Insertar" y oEmbed (`embed.js`, App Review); el iframe solo no está documentado. La inserción muestra el usuario y el enlace al perfil del creador | https://developers.facebook.com/docs/instagram-platform/embed-button · https://developers.facebook.com/docs/instagram-platform/oembed |
| `allow="autoplay"` | Necesario: un iframe de otro origen solo puede reproducir solo si la página le delega el permiso; con el clic del visitante en nuestra página, Chrome lo permite con sonido | https://developer.chrome.com/blog/autoplay |
| `allow` del resto | Ninguna documentación oficial lo fija para YouTube (el código de "Compartir > Insertar" de YouTube trae `accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share`); se mantiene la lista del plan, que cubre `autoplay` y `fullscreen` | — |
| `prefetch` de Astro | Solo enlaces internos; `astro.config.mjs` no lo activa | https://docs.astro.build/en/guides/prefetch/ |
| `iframe.focus()` | No lo cubre ninguna documentación de las plataformas: se comprueba en T7 | — |

## 6. Interfaz — `CreatorVideos.astro` (props: `videos: Video[]`)
Si `videos.length === 0` no pinta nada (RF-8).
```html
<section class="videos" aria-labelledby="videos">
  <h2 id="videos">Vídeos de creadores</h2>                          RF-7
  <ul class="video-list">
    <li class="video-card">                                          ← el "recuadro" (sección 7, decisión 6)
      <div class="frame frame--horizontal|vertical|instagram"
           data-embed-src="{embedUrl}" data-title="{creditText}">
        <p class="notice" hidden>Al cargarlo se descarga contenido de YouTube</p>     RF-10
        <a class="watch-link" href="{watchUrl}" target="_blank" rel="noopener noreferrer">
          Ver en YouTube</a>                                         RF-11 (sin JS)
      </div>
      <p class="credit">Vídeo de <a href="{profile}" target="_blank" rel="noopener noreferrer">Ana Cocina</a>
         en YouTube</p>                                              RF-13 (el enlace solo si hay perfil)
    </li>
  </ul>
</section>
```
`<script>` del componente: Astro lo empaqueta y lo sirve desde el propio dominio, sin dependencias. Para cada `.frame`:
1. Quita `hidden` del aviso y sustituye el enlace por `<button type="button">Cargar vídeo</button>` con `aria-label="Cargar vídeo de <creador> en <plataforma>"` (RNF-3). Sin JS se queda el enlace, y nunca hay un botón muerto (RF-11).
2. Al hacer clic: crea el `<iframe>` (sección 5), vacía el `.frame` (desaparece el aviso), inserta el iframe y llama a `iframe.focus()` (RF-12). El crédito sigue en `.credit`.

Antes del clic no se hace ninguna petición a la plataforma (RNF-6):
- La URL del reproductor solo está en `data-embed-src`, que no dispara peticiones.
- No hay `<link rel="preconnect|dns-prefetch">`, ni miniaturas, ni scripts de terceros.
- Los `<a>` no se precargan: `astro.config.mjs` no activa `prefetch`, y si se activara solo afecta a enlaces internos (verificado en T1: https://docs.astro.build/en/guides/prefetch/).

Estilos:
- Sección después de `.recipe`, fuera de la rejilla de 2 columnas: a todo el ancho en escritorio y tras los pasos en móvil (RF-7).
- `.video-list`: `display: flex; flex-wrap: wrap; gap: 1.25rem`. En móvil, una columna (`flex-direction: column`, por debajo de 52rem).
- `.frame`:
  - `horizontal`: `aspect-ratio: 16 / 9; width: min(100%, 40rem); min-height: 200px` (máx. 640 px de ancho). El alto mínimo de 200 px es el mínimo de YouTube (200 × 200) y se añadió como cambio menor tras T1. A 375 px el marco queda de unos 343 × 200, no 16:9 exacto.
  - `vertical`: `aspect-ratio: 9 / 16; width: min(100%, 20rem)` (máx. 320 px, unos 569 px de alto).
  - `instagram`: `width: min(100%, 20rem); height: 40rem` (640 px, más que los 569 de 9:16). El iframe ocupa el 100 % y el contenido que no cabe se desplaza dentro de él (RF-9).
  - El iframe es `width: 100%; height: 100%; border: 0`: el tamaño del `.frame` no cambia al cargar (RF-9).
- `max-width: 100%` en todo: sin desplazamiento horizontal a 375 px (RNF-2).

## 7. Decisiones (con la alternativa descartada)
1. **`URL` estándar + comprobación previa del texto de la autoridad** (puerto y usuario). `URL` normaliza el dominio a minúsculas y separa camino, parámetros y fragmento. Pero borra el puerto 443, así que hace falta mirar el texto. Descartadas las regex sobre la URL completa.
2. **Validación de vídeos en un módulo propio (`videos.ts`) llamado desde `validateCatalog`**, no dentro de `publishedDishSchema`. Así se controlan errores de lista (más de 3), de repetidos y de cada vídeo en una sola pasada, y el modo borrador. Descartado meterlo en el `z.object` del plato: los repetidos entre elementos y "seguir tras más de 3" complican el esquema, y en un borrador habría que reescribirlo.
3. **Fábrica `makeVideoSchema({ unknownKeys })`**, igual que los ingredientes de la 002 (`z.looseObject` + `superRefine` con `{ when }`). Descartado `z.strictObject`: da una sola issue en inglés sin ruta por clave.
4. **Iframe creado por un script propio, sin scripts de las plataformas** (decisión A de la spec). Descartados `embed.js` de Instagram y TikTok: cargan scripts de terceros en la página y hacen peticiones antes del clic.
5. **Mejora progresiva**: el HTML trae el enlace "Ver en"; el script lo convierte en botón. Sin JS nunca hay un botón muerto (RF-11). Descartado pintar el botón en el HTML con `<noscript>` para el enlace, porque mezcla dos marcados y el botón no funcionaría hasta que cargase el JS.
6. **El "recuadro" es la tarjeta (`.video-card`)**: el marco (`.frame`, con la proporción) y debajo el crédito. Solo se sustituye el contenido del marco, así que el crédito está siempre visible y no se duplica para los lectores de pantalla. Descartado repetir el crédito dentro del marco y debajo.
7. **`watchUrl` canónico** en lugar de la dirección tal cual se escribió: quita parámetros de seguimiento y sigue siendo la dirección del vídeo en su web. Descartado copiar la dirección escrita.
8. **Anchos máximos**: 640 px para horizontal y 320 px para vertical e Instagram; Instagram con 640 px de alto. Tres verticales caben uno al lado de otro en el contenedor de 72rem (1152 px); los horizontales pasan a la fila siguiente.

## 8. Estrategia de tests (Vitest)
Tests primero. Las direcciones de los tests son inventadas y con forma válida (p. ej. `TestVideo01`, el mismo id que usa `test-fixtures.ts`): solo se usan en `*.test.ts`, nunca en `src/content/`.
- `video-url.test.ts` (RF-2, RF-4, RF-9, RF-11, RF-16), un test por cada caso límite de "Direcciones":
  - Admitidas: `&t=30s`, `v` en otra posición, `youtu.be?si=`, `m.youtube.com/shorts/<id>/`, espacios y `WWW.YouTube.com`, fragmentos `#…`, TikTok con `@usuario`, las 6 formas de Instagram.
  - No válidas: id de 3 caracteres, `watch` sin `v`, `v` repetido, `/watch/?v=`, `http://`, `:443`, `x@`, `embed/`, `live/`, `music.`, listas, `vm.tiktok.com`, `/photo/`, TikTok con letras en el id o `@` vacío, `/tv/`, `/reel/p/AbC`, `/p/<id>/embed/`, `/shorts/<id>/extra`, `www.youtu.be`, `m.youtu.be`, `/Watch`, `/SHORTS`, Vimeo, texto y número.
  - `shape` de cada forma. `videoKey` igual en `watch`, `youtu.be` y `shorts` con el mismo id, y en `/p/`, `/reel/` y `/usuario/reel/`; distinto en `/p/AbC` y `/p/abc`.
  - `parseProfileUrl`: válido con cualquier camino; no válido con `http`, otra web, otra plataforma o `youtu.be`.
  - `embedUrl` y `watchUrl` por plataforma; `creditText`.
- `videos.test.ts` (RF-1, RF-3, RF-14–RF-19), un test por cada caso límite de "Datos del vídeo" y "Borradores":
  - `undefined`, `null` y `[]` → sin vídeos.
  - Texto en lugar de lista → error; 4 vídeos, uno inválido → 2 errores.
  - Sin `creator`, solo espacios o número → error; perfil vacío → no indicado; perfil inválido → error.
  - Clave desconocida → error con la clave; vídeo como texto → error.
  - Repetido en 1 y 2 → 1 error en el vídeo 2 con "1 y 2"; en 1, 2 y 3 → 2 errores; repetido con creador vacío → ambos.
  - `draftVideos`: no válidos ignorados, repetido una vez, primera aparición válida, perfil inválido descartado, 5 → 3, lista no válida → [].
- `catalog.test.ts` (RF-17, RF-18, RF-20):
  - Plato publicado con un vídeo de Vimeo + otro error de la 001 + uno de la 002 → todos en `errors` y en un único texto, con "vídeo 2: dirección".
  - Plato sin vídeos → `videos: []`. Borrador con vídeos no válidos → sin errores, con sus vídeos válidos.
  - El mismo borrador pasado a publicado → errores. Mismo vídeo en dos platos → sin error.
- La interfaz se verifica a mano con Chrome DevTools (T7–T9): red con la caché vacía, JS desactivado, teclado y 375 px.

## 9. Contenido y verificación con vídeos reales
- Los platos provisionales publicados **no** reciben vídeos (criterio de finalización).
- T9 usa un borrador temporal `src/content/dishes/prueba-videos.yaml` con 3 vídeos reales que **elige el usuario**, uno por plataforma, al menos uno con perfil y otro sin él. Claude no elige ni inventa direcciones. Si el coordinador no ha dado las URLs, la tarea PARA y las pide.
- El borrador solo se ve en `astro dev` y nunca entra en la web publicada. Se BORRA al cerrar la spec; se comprueba que no queda en `src/content/dishes/`.

## 10. Cobertura de RF
| RF | Dónde |
|---|---|
| RF-1 | `validateVideos` (ausente, `null`, `[]`), YAML `videos` |
| RF-2 | `parseVideoUrl` |
| RF-3 | `creator` con `requiredText` |
| RF-4 | `parseProfileUrl`, `profile` con `blankToUndefined` |
| RF-5, RF-6 | solo se guarda texto; sin red en `src/lib/` ni en el build |
| RF-7, RF-8 | `CreatorVideos.astro`, `platos/[id].astro` |
| RF-9 | `shape` + estilos `.frame--*` |
| RF-10–RF-12 | script de `CreatorVideos`, `embedUrl`, `creditText` |
| RF-13 | `.credit` con `target="_blank" rel="noopener noreferrer"` |
| RF-14–RF-17 | `videoSchema`, `validateVideos`, `validateCatalog`, `describeField`, `formatAllErrors` |
| RF-18–RF-20 | `draftVideos`, `toDraftView`, rama de borrador de `validateCatalog` |
| RNF-1–RNF-3 | textos, estilos, `aria-label` y `title` |
| RNF-4 | solo el YAML del plato |
| RNF-5, RNF-7 | reglas del autor (fuera del sistema) |
| RNF-6 | `data-embed-src`, sin preconnect ni miniaturas; T8 en la pestaña de red |
