/**
 * Bridge between Astro and the pure catalog logic (plan, section 5). Not pure: it reads the
 * `dishes` and `nutrition` collections and the photos in src/assets/dishes/. All the rules live in
 * src/lib/catalog.ts; this file only wires them up.
 *
 * - Any error in the nutrition table or in a published dish throws ONE Error with every error
 *   (spec 001 RF-22, RF-25; spec 002 RF-5, RF-12, RF-29): it makes `astro build` fail and
 *   shows Astro's error screen in `astro dev`. Table errors count even with only drafts.
 * - Drafts are shown only in `astro dev` (RF-27, RF-28): `astro build` and `astro preview`
 *   are the published site.
 */
import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import {
  formatAllErrors,
  selectVisibleDishes,
  validateCatalog,
  type Catalog,
  type DraftDish,
} from '../lib/catalog';
import type { Dish } from '../lib/dish-schema';
import { validateFoodTable } from '../lib/nutrition-table';

/** Photos of the dishes, keyed by file name (e.g. "pollo-teriyaki.jpg"). */
const photoModules = import.meta.glob<ImageMetadata>('/src/assets/dishes/*.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default',
});
const photos = new Map(
  Object.entries(photoModules).map(([path, image]) => [path.slice(path.lastIndexOf('/') + 1), image]),
);

const includeDrafts = import.meta.env.DEV;

let catalogPromise: Promise<Catalog> | undefined;

async function loadCatalog(): Promise<Catalog> {
  // data/nutrition/foods.yaml: no entry = no file (RF-6); its data may be anything (RF-7).
  const table = await getCollection('nutrition');
  const foods = validateFoodTable(table[0]?.data, { exists: table.length > 0 });
  const entries = await getCollection('dishes');
  const catalog = validateCatalog(
    entries.map(({ id, data }) => ({ id, data })),
    new Set(photos.keys()),
    foods,
  );
  if (foods.errors.length > 0 || catalog.errors.length > 0) {
    throw new Error(`Hay datos no válidos.\n${formatAllErrors(foods.errors, catalog.errors)}`);
  }
  return catalog;
}

/** Validated once per build (or per dev request cycle) and reused by every page. */
function getCatalog(): Promise<Catalog> {
  if (import.meta.env.DEV) return loadCatalog(); // dev: re-read so edits to the YAML show up
  catalogPromise ??= loadCatalog();
  return catalogPromise;
}

/** Dishes for the listing, sorted by name; drafts only in `astro dev`. */
export async function getVisibleDishes(): Promise<(Dish | DraftDish)[]> {
  return selectVisibleDishes(await getCatalog(), { includeDrafts });
}

/** A visible dish by its id (file name), or `undefined` if it does not exist or is hidden. */
export async function getDish(id: string): Promise<Dish | DraftDish | undefined> {
  return (await getVisibleDishes()).find((dish) => dish.id === id);
}

/** The image of a photo file name already validated by the catalog. */
export function getPhoto(fileName: string): ImageMetadata | undefined {
  return photos.get(fileName);
}
