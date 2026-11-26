/**
 * Pure display formatting for ingredient quantities (001: RF-8, RF-9) and macros (002: RF-20, RF-21).
 * No DOM, network or file access. Rounding only affects display, never the stored data.
 */

import type { Ingredient } from './dish-schema';
import { abs, roundHalfUp, type Exact } from './exact';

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
 * Exact value rounded half up to at most `maxDecimals` decimals, with a decimal comma
 * and without trailing zeros (60,5 → "60,5"; 100/3 → "33,33"). Negative values keep
 * their sign unless they round to 0. Never uses exponent notation.
 */
export function formatExactDecimal(x: Exact, maxDecimals = 2): string {
  const negative = x.num < 0n;
  const scaled = roundHalfUp(abs(x), maxDecimals);
  const scale = 10n ** BigInt(maxDecimals);
  const whole = scaled / scale;
  const decimals = maxDecimals > 0 ? (scaled % scale).toString().padStart(maxDecimals, '0').replace(/0+$/, '') : '';
  const sign = negative && scaled !== 0n ? '-' : '';
  return decimals ? `${sign}${whole},${decimals}` : `${sign}${whole}`;
}

/**
 * Macro grams (RF-21): same text as `formatGrams` (spec 001, RF-9), but rounding the
 * exact value (22,45 → "22,5 g"; 30 → "30 g"; 0,04 → "0 g"; 100/3 → "33,3 g").
 */
export function formatMacroGrams(x: Exact): string {
  return `${formatExactDecimal(x, 1)} g`;
}

/** Kcal (RF-21): the exact value rounded half up to an integer, without unit (411,5 → "412"). */
export function formatKcal(x: Exact): string {
  return roundHalfUp(x, 0).toString();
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
