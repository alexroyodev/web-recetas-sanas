# Tareas 003 — Vídeos de creadores en la ficha del plato

Plan: `specs/003-creator-videos/plan.md` (aprobado: claves `videos`/`url`/`creator`/`profile`; iframe `/embed/` de Instagram; tamaños 640 px / 320 px / 320 × 640 px). Una tarea cada vez: tests primero (en rojo), luego el código, `npm test` y `npx astro check` en verde, marcar la tarea y parar. Los puntos [VERIFICAR] del plan se comprueban con la documentación oficial (Context7 o la web oficial) al llegar a la tarea correspondiente. Si la documentación contradice el plan, se para y se pregunta.

- [x] **T1. Comprobar en la documentación oficial los reproductores (sección 5 del plan) y anotar el resultado en el plan.** RF-10, RF-12, RNF-6
  - Hecho cuando: queda anotado en el plan, con enlace a la página oficial, el resultado de cada [VERIFICAR] de la sección 5:
    - `youtube-nocookie.com/embed/<id>` con `autoplay` y `playsinline`, y `referrerpolicy`.
    - El reproductor de TikTok (`/player/v1/<id>`) y sus parámetros.
    - El `/embed` de Instagram para posts y reels.
    - Los atributos `allow`/`allowfullscreen`, la ausencia de `sandbox` y el comportamiento de `prefetch` de Astro.
  - Si el reproductor de YouTube o el de TikTok no ofrece un iframe oficial sin script ni token, la tarea se ha PARADO y se ha preguntado al usuario.
  - Instagram: si el iframe `/p/<id>/embed/` no está documentado para usarlo solo, se anota y se sigue. Es una decisión ya tomada por el usuario, así que no es motivo para parar.

- [x] **T2. Direcciones de vídeo, parte 1: `parseVideoUrl`, `videoKey` y `PLATFORM_LABELS` en `src/lib/video-url.ts`.** RF-2, RF-9, RF-16
  - Hecho cuando: `video-url.test.ts` pasa con todos los casos límite de "Direcciones" de la spec, admitidos y no válidos, incluidos `/watch/?v=`, `:443`, `x@`, `v` repetido, `/reel/p/AbC`, `www.youtu.be`, `/Watch` y los fragmentos. Además: `shape` correcta por forma, y `videoKey` igual entre las formas de un mismo vídeo y distinta con `AbC`/`abc`. `npm test` y `npx astro check` en verde.

- [x] **T3. Direcciones de vídeo, parte 2: `parseProfileUrl`, `embedUrl`, `watchUrl` y `creditText`.** RF-4, RF-11, RF-12, RF-13, RNF-3
  - Hecho cuando: los tests demuestran que el perfil es válido con cualquier camino de la misma plataforma y no válido con `http`, otra web, otra plataforma o `youtu.be`. También que `embedUrl` da las URL confirmadas en T1; que `watchUrl` da la forma canónica sin `si`/`igsh`; y que `creditText` da "Vídeo de <creador> en <plataforma>". Tests en verde.

- [x] **T4. Esquema y validación de vídeos: `makeVideoSchema`, `validateVideos` y `draftVideos` en `src/lib/videos.ts`.** RF-1, RF-3, RF-4, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19
  - Hecho cuando: `videos.test.ts` cubre los casos de "Datos del vídeo" y "Borradores" de la spec (plan, sección 8):
    - Ausente, `null` y `[]` = sin vídeos. Texto en lugar de lista → error. 4 vídeos con uno inválido → 2 errores.
    - Creador vacío o numérico → error. Perfil vacío = no indicado. Clave desconocida → error con la clave. Vídeo como texto → error.
    - Repetidos: un error por aparición desde la segunda, con todas las posiciones; repetido + otro error → ambos.
    - En borradores: inválidos ignorados, primera aparición válida, perfil inválido descartado solo, 5 → 3, lista no válida → [].
    - Tests en verde.

- [x] **T5. Integración en el catálogo: `validateCatalog`, `toDraftView`, `describeField` y el tipo `Dish` con `videos`.** RF-1, RF-14, RF-17, RF-18, RF-20
  - Hecho cuando: `catalog.test.ts` demuestra:
    - Un plato publicado con un vídeo de Vimeo, un error de la 001 y otro de la 002 da todos los errores en un único texto de `formatAllErrors`, con la etiqueta "vídeo 2: dirección".
    - Un plato sin vídeos trae `videos: []`.
    - Un borrador con vídeos no válidos no da errores y trae solo los válidos; ese borrador con `draft: false` sí da errores.
    - El mismo vídeo en dos platos distintos no da error.
    - Los tests de la 001 y la 002 siguen en verde.

- [x] **T6. Componente `CreatorVideos.astro` sin JavaScript (marcado y estilos) e inserción en la ficha.** RF-7, RF-8, RF-9, RF-11, RF-13, RNF-1, RNF-2
  - Hecho cuando: con un borrador temporal de prueba que usa las direcciones inventadas de los tests (luego se borra), en Chrome DevTools con JavaScript desactivado:
    - La ficha muestra la sección "Vídeos de creadores" después de los pasos (375 px) y a todo el ancho bajo la receta (escritorio).
    - Cada tarjeta tiene el marco con su tamaño: 16:9 hasta 640 px de ancho con un alto mínimo de 200 px (a 375 px, unos 343 × 200), 9:16 hasta 320 px e Instagram 320 × 640 px fijos con desplazamiento interno.
    - Cada tarjeta tiene el enlace "Ver en <plataforma>" con `target="_blank"` y `rel="noopener noreferrer"`, ningún botón, ningún aviso visible, y el crédito con o sin enlace al perfil.
    - Un plato sin vídeos no tiene la sección. El listado no cambia.
    - A 375 px no hay desplazamiento horizontal.
    - `npx astro check` en verde.

- [x] **T7. Script de carga: botón "Cargar vídeo", aviso, iframe con `embedUrl` (reproducción automática solo en TikTok; YouTube sin `autoplay`) y foco.** RF-10, RF-12, RNF-3, RNF-6
  - Hecho cuando: con el mismo borrador temporal y JavaScript activado, en Chrome DevTools:
    - Cada tarjeta muestra el aviso "Al cargarlo se descarga contenido de <plataforma>" y el botón "Cargar vídeo" con nombre accesible "Cargar vídeo de <creador> en <plataforma>" (comprobado en el árbol de accesibilidad). No hay ningún enlace "Ver en".
    - Al pulsarlo (ratón, y con Tab + Intro/Espacio), solo ese marco pasa a ser un iframe con `title` = crédito, los atributos de la sección 5 y el foco en el iframe. El aviso desaparece, el crédito sigue y el tamaño del marco no cambia (medido antes y después).
    - Con las direcciones inventadas el reproductor puede mostrar "vídeo no disponible": se verifica el mecanismo, no el vídeo.
    - `npx astro check` en verde.

- [x] **T8. Comprobación de red y de tamaños antes y después del clic.** RF-9, RNF-2, RNF-6
  - Hecho cuando: en Chrome DevTools, con la caché vacía (desactivada) y la ficha del borrador temporal recién cargada, la pestaña de red no muestra ninguna petición a los dominios listados en la spec ("Peticiones a la plataforma"), tampoco preconnect, dns-prefetch ni miniaturas. Tras pulsar un botón, solo aparecen peticiones del reproductor de ese vídeo. A 375 px y en escritorio, con 3 vídeos (uno de cada forma), no hay desplazamiento horizontal ni saltos de tamaño al cargar. El borrador temporal de prueba está borrado al terminar.

- [ ] **T9. Verificación final con 3 vídeos reales que da el usuario y cierre.** Todos los RF; criterios de finalización
  - Estado: PENDIENTE por decisión del usuario (2026-11-26). Se hará cuando haya platos reales; la spec se cierra como implementada sin ella (ver la nota de spec.md).
  - Antes de empezar: si el coordinador no ha dado 3 URLs reales (una de YouTube, una de TikTok y una de Instagram, con nombre del creador y, al menos en una, el perfil), la tarea PARA y las pide. Claude no elige ni busca vídeos.
  - Hecho cuando:
    - Existe temporalmente el borrador `src/content/dishes/prueba-videos.yaml` con esos 3 vídeos.
    - En `astro dev` con Chrome DevTools (escritorio y 375 px) se cumplen los criterios de finalización de la spec:
      - Red con caché vacía sin peticiones antes del clic.
      - Tras el clic, cada reproductor oficial se carga, recibe el foco y el crédito sigue. TikTok arranca solo (en escritorio); YouTube e Instagram necesitan un segundo clic.
      - Funciona con teclado, y sin JS aparece el enlace "Ver en".
    - Con datos temporales se comprueba que la web no se genera y sale un único mensaje con: un plato publicado con un vídeo de Vimeo, otro con el mismo vídeo en dos formas y otro con 4 vídeos, más un error de otra spec.
    - Al terminar, `prueba-videos.yaml` y los datos temporales están BORRADOS; `git status` no muestra ninguno de ellos.
    - `npm test`, `npx astro check` y `npm run build` en verde.
    - `MEMORY.md` actualizado.
