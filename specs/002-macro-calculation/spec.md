# Spec 002 — Macros por ración

Estado: implementada

## Contexto y objetivo
La ficha de cada plato (spec 001) muestra ingredientes en gramos, pasos y raciones, pero no dice qué aporta el plato. Esta spec añade los valores nutricionales por ración (kcal, proteínas, hidratos de carbono y grasas), calculados a partir de los ingredientes y de una tabla nutricional propia del proyecto en la que cada alimento cita su fuente (BEDCA o USDA). El objetivo es que el visitante sepa qué come al cocinar un plato, con cifras reproducibles y honestas: son estimaciones, nunca valores inventados ni puestos "a ojo" (constitución, principio 5).

Esta spec cambia el esquema de los platos, y el usuario lo aprueba: cada ingrediente puede indicar el alimento de la tabla al que corresponde, y una clave desconocida en un ingrediente de un plato publicado pasa a ser un error (RF-11). También modifica los mensajes de error de la spec 001: un ingrediente sin nombre se nombra "(sin nombre, n.º N)" en todos los mensajes de error de platos publicados, también en los que vienen de la spec 001 (RF-13).

Historial: cambio menor tras la validación (2026-11-26), decidido por el usuario. En un borrador, un valor de "al gusto" que no es válido también lleva a "Macros incompletas" (RF-27).

## Usuarios
- **Visitante**: persona que cocina un plato y quiere saber sus macros por ración.
- **Autor**: el dueño del proyecto, que revisa la tabla nutricional y enlaza cada ingrediente de sus platos con un alimento de esa tabla.

## Historias de usuario
- HU-1. Como visitante, quiero ver en la ficha de un plato las kcal, las proteínas, los hidratos de carbono y las grasas por ración para decidir si me encaja en mi dieta.
- HU-2. Como visitante, quiero saber que las macros son una estimación y de qué fuentes salen para fiarme de ellas en su justa medida.
- HU-3. Como autor, quiero enlazar cada ingrediente con un alimento de la tabla nutricional para que las macros se calculen solas y no tener que hacer cuentas a mano.
- HU-4. Como autor, quiero que la web no se genere si un plato publicado tiene un ingrediente sin alimento válido o si un alimento de la tabla tiene datos incoherentes, y que se me digan todos los errores de una vez, para no publicar macros falsas.
- HU-5. Como autor, quiero ver en local qué le falta a un borrador para tener macros, para completarlo antes de publicarlo.

## Definiciones
- **Tabla nutricional**: una única lista de alimentos que se guarda dentro del proyecto. La posición de un alimento es su número de orden en esa lista, contando desde 1. Es la única fuente de valores nutricionales; el sistema no consulta ningún servicio externo.
- **Alimento**: entrada de la tabla nutricional con un identificador, un nombre, su fuente y sus valores nutricionales por 100 g.
- **Identificador de alimento**: texto formado solo por letras minúsculas sin tilde (a-z), números y guiones (p. ej. "salmon-crudo"). Tanto en la tabla como en los ingredientes se quitan primero los espacios del principio y del final; después se comprueba el formato (en la tabla), se buscan repetidos y se compara de forma exacta. Los guiones pueden ir en cualquier posición. Un identificador escrito en un ingrediente que no cumple este formato no se trata como error de formato: simplemente no existe en la tabla (RF-9).
- **Fuente de un alimento**: base de datos de origen ("BEDCA" o "USDA") y la referencia del alimento en ella (p. ej. su código), con la que cualquiera puede buscar el valor.
- **Forma del alimento en la receta**: el alimento tal como entra en la receta. Lo que se cocina en la receta se pesa en crudo (gramos en crudo, spec 001). Lo que entra ya procesado o cocinado (pan, jamón cocido, arroz ya cocido, conservas…) se pesa tal como se usa. En las conservas se pesa escurrido, salvo que la receta use también el líquido.
- **Parte comestible**: lo que se come de un alimento, sin piel, hueso, espinas, cáscara ni otros desperdicios (p. ej. aguacate sin piel ni hueso).
- **Valores por 100 g**: kcal, proteínas, hidratos de carbono totales y grasas (y alcohol, si el alimento lo tiene) que aportan 100 g de la parte comestible del alimento, en la misma forma en que entra en la receta. Proteínas, hidratos de carbono, grasas y alcohol, en gramos.
- **Hidratos de carbono totales**: hidratos de carbono con la fibra incluida. De USDA se toma tal cual el valor "Carbohydrate, by difference"; de BEDCA, la suma de hidratos de carbono disponibles y fibra. La fibra no se guarda aparte. En toda la spec, "hidratos de carbono" significa hidratos de carbono totales.
- **Kcal calculadas**: 4 · proteínas + 4 · hidratos de carbono + 9 · grasas + 7 · alcohol, con los valores en gramos.
- **Ingrediente que cuenta**: ingrediente que no está marcado como "al gusto". Debe tener gramos válidos y un alimento que exista para poder calcular. Un ingrediente marcado como "al gusto" no cuenta nunca en el cálculo. Si además tiene gramos, es un dato no válido (spec 001, RF-22); en un borrador entra en "Macros incompletas" (RF-27).
- **Alimento indicado**: valor que el ingrediente da como su alimento. Un texto vacío (spec 001) cuenta como no indicado ("sin alimento"). Cualquier valor que no es texto (número, lista, conjunto de datos, verdadero/falso…) cuenta como indicado pero inexistente (p. ej. el número 123 da "alimento no encontrado: 123").
- **Macros del plato**: suma, para todos los ingredientes que cuentan, de gramos del ingrediente × valores por 100 g de su alimento / 100.
- **Macros por ración**: macros del plato divididas entre las raciones con las que se escribió la receta.
- **Plato publicado**, **borrador**, **web publicada**, **vista de desarrollo local**, **gramos en crudo**, **ingrediente "al gusto"**, **texto vacío**, **grupo de ingredientes**: como en la spec 001.

## Requisitos funcionales

### Tabla nutricional
- RF-1: EL SISTEMA guarda cada alimento de la tabla con: identificador (obligatorio, con el formato de la definición y único en la tabla), nombre (obligatorio, no vacío), fuente (obligatoria: base "BEDCA" o "USDA" y referencia no vacía) y valores por 100 g: kcal, proteínas, hidratos de carbono totales y grasas (obligatorios, números mayores o iguales que 0 que admiten decimales) y alcohol (opcional, número mayor o igual que 0; si no se indica, vale 0).
- RF-2: SI un alimento de la tabla tiene algún dato no válido, ENTONCES EL SISTEMA no genera la web (ni la publicada ni la vista de desarrollo local) y muestra un mensaje que indica el alimento y el campo que falla. Son datos no válidos:
  - Incumplir RF-1.
  - Tener una clave que no es ninguno de los datos de un alimento (identificador, nombre, fuente con su base y su referencia, kcal, proteínas, hidratos de carbono, grasas, alcohol). El mensaje indica el alimento (o su posición, RF-3) y la clave desconocida.
  - Que proteínas + hidratos de carbono + grasas + alcohol sumen más de 100 g por 100 g.
  - Que la diferencia, en valor absoluto, entre la kcal de la tabla y las kcal calculadas del alimento sea estrictamente mayor que el margen, que es el mayor de estos dos valores: 10 % de la kcal de la tabla o 10 kcal. El mensaje indica ambas cifras de kcal.
- RF-3: SI un alimento de la tabla no tiene identificador, ENTONCES EL SISTEMA lo nombra en el mensaje de error por su posición en la tabla (p. ej. "alimento n.º 4 de la tabla").
- RF-4: SI dos alimentos de la tabla tienen el mismo identificador, ENTONCES EL SISTEMA no genera la web y muestra un mensaje con el identificador repetido.
- RF-5: EL SISTEMA comprueba todos los alimentos de la tabla (RF-1 a RF-4), aunque ningún plato publicado los use y aunque solo los use un borrador.
- RF-6: SI la tabla no existe, es una lista vacía o es un archivo completamente vacío, ENTONCES EL SISTEMA genera la web igualmente, siempre que ningún ingrediente la necesite (RF-9).
- RF-7: SI la tabla existe pero no se puede leer, o tiene contenido que no es una lista de alimentos, ENTONCES EL SISTEMA no genera la web y muestra un mensaje que lo indica.

### Ingredientes (cambio del esquema de platos)
- RF-8: EL SISTEMA permite indicar en cada ingrediente de un plato, de forma opcional, el identificador del alimento de la tabla al que corresponde.
- RF-9: SI un ingrediente que cuenta de un plato publicado no indica alimento, o indica un identificador que no existe en la tabla, ENTONCES EL SISTEMA no genera la web y muestra un mensaje que indica el plato, el ingrediente y el problema ("sin alimento" o "alimento no encontrado: <identificador>").
- RF-10: SI un ingrediente "al gusto" de un plato publicado indica un identificador que no existe en la tabla, ENTONCES EL SISTEMA no genera la web y muestra el mensaje de RF-9 ("alimento no encontrado: <identificador>"). Indicar alimento en un ingrediente "al gusto" sigue siendo opcional.
- RF-11: SI un ingrediente de un plato publicado tiene una clave que no es ninguno de los datos de un ingrediente (nombre, gramos, "al gusto", nota, alimento), ENTONCES EL SISTEMA no genera la web y muestra un mensaje que indica el plato, el ingrediente y la clave desconocida.
- RF-12: CUANDO hay varios errores (en la tabla, en uno o en varios platos, incluso varios en un mismo ingrediente y procedan de la spec 001 o de esta), EL SISTEMA los muestra todos en un único mensaje, sin detenerse en el primero.
- RF-13: CUANDO un ingrediente de un plato publicado con algún error (de la spec 001 o de esta) no tiene nombre o no es un ingrediente con datos, EL SISTEMA lo nombra en el mensaje "(sin nombre, n.º N)", como en RF-27.

### Cálculo
- RF-14: EL SISTEMA calcula las macros del plato y las macros por ración a partir de los gramos de cada ingrediente que cuenta y de los valores por 100 g de su alimento, sin redondear ningún valor intermedio.
- RF-15: EL SISTEMA no incluye en el cálculo los ingredientes "al gusto", aunque indiquen alimento.
- RF-16: EL SISTEMA obtiene las kcal por ración como kcal calculadas a partir de las proteínas, los hidratos de carbono, las grasas y el alcohol por ración, nunca a partir de la kcal de la tabla. El alcohol cuenta en las kcal aunque no se muestre.
- RF-17: EL SISTEMA calcula las macros siempre con las raciones y las cantidades con las que se escribió la receta (spec 001, RF-15).
- RF-18: EL SISTEMA toma los gramos de cada ingrediente y los valores por 100 g de su alimento como referidos a la parte comestible y a la forma del alimento en la receta, sin aplicar ningún factor de corrección.

### Ficha del plato
- RF-19: EL SISTEMA muestra en la ficha de cada plato, entre los ingredientes y los pasos, un bloque "Macros por ración" que contiene, en este orden: el aviso (RF-22), las cifras (RF-20) o el texto de "Macros incompletas" (RF-26, solo en borradores) y la sección "Fuentes" (RF-23, solo cuando hay cifras). Las macros no aparecen en el listado ni se muestran para el plato entero.
- RF-20: EL SISTEMA muestra las cifras con estos rótulos y en este orden: "Kcal", "Proteínas", "Hidratos de carbono", "Grasas". Cada rótulo va junto a su valor: las kcal como número sin unidad (p. ej. "Kcal" junto a "412") y las demás en gramos con " g" (p. ej. "Proteínas" junto a "22,5 g").
- RF-21: EL SISTEMA muestra las kcal redondeadas a número entero (p. ej. 411,5 → "412"; 0,4 → "0") y las proteínas, los hidratos de carbono y las grasas en gramos con el formato de la spec 001, RF-9 (p. ej. 22,45 → "22,5 g"; 30 → "30 g"; 0,04 → "0 g"). Se redondea el resultado matemático exacto de la cuenta hecha con los datos decimales tal como están escritos (los 5 se redondean hacia arriba), de forma que la cifra mostrada coincide siempre con la de una cuenta a mano. El redondeo solo afecta a cómo se muestran.
- RF-22: EL SISTEMA muestra en el bloque el aviso fijo "Valores estimados a partir de las tablas BEDCA y USDA", siempre con el mismo texto.
- RF-23: EL SISTEMA muestra al final del bloque una sección "Fuentes", plegada por defecto, con una línea por cada alimento distinto usado en el cálculo del plato, en el orden en que aparece por primera vez entre los ingredientes que cuentan, con el formato "<nombre del alimento en la tabla> — <base> <referencia>" (p. ej. "Salmón, crudo — BEDCA 12345").
- RF-24: SI un plato no tiene ningún ingrediente que cuenta (todos son "al gusto") y, en un borrador, no le falta ningún dato ni tiene ninguno no válido según RF-26, ENTONCES EL SISTEMA no muestra el bloque de macros. En un borrador, "Macros incompletas" (RF-26) prevalece sobre esta regla.

### Borradores
- RF-25: MIENTRAS un plato es borrador y sus raciones y los datos de sus ingredientes son válidos (salvo lo que ignoran RF-27 y RF-28), EL SISTEMA muestra en la vista de desarrollo local su bloque de macros como en un plato publicado (RF-19 a RF-24).
- RF-26: MIENTRAS un plato es borrador y le falta algún dato de raciones o de ingredientes, o alguno no es válido (RF-27), EL SISTEMA muestra en la vista de desarrollo local, en lugar de las cifras y de "Fuentes", uno de estos textos y nunca macros parciales ni 0 kcal:
  - Solo fallan las raciones (faltan o no son válidas): "Macros incompletas: faltan las raciones".
  - Solo fallan ingredientes: "Macros incompletas: faltan <ingredientes>".
  - Fallan ambos: "Macros incompletas: faltan las raciones y <ingredientes>".
- RF-27: EL SISTEMA forma <ingredientes> en RF-26 así:
  - Si el plato no tiene ingredientes, o sus ingredientes no forman una lista válida (no es una lista, mezcla grupos con ingredientes sueltos, o algún grupo no tiene título o no tiene ingredientes), el texto es "los ingredientes".
  - Si no, son los nombres, en el orden de la receta y separados por ", ", de cada ingrediente que cuenta y que no tiene gramos válidos, o que no indica alimento (incluido un texto vacío), o que indica un alimento que no existe en la tabla (incluido cualquier valor que no es texto); también de cada ingrediente marcado como "al gusto" que además tiene gramos, y de cada ingrediente que indica un valor de "al gusto" distinto del único admitido por la spec 001 (verdadero), p. ej. un texto, un número o falso. Ese valor cuenta como dato no válido del ingrediente aunque tenga gramos y alimento válidos.
  - Un ingrediente sin nombre (o que no es un ingrediente con datos) se nombra "(sin nombre, n.º N)", donde N es su posición entre todos los ingredientes del plato, contando desde 1 y en el orden de la receta, también dentro de los grupos.
  - Que a un ingrediente le falte solo el nombre no impide el cálculo: no aparece en la lista si sus gramos y su alimento son válidos.
- RF-28: MIENTRAS un plato es borrador, EL SISTEMA ignora en el cálculo y en los mensajes los alimentos inexistentes de los ingredientes "al gusto" y las claves desconocidas de los ingredientes; no impiden generar la web ni aparecen en "Macros incompletas".
- RF-29: MIENTRAS un plato es borrador, los datos de ingredientes que faltan o no son válidos no impiden generar la web (spec 001, RF-29). Los errores de la tabla nutricional (RF-2 a RF-4, RF-7) sí lo impiden.

## Requisitos no funcionales
- RNF-1: La interfaz está en español.
- RNF-2: El bloque de macros, incluida la sección "Fuentes" desplegada, se lee sin desplazamiento horizontal en una pantalla de 375 px de ancho.
- RNF-3: El cálculo de las macros no depende de ningún servicio externo: con los mismos datos da siempre el mismo resultado.
- RNF-4: Añadir un alimento a la tabla no requiere tocar nada más que la tabla; enlazar un ingrediente no requiere tocar nada más que el plato.
- RNF-5: Los valores de cada alimento se copian de su fuente oficial (BEDCA o USDA) junto con su referencia. Si un alimento no está en ninguna de las dos, o a su entrada le falta alguno de los datos necesarios (kcal, proteínas, hidratos de carbono, grasas; en BEDCA, también la fibra para obtener los hidratos totales), no se añade: se para y se pregunta al autor; nunca se inventa ni se aproxima. Que los valores coincidan con la fuente y que la referencia permita encontrarlos lo revisa el autor a mano: el sistema solo comprueba que la referencia no esté vacía y la coherencia interna (RF-2).
- RNF-6: La sección "Fuentes" se puede desplegar y plegar con teclado.

## Casos límite

### Tabla nutricional
- Alimento sin fuente, con base distinta de "BEDCA" o "USDA" o con referencia vacía: no válido (RF-1, RF-2).
- Alimento con un valor negativo o sin kcal: no válido (RF-1, RF-2).
- Alimento sin alcohol indicado: cuenta como 0 g de alcohol (RF-1).
- Identificador con mayúsculas, tildes, ñ o espacios en medio (p. ej. "Salmón crudo"): no válido (RF-1, RF-2).
- Tabla que existe pero no se puede leer (p. ej. mal escrita) o que no es una lista de alimentos: la web no se genera (RF-7).
- Identificador " salmon-crudo " en la tabla: se recorta a "salmon-crudo", es válido y choca como repetido con otro "salmon-crudo" (definición de identificador, RF-4).
- Legumbre de BEDCA con 40 g de hidratos disponibles y 15 g de fibra por 100 g: se guardan 55 g de hidratos de carbono. Alimento de USDA: se guarda "Carbohydrate, by difference" tal cual (definición de hidratos de carbono totales).
- Entrada de BEDCA o USDA a la que le falta un dato necesario (p. ej. sin fibra en BEDCA): no se añade a la tabla; se para y se pregunta al autor (RNF-5).
- Alimento con una clave mal escrita en lugar de una válida: la web no se genera; el mensaje indica el alimento y la clave; si además falta el dato bien escrito, salen ambos errores en el mismo mensaje (RF-2, RF-12).
- Alimento sin identificador y con una clave desconocida: el mensaje lo nombra por su posición e indica la clave (RF-2, RF-3).
- Alimento sin identificador: el mensaje lo nombra por su posición, p. ej. "alimento n.º 4 de la tabla" (RF-3).
- Dos alimentos con el mismo identificador: la web no se genera (RF-4).
- Dos alimentos distintos con el mismo nombre e identificadores distintos: válido; en "Fuentes" se distinguen por su referencia (RF-23).
- Proteínas 30 g + hidratos de carbono 50 g + grasas 30 g por 100 g (suma 110 g): no válido; el mensaje indica el alimento (RF-2).
- Kcal de la tabla 50, calculadas 60: diferencia 10 = margen max(5, 10) = 10 → válido (no es estrictamente mayor). Calculadas 60,5: diferencia 10,5 > 10 → no válido (RF-2).
- Kcal de la tabla 400, calculadas 440: diferencia 40 = margen max(40, 10) = 40 → válido. Calculadas 441: 41 > 40 → no válido (RF-2).
- Alimento con 0 en todos sus valores (p. ej. agua): válido (diferencia 0); aporta 0 a las macros.
- Edulcorante o poliol cuyas kcal no siguen el 4/4/9 y no pasa la comprobación: la web no se genera; cómo tratarlo se decidirá con un cambio de spec (RF-2).
- Alimento de BEDCA muy rico en fibra (hidratos totales = disponibles + fibra) que no pasa la comprobación de kcal: igual que un edulcorante; la web no se genera y se decidirá con un cambio de spec (RF-2).
- Alimento con datos no válidos que ningún plato usa, o que solo usa un borrador: la web no se genera (RF-5, RF-29).
- Archivo de la tabla completamente vacío: cuenta como tabla vacía, no como error (RF-6).
- Tabla inexistente o vacía y ningún ingrediente con gramos en platos publicados (p. ej. no hay platos): la web se genera (RF-6).
- Tabla inexistente y un plato publicado con ingredientes con gramos: la web no se genera; cada ingrediente da "sin alimento" o "alimento no encontrado" (RF-6, RF-9).

### Ingredientes de platos publicados
- Ingrediente con gramos sin alimento indicado: la web no se genera; el mensaje indica plato, ingrediente y "sin alimento" (RF-9).
- Ingrediente con un identificador que no existe (p. ej. mal escrito o con mayúsculas, "Salmon-crudo"): "alimento no encontrado: Salmon-crudo" (RF-9).
- Ingrediente con " salmon-crudo " (espacios alrededor): encuentra "salmon-crudo" (definición de identificador).
- Ingrediente "al gusto" sin alimento: válido; no cuenta y no se muestra ningún aviso (RF-10, RF-15).
- Ingrediente "al gusto" con un alimento que existe: válido; no cuenta ni aparece en "Fuentes" (RF-15, RF-23).
- Ingrediente "al gusto" con un alimento que no existe: la web no se genera (RF-10).
- Ingrediente con alimento indicado como texto vacío o solo espacios: "sin alimento" (RF-9, definición de alimento indicado).
- Ingrediente con alimento indicado como el número 123: "alimento no encontrado: 123"; lo mismo con una lista o un verdadero/falso (RF-9, definición de alimento indicado).
- Ingrediente con una clave mal escrita (p. ej. la de los gramos o la del alimento con una letra de menos): la web no se genera; el mensaje indica plato, ingrediente y clave (RF-11).
- Ingrediente con los gramos bajo una clave mal escrita y sin la clave correcta: salen los dos errores en el mismo mensaje, el de la clave desconocida y el de la spec 001 (sin gramos y no es "al gusto") (RF-11, RF-12).
- Ingrediente con 0 g y sin alimento: salen los dos errores (spec 001 y "sin alimento") en el mismo mensaje (RF-12).
- Quinto ingrediente de un plato publicado sin nombre y sin alimento: el mensaje lo nombra "(sin nombre, n.º 5)" (RF-13).
- Quinto ingrediente sin nombre con un error de la spec 001 (p. ej. 0 g): también se nombra "(sin nombre, n.º 5)" (RF-13).
- Plato publicado con una clave desconocida a nivel de plato (no de ingrediente): se ignora, como en la spec 001 (fuera de alcance).

### Cálculo y ficha
- Plato de 2 raciones con 220 g de un alimento de 20 g de proteínas por 100 g: 44 g de proteínas en el plato y 22 g por ración (RF-14).
- Ingrediente con 7,25 g: se calcula con 7,25 g, no con el 7,3 g que se muestra (RF-14; spec 001, RF-9).
- Kcal por ración de 411,5: "412". Proteínas por ración de 22,45 g: "22,5 g". De 30,0 g: "30 g". De 0,04 g: "0 g". Kcal por ración de 0,4: "0" (RF-21).
- Las kcal mostradas pueden no coincidir con 4·P + 4·C + 9·G de las cifras redondeadas: se calculan con los valores sin redondear (RF-14, RF-16).
- Plato con 100 g de vino para cocinar (alcohol 10 g por 100 g, sin proteínas, hidratos ni grasas) y 2 raciones: aporta 35 kcal por ración (7 · 10 / 2) aunque no se muestre una cifra de alcohol (RF-16).
- Arroz ya cocido, pan o atún en conserva: se enlazan a la entrada de la tabla de esa forma (cocido, pan, conserva escurrida) y se pesan tal como se usan (RF-18).
- Ingrediente pesado con desperdicio (p. ej. aguacate con hueso): el sistema no lo detecta; el autor debe escribir los gramos de la parte comestible (RF-18).
- El mismo alimento en dos ingredientes (p. ej. aceite en dos grupos): una sola línea en "Fuentes", en la posición de su primera aparición (RF-23).
- Plato con todos sus ingredientes "al gusto": no se muestra el bloque de macros (RF-24).

### Borradores
- Borrador con todo válido: en local se ven sus macros con normalidad (RF-25).
- Borrador con "Pepino" sin alimento y "Edamame" con un alimento inexistente: "Macros incompletas: faltan Pepino, Edamame", sin cifras ni "Fuentes"; la web se genera (RF-26, RF-27, RF-29).
- Borrador con raciones = 20: "Macros incompletas: faltan las raciones" (RF-26).
- Borrador sin raciones y con "Pepino" sin alimento: "Macros incompletas: faltan las raciones y Pepino" (RF-26).
- Borrador sin ingredientes, o que mezcla grupos e ingredientes sueltos: "Macros incompletas: faltan los ingredientes" (RF-27).
- Borrador con un ingrediente sin gramos que no es "al gusto", o con 0 g: aparece en la lista (RF-27).
- Borrador con un ingrediente "al gusto" que además tiene gramos: aparece en la lista (RF-27).
- Borrador con "Sal" cuyo valor de "al gusto" no es válido (p. ej. el texto "sí", o falso), con o sin gramos y alimento: "Macros incompletas: faltan Sal" (RF-27).
- Borrador cuyo tercer ingrediente (contando dentro de los grupos) no tiene nombre ni alimento: "Macros incompletas: faltan (sin nombre, n.º 3)" (RF-27).
- Borrador con un ingrediente sin nombre pero con gramos y alimento válidos: no impide el cálculo (RF-25, RF-27).
- Borrador con un ingrediente "al gusto" con un alimento inexistente, o con una clave desconocida en un ingrediente: se ignora; no aparece en "Macros incompletas" (RF-28).
- Borrador con todos sus ingredientes "al gusto" y raciones válidas: no se muestra el bloque de macros (RF-24).
- Borrador con todos sus ingredientes "al gusto" y sin raciones: "Macros incompletas: faltan las raciones" (RF-24, RF-26).
- Borrador con un ingrediente con alimento vacío o con el número 123 como alimento: aparece en la lista (RF-27).
- Borrador que usa un alimento con datos no válidos en la tabla: la web no se genera (RF-29).
- Un borrador con ingredientes sin enlazar pasa a publicado: la web no se genera hasta que se enlacen (RF-9).
- Varios errores a la vez en la tabla y en varios platos: un único mensaje con todos (RF-12).

## Fuera de alcance
- Selector de raciones que reescala gramos y macros (spec propia después de esta).
- Macros del plato entero y macros en el listado.
- Mostrar o guardar aparte fibra, azúcares, sal, grasa saturada, micronutrientes y alérgenos (la fibra solo se suma a los hidratos de BEDCA para obtener los totales).
- Claves desconocidas a nivel de plato (fuera de los ingredientes): siguen ignorándose como en la spec 001 (hueco 2 del backlog, solo para el plato).
- Alimentos cuyas kcal no siguen el 4/4/9 (edulcorantes, polioles) y alimentos de BEDCA tan ricos en fibra que no pasan la comprobación de kcal: si alguno hace falta, la web no se genera y se decidirá con un cambio de spec.
- Filtros o búsqueda de platos por macros o por ingredientes.
- Comparativa "original vs. sana".
- Consultar BEDCA, USDA u otra API desde la web o al generarla: la tabla se rellena a mano.
- Pérdidas o cambios por cocción dentro de la receta (agua evaporada, aceite absorbido).
- Factor de porción comestible o pesos con desperdicio (RF-18).
- Avisar en la ficha de que los ingredientes "al gusto" no se incluyen en el cálculo (decisión del usuario).
- Comprobar automáticamente que los valores de la tabla coinciden con su fuente (RNF-5).
- Sustituir los platos provisionales por platos reales (es contenido aparte).

## Criterios de finalización
- Todos los RF tienen al menos una prueba o una comprobación manual que los verifica, en verde.
- Los 3 platos publicados provisionales tienen todos sus ingredientes que cuentan enlazados, y la tabla nutricional contiene todos los alimentos que usan, con valores copiados de BEDCA o USDA y su referencia.
- El usuario ha revisado la tabla nutricional (valores, fuente y referencia de cada alimento) antes de cerrar la spec.
- La ficha de los 3 platos muestra el bloque de macros entre ingredientes y pasos, con aviso, cifras y "Fuentes", incluida la vista de 375 px; "Fuentes" se despliega y se pliega con teclado.
- Al menos un plato se comprueba a mano (papel u hoja de cálculo): coinciden las cifras redondeadas que muestra la ficha.
- Un borrador de ejemplo con ingredientes sin enlazar muestra en local "Macros incompletas: faltan …"; otro sin raciones muestra "Macros incompletas: faltan las raciones"; en ambos casos la web se genera.
- Con un plato publicado con un ingrediente sin alimento y un alimento de la tabla con kcal incoherentes, la web no se genera y un único mensaje indica ambos errores.

## Dudas abiertas
Ninguna.
