/**
 * Pure display formatting for ingredient quantities (RF-8, RF-9).
 * No DOM, network or file access. Rounding only affects display, never the stored data.
 */

import type { Ingredient } from './dish-schema';

/** Shortest plain decimal text of a non-negative number, never in exponent notation. */
function toPlainDecimal(value: number): string {
  const text = String(value);
  if (!text.includes('e')) return text;
  // Exponent notation only appears for tiny/huge values; 10 decimals are enough to round to 1.
  return value.toFixed(10).replace(/\.?0+$/, '');
}

/**
 * Grams rounded half up to at most 1 decimal, with a decimal comma and without ",0"
 * (12.5 → "12,5 g"; 60 → "60 g"; 7.25 → "7,3 g"). Rounding works on the decimal text,
 * so values like 1.45 (1.4499… in binary) round as written.
 */
export function formatGrams(grams: number): string {
  const [integerPart, decimalPart = ''] = toPlainDecimal(grams).split('.');
  let tenths = Number(integerPart + (decimalPart[0] ?? '0'));
  if ((decimalPart[1] ?? '0') >= '5') tenths += 1;

  const whole = Math.floor(tenths / 10);
  const tenth = tenths % 10;
  return tenth === 0 ? `${whole} g` : `${whole},${tenth} g`;
}

/**
 * One ingredient line (RF-8): "<name> — <quantity>" plus " (<note>)" when there is a note.
 * The quantity is "al gusto" or the formatted grams. The schema (dish-schema.ts) guarantees
 * exactly one of `grams` / `toTaste` is present.
 */
export function formatIngredientLine(ingredient: Ingredient): string {
  let quantity: string;
  if (ingredient.toTaste === true) {
    quantity = 'al gusto';
  } else if (ingredient.grams !== undefined) {
    quantity = formatGrams(ingredient.grams);
  } else {
    throw new Error(`Ingrediente "${ingredient.name}" sin gramos ni "al gusto"`);
  }
  const note = ingredient.note ? ` (${ingredient.note})` : '';
  return `${ingredient.name} — ${quantity}${note}`;
}
