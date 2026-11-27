/**
 * Dish fixtures for the catalog tests (RF-22–RF-31). Only tests import this file:
 * invalid dishes must never live in `src/content/` because they would break the site.
 *
 * The foods below are TEST data (spec 002): made-up values that only need to pass the table
 * checks; they are never real nutrition data and never reach `data/nutrition/`.
 */
import type { RawDishEntry } from './catalog';
import { validateFoodTable, type FoodTable } from './nutrition-table';

/** Raw nutrition table for the tests, as the YAML would give it; each call returns a fresh copy. */
export function foodData(): Record<string, unknown>[] {
  const food = (id: string, name: string, kcal: number, protein: number, carbs: number, fat: number) => ({
    id,
    name,
    source: { database: 'USDA', reference: `TEST-${id}` },
    kcal,
    protein,
    carbs,
    fat,
  });
  return [
    food('pollo-contramuslo', 'Contramuslo de pollo, crudo', 120, 20, 0, 4.4),
    food('huevo', 'Huevo, crudo', 140, 12.5, 0.7, 10),
    food('cebolla', 'Cebolla, cruda', 40, 1, 9, 0.1),
    food('yogur', 'Yogur natural', 60, 4, 5, 2.5),
    food('arroz', 'Arroz, crudo', 350, 7, 78, 0.6),
    food('salmon-crudo', 'Salmón, crudo', 180, 20, 0, 11),
    food('soja', 'Salsa de soja', 60, 8, 6, 0),
    food('miel', 'Miel', 320, 0.3, 80, 0),
    food('sal', 'Sal', 0, 0, 0, 0),
  ];
}

/** The test table already validated: `index` to calculate and `linkIndex` to link ingredients. */
export const foodIndex: FoodTable = validateFoodTable(foodData(), { exists: true });

/** No nutrition table (it does not exist, RF-6). */
export const NO_FOODS: FoodTable = validateFoodTable(undefined, { exists: false });

/** Data of a valid published dish; each call returns a fresh copy. */
export function validDishData(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Pollo teriyaki',
    description: 'Versión ligera del clásico, con salsa casera sin azúcar añadido.',
    totalMinutes: 30,
    difficulty: 'fácil',
    servings: 2,
    ingredients: [
      { name: 'Contramuslo de pollo', grams: 300, food: 'pollo-contramuslo' },
      { name: 'Sal', toTaste: true },
    ],
    steps: ['Corta el pollo en dados.', 'Saltea a fuego fuerte.'],
    ...overrides,
  };
}

/** A raw entry as the content collection would give it. */
export function entry(id: string, data: Record<string, unknown>): RawDishEntry {
  return { id, data };
}

/** A valid published dish entry with the given name. */
export function validEntry(id: string, name: string, overrides: Record<string, unknown> = {}): RawDishEntry {
  return entry(id, validDishData({ name, ...overrides }));
}

/** Published dish with several invalid fields: servings, a step and a group without title. */
export function invalidEntryWithName(): RawDishEntry {
  return entry(
    'tortilla-ligera',
    validDishData({
      name: 'Tortilla ligera',
      servings: 13,
      steps: ['Bate los huevos.', '   '],
      ingredients: [
        { title: 'Base', items: [{ name: 'Huevo', grams: 60, food: 'huevo' }] },
        { items: [{ name: 'Cebolla', grams: 80, food: 'cebolla' }] },
        { title: 'Salsa', items: [{ name: 'Yogur', grams: 0, food: 'yogur' }] },
      ],
    }),
  );
}

/** Published dish without a name (identified by its id, RF-24) and without steps. */
export function invalidEntryWithoutName(): RawDishEntry {
  const data = validDishData({ name: '   ' });
  delete data.steps;
  return entry('plato-sin-nombre', data);
}

/*
 * Creator video addresses for the tests (spec 003). INVENTED ids with a valid shape: they
 * never belong to a real creator and never go into `src/content/`.
 */
export const TEST_YT = 'TestVideo01';
export const TEST_TT = '7234567890123456789';
export const TEST_IG = 'AbC_1-x';
export const TEST_YT_URL = `https://www.youtube.com/watch?v=${TEST_YT}`;
export const TEST_TT_URL = `https://www.tiktok.com/@ana/video/${TEST_TT}`;
export const TEST_IG_URL = `https://www.instagram.com/p/${TEST_IG}/`;
export const TEST_YT_PROFILE = 'https://www.youtube.com/@anacocina';
/** Not an accepted platform (spec 003, RF-2). */
export const TEST_VIMEO_URL = 'https://vimeo.com/123456789';

/** One video of a dish as the YAML would give it; each call returns a fresh copy. */
export function videoData(url: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { url, creator: 'Ana Cocina', ...overrides };
}

/** No photo files exist in the tests unless a test says so. */
export const NO_PHOTOS: ReadonlySet<string> = new Set();

/** A draft entry (RF-26): `draft: true` plus whatever data is given, valid or not. */
export function draftEntry(id: string, data: Record<string, unknown> = {}): RawDishEntry {
  return entry(id, { ...data, draft: true });
}

/** Incomplete draft: no steps, no photo and servings = 20 (out of range). */
export function incompleteDraftEntry(): RawDishEntry {
  const data = validDishData({ name: 'Lasaña de calabacín', servings: 20 });
  delete data.steps;
  return draftEntry('lasana-calabacin', data);
}
