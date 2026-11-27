# Spec 003 — Vídeos de creadores en la ficha del plato

Estado: implementada

> Pendiente T9 (verificación con 3 vídeos reales elegidos por el usuario), que se hará cuando haya platos reales. Quedan sin verificar de punta a punta:
> - La reproducción real en YouTube con el segundo clic.
> - La reproducción automática de TikTok en escritorio.
> - `/p/<id>/embed/` con un reel real y su desplazamiento en 320 × 640.
> - Los enlaces "Ver en" y de perfil a páginas reales.
> - La parte de build y navegador de los criterios de finalización 5 y 6.

## Contexto y objetivo
Platos Sanos recrea en versión sana platos de restaurante. Muchos creadores de contenido (YouTube, TikTok, Instagram) han hecho vídeos de recetas parecidas. Esta spec permite que el autor añada a mano, a la ficha de un plato, hasta 3 vídeos de creadores que ha revisado y aprobado, para que el visitante vea cómo se prepara y el creador reciba las visitas.

Los vídeos nunca se descargan, se copian ni se resuben. Se guarda solo la dirección del vídeo en su plataforma, y se muestra con el reproductor incrustado oficial de esa plataforma, con crédito al creador (constitución, punto 6). Esos reproductores son contenido de terceros. Por eso solo se cargan cuando el visitante lo pide, y hasta entonces la página no hace ninguna petición a la plataforma. Es el único servicio externo que añade esta spec, y queda aprobado al aprobarla.

La "aprobación manual" de la constitución es la revisión del autor: añadir un vídeo a los datos del plato es aprobarlo. No es un permiso del creador, que no se registra (RNF-5).

Esta spec cambia el esquema de los platos con un dato nuevo, la lista de vídeos, y el usuario lo aprueba al aprobar la spec. Los envíos de vídeos por parte de los creadores y su moderación son la spec 005. El cumplimiento de privacidad y cookies (RGPD/LSSI) es la spec 004-privacy, que es requisito antes de publicar platos con vídeos.

Historial: el texto del aviso previo de RF-10 lo define ahora la spec 004-privacy (RF-5). El nuevo aviso es "Al cargarlo se descarga contenido de <plataforma>, que puede usar cookies." con un enlace "Más información". El formulario de envíos y la moderación pasan a ser la spec 005.

Historial: cambio menor tras T1 (2026-11-26), decidido por el usuario a partir de lo que dice la documentación oficial: YouTube ya no se reproduce solo, solo TikTok (RF-12), y el marco horizontal tiene un alto mínimo de 200 px (RF-9).

## Usuarios
- **Visitante**: persona que cocina un plato y quiere ver cómo lo prepara un creador.
- **Autor**: el dueño del proyecto, que elige, revisa y aprueba a mano los vídeos de cada plato y los añade a sus datos.
- **Creador**: persona que publicó el vídeo en su plataforma. No usa la web en esta spec; recibe el crédito y las visitas.

## Historias de usuario
- HU-1. Como visitante, quiero ver en la ficha de un plato vídeos de creadores que lo preparan para seguir la receta con imágenes.
- HU-2. Como visitante, quiero que un vídeo de otra plataforma solo se cargue si yo lo pido, para no recibir contenido de terceros sin querer.
- HU-3. Como visitante, quiero saber de qué creador es cada vídeo y poder ir a su perfil para seguirle.
- HU-4. Como visitante que navega con teclado o sin JavaScript, quiero poder llegar a cada vídeo igualmente.
- HU-5. Como autor, quiero añadir a mano a un plato la dirección de un vídeo que he revisado, sin subir ningún archivo, para no infringir derechos de terceros.
- HU-6. Como autor, quiero que la web no se genere si un vídeo de un plato publicado tiene datos no válidos, y que se me digan todos los errores de una vez junto con los del resto del plato, para no publicar vídeos rotos.
- HU-7. Como creador, quiero que mi vídeo se vea con el reproductor oficial de mi plataforma y con mi nombre, para que las visitas y el crédito sean míos.

## Definiciones
- **Plataforma admitida**: YouTube, TikTok o Instagram, escritas así en la interfaz. La plataforma de un vídeo se deduce de su dirección.
- **Dirección del vídeo**: la URL pública del vídeo en su plataforma. Es lo único que se guarda del vídeo en sí.
- **Dominios de cada plataforma**: `youtube.com` (y `youtu.be` solo para el enlace corto) para YouTube, `tiktok.com` para TikTok e `instagram.com` para Instagram. Cada uno se admite también con `www.` o `m.` delante, salvo `youtu.be`, que se admite tal cual. El dominio se compara sin distinguir mayúsculas.
- **Dirección admitida**: una dirección que, tras quitar los espacios del principio y del final, empieza por `https://`, usa un dominio de una plataforma admitida y tiene una de estas formas:
  - YouTube: `/watch` con el parámetro `v=<id>` (en cualquier posición entre los parámetros y una sola vez: un `v` repetido no es válido), `/shorts/<id>`, o `youtu.be/<id>`.
  - TikTok: `/@<usuario>/video/<id>`.
  - Instagram: `/p/<id>`, `/reel/<id>`, `/reels/<id>`, `/<usuario>/p/<id>`, `/<usuario>/reel/<id>` o `/<usuario>/reels/<id>`.
  - Detrás del `<id>` en el camino solo se admite una barra final; cualquier otro tramo no es válido (p. ej. `/p/<id>/embed/` o `/shorts/<id>/extra`). Detrás pueden ir parámetros (p. ej. `&t=30s`, `?si=…`, `?igsh=…`) y un fragmento (`#…`), que se ignoran: el minuto de inicio se pierde.
  - Las partes fijas del camino (`watch`, `shorts`, `video`, `p`, `reel`, `reels`) se escriben en minúsculas; solo el dominio se compara sin distinguir mayúsculas.
- **Identificador del vídeo (`<id>`)**: es obligatorio y se compara tal cual, distinguiendo mayúsculas. Su formato, comprobable sin consultar la plataforma, es:
  - YouTube: exactamente 11 caracteres entre letras sin tilde, números, `-` y `_`.
  - TikTok: solo números (al menos uno).
  - Instagram: al menos un carácter entre letras sin tilde, números, `-` y `_`.
  - `<usuario>` de TikTok: `@` seguido de al menos un carácter, sin `/`.
  - `<usuario>` de Instagram: un tramo no vacío sin `/` que no es `p`, `reel` ni `reels`.
- **Mismo vídeo**: dos direcciones admitidas de la misma plataforma con el mismo `<id>`, aunque tengan distinta forma. Por ejemplo, `watch?v=X`, `youtu.be/X` y `shorts/X`; o `instagram.com/p/X`, `/reel/X` y `/usuario/reel/X`.
- **Formato del vídeo**:
  - Vertical (proporción 9:16) para Shorts y TikTok.
  - Horizontal (16:9) para `watch?v=` y `youtu.be/`.
  - Instagram (todas sus formas) es una excepción: el recuadro tiene una altura fija mayor que la de 9:16, que fija el plan, y lo que no quepa del reproductor se desplaza dentro de su marco.
- **Enlace al perfil**: dirección `https://` en un dominio de la misma plataforma que el vídeo (con `www.` o `m.`, sin distinguir mayúsculas en el dominio), con cualquier camino. `youtu.be` no vale como perfil.
- **Reproductor oficial**: el reproductor incrustable oficial de la plataforma, en un marco incrustado (iframe) que crea la propia web, sin scripts de la plataforma en la página:
  - YouTube: su reproductor en el dominio sin cookies de YouTube (`youtube-nocookie.com`).
  - TikTok: su reproductor incrustable oficial.
  - Instagram: la versión incrustable oficial (`/embed`) de la publicación.
- **Recuadro del vídeo**: espacio propio de la web que ocupa el vídeo antes de cargarlo, del mismo tamaño y proporción que el reproductor. Solo contiene texto y elementos de la propia web, nunca imágenes ni contenido de la plataforma.
- **Crédito**: texto "Vídeo de <creador> en <plataforma>". Si el vídeo tiene enlace al perfil, el nombre del creador es un enlace a ese perfil.
- **Peticiones a la plataforma**: cualquier petición del navegador a `youtube.com`, `youtube-nocookie.com`, `ytimg.com`, `googlevideo.com`, `tiktok.com`, dominios `tiktokcdn`, `instagram.com`, `cdninstagram.com` o `fbcdn.net`, incluidas las conexiones anticipadas (preconnect, dns-prefetch) y las miniaturas.
- **Plato publicado**, **borrador**, **web publicada**, **vista de desarrollo local**, **texto vacío**: como en la spec 001.

## Requisitos funcionales

### Datos
- RF-1: EL SISTEMA permite asociar a cada plato una lista opcional de 0 a 3 vídeos. Cada vídeo tiene exactamente estos datos: dirección del vídeo (obligatoria), nombre del creador (obligatorio) y enlace al perfil (opcional). Una lista ausente, vacía o sin valor (vacía en los datos) cuenta como "sin vídeos".
- RF-2: EL SISTEMA solo acepta como dirección del vídeo una dirección admitida. Cualquier otra es un dato no válido (RF-14), por ejemplo:
  - Otra web (p. ej. Vimeo) o una dirección que no es `https://`.
  - Un identificador ausente o con un formato distinto del definido.
  - `youtube.com/embed/…`, `youtube.com/live/…`, `music.youtube.com`, listas de reproducción, Instagram `/tv/…`, TikTok `/photo/…` y los enlaces cortos `vm.tiktok.com`.
- RF-3: EL SISTEMA acepta como nombre del creador un texto no vacío. Un valor que no es texto (p. ej. un número) no es válido, igual que en la spec 001.
- RF-4: EL SISTEMA acepta como enlace al perfil solo un enlace al perfil según la definición; un texto vacío cuenta como no indicado.
- RF-5: EL SISTEMA guarda de cada vídeo solo su dirección y sus datos de texto. Nunca guarda, descarga ni resube el archivo del vídeo, una copia de él ni su miniatura.
- RF-6: EL SISTEMA no comprueba, al generar la web, que los vídeos sigan existiendo o sean públicos en su plataforma.

### Ficha del plato
- RF-7: CUANDO un plato tiene vídeos, EL SISTEMA muestra en su ficha una sección con el título "Vídeos de creadores" (al mismo nivel que los títulos "Ingredientes" y "Pasos") y una lista con sus vídeos, en el orden en que se escribieron.
  - En pantallas estrechas (como 375 px), la sección va después de los pasos, con un vídeo debajo de otro.
  - En escritorio, la sección ocupa todo el ancho debajo de las columnas de la receta, con los vídeos uno al lado de otro mientras quepan.
- RF-8: SI un plato no tiene vídeos, ENTONCES EL SISTEMA muestra la ficha sin la sección "Vídeos de creadores" y sin hueco vacío. El listado no muestra nada sobre los vídeos de ningún plato.
- RF-9: EL SISTEMA muestra cada recuadro y cada reproductor con el tamaño de su formato y con un ancho máximo en escritorio (que fija el plan), de forma que cargar el vídeo no cambia el tamaño del espacio que ocupa:
  - YouTube y TikTok: proporción 9:16 o 16:9. El horizontal (16:9) tiene además un alto mínimo de 200 px (mínimo de YouTube, 200 × 200), así que en pantallas estrechas deja de ser 16:9 exacto.
  - Instagram (excepción): altura fija mayor que la de 9:16; lo que no quepa se desplaza dentro del marco.
- RF-10: MIENTRAS el visitante no ha cargado un vídeo y su navegador ejecuta JavaScript, EL SISTEMA muestra en su lugar el recuadro con el crédito, el aviso previo definido en la spec 004-privacy (RF-5) y un botón con el texto visible "Cargar vídeo", y no hace ninguna petición a la plataforma.
- RF-11: MIENTRAS el navegador del visitante no ejecuta JavaScript, EL SISTEMA muestra en el recuadro el crédito y un enlace "Ver en <plataforma>" a la dirección del vídeo en su web, en lugar del botón y sin el aviso. El enlace se abre en una pestaña nueva, sin que esa página tenga acceso a la ficha (igual que el perfil, RF-13). Nunca muestra un botón que no funcione.
- RF-12: CUANDO el visitante activa el botón "Cargar vídeo", con el ratón o con el teclado, EL SISTEMA:
  - Sustituye el recuadro de ese vídeo, y solo de ese, por el reproductor oficial con ese vídeo.
  - Solo en TikTok, empieza a reproducirlo sin otro clic. Excepción: en los navegadores que bloquean la reproducción automática (p. ej. iOS) hace falta un segundo clic.
  - En YouTube y en Instagram no lo reproduce solo: el visitante reproduce el vídeo con un segundo clic en el reproductor. En YouTube el motivo es que, según su ayuda oficial, las reproducciones automáticas no suman visitas al creador; además así no suenan dos vídeos a la vez.
  - Pasa el foco al reproductor en todos los casos.
  - Quita el aviso y mantiene el crédito visible junto al reproductor.
- RF-13: CUANDO el visitante activa el enlace al perfil del crédito, EL SISTEMA lo abre en una pestaña nueva, sin que la página del perfil tenga acceso a la ficha.

### Validación
- RF-14: SI un vídeo de un plato publicado tiene algún dato no válido, ENTONCES EL SISTEMA no genera la web (ni la publicada ni la vista de desarrollo local) y muestra un mensaje que indica el plato, el vídeo (por su posición en la lista, contando desde 1, p. ej. "vídeo 2") y el campo que falla. Son datos no válidos:
  - Una dirección que falta, es un texto vacío o no es una dirección admitida (RF-2).
  - Un nombre del creador que falta, es un texto vacío o no es texto (RF-3).
  - Un enlace al perfil indicado que no cumple RF-4, incluido el de otra plataforma.
  - Una clave que no es ninguno de los datos de un vídeo; el mensaje indica la clave desconocida.
  - Un vídeo que no es un conjunto de datos (p. ej. un texto suelto).
- RF-15: SI la lista de vídeos de un plato publicado tiene un valor que no es una lista, o tiene más de 3 vídeos, ENTONCES EL SISTEMA no genera la web y muestra un mensaje que indica el plato y el problema.
- RF-16: SI un plato publicado tiene más de una vez el mismo vídeo, ENTONCES EL SISTEMA no genera la web y muestra un error por cada aparición desde la segunda, que indica el plato y todas las posiciones en que aparece ese vídeo (como los repetidos de la spec 002). El mismo vídeo en platos distintos está permitido.
- RF-17: CUANDO hay varios errores, EL SISTEMA los muestra todos en un único mensaje, sin detenerse en el primero (spec 001, RF-25; spec 002, RF-12). Entran los de varios vídeos, el de más de 3, los de repetidos, un repetido que además tiene otro error, los de otros datos del plato, los de la tabla nutricional y los de varios platos.

### Borradores
- RF-18: MIENTRAS un plato es borrador, EL SISTEMA muestra en la vista de desarrollo local sus vídeos válidos igual que en un plato publicado (RF-7 a RF-13). Nada de lo siguiente impide generar la web (spec 001, RF-29):
  - Se ignoran los vídeos con la dirección o el nombre del creador no válidos, y las claves desconocidas.
  - Un vídeo con dirección y creador válidos pero con el enlace al perfil no válido se muestra sin perfil: solo se descarta ese dato (spec 001, RF-29).
  - De un vídeo repetido se muestra solo la primera aparición válida.
  - Una lista de vídeos que no es una lista se ignora entera.
- RF-19: MIENTRAS un plato es borrador y tiene más de 3 vídeos válidos distintos, EL SISTEMA muestra en local solo los 3 primeros, en el orden escrito.
- RF-20: CUANDO un plato deja de ser borrador, EL SISTEMA aplica a sus vídeos todas las comprobaciones de RF-14 a RF-16 (spec 001, RF-31).

## Requisitos no funcionales
- RNF-1: La interfaz está en español.
- RNF-2: La ficha con vídeos, antes y después de cargarlos, se lee sin desplazamiento horizontal en una pantalla de 375 px de ancho; cada recuadro y cada reproductor se adapta al ancho disponible.
- RNF-3: Accesibilidad:
  - El botón se alcanza con Tab y se activa con Intro o Espacio.
  - El nombre accesible del botón es "Cargar vídeo de <creador> en <plataforma>".
  - El título accesible del reproductor es "Vídeo de <creador> en <plataforma>".
- RNF-4: Añadir o quitar un vídeo de un plato no requiere tocar nada más que los datos de ese plato.
- RNF-5: Antes de añadir un vídeo, el autor comprueba a mano que lo ha visto y aprobado, que es público, que la plataforma permite incrustarlo y que es un vídeo (una dirección de Instagram `/p/` puede ser una foto o un carrusel). Después lo revisa de vez en cuando. El sistema no puede verificar nada de esto. No se registra el permiso del creador: si un creador pide retirar su vídeo, el autor lo quita de los datos del plato.
- RNF-6: Hasta que el visitante carga un vídeo, la página no hace ninguna petición a la plataforma. Se comprueba en la pestaña de red del navegador con la caché vacía, y solo cuentan los dominios listados en "Peticiones a la plataforma".
- RNF-7: Antes de publicar platos con vídeos tiene que estar aprobada e implementada la spec de privacidad y cookies (fuera de alcance). Es una regla del autor: el sistema no lo impide. La web no añade scripts ni servicios de terceros: solo los reproductores oficiales, y solo tras el clic.

## Casos límite

### Direcciones
- `https://www.youtube.com/watch?v=TestVideo01&t=30s`, `https://www.youtube.com/watch?feature=share&v=TestVideo01`, `https://youtu.be/TestVideo01?si=abc` y `https://m.youtube.com/shorts/TestVideo01/`: admitidas; parámetros y barra final ignorados (definición de dirección admitida). `TestVideo01` es un id inventado.
- `  https://WWW.YouTube.com/watch?v=TestVideo01  ` (espacios y mayúsculas en el dominio): admitida.
- `https://www.youtube.com/watch?v=abc` (id de 3 caracteres) o `https://www.youtube.com/watch` sin `v`: no válidas (RF-2).
- `http://youtube.com/watch?v=…` (no segura): no válida (RF-2).
- `https://www.youtube.com/embed/…`, `/live/…`, `https://music.youtube.com/…` o una lista de reproducción: no válidas (RF-2).
- `https://www.tiktok.com/@usuario/video/7234567890123456789`: admitida. `https://vm.tiktok.com/ZM123/`, `/photo/…` o un id con letras: no válidas (RF-2).
- `https://www.instagram.com/p/AbC_1-x/`, `/reel/AbC_1-x`, `/reels/AbC_1-x`, `/usuario/p/AbC_1-x`, `/usuario/reel/AbC_1-x` y `/usuario/reels/AbC_1-x`: admitidas. `https://www.instagram.com/tv/…`: no válida (RF-2).
- `https://www.instagram.com/reel/p/AbC` (el tramo de usuario es `reel`): no válida (definición de identificador).
- `https://www.instagram.com/p/AbC/embed/` o `https://www.youtube.com/shorts/<id>/extra`: no válidas, porque tras el id solo se admite una barra final (definición de dirección admitida).
- `https://youtu.be/<id>#t=10` o `https://www.instagram.com/p/AbC/#comentario`: admitidas; el fragmento se ignora.
- `https://www.youtube.com/watch?v=<id>&v=<otro>` (`v` repetido): no válida.
- `https://www.youtube.com/watch/?v=<id>` (barra pegada a `watch`): no válida.
- Dirección con puerto o con usuario antes del dominio (p. ej. `https://youtube.com:443/watch?v=<id>` o `https://x@youtube.com/watch?v=<id>`): no válida. El dominio se lee con el analizador estándar de direcciones web.
- `https://www.tiktok.com/@/video/123` (usuario vacío): no válida.
- `https://www.youtu.be/<id>` o `https://m.youtu.be/<id>`: no válidas (`youtu.be` solo se admite tal cual).
- `https://www.YOUTUBE.com/watch?v=<id>`: admitida. `https://www.youtube.com/Watch?v=<id>` o `/SHORTS/<id>`: no válidas (las partes fijas van en minúsculas).
- Vídeo de Vimeo, de una web cualquiera o con un texto que no es una dirección web: no válido (RF-2, RF-14).
- Dirección vacía o formada solo por espacios: no válida; el mensaje indica plato, "vídeo 2" y la dirección (RF-14).

### Datos del vídeo
- Sin nombre del creador, con el nombre solo con espacios o con un número como nombre: no válido (RF-3, RF-14).
- Enlace al perfil vacío o solo con espacios: se trata como no indicado (RF-4).
- Enlace al perfil `http://…`, de otra web, de otra plataforma (p. ej. perfil de Instagram en un vídeo de YouTube) o en `youtu.be`: no válido (RF-4, RF-14).
- Enlace al perfil `https://www.youtube.com/@canal/videos`: válido (cualquier camino dentro del dominio).
- Vídeo con una clave mal escrita: no válido en un plato publicado; el mensaje indica plato, vídeo y clave (RF-14). En un borrador se ignora (RF-18).
- Vídeo escrito como un texto suelto en lugar de un conjunto de datos: no válido (RF-14).
- Lista de vídeos ausente, vacía o sin valor en un plato publicado: el plato no tiene vídeos y es válido (RF-1).
- Lista de vídeos con un texto en lugar de una lista: no válida en un publicado (RF-15); ignorada entera en un borrador (RF-18).
- Plato publicado con 4 vídeos, uno de ellos no válido: salen el error de "más de 3" y el del vídeo, en el mismo mensaje (RF-15, RF-17).
- `youtube.com/watch?v=X` y `youtu.be/X` en el mismo plato publicado: mismo vídeo, no válido; un error en el vídeo 2 que cita las posiciones 1 y 2 (RF-16).
- El mismo vídeo en las posiciones 1, 2 y 3: dos errores (vídeos 2 y 3), cada uno con las posiciones 1, 2 y 3 (RF-16).
- `instagram.com/p/X` e `instagram.com/usuario/reel/X` en el mismo plato: mismo vídeo, no válido (RF-16).
- `…/p/AbC` y `…/p/abc`: vídeos distintos, porque el id distingue mayúsculas (definición de identificador).
- Un vídeo repetido que además tiene el nombre del creador vacío: salen ambos errores (RF-16, RF-17).
- El mismo vídeo en dos platos distintos: válido (RF-16).
- Plato publicado con un vídeo no válido y otro error de la spec 001 o de la 002: un único mensaje con ambos (RF-17).
- Clave del plato mal escrita para la lista de vídeos (p. ej. "vidoes"): pasa sin aviso y el plato se ve sin vídeos (riesgo aceptado; fuera de alcance).

### Ficha
- Plato sin vídeos: la ficha se ve como hasta ahora, sin sección ni hueco; el listado no muestra vídeos (RF-8).
- Ficha recién abierta con 2 vídeos: dos recuadros con crédito, aviso y "Cargar vídeo", y ninguna petición a la plataforma en la pestaña de red (RF-10, RNF-6).
- El visitante carga el primer vídeo: solo ese pasa a reproductor (que empieza a reproducirse solo si es de TikTok) y recibe el foco; el aviso desaparece y el crédito sigue; el segundo sigue en su recuadro (RF-12).
- Visitante con teclado: llega con Tab a "Cargar vídeo" (nombre accesible "Cargar vídeo de <creador> en <plataforma>") y lo activa con Intro o Espacio (RF-12, RNF-3).
- Navegador sin JavaScript: el recuadro muestra el crédito y "Ver en <plataforma>", que abre el vídeo en su web en una pestaña nueva; no hay botón ni aviso (RF-11).
- Short de YouTube o TikTok: recuadro y reproductor verticales 9:16. `watch?v=` o `youtu.be`: 16:9. El tamaño no cambia al cargar (RF-9).
- Vídeo horizontal a 375 px: marco de unos 343 × 200 px (el alto mínimo de 200 px manda sobre el 16:9, que daría unos 193 px) (RF-9).
- Vídeo de YouTube cargado: el reproductor aparece con el foco, pero no suena hasta que el visitante pulsa reproducir (RF-12).
- Dos vídeos de YouTube cargados: ninguno se reproduce solo, así que no suenan a la vez (RF-12).
- Publicación o reel de Instagram: recuadro de altura fija mayor que 9:16; tras cargar, lo que no cabe se desplaza dentro del marco y el tamaño no cambia (RF-9). Hace falta un segundo clic en el reproductor para reproducir; el foco pasa al reproductor (RF-12).
- Vídeo de TikTok en un navegador que bloquea la reproducción automática (p. ej. iOS): tras "Cargar vídeo", el visitante pulsa reproducir en el reproductor; el foco ya está en él (RF-12).
- Vídeo con enlace al perfil: el nombre del creador es un enlace que se abre en una pestaña nueva; sin enlace, es solo texto (RF-13, definición de crédito).
- Escritorio con 3 vídeos: sección a todo el ancho bajo la receta, con los vídeos uno al lado de otro mientras quepan. A 375 px: uno debajo de otro tras los pasos, sin desplazamiento horizontal (RF-7, RNF-2).
- Vídeo borrado o hecho privado en la plataforma después de añadirlo: la web se genera; tras el clic, el reproductor oficial muestra su propio aviso (RF-6).

### Borradores
- Borrador con un vídeo válido y otro no válido: en local se ve solo el válido; la web se genera (RF-18).
- Borrador con el mismo vídeo dos veces: en local se ve una sola vez (RF-18).
- Borrador con el mismo vídeo en la posición 1 sin nombre del creador y en la 2 completo: se ve el de la posición 2, la primera aparición válida (RF-18).
- Borrador con un vídeo válido salvo el perfil (p. ej. `http://…`): se ve sin enlace al perfil (RF-18).
- Borrador con 5 vídeos válidos distintos: en local se ven los 3 primeros (RF-19).
- Borrador con un vídeo no válido que pasa a publicado: la web no se genera hasta corregirlo (RF-20).

## Fuera de alcance
- Formulario para que los creadores envíen vídeos y cola de moderación (spec 005).
- Cumplimiento de privacidad y cookies (RGPD/LSSI): aviso o consentimiento de cookies, política de privacidad y revisión legal de los reproductores. Irá en una spec aparte, que es requisito antes de publicar platos con vídeos (RNF-7).
- Descargar, guardar, recortar o resubir vídeos de terceros, o usar sus fotogramas o miniaturas como imágenes de la web.
- Scripts de inserción de las plataformas en la página (solo se usa el marco del reproductor oficial).
- Vídeos propios del autor alojados en la web.
- Plataformas distintas de YouTube, TikTok e Instagram, y formas de dirección distintas de las admitidas (RF-2).
- Conservar el minuto de inicio de una dirección (`&t=`).
- Comprobar al generar la web que los vídeos siguen disponibles (RF-6).
- Registrar el permiso del creador (RNF-5).
- Avisar de claves de plato mal escritas (p. ej. "vidoes"): siguen pasando sin aviso, como en la spec 001 (hueco del backlog, riesgo aceptado).
- Recordar qué vídeos ha cargado el visitante o cargarlos todos de una vez.
- Mostrar vídeos o un indicador de vídeos en el listado.
- Estadísticas de reproducciones, comentarios o "me gusta".
- Búsqueda o filtros de platos por creador o por tener vídeos.

## Criterios de finalización
- Todos los RF tienen al menos una prueba o una comprobación manual que los verifica, en verde.
- El usuario elige 3 vídeos reales, uno por plataforma; Claude no elige ni inventa direcciones. Se usan solo en un borrador de prueba para verificar en la vista de desarrollo local. No se despliegan ni se añaden a los platos provisionales publicados: los vídeos de verdad llegarán con los platos reales. Al menos uno tiene enlace al perfil y otro no. El borrador de prueba se borra al cerrar la spec y no se queda en el repositorio.
- En la ficha de ese borrador, en local:
  - Antes del clic se ven los recuadros con crédito, aviso y "Cargar vídeo", con el tamaño de su formato (Instagram con su altura fija). En la pestaña de red, con la caché vacía, no hay ninguna petición a los dominios listados.
  - Tras el clic, cada vídeo se carga con su reproductor oficial sin cambiar de tamaño, recibe el foco y el crédito sigue visible. TikTok empieza a reproducirse solo (en escritorio). YouTube e Instagram necesitan un segundo clic para reproducir (RF-12).
  - Se comprueba con teclado, sin JavaScript (enlace "Ver en <plataforma>"), en escritorio y a 375 px sin desplazamiento horizontal.
- Un plato sin vídeos se ve sin la sección "Vídeos de creadores", y el listado no muestra vídeos.
- Con datos temporales de prueba (que luego se deshacen) se comprueba que la web no se genera y que un único mensaje indica todos los errores. Los datos de prueba son: un plato publicado con un vídeo de otra web, otro con el mismo vídeo repetido en dos formas y otro con 4 vídeos, más un error de otra spec.
- Un borrador con vídeos no válidos se genera y en local muestra solo los válidos.

## Dudas abiertas
Ninguna.
