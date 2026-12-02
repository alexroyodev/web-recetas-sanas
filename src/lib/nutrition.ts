/**
 * Macros per serving of a dish (spec 002, RF-14–RF-18, RF-23–RF-28). Pure: no DOM, network
 * or file access.
 *
 * `buildNutrition` is the single implementation for published dishes and drafts, and works on
 * the raw data of the dish (plan, decision 4): a draft must never get partial macros, so it
 * cannot start from the draft view, which silently drops invalid ingredients.
 */
import { dishFieldSchemas, looksLikeGroup, requiredText } from './dish-schema';
import { add, div, fromNumber, mul, type Exact } from './exact';
import { formatKcal, formatMacroGrams } from './format';
import { resolveFoodRef, type Food, type FoodDatabase, type FoodIndex } from './nutrition-table';
import { normalizeText } from './text';

/** One line of "Fuentes" (RF-23). */
export type FoodSourceLine = { name: string; database: FoodDatabase; reference: string };

/** Figures already formatted for display (RF-20, RF-21): "412", "22,5 g"… */
export type MacroDisplay = { kcal: string; protein: string; carbs: string; fat: string };

export type MacroKey = 'kcal' | 'protein' | 'carbs' | 'fat' | 'alcohol';

export type NutritionView =
  | {
      kind: 'values';
      perServing: Record<MacroKey, Exact>;
      display: MacroDisplay;
      per100g: Record<MacroKey, Exact>;
      displayPer100g: MacroDisplay;
      sources: FoodSourceLine[];
    }
  /** Only drafts (RF-26). */
  | { kind: 'incomplete'; message: string }
  /** Every ingredient is "al gusto" (RF-24). */
  | { kind: 'hidden' };

const NUTRIENTS = ['protein', 'carbs', 'fat', 'alcohol'] as const;
type Nutrient = (typeof NUTRIENTS)[number];

/** Kcal per gram of each nutrient (definition of kcal calculadas). */
const KCAL_PER_GRAM: Record<Nutrient, Exact> = {
  protein: fromNumber(4),
  carbs: fromNumber(4),
  fat: fromNumber(9),
  alcohol: fromNumber(7),
};

const ZERO = fromNumber(0);
const HUNDRED = fromNumber(100);
const MISSING_INGREDIENTS = 'los ingredientes';
const MISSING_SERVINGS = 'las raciones';

const groupTitleSchema = requiredText();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The ingredients in recipe order, flattened out of their groups, or `undefined` when they do
 * not form a valid list (RF-27): not a list, empty, mixing groups and loose ingredients, or a
 * group without a valid title or without a non-empty list of ingredients.
 */
function flattenIngredients(value: unknown): unknown[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const groupCount = value.filter(looksLikeGroup).length;
  if (groupCount === 0) return value;
  if (groupCount < value.length) return undefined;

  const items: unknown[] = [];
  for (const group of value as Record<string, unknown>[]) {
    if (!groupTitleSchema.safeParse(group.title).success) return undefined;
    if (!Array.isArray(group.items) || group.items.length === 0) return undefined;
    items.push(...group.items);
  }
  return items;
}

/** Valid grams of an ingredient: a finite number greater than 0 (spec 001, RF-6). */
function validGrams(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

type Counted = { grams: number; food: Food };

/**
 * Splits the ingredients into the ones that count (with valid grams and an existing food) and
 * the names of the ones that miss a datum (RF-27). "Al gusto" ingredients never count (RF-15):
 * they are only listed when they also have grams; an "al gusto" other than true is listed too
 * (an absent one is a normal ingredient). The food of an "al gusto" one is ignored (RF-28), as are the
 * unknown keys of any ingredient. A missing name alone does not stop the calculation.
 */
function readIngredients(ingredients: readonly unknown[], foods: FoodIndex): { counted: Counted[]; missing: string[] } {
  const counted: Counted[] = [];
  const missing: string[] = [];
  ingredients.forEach((ingredient, index) => {
    const data = isRecord(ingredient) ? ingredient : undefined;
    const name = normalizeText(data?.name) ?? `(sin nombre, n.º ${index + 1})`;
    if (data === undefined) return missing.push(name);
    if (data.toTaste === true) {
      if (data.grams !== undefined) missing.push(name);
      return;
    }
    // "Al gusto" only admits true: any other given value ("sí", false, 1, null) is not valid (RF-27).
    if (data.toTaste !== undefined) return missing.push(name);
    const grams = validGrams(data.grams);
    const ref = resolveFoodRef(data.food, foods);
    if (grams === undefined || ref.kind !== 'found') return missing.push(name);
    counted.push({ grams, food: ref.food });
  });
  return { counted, missing };
}

/** Each food once, in order of first appearance among the ingredients that count (RF-23). */
function sourcesOf(counted: readonly Counted[]): FoodSourceLine[] {
  const byId = new Map<string, FoodSourceLine>();
  for (const { food } of counted) {
    if (!byId.has(food.id)) byId.set(food.id, { name: food.name, ...food.source });
  }
  return [...byId.values()];
}

/**
 * Macros per serving of a dish from its raw data (RF-14–RF-18, RF-24–RF-28):
 * - `incomplete` when the servings or the ingredients miss a datum or have an invalid one
 *   (RF-26, RF-27). It wins over `hidden` (RF-24). Never partial figures.
 * - `hidden` when no ingredient counts (every one is "al gusto", RF-24).
 * - `values` otherwise: Σ grams × value per 100 g / 100, divided by the servings the recipe was
 *   written for (RF-17), in exact arithmetic without intermediate rounding (RF-14). The kcal
 *   come from the macros, alcohol included, never from the table kcal (RF-16).
 */
export function buildNutrition(rawDishData: unknown, foods: FoodIndex): NutritionView {
  const data = isRecord(rawDishData) ? rawDishData : {};
  const servings = dishFieldSchemas.servings.safeParse(data.servings);

  const ingredients = flattenIngredients(data.ingredients);
  const { counted, missing } = ingredients === undefined ? { counted: [], missing: [] } : readIngredients(ingredients, foods);
  const ingredientsText = ingredients === undefined ? MISSING_INGREDIENTS : missing.join(', ');

  if (!servings.success || ingredientsText !== '') {
    const parts = [...(servings.success ? [] : [MISSING_SERVINGS]), ...(ingredientsText === '' ? [] : [ingredientsText])];
    return { kind: 'incomplete', message: `Macros incompletas: faltan ${parts.join(' y ')}` };
  }
  if (counted.length === 0) return { kind: 'hidden' };

  const servingCount = fromNumber(servings.data);
  const totalGrams = counted.reduce((sum, { grams }) => add(sum, fromNumber(grams)), ZERO);
  const perServing = {} as Record<MacroKey, Exact>;
  const per100g = {} as Record<MacroKey, Exact>;
  let kcal = ZERO;
  let kcalPer100g = ZERO;
  for (const nutrient of NUTRIENTS) {
    const total = counted.reduce(
      (sum, { grams, food }) => add(sum, div(mul(fromNumber(grams), fromNumber(food[nutrient])), HUNDRED)),
      ZERO,
    );
    perServing[nutrient] = div(total, servingCount);
    kcal = add(kcal, mul(perServing[nutrient], KCAL_PER_GRAM[nutrient]));
    per100g[nutrient] = div(mul(total, HUNDRED), totalGrams);
    kcalPer100g = add(kcalPer100g, mul(per100g[nutrient], KCAL_PER_GRAM[nutrient]));
  }
  perServing.kcal = kcal;
  per100g.kcal = kcalPer100g;

  return {
    kind: 'values',
    perServing,
    display: {
      kcal: formatKcal(perServing.kcal),
      protein: formatMacroGrams(perServing.protein),
      carbs: formatMacroGrams(perServing.carbs),
      fat: formatMacroGrams(perServing.fat),
    },
    per100g,
    displayPer100g: {
      kcal: formatKcal(per100g.kcal),
      protein: formatMacroGrams(per100g.protein),
      carbs: formatMacroGrams(per100g.carbs),
      fat: formatMacroGrams(per100g.fat),
    },
    sources: sourcesOf(counted),
  };
}

/** A line of "Fuentes" (RF-23): "<nombre del alimento en la tabla> — <base> <referencia>". */
export function formatSourceLine({ name, database, reference }: FoodSourceLine): string {
  return `${name} — ${database} ${reference}`;
}
