# Spec 011 — Panel de administración y editor completo de recetas

Estado: implementada

## Contexto y objetivo
El autor quiere gestionar y editar sus recetas directamente desde el panel privado `/moderar` sin tener que tocar código ni hacer commits para cada cambio: editar título, descripción, restaurante, tiempo, dificultad, raciones, temáticas, ingredientes (enlazados obligatoriamente a los alimentos verificados de `foods.yaml`), pasos y vídeos (añadir, quitar y reordenar), y publicar los cambios en Vercel desde el propio panel.

## Requisitos funcionales
- RF-1: EL SISTEMA organiza `/moderar` en un panel de administración con 3 pestañas claras bajo la misma autenticación Basic Auth y protección CSRF: **Vídeos propuestos**, **Recetas propuestas** y **Gestionar recetas**, más un botón manual **"Publicar cambios en Vercel"** (Deploy Hook).
- RF-2: EN la pestaña **Gestionar recetas**, EL SISTEMA lista todos los platos publicados mostrando nombre, temáticas, número de vídeos (`N / 3`), indicador si tiene edición guardada en el panel y enlace **"Editar"** a `/moderar/editar/<id>`.
- RF-3: EN `/moderar/editar/<id>` (protegida con la misma Basic Auth, CSRF, `no-store` y `noindex`), EL SISTEMA permite editar todos los campos del plato:
  - Datos generales: nombre, descripción, restaurante de inspiración (opcional), tiempo total (min), dificultad, raciones (1–12) y temáticas (lista cerrada de 8).
  - Ingredientes: añadir, editar y quitar filas; cada ingrediente en gramos debe seleccionar un alimento existente de `foods.yaml` (desplegable ordenado alfabéticamente en español); los ingredientes `"al gusto"` no requieren gramos ni alimento.
  - Pasos de preparación (lista ordenada).
  - Vídeos (0 a 3): añadir vídeo (YouTube, TikTok o Instagram + creador + perfil opcional), quitar y reordenar (subir/bajar).
- RF-4: CUANDO el autor guarda cambios en `/moderar/editar/<id>`, EL SISTEMA valida el plato completo contra las mismas reglas del catálogo (specs `001`–`006` y `foods.yaml`); si hay errores, no guarda nada y los muestra todos en español conservando lo escrito. Si es válido, guarda el override del plato (preservando la foto del YAML) y opcionalmente dispara el Deploy Hook de Vercel.
- RF-5: EL SISTEMA permite restablecer un plato editado a su archivo YAML original en un clic (eliminando su override).

## Requisitos no funcionales
- RNF-1: Cero dependencias nuevas, cero servicios nuevos, cero cookies, y ninguna receta con macros o alimentos no verificados en `foods.yaml` puede guardarse.
- RNF-2: Lógica pura en `src/lib/admin-dish.ts` con tests Vitest (TDD).

## Dudas abiertas
Ninguna.
