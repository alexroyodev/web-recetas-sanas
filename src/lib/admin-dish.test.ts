import { describe, expect, it } from 'vitest';
import {
  flattenDishIngredientsForEditor,
  mergeDishOverrides,
  validateAdminDishOverride,
  type DishOverrideData,
} from './admin-dish';
import type { RawDishEntry } from './catalog';
import { validateFoodTable } from './nutrition-table';

const SAMPLE_FOODS = validateFoodTable(
  [
    {
      id: 'pechuga-pollo',
      name: 'Pechuga de pollo',
      source: { database: 'BEDCA', reference: '1234' },
      kcal: 110,
      protein: 23,
      carbs: 0,
      fat: 1.5,
    },
    {
      id: 'arroz-blanco',
      name: 'Arroz blanco crudo',
      source: { database: 'USDA', reference: '20044' },
      kcal: 360,
      protein: 7,
      carbs: 79,
      fat: 0.6,
    },
  ],
  { exists: true },
);

const VALID_OVERRIDE: DishOverrideData = {
  name: 'Pollo teriyaki ligero',
  description: 'Pollo jugoso con salsa casera y arroz al vapor.',
  inspiredBy: 'Wagamama',
  totalMinutes: 25,
  difficulty: 'fácil',
  servings: 2,
  tags: ['asiatica', 'bowls'],
  ingredients: [
    { name: 'Pechuga de pollo', grams: 300, food: 'pechuga-pollo', note: 'en dados' },
    { name: 'Arroz blanco', grams: 120, food: 'arroz-blanco' },
    { name: 'Sal', toTaste: true },
  ],
  steps: ['Cocer el arroz.', 'Saltear el pollo y glasear.'],
  videos: [
    {
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      creator: 'Chef Fit',
      profile: 'https://www.youtube.com/@cheffit',
    },
  ],
};

describe('flattenDishIngredientsForEditor', () => {
  it('converts a flat ingredient list into editable rows', () => {
    const rows = flattenDishIngredientsForEditor([
      { name: 'Pechuga de pollo', grams: 250, food: 'pechuga-pollo', note: 'cortada en tiras' },
      { name: 'Pimienta negra', toTaste: true, note: 'recién molida' },
      { name: 'Sal', toTaste: true },
    ]);

    expect(rows).toEqual([
      { name: 'Pechuga de pollo', mode: 'grams', grams: 250, food: 'pechuga-pollo', note: 'cortada en tiras' },
      { name: 'Pimienta negra', mode: 'toTaste', note: 'recién molida' },
      { name: 'Sal', mode: 'toTaste' },
    ]);
  });

  it('flattens grouped ingredients preserving recipe order', () => {
    const rows = flattenDishIngredientsForEditor([
      {
        title: 'Base',
        items: [{ name: 'Arroz blanco', grams: 150, food: ' arroz-blanco ' }],
      },
      {
        title: 'Proteína y aderezo',
        items: [
          { name: 'Pollo', grams: 200, food: 'pechuga-pollo' },
          { name: 'Sal', toTaste: true },
        ],
      },
    ]);

    expect(rows).toEqual([
      { name: 'Arroz blanco', mode: 'grams', grams: 150, food: 'arroz-blanco' },
      { name: 'Pollo', mode: 'grams', grams: 200, food: 'pechuga-pollo' },
      { name: 'Sal', mode: 'toTaste' },
    ]);
  });
});

describe('mergeDishOverrides', () => {
  it('merges overrides preserving original YAML photo and draft without mutating inputs', () => {
    const entries: RawDishEntry[] = [
      {
        id: 'pollo-teriyaki',
        data: {
          name: 'Pollo antiguo',
          description: 'Descripción antigua',
          inspiredBy: 'Restaurante antiguo',
          photo: 'pollo-teriyaki.jpg',
          draft: false,
          totalMinutes: 40,
          difficulty: 'media',
          servings: 4,
          ingredients: [{ name: 'Pollo', grams: 100, food: 'pechuga-pollo' }],
          steps: ['Paso antiguo'],
          videos: [],
        },
      },
      {
        id: 'otro-plato',
        data: {
          name: 'Otro plato',
          photo: 'otro.jpg',
        },
      },
    ];

    const overrideWithoutInspiredBy: DishOverrideData = {
      ...VALID_OVERRIDE,
      inspiredBy: undefined,
    };
    const overrides = new Map<string, DishOverrideData>([['pollo-teriyaki', overrideWithoutInspiredBy]]);

    const merged = mergeDishOverrides(entries, overrides);

    expect(merged).toHaveLength(2);
    expect(merged[1]).toBe(entries[1]);
    expect(merged[0]?.id).toBe('pollo-teriyaki');
    expect(merged[0]?.data).toEqual({
      name: VALID_OVERRIDE.name,
      description: VALID_OVERRIDE.description,
      totalMinutes: VALID_OVERRIDE.totalMinutes,
      difficulty: VALID_OVERRIDE.difficulty,
      servings: VALID_OVERRIDE.servings,
      tags: VALID_OVERRIDE.tags,
      ingredients: VALID_OVERRIDE.ingredients,
      steps: VALID_OVERRIDE.steps,
      videos: VALID_OVERRIDE.videos,
      photo: 'pollo-teriyaki.jpg',
      draft: false,
    });
    expect('inspiredBy' in (merged[0]?.data as Record<string, unknown>)).toBe(false);
    // Original entry was not mutated.
    expect((entries[0]?.data as Record<string, unknown>).name).toBe('Pollo antiguo');
  });
});

describe('validateAdminDishOverride', () => {
  it('validates and normalizes a complete dish override, stripping photo', () => {
    const result = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        name: '  Pollo teriyaki ligero  ',
        description: '  Pollo jugoso con salsa casera.  ',
        inspiredBy: '  ',
        photo: 'https://evil.example/fake.jpg',
        totalMinutes: 25,
        difficulty: 'fácil',
        servings: 2,
        tags: ['asiatica'],
        ingredients: [
          { name: '  Pechuga  ', grams: 300, food: ' pechuga-pollo ', note: ' en dados ' },
          { name: 'Sal', toTaste: true },
        ],
        steps: ['  Cocinar el pollo.  '],
        videos: [
          {
            url: 'https://youtu.be/dQw4w9WgXcQ?si=tracking123',
            creator: '  Chef Fit  ',
            profile: '  https://www.youtube.com/@cheffit  ',
          },
        ],
      },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toEqual({
      name: 'Pollo teriyaki ligero',
      description: 'Pollo jugoso con salsa casera.',
      totalMinutes: 25,
      difficulty: 'fácil',
      servings: 2,
      tags: ['asiatica'],
      ingredients: [
        { name: 'Pechuga', grams: 300, food: 'pechuga-pollo', note: 'en dados' },
        { name: 'Sal', toTaste: true },
      ],
      steps: ['Cocinar el pollo.'],
      videos: [
        {
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          creator: 'Chef Fit',
          profile: 'https://www.youtube.com/@cheffit',
        },
      ],
    });
    expect('photo' in result.data).toBe(false);
    expect('inspiredBy' in result.data).toBe(false);
  });

  it('accepts FoodIndex directly in opts.foods', () => {
    const result = validateAdminDishOverride('pollo-teriyaki', VALID_OVERRIDE, {
      existingPhoto: 'pollo-teriyaki.jpg',
      foods: SAMPLE_FOODS.index,
    });
    expect(result.ok).toBe(true);
  });

  it('rejects ingredients with missing or unknown food in foods.yaml', () => {
    const result = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        ...VALID_OVERRIDE,
        ingredients: [
          { name: 'Pollo misterioso', grams: 200, food: 'no-existe' },
          { name: 'Arroz sin enlazar', grams: 100 },
        ],
      },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.includes('alimento no encontrado: no-existe'))).toBe(true);
    expect(result.errors.some((e) => e.includes('sin alimento'))).toBe(true);
  });

  it('rejects invalid tags, duplicate videos, and more than 3 videos', () => {
    const result = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        ...VALID_OVERRIDE,
        tags: ['invalida', 'asiatica', 'asiatica'],
        videos: [
          { url: 'https://youtu.be/dQw4w9WgXcQ', creator: 'Uno' },
          { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', creator: 'Dos' },
          { url: 'https://www.youtube.com/watch?v=abcdefghijk', creator: 'Tres' },
          { url: 'https://www.youtube.com/watch?v=12345678901', creator: 'Cuatro' },
        ],
      },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.includes('temática'))).toBe(true);
    expect(result.errors.some((e) => e.includes('como máximo 3 vídeos'))).toBe(true);
    expect(result.errors.some((e) => e.includes('mismo vídeo'))).toBe(true);
  });

  it('enforces strict published validation even if rawOverride passes draft: true', () => {
    const result = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        draft: true,
        name: '',
        description: 'x'.repeat(161),
        totalMinutes: 0,
        difficulty: 'imposible',
        servings: 20,
        tags: [],
        ingredients: [],
        steps: [],
        videos: [],
      },
      { foods: SAMPLE_FOODS },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('validates, normalizes, and merges recommended items in admin overrides (spec 012, RF-7)', () => {
    const validated = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        ...VALID_OVERRIDE,
        recommended: [
          { name: '  Wok antiadherente  ', url: ' https://amzn.to/wok ', note: '  Calienta rápido  ' },
          { name: 'Báscula digital', url: 'https://example.com/bascula', note: '   ' },
        ],
      },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.data.recommended).toEqual([
      { name: 'Wok antiadherente', url: 'https://amzn.to/wok', note: 'Calienta rápido' },
      { name: 'Báscula digital', url: 'https://example.com/bascula' },
    ]);

    const entries: RawDishEntry[] = [
      {
        id: 'pollo-teriyaki',
        data: {
          name: 'Pollo antiguo',
          photo: 'pollo-teriyaki.jpg',
          recommended: [{ name: 'Viejo', url: 'https://example.com/viejo' }],
        },
      },
    ];
    const merged = mergeDishOverrides(entries, new Map([['pollo-teriyaki', validated.data]]));
    expect((merged[0]?.data as Record<string, unknown>).recommended).toEqual(validated.data.recommended);

    // Clearing recommended via empty array replaces YAML recommended.
    const cleared = validateAdminDishOverride(
      'pollo-teriyaki',
      { ...VALID_OVERRIDE, recommended: [] },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.data.recommended).toEqual([]);
    const mergedCleared = mergeDishOverrides(entries, new Map([['pollo-teriyaki', cleared.data]]));
    expect((mergedCleared[0]?.data as Record<string, unknown>).recommended).toEqual([]);

    // Legacy override without recommended preserves YAML recommended.
    const mergedLegacy = mergeDishOverrides(entries, new Map([['pollo-teriyaki', VALID_OVERRIDE]]));
    expect((mergedLegacy[0]?.data as Record<string, unknown>).recommended).toEqual([
      { name: 'Viejo', url: 'https://example.com/viejo' },
    ]);
  });

  it('rejects invalid recommended items in admin overrides', () => {
    const result = validateAdminDishOverride(
      'pollo-teriyaki',
      {
        ...VALID_OVERRIDE,
        recommended: [
          { name: '', url: 'http://inseguro.example.com', extra: 1 },
        ],
      },
      { existingPhoto: 'pollo-teriyaki.jpg', foods: SAMPLE_FOODS },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.includes('recomendado 1: nombre'))).toBe(true);
    expect(result.errors.some((e) => e.includes('recomendado 1: dirección'))).toBe(true);
    expect(result.errors.some((e) => e.includes('clave desconocida "extra"'))).toBe(true);
  });
});
