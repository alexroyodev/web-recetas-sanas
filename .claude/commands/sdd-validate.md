---
description: SDD · Valida la spec RF por RF (tests + Chrome DevTools)
argument-hint: <NNN-nombre>
---
Valida specs/$1/. Si existe el subagente reviewer, delégale la validación.

Recorre specs/$1/spec.md requisito por requisito. Para cada RF indica qué test
lo cubre y el resultado de ejecutarlo con `npm test`.

Los RF de interfaz que no se puedan testear con Vitest, verifícalos con
el MCP de Chrome DevTools (incluida la vista móvil de 375 px).

Si algún RF no está cubierto o falla, dilo claramente. NO arregles nada todavía.
Después comprueba los criterios de finalización y dame un veredicto:
¿la spec está cumplida? Si lo está, cambia su estado a "implementada" y actualiza MEMORY.md.
