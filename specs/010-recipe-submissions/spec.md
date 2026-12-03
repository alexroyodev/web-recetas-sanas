# Spec 010 — Propuesta de recetas nuevas y moderación

Estado: implementada

## Contexto y objetivo
En la spec 005 los visitantes pueden proponer vídeos para platos que ya existen en el catálogo. Esta spec permite además que cualquier visitante o creador proponga una **receta nueva desde cero** sin necesidad de crear cuenta de usuario, enviándola a la cola privada `/moderar` para que el autor la revise, valide sus alimentos en BEDCA/USDA y decida si incorporarla al catálogo.

## Requisitos funcionales
- RF-1: EL SISTEMA ofrece un enlace visible y discreto **"Proponer receta"** en la cabecera que lleva a `/proponer-receta`.
- RF-2: EL SISTEMA muestra en `/proponer-receta` un formulario accesible (funcional con y sin JavaScript, con `noindex` y `Cache-Control: no-store`) con:
  - Nombre del plato (obligatorio, máx. 120 caracteres).
  - Descripción breve (opcional, máx. 160 caracteres).
  - Temáticas (opcional, selección múltiple de la lista cerrada `DISH_TAGS`).
  - Raciones (obligatorio, entero 1–12), tiempo aproximado en minutos (obligatorio, entero 1–300) y dificultad (obligatorio: `fácil`, `media`, `difícil`).
  - Ingredientes y cantidades (obligatorio, texto hasta 2000 caracteres).
  - Pasos de preparación (obligatorio, texto hasta 3000 caracteres).
  - Enlace opcional al vídeo (YouTube, TikTok o Instagram según spec 003), nombre del autor/creador (obligatorio, máx. 120 caracteres) y enlace opcional a su perfil (`https://`).
  - Correo electrónico de contacto (obligatorio, según spec 004) y casilla opcional de comunicaciones futuras (desmarcada por defecto, igual que spec 005).
  - Aviso visible indicando que la receta pasa por revisión manual y que el correo nunca se publica, con enlace a `/privacidad-y-cookies/`.
- RF-3: EL SISTEMA valida todos los campos en servidor devolviendo todos los errores juntos en español y conservando los valores introducidos (con y sin JS), aplica honeypot y el mismo límite anti-spam por hash de IP (5 envíos / 15 min) sin recursos de terceros ni cookies, y guarda la propuesta en estado `pendiente`.
- RF-4: EL SISTEMA muestra en `/moderar` (bajo la misma autenticación Basic Auth y protección CSRF) una sección **"Recetas propuestas pendientes"** ordenadas de más antigua a más reciente con todos los datos, un bloque desplegable con una plantilla YAML lista para copiar/revisar, y botones para **marcar como aprobada/revisada** o **rechazar** (nunca publica macros sin verificar contra BEDCA/USDA).
- RF-5: EL SISTEMA nunca expone el correo electrónico ni la casilla de comunicaciones en páginas o respuestas públicas, y menciona las propuestas de recetas en `/privacidad-y-cookies/`.

## Requisitos no funcionales
- RNF-1: Cero cuentas de usuario, cero dependencias nuevas, cero cookies propias y cero peticiones a terceros al navegar.
- RNF-2: Lógica pura en `src/lib/recipe-submissions.ts` con tests Vitest (TDD).

## Dudas abiertas
Ninguna.
