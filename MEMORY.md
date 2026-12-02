# MEMORY.md — Platos Sanos
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Astro 7 en la raíz, Vitest (`npm test`) y `npx astro check` en verde. Commits: los hace el usuario. Constitución aprobada (2026-11-23).
- 001-dish-catalog, 002-macro-calculation (foods.yaml, 26 alimentos, aprobada) y 003-creator-videos: IMPLEMENTADAS y VALIDADAS. Contenido: 3 platos + 1 borrador PROVISIONALES y sin foto. PENDIENTE T9 de la 003: 3 vídeos reales (YouTube, TikTok, Instagram).
- 004-privacy: IMPLEMENTADA y VALIDADA por el reviewer (2026-11-26, 590 tests). PENDIENTE T10 (usuario): aprobar los 2 textos de src/content/legal/*.md (status borrador → aprobado SOLO lo cambia el usuario; corregir `updated` si toca); revisar URLs de políticas; panel de Vercel (Web Analytics y Speed Insights desactivados; "Enable access to System Environment Variables" marcada); LEGAL_OWNER_NAME/LEGAL_OWNER_EMAIL en su .env local y en Vercel (Production y Preview); revisar .env.example antes del commit; luego build sin modo + repetir comprobación con Chrome DevTools.
- 005-creator-submissions: IMPLEMENTADA y verificada E2E en local (2026-12-02, 628 tests, astro check y build con @astrojs/vercel en verde, 14/14 checks E2E en verde). PENDIENTE T10 (usuario): crear proyecto Supabase + ejecutar src/data/submissions-schema.sql + Deploy Hook en Vercel + variables secretas en Vercel + revisar apartado nuevo de privacidad-y-cookies.md.
- Con textos en borrador, `npm run build` sin ALLOW_DRAFT_LEGAL=1 FALLA a propósito y Vercel no despliega. 6 puntos "(Pendiente de revisión profesional)" visibles hasta que un profesional los valide.
- Arquitectura: lógica pura en src/lib/ (text, format, exact, dish-schema, nutrition-table, nutrition, catalog, video-url, videos, legal); colecciones `z.unknown()` + validación propia vía src/data/catalog.ts (loadSite()), con un único mensaje de errores; borradores solo en `astro dev`; `astro:env` con variables secretas de servidor; componentes MacrosPanel, CreatorVideos, LegalPage; pie con enlaces legales en Layout.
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
1. T10 de la 004 (usuario).
2. 005-creator-submissions: formulario de envío de vídeos + cola de moderación.
3. Platos reales con foto propia (verificar la rama con foto y su alt) + T9 de la 003 (decisión del usuario: después de la 005).
- Ideas aparcadas y huecos detectados: en docs/backlog.md.
