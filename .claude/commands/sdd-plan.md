---
description: SDD · Genera el plan técnico de una spec aprobada
argument-hint: <NNN-nombre>
---
Lee docs/constitution.md, CLAUDE.md y specs/$1/spec.md. Usa la skill sdd.
NO escribas código.

Genera specs/$1/plan.md con: archivos que se crean o modifican y la
responsabilidad de cada uno, esquemas de datos (Zod), funciones puras de
src/lib/, algoritmo en pseudocódigo, páginas y componentes de la interfaz,
decisiones técnicas justificadas (con su alternativa descartada) y estrategia
de tests con Vitest.

Todo debe respetar la constitución y cubrir todos los RF. Marca qué RF cubre
cada parte. Si la spec no está aprobada o tiene dudas abiertas, para y avísame.
Si el plan necesita una dependencia o servicio nuevo, señálalo para que lo apruebe.
