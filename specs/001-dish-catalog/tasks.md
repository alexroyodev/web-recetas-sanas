# Tareas 001 — Catálogo de platos (ficha y listado)

Plan: `specs/001-dish-catalog/plan.md`. Una tarea cada vez: tests primero (en rojo), luego el código, `npm test` y `npm run check` en verde, marcar la tarea y parar. Los puntos [VERIFICAR] del plan se comprueban con la documentación al llegar a la tarea correspondiente.

- [x] **T1. Texto y nombres: `normalizeText`, `nameKey` y `compareDishNames` en `src/lib/text.ts`.** RF-5, RF-20, RF-23
  - Hecho cuando: `text.test.ts` cubre los casos del plan (vacío y solo espacios → ausente; "Pollo teriyaki" = "pollo teriyáki"; "Pina" ≠ "Piña"; orden "Pina" < "Pinza" < "Piña" < "Pizza" y "avena" < "Ávila" < "avión"), y `npm test` y `npm run check` están en verde.

- [x] **T2. Formato de cantidades: `formatGrams` y `formatIngredientLine` en `src/lib/format.ts`.** RF-8, RF-9
  - Hecho cuando: `format.test.ts` pasa con 60 → "60 g", 12.5 → "12,5 g", 7.25 → "7,3 g", 1.45 → "1,5 g", 2.04 → "2 g", 0.05 → "0,1 g" y las cuatro variantes de línea ("Huevo — 60 g", "Huevo — 60 g (1 huevo grande)", "Sal — al gusto", "Sal — al gusto (1 pizca)"), y `npm test` y `npm run check` están en verde.

- [x] **T3. Esquema estricto, parte 1: datos generales, foto y pasos en `src/lib/dish-schema.ts`.** RF-1, RF-2, RF-3, RF-5, RF-13, RF-22
  - Hecho cuando: [VERIFICAR] la API de errores de `astro/zod`; `dish-schema.test.ts` rechaza, con el campo correcto, raciones 0/13/2,5, tiempo 0/decimal, descripción vacía o de 161 caracteres, dificultad inválida, nombre con solo espacios, foto con forma de enlace y paso vacío; acepta un plato válido con textos recortados; tests en verde.

- [x] **T4. Esquema estricto, parte 2: ingredientes y grupos.** RF-6, RF-7, RF-10, RF-22
  - Hecho cuando: los tests rechazan un ingrediente sin nombre, con 0 g o gramos negativos, sin gramos ni "al gusto", o "al gusto" con gramos; también la mezcla de sueltos y grupos, el grupo sin título y el grupo sin ingredientes. Aceptan gramos con decimales, nota opcional, lista única y lista de grupos. Tests en verde.

- [x] **T5. Validación del catálogo: `validateCatalog` (publicados) y `formatValidationErrors` en `src/lib/catalog.ts`, con `src/lib/test-fixtures.ts`.** RF-4, RF-22, RF-23, RF-24, RF-25
  - Hecho cuando: `catalog.test.ts` demuestra que varios platos inválidos devuelven todos sus errores en una sola llamada y en un único texto; que un plato sin nombre se identifica por su id; que una foto inexistente da error; que dos publicados con nombres iguales salvo mayúsculas y tildes dan error, y "Pina"/"Piña" no; que `draft` no booleano da error. Tests en verde.

- [x] **T6. Borradores: rama de borrador en `validateCatalog`, `toDraftView` y `selectVisibleDishes`.** RF-20, RF-21, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31
  - Hecho cuando: los tests demuestran que un borrador sin pasos, sin foto o con raciones = 20 no genera errores y deja esos campos `undefined`; que un borrador duplicado con un publicado no da error; que el mismo plato con `draft: false` sí da errores; que `selectVisibleDishes` sin borradores solo devuelve publicados y con borradores los ordena todos por nombre, con "(Sin nombre)" al final; y que una lista vacía da lista vacía. Tests en verde.

- [x] **T7. Integración con Astro: colección laxa en `src/content.config.ts`, puente `src/data/catalog.ts`, carpeta de fotos y contenido de ejemplo aprobado.** RF-4, RF-22, RF-25, RF-27, RF-28, RNF-4
  - Hecho cuando: [VERIFICAR] la API de Content Collections, el YAML y `import.meta.glob`; existen los 3 platos publicados de ejemplo y 1 borrador (según la decisión aprobada del plan, sección 9); `npm run build` termina en verde; al añadir temporalmente dos YAML inválidos, `npm run build` falla con un único mensaje que lista ambos platos y sus campos (después se borran); `npm test` y `npm run check` en verde.

- [x] **T8. Layout, imagen genérica, `DishPhoto`, `DraftBadge`, `DishCard` y página de listado; se elimina la plantilla de inicio.** RF-16, RF-18, RF-19, RF-20, RF-21, RF-28, RF-30, RNF-1, RNF-2, RNF-3
  - Hecho cuando: `Welcome.astro`, `astro.svg` y `background.svg` ya no existen; `<html lang="es">`; con Chrome DevTools, el listado en `npm run dev` muestra las tarjetas ordenadas, la imagen genérica con alt "Plato sin foto", el borrador con "Borrador" y ningún hueco por el restaurante ausente; sin desplazamiento horizontal a 375 px; `npm run check` en verde.

- [x] **T9. Ficha del plato: `src/pages/platos/[id].astro` e `IngredientList`.** RF-8, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-28
  - Hecho cuando: con Chrome DevTools (escritorio y 375 px) las fichas de ejemplo muestran todos los datos de RF-14; "Para N raciones" con las cantidades sin recalcular; ingredientes agrupados con título y en lista única, con el formato de RF-8 (p. ej. "12,5 g"); pasos numerados; la ficha del borrador en dev con "Borrador" y sin los campos inválidos. Sin desplazamiento horizontal. `npm run check` en verde.

- [x] **T10. Página 404 y verificación final de la spec.** RF-17, RF-27, RF-28, RNF-2
  - Hecho cuando: `src/pages/404.astro` muestra "Plato no encontrado" con enlace al listado; tras `npm run build` + `npm run preview`, el borrador no aparece en el listado ni en `dist/`, y su dirección y una inexistente muestran la 404; en `npm run dev` un plato publicado inválido temporal muestra el mensaje de error completo (luego se borra); los criterios de finalización de la spec están comprobados; `npm test`, `npm run check` y `npm run build` en verde.

- [x] **Correcciones de validación (vuelta 1).** RF-25, RNF-1, plan decisión 6
  - Hecho: los errores cruzados de un ingrediente ("al gusto" con gramos, sin gramos ni "al gusto") y de un grupo (sin ingredientes) salen aunque otro campo de la misma entrada falle; una lista mezclada da el error de mezcla y además los de cada entrada; mensajes en español para una entrada que no es objeto (ingrediente o grupo) y para un plato que no es objeto; la colección solo carga `*.yaml`. Tests nuevos en `dish-schema.test.ts`; `npm test`, `npm run check` y `npm run build` en verde.

- [x] **Correcciones de validación (vuelta 2).** RF-1, RF-3, RF-4, RF-5, RF-22, RF-25, RF-29, RNF-1
  - Hecho: la colección acepta cualquier contenido (`z.unknown()`), así que un YAML vacío, con solo un texto o con una lista ya no corta el build con un error de Astro en inglés: `validateCatalog` lo informa en español como error del plato (por su id) junto con los de los demás platos; sin `draft: true` que leer, cuenta como publicado. `photo` e `inspiredBy` con un valor que no es texto (número, lista, objeto, booleano) dan error de ese campo; `null`, ausente, `""` y "   " siguen siendo no indicados, y en borradores se descartan sin error. `note` sin cambios. Tests nuevos en `catalog.test.ts` y `dish-schema.test.ts`; `npm test`, `npm run check` y `npm run build` en verde (build con YAML vacío + otros inválidos temporales: un único mensaje con todos).
