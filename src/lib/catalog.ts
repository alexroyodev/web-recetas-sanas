/**
 * Catalog validation (RF-4, RF-22–RF-25). Pure: receives the raw entries of the
 * collection and the names of the photo files that exist; no DOM, network or file access.
 * Never throws: every error of every dish is collected (RF-25); the Astro bridge decides
 * what to do with them.
 */
import {
  dishFieldSchemas,
  ingredientGroupSchema,
  ingredientSchema,
  looksLikeGroup,
  publishedDishSchema,
  type Dish,
  type Ingredient,
  type IngredientGroup,
} from './dish-schema';
import { compareDishNames, nameKey, normalizeText } from './text';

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
 * A draft as shown in the local development view (RF-28–RF-30): only its valid fields;
 * a missing or invalid field is simply absent.
 */
export type DraftDish = { id: string; isDraft: true } & Partial<Omit<Dish, 'id' | 'draft'>>;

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
};

const INGREDIENT_LABELS: Record<string, string> = {
  name: 'nombre',
  grams: 'gramos',
  toTaste: 'al gusto',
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
  return `${base}: ${labels[String(key)] ?? String(key)}`;
}

/** "ingrediente 2 ("Sal"): gramos" — by position, plus its name when it has one. */
function ingredientLabel(ingredient: unknown, index: PropertyKey, rest: Path): string {
  const name = normalizeText(asRecord(ingredient).name);
  const base = `ingrediente ${position(index)}${name ? ` ("${name}")` : ''}`;
  return withSubfield(base, rest[0], INGREDIENT_LABELS);
}

/**
 * Readable name of a field path. Groups are named by their title, or by their position
 * when the title is missing ("grupo 2"), so the author can find them in the file.
 */
function describeField(path: Path, data: unknown): string {
  const [key, index, ...rest] = path;
  if (key === undefined) return 'plato';
  if (index === undefined) return FIELD_LABELS[String(key)] ?? String(key);
  if (key === 'steps') return `paso ${position(index)}`;
  if (key !== 'ingredients') return [FIELD_LABELS[String(key)] ?? String(key), ...path.slice(1).map(String)].join('.');

  const entry = itemAt(asRecord(data).ingredients, index);
  if (!looksLikeGroup(entry)) return ingredientLabel(entry, index, rest);

  const group = asRecord(entry);
  const title = normalizeText(group.title);
  const groupName = title ? `grupo "${title}"` : `grupo ${position(index)}`;
  const [groupKey, itemIndex, ...itemRest] = rest;
  if (groupKey === 'items' && itemIndex !== undefined) {
    return `${groupName}, ${ingredientLabel(itemAt(group.items, itemIndex), itemIndex, itemRest)}`;
  }
  return withSubfield(groupName, groupKey, GROUP_LABELS);
}

/**
 * Validates the published dishes (RF-22–RF-25): strict schema, photo existence (RF-4) and
 * repeated names among published dishes (RF-23). Errors come in dish order, every error of
 * a dish together. Published dishes are sorted by name (RF-20).
 *
 * Entries with `draft: true` skip every check, including repeated names, and go to `drafts`
 * through `toDraftView` (RF-29). With `draft: false` the same entry gets every check (RF-31).
 * An entry that is not a set of fields (empty file, a text, a list…) has no `draft` to read,
 * so it is checked as a published dish and reported as one error of the whole dish.
 */
export function validateCatalog(entries: readonly RawDishEntry[], availablePhotos: ReadonlySet<string>): Catalog {
  const errorsByEntry: ValidationError[][] = entries.map(() => []);
  const candidates: { index: number; dish?: Dish; name?: string }[] = [];
  const drafts: DraftDish[] = [];

  entries.forEach(({ id, data: rawData }, index) => {
    const data = asRecord(rawData);
    if (data.draft === true) {
      drafts.push(toDraftView(entries[index]!, availablePhotos));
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

    // Checked even when other fields fail, so every error shows up at once (RF-25).
    const photo = dishFieldSchemas.photo.safeParse(data.photo);
    if (photo.success && photo.data !== undefined && !availablePhotos.has(photo.data)) {
      addError(['photo'], `la foto "${photo.data}" no existe en el proyecto`);
    }

    candidates.push({
      index,
      name: dishName,
      dish: result.success ? { id, ...result.data } : undefined,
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

  const published = candidates
    .filter(({ index, dish }) => dish !== undefined && errorsByEntry[index]!.length === 0)
    .map(({ dish }) => dish!)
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
    const ingredient = validOrUndefined<Ingredient>(ingredientSchema, item);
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
          const parsed = validOrUndefined<IngredientGroup>(ingredientGroupSchema, { title: group.title, items });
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

/**
 * Draft view (RF-29, RF-30): each field is checked on its own with the same rules as a
 * published dish (plan, decision 2). Missing or invalid fields are left out instead of
 * producing errors; the photo is kept only when it is local and exists (RF-3, RF-4).
 */
export function toDraftView(entry: RawDishEntry, availablePhotos: ReadonlySet<string>): DraftDish {
  const data = asRecord(entry.data);
  const photo = validOrUndefined<string | undefined>(dishFieldSchemas.photo, data.photo);
  const fields: Omit<DraftDish, 'id' | 'isDraft'> = {
    name: validOrUndefined(dishFieldSchemas.name, data.name),
    description: validOrUndefined(dishFieldSchemas.description, data.description),
    totalMinutes: validOrUndefined(dishFieldSchemas.totalMinutes, data.totalMinutes),
    difficulty: validOrUndefined(dishFieldSchemas.difficulty, data.difficulty),
    servings: validOrUndefined(dishFieldSchemas.servings, data.servings),
    inspiredBy: validOrUndefined(dishFieldSchemas.inspiredBy, data.inspiredBy),
    photo: photo !== undefined && availablePhotos.has(photo) ? photo : undefined,
    ingredients: draftIngredients(data.ingredients),
    steps: draftSteps(data.steps),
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

/**
 * A single text with every error (RF-25), one line each:
 * `- Plato "<nombre>" (<id>): <campo> [<ruta>] — <mensaje>`, or `- Plato <id>: …` when the
 * dish has no name (RF-24). Empty text when there are no errors.
 */
export function formatValidationErrors(errors: readonly ValidationError[]): string {
  if (errors.length === 0) return '';
  const dishCount = new Set(errors.map((error) => error.dishId)).size;
  const header = `${plural(errors.length, 'error', 'errores')} en ${plural(dishCount, 'plato', 'platos')}:`;
  const lines = errors.map(({ dishId, dishName, field, fieldLabel, message }) => {
    const dish = dishName === undefined ? `Plato ${dishId}` : `Plato "${dishName}" (${dishId})`;
    const where = field === '' ? fieldLabel : `${fieldLabel} [${field}]`;
    return `- ${dish}: ${where} — ${message}`;
  });
  return [header, ...lines].join('\n');
}
