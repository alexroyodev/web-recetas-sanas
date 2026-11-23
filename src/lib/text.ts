/**
 * Pure text helpers for dish data (RF-5, RF-20, RF-23).
 * No DOM, network or file access.
 */

const ENYE_PLACEHOLDER = '\u0000';

const spanishCollator = new Intl.Collator('es', { sensitivity: 'base' });

/**
 * Returns the trimmed text, or `undefined` when the value is not a string
 * or is empty / whitespace-only (an empty optional text counts as absent, RF-5).
 */
export function normalizeText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Comparison key for dish names (RF-23): ignores case and accents
 * (á = a, ü = u…) but keeps ñ distinct from n.
 */
export function nameKey(name: string): string {
  // NFC first so a decomposed "n + combining tilde" is treated as ñ.
  const lower = name.trim().normalize('NFC').toLocaleLowerCase('es');
  return lower
    .replaceAll('ñ', ENYE_PLACEHOLDER)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll(ENYE_PLACEHOLDER, 'ñ');
}

/**
 * Spanish alphabetical order (RF-20): case and accents are ignored,
 * ñ sorts after n.
 */
export function compareDishNames(a: string, b: string): number {
  return spanishCollator.compare(a, b);
}
