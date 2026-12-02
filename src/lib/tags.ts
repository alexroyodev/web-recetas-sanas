/**
 * Closed list of dish tags and their validation/draft helpers (006: RF-1, RF-2, RF-3).
 * Pure: no DOM, network or file access.
 */

export const DISH_TAGS = [
  'comida-rapida',
  'hamburguesas',
  'asiatica',
  'italiana',
  'bowls',
  'navidenas',
  'postres',
  'desayunos',
] as const;

export type DishTag = (typeof DISH_TAGS)[number];

export const DISH_TAG_LABELS: Record<DishTag, string> = {
  'comida-rapida': 'Comida rápida',
  hamburguesas: 'Hamburguesas',
  asiatica: 'Asiática',
  italiana: 'Italiana',
  bowls: 'Bowls',
  navidenas: 'Navideñas',
  postres: 'Postres',
  desayunos: 'Desayunos',
};

/** Path relative to the dish, e.g. `['tags']` or `['tags', 1]`. */
export type TagIssue = { path: (string | number)[]; message: string };

const TAG_SET: ReadonlySet<string> = new Set(DISH_TAGS);
const VALID_TAGS_TEXT = DISH_TAGS.join(', ');

/** Type guard checking whether an unknown value is one of `DISH_TAGS`. */
export function isDishTag(value: unknown): value is DishTag {
  return typeof value === 'string' && TAG_SET.has(value);
}

/** "1 y 2", "1, 2 y 3". */
function joinPositions(positions: number[]): string {
  if (positions.length === 1) return String(positions[0]);
  return `${positions.slice(0, -1).join(', ')} y ${positions[positions.length - 1]}`;
}

/**
 * Validates the optional `tags` field of a published dish (RF-1, RF-2).
 * Reports all issues in a single pass; returns `tags` only when there are no issues.
 */
export function validateTags(raw: unknown): { tags: DishTag[]; issues: TagIssue[] } {
  if (raw === undefined || raw === null) return { tags: [], issues: [] };
  if (!Array.isArray(raw)) {
    return { tags: [], issues: [{ path: ['tags'], message: 'debe ser una lista de temáticas' }] };
  }

  const issues: TagIssue[] = [];
  const tags: DishTag[] = [];
  const positionsByTag = new Map<DishTag, number[]>();

  raw.forEach((item: unknown, index) => {
    if (typeof item !== 'string') {
      issues.push({
        path: ['tags', index],
        message: `la temática en la posición ${index + 1} debe ser un texto`,
      });
      return;
    }
    if (!isDishTag(item)) {
      issues.push({
        path: ['tags', index],
        message: `"${item}" no es una temática válida; valores permitidos: ${VALID_TAGS_TEXT}`,
      });
      return;
    }
    tags.push(item);
    positionsByTag.set(item, [...(positionsByTag.get(item) ?? []), index]);
  });

  for (const [tag, indexes] of positionsByTag) {
    if (indexes.length < 2) continue;
    const message = `la temática "${tag}" está repetida en las posiciones ${joinPositions(indexes.map((i) => i + 1))}`;
    for (const index of indexes.slice(1)) {
      issues.push({ path: ['tags', index], message });
    }
  }

  return issues.length > 0 ? { tags: [], issues } : { tags, issues };
}

/**
 * Extracts valid tags of a draft dish (RF-3), ignoring non-arrays, non-strings,
 * unknown tags and duplicates while preserving order of first appearance.
 */
export function draftTags(raw: unknown): DishTag[] {
  if (!Array.isArray(raw)) return [];
  const tags: DishTag[] = [];
  const seen = new Set<DishTag>();
  for (const item of raw as unknown[]) {
    if (!isDishTag(item) || seen.has(item)) continue;
    seen.add(item);
    tags.push(item);
  }
  return tags;
}
