# Tareas 004 — Privacidad, cookies e información legal

Plan: `specs/004-privacy/plan.md` (aprobado). Decisiones aplicadas:
- Las marcas "(Pendiente de revisión profesional)" son visibles.
- Las direcciones son `/privacidad-y-cookies/` y `/aviso-legal/`.
- `ALLOW_DRAFT_LEGAL` se activa con el valor exacto `1`.
- `updated` es obligatoria en los dos textos.
- `inventario.md` se conserva. Una tarea cada vez: tests primero (en rojo), luego el código, `npm test` y `npx astro check` en verde, marcar la tarea y parar. El "build en verde" de estas tareas se hace con el modo de verificación local (`ALLOW_DRAFT_LEGAL=1`) hasta que el usuario apruebe los textos (RNF-7). Claude nunca cambia un texto legal a `aprobado` (RNF-4) y nunca escribe en el chat ni en ningún archivo versionado los datos del titular.

- [x] **T1. Comprobar en la documentación oficial los [VERIFICAR] del plan y anotar el resultado (con enlaces) en el plan.** RF-11, RF-17, RF-18, RNF-5
  - Hecho cuando: queda anotado en el plan, con su fuente oficial:
    - `astro:env` en Astro 7: variables `server`/`secret` opcionales, leídas en el build de páginas estáticas desde `.env` y desde el entorno del proceso, y sin llegar nunca al cliente. Si no se confirma, se anota el plan B (`process.env` en `src/data/`) y se pregunta antes de seguir.
    - La variable `VERCEL` en los builds de Vercel.
    - `render()` del Markdown de una colección `glob`.
    - Cómo llegan las fechas del frontmatter.
    - Las 4 direcciones de políticas de privacidad.

- [x] **T2. Validaciones básicas: `isValidEmail`, `validateOwner` e `isVerificationMode` en `src/lib/legal.ts`.** RF-11, RF-12, RF-17
  - Hecho cuando: `legal.test.ts` pasa con todos los correos de la spec (válidos y no válidos) y con los casos de titular (falta, vacío, espacios, correo no válido), y `isVerificationMode` solo da verdadero con `'1'`. `npm test` y `npx astro check` en verde.

- [x] **T3. Textos legales y bloqueos: `validateLegalTexts`, `legalBuildIssues`, `formatUpdatedDate` y `formatAllErrors` con errores legales.** RF-6, RF-12, RF-13, RF-14, RF-16, RF-18
  - Hecho cuando: los tests cubren:
    - Texto que falta o no está previsto; `status` ausente o inválido; clave desconocida.
    - `updated`: ausente, o escrita sin comillas (llega como `Date`) → error; `"2026-02-30"`, `"2026-13-01"` o `"27/11/2026"` → error; `"2026-11-27"` → válida.
    - `formatUpdatedDate` con `timeZone: 'UTC'` da "27 de noviembre de 2026" también en una zona horaria negativa.
    - La matriz dev / build × modo × Vercel: dev no bloquea; build sin modo bloquea; build con modo no bloquea; modo + Vercel → error de RF-18 aunque los textos estén aprobados; los errores de contenido paran siempre.
    - Un único texto con errores legales, de tabla y de platos que nunca contiene el nombre ni el correo.
    - Tests en verde.

- [x] **T4. Integración: `env.schema` en `astro.config.mjs`, colección `legal`, `loadSite()` en `src/data/catalog.ts`, `.env.example`, `.gitignore` y los dos textos legales iniciales en borrador.** RF-6, RF-11, RF-12, RF-14, RF-15, RF-16, RF-17, RF-18
  - Hecho cuando:
    - Existen `privacidad-y-cookies.md` y `aviso-legal.md` con `status: borrador`, `updated` entre comillas (`"AAAA-MM-DD"`) y un cuerpo provisional "Texto pendiente de redacción".
    - `.gitignore` ignora `.env.*` salvo `.env.example`, y `git status` no muestra `.env`.
    - Con builds temporales (luego se deshacen los cambios de prueba):
      - Sin modo, `npm run build` falla con un único mensaje (textos en borrador + datos del titular).
      - Con `ALLOW_DRAFT_LEGAL=1`, pasa.
      - Con `ALLOW_DRAFT_LEGAL=true`, falla.
      - Con `ALLOW_DRAFT_LEGAL=1` y `VERCEL=1`, falla con el error de RF-18.
      - Con el modo y un plato publicado inválido, falla con el error del plato.
    - `npm test` y `npx astro check` en verde.

- [x] **T5. Interfaz legal: pie en `Layout.astro`, `LegalPage.astro` y las páginas `/privacidad-y-cookies/` y `/aviso-legal/`.** RF-6, RF-7, RF-9, RF-10, RF-12, RF-13, RNF-1, RNF-2
  - Hecho cuando: con Chrome DevTools (escritorio y 375 px), en `astro dev` y en el build con modo:
    - El pie con los dos enlaces aparece al final del listado, de una ficha, de las dos páginas legales, de la 404 (dirección cualquiera) y de un borrador en dev.
    - En cada página legal su enlace lleva `aria-current="page"`.
    - Las páginas muestran la etiqueta "Borrador pendiente de revisión: no publicar" (visible a 375 px y presente en el árbol de accesibilidad) y la fecha "Última actualización: …".
    - Sin datos en `.env`, se ve "Faltan los datos del titular" en el nombre y en el correo. Con datos de prueba ficticios en `.env` (luego se quitan), el correo es un enlace `mailto:` sin ofuscar.
    - Todo se usa con teclado, sin desplazamiento horizontal.
    - `npx astro check` en verde.

- [x] **T6. Aviso de los vídeos: texto nuevo y "Más información" en `CreatorVideos.astro`.** RF-5
  - Hecho cuando: con un borrador temporal con vídeos de ids inventados (luego se borra), en Chrome DevTools:
    - Antes de cargar se ve "Al cargarlo se descarga contenido de <plataforma>, que puede usar cookies. Más información".
    - El enlace tiene el nombre accesible "Más información sobre la privacidad de <plataforma>" y abre `/privacidad-y-cookies/` en la misma pestaña.
    - El aviso desaparece al cargar el vídeo, y sin JS no hay aviso ni enlace.
    - Los tests y `npx astro check` en verde.

- [x] **T7. Inventario real de terceros y almacenamiento (base de la redacción).** RF-1, RF-2, RF-3, RNF-3
  - Hecho cuando: en el build con modo (`npm run build` + `npm run preview`), con Chrome DevTools, la caché desactivada y un borrador temporal con un vídeo de cada plataforma (ids inventados; luego se borra), queda anotado en `specs/004-privacy/inventario.md`:
    - Sin cargar vídeos, en el listado, una ficha, las páginas legales y la 404: peticiones a terceros y a `/_vercel/` (deben ser 0) y almacenamiento propio (cookies, local, sesión, IndexedDB; debe estar vacío).
    - Tras cargar cada vídeo: qué tercero aparece y qué datos recibe, descrito sin listas de dominios, y el almacenamiento propio sigue vacío.
    - Si algo incumple RF-1–RF-3, la tarea PARA y lo informa.

- [x] **T8. Redacción del borrador de "Privacidad y cookies" y "Aviso legal".** RF-8, RF-9, RNF-1, RNF-3, RNF-4, RNF-5
  - Antes de empezar: si `LEGAL_OWNER_NAME` o `LEGAL_OWNER_EMAIL` no están en el `.env` local del usuario, la tarea PARA y los pide al coordinador. El usuario los escribe en su `.env`; no tiene por qué darlos en el chat. Claude nunca los inventa ni los copia a archivos versionados.
  - Hecho cuando:
    - Los dos `.md` tienen un texto en español claro basado en `inventario.md` y en las políticas oficiales (plan, sección 8), con `status: borrador` y `updated` del día entre comillas. Las políticas se enlazan con las direcciones confirmadas en T1:
      - Vercel: https://vercel.com/legal/privacy-notice, indicando que está solo en inglés.
      - Google/YouTube: https://policies.google.com/privacy?hl=es
      - TikTok: https://www.tiktok.com/legal/page/eea/privacy-policy/es
      - Instagram/Meta: https://privacycenter.instagram.com/policy/?locale=es_ES
    - "Privacidad y cookies" cubre todos los puntos de RF-8: Vercel (registros con IP, posible transferencia internacional), YouTube/Google, TikTok e Instagram/Meta (solo tras el clic, cada uno con qué datos recibe y cuándo, con enlace a su política), que el banner dentro de un reproductor es de la plataforma, y que la web no usa cookies propias, analítica ni almacenamiento.
    - Los puntos [PROFESIONAL] (base legal, plazos de conservación, AEPD y lo de RF-9) llevan la marca "(Pendiente de revisión profesional)".
    - La web se ve bien en el build con modo, con la etiqueta de borrador.
    - El estado sigue en `borrador`.

- [x] **T9. Verificación final con el modo de verificación local.** Todos los RF; criterios de finalización
  - Hecho cuando, con `ALLOW_DRAFT_LEGAL=1`:
    - Se repite el recorrido de T7 y lo observado coincide con lo que dice "Privacidad y cookies".
    - El pie está en todas las páginas, y las páginas legales, el aviso y la etiqueta funcionan a 375 px y con teclado.
    - Sin el modo, el build falla con el mensaje único; con `VERCEL=1` + modo, falla con el error de RF-18.
    - Una búsqueda de claves, tokens y de los datos del titular (leídos del `.env` por un comando que solo imprime el número de coincidencias, nunca el valor) da 0 en el contenido del repositorio, 0 en su historial (`git log -p`, sin contar los metadatos de autor) y 0 en `dist/` fuera de las dos páginas legales.
    - `npm test`, `npx astro check` y `npm run build` (con modo) en verde.
    - Los borradores temporales están borrados. `inventario.md` se conserva en `specs/004-privacy/` como prueba y no contiene datos personales: ni datos del titular, ni IP, ni identificadores de cookies.

- [ ] **T10. Aprobación del usuario y cierre.** RNF-4, RNF-5, RNF-7, RNF-8; criterios de finalización
  - El usuario, no Claude:
    - Revisa los dos textos y las 4 direcciones de políticas.
    - Revisa el panel de Vercel:
      - Web Analytics y Speed Insights desactivados.
      - `LEGAL_OWNER_NAME` y `LEGAL_OWNER_EMAIL` en "Production" y "Preview".
      - `ALLOW_DRAFT_LEGAL` sin definir.
      - La casilla "Enable access to System Environment Variables" marcada: sin ella no existe `VERCEL` y RF-18 no puede detectar Vercel.
    - Cambia `status` a `aprobado` en los dos textos.
  - Hecho cuando, tras esa aprobación y sin el modo:
    - `npm run build` pasa y las páginas legales no muestran la etiqueta de borrador.
    - Se repite la comprobación de red y almacenamiento del listado y de una página legal con el mismo resultado.
    - `MEMORY.md` está actualizado.
    - Los puntos [PROFESIONAL] siguen marcados, salvo que el usuario indique que un profesional los ha validado.
    - Recordatorio en el cierre: nunca desplegar una web generada en local (RNF-8).

- [x] **Correcciones tras validación (vuelta 1).** RF-8, RNF-3; constitución punto 5
  - "Privacidad y cookies": el apartado de YouTube, TikTok e Instagram describe por separado el recuadro con JavaScript (aviso, "Más información" y "Cargar vídeo") y sin JavaScript (enlace "Ver en <plataforma>"); la viñeta de TikTok ya no dice "y aunque no lo aceptes".
  - "Aviso legal", "Propiedad de los contenidos": el crédito identifica al creador y enlaza a su perfil si consta; el enlace a la publicación original solo se cita sin JavaScript.
  - Los dos textos siguen en `borrador`; `updated` sin cambios (ya es la fecha real del cambio, 2026-11-26).

- [x] **Correcciones tras validación (vuelta 2).** RF-8, RNF-3
  - "Privacidad y cookies": las frases de que la plataforma no recibe nada (resumen, "Sin recursos de terceros", apartado de vídeos y "Cómo evitar o borrar estos datos") cuentan también los enlaces a la plataforma: "Ver en…" (sin JavaScript) y el perfil del creador (con o sin JavaScript, en pestaña nueva).
  - Sigue en `borrador`; `updated` sin cambios (2026-11-26, fecha real del cambio).
