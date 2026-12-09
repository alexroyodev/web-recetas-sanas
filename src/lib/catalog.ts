/**
 * Catalog validation (RF-4, RF-22–RF-25; spec 002, RF-9–RF-13). Pure: receives the raw
 * entries of the collection, the names of the photo files that exist and the nutrition table
 * already validated; no DOM, network or file access.
 * Never throws: every error of every dish is collected (RF-25); the Astro bridge decides
 * what to do with them.
 */
import {
  dishFieldSchemas,
  draftIngredientGroupSchema,
  draftIngredientSchema,
  looksLikeGroup,
  publishedDishSchema,
  type Dish,
  type Ingredient,
  type IngredientGroup,
} from './dish-schema';
import type { LegalIssue } from './legal';
import { buildNutrition } from './nutrition';
import { resolveFoodRef, type FoodTable, type FoodValidationError } from './nutrition-table';
import { draftRecommended, validateRecommended } from './recommended';
import { draftTags, validateTags, type DishTag } from './tags';
import { compareDishNames, nameKey, normalizeText } from './text';
import { draftVideos, validateVideos } from './videos';

/**
 * The nutrition table as the catalog needs it (spec 002): `linkIndex` to check the food of
 * each ingredient and `index` (valid foods) to calculate.
 */
export type CatalogFoods = Pick<FoodTable, 'index' | 'linkIndex'>;

/**
 * One dish file as the content collection gives it; `id` is the file name. `data` is
 * whatever the YAML holds: usually a set of fields, but an empty file gives `undefined`
 * and a file with only a text, a number or a list gives that value (reported as an error).
 */
export type RawDishEntry = { id: string; data: unknown };

export type ValidationError = {
  dishId: string;
  /** Present only when the dish has a usable name; otherwise it is named by its id (RF-24). */
  dishName?: string;
  /** Path of the failing field as written in the YAML, e.g. `ingredients.1.title` ('' = whole dish). */
  field: string;
  /** Readable Spanish name of the field, e.g. `grupo 2: título` or `paso 3`. */
  fieldLabel: string;
  message: string;
};

/**
 * The fields of a draft as shown in the local development view (RF-28–RF-30): only its valid
 * fields; a missing or invalid field is simply absent (also `videos` and `tags` when none is left).
 */
export type DraftFields = { id: string; isDraft: true } & Partial<
  Omit<Dish, 'id' | 'draft' | 'nutrition' | 'ingredientFoodIds'>
>;

/**
 * A draft in the catalog: its valid fields plus its macros, calculated from its raw data
 * (spec 002, RF-25–RF-28), or the "Macros incompletas" text, plus `tags` and `ingredientFoodIds`
 * (spec 006, RF-3, RF-10, RF-11).
 */
export type DraftDish = DraftFields & {
  nutrition: Dish['nutrition'];
  tags: DishTag[];
  ingredientFoodIds: string[];
};

export type Catalog = { published: Dish[]; drafts: DraftDish[]; errors: ValidationError[] };

type Path = readonly PropertyKey[];

const FIELD_LABELS: Record<string, string> = {
  name: 'nombre',
  description: 'descripción',
  totalMinutes: 'tiempo total',
  difficulty: 'dificultad',
  servings: 'raciones',
  inspiredBy: 'restaurante',
  photo: 'foto',
  ingredients: 'ingredientes',
  steps: 'pasos',
  draft: 'borrador',
  videos: 'vídeos',
  tags: 'temáticas',
  recommended: 'recomendados',
};

const INGREDIENT_LABELS: Record<string, string> = {
  name: 'nombre',
  grams: 'gramos',
  toTaste: 'al gusto',
  note: 'nota',
  food: 'alimento',
};

/** Fields of a creator video (spec 003, RF-14); an unknown key is shown as written. */
const VIDEO_LABELS: Record<string, string> = {
  url: 'dirección',
  creator: 'creador',
  profile: 'perfil',
};

/** Fields of a recommended product (spec 012, RF-5); an unknown key is shown as written. */
const RECOMMENDED_LABELS: Record<string, string> = {
  name: 'nombre',
  url: 'dirección',
  note: 'nota',
};

const GROUP_LABELS: Record<string, string> = {
  title: 'título',
  items: 'ingredientes',
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function itemAt(list: unknown, index: PropertyKey): unknown {
  return Array.isArray(list) && typeof index === 'number' ? list[index] : undefined;
}

function position(index: PropertyKey): string {
  return typeof index === 'number' ? String(index + 1) : String(index);
}

function withSubfield(base: string, key: PropertyKey | undefined, labels: Record<string, string>): string {
  if (key === undefined) return base;
  // Own keys only: an unknown key such as "constructor" must not pick up an object method.
  const name = String(key);
  return `${base}: ${Object.hasOwn(labels, name) ? labels[name] : name}`;
}

/** Number of ingredients an entry of the ingredient list holds: a group, its items; otherwise 1. */
function ingredientCount(entry: unknown): number {
  if (!looksLikeGroup(entry)) return 1;
  const items = asRecord(entry).items;
  return Array.isArray(items) ? items.length : 0;
}

/**
 * Position of an ingredient among all the ingredients of the dish, counting from 1 in recipe
 * order, also inside the groups (spec 002, RF-13).
 */
function globalPosition(entries: unknown, entryIndex: number, itemIndex?: number): number {
  const before = Array.isArray(entries) ? entries.slice(0, entryIndex) : [];
  return before.reduce<number>((sum, entry) => sum + ingredientCount(entry), 0) + (itemIndex ?? 0) + 1;
}

/**
 * "ingrediente 2 ("Sal"): gramos" — by position, plus its name when it has one. Without a
 * name (or when it is not an ingredient with data) it is named by its position among all the
 * ingredients of the dish: "ingrediente (sin nombre, n.º 5)" (spec 002, RF-13).
 */
function ingredientLabel(ingredient: unknown, index: PropertyKey, globalIndex: number, rest: Path): string {
  const name = normalizeText(asRecord(ingredient).name);
  const base = name ? `ingrediente ${position(index)} ("${name}")` : `ingrediente (sin nombre, n.º ${globalIndex})`;
  return withSubfield(base, rest[0], INGREDIENT_LABELS);
}

/**
 * Readable name of a field path. Groups are named by their title, or by their position
 * when the title is missing ("grupo 2"), so the author can find them in the file.
 */
function describeField(path: Path, data: unknown): string {
  const [key, index, ...rest] = path;
  if (key === undefined) return 'plato';
  const keyName = String(key);
  const topLabel = Object.hasOwn(FIELD_LABELS, keyName) ? FIELD_LABELS[keyName]! : keyName;
  if (index === undefined) return topLabel;
  if (key === 'steps') return `paso ${position(index)}`;
  // "vídeo 2: dirección" (spec 003, RF-14).
  if (key === 'videos') return withSubfield(`vídeo ${position(index)}`, rest[0], VIDEO_LABELS);
  // "recomendado 2: dirección" (spec 012, RF-5).
  if (key === 'recommended') return withSubfield(`recomendado ${position(index)}`, rest[0], RECOMMENDED_LABELS);
  // "temáticas 2" (spec 006, RF-2).
  if (key === 'tags') return `temáticas ${position(index)}`;
  if (key !== 'ingredients') return [topLabel, ...path.slice(1).map(String)].join('.');

  const entries = asRecord(data).ingredients;
  const entry = itemAt(entries, index);
  const entryIndex = typeof index === 'number' ? index : 0;
  if (!looksLikeGroup(entry)) return ingredientLabel(entry, index, globalPosition(entries, entryIndex), rest);

  const group = asRecord(entry);
  const title = normalizeText(group.title);
  const groupName = title ? `grupo "${title}"` : `grupo ${position(index)}`;
  const [groupKey, itemIndex, ...itemRest] = rest;
  if (groupKey === 'items' && itemIndex !== undefined) {
    const globalIndex = globalPosition(entries, entryIndex, typeof itemIndex === 'number' ? itemIndex : 0);
    return `${groupName}, ${ingredientLabel(itemAt(group.items, itemIndex), itemIndex, globalIndex, itemRest)}`;
  }
  return withSubfield(groupName, groupKey, GROUP_LABELS);
}

/**
 * Food links of the ingredients of a published dish (spec 002, RF-9, RF-10), with the path
 * of each `food` key. Walks the raw list entry by entry even when the schema failed (a mixed
 * list, other fields…), so every error shows up at once (RF-12). An entry that is not an
 * ingredient with data adds nothing: the schema already reports it.
 *
 * - An ingredient that counts (not "al gusto") without a food → "sin alimento".
 * - Any ingredient, "al gusto" too, with a food that does not exist → "alimento no encontrado: <id>".
 */
function linkErrors(ingredients: unknown, foods: CatalogFoods): { path: Path; message: string }[] {
  if (!Array.isArray(ingredients)) return [];
  const errors: { path: Path; message: string }[] = [];
  const check = (ingredient: unknown, path: Path) => {
    if (typeof ingredient !== 'object' || ingredient === null || Array.isArray(ingredient)) return;
    const { food, toTaste } = ingredient as Record<string, unknown>;
    const ref = resolveFoodRef(food, foods.linkIndex);
    if (ref.kind === 'notFound') errors.push({ path: [...path, 'food'], message: `alimento no encontrado: ${ref.shown}` });
    else if (ref.kind === 'none' && toTaste !== true) errors.push({ path: [...path, 'food'], message: 'sin alimento' });
  };
  ingredients.forEach((entry, index) => {
    if (!looksLikeGroup(entry)) return check(entry, ['ingredients', index]);
    const items = asRecord(entry).items;
    if (Array.isArray(items)) items.forEach((item, itemIndex) => check(item, ['ingredients', index, 'items', itemIndex]));
  });
  return errors;
}

/**
 * Distinct valid food IDs referenced by any ingredient of a dish (flat or grouped, with
 * grams or "al gusto"), preserving order of first appearance (spec 006, RF-10, RF-11).
 */
function collectIngredientFoodIds(ingredients: unknown, index: CatalogFoods['index']): string[] {
  if (!Array.isArray(ingredients)) return [];
  const ids: string[] = [];
  const seen = new Set<string>();
  const add = (ingredient: unknown) => {
    if (typeof ingredient !== 'object' || ingredient === null || Array.isArray(ingredient)) return;
    const ref = resolveFoodRef((ingredient as Record<string, unknown>).food, index);
    if (ref.kind !== 'found' || seen.has(ref.food.id)) return;
    seen.add(ref.food.id);
    ids.push(ref.food.id);
  };
  for (const entry of ingredients) {
    if (!looksLikeGroup(entry)) {
      add(entry);
      continue;
    }
    const items = asRecord(entry).items;
    if (Array.isArray(items)) items.forEach(add);
  }
  return ids;
}

/**
 * Validates the published dishes (RF-22–RF-25): strict schema, food links (spec 002, RF-9,
 * RF-10), creator videos (spec 003, RF-14–RF-17; a valid dish keeps them in `videos`),
 * photo existence (RF-4) and repeated names among published dishes (RF-23). Errors
 * come in dish order, every error of a dish together. Published dishes are sorted by name (RF-20).
 *
 * Entries with `draft: true` skip every check, including repeated names and food links, and go
 * to `drafts` through `toDraftView` plus `buildNutrition` (RF-29; spec 002, RF-25–RF-29). With `draft: false` the
 * same entry gets every check (RF-31).
 * An entry that is not a set of fields (empty file, a text, a list…) has no `draft` to read,
 * so it is checked as a published dish and reported as one error of the whole dish.
 */
export function validateCatalog(
  entries: readonly RawDishEntry[],
  availablePhotos: ReadonlySet<string>,
  foods: CatalogFoods,
): Catalog {
  const errorsByEntry: ValidationError[][] = entries.map(() => []);
  const candidates: { index: number; dish?: Omit<Dish, 'nutrition'>; name?: string }[] = [];
  const drafts: DraftDish[] = [];

  entries.forEach(({ id, data: rawData }, index) => {
    const data = asRecord(rawData);
    if (data.draft === true) {
      drafts.push({
        ...toDraftView(entries[index]!, availablePhotos),
        tags: draftTags(data.tags),
        ingredientFoodIds: collectIngredientFoodIds(data.ingredients, foods.index),
        nutrition: buildNutrition(rawData, foods.index),
      });
      return;
    }

    const dishName = normalizeText(data.name);
    const errors = errorsByEntry[index]!;
    const addError = (path: Path, message: string) => {
      errors.push({
        dishId: id,
        ...(dishName === undefined ? {} : { dishName }),
        field: path.map(String).join('.'),
        fieldLabel: describeField(path, rawData),
        message,
      });
    };

    const result = publishedDishSchema.safeParse(rawData);
    if (!result.success) {
      for (const issue of result.error.issues) addError(issue.path, issue.message);
    }
    for (const { path, message } of linkErrors(data.ingredients, foods)) addError(path, message);

    // Checked even when other fields fail, so every error shows up at once (RF-25).
    const photo = dishFieldSchemas.photo.safeParse(data.photo);
    if (photo.success && photo.data !== undefined && !availablePhotos.has(photo.data)) {
      addError(['photo'], `la foto "${photo.data}" no existe en el proyecto`);
    }

    // Creator videos (spec 003, RF-14–RF-17), checked apart from the schema (plan, decision 2).
    const videos = validateVideos(data.videos);
    for (const { path, message } of videos.issues) addError(path, message);

    // Dish tags (spec 006, RF-1, RF-2), checked apart from the schema like videos.
    const tags = validateTags(data.tags);
    for (const { path, message } of tags.issues) addError(path, message);

    // Recommended products / affiliate links (spec 012, RF-5), checked apart from the schema.
    const recommended = validateRecommended(data.recommended);
    for (const { path, message } of recommended.issues) addError(path, message);

    candidates.push({
      index,
      name: dishName,
      dish: result.success
        ? {
            id,
            ...result.data,
            videos: videos.videos,
            tags: tags.tags,
            recommended: recommended.items,
            ingredientFoodIds: collectIngredientFoodIds(data.ingredients, foods.index),
          }
        : undefined,
    });
  });

  // RF-23: same name ignoring case and accents (ñ ≠ n), only among published dishes.
  const byName = new Map<string, typeof candidates>();
  for (const candidate of candidates) {
    if (candidate.name === undefined) continue;
    const key = nameKey(candidate.name);
    byName.set(key, [...(byName.get(key) ?? []), candidate]);
  }
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const ids = group.map(({ index }) => entries[index]!.id).join(', ');
    for (const { index, name } of group) {
      errorsByEntry[index]!.push({
        dishId: entries[index]!.id,
        dishName: name,
        field: 'name',
        fieldLabel: FIELD_LABELS.name!,
        message: `el nombre "${name}" se repite en los platos: ${ids}`,
      });
    }
  }

  // Only a dish without errors gets its macros: its data are then valid, so it never gets
  // "Macros incompletas" (spec 002, RF-14).
  const published = candidates
    .filter(({ index, dish }) => dish !== undefined && errorsByEntry[index]!.length === 0)
    .map(({ index, dish }): Dish => ({ ...dish!, nutrition: buildNutrition(entries[index]!.data, foods.index) }))
    .sort((a, b) => compareDishNames(a.name, b.name) || a.id.localeCompare(b.id));

  return { published, drafts, errors: errorsByEntry.flat() };
}

/** The parsed value when it is valid, otherwise `undefined` (RF-29: treated as not given). */
function validOrUndefined<T>(schema: { safeParse(value: unknown): { success: boolean; data?: T } }, value: unknown): T | undefined {
  const result = schema.safeParse(value);
  return result.success ? result.data : undefined;
}

function validIngredients(list: readonly unknown[]): Ingredient[] {
  return list.flatMap((item) => {
    // A draft ignores unknown keys of its ingredients (spec 002, RF-28).
    const ingredient = validOrUndefined<Ingredient>(draftIngredientSchema, item);
    return ingredient === undefined ? [] : [ingredient];
  });
}

/**
 * Valid ingredients of a draft: the valid ones of a single list, or the groups with a valid
 * title and at least 1 valid ingredient. A mixed list, or one with nothing valid left, counts
 * as not given.
 */
function draftIngredients(value: unknown): Dish['ingredients'] | undefined {
  if (!Array.isArray(value)) return undefined;
  const groupCount = value.filter(looksLikeGroup).length;
  if (groupCount > 0 && groupCount < value.length) return undefined;

  const ingredients =
    groupCount === 0
      ? validIngredients(value)
      : value.flatMap((entry) => {
          const group = asRecord(entry);
          const items = Array.isArray(group.items) ? validIngredients(group.items) : [];
          const parsed = validOrUndefined<IngredientGroup>(draftIngredientGroupSchema, { title: group.title, items });
          return parsed === undefined ? [] : [parsed];
        });
  return ingredients.length > 0 ? (ingredients as Dish['ingredients']) : undefined;
}

/** Non-empty steps of a draft, trimmed; none left counts as not given. */
function draftSteps(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const steps = value.flatMap((step) => {
    const text = normalizeText(step);
    return text === undefined ? [] : [text];
  });
  return steps.length > 0 ? steps : undefined;
}

function nonEmpty<T>(list: T[]): T[] | undefined {
  return list.length > 0 ? list : undefined;
}

/**
 * Draft view (RF-29, RF-30): each field is checked on its own with the same rules as a
 * published dish (plan, decision 2). Missing or invalid fields are left out instead of
 * producing errors; the photo is kept only when it is local and exists (RF-3, RF-4).
 */
export function toDraftView(entry: RawDishEntry, availablePhotos: ReadonlySet<string>): DraftFields {
  const data = asRecord(entry.data);
  const photo = validOrUndefined<string | undefined>(dishFieldSchemas.photo, data.photo);
  const fields: Omit<DraftFields, 'id' | 'isDraft'> = {
    name: validOrUndefined(dishFieldSchemas.name, data.name),
    description: validOrUndefined(dishFieldSchemas.description, data.description),
    totalMinutes: validOrUndefined(dishFieldSchemas.totalMinutes, data.totalMinutes),
    difficulty: validOrUndefined(dishFieldSchemas.difficulty, data.difficulty),
    servings: validOrUndefined(dishFieldSchemas.servings, data.servings),
    inspiredBy: validOrUndefined(dishFieldSchemas.inspiredBy, data.inspiredBy),
    photo: photo !== undefined && availablePhotos.has(photo) ? photo : undefined,
    ingredients: draftIngredients(data.ingredients),
    steps: draftSteps(data.steps),
    // Spec 003, RF-18, RF-19: only the valid videos; none left counts as not given.
    videos: nonEmpty(draftVideos(data.videos)),
    // Spec 006, RF-3: only the valid deduplicated tags; none left counts as not given.
    tags: nonEmpty(draftTags(data.tags)),
    // Spec 012, RF-5: only the valid recommended products; none left counts as not given.
    recommended: nonEmpty(draftRecommended(data.recommended)),
  };
  // Absent rather than `undefined`, so the view only carries the fields that can be shown.
  const present = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
  return { id: entry.id, isDraft: true, ...present };
}

/**
 * Dishes to list (RF-20, RF-27, RF-28, RF-30). Without drafts (published site): only the
 * published dishes. With drafts (local development view): published dishes and drafts sorted
 * together by name; drafts without a name go last, ordered by id.
 */
export function selectVisibleDishes(catalog: Catalog, opts: { includeDrafts: boolean }): (Dish | DraftDish)[] {
  if (!opts.includeDrafts) return [...catalog.published];
  return [...catalog.published, ...catalog.drafts].sort((a, b) => {
    const byName =
      a.name === undefined || b.name === undefined
        ? Number(a.name === undefined) - Number(b.name === undefined) // unnamed last
        : compareDishNames(a.name, b.name);
    return byName || a.id.localeCompare(b.id);
  });
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** `<campo> [<ruta>]`, or only `<campo>` for an error of the whole dish or food. */
function errorPlace(field: string, fieldLabel: string): string {
  return field === '' ? fieldLabel : `${fieldLabel} [${field}]`;
}

function dishErrorLine({ dishId, dishName, field, fieldLabel, message }: ValidationError): string {
  const dish = dishName === undefined ? `Plato ${dishId}` : `Plato "${dishName}" (${dishId})`;
  return `- ${dish}: ${errorPlace(field, fieldLabel)} — ${message}`;
}

/**
 * `- <alimento>: <campo> [<ruta>] — <mensaje>`. An error of the whole table names it only
 * once: `- tabla nutricional — debe ser una lista de alimentos`.
 */
function foodErrorLine({ foodLabel, field, fieldLabel, message }: FoodValidationError): string {
  const where = field === '' && fieldLabel === foodLabel ? foodLabel : `${foodLabel}: ${errorPlace(field, fieldLabel)}`;
  return `- ${where} — ${message}`;
}

/**
 * A single text with every error (RF-25), one line each:
 * `- Plato "<nombre>" (<id>): <campo> [<ruta>] — <mensaje>`, or `- Plato <id>: …` when the
 * dish has no name (RF-24). Empty text when there are no errors.
 */
export function formatValidationErrors(errors: readonly ValidationError[]): string {
  if (errors.length === 0) return '';
  const dishCount = new Set(errors.map((error) => error.dishId)).size;
  const header = `${plural(errors.length, 'error', 'errores')} en ${plural(dishCount, 'plato', 'platos')}:`;
  return [header, ...errors.map(dishErrorLine)].join('\n');
}

/**
 * `- <etiqueta>: <campo> — <mensaje>`, or `- <etiqueta> — <mensaje>` for an error of a whole
 * text. Issues never carry the owner's name or email (spec 004, RF-15).
 */
function legalErrorLine({ label, field, message }: LegalIssue): string {
  return field === '' ? `- ${label} — ${message}` : `- ${label}: ${field} — ${message}`;
}

/** "a", "a y b", "a, b y c". */
function joinParts(parts: readonly string[]): string {
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`;
}

/**
 * Every error of the legal information, the nutrition table and the dishes in a single text
 * (spec 002, RF-12; spec 004, RF-12, RF-14). Header
 * `N errores: W en la información legal, X en la tabla nutricional y Y en Z platos` (a part
 * with no errors is left out), then the legal lines, the table lines and the dish lines, in
 * the format of `formatValidationErrors`. Empty text when there are no errors.
 */
export function formatAllErrors(
  foodErrors: readonly FoodValidationError[],
  dishErrors: readonly ValidationError[],
  legalErrors: readonly LegalIssue[] = [],
): string {
  const total = legalErrors.length + foodErrors.length + dishErrors.length;
  if (total === 0) return '';
  const dishCount = new Set(dishErrors.map((error) => error.dishId)).size;
  const parts = [
    ...(legalErrors.length > 0 ? [`${legalErrors.length} en la información legal`] : []),
    ...(foodErrors.length > 0 ? [`${foodErrors.length} en la tabla nutricional`] : []),
    ...(dishErrors.length > 0 ? [`${dishErrors.length} en ${plural(dishCount, 'plato', 'platos')}`] : []),
  ];
  const header = `${plural(total, 'error', 'errores')}: ${joinParts(parts)}`;
  return [
    header,
    ...legalErrors.map(legalErrorLine),
    ...foodErrors.map(foodErrorLine),
    ...dishErrors.map(dishErrorLine),
  ].join('\n');
}
