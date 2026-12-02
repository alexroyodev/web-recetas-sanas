/**
 * Pure catalog search, filtering, selectable-ingredient collection, and URL param
 * synchronization (spec 006: RF-6 through RF-17).
 *
 * Safe to bundle in browser client scripts: zero DOM, zero network, zero I/O,
 * importing only from `./exact` and `./tags` plus standard `URLSearchParams`.
 */
import { compareExact, deserializeExact, fromNumber } from './exact';
import { DISH_TAGS, type DishTag } from './tags';

export const SORT_OPTIONS = ['az', 'kcal-asc', 'protein-desc', 'time-asc'] as const;

export type SortOption = (typeof SORT_OPTIONS)[number];

export const SORT_LABELS: Record<SortOption, string> = {
  az: 'Nombre (A–Z)',
  'kcal-asc': 'Menos kcal / 100 g',
  'protein-desc': 'Más proteína / 100 g',
  'time-asc': 'Más rápidos',
};

const VALID_SORT_SET: ReadonlySet<string> = new Set(SORT_OPTIONS);

export function isSortOption(value: string | undefined | null): value is SortOption {
  return typeof value === 'string' && VALID_SORT_SET.has(value);
}

export type SerializedPer100g = {
  kcal: [string, string];
  protein: [string, string];
  carbs: [string, string];
  fat: [string, string];
};

export type FilterableDish = {
  id: string;
  name?: string;
  /** Searchable text combining dish name, description, and inspiration restaurant. */
  searchText: string;
  tags: readonly DishTag[];
  ingredientIds: readonly string[];
  per100g?: SerializedPer100g;
  totalMinutes?: number;
};

export type SelectableIngredient = {
  id: string;
  label: string;
};

export type FilterState = {
  query: string;
  tags: DishTag[];
  includeIngredients: string[];
  excludeIngredients: string[];
  maxKcal?: number;
  minProtein?: number;
  maxCarbs?: number;
  maxFat?: number;
  sort: SortOption;
};

export const EMPTY_FILTER_STATE: Readonly<FilterState> = Object.freeze({
  query: '',
  tags: [],
  includeIngredients: [],
  excludeIngredients: [],
  sort: 'az',
});

const PARAM_KEYS = {
  query: 'q',
  tags: 'tematica',
  includeIngredients: 'incluir',
  excludeIngredients: 'excluir',
  maxKcal: 'maxKcal',
  minProtein: 'minProteina',
  maxCarbs: 'maxHidratos',
  maxFat: 'maxGrasa',
  sort: 'orden',
} as const;

function isValidLimit(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function uniqueItems<T>(items: readonly T[]): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  for (const item of items) {
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result;
}

/**
 * Normalizes text for accent- and case-insensitive search:
 * strips diacritics (NFD), lowercases, trims, and collapses internal whitespace.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Collects unique food IDs referenced by the given dishes, maps each to `{ id, label }`
 * using the food table, and sorts alphabetically in Spanish (`es`).
 */
export function collectSelectableIngredients(
  dishes: readonly {
    readonly ingredientIds?: readonly string[];
    readonly ingredientFoodIds?: readonly string[];
  }[],
  foods: ReadonlyMap<string, { readonly name: string }>,
): SelectableIngredient[] {
  const seen = new Set<string>();
  const result: SelectableIngredient[] = [];

  for (const dish of dishes) {
    const ids = dish.ingredientIds ?? dish.ingredientFoodIds ?? [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      const food = foods.get(id);
      if (!food) continue;
      seen.add(id);
      result.push({ id, label: food.name });
    }
  }

  result.sort((a, b) => {
    const byLabel = a.label.localeCompare(b.label, 'es');
    return byLabel !== 0 ? byLabel : a.id.localeCompare(b.id, 'es');
  });

  return result;
}

/** Returns true when at least one valid filter criterion is active. */
export function hasActiveFilters(state: Readonly<FilterState>): boolean {
  return (
    normalizeSearchText(state.query) !== '' ||
    state.tags.length > 0 ||
    state.includeIngredients.length > 0 ||
    state.excludeIngredients.length > 0 ||
    isValidLimit(state.maxKcal) ||
    isValidLimit(state.minProtein) ||
    isValidLimit(state.maxCarbs) ||
    isValidLimit(state.maxFat)
  );
}

/**
 * Evaluates whether a dish satisfies all active filter groups (AND across groups):
 * - text search (accent/case-insensitive substring)
 * - tags (OR)
 * - include ingredients (OR)
 * - exclude ingredients (NONE; wins if also included)
 * - nutritional limits per 100 g (AND, exact BigInt comparison; dishes without per100g are hidden)
 */
export function matchesFilters(dish: FilterableDish, state: Readonly<FilterState>): boolean {
  const normalizedQuery = normalizeSearchText(state.query);
  if (normalizedQuery !== '' && !normalizeSearchText(dish.searchText).includes(normalizedQuery)) {
    return false;
  }

  if (state.tags.length > 0 && !state.tags.some((tag) => dish.tags.includes(tag))) {
    return false;
  }

  if (
    state.includeIngredients.length > 0 &&
    !state.includeIngredients.some((id) => dish.ingredientIds.includes(id))
  ) {
    return false;
  }

  if (
    state.excludeIngredients.length > 0 &&
    state.excludeIngredients.some((id) => dish.ingredientIds.includes(id))
  ) {
    return false;
  }

  const hasMaxKcal = isValidLimit(state.maxKcal);
  const hasMinProtein = isValidLimit(state.minProtein);
  const hasMaxCarbs = isValidLimit(state.maxCarbs);
  const hasMaxFat = isValidLimit(state.maxFat);

  if (hasMaxKcal || hasMinProtein || hasMaxCarbs || hasMaxFat) {
    if (!dish.per100g) return false;
    if (hasMaxKcal && compareExact(deserializeExact(dish.per100g.kcal), fromNumber(state.maxKcal!)) > 0) {
      return false;
    }
    if (
      hasMinProtein &&
      compareExact(deserializeExact(dish.per100g.protein), fromNumber(state.minProtein!)) < 0
    ) {
      return false;
    }
    if (hasMaxCarbs && compareExact(deserializeExact(dish.per100g.carbs), fromNumber(state.maxCarbs!)) > 0) {
      return false;
    }
    if (hasMaxFat && compareExact(deserializeExact(dish.per100g.fat), fromNumber(state.maxFat!)) > 0) {
      return false;
    }
  }

  return true;
}

/** Returns the IDs of all dishes matching the filter state, preserving input order. */
export function filterDishIds(dishes: readonly FilterableDish[], state: Readonly<FilterState>): string[] {
  return dishes.filter((dish) => matchesFilters(dish, state)).map((dish) => dish.id);
}

function compareDishNames(a: FilterableDish, b: FilterableDish): number {
  const nameA = a.name ?? a.id;
  const nameB = b.name ?? b.id;
  const byName = nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
  return byName !== 0 ? byName : a.id.localeCompare(b.id, 'es');
}

/**
 * Returns all dish IDs sorted deterministically according to `sort` (spec 008: RF-1, RF-2):
 * - `'az'`: Spanish alphabetical order on `name ?? id`
 * - `'kcal-asc'`: ascending exact `per100g.kcal` (dishes without `per100g` last)
 * - `'protein-desc'`: descending exact `per100g.protein` (dishes without `per100g` last)
 * - `'time-asc'`: ascending `totalMinutes` (dishes without `totalMinutes` last)
 * Ties are always broken by Spanish alphabetical name.
 */
export function sortDishIds(dishes: readonly FilterableDish[], sort: SortOption): string[] {
  const copy = [...dishes];

  copy.sort((a, b) => {
    if (sort === 'kcal-asc') {
      if (!a.per100g && !b.per100g) return compareDishNames(a, b);
      if (!a.per100g) return 1;
      if (!b.per100g) return -1;
      const cmp = compareExact(deserializeExact(a.per100g.kcal), deserializeExact(b.per100g.kcal));
      return cmp !== 0 ? cmp : compareDishNames(a, b);
    }

    if (sort === 'protein-desc') {
      if (!a.per100g && !b.per100g) return compareDishNames(a, b);
      if (!a.per100g) return 1;
      if (!b.per100g) return -1;
      const cmp = compareExact(
        deserializeExact(b.per100g.protein),
        deserializeExact(a.per100g.protein),
      );
      return cmp !== 0 ? cmp : compareDishNames(a, b);
    }

    if (sort === 'time-asc') {
      const hasA = typeof a.totalMinutes === 'number' && Number.isFinite(a.totalMinutes);
      const hasB = typeof b.totalMinutes === 'number' && Number.isFinite(b.totalMinutes);
      if (!hasA && !hasB) return compareDishNames(a, b);
      if (!hasA) return 1;
      if (!hasB) return -1;
      const cmp = a.totalMinutes! - b.totalMinutes!;
      return cmp !== 0 ? cmp : compareDishNames(a, b);
    }

    return compareDishNames(a, b);
  });

  return copy.map((dish) => dish.id);
}

/** Serializes active filters and non-default sort into `URLSearchParams`, omitting empty/invalid entries. */
export function serializeFilterParams(state: Readonly<FilterState>): URLSearchParams {
  const params = new URLSearchParams();

  const trimmedQuery = state.query.trim();
  if (trimmedQuery !== '') {
    params.set(PARAM_KEYS.query, trimmedQuery);
  }

  const tags = uniqueItems(state.tags);
  if (tags.length > 0) {
    params.set(PARAM_KEYS.tags, tags.join(','));
  }

  const include = uniqueItems(state.includeIngredients);
  if (include.length > 0) {
    params.set(PARAM_KEYS.includeIngredients, include.join(','));
  }

  const exclude = uniqueItems(state.excludeIngredients);
  if (exclude.length > 0) {
    params.set(PARAM_KEYS.excludeIngredients, exclude.join(','));
  }

  if (isValidLimit(state.maxKcal)) params.set(PARAM_KEYS.maxKcal, String(state.maxKcal));
  if (isValidLimit(state.minProtein)) params.set(PARAM_KEYS.minProtein, String(state.minProtein));
  if (isValidLimit(state.maxCarbs)) params.set(PARAM_KEYS.maxCarbs, String(state.maxCarbs));
  if (isValidLimit(state.maxFat)) params.set(PARAM_KEYS.maxFat, String(state.maxFat));
  if (isSortOption(state.sort) && state.sort !== 'az') {
    params.set(PARAM_KEYS.sort, state.sort);
  }

  return params;
}

function parseListParam<T extends string>(
  params: URLSearchParams,
  key: string,
  allowed: ReadonlySet<T>,
): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  for (const rawValue of params.getAll(key)) {
    for (const part of rawValue.split(',')) {
      const trimmed = part.trim() as T;
      if (trimmed === '' || !allowed.has(trimmed) || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function parseNonNegativeNumberParam(params: URLSearchParams, key: string): number | undefined {
  const raw = params.get(key)?.trim();
  if (!raw) return undefined;
  const value = Number(raw);
  return isValidLimit(value) ? value : undefined;
}

/**
 * Restores a `FilterState` from URL query parameters, ignoring unknown, invalid,
 * non-numeric, or negative values without throwing (RF-17).
 */
export function parseFilterParams(
  params: URLSearchParams | string,
  options: { validTags?: readonly DishTag[]; validIngredients: readonly string[] },
): FilterState {
  const searchParams = typeof params === 'string' ? new URLSearchParams(params) : params;
  const validTagSet = new Set<DishTag>(options.validTags ?? DISH_TAGS);
  const validIngredientSet = new Set<string>(options.validIngredients);

  const rawSort = searchParams.get(PARAM_KEYS.sort)?.trim();
  const sort: SortOption = isSortOption(rawSort) ? rawSort : 'az';

  const result: FilterState = {
    query: searchParams.get(PARAM_KEYS.query)?.trim() ?? '',
    tags: parseListParam(searchParams, PARAM_KEYS.tags, validTagSet),
    includeIngredients: parseListParam(searchParams, PARAM_KEYS.includeIngredients, validIngredientSet),
    excludeIngredients: parseListParam(searchParams, PARAM_KEYS.excludeIngredients, validIngredientSet),
    sort,
  };

  const maxKcal = parseNonNegativeNumberParam(searchParams, PARAM_KEYS.maxKcal);
  const minProtein = parseNonNegativeNumberParam(searchParams, PARAM_KEYS.minProtein);
  const maxCarbs = parseNonNegativeNumberParam(searchParams, PARAM_KEYS.maxCarbs);
  const maxFat = parseNonNegativeNumberParam(searchParams, PARAM_KEYS.maxFat);

  if (maxKcal !== undefined) result.maxKcal = maxKcal;
  if (minProtein !== undefined) result.minProtein = minProtein;
  if (maxCarbs !== undefined) result.maxCarbs = maxCarbs;
  if (maxFat !== undefined) result.maxFat = maxFat;

  return result;
}

/** Formats the accessible dish result count in Spanish (RF-7). */
export function formatResultCount(shown: number, total: number, hasFilters: boolean): string {
  const unit = total === 1 ? 'plato' : 'platos';
  return hasFilters ? `Mostrando ${shown} de ${total} ${unit}` : `${total} ${unit}`;
}
