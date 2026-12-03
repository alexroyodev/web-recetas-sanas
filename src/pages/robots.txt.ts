/**
 * Static prerendered `/robots.txt` endpoint (spec 009, RF-5).
 * Allows public crawling, disallows private routes, and points to `/sitemap.xml`.
 */
import type { APIRoute } from 'astro';
import { getSiteUrl } from '../data/site-url';
import { buildRobotsTxt } from '../lib/seo';

export const prerender = true;

export const GET: APIRoute = () => {
  return new Response(buildRobotsTxt(getSiteUrl()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
