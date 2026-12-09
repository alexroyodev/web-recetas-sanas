# Spec 012 — Newsletter y utensilios recomendados (afiliados)

Estado: implementada

## Contexto y objetivo
Para empezar a construir una audiencia propia y habilitar una monetización limpia sin banners invasivos ni cookies de terceros, esta spec añade dos piezas independientes y 100 % compatibles con la privacidad de Peca Sano:
1. **Caja discreta de suscripción a la newsletter** al final de la portada (`/`), con gestión y exportación CSV desde `/moderar`.
2. **Bloque opcional de utensilios / ingredientes recomendados (enlaces de afiliado)** en cada ficha de plato, editable tanto en YAML como desde `/moderar/editar/[id]`.

## Requisitos funcionales

### Newsletter
- RF-1: EL SISTEMA muestra al final de la portada (`/`) una caja discreta de suscripción con campo de correo electrónico (obligatorio), casilla de consentimiento expreso desmarcada por defecto (enlazando a `/privacidad-y-cookies/`), botón de envío y funcionamiento completo con y sin JavaScript.
- RF-2: EL SISTEMA valida correo y consentimiento en servidor, aplica honeypot y el límite anti-spam compartido por hash de IP, guarda el suscriptor en Supabase evitando duplicados (si el correo ya estaba suscrito, responde confirmación sin error ni filtrar estado interno) y nunca expone correos en respuestas públicas.
- RF-3: EL SISTEMA añade en `/moderar` (bajo la misma Basic Auth) la pestaña **Suscriptores** mostrando el total, la lista de suscriptores con fecha de alta y un botón **"Exportar CSV"** protegido por la misma autenticación.
- RF-4: EL SISTEMA menciona la suscripción a la newsletter en `/privacidad-y-cookies/` (sin modificar `status`).

### Utensilios / ingredientes recomendados (afiliados)
- RF-5: EL SISTEMA amplía el esquema de platos con un campo opcional `recommended` (lista de 0 a 6 elementos con `name` obligatorio, `url` obligatoria `https://` y `note` opcional; claves desconocidas rechazadas en publicados e ignoradas en borradores).
- RF-6: CUANDO un plato tiene al menos un elemento en `recommended`, EL SISTEMA muestra en su ficha un bloque limpio **"Utensilios e ingredientes recomendados"** con aviso transparente de enlaces de afiliado y enlaces con `target="_blank" rel="sponsored noopener noreferrer"` (oculto en `@media print`). SI no tiene ninguno, no muestra ningún bloque ni hueco.
- RF-7: EL SISTEMA permite añadir, editar y quitar elementos de `recommended` desde `/moderar/editar/[id]` validándolos con las mismas reglas.

## Requisitos no funcionales
- RNF-1: Cero dependencias nuevas, cero scripts de rastreo de afiliados, cero cookies propias y cero peticiones a terceros al cargar la portada o cualquier ficha.
- RNF-2: Lógica pura con tests Vitest (TDD) en `src/lib/newsletter.ts` y `src/lib/recommended.ts`.

## Dudas abiertas
Ninguna.
