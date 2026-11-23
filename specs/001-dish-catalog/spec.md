# Spec 001 — Catálogo de platos (ficha y listado)

Estado: implementada

## Contexto y objetivo
Platos Sanos recrea en versión sana platos de restaurante elegidos a mano. Esta spec define la base del catálogo: la ficha de cada plato (sus datos, ingredientes, pasos y raciones) y un listado para llegar a ellos. El objetivo es que cualquiera pueda abrir un plato y cocinarlo siguiendo la receta tal como se escribió. Esta ficha es además la base de las specs siguientes (macros, vídeos).

## Usuarios
- **Visitante**: persona que entra en la web para buscar una receta y cocinarla.
- **Autor**: el dueño del proyecto, que añade y edita los platos y puede tener platos a medias (borradores).

## Historias de usuario
- HU-1. Como visitante, quiero ver la lista de platos disponibles para elegir cuál cocinar.
- HU-2. Como visitante, quiero ver la ficha de un plato con sus ingredientes en gramos, sus pasos y sus raciones para poder cocinarlo.
- HU-3. Como visitante, quiero ver de un vistazo el tiempo total y la dificultad de cada plato para decidir si me encaja.
- HU-4. Como autor, quiero que la web no se genere si un plato publicado tiene datos incompletos o erróneos, y que se me digan todos los errores de una vez, para no publicar recetas rotas.
- HU-5. Como autor, quiero guardar platos como borrador y verlos solo mientras trabajo en local, para ir preparándolos sin que se publiquen.

## Definiciones
- **Plato publicado**: plato no marcado como borrador. Se valida por completo.
- **Borrador**: plato marcado como borrador. Solo se ve en la vista de desarrollo local.
- **Identificador del plato**: nombre único con el que el autor guarda el plato y que forma su dirección en la web. Sirve para identificarlo en los mensajes de error cuando no tiene nombre.
- **Web publicada**: la versión pública de la web. Cuenta como web publicada también cuando el autor genera esa versión pública en su propio equipo: nunca incluye borradores.
- **Vista de desarrollo local**: la web tal como la ve el autor en su equipo mientras trabaja en ella. Es el único lugar donde se ven los borradores.
- **Texto vacío**: texto sin caracteres o formado solo por espacios. En todos los textos se ignoran los espacios al principio y al final.
- **Comparación de nombres**: dos nombres son iguales si coinciden sin tener en cuenta mayúsculas ni tildes (á = a, é = e, ü = u…). La ñ es distinta de la n.
- **Orden alfabético español**: orden alfabético que no tiene en cuenta mayúsculas ni tildes y en el que la ñ va después de la n.
- **Gramos en crudo**: peso del ingrediente antes de cocinarlo. Es la unidad base de cantidad.
- **Ingrediente "al gusto"**: ingrediente sin cantidad en gramos (p. ej. sal, pimienta).
- **Grupo de ingredientes**: conjunto de ingredientes con un título (p. ej. "Para la salsa").
- **Imagen genérica**: imagen neutra propia del proyecto que se usa cuando un plato no tiene foto.
- **Foto local**: archivo de imagen guardado dentro del propio proyecto (no un enlace a otra web).

## Requisitos funcionales

### Datos del plato
- RF-1: EL SISTEMA guarda para cada plato: nombre (obligatorio, no vacío), descripción corta (obligatoria, de 1 a 160 caracteres sin contar los espacios al principio y al final), tiempo total en minutos (obligatorio, número entero mayor que 0), dificultad (obligatoria: "fácil", "media" o "difícil"), raciones (obligatorio, número entero de 1 a 12), restaurante de inspiración (opcional, solo texto), foto (opcional), ingredientes (al menos 1) y pasos (al menos 1).
- RF-2: EL SISTEMA muestra el restaurante de inspiración solo como texto, sin logotipo, imagen ni enlace al restaurante.
- RF-3: EL SISTEMA solo acepta como foto de un plato una foto local; SI la foto indicada es un enlace a otra web, ENTONCES EL SISTEMA lo trata como dato no válido (RF-22).
- RF-4: SI la foto indicada para un plato no existe en el proyecto, ENTONCES EL SISTEMA lo trata como dato no válido (RF-22).
- RF-5: EL SISTEMA trata un texto opcional vacío (restaurante de inspiración, nota de ingrediente) como si no se hubiera indicado.

### Ingredientes
- RF-6: EL SISTEMA guarda cada ingrediente con su nombre (obligatorio, no vacío) y, salvo que sea "al gusto", su cantidad en gramos en crudo: un número mayor que 0 que admite decimales.
- RF-7: EL SISTEMA permite añadir a cada ingrediente una nota opcional en texto libre.
- RF-8: EL SISTEMA muestra cada ingrediente en una línea con este formato:
  - Sin nota: "<nombre> — <gramos> g" (p. ej. "Huevo — 60 g").
  - Con nota: "<nombre> — <gramos> g (<nota>)" (p. ej. "Huevo — 60 g (1 huevo grande)").
  - "Al gusto" sin nota: "<nombre> — al gusto" (p. ej. "Sal — al gusto").
  - "Al gusto" con nota: "<nombre> — al gusto (<nota>)" (p. ej. "Sal — al gusto (1 pizca)").
- RF-9: EL SISTEMA muestra los gramos redondeados a 1 decimal como máximo, con coma decimal y sin decimal cuando es ",0" (p. ej. 12.5 → "12,5 g"; 60 → "60 g"; 7.25 → "7,3 g"). El redondeo solo afecta a cómo se muestran, no al dato guardado.
- RF-10: EL SISTEMA permite organizar los ingredientes de un plato en grupos con título; un plato tiene o todos sus ingredientes en grupos o ninguno.
- RF-11: CUANDO un plato tiene grupos, la ficha muestra cada grupo con su título y sus ingredientes, en el orden en que se escribieron.
- RF-12: CUANDO un plato no tiene grupos, la ficha muestra todos los ingredientes en una única lista, en el orden en que se escribieron.

### Pasos
- RF-13: EL SISTEMA muestra los pasos como una lista numerada plana (1, 2, 3…), en el orden en que se escribieron, con un paso por elemento y solo texto no vacío.

### Ficha del plato
- RF-14: EL SISTEMA ofrece una página de ficha para cada plato publicado, a la que se llega por la dirección formada con su identificador, con: nombre, foto (o imagen genérica), restaurante de inspiración (si lo tiene), descripción corta, tiempo total en minutos, dificultad, número de raciones, ingredientes y pasos.
- RF-15: EL SISTEMA muestra la receta con las cantidades y el número de raciones con los que se escribió, sin recalcularlos.
- RF-16: SI un plato no tiene foto, ENTONCES EL SISTEMA muestra la imagen genérica en su lugar, tanto en la ficha como en el listado.
- RF-17: CUANDO un visitante abre la dirección de un plato que no existe o que es un borrador en la web publicada, EL SISTEMA muestra una página "Plato no encontrado" con un enlace al listado.

### Listado
- RF-18: EL SISTEMA ofrece un listado con una tarjeta por cada plato publicado, que muestra: foto (o imagen genérica), nombre, restaurante de inspiración (si lo tiene), tiempo total y dificultad.
- RF-19: CUANDO el visitante selecciona una tarjeta del listado, EL SISTEMA le lleva a la ficha de ese plato.
- RF-20: EL SISTEMA ordena el listado por nombre del plato en orden alfabético español.
- RF-21: SI no hay ningún plato que mostrar en el listado, ENTONCES EL SISTEMA muestra el mensaje "Aún no hay platos".

### Validación de platos publicados
- RF-22: SI un plato publicado tiene algún dato no válido, ENTONCES EL SISTEMA no genera la web (ni la publicada ni la vista de desarrollo local) y muestra un mensaje que indica el plato y el campo que falla. Son datos no válidos:
  - Incumplir RF-1 (incluido un nombre o una descripción vacíos).
  - Una foto que no es local (RF-3) o que no existe (RF-4).
  - Un ingrediente sin nombre, o que no es "al gusto" y no tiene gramos mayores que 0.
  - Un ingrediente "al gusto" que además tiene gramos.
  - Un paso vacío.
  - Un grupo de ingredientes sin título, o con título pero sin ingredientes (el mensaje indica el plato y el grupo).
  - Mezclar en un mismo plato ingredientes en grupos con ingredientes sueltos.
- RF-23: SI dos platos publicados tienen el mismo nombre según la comparación de nombres, ENTONCES EL SISTEMA no genera la web y muestra un mensaje con el nombre repetido y los platos afectados.
- RF-24: CUANDO un plato publicado no tiene nombre, EL SISTEMA lo identifica en el mensaje de error por su identificador.
- RF-25: CUANDO hay varios errores, en uno o en varios platos, EL SISTEMA los muestra todos en un único mensaje, sin detenerse en el primero.

### Borradores
- RF-26: EL SISTEMA permite marcar un plato como borrador.
- RF-27: MIENTRAS un plato es borrador, EL SISTEMA no lo incluye en la web publicada: no aparece en el listado ni tiene ficha.
- RF-28: MIENTRAS un plato es borrador, EL SISTEMA lo muestra en la vista de desarrollo local, en el listado y con su ficha, con una etiqueta visible "Borrador" en ambos.
- RF-29: MIENTRAS un plato es borrador, EL SISTEMA no le aplica las comprobaciones de RF-22 y RF-23: los datos que faltan o que no son válidos se tratan como si no se hubieran indicado y no impiden generar la web.
- RF-30: MIENTRAS un plato es borrador y no tiene nombre, EL SISTEMA lo muestra en la vista de desarrollo local como "(Sin nombre)", con la etiqueta "Borrador", al final del listado.
- RF-31: CUANDO un plato deja de ser borrador, EL SISTEMA le aplica todas las comprobaciones de RF-22 y RF-23.

## Requisitos no funcionales
- RNF-1: La interfaz está en español.
- RNF-2: El listado y la ficha se leen sin desplazamiento horizontal en una pantalla de 375 px de ancho.
- RNF-3: Toda imagen tiene texto alternativo: la foto de un plato usa el nombre del plato y la imagen genérica usa "Plato sin foto".
- RNF-4: Añadir o editar un plato, incluida su foto, no requiere tocar nada más que los datos y la foto de ese plato.
- RNF-5: Que las fotos sean propias es una regla del autor, que la comprueba a mano antes de publicar un plato; el sistema no puede verificarlo.

## Casos límite
- Plato publicado sin pasos, sin ingredientes o sin nombre: la web no se genera; el mensaje indica el plato (por su identificador si no tiene nombre) y el campo (RF-22, RF-24).
- Varios platos con errores a la vez: un único mensaje con todos los errores (RF-25).
- Plato publicado inválido mientras el autor trabaja en local: la vista local tampoco se genera y muestra el mismo mensaje (RF-22).
- Nombre, descripción, nombre de ingrediente, título de grupo o paso formados solo por espacios: cuentan como vacíos (RF-22).
- Restaurante de inspiración o nota formados solo por espacios: se tratan como no indicados (RF-5).
- Raciones 0, 13, negativas o decimales (p. ej. 2,5): no válidas (RF-22).
- Tiempo total 0, negativo o decimal: no válido (RF-22).
- Descripción corta de más de 160 caracteres: no válida (RF-22).
- Dificultad distinta de "fácil", "media" o "difícil": no válida (RF-22).
- Ingrediente con 0 g o gramos negativos: no válido. Ingrediente sin gramos que no es "al gusto": no válido. Ingrediente "al gusto" con gramos: no válido (RF-22).
- Ingrediente con 12,5 g: se muestra "12,5 g". Con 60 g: "60 g". Con 7,25 g: "7,3 g" (RF-9).
- Plato con algunos ingredientes en grupos y otros sueltos: no válido (RF-22).
- Grupo sin título, o con título y sin ingredientes: no válido; el mensaje indica el plato y el grupo (RF-22).
- Foto indicada como enlace a otra web, o que no existe en el proyecto: no válida (RF-3, RF-4, RF-22).
- Plato sin restaurante de inspiración: la ficha y la tarjeta se muestran sin ese dato y sin hueco vacío.
- Plato sin foto: imagen genérica con texto alternativo "Plato sin foto" en la ficha y en el listado (RF-16, RNF-3).
- Dos platos publicados con nombres que solo se diferencian en mayúsculas o tildes (p. ej. "Pollo teriyaki" y "pollo teriyáki"): mismo nombre, la web no se genera (RF-23).
- "Pina" y "Piña": nombres distintos; en el listado "Pina" va antes que "Piña" y "Piña" va después de cualquier nombre que empiece por "Pin…" (RF-20).
- Dirección de un plato inexistente o que es un borrador en la web publicada: página "Plato no encontrado" con enlace al listado (RF-17).
- Todos los platos son borradores: la web publicada muestra "Aún no hay platos" (RF-21, RF-27).
- El autor genera en su equipo la versión pública: no incluye borradores (RF-27).
- Borrador sin pasos o sin foto: la web se genera igualmente; en local se ve con la etiqueta "Borrador" (RF-28, RF-29).
- Borrador con un dato presente pero inválido (p. ej. raciones = 20): se tolera como si faltara; en local no se muestra ese dato (RF-29).
- Borrador sin nombre: en local aparece como "(Sin nombre)" con la etiqueta "Borrador", al final del listado (RF-30).
- Borrador con el mismo nombre que un plato publicado o que otro borrador: no impide generar la web; se comprueba al publicarlo (RF-29, RF-31).
- Un borrador incompleto pasa a publicado: la web no se genera hasta que se complete (RF-31).

## Fuera de alcance
- Selector de raciones que recalcula los gramos (idea aparcada, irá en una spec propia después de la 002).
- Macros y valores nutricionales (spec 002).
- Vídeos de creadores (specs 003 y 004).
- Búsqueda y filtros del listado, incluido filtrar o buscar platos por ingredientes (el usuario lo quiere más adelante).
- Fotos por paso y grupos de pasos.
- Comparativa "original vs. sana".
- Comprobación automática de que las fotos son propias (RNF-5).

## Criterios de finalización
- Todos los RF tienen al menos una prueba o una comprobación manual que los verifica, en verde.
- Con al menos 3 platos publicados de ejemplo (uno con grupos de ingredientes, uno sin foto y uno con un ingrediente "al gusto" y gramos con decimales), el listado y las fichas se ven correctamente, incluida la vista de 375 px.
- Con un borrador de ejemplo: no aparece en la web publicada (tampoco cuando se genera en el equipo del autor) y sí aparece en local con la etiqueta "Borrador".
- Con dos platos publicados inválidos de ejemplo, la web no se genera y un único mensaje indica todos los platos y campos que fallan.
- La dirección de un plato inexistente muestra "Plato no encontrado" con enlace al listado.

## Dudas abiertas
Ninguna.
