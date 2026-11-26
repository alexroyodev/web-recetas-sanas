/**
 * Nutrition table (RF-1–RF-7) and food references of ingredients (RF-9, RF-10).
 * Pure: no DOM, network or file access. The table arrives already read from
 * `data/nutrition/foods.yaml` as whatever the YAML holds.
 *
 * `astro/zod` is Zod v4: unknown keys reach the refinement through `z.looseObject`,
 * and `{ when }` lets the cross-field checks run although another field failed.
 */
import { z } from 'astro/zod';
import { requiredText } from './dish-schema';
import { add, compare, fromNumber, max, mul, sub, abs, div, type Exact } from './exact';
import { formatExactDecimal } from './format';
import { normalizeText } from './text';

export const FOOD_DATABASES = ['BEDCA', 'USDA'] as const;

const FOOD_ID_PATTERN = /^[a-z0-9-]+$/;
const FOOD_ID_MESSAGE = 'solo admite letras minúsculas sin tilde, números y guiones';
const VALUE_MESSAGE = 'debe ser un número mayor o igual que 0';
const FOOD_SHAPE_MESSAGE = 'debe ser un alimento con identificador, nombre, fuente y valores por 100 g';
const TABLE_LABEL = 'tabla nutricional';

const FOOD_KEYS = ['id', 'name', 'source', 'kcal', 'protein', 'carbs', 'fat', 'alcohol'] as const;
const SOURCE_KEYS = ['database', 'reference'] as const;

const FIELD_LABELS: Record<string, string> = {
  id: 'identificador',
  name: 'nombre',
  source: 'fuente',
  'source.database': 'base de la fuente',
  'source.reference': 'referencia de la fuente',
  kcal: 'kcal',
  protein: 'proteínas',
  carbs: 'hidratos de carbono',
  fat: 'grasas',
  alcohol: 'alcohol',
};

type IssueInput = { input?: unknown };
type RefinementContext = {
  addIssue(issue: { code: 'custom'; path: PropertyKey[]; message: string; input: unknown }): void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectPayload(payload: { value: unknown }): boolean {
  return isRecord(payload.value);
}

/** Trims a text (blank counts as not given); any other value is kept for the type check. */
function blankToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'string' ? normalizeText(value) : value;
}

/** A required value per 100 g: a number ≥ 0 (decimals allowed). */
function valuePer100g() {
  return z
    .number({ error: (issue: IssueInput) => (issue.input === undefined ? 'es obligatorio' : VALUE_MESSAGE) })
    .min(0, { error: VALUE_MESSAGE });
}

/** A valid value read from the refinement payload, where a failed field keeps its input. */
function validValue(value: unknown): Exact | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? fromNumber(value) : undefined;
}

function reportUnknownKeys(record: Record<string, unknown>, known: readonly string[], ctx: RefinementContext) {
  for (const key of Object.keys(record)) {
    if (!known.includes(key)) {
      ctx.addIssue({ code: 'custom', path: [key], message: `clave desconocida "${key}"`, input: record[key] });
    }
  }
}

const sourceSchema = z
  .looseObject(
    {
      // Trimmed like every text (spec 001): " BEDCA " is "BEDCA"; a blank one counts as not given.
      database: z.preprocess(
        blankToUndefined,
        z.enum(FOOD_DATABASES, {
          error: (issue: IssueInput) => (issue.input === undefined ? 'es obligatoria' : 'debe ser "BEDCA" o "USDA"'),
        }),
      ),
      // Always a text: YAML would turn 01234 into 1234 and the reference would be lost.
      reference: z.preprocess(
        blankToUndefined,
        z.string({
          error: (issue: IssueInput) =>
            issue.input === undefined
              ? 'es obligatoria y no puede estar vacía'
              : typeof issue.input === 'number'
                ? 'debe ser un texto; escríbelo entre comillas'
                : 'debe ser un texto',
        }),
      ),
    },
    {
      error: (issue: IssueInput) =>
        issue.input === undefined ? 'es obligatoria' : 'debe tener una base ("BEDCA" o "USDA") y una referencia',
    },
  )
  .superRefine((source, ctx) => reportUnknownKeys(source, SOURCE_KEYS, ctx), { when: isObjectPayload });

const KCAL_PER_GRAM = { protein: 4n, carbs: 4n, fat: 9n, alcohol: 7n } as const;
const HUNDRED: Exact = { num: 100n, den: 1n };
const TEN: Exact = { num: 10n, den: 1n };

/**
 * One food of the table (RF-1, RF-2). Values are per 100 g of the edible part, in the form
 * the food enters the recipe. `carbs` are total carbohydrates (fibre included).
 */
export const foodSchema = z
  .looseObject(
    {
      id: z.preprocess(
        blankToUndefined,
        z
          .string({ error: (issue: IssueInput) => (issue.input === undefined ? 'es obligatorio' : FOOD_ID_MESSAGE) })
          .regex(FOOD_ID_PATTERN, { error: FOOD_ID_MESSAGE }),
      ),
      name: requiredText(),
      source: sourceSchema,
      kcal: valuePer100g(),
      protein: valuePer100g(),
      carbs: valuePer100g(),
      fat: valuePer100g(),
      alcohol: valuePer100g().optional(),
    },
    { error: FOOD_SHAPE_MESSAGE },
  )
  .superRefine(
    (food, ctx) => {
      reportUnknownKeys(food, FOOD_KEYS, ctx);

      // Coherence checks, in exact arithmetic, only when the values they use are valid.
      const protein = validValue(food.protein);
      const carbs = validValue(food.carbs);
      const fat = validValue(food.fat);
      const alcohol = food.alcohol === undefined ? fromNumber(0) : validValue(food.alcohol);
      if (!protein || !carbs || !fat || !alcohol) return;

      const total = [protein, carbs, fat, alcohol].reduce(add);
      if (compare(total, HUNDRED) > 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: `proteínas + hidratos + grasas + alcohol suman ${formatExactDecimal(total)} g, más de 100 g por 100 g`,
          input: food,
        });
      }

      const kcal = validValue(food.kcal);
      if (!kcal) return;
      const calculated = [
        mul(protein, { num: KCAL_PER_GRAM.protein, den: 1n }),
        mul(carbs, { num: KCAL_PER_GRAM.carbs, den: 1n }),
        mul(fat, { num: KCAL_PER_GRAM.fat, den: 1n }),
        mul(alcohol, { num: KCAL_PER_GRAM.alcohol, den: 1n }),
      ].reduce(add);
      const margin = max(div(kcal, TEN), TEN);
      if (compare(abs(sub(kcal, calculated)), margin) > 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['kcal'],
          message:
            `kcal de la tabla ${formatExactDecimal(kcal)} y kcal calculadas ${formatExactDecimal(calculated)} ` +
            `difieren más del margen (${formatExactDecimal(margin)})`,
          input: food.kcal,
        });
      }
    },
    { when: isObjectPayload },
  )
  .transform(
    (food): Food => ({
      id: food.id,
      name: food.name,
      source: { database: food.source.database, reference: food.source.reference },
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      alcohol: food.alcohol ?? 0,
    }),
  );

export type FoodDatabase = (typeof FOOD_DATABASES)[number];

export type Food = {
  id: string;
  name: string;
  source: { database: FoodDatabase; reference: string };
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  alcohol: number;
};

/** Valid foods by id, for the calculation. */
export type FoodIndex = ReadonlyMap<string, Food>;

export type FoodValidationError = {
  /** `alimento "salmon-crudo"`, `alimento n.º 4 de la tabla` or `tabla nutricional`. */
  foodLabel: string;
  /** Path of the failing field as written in the YAML, e.g. `source.reference` ('' = whole food). */
  field: string;
  /** Readable Spanish name of the field, e.g. `referencia de la fuente`. */
  fieldLabel: string;
  message: string;
};

export type FoodTable = {
  /** Valid foods only, first occurrence of each id: used to calculate. */
  index: FoodIndex;
  /**
   * Every id written as text in the table (trimmed), valid or not, mapped to its raw entry:
   * used to link ingredients, so a food that fails only adds its table error and not a
   * false "alimento no encontrado" in the dishes. The table errors stop the build anyway (RF-5).
   */
  linkIndex: ReadonlyMap<string, unknown>;
  errors: FoodValidationError[];
};

function describeFoodField(field: string): string {
  if (field === '') return 'valores por 100 g';
  return FIELD_LABELS[field] ?? field;
}

/**
 * Checks the whole table (RF-1–RF-7) and indexes its foods. A table that does not exist,
 * an empty list or an empty file (`undefined` / `null`) is an empty table (RF-6); content
 * that is not a list is one error (RF-7). Every error is returned at once (RF-12).
 */
export function validateFoodTable(raw: unknown, opts: { exists: boolean }): FoodTable {
  const index = new Map<string, Food>();
  const linkIndex = new Map<string, unknown>();
  const errors: FoodValidationError[] = [];

  if (!opts.exists || raw === undefined || raw === null) return { index, linkIndex, errors };
  if (!Array.isArray(raw)) {
    errors.push({ foodLabel: TABLE_LABEL, field: '', fieldLabel: TABLE_LABEL, message: 'debe ser una lista de alimentos' });
    return { index, linkIndex, errors };
  }

  const positionsById = new Map<string, number[]>();
  const labelsById = new Map<string, string>();

  raw.forEach((item, i) => {
    const position = i + 1;
    // Repeated ids are looked for on the trimmed text, with or without a valid format.
    const key = isRecord(item) ? normalizeText(item.id) : undefined;
    const foodLabel = key === undefined ? `alimento n.º ${position} de la tabla` : `alimento "${key}"`;

    const result = foodSchema.safeParse(item);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.map(String).join('.');
        const isShapeError = field === '' && !isRecord(item);
        errors.push({
          foodLabel,
          field,
          fieldLabel: isShapeError ? 'alimento' : describeFoodField(field),
          message: issue.message,
        });
      }
    }

    if (key === undefined) return;
    positionsById.set(key, [...(positionsById.get(key) ?? []), position]);
    labelsById.set(key, foodLabel);
    if (!linkIndex.has(key)) linkIndex.set(key, item);
    if (result.success && !index.has(key) && positionsById.get(key)!.length === 1) index.set(key, result.data);
  });

  for (const [key, positions] of positionsById) {
    if (positions.length < 2) continue;
    const message = `el identificador "${key}" se repite (alimentos n.º ${positions.join(', ')})`;
    for (const _position of positions) {
      errors.push({ foodLabel: labelsById.get(key)!, field: 'id', fieldLabel: FIELD_LABELS.id!, message });
    }
  }

  return { index, linkIndex, errors };
}

export type FoodRef<T = Food> = { kind: 'none' } | { kind: 'found'; food: T } | { kind: 'notFound'; shown: string };

/**
 * Food given by an ingredient (RF-9, RF-10). Nothing, `null` or a blank text → none.
 * A text is trimmed and compared exactly. Any other value (number, list, object, boolean)
 * counts as given but not found, and is never looked up: 123 does not match the id "123".
 */
export function resolveFoodRef<T>(value: unknown, index: ReadonlyMap<string, T>): FoodRef<T> {
  if (value === undefined || value === null) return { kind: 'none' };
  if (typeof value === 'string') {
    const id = normalizeText(value);
    if (id === undefined) return { kind: 'none' };
    return index.has(id) ? { kind: 'found', food: index.get(id)! } : { kind: 'notFound', shown: id };
  }
  return { kind: 'notFound', shown: typeof value === 'object' ? JSON.stringify(value) : String(value) };
}
