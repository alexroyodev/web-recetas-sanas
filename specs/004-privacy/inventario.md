# Inventario de terceros y almacenamiento — spec 004, T7

Fecha: 2026-11-26. Se conserva como prueba (plan, decisión 5). No contiene datos personales: ni datos del titular, ni direcciones IP, ni valores de cookies o identificadores (solo sus nombres).

## Cómo se ha medido
- Web generada como se publica: `npm run build` con `ALLOW_DRAFT_LEGAL=1` y datos del titular ficticios pasados solo por la línea de comandos (nunca en archivos), servida con `npx vite preview --outDir dist`.
- Un plato publicado temporal (copia de "Pollo teriyaki") con 3 vídeos de ids inventados: YouTube `TestVideo01`, TikTok `@usuario.prueba/video/1234567890123456789`, Instagram `/p/TestPost01/`. Borrado al terminar y `dist/` regenerado sin él.
- Chrome (158) con Chrome DevTools: cada página en una pestaña nueva con contexto aislado (sin cookies, almacenamiento ni caché previos). Red: lista de peticiones de la pestaña (incluye las de los marcos). Almacenamiento propio: `document.cookie`, `cookieStore`, `localStorage`, `sessionStorage`, `indexedDB.databases()`, Cache Storage y service workers, además de las cabeceras `Set-Cookie` de las respuestas propias.
- Cada plataforma se ha cargado en un contexto aislado distinto, para no mezclar sus peticiones.

## 1. Sin cargar vídeos (RF-1, RF-2, RF-3)

| Página | Peticiones | A terceros | A `/_vercel/` | Almacenamiento propio |
|---|---|---|---|---|
| `/` (listado) | 4: HTML, imagen "sin foto", 2 favicons | 0 | 0 | vacío |
| `/platos/pollo-teriyaki/` (ficha sin vídeos) | 5: HTML, CSS, imagen, 2 favicons | 0 | 0 | vacío |
| Ficha con 3 vídeos (antes del clic) | 5: HTML, CSS, imagen, 2 favicons | 0 | 0 | vacío |
| `/privacidad-y-cookies/` | 3: HTML, 2 favicons | 0 | 0 | vacío |
| `/aviso-legal/` | 3: HTML, 2 favicons | 0 | 0 | vacío |
| `/404.html` | 3: HTML, 2 favicons | 0 | 0 | vacío |

- "Vacío" = sin cookies (ni en `document.cookie` ni en `cookieStore`), `localStorage` y `sessionStorage` con 0 claves, ninguna base IndexedDB, ninguna caché ni service worker. Ninguna respuesta propia trae `Set-Cookie`.
- En la ficha con vídeos no hay ningún `<iframe>` antes del clic: la dirección del reproductor solo está en un atributo `data-embed-src`.
- Revisión estática de `dist/`: ninguna referencia a `_vercel`, a `localStorage`, `sessionStorage`, `indexedDB` ni `document.cookie`. Las únicas direcciones externas son los enlaces "Ver en <plataforma>" (navegación del visitante) y los `data-embed-src`.

**Resultado: RF-1, RF-2 y RF-3 se cumplen.**

## 2. Tras pulsar "Cargar vídeo" (resumen para el texto legal)

En los tres casos:
- Solo aparecen peticiones del reproductor pulsado; ninguna de las otras plataformas.
- El almacenamiento propio sigue vacío después del clic (RF-3).
- El navegador envía a la plataforma, como en cualquier carga: la dirección IP, el agente de usuario (navegador y sistema), el idioma y la dirección de origen (`Referer`). Con la política por defecto del navegador, el `Referer` lleva solo el dominio de la web, no la página concreta.
- La cookie o el almacenamiento que pone la plataforma quedan en su propio dominio, no en el de la web.

### YouTube (Google)
- **Cuándo**: solo tras el clic en un vídeo de YouTube. Se usa el dominio de "privacidad mejorada" de YouTube.
- **Quién recibe datos**: YouTube y otros servicios de Google (fuentes tipográficas, un script de Google y un servicio de Google de verificación del navegador).
- **Qué datos**: IP, agente de usuario, idioma y el dominio de la web. Además, el reproductor envía estadísticas de reproducción y registros de eventos que incluyen un identificador de visitante, el dominio de la web en la que está incrustado, la zona horaria, el tamaño de pantalla y datos del dispositivo y navegador.
- **Cookies y almacenamiento**: en el marco no se ha visto ninguna cabecera `Set-Cookie`. Al abrir el mismo reproductor como página (prueba indicativa, ver limitaciones), guarda una clave en `localStorage` y una base IndexedDB en su dominio. Que no haya cookies no quiere decir que no guarde nada en el navegador.
- **Qué se ve**: con el id inventado, "Este vídeo no está disponible" (captura `p-t7-youtube-reproductor.png`).

### TikTok
- **Cuándo**: solo tras el clic en un vídeo de TikTok.
- **Quién recibe datos**: TikTok y servidores de su grupo (ByteDance): contenido estático, medición, telemetría, pruebas A/B y seguridad.
- **Qué datos**: IP, agente de usuario, idioma y el dominio de la web. Además, el reproductor genera y envía un identificador de dispositivo y de navegador, consulta la ubicación aproximada y envía telemetría, métricas de rendimiento e informes de seguridad.
- **Cookies**: TikTok pone cookies en su dominio **nada más cargarse, antes de que el visitante conteste a su banner**: `tt_chain_token` (unos 180 días), `ttwid` (aprox. 1 año) y `msToken`. En la prueba indicativa también usa `localStorage`, `sessionStorage`, IndexedDB, Cache Storage y registra un service worker en su dominio.
- **Qué se ve**: "Video currently unavailable" y, dentro del reproductor, **el banner de cookies propio de TikTok** ("Allow cookies from TikTok on this browser?", con "Decline optional cookies" / "Allow all"), en inglés (captura `p-t7-tiktok-reproductor.png`). Ese banner es de TikTok, no de la web (RF-8).

### Instagram (Meta)
- **Cuándo**: solo tras el clic en un vídeo de Instagram.
- **Quién recibe datos**: Instagram (Meta): la página del reproductor y su contenido estático.
- **Qué datos**: IP, agente de usuario, idioma y el dominio de la web. La respuesta declara además destinos de Meta para informes de errores del navegador; en la prueba no se vio ningún envío a ellos.
- **Cookies y almacenamiento**: con el id inventado, ninguna cabecera `Set-Cookie` y nada guardado, tampoco en la prueba indicativa. Con un vídeo real puede ser distinto (ver limitaciones).
- **Qué se ve**: el aviso de Instagram de que el enlace puede ser incorrecto o la publicación se ha suprimido, con un enlace "Visitar Instagram" (captura `p-t7-instagram-reproductor.png`).

### Vercel (alojamiento)
No se puede medir en local. Como proveedor de alojamiento recibe en cada visita la IP, el agente de usuario, la dirección pedida y el `Referer` (registros técnicos). En la web generada no hay ninguna petición a `/_vercel/` (ni analítica ni Speed Insights). Queda pendiente repetir la comprobación en el despliegue real (T10).

## 3. Limitaciones
- **Ids inventados**: los reproductores muestran un error, así que pueden no hacer todas las peticiones de un vídeo real (p. ej. el vídeo en sí, miniaturas, más cookies; en Instagram, lo más probable). Se repetirá con vídeos reales en la T9 de la spec 003. Si aparece algo que el texto no recoge, la política vuelve a borrador (RNF-3).
- **Almacenamiento dentro de los marcos**: Chrome DevTools (por esta vía) no deja leer el almacenamiento de un marco de otro dominio. Las cookies salen de las cabeceras `Set-Cookie` y `Cookie` de la red. El resto (`localStorage`, IndexedDB…) se ha visto abriendo cada reproductor como página, en otro contexto aislado. Es una prueba indicativa: dentro de un marco, Chrome separa ese almacenamiento por web y puede bloquear cookies de terceros según la configuración del visitante.
- **Servidor local**: `vite preview` no es Vercel. Las cabeceras propias (sin `Set-Cookie`) y la política de `Referer` pueden variar en el despliegue real; se repite en T10.
- La lista de peticiones de una plataforma puede cambiar con el tiempo, el país o el navegador.

## Anexo de evidencia (no usar en el texto legal)
Dominios pedidos tras cada clic (sin parámetros):
- YouTube: `www.youtube-nocookie.com` (página, scripts, CSS, `/api/stats/qoe`, `/youtubei/v1/log_event`, `/generate_204`, `/embed/establish_zw`), `fonts.gstatic.com` (fuente), `www.google.com` (`/js/th/…`), `jnn-pa.googleapis.com` (`…/Waa/GenerateIT`). Cabeceras enviadas: `x-goog-visitor-id`, `x-youtube-ad-signals` (pantalla, zona horaria), `x-youtube-time-zone`. El cuerpo de `log_event` lleva `embedUrl` con el dominio de la web.
- TikTok: `www.tiktok.com` (reproductor, `/player/api/v1/items` con `device_id`, `/api/related/item_list`, `/api/v1/web-cookie-privacy/config`, `/node/common/location`), `sf16-website-login.neutral.tiktokcdn-eu.com` y `sf16-website-login.neutral.ttwstatic.com` (scripts, CSS, fuentes), `mssdk-i18n.tiktok.com` (seguridad), `mon.tiktokv.com`, `mon16-normal-no1a.tiktokv.eu`, `mon16-normal-useastred.tiktokv.eu` (telemetría), `mcs16-normal-no1a.tiktokw.eu`, `mcs16-normal-useastred.tiktokw.eu` (`/webid`, `/list`: identificador y eventos), `vmweb-sg.byteoversea.com` (`/abtest_config`). Unas 90 peticiones.
- Instagram: `www.instagram.com` (página del reproductor), `static.cdninstagram.com` (scripts, CSS, imágenes). Unas 45 peticiones. Destinos de informes declarados: `www.facebook.com/browser_reporting/…`, `www.instagram.com/error/…`.
- Nombres de almacenamiento en la prueba indicativa (sin valores):
  - YouTube: `localStorage` `ytidb::LAST_RESULT_ENTRY_KEY`; IndexedDB `YtIdbMeta`.
  - TikTok: cookies `tt_chain_token`, `ttwid`, `msToken`; unas 18 claves de `localStorage` (p. ej. `__tea_cache_tokens_*`, `SLARDAR*`, `msToken`, `xmst`); unas 6 de `sessionStorage` (p. ej. `__tea_session_id_*`); IndexedDB `cdn-failover`, `sw_storage`; Cache Storage `pns-network-config`; service worker en `www.tiktok.com/`.
  - Instagram: nada.
- Capturas (fuera del repositorio, en el scratchpad de la sesión): `p-t7-videos-antes.png`, `p-t7-youtube-reproductor.png`, `p-t7-tiktok-reproductor.png`, `p-t7-instagram-reproductor.png`.
