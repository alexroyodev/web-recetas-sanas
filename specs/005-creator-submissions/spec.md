# Spec 005 — Envío y moderación de vídeos de creadores

Estado: implementada

## Contexto y objetivo
En la spec 003 el autor añade los vídeos de creadores a mano en los datos de cada plato. Para que el catálogo crezca con vídeos útiles sin que el autor tenga que buscarlos todos, esta spec añade un formulario en la ficha de cada plato para que cualquier visitante (fan o creador) proponga un vídeo, junto con una cola de moderación privada donde el autor los revisa y decide si aprobarlos o rechazarlos.

Al aprobar un envío, el vídeo pasa a publicarse en la ficha del plato manteniendo todas las reglas de la spec 003: solo dirección oficial de YouTube, TikTok o Instagram, sin descargar archivos, con crédito al creador, carga bajo clic y un máximo de 3 vídeos por plato (permitiendo elegir cuál sustituir si el plato ya tiene 3).

Al recoger el correo electrónico del remitente (para que el autor pueda contactarle manualmente si hace falta algún aviso), esta spec incorpora un tratamiento nuevo de datos personales. Por eso exige proteger su confidencialidad, no hacer peticiones a terceros ni crear cookies al cargar la ficha, y actualizar el texto de "Privacidad y cookies" (spec 004) antes de publicar la funcionalidad.

## Usuarios
- **Visitante**: cualquier persona (fan o creador) que consulta un plato y quiere proponer un vídeo de YouTube, TikTok o Instagram que lo prepara.
- **Autor**: el dueño del proyecto, único usuario con acceso a la cola de moderación para revisar, aprobar (sustituyendo uno existente si hace falta) o rechazar envíos.
- **Creador**: persona que publicó el vídeo en su plataforma; recibe el crédito y las visitas si el vídeo se aprueba.

## Historias de usuario
- HU-1. Como visitante, quiero proponer un vídeo desde la ficha de un plato sin tener que elegir el plato a mano ni crear cuenta, para recomendar una buena receta en vídeo.
- HU-2. Como visitante, quiero que el formulario me avise al momento si falta algún dato, si el enlace no es válido o si ese vídeo ya está publicado o pendiente para ese plato, para no hacer envíos inútiles.
- HU-3. Como visitante, quiero saber que mi envío pasa por revisión manual y que mi correo no será público, para decidir con confianza si enviarlo.
- HU-4. Como autor, quiero ver en una cola privada todos los envíos pendientes con sus datos y un enlace directo para revisar cada vídeo, para decidir rápidamente qué merece publicarse.
- HU-5. Como autor, quiero que al aprobar un envío el vídeo pase a publicarse en la ficha del plato —y si el plato ya tiene 3, elegir cuál de los 3 sustituye— para mantener la web actualizada sin superar el límite de 3 vídeos.
- HU-6. Como autor, quiero rechazar envíos que no encajen sin que afecten a la ficha del plato y frenar el spam sin introducir rastreadores de terceros.

## Definiciones
- **Envío**: propuesta de un vídeo para un plato concreto recibida a través del formulario. Contiene: plato, dirección del vídeo, nombre del creador, enlace al perfil (opcional), correo electrónico del remitente, nota breve (opcional), consentimiento de comunicaciones futuras (sí/no, con fecha y hora si se marcó), fecha y hora de recepción y estado.
- **Estado del envío**: uno de tres valores:
  - `pendiente`: recibido y esperando decisión del autor.
  - `aprobado`: aceptado por el autor y publicado en la ficha del plato.
  - `rechazado`: descartado por el autor; nunca se publica.
- **Cola de moderación**: vista privada, accesible solo para el autor autenticado, desde la que se revisan y resuelven los envíos pendientes.
- **Dirección admitida**, **enlace al perfil**, **mismo vídeo** y **crédito**: exactamente los definidos en la spec 003.
- **Correo electrónico válido**: el mismo criterio de validez definido en la spec 004.
- **Nota breve**: texto libre opcional de hasta 200 caracteres (tras quitar espacios sobrantes al principio y al final) que el remitente aporta como contexto para el autor; nunca se publica en la ficha.
- **Consentimiento de comunicaciones futuras**: casilla opcional, desmarcada por defecto, mediante la cual el remitente acepta recibir novedades o comunicaciones comerciales de Platos Sanos en el futuro. No marcarla nunca impide enviar el vídeo.
- **Sustitución**: acción por la cual, al aprobar un envío para un plato que ya tiene 3 vídeos publicados, el autor elige cuál de esos 3 deja de mostrarse para que el nuevo ocupe su lugar.

## Requisitos funcionales

### Formulario en la ficha del plato
- RF-1: EL SISTEMA muestra en la ficha de cada plato publicado un formulario para proponer un vídeo, con ese plato ya preseleccionado y fijo (el visitante no tiene que buscarlo ni puede dirigir el envío a un plato inexistente o en borrador).
- RF-2: EL SISTEMA incluye en el formulario exactamente estos campos:
  - Dirección del vídeo (obligatorio).
  - Nombre del creador (obligatorio).
  - Enlace al perfil del creador (opcional).
  - Correo electrónico del remitente (obligatorio).
  - Nota breve (opcional, máximo 200 caracteres).
  - Casilla de consentimiento de comunicaciones futuras (opcional, siempre desmarcada por defecto, con texto claro e independiente del envío del vídeo).
- RF-3: EL SISTEMA muestra junto al formulario un aviso visible indicando que el vídeo no se publica automáticamente, que pasa por revisión manual y que el correo nunca se hace público y solo se usa para avisos sobre el envío (o también para novedades futuras únicamente si se marca la casilla opcional), junto con un enlace a "Privacidad y cookies".
- RF-4: MIENTRAS un plato publicado ya tiene 3 vídeos publicados, EL SISTEMA sigue mostrando y aceptando el formulario de envío para ese plato, para que el autor pueda revisar propuestas nuevas o sustituir alguno.
- RF-4b: MIENTRAS el navegador del visitante no ejecuta JavaScript, EL SISTEMA sigue permitiendo enviar el formulario y ver los errores de validación o la confirmación de envío sin depender de JavaScript.

### Validación, duplicados y confirmación
- RF-5: CUANDO el visitante envía el formulario con datos no válidos (falta un campo obligatorio, dirección del vídeo no admitida según la spec 003, enlace al perfil no válido o de otra plataforma, correo no válido o nota de más de 200 caracteres), EL SISTEMA no registra el envío, conserva los valores introducidos y muestra todos los mensajes de error juntos en español claro, indicando a qué campo corresponde cada uno.
- RF-6: SI el vídeo enviado es el mismo vídeo (según la spec 003) que uno ya publicado en ese plato, ENTONCES EL SISTEMA rechaza el envío directamente y muestra un aviso claro indicando que ese vídeo ya está publicado en este plato.
- RF-7: SI el vídeo enviado es el mismo vídeo que uno que ya está en estado `pendiente` para ese plato, ENTONCES EL SISTEMA rechaza el envío directamente y muestra un aviso claro indicando que ese vídeo ya está pendiente de revisión para este plato. Un vídeo previamente `rechazado` para ese plato sí puede volver a enviarse más adelante.
- RF-8: CUANDO el visitante envía un formulario válido y no duplicado (y no bloqueado por límite de envíos), EL SISTEMA registra el envío en estado `pendiente` con la fecha y hora de recepción —y, si marcó la casilla de comunicaciones futuras, el registro de ese consentimiento con su fecha y hora— y muestra un mensaje de confirmación claro indicando que ha quedado pendiente de revisión manual.

### Protección contra spam y privacidad
- RF-9: EL SISTEMA aplica un límite de envíos por tiempo y una comprobación básica anti-bots sin cargar recursos de terceros, sin cookies de rastreo y sin pruebas visuales (CAPTCHA) de terceros.
- RF-10: SI un visitante supera el límite de envíos por tiempo, ENTONCES EL SISTEMA rechaza el envío sin registrarlo y muestra un mensaje claro pidiendo esperar antes de volver a intentarlo.
- RF-11: EL SISTEMA nunca muestra en la web pública, ni en las respuestas visibles para visitantes, ni en mensajes de error públicos el correo electrónico del remitente, su consentimiento de comunicaciones ni la nota breve.

### Cola de moderación y publicación
- RF-12: EL SISTEMA restringe el acceso a la cola de moderación y a todas las acciones de moderación exclusivamente al autor autenticado. SI alguien sin autorización intenta consultar la cola o aprobar/rechazar un envío, ENTONCES EL SISTEMA deniega el acceso y no expone ningún dato de los envíos.
- RF-13: MIENTRAS el autor consulta la cola de moderación, EL SISTEMA muestra los envíos en estado `pendiente` (ordenados de más antiguo a más reciente) con: plato al que pertenece, enlace directo al vídeo (que se abre en una pestaña nueva sin dar acceso a la cola), nombre del creador, enlace al perfil (si se indicó, en pestaña nueva), correo electrónico del remitente, si aceptó comunicaciones futuras, nota breve (si se indicó), fecha y hora de recepción, y cuántos vídeos publicados tiene actualmente ese plato.
- RF-14: CUANDO no hay envíos pendientes, EL SISTEMA muestra en la cola un estado vacío claro (p. ej. "No hay envíos pendientes").
- RF-15: CUANDO el autor rechaza un envío pendiente, EL SISTEMA cambia su estado a `rechazado`, lo retira de la lista de pendientes y no modifica la ficha del plato.
- RF-16: CUANDO el autor aprueba un envío pendiente de un plato que tiene menos de 3 vídeos publicados, EL SISTEMA cambia su estado a `aprobado` y publica el vídeo (dirección, nombre del creador y enlace al perfil, nunca el correo ni la nota) en la ficha de ese plato, cumpliendo todas las reglas de la spec 003. La actualización puede tardar unos minutos en reflejarse en la web pública (regeneración estática).
- RF-17: CUANDO el autor aprueba un envío pendiente de un plato que ya tiene 3 vídeos publicados, EL SISTEMA exige elegir primero cuál de los 3 vídeos publicados será sustituido; solo tras esa elección cambia el envío a `aprobado`, retira de la ficha el vídeo elegido y publica el nuevo en su lugar (en unos minutos tras la regeneración estática), manteniendo como máximo 3 vídeos por plato.
- RF-18: SI al aprobar un envío el mismo vídeo ya figura entre los vídeos publicados de ese plato (por ejemplo, si se añadió por otra vía mientras estaba pendiente), ENTONCES EL SISTEMA impide publicarlo duplicado y avisa al autor.

### Coordinación con privacidad (spec 004)
- RF-19: ANTES de publicar esta funcionalidad en la web pública, EL SISTEMA actualiza el contenido de "Privacidad y cookies" (spec 004) para informar del tratamiento de los envíos de vídeos (datos recogidos, finalidad de moderación y posible contacto manual, consentimiento opcional para novedades/comunicaciones futuras, plazos de conservación —90 días tras moderar si no se aceptaron comunicaciones futuras, o hasta la retirada del consentimiento si se aceptaron— y derechos del remitente), manteniendo la marca "(Pendiente de revisión profesional)" en los apartados jurídicos hasta que un profesional los valide.

## Requisitos no funcionales
- RNF-1: **Accesibilidad y móvil**: el formulario y la cola de moderación se usan por completo con teclado y se ven sin desplazamiento horizontal desde 375 px de ancho. Cada campo tiene su etiqueta visible y los errores están asociados a su campo.
- RNF-2: **Cero terceros al cargar la ficha**: abrir la ficha de un plato con el formulario no provoca ninguna petición a dominios de terceros ni crea cookies ni almacenamiento en el navegador del visitante (se mantiene el compromiso de la spec 004).
- RNF-3: **Sin edición en moderación**: el autor solo aprueba (con o sin sustitución) o rechaza los datos recibidos; no se modifican el nombre del creador ni el perfil desde la cola.
- RNF-4: **Sin archivos de vídeo**: nunca se descarga, copia ni resube ningún vídeo ni miniatura; solo se guarda la URL y los textos del envío (constitución, punto 6).
- RNF-5: **Servicios externos justificados**: si guardar envíos o publicar al aprobar requiere un servicio o ejecución en servidor fuera de la web estática actual, deberá justificarse y aprobarse explícitamente en el plan antes de implementarlo (constitución, punto 2).

## Casos límite
- **Mismo vídeo en distinta forma**: un plato tiene publicado `https://www.youtube.com/watch?v=TestVideo01` y un visitante envía `https://youtu.be/TestVideo01` o `https://www.youtube.com/shorts/TestVideo01` → se detecta como mismo vídeo y se rechaza como duplicado (RF-6).
- **Mismo vídeo en otro plato**: un vídeo ya publicado o pendiente en el plato A se envía para el plato B → se acepta (RF-6 y RF-7 son por plato).
- **Espacios sobrantes**: dirección, nombre del creador, perfil, correo o nota con espacios al principio o al final → se recortan antes de validar; un campo obligatorio con solo espacios cuenta como vacío.
- **Nota breve justo en el límite**: 200 caracteres exactos → válida; 201 caracteres → error de validación.
- **Perfil vacío o de otra plataforma**: perfil vacío → se guarda sin perfil; perfil de Instagram en un vídeo de YouTube → error de validación.
- **Sustitución sin selección**: en un plato con 3 vídeos, intentar confirmar la aprobación sin elegir qué vídeo sustituir → no se aprueba y se indica que debe elegirse uno.
- **Doble clic o reenvío simultáneo**: pulsar "Enviar" o "Aprobar" dos veces seguidas no debe crear dos envíos duplicados ni publicar el mismo vídeo dos veces.
- **Envío en un borrador**: en vista de desarrollo local, un plato en borrador no debe aceptar envíos dirigidos a la cola pública (RF-1).

## Fuera de alcance
- Cuentas de usuario o inicio de sesión para visitantes y creadores.
- Notificaciones automáticas (por correo u otro medio) al remitente cuando su envío se aprueba o rechaza.
- Envío de campañas de correo / boletines (en esta spec solo se recoge y guarda la casilla opcional de consentimiento).
- Editar el nombre del creador, la dirección o el perfil desde la cola de moderación.
- Proponer platos nuevos que no existan todavía en el catálogo.
- Borrar o reordenar vídeos ya publicados desde la cola fuera de la sustitución al aprobar un 4.º vídeo.
- Verificación automática de que el vídeo existe o sigue público en su plataforma al enviarlo.

## Criterios de finalización
1. En la ficha de cualquier plato publicado (escritorio y 375 px) aparece el formulario con el plato preseleccionado, los 6 campos (incluida la casilla opcional desmarcada por defecto), el aviso de revisión manual y privacidad, 0 peticiones a terceros ni cookies al cargar la página, y funciona tanto con JavaScript como sin JavaScript.
2. Enviar datos inválidos o un vídeo ya publicado/pendiente para ese plato (incluso con distinta forma de URL) muestra los errores claros sin registrar el envío; un vídeo previamente rechazado sí se puede volver a enviar; enviar datos válidos lo registra como `pendiente` (con el consentimiento y su fecha si se marcó) y muestra confirmación.
3. Un intento de acceso sin autorización a la cola o a sus acciones queda denegado sin filtrar datos; el autor autenticado ve los envíos pendientes con todos sus datos y enlace directo al vídeo.
4. Rechazar un envío lo retira de pendientes sin cambiar la ficha; aprobar un envío en un plato con menos de 3 vídeos lo publica en la ficha (en unos minutos tras regenerar la web) cumpliendo la spec 003; aprobar en un plato con 3 vídeos exige elegir cuál sustituir y reemplaza solo ese.
5. El correo electrónico, el consentimiento de comunicaciones y la nota breve no aparecen nunca en la ficha pública ni en respuestas accesibles a visitantes.
6. "Privacidad y cookies" refleja el nuevo tratamiento de envíos de vídeos y la casilla opcional de comunicaciones futuras.
7. Todos los tests unitarios pasan y la verificación visual en escritorio y móvil (375 px) con teclado no muestra errores ni desplazamiento horizontal.

## Dudas abiertas
Ninguna.
