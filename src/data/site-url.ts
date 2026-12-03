/**
 * Server-side helper to resolve the public base URL of the site (spec 009, RF-1).
 * Reads `SITE_URL` and `VERCEL_PROJECT_PRODUCTION_URL` from `astro:env/server` and
 * delegates resolution to the pure `resolveSiteUrl` helper.
 */
import { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } from 'astro:env/server';
import { resolveSiteUrl } from '../lib/seo';

export function getSiteUrl(): string {
  return resolveSiteUrl({
    siteUrl: SITE_URL,
    vercelProductionUrl: VERCEL_PROJECT_PRODUCTION_URL,
  });
}
