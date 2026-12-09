import { describe, expect, it } from 'vitest';
import {
  MAX_RECOMMENDED,
  MAX_RECOMMENDED_NAME,
  MAX_RECOMMENDED_NOTE,
  draftRecommended,
  validateRecommended,
} from './recommended';

const VALID_ITEM = {
  name: 'Sartén antiadherente 24 cm',
  url: 'https://www.amazon.es/dp/B000000001?tag=pecasano-21',
  note: 'Ideal para saltear sin apenas aceite.',
};

describe('validateRecommended — valid inputs', () => {
  it('exports the expected limits', () => {
    expect(MAX_RECOMMENDED).toBe(6);
    expect(MAX_RECOMMENDED_NAME).toBe(120);
    expect(MAX_RECOMMENDED_NOTE).toBe(160);
  });

  it.each([[undefined], [null], [[]]])('returns empty items and no issues for %j', (raw) => {
    expect(validateRecommended(raw)).toEqual({ items: [], issues: [] });
  });

  it('trims name, url and note, and omits empty/null/undefined note', () => {
    const result = validateRecommended([
      {
        name: '  Sartén de hierro  ',
        url: '  https://www.amazon.es/dp/B000000001?tag=pecasano-21  ',
        note: '  Dura toda la vida.  ',
      },
      {
        name: 'Báscula de cocina',
        url: 'https://amzn.to/3abc123',
        note: '   ',
      },
      {
        name: 'Espátula de silicona',
        url: 'https://example.com/espatula',
        note: null,
      },
      {
        name: 'Molde de horno',
        url: 'https://example.com/molde',
      },
    ]);

    expect(result.issues).toEqual([]);
    expect(result.items).toEqual([
      {
        name: 'Sartén de hierro',
        url: 'https://www.amazon.es/dp/B000000001?tag=pecasano-21',
        note: 'Dura toda la vida.',
      },
      {
        name: 'Báscula de cocina',
        url: 'https://amzn.to/3abc123',
      },
      {
        name: 'Espátula de silicona',
        url: 'https://example.com/espatula',
      },
      {
        name: 'Molde de horno',
        url: 'https://example.com/molde',
      },
    ]);
    expect(result.items[1]).not.toHaveProperty('note');
    expect(result.items[2]).not.toHaveProperty('note');
    expect(result.items[3]).not.toHaveProperty('note');
  });

  it('accepts up to 6 items at max lengths', () => {
    const items = Array.from({ length: MAX_RECOMMENDED }, (_, i) => ({
      name: 'a'.repeat(MAX_RECOMMENDED_NAME),
      url: `https://example.com/item-${i + 1}`,
      note: 'b'.repeat(MAX_RECOMMENDED_NOTE),
    }));
    const result = validateRecommended(items);
    expect(result.issues).toEqual([]);
    expect(result.items).toHaveLength(MAX_RECOMMENDED);
  });
});

describe('validateRecommended — invalid inputs', () => {
  it.each(['texto', 42, true, { name: 'Sartén', url: 'https://example.com' }])(
    'rejects non-array value %j',
    (raw) => {
      const result = validateRecommended(raw);
      expect(result.items).toEqual([]);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.path).toEqual(['recommended']);
    },
  );

  it('rejects more than 6 items and still validates every item', () => {
    const items = [
      ...Array.from({ length: 6 }, (_, i) => ({
        name: `Producto ${i + 1}`,
        url: `https://example.com/p-${i + 1}`,
      })),
      { name: '', url: 'http://inseguro.example.com' },
    ];
    const result = validateRecommended(items);
    expect(result.items).toEqual([]);
    expect(result.issues[0]?.path).toEqual(['recommended']);
    expect(result.issues[0]?.message).toContain('puede tener como máximo 6 elementos');
    expect(result.issues.map((i) => i.path)).toEqual([
      ['recommended'],
      ['recommended', 6, 'name'],
      ['recommended', 6, 'url'],
    ]);
  });

  it('rejects non-object items', () => {
    const result = validateRecommended(['https://example.com', null, 123, []]);
    expect(result.items).toEqual([]);
    expect(result.issues.map((i) => i.path)).toEqual([
      ['recommended', 0],
      ['recommended', 1],
      ['recommended', 2],
      ['recommended', 3],
    ]);
  });

  it('rejects unknown keys with exact message and path', () => {
    const result = validateRecommended([
      {
        ...VALID_ITEM,
        price: 19.99,
        constructor: 1,
      },
    ]);
    expect(result.items).toEqual([]);
    expect(result.issues).toEqual([
      { path: ['recommended', 0, 'price'], message: 'clave desconocida "price"' },
      { path: ['recommended', 0, 'constructor'], message: 'clave desconocida "constructor"' },
    ]);
  });

  it('validates name: required, non-empty string, <= 120 chars', () => {
    const result = validateRecommended([
      { url: 'https://example.com/1' },
      { name: '   ', url: 'https://example.com/2' },
      { name: 123, url: 'https://example.com/3' },
      { name: 'a'.repeat(MAX_RECOMMENDED_NAME + 1), url: 'https://example.com/4' },
    ]);
    expect(result.items).toEqual([]);
    expect(result.issues.map((i) => i.path)).toEqual([
      ['recommended', 0, 'name'],
      ['recommended', 1, 'name'],
      ['recommended', 2, 'name'],
      ['recommended', 3, 'name'],
    ]);
  });

  it.each([
    [undefined],
    [null],
    ['   '],
    [123],
    ['http://example.com/producto'],
    ['javascript:alert(1)'],
    ['ftp://example.com/archivo'],
    ['no-es-una-url'],
    ['https://'],
    ['https://user:pass@example.com/producto'],
    ['https://user@example.com/producto'],
  ])('rejects invalid url %j', (url) => {
    const result = validateRecommended([{ name: 'Item', url }]);
    expect(result.items).toEqual([]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]?.path).toEqual(['recommended', 0, 'url']);
  });

  it('validates note: optional string <= 160 chars', () => {
    const result = validateRecommended([
      { ...VALID_ITEM, note: 123 },
      { ...VALID_ITEM, note: 'x'.repeat(MAX_RECOMMENDED_NOTE + 1) },
    ]);
    expect(result.items).toEqual([]);
    expect(result.issues.map((i) => i.path)).toEqual([
      ['recommended', 0, 'note'],
      ['recommended', 1, 'note'],
    ]);
  });

  it('reports all errors of an item together', () => {
    const result = validateRecommended([
      {
        name: '',
        url: 'http://example.com',
        note: 'x'.repeat(MAX_RECOMMENDED_NOTE + 5),
        extra: 'nope',
      },
    ]);
    expect(result.items).toEqual([]);
    expect(result.issues.map((i) => i.path)).toEqual([
      ['recommended', 0, 'name'],
      ['recommended', 0, 'url'],
      ['recommended', 0, 'note'],
      ['recommended', 0, 'extra'],
    ]);
  });
});

describe('draftRecommended', () => {
  it('returns empty array for non-arrays', () => {
    for (const raw of [undefined, null, 'texto', 123, {}]) {
      expect(draftRecommended(raw)).toEqual([]);
    }
  });

  it('keeps valid items, strips unknown keys, drops invalid items, and caps at 6', () => {
    const raw = [
      'no-es-objeto',
      { name: '', url: 'https://example.com/0' },
      { name: 'HTTP inválido', url: 'http://example.com/1' },
      { name: '  Con clave extra  ', url: ' https://example.com/1 ', note: '  Nota  ', tienda: 'Amazon' },
      { name: 'Con nota mala', url: 'https://example.com/2', note: 'x'.repeat(MAX_RECOMMENDED_NOTE + 1) },
      { name: 'Item 3', url: 'https://example.com/3' },
      { name: 'Item 4', url: 'https://example.com/4' },
      { name: 'Item 5', url: 'https://example.com/5' },
      { name: 'Item 6', url: 'https://example.com/6' },
      { name: 'Item 7 sobrante', url: 'https://example.com/7' },
    ];

    const items = draftRecommended(raw);
    expect(items).toEqual([
      { name: 'Con clave extra', url: 'https://example.com/1', note: 'Nota' },
      { name: 'Con nota mala', url: 'https://example.com/2' },
      { name: 'Item 3', url: 'https://example.com/3' },
      { name: 'Item 4', url: 'https://example.com/4' },
      { name: 'Item 5', url: 'https://example.com/5' },
      { name: 'Item 6', url: 'https://example.com/6' },
    ]);
    expect(items).toHaveLength(MAX_RECOMMENDED);
  });
});
