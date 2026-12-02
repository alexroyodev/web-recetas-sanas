import { describe, expect, it } from 'vitest';
import { DISH_TAG_LABELS, DISH_TAGS, draftTags, validateTags, type DishTag, type TagIssue } from './tags';

function paths(issues: TagIssue[]): string[] {
  return issues.map((issue) => issue.path.join('.'));
}

describe('DISH_TAGS and DISH_TAG_LABELS', () => {
  it('defines the exact 8 closed dish tags in order', () => {
    expect(DISH_TAGS).toEqual([
      'comida-rapida',
      'hamburguesas',
      'asiatica',
      'italiana',
      'bowls',
      'navidenas',
      'postres',
      'desayunos',
    ]);
  });

  it('maps every dish tag to its Spanish display label', () => {
    const expected: Record<DishTag, string> = {
      'comida-rapida': 'Comida rápida',
      hamburguesas: 'Hamburguesas',
      asiatica: 'Asiática',
      italiana: 'Italiana',
      bowls: 'Bowls',
      navidenas: 'Navideñas',
      postres: 'Postres',
      desayunos: 'Desayunos',
    };
    expect(DISH_TAG_LABELS).toEqual(expected);
  });
});

describe('validateTags (published dish)', () => {
  it('treats undefined, null, and [] as no tags without issues (RF-1)', () => {
    for (const raw of [undefined, null, []]) {
      expect(validateTags(raw)).toEqual({ tags: [], issues: [] });
    }
  });

  it('accepts a valid list of 1 or more unique tags in order', () => {
    expect(validateTags(['hamburguesas'])).toEqual({
      tags: ['hamburguesas'],
      issues: [],
    });
    expect(validateTags(['bowls', 'asiatica', 'comida-rapida'])).toEqual({
      tags: ['bowls', 'asiatica', 'comida-rapida'],
      issues: [],
    });
    expect(validateTags([...DISH_TAGS])).toEqual({
      tags: [...DISH_TAGS],
      issues: [],
    });
  });

  it('rejects non-array values with a clear Spanish error (RF-2)', () => {
    for (const raw of ['hamburguesas', 42, true, { tag: 'bowls' }]) {
      const result = validateTags(raw);
      expect(result.tags).toEqual([]);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]!.path).toEqual(['tags']);
      expect(result.issues[0]!.message).toMatch(/lista/i);
    }
  });

  it('rejects non-string items with a clear Spanish error including position (RF-2)', () => {
    const result = validateTags([123, null, { id: 'bowls' }]);
    expect(result.tags).toEqual([]);
    expect(paths(result.issues)).toEqual(['tags.0', 'tags.1', 'tags.2']);
    expect(result.issues[0]!.message).toContain('1');
    expect(result.issues[1]!.message).toContain('2');
    expect(result.issues[2]!.message).toContain('3');
    for (const issue of result.issues) {
      expect(issue.message).toMatch(/texto/i);
    }
  });

  it('rejects unknown tag strings and wrong casing, listing valid tags (RF-2)', () => {
    const result = validateTags(['mexicana', 'Hamburguesas']);
    expect(result.tags).toEqual([]);
    expect(paths(result.issues)).toEqual(['tags.0', 'tags.1']);
    for (const issue of result.issues) {
      for (const valid of DISH_TAGS) {
        expect(issue.message).toContain(valid);
      }
    }
    expect(result.issues[0]!.message).toContain('mexicana');
    expect(result.issues[1]!.message).toContain('Hamburguesas');
  });

  it('rejects duplicate valid tags in the same dish (RF-2)', () => {
    const result = validateTags(['bowls', 'asiatica', 'bowls']);
    expect(result.tags).toEqual([]);
    expect(paths(result.issues)).toEqual(['tags.2']);
    expect(result.issues[0]!.message).toContain('bowls');
    expect(result.issues[0]!.message).toMatch(/repetid/i);
    expect(result.issues[0]!.message).toContain('1');
    expect(result.issues[0]!.message).toContain('3');
  });

  it('reports multiple different errors together without stopping at the first (RF-2)', () => {
    const result = validateTags(['asiatica', 99, 'mexicana', 'asiatica', null]);
    expect(result.tags).toEqual([]);
    expect(paths(result.issues).sort()).toEqual(['tags.1', 'tags.2', 'tags.3', 'tags.4'].sort());
  });
});

describe('draftTags (draft dish)', () => {
  it('returns [] for undefined, null, and non-array values (RF-3)', () => {
    for (const raw of [undefined, null, 'bowls', 123, { tag: 'bowls' }]) {
      expect(draftTags(raw)).toEqual([]);
    }
  });

  it('keeps only valid tags deduplicated in order of first appearance (RF-3)', () => {
    expect(
      draftTags(['mexicana', 42, 'bowls', null, 'Hamburguesas', 'asiatica', 'bowls', 'postres', 'asiatica']),
    ).toEqual(['bowls', 'asiatica', 'postres']);
  });
});
