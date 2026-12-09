---
status: aprobado
updated: "2026-12-02"
---
## Resumen

- Esta web no usa cookies propias, ni analítica, ni publicidad, y no guarda nada en tu navegador.
- Mientras navegas, solo interviene Vercel, la empresa que aloja la web. Al abrir cualquier página (incluida la ficha de un plato con el formulario para proponer vídeos), no se hacen peticiones a Supabase ni a terceros.
- Los vídeos de YouTube, TikTok e Instagram no se cargan hasta que pulsas "Cargar vídeo" en cada uno. Solo a partir de ese clic la plataforma de ese vídeo recibe datos tuyos y puede guardar cookies en tu navegador, salvo que antes abras un enlace a la plataforma (como "Ver en…" o el perfil del creador).
- Solo recogemos datos personales si decides enviar el formulario para proponer un vídeo en la ficha de un plato. Esos datos se guardan en Supabase únicamente desde el servidor, y tu correo electrónico, tu nota y tu elección sobre comunicaciones futuras nunca se publican en la web.

## Quién es el responsable y cómo contactar

El responsable de esta web es el titular indicado arriba. Puedes escribirle al correo de contacto que aparece arriba para cualquier pregunta sobre tus datos y para ejercer tus derechos (ver "Tus derechos").

## Lo que hace esta web

- **Sin cookies propias**: la web no pone ninguna cookie.
- **Sin almacenamiento en tu navegador**: no usa almacenamiento local, de sesión ni bases de datos del navegador. Tampoco recuerda qué vídeos has cargado: si vuelves a una receta, los vídeos aparecen otra vez sin cargar.
- **Sin analítica ni medición**: no hay estadísticas de visitas, publicidad ni herramientas de seguimiento, tampoco las del propio Vercel.
- **Sin recursos de terceros al navegar**: las fuentes, imágenes y estilos se sirven desde la propia web. Tampoco se hacen peticiones a Supabase ni a otros terceros al cargar la ficha de un plato con el formulario de envío. Nada se pide a otras empresas hasta que pulsas "Cargar vídeo", abres un enlace a otra web (como los de las plataformas de vídeo) o envías voluntariamente el formulario.
- **Sin cuentas; formulario opcional solo para proponer vídeos**: no hay registro de usuarios ni te pedimos datos para navegar. Solo recogemos los datos que tú envíes si decides proponer un vídeo desde la ficha de un plato.

## Quién recibe datos y cuándo

### Vercel (alojamiento): en cada visita

Vercel aloja la web. Como cualquier servidor, cada vez que abres una página recibe los datos técnicos que envía tu navegador: tu dirección IP, el navegador y sistema que usas, la página que pides y la página desde la que llegas. Con ellos genera registros técnicos, que sirven para entregar la web y mantenerla segura.

Vercel es una empresa de Estados Unidos, así que estos datos pueden tratarse fuera del Espacio Económico Europeo (transferencia internacional de datos).

Política de privacidad: [Aviso de privacidad de Vercel](https://vercel.com/legal/privacy-notice) (solo disponible en inglés).

### Supabase (envío de vídeos de creadores): solo si envías el formulario

En la ficha de cada plato publicado hay un formulario para proponer un vídeo de un creador ("Envío de vídeos de creadores"). Al cargar la ficha, tu navegador no hace ninguna petición a Supabase ni crea cookies; solo se envían datos si tú rellenas y envías el formulario. En ese caso, nuestro servidor registra la propuesta en **Supabase**, el proveedor de base de datos que usamos exclusivamente desde el servidor.

**Datos que se recogen en el formulario:**

- El plato al que pertenece la propuesta (preseleccionado automáticamente).
- El enlace del vídeo (YouTube, TikTok o Instagram).
- El nombre del creador y, de forma opcional, el enlace a su perfil en la misma plataforma.
- Tu correo electrónico de contacto.
- Una nota breve opcional (máximo 200 caracteres).
- Una casilla opcional, siempre desmarcada por defecto, para aceptar recibir novedades o comunicaciones futuras de Peca Sano; si la marcas, se guarda también la fecha y hora de ese consentimiento. No marcarla nunca impide enviar el vídeo.
- Además, el servidor guarda la fecha y hora de recepción, el estado del envío y una huella criptográfica (*hash*) temporal de tu dirección IP únicamente para limitar envíos masivos (protección anti-spam), sin guardar tu dirección IP en claro.

**Para qué se usan y qué no se publica:**

- Revisar manualmente la propuesta en una cola privada de moderación y poder avisarte por correo sobre ese envío si hace falta.
- Únicamente si marcas la casilla opcional, enviarte novedades o comunicaciones futuras de Peca Sano.
- **Tu correo electrónico, tu nota breve y tu casilla de consentimiento nunca se publican en la web** ni se muestran a otros visitantes. Si la propuesta se aprueba, en la ficha del plato solo se publican el enlace del vídeo, el nombre del creador y, si lo indicaste, el enlace a su perfil.

**Propuestas de recetas nuevas (`/proponer-receta`):**

El mismo almacenamiento exclusivo en servidor en Supabase, el control anti-spam mediante huella criptográfica (*hash*) temporal de la IP, la casilla opcional de comunicaciones futuras (siempre desmarcada por defecto) y los mismos plazos de conservación (**90 días** tras la moderación si no marcas la casilla de comunicaciones, o hasta que retires tu consentimiento o solicites el borrado) se aplican cuando propones una receta nueva desde `/proponer-receta`. En ese formulario se recogen los datos del plato (nombre, descripción breve opcional, temáticas, raciones, tiempo, dificultad, ingredientes y pasos), el nombre del autor/creador, un enlace opcional al vídeo o a su perfil, tu correo electrónico de contacto y tu elección opcional sobre comunicaciones futuras. Tu correo electrónico y tu casilla de consentimiento nunca se publican en la web.

**Suscripción a la newsletter (`/` y `/suscribirse`):**

Si te suscribes a la newsletter desde la portada (`/`), el servidor guarda únicamente tu correo electrónico y la fecha y hora de tu consentimiento en Supabase (tabla `newsletter_subscribers`, accesible solo desde el servidor), aplicando el mismo control anti-spam mediante huella criptográfica (*hash*) temporal de la IP. Al cargar la portada no se hace ninguna petición a Supabase ni se crean cookies. Tu correo nunca se publica en la web y se conserva únicamente hasta que retires tu consentimiento o solicites su borrado.

**Proveedor de almacenamiento:**

Los envíos se guardan en Supabase, que solo se consulta y escribe desde el servidor de esta web. Política de privacidad: [Política de privacidad de Supabase](https://supabase.com/privacy) (solo disponible en inglés).

### YouTube, TikTok e Instagram: solo si pulsas "Cargar vídeo"

Algunas recetas incluyen vídeos de creadores publicados en YouTube, TikTok o Instagram. Antes de cargarse, cada vídeo es un recuadro que no pide nada a la plataforma. Con JavaScript activado, el recuadro muestra un aviso de que al cargarlo se descarga contenido de la plataforma, que puede usar cookies, un enlace "Más información" a esta página y el botón "Cargar vídeo". Sin JavaScript, el recuadro solo muestra un enlace "Ver en YouTube", "Ver en TikTok" o "Ver en Instagram", que abre la publicación en la web de la plataforma. Debajo del recuadro, con o sin JavaScript, aparece el nombre del creador, que enlaza a su perfil en la plataforma cuando consta. Mientras no pulses "Cargar vídeo" ni abras un enlace a la plataforma ("Ver en…" o el perfil del creador), la plataforma no recibe nada.

Cuando pulsas "Cargar vídeo", la web inserta el reproductor oficial de esa plataforma, solo para ese vídeo. Cada vídeo necesita su propio clic, aunque sea de la misma plataforma. A partir de ese momento, la plataforma:

- Recibe los datos que envía cualquier navegador al pedir una página: tu dirección IP, el navegador y sistema que usas, tu idioma y la web desde la que se carga el vídeo (normalmente solo el dominio de esta web, no la receta concreta).
- Puede guardar cookies y otros datos en tu navegador, asociados a su propio dominio, y tratar tus datos según su propia política de privacidad.

Lo que hemos visto en cada plataforma al probar sus reproductores:

- **YouTube (Google)**: usamos el modo de "privacidad mejorada" de YouTube. En nuestra prueba no puso cookies, pero **eso no significa que no guarde datos**: el reproductor guarda información en el almacenamiento de tu navegador y envía a YouTube y a otros servicios de Google estadísticas de reproducción con un identificador de visitante, la web en la que está incrustado, tu zona horaria, el tamaño de la pantalla y datos del dispositivo y del navegador. Política de privacidad: [Política de privacidad de Google](https://policies.google.com/privacy?hl=es), que incluye YouTube.
- **TikTok**: el reproductor **guarda cookies e identificadores en tu navegador nada más cargarse, antes de que respondas a su banner de cookies**. Además genera un identificador de dispositivo y de navegador, consulta tu ubicación aproximada y envía a TikTok y a otras empresas de su grupo datos de uso, de rendimiento y de seguridad. Política de privacidad: [Política de privacidad de TikTok para el Espacio Económico Europeo](https://www.tiktok.com/legal/page/eea/privacy-policy/es).
- **Instagram (Meta)**: el reproductor recibe los datos técnicos descritos arriba. En nuestra prueba no guardó nada en el navegador, pero con un vídeo real podría hacerlo. Política de privacidad: [Política de privacidad de Meta](https://privacycenter.instagram.com/policy/?locale=es_ES), que incluye Instagram.

Estas pruebas se hicieron en una fecha concreta y con vídeos de prueba. Lo que hace cada reproductor lo decide su plataforma y puede cambiar sin que esta web lo sepa; lo que vale es su política de privacidad.

Sin JavaScript, si pulsas el enlace "Ver en YouTube", "Ver en TikTok" o "Ver en Instagram", la publicación se abre en una pestaña nueva, en la web de la plataforma, donde se aplica su política. Lo mismo ocurre, con o sin JavaScript, si pulsas el enlace al perfil del creador: se abre en una pestaña nueva, en la web de la plataforma.

### El banner de cookies dentro de un vídeo no es de esta web

Algunas plataformas, como TikTok, muestran su propio banner de cookies dentro del reproductor. Ese banner es de la plataforma, no de esta web: lo que elijas en él lo gestiona la plataforma, y esta web no puede verlo ni cambiarlo.

### Cómo evitar o borrar estos datos

- Si no envías el formulario de propuestas de vídeo, Supabase no recibe ningún dato tuyo.
- Si no pulsas "Cargar vídeo" ni abres un enlace a la plataforma ("Ver en…" o el perfil del creador), la plataforma no recibe nada.
- Las cookies y datos que guarde una plataforma se pueden borrar desde la configuración de tu navegador. También puedes bloquear las cookies de terceros en esa misma configuración.

## Base legal (Pendiente de revisión profesional)

Propuesta, a confirmar por un profesional:

- **Registros técnicos de Vercel**: interés legítimo del titular en ofrecer la web y mantenerla segura (artículo 6.1.f del Reglamento General de Protección de Datos).
- **Vídeos de las plataformas**: tu consentimiento, que das al pulsar "Cargar vídeo" en cada vídeo, después de leer el aviso que lo acompaña (artículo 6.1.a del Reglamento y artículo 22.2 de la Ley de Servicios de la Sociedad de la Información). Queda por confirmar si ese clic vale como consentimiento suficiente para las cookies de la plataforma, y qué responsabilidad tiene el titular por incrustar el reproductor.
- **Envío de vídeos (gestión de la propuesta y posible aviso sobre el envío)**: ejecución de tu solicitud al enviar voluntariamente el formulario o interés legítimo del titular en moderar las propuestas del catálogo (artículo 6.1.b o 6.1.f del Reglamento General de Protección de Datos; encaje concreto por confirmar).
- **Control anti-spam del formulario (huella temporal de la IP)**: interés legítimo del titular en frenar envíos masivos o automatizados sin cargar rastreadores ni pruebas de terceros (artículo 6.1.f del Reglamento General de Protección de Datos).
- **Casilla opcional de comunicaciones futuras**: tu consentimiento expreso e independiente al marcar voluntariamente esa casilla, que puedes retirar en cualquier momento (artículo 6.1.a del Reglamento General de Protección de Datos y artículo 21 de la Ley de Servicios de la Sociedad de la Información).
- **Correos que envíes al titular**: atender tu consulta o la solicitud de tus derechos.

## Cuánto tiempo se conservan los datos (Pendiente de revisión profesional)

Propuesta, a confirmar por un profesional:

- Si solo navegas por la web sin enviar el formulario, esta no conserva por su cuenta ningún dato tuyo.
- Los registros técnicos de Vercel se conservan durante el plazo que fija Vercel en su política y en las condiciones del servicio. El plazo concreto queda por confirmar.
- Los datos que guarden YouTube, TikTok o Instagram se conservan según la política de cada plataforma.
- **Envíos de vídeos sin marcar la casilla de comunicaciones futuras**: se conservan durante **90 días** tras aprobar o rechazar el envío (o antes si solicitas su borrado).
- **Envíos de vídeos marcando la casilla opcional de comunicaciones futuras**: se conservan hasta que retires tu consentimiento o solicites el borrado de tus datos.
- **Huella (*hash*) temporal de la IP para anti-spam**: se conserva únicamente de forma temporal durante el tiempo necesario para controlar el límite de envíos.
- Los correos que envíes al titular se conservan el tiempo necesario para responderte y atender tu solicitud.

## Tus derechos

Puedes pedir el acceso a tus datos, su rectificación o supresión (borrado), oponerte a su tratamiento, pedir que se limite y pedir su portabilidad. Si marcaste la casilla opcional de comunicaciones futuras al proponer un vídeo, también puedes **retirar tu consentimiento en cualquier momento** (sin que ello afecte a la licitud del tratamiento previo ni al vídeo ya publicado). Para ejercer cualquiera de estos derechos, escribe al correo de contacto que aparece arriba.

Si solo navegas sin enviar el formulario, esta web no guarda datos tuyos por su cuenta. Para los datos que tratan YouTube, TikTok o Instagram al cargar un vídeo o abrir un enlace a su plataforma, puedes ejercer tus derechos directamente ante cada plataforma, como explica su política.

### Derecho a reclamar (Pendiente de revisión profesional)

Propuesta, a confirmar por un profesional: si crees que tus datos no se han tratado correctamente, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (aepd.es).

## Cambios en este texto

Si la web añade un servicio nuevo o cambia lo que hace con los datos, este texto se actualiza. La fecha de la última actualización aparece arriba.
