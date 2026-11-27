// @ts-check
import { defineConfig, envField } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Spec 004 (plan, section 2.2; verified in T1). All server-only secrets, optional: Astro keeps
  // them out of the client bundle and only checks presence/type; our own validation
  // (src/lib/legal.ts, via loadSite in src/data/catalog.ts) reports problems in Spanish in the
  // single error message, without ever printing the owner's data. Values live in the local `.env`
  // (ignored by git) or in Vercel's settings, never in the repository. An empty value arrives as
  // `undefined`.
  env: {
    schema: {
      LEGAL_OWNER_NAME: envField.string({ context: 'server', access: 'secret', optional: true }),
      LEGAL_OWNER_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Local verification mode: active only with the exact value "1" (RF-17). Never on Vercel.
      ALLOW_DRAFT_LEGAL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Set to "1" by Vercel during its builds (RF-18), if "Enable access to System Environment
      // Variables" is on in the project settings.
      VERCEL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
