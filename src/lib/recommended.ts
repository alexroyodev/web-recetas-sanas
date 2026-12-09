/**
 * Schema and validation of optional recommended products / affiliate links of a dish
 * (spec 012: RF-5, RF-7, RNF-2).
 * Pure: no DOM, network or file access.
 */
import { normalizeText } from './text';

export const MAX_RECOMMENDED = 6;
export const MAX_RECOMMENDED_NAME = 120;
export const MAX_RECOMMENDED_NOTE = 160;

/** Allowed keys of a recommended item: any other key is unknown. */
export const RECOMMENDED_KEYS = ['name', 'url', 'note'] as const;

export type RecommendedItem = {
  name: string;
  url: string;
  note?: string;
};

/** Path relative to the dish, e.g. `['recommended', 0, 'url']`. */
export type RecommendedIssue = {
  path: (string | number)[];
  message: string;
};

const ITEM_SHAPE_MESSAGE = 'debe ser un producto recomendado con nombre y dirección https://';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseName(raw: unknown): { ok: true; value: string } | { ok: false; message: string } {
  if (raw === undefined || raw === null) {
    return { ok: false, message: 'es obligatorio y no puede estar vacío' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, message: 'debe ser un texto' };
  }
  const trimmed = normalizeText(raw);
  if (trimmed === undefined) {
    return { ok: false, message: 'es obligatorio y no puede estar vacío' };
  }
  if ([...trimmed].length > MAX_RECOMMENDED_NAME) {
    return { ok: false, message: `no puede tener más de ${MAX_RECOMMENDED_NAME} caracteres` };
  }
  return { ok: true, value: trimmed };
}

function parseUrl(raw: unknown): { ok: true; value: string } | { ok: false; message: string } {
  if (raw === undefined || raw === null) {
    return { ok: false, message: 'es obligatoria' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, message: 'debe ser una dirección https://' };
  }
  const trimmed = normalizeText(raw);
  if (trimmed === undefined) {
    return { ok: false, message: 'es obligatoria' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: 'debe ser una dirección https:// válida' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, message: 'debe empezar por https://' };
  }
  if (!parsed.hostname) {
    return { ok: false, message: 'debe incluir un dominio válido' };
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, message: 'no puede incluir usuario ni contraseña' };
  }

  return { ok: true, value: trimmed };
}

function parseNote(raw: unknown): { ok: true; value: string | undefined } | { ok: false; message: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined };
  }
  if (typeof raw !== 'string') {
    return { ok: false, message: 'debe ser un texto' };
  }
  const trimmed = normalizeText(raw);
  if (trimmed === undefined) {
    return { ok: true, value: undefined };
  }
  if ([...trimmed].length > MAX_RECOMMENDED_NOTE) {
    return { ok: false, message: `no puede tener más de ${MAX_RECOMMENDED_NOTE} caracteres` };
  }
  return { ok: true, value: trimmed };
}

/**
 * Validates the `recommended` list of a published dish (RF-5, RF-7).
 * Reports all issues in a single pass; returns items only when there are no issues.
 */
export function validateRecommended(raw: unknown): {
  items: RecommendedItem[];
  issues: RecommendedIssue[];
} {
  if (raw === undefined || raw === null) {
    return { items: [], issues: [] };
  }
  if (!Array.isArray(raw)) {
    return {
      items: [],
      issues: [{ path: ['recommended'], message: 'debe ser una lista de recomendados' }],
    };
  }

  const issues: RecommendedIssue[] = [];
  if (raw.length > MAX_RECOMMENDED) {
    issues.push({
      path: ['recommended'],
      message: `puede tener como máximo ${MAX_RECOMMENDED} elementos (tiene ${raw.length})`,
    });
  }

  const items: RecommendedItem[] = [];
  raw.forEach((entry: unknown, index) => {
    if (!isPlainObject(entry)) {
      issues.push({ path: ['recommended', index], message: ITEM_SHAPE_MESSAGE });
      return;
    }

    const nameResult = parseName(entry.name);
    if (!nameResult.ok) {
      issues.push({ path: ['recommended', index, 'name'], message: nameResult.message });
    }

    const urlResult = parseUrl(entry.url);
    if (!urlResult.ok) {
      issues.push({ path: ['recommended', index, 'url'], message: urlResult.message });
    }

    const noteResult = parseNote(entry.note);
    if (!noteResult.ok) {
      issues.push({ path: ['recommended', index, 'note'], message: noteResult.message });
    }

    for (const key of Object.keys(entry)) {
      if (!(RECOMMENDED_KEYS as readonly string[]).includes(key)) {
        issues.push({
          path: ['recommended', index, key],
          message: `clave desconocida "${key}"`,
        });
      }
    }

    if (nameResult.ok && urlResult.ok && noteResult.ok) {
      const item: RecommendedItem = { name: nameResult.value, url: urlResult.value };
      if (noteResult.value !== undefined) item.note = noteResult.value;
      items.push(item);
    }
  });

  return issues.length > 0 ? { items: [], issues } : { items, issues };
}

/**
 * Permissive parsing of `recommended` for drafts (RF-5): keeps valid items in written order,
 * ignores invalid items and unknown keys, drops invalid notes, and caps at 6.
 */
export function draftRecommended(raw: unknown): RecommendedItem[] {
  if (!Array.isArray(raw)) return [];
  const items: RecommendedItem[] = [];
  for (const entry of raw as unknown[]) {
    if (items.length === MAX_RECOMMENDED) break;
    if (!isPlainObject(entry)) continue;

    const nameResult = parseName(entry.name);
    const urlResult = parseUrl(entry.url);
    if (!nameResult.ok || !urlResult.ok) continue;

    const item: RecommendedItem = { name: nameResult.value, url: urlResult.value };
    const noteResult = parseNote(entry.note);
    if (noteResult.ok && noteResult.value !== undefined) {
      item.note = noteResult.value;
    }
    items.push(item);
  }
  return items;
}
