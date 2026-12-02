# Spec 007 — Selector de raciones en la ficha del plato

Estado: implementada

## Contexto y objetivo
En la spec 001 cada ficha muestra la receta para el número de raciones con el que se escribió (p. ej. "Para 2 raciones"), sin permitir ajustarlo. Cuando el visitante cocina para 1 persona o para 4, tiene que hacer las cuentas de cabeza.

Esta spec añade un **selector de raciones** (del 1 al 12) en la ficha de cada plato que recalcula automáticamente, con aritmética exacta, los gramos de cada ingrediente y muestra en el panel de macros tanto las **macros por ración** como el **total para las N raciones** seleccionadas. Todo funciona en la ficha estática sin cookies, sin almacenamiento en el navegador y sin peticiones de red, con respaldo limpio sin JavaScript.

*(Nota histórica: esta spec actualiza el comportamiento de "nunca recalcular cantidades" de RF-15 de la spec 001 únicamente cuando el visitante cambia el selector de raciones en su navegador; el valor inicial al cargar la ficha sigue siendo exactamente el de la receta original.)*

## Usuarios
- **Visitante**: persona que cocina un plato y quiere ajustar el número de raciones para saber cuántos gramos exactos necesita de cada ingrediente y qué macros suma el total preparado.

## Historias de usuario
- HU-1. Como visitante, quiero subir o bajar el número de raciones (de 1 a 12) en la ficha de un plato para que los gramos de los ingredientes se reescalen automáticamente.
- HU-2. Como visitante, quiero poder volver al número de raciones original con un clic si me despisto al ajustar.
- HU-3. Como visitante, quiero ver el total de calorías y macros para las N raciones seleccionadas además de las macros por ración, para saber qué aporta toda la tanda.
- HU-4. Como visitante, quiero que el número de raciones elegido se refleje en la URL para poder recargar o compartir la receta ya ajustada, sin cookies ni rastreo.
- HU-5. Como visitante sin JavaScript o con teclado/móvil, quiero ver la receta original intacta sin botones rotos ni desplazamiento horizontal.

## Definiciones
- **Raciones base (`baseServings`)**: número entero de raciones (entre 1 y 12) con el que está escrita la receta original del plato.
- **Raciones seleccionadas (`selectedServings`)**: número entero elegido por el visitante entre **1** y **12** (ambos incluidos). Por defecto coincide con las raciones base.
- **Cantidad escalada de un ingrediente**: para un ingrediente con cantidad en gramos `g`, `g × selectedServings / baseServings`, calculado con aritmética exacta sin redondeo intermedio y redondeado solo al mostrar (entero si es exacto, o 1 decimal con coma española — p. ej. `33,3 g` — siguiendo el formato de la spec 001). Los ingredientes "al gusto" nunca se escalan.
- **Total de macros para N raciones**: para cada magnitud (kcal, proteína, hidratos, grasa), `valorPorRación × selectedServings` calculado con aritmética exacta y redondeado solo al mostrar (kcal a entero; gramos a entero o 1 decimal con coma española, igual que la spec 002).

## Requisitos funcionales

### Selector de raciones en la ficha
- RF-1: MIENTRAS un plato tiene un número de raciones base válido (entre 1 y 12) y el navegador ejecuta JavaScript, EL SISTEMA muestra un selector interactivo junto a la información de raciones con:
  - Botón para restar 1 ración (`−`), desactivado cuando `selectedServings === 1`, con nombre accesible claro ("Reducir raciones").
  - Indicador visible y accesible de las raciones actuales ("Para 1 ración" / "Para N raciones").
  - Botón para sumar 1 ración (`+`), desactivado cuando `selectedServings === 12`, con nombre accesible claro ("Aumentar raciones").
  - Botón discreto **"Restablecer"** (visible únicamente cuando `selectedServings !== baseServings`) que devuelve el selector a `baseServings`.
- RF-2: SI un borrador (en vista de desarrollo local) no tiene un número de raciones base válido, ENTONCES EL SISTEMA no muestra el selector de raciones.

### Reescalado de ingredientes
- RF-3: CUANDO cambia `selectedServings`, EL SISTEMA actualiza en el acto las cantidades en gramos de todos los ingredientes con peso (tanto en listas planas como en listas agrupadas por secciones) usando la fórmula exacta `g × selectedServings / baseServings`, redondeando únicamente al mostrar.
- RF-4: CUANDO cambia `selectedServings`, EL SISTEMA mantiene sin cambios los ingredientes "al gusto" y las notas de los ingredientes.

### Total de macros para N raciones
- RF-5: MIENTRAS el plato tiene macros calculables y `selectedServings > 1`, EL SISTEMA muestra en el panel de macros, además de las **macros por ración** (que permanecen constantes), una línea o subbloque claro con el **total para N raciones** (kcal, proteína, hidratos y grasa calculados exactamente como `perServing × selectedServings` y redondeados solo al mostrar).
- RF-6: MIENTRAS `selectedServings === 1`, EL SISTEMA muestra únicamente las macros por ración (evitando duplicar cifras idénticas).
- RF-7: SI un plato tiene macros ocultas (todos "al gusto") o incompletas (borrador), ENTONCES EL SISTEMA no muestra ningún total de macros.

### Sincronización con la URL y comportamiento sin JavaScript
- RF-8: CUANDO el visitante cambia `selectedServings`, EL SISTEMA actualiza el parámetro de consulta `?raciones=N` en la dirección del navegador (sin recargar la página) cuando `selectedServings !== baseServings`, y elimina ese parámetro cuando vuelve a `baseServings`.
- RF-9: CUANDO se carga una ficha con `?raciones=N` en la URL, EL SISTEMA restaura `selectedServings = N` si `N` es un entero entre 1 y 12, reescalando los ingredientes y actualizando el total de macros desde el inicio. SI el valor de `raciones` no es un entero entre 1 y 12 (p. ej. `0`, `13`, `2.5`, `-1`, `abc`), ENTONCES EL SISTEMA lo ignora sin error y usa `baseServings`.
- RF-10: MIENTRAS el navegador del visitante no ejecuta JavaScript, EL SISTEMA muestra el texto estático original ("Para N raciones"), los gramos originales y las macros originales sin botones rotos ni controles inactivos.

## Requisitos no funcionales
- RNF-1: **Accesibilidad y móvil**: el selector de raciones y el total de macros se usan por completo con teclado, anuncian el cambio de forma accesible (`aria-live="polite"`) y se muestran sin desplazamiento horizontal desde 375 px de ancho.
- RNF-2: **Privacidad intacta**: cambiar raciones no realiza ninguna petición de red ni a terceros, ni crea cookies ni usa `localStorage` ni `sessionStorage` (cumple la spec 004).
- RNF-3: **Lógica pura**: el escalado exacto de gramos, el cálculo del total de macros para N raciones, la validación de rango (1–12) y la lectura/escritura del parámetro `?raciones=` viven en funciones puras sin DOM ni red ni I/O (constitución, puntos 2 y 3).
- RNF-4: **Sin dependencias ni servicios nuevos**: no añade dependencias ni servicios externos ni cambia el esquema de los platos.

## Casos límite
- **Límites del rango**: en `1` ración el botón `−` queda desactivado; en `12` raciones el botón `+` queda desactivado; intentar pasar de 1 a 0 o de 12 a 13 no cambia el valor.
- **Fracciones periódicas**: `100 g` en receta de `3` raciones escalado a `1` ración → `33,3 g`; escalado de vuelta a `3` raciones → vuelve a `100 g` exactos (sin deriva por redondeo acumulado, porque siempre se escala desde los gramos base).
- **Redondeo de macros totales**: `perServing.kcal` puede ser fraccionario (p. ej. `350,4 kcal`), de modo que 2 raciones son `700,8 → 701 kcal`, no necesariamente `2 × 350 = 700` — se calcula siempre desde el valor exacto por ración.
- **Ingredientes agrupados**: una receta con secciones de ingredientes (p. ej. "Para la salsa", "Base") reescala los ingredientes de todos los grupos.
- **Singular y plural**: "Para 1 ración" vs. "Para 2 raciones"; "Total para 2 raciones" (y oculto en 1 ración).
- **URL con otros parámetros o hash**: cambiar `?raciones=4` conserva cualquier otro parámetro o `#ancla` que tuviera la dirección.
- **Borrador sin `servings`**: no muestra el selector y no produce errores en consola.

## Fuera de alcance
- Reescribir automáticamente números mencionados dentro del texto libre de los pasos de preparación.
- Raciones decimales o fraccionarias (p. ej. `1,5` raciones).
- Raciones mayores de 12.
- Guardar la preferencia de raciones entre visitas en cookies o almacenamiento local.
- Cambiar el esquema de los archivos de platos.

## Criterios de finalización
1. En la ficha de cualquier plato publicado (escritorio y 375 px), el selector `−` / `+` permite elegir entre 1 y 12 raciones, desactiva `−` en 1 y `+` en 12, y muestra "Restablecer" cuando difiere de `baseServings`.
2. Al cambiar las raciones, todos los ingredientes con gramos (planos y agrupados) se reescalan exactamente sin deriva acumulada y los ingredientes "al gusto" permanecen intactos.
3. Cuando `selectedServings > 1` y el plato tiene macros, el panel de macros muestra también el total exacto para las N raciones; cuando `selectedServings === 1`, muestra solo por ración.
4. La URL refleja `?raciones=N` cuando difiere de `baseServings`, lo restaura al recargar e ignora valores inválidos sin error.
5. Sin JavaScript, la ficha muestra el texto estático original sin controles rotos.
6. 0 peticiones de red/terceros, 0 cookies y 0 datos en `localStorage`/`sessionStorage`; todos los tests unitarios pasan y `npx astro check` y `npm run build` están en verde.

## Dudas abiertas
Ninguna.
