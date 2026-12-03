# Backlog — Peca Sano

Ideas aparcadas y huecos detectados que no entran en ninguna spec todavía. Cada punto se convierte en spec (o en un cambio de una existente con `/sdd-change`) antes de implementarse.

## Ideas del usuario
- Versión "original vs. sana" del mismo plato.

## Huecos de la spec 001 (detectados en la validación, 2026-11-23)
No incumplen la spec 001; son comportamientos que la spec no define. Decidir si se cubren.
1. **`note` de ingrediente que no es texto** (p. ej. `note: 7`): se descarta sin aviso. RF-7 dice "texto libre", pero RF-22 no recoge las notas.
2. **Platos guardados como `.yml`**: se ignoran sin aviso (solo se lee `*.yaml`).
3. **Forma del identificador**: mayúsculas, espacios o ñ del nombre de archivo pasan tal cual a la URL (`/platos/Poke Ñu Grande/`). Convención actual: minúsculas y guiones.
4. **`formatGrams`**: 0,04 g se muestra "0 g" (RF-9 lo permite) y valores absurdos (1e21) dan texto roto. Valorar un máximo de gramos.
5. **Fotos `.JPG` en mayúsculas, `.avif` o `.gif`**: se informan como "no existe", que confunde; en Vercel (Linux) puede comportarse distinto que en Windows.

## Huecos de la spec 002 (detectados en la implementación, 2026-11-26)
1. **Alimentos cuya energía no sigue 4/4/9/7** (vinagres por el ácido acético, polioles, fibra en algunas entradas de BEDCA): no pasan la comprobación de kcal y necesitan una regla propia antes de usarlos con gramos. En el pollo teriyaki provisional, el vinagre de arroz pasó a "al gusto" por eso.
2. **Tabla que no es una lista**: además del error de lista salen todos los "alimento no encontrado" de los platos (muchas líneas que tapan el error real).

## Huecos y pendientes de la spec 003 (2026-11-26)
1. **T9 pendiente (verificación con 3 vídeos reales)** cuando haya platos reales. Sin verificar: YouTube con segundo clic para reproducir, autoplay de TikTok, reel de Instagram con `/p/<id>/embed/` y su desplazamiento dentro del marco, y los enlaces "Ver en" a vídeos y perfiles reales.
2. **Instagram `/p/<id>/embed/` no está documentado** para usarse solo: puede cambiar o dejar de funcionar sin aviso.
3. **Si la dirección del vídeo no es válida, el perfil del creador no se comprueba**: se podría avisar al menos de que no empieza por `https://`.

## Pendiente de verificar en navegador (spec 001)
El resto se verificó con Chrome DevTools el 2026-11-23.
- Primera foto real cuando haya una propia: ficha y tarjeta con `<Image>` y alt = nombre del plato (RNF-3).
