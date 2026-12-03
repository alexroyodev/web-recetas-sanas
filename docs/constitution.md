# Constitución — Peca Sano

Principios innegociables. Toda spec, plan y tarea debe cumplirlos.

1. **La spec manda**: nada se implementa si no está en la spec activa. Si falta una decisión, se para y se pregunta.
2. **Simplicidad**: web estática (Astro). Cada dependencia o servicio externo nuevo se justifica en el plan y se aprueba.
3. **Lógica separada de interfaz**: cálculos (macros, raciones, filtros) en funciones puras de `src/lib/`, sin DOM, red ni lectura de archivos.
4. **Tests como puerta**: toda la lógica se prueba con Vitest antes de escribirla. Prohibido avanzar con tests en rojo.
5. **Datos nutricionales honestos**: cada valor sale de una fuente citada; nunca se inventa ni se estima "a ojo".
6. **Contenido de terceros**: vídeos solo por embed oficial, con crédito al creador y aprobación manual; fotos propias o generadas con IA (nunca de terceros ni de restaurantes).
7. **Idioma**: código en inglés; interfaz, specs y documentación en español.
