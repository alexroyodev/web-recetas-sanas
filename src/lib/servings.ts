/**
 * Pure servings scaling, macro total calculation, range validation, and URL query sync
 * (spec 007: RF-1, RF-3–RF-6, RF-8, RF-9, RNF-3).
 * Zero DOM, network, storage, or I/O — safe to bundle in browser scripts.
 */

import { div, fromNumber, mul, type Exact } from './exact';
import { formatKcal, formatMacroGrams } from './format';
import type { MacroDisplay } from './nutrition';

export const SERVINGS_MIN = 1;
export const SERVINGS_MAX = 12;
export const SERVINGS_PARAM = 'raciones';

const STRICT_INTEGER_RE = /^\d+$/;
const ABSOLUTE_URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;
const PLACEHOLDER_ORIGIN = 'http://placeholder.invalid';

/** Exact per-serving macros required to compute scaled totals for N servings. */
export type PerServingMacros = {
  readonly kcal: Exact;
  readonly protein: Exact;
  readonly carbs: Exact;
  readonly fat: Exact;
};

/** Clamps a number to an integer in `[SERVINGS_MIN, SERVINGS_MAX]`. */
export function clampServings(n: number): number {
  if (Number.isNaN(n)) return SERVINGS_MIN;
  if (n <= SERVINGS_MIN) return SERVINGS_MIN;
  if (n >= SERVINGS_MAX) return SERVINGS_MAX;
  return Math.round(n);
}

/**
 * Reads `?raciones=N` requiring a strict integer in `[1..12]` (`/^\d+$/`).
 * Any missing or invalid value returns `baseServings` without throwing.
 */
export function parseServingsParam(params: URLSearchParams | string, baseServings: number): number {
  const searchParams = typeof params === 'string' ? new URLSearchParams(params) : params;
  const raw = searchParams.get(SERVINGS_PARAM);
  if (raw === null || !STRICT_INTEGER_RE.test(raw)) return baseServings;
  const parsed = Number(raw);
  if (parsed < SERVINGS_MIN || parsed > SERVINGS_MAX) return baseServings;
  return parsed;
}

/**
 * Builds the updated URL preserving other query params and `#hash`:
 * sets `?raciones=N` when `selectedServings !== baseServings` and removes it when equal.
 * Supports both absolute URLs (`URL` or string) and relative paths.
 */
export function buildServingsUrl(currentUrl: string | URL, selectedServings: number, baseServings: number): string {
  const isAbsolute = currentUrl instanceof URL || ABSOLUTE_URL_SCHEME_RE.test(currentUrl);
  const url = isAbsolute ? new URL(currentUrl.toString()) : new URL(currentUrl, PLACEHOLDER_ORIGIN);

  const clamped = clampServings(selectedServings);
  if (clamped === baseServings) {
    url.searchParams.delete(SERVINGS_PARAM);
  } else {
    url.searchParams.set(SERVINGS_PARAM, String(clamped));
  }

  return isAbsolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
}

/** Exact scaled grams as a BigInt fraction: `baseGrams * selectedServings / baseServings`. */
export function scaleGramsExact(baseGrams: number, baseServings: number, selectedServings: number): Exact {
  return div(mul(fromNumber(baseGrams), fromNumber(selectedServings)), fromNumber(baseServings));
}

/**
 * Formats scaled grams using exact BigInt arithmetic, rounding half up only for display:
 * integer when whole (`"225 g"`), otherwise 1 decimal with Spanish comma (`"33,3 g"`).
 */
export function formatScaledGrams(baseGrams: number, baseServings: number, selectedServings: number): string {
  return formatMacroGrams(scaleGramsExact(baseGrams, baseServings, selectedServings));
}

/**
 * Multiplies exact per-serving macros by `selectedServings` with BigInt arithmetic and
 * rounds only for display (`formatKcal` and `formatMacroGrams`).
 */
export function scaleMacrosTotal(perServing: PerServingMacros, selectedServings: number): MacroDisplay {
  const factor = fromNumber(selectedServings);
  return {
    kcal: formatKcal(mul(perServing.kcal, factor)),
    protein: formatMacroGrams(mul(perServing.protein, factor)),
    carbs: formatMacroGrams(mul(perServing.carbs, factor)),
    fat: formatMacroGrams(mul(perServing.fat, factor)),
  };
}

/** Accessible label for the current servings count (`"Para 1 ración"` / `"Para N raciones"`). */
export function formatServingsLabel(n: number): string {
  return n === 1 ? 'Para 1 ración' : `Para ${n} raciones`;
}

/** Heading for the total macros subblock (`"Total para N raciones"`). */
export function formatTotalMacrosHeading(n: number): string {
  return n === 1 ? 'Total para 1 ración' : `Total para ${n} raciones`;
}
