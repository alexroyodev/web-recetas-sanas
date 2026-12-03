/**
 * Static prerendered `/sitemap.xml` endpoint (spec 009, RF-4).
 * Lists public pages only: home, legal pages, and published dish pages.
 */
import type { APIRoute } from 'astro';
import { getPublishedDishes } from '../data/catalog';
import { getSiteUrl } from '../data/site-url';
import { buildSitemapXml } from '../lib/seo';

export const prerender = true;

export const GET: APIRoute = async () => {
  const dishes = await getPublishedDishes();
  const siteUrl = getSiteUrl();
  const paths = [
    '/',
    '/privacidad-y-cookies/',
    '/aviso-legal/',
    ...dishes.map((dish) => `/platos/${dish.id}/`),
  ];

  return new Response(buildSitemapXml(siteUrl, paths), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
