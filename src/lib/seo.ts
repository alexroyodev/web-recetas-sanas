/**
 * Pure SEO helpers: public site URL resolution, canonical URLs, Schema.org Recipe JSON-LD,
 * sitemap.xml and robots.txt generation (spec 009, RF-1–RF-5).
 * Pure: no DOM, network or file access.
 */

import type { Dish, Ingredient } from './dish-schema';
import { formatIngredientLine } from './format';
import { DISH_TAG_LABELS, type DishTag } from './tags';

const DEFAULT_LOCAL_SITE_URL = 'http://localhost:4321';
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const FILE_EXTENSION_PATTERN = /\/[^/]+\.[^/]+$/;

export type SiteUrlEnv = {
  siteUrl?: string;
  vercelProductionUrl?: string;
};

export type RecipeJsonLdOptions = {
  canonicalUrl: string;
  imageUrl?: string;
  siteName: string;
};

function parseHttpOriginUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    if (!parsed.hostname) return undefined;
    const base = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    return base || parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the public base URL (RF-1) without a trailing slash:
 * 1. `siteUrl` when it is a valid `http(s)` URL.
 * 2. `vercelProductionUrl` (prefixing `https://` when no scheme is present).
 * 3. `http://localhost:4321` as local fallback.
 */
export function resolveSiteUrl({ siteUrl, vercelProductionUrl }: SiteUrlEnv = {}): string {
  const fromSiteUrl = parseHttpOriginUrl(siteUrl);
  if (fromSiteUrl) return fromSiteUrl;

  if (vercelProductionUrl) {
    const trimmed = vercelProductionUrl.trim();
    if (trimmed) {
      const candidate = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;
      const fromVercel = parseHttpOriginUrl(candidate);
      if (fromVercel) return fromVercel;
    }
  }

  return DEFAULT_LOCAL_SITE_URL;
}

/**
 * Builds an absolute canonical URL (RF-2). Page paths always end with `/`, while
 * file paths with an extension (e.g. `/sitemap.xml`, `/robots.txt`) never get a trailing slash.
 */
export function buildCanonicalUrl(siteUrl: string, pathname: string): string {
  const base = siteUrl.trim().replace(/\/+$/, '');
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (normalizedPath === '/') return `${base}/`;
  if (FILE_EXTENSION_PATTERN.test(normalizedPath)) return `${base}${normalizedPath}`;
  return `${base}${normalizedPath.replace(/\/+$/, '')}/`;
}

/** Formats minutes as an ISO 8601 duration (e.g. `15` → `'PT15M'`, `60` → `'PT1H'`, `75` → `'PT1H15M'`). */
export function formatIsoDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0 && mins > 0) return `PT${hours}H${mins}M`;
  if (hours > 0) return `PT${hours}H`;
  return `PT${mins}M`;
}

function flattenDishIngredients(ingredients: Dish['ingredients']): Ingredient[] {
  const flat: Ingredient[] = [];
  for (const entry of ingredients) {
    if ('items' in entry) {
      flat.push(...entry.items);
    } else {
      flat.push(entry);
    }
  }
  return flat;
}

function deriveRecipeCategory(tags: readonly DishTag[]): string {
  const hasBreakfast = tags.includes('desayunos');
  const hasDessert = tags.includes('postres');
  if (hasBreakfast && hasDessert) return 'Desayuno y postre';
  if (hasBreakfast) return 'Desayuno';
  if (hasDessert) return 'Postre';
  return 'Plato principal';
}

function deriveRecipeCuisine(tags: readonly DishTag[]): string {
  if (tags.includes('italiana')) return 'Italiana';
  if (tags.includes('asiatica')) return 'Asiática';
  if (tags.includes('hamburguesas')) return 'Americana';
  return 'Mediterránea';
}

/** Builds a Schema.org `Recipe` JSON-LD object for a published dish (RF-3). */
export function buildRecipeJsonLd(
  dish: Dish,
  { canonicalUrl, imageUrl, siteName }: RecipeJsonLdOptions,
): Record<string, unknown> {
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: dish.name,
    description: dish.description,
    url: canonicalUrl,
    inLanguage: 'es',
    author: {
      '@type': 'Organization',
      name: siteName,
    },
    totalTime: formatIsoDuration(dish.totalMinutes),
    recipeYield: dish.servings === 1 ? '1 ración' : `${dish.servings} raciones`,
    recipeCategory: deriveRecipeCategory(dish.tags),
    recipeCuisine: deriveRecipeCuisine(dish.tags),
    recipeIngredient: flattenDishIngredients(dish.ingredients).map(formatIngredientLine),
    recipeInstructions: dish.steps.map((text, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      text,
      url: `${canonicalUrl}#paso-${index + 1}`,
    })),
  };

  if (dish.tags.length > 0) {
    jsonLd.keywords = dish.tags.map((tag) => DISH_TAG_LABELS[tag]).join(', ');
  }

  if (dish.nutrition.kind === 'values') {
    jsonLd.nutrition = {
      '@type': 'NutritionInformation',
      calories: `${dish.nutrition.display.kcal} kcal`,
      proteinContent: dish.nutrition.display.protein,
      carbohydrateContent: dish.nutrition.display.carbs,
      fatContent: dish.nutrition.display.fat,
    };
  }

  if (imageUrl) {
    jsonLd.image = [imageUrl];
  }

  return jsonLd;
}

/** Serializes JSON-LD safely for embedding inside `<script type="application/ld+json">` (escapes `<`). */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Builds a static `/sitemap.xml` document for the given public paths (RF-4). */
export function buildSitemapXml(siteUrl: string, paths: readonly string[]): string {
  const urls = paths.map((path) => `  <url><loc>${escapeXml(buildCanonicalUrl(siteUrl, path))}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/** Builds a static `/robots.txt` allowing public crawling and blocking private routes (RF-5). */
export function buildRobotsTxt(siteUrl: string): string {
  const sitemapUrl = buildCanonicalUrl(siteUrl, '/sitemap.xml');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /moderar',
    'Disallow: /enviar-video',
    'Disallow: /suscribirse',
    '',
    `Sitemap: ${sitemapUrl}`,
    '',
  ].join('\n');
}
