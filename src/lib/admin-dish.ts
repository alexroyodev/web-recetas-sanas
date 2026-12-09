/**
 * Pure admin dish editor logic: types, ingredient flattening, YAML override merging,
 * and full catalog-equivalent validation (spec 011: RF-3, RF-4, RNF-1, RNF-2).
 *
 * 100% pure: zero DOM, zero network, zero file/environment I/O.
 */
import { validateCatalog, type CatalogFoods, type RawDishEntry } from './catalog';
import {
  looksLikeGroup,
  type Difficulty,
  type Dish,
  type Ingredient,
  type IngredientGroup,
} from './dish-schema';
import type { FoodIndex } from './nutrition-table';
import type { RecommendedItem } from './recommended';
import type { StoredDishVideo } from './submissions';
import type { DishTag } from './tags';
import { normalizeText } from './text';
import { watchUrl } from './video-url';

export type EditableIngredientRow = {
  name: string;
  mode: 'grams' | 'toTaste';
  grams?: number;
  food?: string;
  note?: string;
};

/**
 * Editable dish fields stored in `dish_overrides` (never stores `photo`, which stays
 * owned by the YAML file and `src/assets/dishes/`).
 */
export type DishOverrideData = {
  name: string;
  description: string;
  inspiredBy?: string;
  totalMinutes: number;
  difficulty: Difficulty;
  servings: number;
  tags: DishTag[];
  ingredients: Ingredient[];
  steps: string[];
  videos: StoredDishVideo[];
  recommended?: RecommendedItem[];
};

export type ValidateAdminDishOverrideResult =
  | { ok: true; data: DishOverrideData }
  | { ok: false; errors: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFoodIndex(foods: CatalogFoods | FoodIndex): foods is FoodIndex {
  return typeof (foods as FoodIndex).get === 'function';
}

function sanitizeStoredVideo(video: StoredDishVideo): StoredDishVideo {
  const clean: StoredDishVideo = {
    url: video.url,
    creator: video.creator,
  };
  if (video.profile !== undefined) clean.profile = video.profile;
  return clean;
}

function sanitizeRecommendedItem(item: RecommendedItem): RecommendedItem {
  const clean: RecommendedItem = {
    name: item.name,
    url: item.url,
  };
  if (item.note !== undefined) clean.note = item.note;
  return clean;
}

function normalizeIngredient(ingredient: Ingredient): Ingredient {
  const clean: Ingredient = { name: ingredient.name };
  if (ingredient.toTaste === true) {
    clean.toTaste = true;
  } else if (ingredient.grams !== undefined) {
    clean.grams = ingredient.grams;
  }
  const food = normalizeText(ingredient.food);
  if (food !== undefined) clean.food = food;
  const note = normalizeText(ingredient.note);
  if (note !== undefined) clean.note = note;
  return clean;
}

function flattenIngredients(ingredients: Dish['ingredients']): Ingredient[] {
  const result: Ingredient[] = [];
  for (const entry of ingredients) {
    if (looksLikeGroup(entry)) {
      for (const item of (entry as IngredientGroup).items) {
        result.push(normalizeIngredient(item));
      }
    } else {
      result.push(normalizeIngredient(entry as Ingredient));
    }
  }
  return result;
}

/**
 * Converts either a flat `Ingredient[]` or grouped `IngredientGroup[]` into
 * clean flat rows for the admin dish editor (RF-3).
 */
export function flattenDishIngredientsForEditor(
  ingredients: Dish['ingredients'],
): EditableIngredientRow[] {
  return flattenIngredients(ingredients).map((item): EditableIngredientRow => {
    const mode: EditableIngredientRow['mode'] = item.toTaste === true ? 'toTaste' : 'grams';
    const row: EditableIngredientRow = { name: item.name, mode };
    if (mode === 'grams' && item.grams !== undefined) row.grams = item.grams;
    if (typeof item.food === 'string') row.food = item.food;
    if (item.note !== undefined) row.note = item.note;
    return row;
  });
}

/**
 * Applies full admin dish overrides over raw YAML entries before catalog validation (RF-4).
 * Preserves the original entry's `photo` (and `draft` if present) and never mutates inputs.
 */
export function mergeDishOverrides(
  entries: readonly RawDishEntry[],
  overrides: ReadonlyMap<string, DishOverrideData>,
): RawDishEntry[] {
  return entries.map((entry) => {
    const override = overrides.get(entry.id);
    if (!override) return entry;

    const original = isPlainObject(entry.data) ? entry.data : undefined;
    const merged: Record<string, unknown> = {
      name: override.name,
      description: override.description,
      totalMinutes: override.totalMinutes,
      difficulty: override.difficulty,
      servings: override.servings,
      tags: [...override.tags],
      ingredients: override.ingredients.map(normalizeIngredient),
      steps: [...override.steps],
      videos: override.videos.map(sanitizeStoredVideo),
    };

    if (override.inspiredBy !== undefined) {
      merged.inspiredBy = override.inspiredBy;
    }
    if (override.recommended !== undefined) {
      merged.recommended = override.recommended.map(sanitizeRecommendedItem);
    } else if (original && original.recommended !== undefined) {
      merged.recommended = original.recommended;
    }
    if (original && original.photo !== undefined) {
      merged.photo = original.photo;
    }
    if (original && original.draft !== undefined) {
      merged.draft = original.draft;
    }

    return {
      ...entry,
      data: merged,
    };
  });
}

/**
 * Validates a full admin dish override by running `validateCatalog` against the same rules
 * as published dishes (specs 001–006 and `foods.yaml`). Returns normalized `DishOverrideData`
 * (without `photo`, which stays owned by YAML) or all Spanish error messages at once (RF-4).
 */
export function validateAdminDishOverride(
  dishId: string,
  rawOverride: unknown,
  opts: { existingPhoto?: string; foods: CatalogFoods | FoodIndex },
): ValidateAdminDishOverrideResult {
  const availablePhotos = opts.existingPhoto ? new Set([opts.existingPhoto]) : new Set<string>();
  const catalogFoods: CatalogFoods = isFoodIndex(opts.foods)
    ? { index: opts.foods, linkIndex: opts.foods }
    : opts.foods;

  let merged: unknown = rawOverride;
  if (isPlainObject(rawOverride)) {
    const copy: Record<string, unknown> = { ...rawOverride };
    delete copy.draft;
    delete copy.photo;
    if (opts.existingPhoto !== undefined) {
      copy.photo = opts.existingPhoto;
    }
    merged = copy;
  }

  const catalog = validateCatalog([{ id: dishId, data: merged }], availablePhotos, catalogFoods);
  if (catalog.errors.length > 0 || catalog.published.length === 0) {
    return {
      ok: false,
      errors: catalog.errors.map((err) =>
        err.fieldLabel ? `${err.fieldLabel}: ${err.message}` : err.message,
      ),
    };
  }

  const dish = catalog.published[0]!;
  const data: DishOverrideData = {
    name: dish.name,
    description: dish.description,
    totalMinutes: dish.totalMinutes,
    difficulty: dish.difficulty,
    servings: dish.servings,
    tags: [...dish.tags],
    ingredients: flattenIngredients(dish.ingredients),
    steps: [...dish.steps],
    videos: dish.videos.map((video): StoredDishVideo => {
      const stored: StoredDishVideo = {
        url: watchUrl(video.url),
        creator: video.creator,
      };
      if (video.profile !== undefined) stored.profile = video.profile;
      return stored;
    }),
  };

  if (dish.inspiredBy !== undefined) {
    data.inspiredBy = dish.inspiredBy;
  }
  if (
    dish.recommended.length > 0 ||
    (isPlainObject(rawOverride) && Object.hasOwn(rawOverride, 'recommended'))
  ) {
    data.recommended = dish.recommended.map(sanitizeRecommendedItem);
  }

  return { ok: true, data };
}
