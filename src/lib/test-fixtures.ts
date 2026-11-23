/**
 * Dish fixtures for the catalog tests (RF-22–RF-31). Only tests import this file:
 * invalid dishes must never live in `src/content/` because they would break the site.
 */
import type { RawDishEntry } from './catalog';

/** Data of a valid published dish; each call returns a fresh copy. */
export function validDishData(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Pollo teriyaki',
    description: 'Versión ligera del clásico, con salsa casera sin azúcar añadido.',
    totalMinutes: 30,
    difficulty: 'fácil',
    servings: 2,
    ingredients: [
      { name: 'Contramuslo de pollo', grams: 300 },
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
        { title: 'Base', items: [{ name: 'Huevo', grams: 60 }] },
        { items: [{ name: 'Cebolla', grams: 80 }] },
        { title: 'Salsa', items: [{ name: 'Yogur', grams: 0 }] },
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
