import { describe, expect, it } from 'vitest';
import type { Dish } from './dish-schema';
import { fromNumber } from './exact';
import {
  buildCanonicalUrl,
  buildRecipeJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  formatIsoDuration,
  resolveSiteUrl,
  serializeJsonLd,
} from './seo';

function makeDish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: 'poke-de-salmon',
    name: 'Poke de salmón',
    description: 'Bol fresco de arroz, salmón y aguacate listo en pocos minutos.',
    totalMinutes: 25,
    difficulty: 'fácil',
    servings: 2,
    draft: false,
    ingredients: [
      { name: 'Salmón fresco', grams: 180 },
      { name: 'Arroz blanco', grams: 120, note: 'en seco' },
      { name: 'Salsa de soja', toTaste: true },
    ],
    steps: ['Cocer el arroz y dejar templar.', 'Cortar el salmón en dados y montar el bol.'],
    nutrition: {
      kind: 'values',
      perServing: {
        kcal: fromNumber(480),
        protein: fromNumber(28.5),
        carbs: fromNumber(52),
        fat: fromNumber(16.2),
        alcohol: fromNumber(0),
      },
      display: {
        kcal: '480',
        protein: '28,5 g',
        carbs: '52 g',
        fat: '16,2 g',
      },
      per100g: {
        kcal: fromNumber(160),
        protein: fromNumber(9.5),
        carbs: fromNumber(17.3),
        fat: fromNumber(5.4),
        alcohol: fromNumber(0),
      },
      displayPer100g: {
        kcal: '160',
        protein: '9,5 g',
        carbs: '17,3 g',
        fat: '5,4 g',
      },
      sources: [],
    },
    videos: [],
    tags: ['bowls', 'asiatica'],
    recommended: [],
    ingredientFoodIds: [],
    ...overrides,
  };
}

describe('resolveSiteUrl (RF-1)', () => {
  it('returns valid siteUrl without trailing slash', () => {
    expect(resolveSiteUrl({ siteUrl: 'https://pecasano.es/' })).toBe('https://pecasano.es');
    expect(resolveSiteUrl({ siteUrl: 'https://pecasano.es' })).toBe('https://pecasano.es');
    expect(resolveSiteUrl({ siteUrl: '  https://pecasano.es///  ' })).toBe('https://pecasano.es');
  });

  it('prefers siteUrl over vercelProductionUrl when siteUrl is valid', () => {
    expect(
      resolveSiteUrl({
        siteUrl: 'https://pecasano.es/',
        vercelProductionUrl: 'web-recetas-sanas.vercel.app',
      }),
    ).toBe('https://pecasano.es');
  });

  it('falls back to vercelProductionUrl when siteUrl is empty or invalid', () => {
    expect(
      resolveSiteUrl({
        siteUrl: '',
        vercelProductionUrl: 'web-recetas-sanas.vercel.app',
      }),
    ).toBe('https://web-recetas-sanas.vercel.app');

    expect(
      resolveSiteUrl({
        siteUrl: 'not-a-valid-url',
        vercelProductionUrl: 'web-recetas-sanas.vercel.app/',
      }),
    ).toBe('https://web-recetas-sanas.vercel.app');

    expect(
      resolveSiteUrl({
        siteUrl: 'ftp://pecasano.es',
        vercelProductionUrl: 'https://web-recetas-sanas.vercel.app/',
      }),
    ).toBe('https://web-recetas-sanas.vercel.app');
  });

  it('falls back to http://localhost:4321 when both are missing or invalid', () => {
    expect(resolveSiteUrl({})).toBe('http://localhost:4321');
    expect(resolveSiteUrl({ siteUrl: '', vercelProductionUrl: '   ' })).toBe('http://localhost:4321');
    expect(resolveSiteUrl({ siteUrl: 'invalid', vercelProductionUrl: 'invalid host name' })).toBe(
      'http://localhost:4321',
    );
  });
});

describe('buildCanonicalUrl (RF-2)', () => {
  it('builds root canonical URL with trailing slash', () => {
    expect(buildCanonicalUrl('https://pecasano.es', '/')).toBe('https://pecasano.es/');
    expect(buildCanonicalUrl('https://pecasano.es/', '/')).toBe('https://pecasano.es/');
  });

  it('normalizes page paths with a trailing slash', () => {
    expect(buildCanonicalUrl('https://pecasano.es', '/platos/poke-de-salmon')).toBe(
      'https://pecasano.es/platos/poke-de-salmon/',
    );
    expect(buildCanonicalUrl('https://pecasano.es', '/platos/poke-de-salmon/')).toBe(
      'https://pecasano.es/platos/poke-de-salmon/',
    );
  });

  it('does not add a trailing slash to file paths with an extension', () => {
    expect(buildCanonicalUrl('https://pecasano.es', '/sitemap.xml')).toBe('https://pecasano.es/sitemap.xml');
    expect(buildCanonicalUrl('https://pecasano.es', '/robots.txt')).toBe('https://pecasano.es/robots.txt');
  });
});

describe('formatIsoDuration (RF-3)', () => {
  it('formats minutes under an hour', () => {
    expect(formatIsoDuration(15)).toBe('PT15M');
    expect(formatIsoDuration(25)).toBe('PT25M');
  });

  it('formats exact hours without zero minutes', () => {
    expect(formatIsoDuration(60)).toBe('PT1H');
    expect(formatIsoDuration(120)).toBe('PT2H');
  });

  it('formats hours and remaining minutes', () => {
    expect(formatIsoDuration(75)).toBe('PT1H15M');
    expect(formatIsoDuration(135)).toBe('PT2H15M');
  });
});

describe('buildRecipeJsonLd (RF-3)', () => {
  it('builds full Schema.org Recipe JSON-LD with flat ingredients, tags, nutrition and image', () => {
    const dish = makeDish();
    const jsonLd = buildRecipeJsonLd(dish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      imageUrl: 'https://pecasano.es/_astro/poke.webp',
      siteName: 'Peca Sano',
    });

    expect(jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Poke de salmón',
      description: 'Bol fresco de arroz, salmón y aguacate listo en pocos minutos.',
      url: 'https://pecasano.es/platos/poke-de-salmon/',
      inLanguage: 'es',
      author: {
        '@type': 'Organization',
        name: 'Peca Sano',
      },
      totalTime: 'PT25M',
      recipeYield: '2 raciones',
      recipeCategory: 'Plato principal',
      recipeCuisine: 'Asiática',
      recipeIngredient: [
        'Salmón fresco — 180 g',
        'Arroz blanco — 120 g (en seco)',
        'Salsa de soja — al gusto',
      ],
      recipeInstructions: [
        {
          '@type': 'HowToStep',
          position: 1,
          text: 'Cocer el arroz y dejar templar.',
          url: 'https://pecasano.es/platos/poke-de-salmon/#paso-1',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          text: 'Cortar el salmón en dados y montar el bol.',
          url: 'https://pecasano.es/platos/poke-de-salmon/#paso-2',
        },
      ],
      keywords: 'Bowls, Asiática',
      nutrition: {
        '@type': 'NutritionInformation',
        calories: '480 kcal',
        proteinContent: '28,5 g',
        carbohydrateContent: '52 g',
        fatContent: '16,2 g',
      },
      image: ['https://pecasano.es/_astro/poke.webp'],
    });
  });

  it('uses singular "1 ración" when servings is 1', () => {
    const dish = makeDish({ servings: 1 });
    const jsonLd = buildRecipeJsonLd(dish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });

    expect(jsonLd.recipeYield).toBe('1 ración');
  });

  it('flattens grouped ingredients into recipeIngredient strings', () => {
    const dish = makeDish({
      ingredients: [
        {
          title: 'Base',
          items: [
            { name: 'Arroz', grams: 100 },
            { name: 'Sal', toTaste: true },
          ],
        },
        {
          title: 'Topping',
          items: [{ name: 'Aguacate', grams: 60, note: 'en láminas' }],
        },
      ],
    });

    const jsonLd = buildRecipeJsonLd(dish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });

    expect(jsonLd.recipeIngredient).toEqual([
      'Arroz — 100 g',
      'Sal — al gusto',
      'Aguacate — 60 g (en láminas)',
    ]);
  });

  it('omits keywords when tags is empty', () => {
    const dish = makeDish({ tags: [] });
    const jsonLd = buildRecipeJsonLd(dish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });

    expect(jsonLd).not.toHaveProperty('keywords');
    expect(jsonLd.recipeCategory).toBe('Plato principal');
    expect(jsonLd.recipeCuisine).toBe('Mediterránea');
  });

  it('derives recipeCategory and recipeCuisine from dish tags', () => {
    const base = { canonicalUrl: 'https://pecasano.es/platos/x/', siteName: 'Peca Sano' };
    expect(buildRecipeJsonLd(makeDish({ tags: ['postres'] }), base)).toMatchObject({
      recipeCategory: 'Postre',
      recipeCuisine: 'Mediterránea',
    });
    expect(buildRecipeJsonLd(makeDish({ tags: ['desayunos', 'postres'] }), base)).toMatchObject({
      recipeCategory: 'Desayuno y postre',
    });
    expect(buildRecipeJsonLd(makeDish({ tags: ['italiana'] }), base)).toMatchObject({
      recipeCategory: 'Plato principal',
      recipeCuisine: 'Italiana',
    });
    expect(buildRecipeJsonLd(makeDish({ tags: ['hamburguesas'] }), base)).toMatchObject({
      recipeCategory: 'Plato principal',
      recipeCuisine: 'Americana',
    });
  });

  it('omits nutrition when nutrition is hidden or incomplete', () => {
    const hiddenDish = makeDish({ nutrition: { kind: 'hidden' } });
    const incompleteDish = makeDish({
      nutrition: { kind: 'incomplete', message: 'Macros incompletas: faltan las raciones' },
    });

    const hiddenJsonLd = buildRecipeJsonLd(hiddenDish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });
    const incompleteJsonLd = buildRecipeJsonLd(incompleteDish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });

    expect(hiddenJsonLd).not.toHaveProperty('nutrition');
    expect(incompleteJsonLd).not.toHaveProperty('nutrition');
  });

  it('omits image when imageUrl is undefined', () => {
    const dish = makeDish();
    const jsonLd = buildRecipeJsonLd(dish, {
      canonicalUrl: 'https://pecasano.es/platos/poke-de-salmon/',
      siteName: 'Peca Sano',
    });

    expect(jsonLd).not.toHaveProperty('image');
  });
});

describe('serializeJsonLd (RF-3)', () => {
  it('produces valid JSON and escapes "<" as \\u003c', () => {
    const serialized = serializeJsonLd({
      name: 'Tarta </script><script>alert(1)</script>',
      count: 2,
    });

    expect(serialized).not.toContain('<');
    expect(serialized).toContain('\\u003c/script>');
    expect(JSON.parse(serialized)).toEqual({
      name: 'Tarta </script><script>alert(1)</script>',
      count: 2,
    });
  });
});

describe('buildSitemapXml (RF-4)', () => {
  it('generates valid sitemap XML with canonical URLs', () => {
    const xml = buildSitemapXml('https://pecasano.es', [
      '/',
      '/platos/poke-de-salmon',
      '/privacidad-y-cookies/',
    ]);

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('<url><loc>https://pecasano.es/</loc></url>');
    expect(xml).toContain('<url><loc>https://pecasano.es/platos/poke-de-salmon/</loc></url>');
    expect(xml).toContain('<url><loc>https://pecasano.es/privacidad-y-cookies/</loc></url>');
    expect(xml).toContain('</urlset>');
  });

  it('escapes XML special characters in URLs', () => {
    const xml = buildSitemapXml('https://pecasano.es', ['/platos/a&b<c>"d\'e']);

    expect(xml).toContain(
      '<url><loc>https://pecasano.es/platos/a&amp;b&lt;c&gt;&quot;d&apos;e/</loc></url>',
    );
  });
});

describe('buildRobotsTxt (RF-5)', () => {
  it('generates robots.txt allowing public pages, disallowing private routes, and pointing to sitemap', () => {
    const robots = buildRobotsTxt('https://pecasano.es/');

    expect(robots).toBe(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /moderar',
        'Disallow: /enviar-video',
        'Disallow: /suscribirse',
        '',
        'Sitemap: https://pecasano.es/sitemap.xml',
        '',
      ].join('\n'),
    );
  });
});
