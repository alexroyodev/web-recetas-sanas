// @ts-check
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  output: 'static',
  adapter: vercel(),
  // Spec 004 & 005 (plan, section 2.2 / section 6; verified in T1). All server-only secrets,
  // optional: Astro keeps them out of the client bundle and only checks presence/type; our own
  // validation reports problems in Spanish in the single error message (spec 004) or at runtime
  // in server endpoints (spec 005), without ever printing secrets or owner data. Values live in
  // the local `.env` (ignored by git) or in Vercel's settings, never in the repository. An empty
  // value arrives as `undefined`.
  env: {
    schema: {
      LEGAL_OWNER_NAME: envField.string({ context: 'server', access: 'secret', optional: true }),
      LEGAL_OWNER_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Local verification mode: active only with the exact value "1" (RF-17). Never on Vercel.
      ALLOW_DRAFT_LEGAL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Set to "1" by Vercel during its builds (RF-18), if "Enable access to System Environment
      // Variables" is on in the project settings.
      VERCEL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Spec 005: creator video submissions & moderation (all optional in schema; validated at runtime).
      SUPABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      SUPABASE_SERVICE_ROLE_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      MODERATION_USER: envField.string({ context: 'server', access: 'secret', optional: true }),
      MODERATION_PASSWORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      VERCEL_DEPLOY_HOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      RATE_LIMIT_SALT: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Spec 009: SEO public base URL (optional; falls back to Vercel production URL or localhost).
      SITE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      VERCEL_PROJECT_PRODUCTION_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
