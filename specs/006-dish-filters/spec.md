# Spec 006 — Búsqueda y filtros del catálogo de platos

Estado: implementada

## Contexto y objetivo
A medida que crece el catálogo de Platos Sanos, el visitante necesita encontrar rápidamente un plato que encaje con lo que le apetece comer, los ingredientes que tiene (o que debe evitar por alergias o preferencias) y sus objetivos nutricionales.

Esta spec añade al listado principal una barra de búsqueda y filtros interactivos por **temáticas**, **ingredientes (incluir y excluir)** y **macros por 100 g** (calorías máximas, proteína mínima, hidratos máximos y grasa máxima). Para soportar las temáticas sin erratas ni duplicados, amplía el esquema de cada plato con una lista opcional cerrada de temáticas, validada al generar la web.

Todo el filtrado funciona en el listado estático sin añadir servicios externos, sin cookies ni almacenamiento en el navegador y sin peticiones a terceros, reflejando los filtros activos en la dirección (URL) para poder recargar o compartir una búsqueda.

## Usuarios
- **Visitante**: persona que explora el catálogo buscando platos por temática, ingredientes disponibles, exclusiones (p. ej. alergias) o densidad nutricional por 100 g.
- **Autor**: dueño del proyecto, que asigna temáticas válidas a cada plato y recibe errores claros al generar la web si escribe una temática no reconocida.

## Historias de usuario
- HU-1. Como visitante, quiero filtrar platos por temática (p. ej. hamburguesas, comida rápida o navideñas) para encontrar ideas según la ocasión.
- HU-2. Como visitante, quiero incluir varios ingredientes y ver los platos que contengan alguno de ellos, para aprovechar lo que tengo en casa.
- HU-3. Como visitante con alergias o preferencias, quiero excluir uno o varios ingredientes para ocultar cualquier plato que los lleve.
- HU-4. Como visitante que cuida su alimentación, quiero filtrar por calorías máximas, proteína mínima, hidratos máximos y grasa máxima por 100 g para comparar platos independientemente del tamaño de la ración.
- HU-5. Como visitante, quiero buscar platos por nombre, limpiar todos los filtros con un clic y poder compartir o recargar la URL con mis filtros activos.
- HU-6. Como visitante sin JavaScript o con teclado/móvil, quiero poder consultar el catálogo sin controles rotos ni desplazamiento horizontal.
- HU-7. Como autor, quiero que las temáticas de los platos pertenezcan a una lista cerrada y se validen al generar la web, para evitar duplicados o erratas.

## Definiciones
- **Lista cerrada de temáticas**: exactamente estas 8 temáticas (con su etiqueta visible en español):
  1. `comida-rapida` → "Comida rápida"
  2. `hamburguesas` → "Hamburguesas"
  3. `asiatica` → "Asiática"
  4. `italiana` → "Italiana"
  5. `bowls` → "Bowls"
  6. `navidenas` → "Navideñas"
  7. `postres` → "Postres"
  8. `desayunos` → "Desayunos"
- **Macros por 100 g de un plato**: densidad nutricional calculada únicamente sobre los ingredientes del plato con cantidad en gramos (en crudo), excluyendo los ingredientes "al gusto" (igual que en la spec 002):
  - Peso total con gramos = suma exacta de los gramos de todos los ingredientes con peso.
  - Para cada magnitud (kcal, proteína, hidratos, grasa): `(total del plato × 100) / peso total con gramos`, sin redondear durante el cálculo ni al comparar con los filtros; solo se redondea al mostrar en pantalla (kcal a entero; gramos a 1 decimal o entero si es exacto, igual que en la spec 002).
  - Si un plato no tiene ningún ingrediente con gramos (peso total = 0) o no tiene datos nutricionales completos, no tiene macros por 100 g calculables.
- **Ingrediente seleccionable**: cada alimento de la tabla nutricional que aparece como ingrediente (con gramos o "al gusto") en al menos un plato visible del listado, identificado por su identificador único y mostrado con su nombre legible, ordenado alfabéticamente en español.
- **Búsqueda de texto**: texto libre que busca coincidencia parcial insensible a mayúsculas y tildes en el nombre del plato, su descripción y el restaurante de inspiración (si tiene).
- **Grupo de filtros**: cada uno de los 5 bloques: búsqueda de texto, temáticas, incluir ingredientes, excluir ingredientes y límites nutricionales por 100 g.

## Requisitos funcionales

### Esquema y validación de temáticas
- RF-1: EL SISTEMA permite asociar a cada plato una lista opcional de 0 o más temáticas elegidas exclusivamente de la lista cerrada de temáticas. Una lista ausente, vacía o sin valor cuenta como "sin temáticas".
- RF-2: SI un plato publicado contiene una temática que no pertenece a la lista cerrada, no es texto, está repetida en el mismo plato o el campo de temáticas no es una lista, ENTONCES EL SISTEMA impide generar la web e incluye el error en el mensaje único de errores del catálogo (junto con el resto de errores de las specs 001–004).
- RF-3: SI un plato en borrador (en vista de desarrollo local) contiene temáticas no válidas o repetidas, ENTONCES EL SISTEMA no bloquea la vista de desarrollo, ignora las no válidas y conserva solo las válidas sin repetir.

### Cálculo de macros por 100 g
- RF-4: EL SISTEMA calcula las macros por 100 g (kcal, proteína, hidratos y grasa) de cada plato con peso total en gramos mayor que cero usando aritmética exacta, sin redondear valores intermedios.
- RF-5: EL SISTEMA muestra en cada tarjeta del listado principal las temáticas del plato (si tiene) y sus calorías por 100 g (p. ej. "142 kcal / 100 g", cuando sean calculables).

### Interfaz de búsqueda y filtros en el listado principal
- RF-6: EL SISTEMA muestra en el listado principal, encima de las tarjetas de platos, una zona de búsqueda y filtros con:
  - Caja de búsqueda por texto (nombre, descripción o restaurante de inspiración).
  - Selector múltiple de temáticas (mostrando las temáticas de la lista cerrada).
  - Selector múltiple de **incluir ingredientes** (a partir de los ingredientes presentes en los platos visibles).
  - Selector múltiple de **excluir ingredientes** (a partir de los mismos ingredientes), acompañado de una nota visible recordando que filtra por los ingredientes listados en la receta y no sustituye una verificación médica de alérgenos o trazas.
  - 4 campos numéricos de filtros nutricionales **por 100 g**: calorías máximas (`kcal / 100 g`), proteína mínima (`g / 100 g`), hidratos máximos (`g / 100 g`) y grasa máxima (`g / 100 g`).
  - Botón **"Limpiar filtros"** (activo o visible cuando haya al menos un filtro aplicado).
- RF-7: EL SISTEMA muestra un contador visible y accesible con el número de platos mostrados respecto al total (p. ej. "Mostrando 2 de 3 platos", o "3 platos" cuando no hay filtros activos).

### Reglas de filtrado y combinación
- RF-8: CUANDO el visitante escribe en la caja de búsqueda, EL SISTEMA muestra solo los platos cuyo nombre, descripción o restaurante de inspiración contenga el texto buscado (tras quitar espacios sobrantes, ignorando mayúsculas y tildes).
- RF-9: CUANDO el visitante selecciona una o más temáticas, EL SISTEMA muestra solo los platos que tengan **al menos una** de las temáticas seleccionadas (lógica O).
- RF-10: CUANDO el visitante selecciona uno o más ingredientes en **incluir ingredientes**, EL SISTEMA muestra solo los platos que contengan **al menos uno** de esos ingredientes (lógica O).
- RF-11: CUANDO el visitante selecciona uno o más ingredientes en **excluir ingredientes**, EL SISTEMA oculta cualquier plato que contenga **alguno** de los ingredientes excluidos (lógica NINGUNO).
- RF-12: CUANDO el visitante introduce uno o más límites nutricionales por 100 g (valores numéricos mayores o iguales que 0), EL SISTEMA muestra solo los platos con macros por 100 g calculables que cumplan todos los límites indicados a la vez:
  - `kcalPor100g <= maxKcal` (si se indicó calorías máximas).
  - `proteinaPor100g >= minProteina` (si se indicó proteína mínima).
  - `hidratosPor100g <= maxHidratos` (si se indicó hidratos máximos).
  - `grasaPor100g <= maxGrasa` (si se indicó grasa máxima).
- RF-13: CUANDO hay filtros activos en varios grupos distintos a la vez, EL SISTEMA muestra únicamente los platos que cumplen **todos** los grupos activos simultáneamente (lógica Y entre grupos).
- RF-14: SI el visitante excluye un ingrediente que también tenía seleccionado en incluir ingredientes, ENTONCES EL SISTEMA aplica ambos criterios (un plato con ese ingrediente queda oculto por la exclusión) y mantiene el comportamiento determinista sin errores.
- RF-15: SI ningún plato cumple los filtros activos, ENTONCES EL SISTEMA muestra un estado vacío claro (p. ej. "Ningún plato cumple estos filtros") junto con un botón para limpiar todos los filtros.
- RF-16: CUANDO el visitante pulsa "Limpiar filtros", EL SISTEMA restablece todos los campos de búsqueda y filtros a su estado inicial, vuelve a mostrar todos los platos del catálogo y limpia los parámetros de la URL.

### Sincronización con la URL y comportamiento sin JavaScript
- RF-17: CUANDO cambian los filtros activos, EL SISTEMA actualiza los parámetros de consulta de la dirección del navegador (sin recargar la página) para reflejar el estado exacto de los filtros, y al cargar la página con esos parámetros restaura automáticamente los filtros y los resultados correspondientes. Los parámetros desconocidos o no válidos en la URL se ignoran sin error.
- RF-18: MIENTRAS el navegador del visitante no ejecuta JavaScript, EL SISTEMA muestra el listado completo de platos sin controles de filtrado rotos y muestra una nota discreta indicando que la búsqueda y los filtros requieren JavaScript.

## Requisitos no funcionales
- RNF-1: **Accesibilidad y móvil**: la barra de búsqueda, todos los filtros, el contador de resultados y el estado vacío se usan por completo con teclado, tienen etiquetas visibles asociadas y se ven sin desplazamiento horizontal desde 375 px de ancho.
- RNF-2: **Privacidad intacta**: buscar y filtrar no realiza ninguna petición de red ni a terceros, ni crea cookies ni usa `localStorage` ni `sessionStorage` (cumple la spec 004).
- RNF-3: **Web estática y lógica pura**: toda la lógica de cálculo por 100 g, validación de temáticas, serialización/lectura de parámetros de URL y filtrado vive en funciones puras sin DOM ni red ni I/O (constitución, puntos 2 y 3).
- RNF-4: **Sin dependencias ni servicios nuevos**: esta spec no añade dependencias ni servicios externos.

## Casos límite
- **Tildes y mayúsculas en búsqueda**: buscar `"salmon"` o `"SALMÓN"` encuentra `"Poke de salmón"`; buscar `"   "` (solo espacios) equivale a sin búsqueda.
- **Límite nutricional en 0 o negativo**: escribir `0` en `maxGrasa` solo muestra platos con `0 g` de grasa por 100 g; un número negativo o texto no numérico en un campo nutricional se ignora (o se avisa sin romper el listado).
- **Límite nutricional exacto**: un plato con `150,0 kcal / 100 g` exactas cumple `maxKcal = 150`; un plato con `150,04 kcal / 100 g` (que visualmente redondea a `150`) **no** cumple `maxKcal = 150` si se compara con el valor exacto, o bien se decide de forma explícita y documentada en el plan (criterio: comparar con el valor exacto, coherente con `CLAUDE.md`: "Macros redondeadas solo al mostrarlas, nunca al calcular").
- **Plato sin ingredientes con gramos**: no tiene macros por 100 g calculables; se muestra cuando no hay filtros nutricionales activos, y queda oculto cuando se activa cualquier filtro nutricional por 100 g.
- **URL manipulada**: abrir `/?tematica=inventada&maxKcal=-5&incluir=no-existe` ignora los valores no válidos y muestra el catálogo sin errores.
- **Ingrediente incluido y excluido a la vez**: si el visitante marca `"huevo"` en incluir y `"huevo"` en excluir, la exclusión prevalece sobre ese ingrediente (ningún plato con huevo aparece).
- **Catálogo con 0 platos publicados**: la zona de filtros no falla y mantiene el estado vacío del listado de la spec 001.

## Fuera de alcance
- Ordenar los resultados (por calorías, proteína, tiempo o dificultad).
- Filtrar por tiempo de preparación, dificultad o número de raciones.
- Mostrar las macros por 100 g dentro del panel de macros de la ficha individual (se mantiene el panel por ración de la spec 002).
- Guardar filtros favoritos o preferencias del usuario en el navegador o en una cuenta.
- Selector interactivo de raciones en la ficha del plato (candidata a spec 007).
- Gestión dinámica de temáticas desde una base de datos (la lista cerrada vive en el código y se valida al generar la web).

## Criterios de finalización
1. Los platos admiten el campo opcional de temáticas (lista cerrada de 7 valores); una temática inválida o repetida en un plato publicado bloquea la generación de la web con un error claro dentro del mensaje único del catálogo.
2. Las tarjetas del listado principal muestran las temáticas del plato y sus `kcal / 100 g` calculadas con aritmética exacta.
3. En el listado principal (escritorio y 375 px), funcionan todos los filtros: búsqueda de texto (insensible a tildes/mayúsculas), temáticas (O), incluir ingredientes (O), excluir ingredientes (NINGUNO, con nota de alérgenos), los 4 límites nutricionales por 100 g (Y), combinación entre grupos (Y), contador de resultados, estado vacío y botón "Limpiar filtros".
4. Los filtros activos se reflejan en la URL y se restauran al recargar o abrir esa URL; parámetros inválidos en la URL se ignoran limpiamente.
5. Sin JavaScript, el listado muestra todos los platos y la nota discreta sin controles rotos.
6. Al cargar y usar los filtros con caché vacía en Chrome DevTools hay 0 peticiones a terceros, 0 cookies y 0 datos en `localStorage`/`sessionStorage`, y no hay desplazamiento horizontal a 375 px.
7. Todos los tests unitarios pasan y `npx astro check` y `npm run build` están en verde.

## Dudas abiertas
Ninguna.
