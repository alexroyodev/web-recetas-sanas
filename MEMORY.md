# MEMORY.md — Peca Sano
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Astro 7 en la raíz, Vitest (`npm test`) y `npx astro check` en verde. Commits: los hace el usuario. Constitución aprobada (2026-11-23).
- 001-dish-catalog, 002-macro-calculation (foods.yaml, 50 alimentos BEDCA/USDA) y 003-creator-videos: IMPLEMENTADAS y VALIDADAS. Contenido: 11 platos publicados cubriendo las 8 temáticas (11/11 con foto editorial IA en src/assets/dishes/; 10 vídeos reales de YouTube + 1 vídeo real de TikTok en Pizza Burger; 1 borrador de prueba en dev). Dominio en producción: https://pecasano.es. PENDIENTE T9 de la 003: verificar vídeo real de Instagram.
- 004-privacy y 005-creator-submissions: IMPLEMENTADAS, VALIDADAS y DESPLEGADAS en producción (Vercel + Supabase, 2026-12-02, 628 tests en verde). Textos legales aprobados por el usuario (siguen las marcas "(Pendiente de revisión profesional)" hasta validación profesional).
- 006-dish-filters: IMPLEMENTADA y verificada (2026-12-02, 681 tests, astro check y build en verde). Campo opcional `tags` (7 temáticas cerradas), macros exactas `per100g` y filtros en `/` (texto, temáticas O, incluir O, excluir NINGUNO con nota de alérgenos, 4 límites por 100 g exactos, sincronización URL sin cookies/almacenamiento, respaldo `<noscript>`).
- 007-servings-selector: IMPLEMENTADA y verificada (2026-12-02, 701 tests, astro check y build en verde). Selector `−`/`+` (1–12) y "Restablecer" en ficha, reescalado exacto BigInt de ingredientes con gramos, total de macros para N raciones (oculto en 1), URL `?raciones=N` sin cookies/storage y respaldo estático sin JS.
- 008-cooking-comfort: IMPLEMENTADA y verificada (2026-12-02, 708 tests, astro check y build en verde). Ordenar catálogo (`az`, `kcal-asc`, `protein-desc`, `time-asc` + `?orden=`), tachado en memoria de ingredientes y pasos con "Desmarcar todo" compatible con selector de raciones, y botón "Imprimir receta" + `@media print` limpio.
- 009-recipe-seo: IMPLEMENTADA y verificada (2026-12-03, 728 tests, astro check y build en verde). `SITE_URL` con respaldo automático a `VERCEL_PROJECT_PRODUCTION_URL`, `canonical`, Open Graph, Twitter Card, `JSON-LD Recipe` en fichas publicadas, `noindex` en 404/borradores/privadas, `/sitemap.xml` y `/robots.txt` estáticos.
- 010-recipe-submissions: IMPLEMENTADA y verificada (2026-12-03, 767 tests, astro check y build en verde). Enlace "Proponer receta" en cabecera → `/proponer-receta` (con/sin JS, anti-spam compartido) + sección "Recetas propuestas pendientes" con borrador YAML en `/moderar`. PENDIENTE usuario: ejecutar `src/data/recipe-submissions-migration.sql` en Supabase.
- 011-admin-dish-editor: IMPLEMENTADA y verificada (2026-12-03, 775 tests, astro check y build en verde). Panel admin con 3 pestañas en `/moderar` + botón manual "Publicar cambios en Vercel" + editor completo `/moderar/editar/[id]` (datos generales, ingredientes enlazados a `foods.yaml`, pasos, vídeos 0–3 con subir/bajar/quitar, guardar+publicar y restablecer). PENDIENTE usuario: ejecutar `src/data/admin-dish-migration.sql` en Supabase.
- 012-newsletter-and-affiliates: IMPLEMENTADA y verificada (2026-12-09, 823 tests, astro check y build en verde). Caja de newsletter en `/` → `/suscribirse` (JSON + sin JS, honeypot + rate-limit compartido, tabla `newsletter_subscribers`), 4ª pestaña `Suscriptores` + exportación CSV en `/moderar`, y campo opcional `recommended` (0–6 enlaces de afiliado `rel="sponsored"`) en fichas + editor `/moderar/editar/[id]`. PENDIENTE usuario: ejecutar `src/data/newsletter-migration.sql` en Supabase.
- Arquitectura: lógica pura en src/lib/ (text, format, exact, dish-schema, nutrition-table, nutrition, catalog, video-url, videos, legal, submissions, newsletter, recommended); @astrojs/vercel con output 'static' + `prerender = false` solo en /enviar-video, /proponer-receta, /suscribirse y /moderar*; SupabaseSubmissionsStore (o LocalFileSubmissionsStore en dev); Deploy Hook de Vercel al aprobar.
- Astro 7: loader `glob` desde `astro/loaders`; id = nombre del archivo vía `generateId`. Con un build fallido en Windows puede salir `Assertion failed ... UV_HANDLE_CLOSING`: es ruido, el error real va antes.

## Decisiones (y por qué)
- Web estática con Astro y platos como archivos en el repo: contenido que cambia poco, SEO, hosting gratis, sin base de datos.
- Macros desde una tabla nutricional local: reproducibles y sin depender de una API en cada build.
- Hidratos TOTALES (con fibra): es lo que da USDA; en BEDCA se suman disponibles + fibra, para que ambas fuentes sean comparables.
- BEDCA preferente; USDA si el alimento no está, le falta un dato o no pasa la comprobación de kcal. Kcal de BEDCA = cifra de su web (0,24 · kJ redondeado).
- Aritmética con fracciones BigInt (src/lib/exact.ts): redondeo exacto al mostrar, sin errores de coma flotante.
- Vídeos: iframe oficial creado por nosotros (youtube-nocookie, tiktok.com/player/v1, instagram /p/<id>/embed/; el de Instagram, no documentado para uso suelto: decisión del usuario). Sin autoplay en YouTube (no suma visitas). Alto mínimo 200 px.
- Consentimiento por clic en cada vídeo, sin banner: la web no tiene cookies propias y nada pide a terceros antes del clic. Sin JS queda el enlace "Ver en <plataforma>". Nada se guarda en el navegador.
- Datos del titular por variables de entorno: para no dejarlos en el historial de git.
- Modo de verificación local ALLOW_DRAFT_LEGAL=1 (solo "1"); falla si VERCEL=1, para que nunca se publique un borrador.

## Aprendizajes y errores a evitar
- `create-astro` sin nombre crea una subcarpeta aleatoria: el proyecto debe vivir en la raíz.
- `astro/zod` = Zod v4: errores en `error.issues[]`; mensajes propios con `{ error }`. `refine`/`superRefine` se saltan si ya hay errores: usar `{ when }`. Sin `z.union` en ingredientes. `z.unknown()` dentro de un objeto exige la clave: usar `.optional()`.
- YAML: en `{ ... }` una coma parte el valor (textos con comas, entre comillas). Fechas sin comillas se vuelven Date (y 2026-02-30 desborda): escribirlas entre comillas.
- Astro 7 `astro:env` con access 'secret' no llega al cliente y se lee en el build estático.
- USDA con DEMO_KEY: ~10 peticiones/hora. Las entradas Foundation pueden no traer macros: usar SR Legacy.
- La fórmula 4/4/9 no cuenta fibra ni ácido acético: zanahoria y brócoli de BEDCA no pasan; los vinagres van "al gusto".
- Chrome DevTools: para 375 px usar `emulate` con viewport `375x812x2,mobile` (`resize_page` no baja de ~500). No desactiva JS: probar sin JS con una copia del HTML sin <script>.
- Solo un `astro preview` por proyecto: servir dist/ con `npx vite preview --outDir dist --port N --strictPort`. Sirve index.html en rutas inexistentes: la 404 se mira en /404.html. En Windows TaskStop puede dejar vivo el node: comprobar el puerto.
- Los subagentes que arrancan `astro dev`/`preview` deben pararlo al terminar. No pueden leer archivos .env*.
- TikTok pone cookies nada más cargar su reproductor, antes de su banner; YouTube nocookie usa almacenamiento e identificador de visitante.
- Ids de prueba siempre inventados (p. ej. YouTube "TestVideo01"), nunca de vídeos reales.

## Próximos pasos (en este orden)
1. Platos reales con foto propia (verificar la rama con foto y su alt) + T9 de la 003 (3 vídeos reales: YouTube, TikTok, Instagram).
2. Siguiente spec a elegir de docs/backlog.md (p. ej. selector de raciones o búsqueda/filtros por ingredientes y macros).
- En proyectos nuevos de Supabase, añadir `GRANT` explícito a `service_role` tras crear tablas en SQL Editor (si no, Postgres devuelve `42501`).
