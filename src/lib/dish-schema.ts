/**
 * Strict schema of a published dish (RF-1, RF-2, RF-3, RF-5, RF-6, RF-7, RF-10, RF-13, RF-22).
 * Pure: no DOM, network or file access. Whether the photo file exists (RF-4) is checked
 * by the catalog validator, not here.
 *
 * `astro/zod` re-exports Zod v4: failures are read from `result.error.issues`, each with a
 * `path` (array of keys/indexes) and a `message`. Custom messages use the v4 `error` param.
 */
import { z } from 'astro/zod';
import type { NutritionView } from './nutrition';
import type { RecommendedItem } from './recommended';
import type { DishTag } from './tags';
import type { Video } from './videos';
import { normalizeText } from './text';

export const DIFFICULTIES = ['fácil', 'media', 'difícil'] as const;

export const MAX_DESCRIPTION_LENGTH = 160;
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;

/** Looks like a URL ("https:", "data:", "//host"…), not a file of the project (RF-3). */
const LINK_PATTERN = /^[a-z][a-z0-9+.-]*:|^\/\//i;

type IssueInput = { input?: unknown };

/** Message for a required field: "missing" when absent, `invalid` otherwise. */
function requiredMessage(invalid: string) {
  return (issue: IssueInput) => (issue.input === undefined ? 'es obligatorio' : invalid);
}

/** Required text: trimmed; missing, null, empty or whitespace-only counts as missing; other non-strings report "debe ser un texto" (RF-5, RF-22). */
export function requiredText() {
  return z.preprocess(
    blankToUndefined,
    z.string({
      error: (issue) => (issue.input === undefined ? 'es obligatorio y no puede estar vacío' : 'debe ser un texto'),
    }),
  );
}

/** Optional text: trimmed; empty or whitespace-only is treated as not given (RF-5). */
function optionalText() {
  return z.preprocess(normalizeText, z.string().optional());
}

/**
 * For optional fields that must be text when given (RF-1, RF-22): trims a text and treats
 * `null` or an empty / whitespace-only text as not given (RF-5). Any other value (number,
 * list, object, boolean) is kept as it is, so `z.string` rejects it with its own message.
 */
function blankToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'string' ? normalizeText(value) : value;
}

/** Positive or ranged whole number with Spanish messages. */
function wholeNumber(rangeMessage: string) {
  return z
    .number({ error: requiredMessage(`debe ser un número entero; ${rangeMessage}`) })
    .int({ error: `debe ser un número entero; ${rangeMessage}` });
}

const INGREDIENT_SHAPE_MESSAGE = 'debe ser un ingrediente con nombre y gramos o "al gusto"';
const GROUP_SHAPE_MESSAGE = 'debe ser un grupo con título e ingredientes';

/**
 * Lets a cross-field check run even when some field already failed (RF-25: every error at
 * once). Zod v4 skips refinements after such failures by default; only a non-object input
 * (already reported with its own message) skips them.
 */
function isObjectPayload(payload: { value: unknown }): boolean {
  return typeof payload.value === 'object' && payload.value !== null && !Array.isArray(payload.value);
}

/** Keys of an ingredient (spec 002, RF-11): any other key is unknown. */
export const INGREDIENT_KEYS = ['name', 'grams', 'toTaste', 'note', 'food'] as const;

/**
 * A valid ingredient. `food` is kept as written: the schema does not read it, because only
 * the nutrition table can tell whether it names an existing food (spec 002, RF-8–RF-10).
 */
export type Ingredient = {
  name: string;
  grams?: number;
  toTaste?: true;
  note?: string;
  food?: unknown;
};

/**
 * What to do with a key that is not one of `INGREDIENT_KEYS`: a published dish rejects it
 * (spec 002, RF-11); a draft ignores it (spec 002, RF-28). Either way it is left out of the result.
 */
type UnknownKeys = 'reject' | 'ignore';

/**
 * One ingredient (RF-6, RF-7, RF-22): a name, and either grams in raw weight (> 0, decimals
 * allowed) or `toTaste: true` ("al gusto"), never both and never neither. Optional note and
 * optional food of the nutrition table (spec 002, RF-8).
 *
 * `z.looseObject` lets unknown keys reach the refinement, which reports one issue per key
 * with its own path (`z.strictObject` gives a single English issue without that path).
 */
function makeIngredientSchema(opts: { unknownKeys: UnknownKeys }) {
  return z
    .looseObject(
      {
        name: requiredText(),
        grams: z
          .number({ error: 'debe ser un número mayor que 0' })
          .positive({ error: 'debe ser un número mayor que 0' })
          .optional(),
        toTaste: z.literal(true, { error: 'solo admite el valor true ("al gusto")' }).optional(),
        note: optionalText(),
        food: z.unknown().optional(),
      },
      { error: INGREDIENT_SHAPE_MESSAGE },
    )
    .superRefine(
      (ingredient, ctx) => {
        // Runs even when other fields already failed (RF-25): `grams` and `toTaste` may then
        // hold their invalid input, so they are read as unknown.
        const { grams, toTaste } = ingredient as { grams?: unknown; toTaste?: unknown };
        if (toTaste === true && grams !== undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['grams'],
            message: 'un ingrediente "al gusto" no puede tener gramos',
            input: grams,
          });
        } else if (toTaste !== true && grams === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['grams'],
            message: 'debe tener gramos mayores que 0 o ser "al gusto"',
            input: grams,
          });
        }
        if (opts.unknownKeys === 'ignore') return;
        for (const key of Object.keys(ingredient)) {
          if (!(INGREDIENT_KEYS as readonly string[]).includes(key)) {
            ctx.addIssue({
              code: 'custom',
              path: [key],
              message: `clave desconocida "${key}"`,
              input: (ingredient as Record<string, unknown>)[key],
            });
          }
        }
      },
      { when: isObjectPayload },
    )
    .transform((ingredient): Ingredient => {
      const known: Record<string, unknown> = {};
      for (const key of INGREDIENT_KEYS) {
        if (Object.hasOwn(ingredient, key) && ingredient[key] !== undefined) known[key] = ingredient[key];
      }
      return known as Ingredient;
    });
}

/** Ingredient of a published dish: unknown keys are errors (spec 002, RF-11). */
export const ingredientSchema = makeIngredientSchema({ unknownKeys: 'reject' });

/** Ingredient of a draft: unknown keys are ignored (spec 002, RF-28). */
export const draftIngredientSchema = makeIngredientSchema({ unknownKeys: 'ignore' });

/**
 * A group of ingredients with a title (RF-10, RF-22). The "no ingredients" message names
 * the group by its title so the author can find it.
 */
function makeIngredientGroupSchema(ingredient: typeof ingredientSchema) {
  return z
    .object(
      {
        title: requiredText(),
        items: z
          .array(ingredient, { error: 'debe ser una lista de ingredientes' })
          .optional(),
      },
      { error: GROUP_SHAPE_MESSAGE },
    )
    .superRefine(
      (group, ctx) => {
        // Runs even when the title failed (RF-25); then the group is not named.
        const { title, items } = group as { title?: unknown; items?: unknown };
        if (items === undefined || (Array.isArray(items) && items.length === 0)) {
          const name = typeof title === 'string' && title !== '' ? ` "${title}"` : '';
          ctx.addIssue({
            code: 'custom',
            path: ['items'],
            message: `el grupo${name} debe tener al menos 1 ingrediente`,
            input: items,
          });
        }
      },
      { when: isObjectPayload },
    )
    .transform((group) => ({ title: group.title, items: group.items! }));
}

/** Group of a published dish. */
export const ingredientGroupSchema = makeIngredientGroupSchema(ingredientSchema);

/** Group of a draft: its ingredients ignore unknown keys (spec 002, RF-28). */
export const draftIngredientGroupSchema = makeIngredientGroupSchema(draftIngredientSchema);

/** An entry written as a group: an object with `items` or `title` (an ingredient has neither). */
export function looksLikeGroup(entry: unknown): boolean {
  return typeof entry === 'object' && entry !== null && ('items' in entry || 'title' in entry);
}

/**
 * Ingredients (RF-1, RF-10, RF-22): at least 1, written either as a single list of
 * ingredients or as a list of groups. Mixing both is an error of the whole field. Each entry
 * is validated with the matching schema, also in a mixed list (RF-25), so errors point to
 * the exact entry (e.g. `ingredients.1.title`), which a plain `z.union` would not do.
 */
const ingredientsSchema = z
  .array(z.unknown(), { error: requiredMessage('debe ser una lista de ingredientes o de grupos') })
  .min(1, { error: 'debe tener al menos 1 ingrediente' })
  .transform((entries, ctx) => {
    const groupCount = entries.filter(looksLikeGroup).length;
    let failed = false;
    if (groupCount > 0 && groupCount < entries.length) {
      failed = true;
      ctx.issues.push({
        code: 'custom',
        message: 'no se pueden mezclar ingredientes sueltos y grupos',
        input: entries,
      });
    }
    // Each entry is still checked, even in a mixed list, so every error shows up (RF-25).
    const parsed = entries.map((entry, index) => {
      const schema = looksLikeGroup(entry) ? ingredientGroupSchema : ingredientSchema;
      const result = schema.safeParse(entry);
      if (!result.success) {
        failed = true;
        for (const issue of result.error.issues) {
          ctx.issues.push({ code: 'custom', path: [index, ...issue.path], message: issue.message, input: entries });
        }
      }
      return result.data;
    });
    if (failed) return z.NEVER;
    return parsed as Ingredient[] | IngredientGroup[];
  });

/**
 * Field schemas, kept separate so the draft view can validate field by field
 * with the same rules (plan, decision 2).
 */
export const dishFieldSchemas = {
  name: requiredText(),
  description: requiredText().refine(
    (text) => [...text].length <= MAX_DESCRIPTION_LENGTH,
    { error: `no puede tener más de ${MAX_DESCRIPTION_LENGTH} caracteres` },
  ),
  totalMinutes: wholeNumber('mayor que 0').positive({
    error: 'debe ser un número entero mayor que 0',
  }),
  difficulty: z.enum(DIFFICULTIES, {
    error: requiredMessage('debe ser "fácil", "media" o "difícil"'),
  }),
  servings: wholeNumber(`de ${MIN_SERVINGS} a ${MAX_SERVINGS}`)
    .min(MIN_SERVINGS, { error: `debe ser un número entero de ${MIN_SERVINGS} a ${MAX_SERVINGS}` })
    .max(MAX_SERVINGS, { error: `debe ser un número entero de ${MIN_SERVINGS} a ${MAX_SERVINGS}` }),
  inspiredBy: z.preprocess(blankToUndefined, z.string({ error: 'debe ser un texto' }).optional()),
  photo: z.preprocess(
    blankToUndefined,
    z
      .string({ error: 'debe ser el nombre de un archivo del proyecto' })
      .refine((fileName) => !LINK_PATTERN.test(fileName), {
        error: 'la foto debe ser un archivo del proyecto, no un enlace',
      })
      .optional(),
  ),
  ingredients: ingredientsSchema,
  steps: z
    .array(
      z.preprocess(normalizeText, z.string({ error: 'el paso no puede estar vacío' })),
      { error: requiredMessage('debe ser una lista de pasos') },
    )
    .min(1, { error: 'debe tener al menos 1 paso' }),
  draft: z.boolean({ error: 'debe ser true o false' }).default(false),
};

/** Top-level keys allowed on a published dish: any other key is unknown. */
export const DISH_KEYS = [
  'name',
  'description',
  'photo',
  'inspiredBy',
  'totalMinutes',
  'difficulty',
  'servings',
  'ingredients',
  'steps',
  'videos',
  'tags',
  'recommended',
  'draft',
] as const;

const DISH_FIELD_KEYS = Object.keys(dishFieldSchemas) as (keyof typeof dishFieldSchemas)[];

const dishObjectSchema = z.object(dishFieldSchemas);
type ParsedDishFields = z.output<typeof dishObjectSchema>;

/**
 * Strict schema of a published dish. Uses `z.looseObject` so unknown top-level keys reach
 * the refinement and report one issue per key with its own path, mirroring `makeIngredientSchema`.
 * `videos` and `tags` are allowed here and validated separately in `catalog.ts`.
 */
export const publishedDishSchema = z
  .looseObject(dishFieldSchemas, {
    error: 'el plato debe ser un conjunto de campos (nombre, descripción, ingredientes…)',
  })
  .superRefine(
    (dish, ctx) => {
      for (const key of Object.keys(dish)) {
        if (!(DISH_KEYS as readonly string[]).includes(key)) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `clave desconocida "${key}"`,
            input: (dish as Record<string, unknown>)[key],
          });
        }
      }
    },
    { when: isObjectPayload },
  )
  .transform((dish): ParsedDishFields => {
    const known: Record<string, unknown> = {};
    for (const key of DISH_FIELD_KEYS) {
      if (Object.hasOwn(dish, key) && dish[key] !== undefined) known[key] = dish[key];
    }
    return known as ParsedDishFields;
  });

export type Difficulty = (typeof DIFFICULTIES)[number];
export type IngredientGroup = z.output<typeof ingredientGroupSchema>;

/**
 * A valid published dish; `id` is the file name of its YAML (plan, decision 9). `nutrition`
 * holds its macros per serving and per 100 g (spec 002, RF-14–RF-24; spec 006, RF-4).
 * `videos` holds its creator videos, already parsed (spec 003, RF-1; `[]` = none): they are
 * validated by `validateVideos`, not by `publishedDishSchema` (spec 003, plan, decision 2).
 * `tags` holds its validated tags (spec 006, RF-1; `[]` = none) and `ingredientFoodIds`
 * holds the distinct valid food IDs referenced by its ingredients (spec 006, RF-10, RF-11).
 */
export type Dish = z.output<typeof publishedDishSchema> & {
  id: string;
  nutrition: NutritionView;
  videos: Video[];
  tags: DishTag[];
  recommended: RecommendedItem[];
  ingredientFoodIds: string[];
};
