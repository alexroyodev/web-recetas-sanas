# Spec 004 — Privacidad, cookies e información legal

Estado: aprobada

## Contexto y objetivo
Platos Sanos es una web estática alojada en Vercel. Hoy, según la revisión del código del 2026-11-26:
- No tiene analítica ni cookies propias, y no guarda nada en el navegador del visitante.
- No carga fuentes ni otros recursos de terceros: usa fuentes del sistema y el favicon es local.
- El único contenido de terceros son los reproductores de vídeo de la spec 003 (YouTube, TikTok, Instagram), que solo se cargan cuando el visitante pulsa "Cargar vídeo".

Al cargarlos, las plataformas pueden poner cookies y hacer peticiones a sus propios dominios. Por ejemplo, YouTube llama a dominios de Google y TikTok muestra su propio banner de cookies dentro del reproductor. Además, Vercel, como proveedor de alojamiento, trata datos técnicos de los visitantes (registros con la dirección IP).

La spec 003 (RNF-7) exige tener esta spec aprobada e implementada antes de publicar platos con vídeos. El objetivo es informar al visitante con honestidad de qué datos se tratan y de qué terceros intervienen. El contenido de terceros solo se carga cuando el visitante lo pide, vídeo a vídeo, sin banner ni cookies propias.

**Esta spec no es asesoría legal.** Los puntos que solo puede confirmar un profesional se marcan **[PROFESIONAL]**: quedan pendientes de revisión experta, no cerrados. Claude redacta un borrador de los textos legales; el usuario los revisa y aprueba (y, si quiere, los valida con un profesional) antes de publicarlos. El titular declara que la web no tiene actividad económica, y lo confirmará con un profesional.

Cambios que aprueba esta spec:
- El esquema del contenido: los textos legales y su estado viven en el repositorio como contenido.
- Los datos del titular se leen de la configuración del entorno de generación y no se guardan en el repositorio. No es un servicio nuevo: Vercel ya es el alojamiento.
- La spec 003: el aviso previo de cada vídeo (spec 003, RF-10) lo define ahora RF-5 de esta spec.

El formulario de envío de vídeos y la cola de moderación pasan a ser la spec 005.

Historial: cambio menor tras T1 (2026-11-26), decidido por el usuario:
- La fecha de última actualización se escribe entre comillas y debe ser real.
- RF-18 depende de la casilla de Vercel "Enable access to System Environment Variables", que el usuario revisa.
- La política de Vercel solo está en inglés y se indica junto al enlace.

## Usuarios
- **Visitante**: persona que navega por la web y puede cargar vídeos de terceros.
- **Autor / titular**: el dueño del proyecto, responsable de la web y de sus textos legales. Aporta sus datos de titular y aprueba los textos.

## Historias de usuario
- HU-1. Como visitante, quiero saber qué datos se tratan cuando visito la web y cuando cargo un vídeo, y quién los trata, para decidir con conocimiento.
- HU-2. Como visitante, quiero que no se cargue contenido de terceros ni se guarde nada en mi navegador sin que yo lo haya pedido.
- HU-3. Como visitante, quiero encontrar desde cualquier página la información legal y de privacidad, y saber cómo contactar con el titular para ejercer mis derechos.
- HU-4. Como autor, quiero que ningún texto legal se publique sin mi aprobación, y que mis datos de titular no queden en el historial del repositorio.

## Definiciones
- **Recurso de terceros**: cualquier archivo, script, fuente, imagen o marco que el navegador pide automáticamente a un dominio que no es el de la web. No cuentan las navegaciones que el visitante inicia al abrir un enlace (p. ej. "Ver en <plataforma>", el perfil de un creador o la política de un tercero).
- **Almacenamiento propio**: cookies, almacenamiento local, almacenamiento de sesión o IndexedDB del dominio de la web. No cuentan las cookies que una plataforma ponga en su propio dominio tras el clic en un vídeo, ni la caché HTTP del navegador.
- **Reproductor de terceros**: el reproductor oficial de un vídeo, según la spec 003.
- **Páginas legales**: las páginas "Privacidad y cookies" y "Aviso legal".
- **Página 404**: la página que se muestra para cualquier dirección inexistente de la web ("Plato no encontrado", spec 001).
- **Datos del titular**: nombre y correo de contacto del titular. Los aporta el usuario en la configuración del entorno de generación: en su equipo, en un archivo local que no se sube al repositorio; en Vercel, en su panel de variables. Claude nunca los inventa.
- **Correo válido**: texto con la forma `parte-local@dominio`, con estas condiciones:
  - Sin espacios y con un solo `@`.
  - Parte local no vacía.
  - Dominio formado por al menos dos etiquetas no vacías separadas por puntos: sin punto al principio ni al final, y sin dos puntos seguidos.
  - Sin ninguno de los caracteres `?`, `&`, `<`, `>`, `,` ni comillas.
  - Por ejemplo, `ana@.es` y `ana@ejemplo.` no son válidos.
- **Modo de verificación local**: un ajuste de la configuración del entorno de generación que solo se activa en el equipo del autor y nunca se define en Vercel. Permite generar la web publicada para verificarla antes de la aprobación (RF-16).
- **Fecha de última actualización**: fecha que el autor escribe en el propio texto legal al cambiarlo; no se genera automáticamente. Es obligatoria en los dos textos legales y se muestra en ambas páginas. Se escribe como texto entre comillas con el formato AAAA-MM-DD (p. ej. "2026-11-27") y debe ser una fecha real. Una fecha escrita sin comillas no es válida, porque el formato de los datos la convierte por su cuenta en fecha y una fecha imposible se desborda sin aviso.
- **Marca de revisión profesional**: el texto visible "(Pendiente de revisión profesional)" junto a cada punto [PROFESIONAL] de los textos legales, también en la web publicada, hasta que un profesional lo valide.
- **Estado de un texto legal**: "borrador" o "aprobado". Un texto nuevo es "borrador". Solo el usuario cambia un texto a "aprobado", después de revisarlo.
- **Web publicada**, **vista de desarrollo local**: como en la spec 001.

## Requisitos funcionales

### Terceros y almacenamiento
- RF-1: EL SISTEMA no carga ningún recurso de terceros en ninguna página mientras el visitante no pulsa "Cargar vídeo" en un vídeo. La única excepción es el reproductor del vídeo pulsado, tras ese clic. Esto amplía a toda la web la spec 003, RNF-6.
- RF-2: EL SISTEMA no incluye analítica, publicidad, fuentes de terceros ni ningún otro servicio externo que no esté aprobado en una spec, incluidas la analítica y la medición de rendimiento del propio Vercel. La web no hace peticiones a las rutas de esos servicios en su propio dominio (rutas `/_vercel/`).
- RF-3: EL SISTEMA no usa ningún almacenamiento propio, sin excepción. No recuerda que el visitante haya cargado un vídeo ni aceptado una plataforma.
- RF-4: EL SISTEMA no carga ningún vídeo sin el clic del visitante en "Cargar vídeo" de ese vídeo concreto. Cada vídeo necesita su propio clic, también en la misma página y para la misma plataforma. No hay banner ni gestor de consentimiento global. [PROFESIONAL] Si ese clic vale como consentimiento suficiente para las cookies de la plataforma.
- RF-5: MIENTRAS un vídeo no se ha cargado y el navegador ejecuta JavaScript, EL SISTEMA muestra como aviso previo el texto "Al cargarlo se descarga contenido de <plataforma>, que puede usar cookies." seguido de un enlace "Más información".
  - El enlace tiene el nombre accesible "Más información sobre la privacidad de <plataforma>" y lleva, en la misma pestaña, a "Privacidad y cookies".
  - Sustituye el aviso de la spec 003, RF-10; como allí, el aviso desaparece al cargar el vídeo.
  - Sin JavaScript no hay aviso ni enlace (spec 003, RF-11).

### Páginas legales
- RF-6: EL SISTEMA ofrece dos páginas legales, solo en español, con los títulos "Privacidad y cookies" y "Aviso legal".
- RF-7: EL SISTEMA muestra al final de todas las páginas un pie de página con enlaces a "Privacidad y cookies" y "Aviso legal". Esto incluye el listado, las fichas, las propias páginas legales, la página 404 y, en la vista de desarrollo local, los borradores. En una página legal, el enlace a esa misma página se marca como página actual. El correo del titular no aparece en el pie.
- RF-8: EL SISTEMA muestra en "Privacidad y cookies", como mínimo:
  - El titular responsable (nombre) y su correo de contacto, que sirve también para ejercer los derechos de protección de datos.
  - Que la web no usa cookies propias, analítica ni almacenamiento en el navegador.
  - Cada tercero que interviene, con qué datos recibe y cuándo, y un enlace a su política de privacidad:
    - Vercel (alojamiento): registros técnicos con la dirección IP en cada visita, con posible transferencia internacional de datos.
    - YouTube (Google), TikTok e Instagram (Meta): solo tras el clic del visitante en un vídeo de esa plataforma. A partir de ese momento pueden poner cookies y tratar datos según su propia política.
  - Que el banner de cookies que una plataforma pueda mostrar dentro de su reproductor es de esa plataforma, no de la web.
  - [PROFESIONAL] La base legal de cada tratamiento.
  - [PROFESIONAL] Los plazos de conservación, en particular de los registros de Vercel.
  - [PROFESIONAL] El derecho a reclamar ante la autoridad de control (Agencia Española de Protección de Datos).
  - La fecha de última actualización del texto, que escribe el autor (definición).
- RF-9: EL SISTEMA muestra en "Aviso legal", como mínimo, el nombre del titular, su correo de contacto y la fecha de última actualización. [PROFESIONAL] Si para una web sin actividad económica basta con esos datos.
- RF-10: EL SISTEMA muestra el correo del titular como un enlace para escribir un correo, en texto legible y sin ofuscar.

### Datos del titular
- RF-11: EL SISTEMA toma los datos del titular de la configuración del entorno de generación, nunca del repositorio.
- RF-12: SI falta un dato del titular, es un texto vacío o el correo no es un correo válido, ENTONCES:
  - EL SISTEMA no genera la web publicada y muestra un mensaje que indica el dato que falla, junto con el resto de errores en un único mensaje (spec 001, RF-25).
  - En la vista de desarrollo local, EL SISTEMA sí genera la web. En las dos páginas legales, en el lugar del dato que falla, muestra el aviso visible "Faltan los datos del titular".

### Borrador y aprobación de los textos legales
- RF-13: MIENTRAS un texto legal está en estado "borrador", EL SISTEMA lo muestra en la vista de desarrollo local con la etiqueta "Borrador pendiente de revisión: no publicar". La etiqueta es visible a 375 px y la anuncian los lectores de pantalla.
- RF-14: SI algún texto legal está en estado "borrador" al generar la web publicada, ENTONCES EL SISTEMA no la genera y muestra un mensaje que indica qué texto está en borrador, junto con el resto de errores en un único mensaje. Esto bloquea cualquier despliegue hasta que el usuario apruebe ambos textos (aceptado por el usuario).
- RF-15: EL SISTEMA no contiene claves, tokens, credenciales ni los datos del titular, ni en el contenido de los archivos del repositorio ni en su historial, ni en la web generada fuera de lo que muestran las páginas legales. Excepción aceptada: los metadatos de autor de los commits.

### Modo de verificación local
- RF-16: MIENTRAS el modo de verificación local está activo, EL SISTEMA genera la web publicada aunque algún texto legal esté en borrador o algún dato del titular falte o no sea válido. Es decir, no aplica los bloqueos de RF-12 y RF-14, y solo esos. En ese caso:
  - Muestra siempre la etiqueta de borrador de RF-13 en los textos en borrador.
  - Muestra el aviso "Faltan los datos del titular" de RF-12 en el lugar de los datos que falten o no sean válidos.
  - Los demás errores (platos, tabla nutricional, vídeos…) siguen impidiendo generar la web, con su mensaje único.
  - Sin el modo activo (y en Vercel, donde nunca se define), los bloqueos de RF-12 y RF-14 se mantienen.
- RF-17: EL SISTEMA solo activa el modo de verificación local con un valor exacto de su ajuste, que fija el plan. Cualquier otro valor, o su ausencia, equivale a modo inactivo.
- RF-18: SI el modo de verificación local está activo y la generación detecta que se está ejecutando en Vercel, ENTONCES EL SISTEMA no genera la web y muestra un error claro que indica que el modo de verificación local no puede usarse en Vercel.

### Puntos pendientes de revisión profesional
- RF-19: EL SISTEMA muestra la marca de revisión profesional junto a cada punto [PROFESIONAL] de los textos legales, también en la web publicada, hasta que el usuario indique que un profesional lo ha validado.

## Requisitos no funcionales
- RNF-1: La interfaz y los textos legales están en español claro.
- RNF-2: Las páginas legales, el pie de página, el aviso ampliado y la etiqueta de borrador se leen sin desplazamiento horizontal a 375 px y se pueden usar con teclado.
- RNF-3: Los textos legales describen el comportamiento real de la web, de forma verificable: "Privacidad y cookies" nombra a cada tercero, qué datos recibe y cuándo, sin listas de dominios. Claude redacta el borrador a partir de dos fuentes:
  - Una comprobación con Chrome DevTools (pestañas de red y de almacenamiento, con la caché vacía), en la web generada como se publica, antes y después de cargar un vídeo de cada plataforma con identificadores inventados.
  - La documentación de privacidad oficial de cada plataforma.

  En la verificación con vídeos reales (spec 003, T9) se vuelve a revisar la política; si algo cambia, vuelve a "borrador".
- RNF-4: Claude no da asesoría legal y nunca cambia un texto a "aprobado"; solo lo hace el usuario.
- RNF-5: Las direcciones de las políticas de privacidad de Vercel, Google/YouTube, TikTok y Meta/Instagram las propone Claude a partir de sus webs oficiales, y las revisa el usuario.
- RNF-6: Reglas de proceso, que el sistema no detecta por sí solo:
  - Quien añada un tercero (servicio, fuente, analítica…) o cambie lo que la web trata debe actualizar "Privacidad y cookies" y devolverla a "borrador" en el mismo cambio.
  - Corregir un texto ya aprobado, aunque sea una errata o un cambio de redacción, lo devuelve a "borrador".
- RNF-7: La verificación de RNF-3 y el "build en verde" de las tareas de esta spec se hacen con el modo de verificación local. Tras la aprobación del usuario, se repiten sin el modo.
- RNF-8: Reglas del autor:
  - En Vercel, los datos del titular se configuran en los entornos "Production" y "Preview", y el modo de verificación local no se define en ninguno.
  - Nunca se despliega una web generada en local: Vercel siempre genera la web por su cuenta.
  - En Vercel está marcada la casilla "Enable access to System Environment Variables". Sin ella, Vercel no da a conocer que la generación se ejecuta allí, y RF-18 no puede detectarlo.
- RNF-9: Que la web no tenga actividad económica es una declaración del titular. [PROFESIONAL] Lo confirma con un profesional; el sistema no puede verificarlo.

## Casos límite
- Visitante que navega por el listado, una ficha, las páginas legales y la página 404 sin cargar vídeos: ninguna petición a dominios de terceros ni a rutas `/_vercel/`, y nada en el almacenamiento propio (RF-1–RF-3).
- Visitante que abre "Ver en YouTube", el perfil de un creador o la política de Google: es una navegación que inicia él, no un recurso cargado (definición de recurso de terceros).
- Visitante que carga un vídeo de YouTube: solo a partir de ese clic aparecen peticiones a YouTube y Google, y solo para ese vídeo. Las cookies que ponga YouTube en su dominio no son almacenamiento propio (RF-1, RF-3).
- Visitante que ya cargó un vídeo de YouTube y quiere otro de YouTube en la misma ficha: necesita otro clic en ese vídeo (RF-4).
- Visitante que vuelve a la ficha más tarde: los vídeos vuelven a estar sin cargar, porque no se recuerda nada (RF-3).
- Visitante que carga un vídeo de TikTok: ve el banner de cookies de TikTok dentro del reproductor; "Privacidad y cookies" explica que es de TikTok (RF-8).
- Aviso previo: "Al cargarlo se descarga contenido de Instagram, que puede usar cookies. Más información". Un lector de pantalla anuncia el enlace como "Más información sobre la privacidad de Instagram", que abre "Privacidad y cookies" en la misma pestaña (RF-5).
- Navegador sin JavaScript: no hay aviso ni "Más información"; el pie de página sigue enlazando a las páginas legales (RF-5, RF-7).
- Dirección inexistente cualquiera (no solo de platos): la página 404 tiene el pie con ambos enlaces (RF-7).
- En "Aviso legal", el enlace "Aviso legal" del pie está marcado como página actual (RF-7).
- Correo del titular: se muestra como enlace para escribir un correo (p. ej. `ana@ejemplo.es`), sin ofuscar (RF-10).
- Correo `anagmail.com`, `ana@gmail`, `ana @gmail.com`, `a@b@c.es` o vacío: no válido. En la web publicada no se genera; en local, las páginas legales muestran "Faltan los datos del titular" (RF-12).
- Sin datos del titular configurados en el equipo del autor: la vista local funciona y muestra el aviso; generar la web publicada falla con un mensaje que indica los datos que faltan (RF-12).
- "Privacidad y cookies" en borrador: en local se ve con la etiqueta (también a 375 px y anunciada por lectores de pantalla); al generar la web publicada, falla con un mensaje que lo indica, aunque los platos no hayan cambiado (RF-13, RF-14).
- Texto en borrador y datos del titular que faltan a la vez: un único mensaje con ambos errores (RF-12, RF-14).
- Modo de verificación local activo con textos en borrador y sin datos del titular: la web publicada se genera, con la etiqueta de borrador visible y el aviso "Faltan los datos del titular". Sin el modo, la misma generación falla con el mensaje de RF-12 y RF-14 (RF-16).
- Despliegue en Vercel con textos en borrador: falla, porque el modo de verificación local no está definido allí (RF-16, RNF-8).
- Modo de verificación local definido por error en Vercel: la generación en Vercel falla con el error de RF-18, aunque los textos estén aprobados.
- Modo de verificación local con un valor distinto del exacto (p. ej. "true" si el plan fija "1"): cuenta como inactivo y se aplican los bloqueos (RF-17).
- Modo de verificación local activo y un plato publicado con un dato no válido: la web no se genera; el mensaje incluye el error del plato (RF-16).
- Modo de verificación local activo y un correo del titular no válido: la web se genera con el aviso "Faltan los datos del titular" en lugar del correo (RF-16).
- Corrección de una errata en un texto ya aprobado: el texto vuelve a borrador y la web publicada no se genera hasta que el usuario lo apruebe de nuevo (RNF-6, RF-14).
- Correo `ana@ejemplo.es`: válido. Correos no válidos: `ana@ejemplo..es`, `ana@.ejemplo.es`, `ana@ejemplo`, `ana?x@ejemplo.es`, `"ana"@ejemplo.es` y `ana<x>@ejemplo.es` (definición de correo válido).
- Commits del repositorio con el nombre del autor en sus metadatos: excepción aceptada, no incumple RF-15.
- Fecha de última actualización escrita sin comillas (p. ej. `2026-11-27`, o `2026-02-30`, que se convertiría en el 2 de marzo), o con otro formato (`"27/11/2026"`), o imposible (`"2026-02-30"`): dato no válido del texto legal; la web no se genera, ni en local ni publicada (definición de fecha de última actualización).
- Política de Vercel: solo existe en inglés; "Privacidad y cookies" lo indica junto al enlace (RF-8).
- Casilla "Enable access to System Environment Variables" desmarcada en Vercel: RF-18 no detecta Vercel. Por eso el usuario la revisa (RNF-8).
- El usuario aprueba ambos textos y configura sus datos: la web publicada se genera con las páginas legales sin etiqueta (RF-14).
- Una spec futura añade un tercero: quien la implementa devuelve "Privacidad y cookies" a borrador, y la web publicada no se genera hasta que el usuario la aprueba de nuevo (RNF-6, RF-14).
- La verificación con vídeos reales (spec 003, T9) muestra algo que la política no recoge: la política vuelve a borrador y se actualiza (RNF-3).
- Despliegues de vista previa de Vercel: pueden incluir herramientas propias de Vercel (p. ej. su barra de herramientas). La comprobación de RNF-3 se hace sobre la web generada como se publica.

## Fuera de alcance
- Banner o gestor de consentimiento global, y recordar la elección del visitante (RF-3, RF-4).
- Formulario de envío de vídeos y cola de moderación (spec 005).
- Sustituir los platos provisionales por reales con foto propia, y T9 de la spec 003: van después de esta spec.
- Analítica, publicidad, afiliación, boletines o cualquier recogida de datos de los visitantes.
- Cuentas de usuario o formularios.
- Asesoría legal y validación por un profesional de los puntos [PROFESIONAL] (responsabilidad del titular).
- Versiones de los textos legales en otros idiomas.
- Detectar automáticamente cambios que obliguen a actualizar la política (RNF-6).

## Criterios de finalización
- Todos los RF tienen al menos una prueba o una comprobación manual que los verifica, en verde.
- Con Chrome DevTools y la caché vacía, en la web generada como se publica (con el modo de verificación local antes de la aprobación, y sin él después, RNF-7):
  - Sin cargar vídeos, recorrer el listado, una ficha, las páginas legales y la página 404 no hace ninguna petición a terceros ni a `/_vercel/`. En la pestaña de almacenamiento del dominio propio no hay cookies, almacenamiento local, de sesión ni IndexedDB.
  - Tras cargar un vídeo de cada plataforma (con identificadores inventados), solo aparecen peticiones de ese reproductor, y lo observado coincide con lo que dice "Privacidad y cookies" junto con la documentación de privacidad de cada plataforma. El almacenamiento propio sigue vacío.
- El pie de página con ambos enlaces aparece al final de todas las páginas, con la página actual marcada en las legales. Las páginas legales, el aviso ampliado (con su nombre accesible) y la etiqueta de borrador se leen bien a 375 px y se usan con teclado.
- Los datos del titular los ha aportado el usuario en la configuración del entorno: en el archivo local no versionado, y en Vercel en "Production" y "Preview" (RNF-8). Buscando en el contenido del repositorio, en su historial (sin contar los metadatos de autor de los commits) y en la web generada no aparecen claves, tokens ni los datos del titular fuera de las páginas legales.
- Con el modo de verificación local activo, la web publicada se genera con las etiquetas y avisos; sin él falla mientras haya textos en borrador o falten datos. El modo no está definido en Vercel.
- Sin datos del titular, la vista local muestra "Faltan los datos del titular" y la web publicada no se genera.
- Con un texto legal en borrador, la web publicada no se genera y en local se ve la etiqueta. Con ambos aprobados por el usuario, se genera.
- Las direcciones de las políticas de terceros las ha revisado el usuario.
- El usuario ha revisado en el panel de Vercel que Web Analytics y Speed Insights están desactivados y que la casilla "Enable access to System Environment Variables" está marcada (RNF-8).
- El usuario ha revisado y aprobado los dos textos legales. Los puntos [PROFESIONAL] siguen marcados como pendientes de revisión experta, salvo que el usuario indique que un profesional los ha validado.

## Dudas abiertas
Ninguna.
