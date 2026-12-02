# Spec 008 — Comodidad al cocinar (ordenar catálogo, tachar y vista imprimible)

Estado: implementada

## Contexto y objetivo
Con el catálogo, los filtros y el selector de raciones ya en marcha, esta spec añade tres mejoras centradas en la comodidad real del visitante al elegir y cocinar una receta:
1. **Ordenar el catálogo** en la portada (A–Z, menos calorías por 100 g, más proteína por 100 g o más rápidos), sincronizado con la URL.
2. **Tachar ingredientes y pasos** en la ficha mientras compras o cocinas, solo en la pestaña actual (sin cookies ni almacenamiento).
3. **Botón "Imprimir receta" y vista limpia para imprimir / guardar como PDF**, respetando las raciones seleccionadas y eliminando elementos de navegación o vídeos.

## Usuarios
- **Visitante**: persona que elige qué plato preparar según sus prioridades (calorías, proteína, tiempo) y luego usa la ficha en la cocina o impresa en papel/PDF.

## Historias de usuario
- HU-1. Como visitante, quiero ordenar el catálogo por menos calorías por 100 g, más proteína por 100 g o menor tiempo de preparación, para encontrar más rápido lo que busco.
- HU-2. Como visitante, quiero ir tachando ingredientes y pasos en la ficha mientras cocino, y poder desmarcarlos todos de golpe si vuelvo a empezar.
- HU-3. Como visitante, quiero imprimir una receta o guardarla en PDF con las raciones que he elegido, en un formato limpio sin cabecera, pie ni vídeos.

## Definiciones
- **Criterios de ordenación**:
  - `az` ("Nombre (A–Z)"): orden alfabético en español (valor por defecto).
  - `kcal-asc` ("Menos kcal / 100 g"): menor densidad calórica exacta primero.
  - `protein-desc` ("Más proteína / 100 g"): mayor proteína exacta por 100 g primero.
  - `time-asc` ("Más rápidos"): menor tiempo total en minutos primero.
  - Los platos sin el dato necesario para el criterio elegido (p. ej. borrador sin macros o sin tiempo) aparecen al final; los empates se resuelven por nombre (A–Z).

## Requisitos funcionales

### Ordenar el catálogo (`/`)
- RF-1: EL SISTEMA muestra junto al contador de resultados del catálogo un selector discreto **"Ordenar por"** con los 4 criterios definidos (`az`, `kcal-asc`, `protein-desc`, `time-asc`).
- RF-2: CUANDO el visitante cambia el criterio de ordenación, EL SISTEMA reordena en el acto las tarjetas del catálogo usando aritmética exacta para los criterios nutricionales, manteniendo los filtros activos intactos.
- RF-3: CUANDO el criterio de ordenación es distinto de `az`, EL SISTEMA lo refleja en la URL mediante el parámetro `?orden=<criterio>` (y lo elimina al volver a `az`); al cargar la página con `?orden=...`, restaura ese orden (ignorando valores no válidos sin error).

### Tachar ingredientes y pasos en la ficha
- RF-4: MIENTRAS el navegador ejecuta JavaScript, EL SISTEMA permite marcar y desmarcar cada ingrediente (en listas planas y agrupadas) y cada paso de la receta mediante clic o teclado (Espacio/Intro), mostrando visualmente el elemento tachado/completado.
- RF-5: CUANDO hay al menos un ingrediente o paso marcado, EL SISTEMA muestra un botón discreto **"Desmarcar todo"** en su sección para limpiar las marcas en un clic.
- RF-6: CUANDO el visitante cambia el selector de raciones (spec 007), EL SISTEMA mantiene las marcas de ingredientes tachados y sigue reescalando correctamente sus gramos.
- RF-7: MIENTRAS el navegador no ejecuta JavaScript, EL SISTEMA muestra los ingredientes y pasos como listas limpias sin casillas ni botones rotos.

### Vista imprimible / guardar como PDF
- RF-8: MIENTRAS el navegador ejecuta JavaScript, EL SISTEMA muestra en la ficha un botón discreto **"Imprimir receta"** que abre el diálogo de impresión del navegador.
- RF-9: CUANDO el visitante imprime o guarda en PDF una ficha (desde el botón o con `Ctrl+P`), EL SISTEMA aplica una hoja de estilos de impresión limpia que muestra el título, restaurante (si tiene), raciones seleccionadas actualmente, ingredientes con sus gramos actuales, pasos y macros, y oculta la cabecera del sitio, el pie legal, el enlace "Todos los platos", los vídeos de creadores, el bloque "Proponer un vídeo" y todos los botones interactivos.

## Requisitos no funcionales
- RNF-1: **Privacidad intacta**: ordenar, tachar e imprimir no hacen peticiones de red, no crean cookies ni usan `localStorage` ni `sessionStorage`. Las marcas de tachado viven únicamente en memoria de la pestaña actual.
- RNF-2: **Accesibilidad y móvil**: todos los controles nuevos son navegables por teclado y sin desplazamiento horizontal desde 375 px.
- RNF-3: **Sin dependencias ni servicios nuevos** ni cambios en el esquema de platos.

## Fuera de alcance
- Guardar el estado de ingredientes/pasos tachados entre recargas o sesiones.
- Mantener la pantalla encendida (Wake Lock API) o temporizadores de cocina.
- Otras ordenaciones fuera de las 4 definidas.

## Criterios de finalización
1. El selector de ordenación en `/` reordena las tarjetas según los 4 criterios con precisión exacta y se sincroniza con `?orden=...`.
2. En la ficha del plato se pueden tachar y desmarcar ingredientes (planos y agrupados) y pasos con ratón o teclado, aparece "Desmarcar todo", y cambiar raciones sigue reescalando gramos sin romper las marcas.
3. El botón "Imprimir receta" dispara la impresión y `@media print` oculta navegación, pie, vídeos y botones mostrando solo la receta limpia con las raciones activas.
4. Sin JS no hay controles rotos; 0 peticiones de red, 0 cookies y 0 web storage; `npm test`, `npx astro check` y `npm run build` en verde.

## Dudas abiertas
Ninguna.
