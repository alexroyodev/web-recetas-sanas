import { describe, expect, it } from 'vitest';
import { fromNumber } from './exact';
import { buildNutrition, formatSourceLine, type NutritionView } from './nutrition';
import { validateFoodTable } from './nutrition-table';
import { foodData } from './test-fixtures';

/** Test foods (made-up values that pass the table checks), plus wine and a food whose kcal differ from 4/4/9. */
const table = validateFoodTable(
  [
    ...foodData(),
    { id: 'vino', name: 'Vino para cocinar', source: { database: 'BEDCA', reference: 'TEST-vino' }, kcal: 70, protein: 0, carbs: 0, fat: 0, alcohol: 10 },
    // Table kcal 100, calculated 4 · 22,5 = 90: within the margin, but the dish must use 90.
    { id: 'proteina', name: 'Proteína de prueba', source: { database: 'USDA', reference: 'TEST-proteina' }, kcal: 100, protein: 22.5, carbs: 0, fat: 0 },
    { id: 'pepino', name: 'Pepino', source: { database: 'BEDCA', reference: 'TEST-pepino' }, kcal: 12, protein: 0.6, carbs: 2.2, fat: 0.1 },
  ],
  { exists: true },
);
const foods = table.index;

function dish(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Plato',
    servings: 2,
    ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }],
    ...overrides,
  };
}

function values(view: NutritionView) {
  if (view.kind !== 'values') throw new Error(`expected values, got ${JSON.stringify(view)}`);
  return view;
}

function message(view: NutritionView): string {
  if (view.kind !== 'incomplete') throw new Error(`expected incomplete, got ${view.kind}`);
  return view.message;
}

describe('buildNutrition — calculation (RF-14, RF-16, RF-17, RF-18)', () => {
  it('table is valid for these tests', () => {
    expect(table.errors).toEqual([]);
  });

  it('220 g of a food with 20 g of protein per 100 g, 2 servings → 22 g per serving', () => {
    const view = values(buildNutrition(dish(), foods));
    expect(view.perServing.protein).toEqual(fromNumber(22));
    expect(view.display.protein).toBe('22 g');
    // 300 g → fat 4,4 · 2,2 / 2 = 4,84; kcal = 4 · 22 + 9 · 4,84 = 131,56
    expect(view.perServing.fat).toEqual(fromNumber(4.84));
    expect(view.perServing.kcal).toEqual(fromNumber(131.56));
    expect(view.display).toEqual({ kcal: '132', protein: '22 g', carbs: '0 g', fat: '4,8 g' });
  });

  it('calculates with 7,25 g, not with the 7,3 g that is shown, without intermediate rounding', () => {
    const view = values(
      buildNutrition(dish({ servings: 1, ingredients: [{ name: 'Pollo', grams: 7.25, food: 'pollo-contramuslo' }] }), foods),
    );
    expect(view.perServing.protein).toEqual(fromNumber(1.45));
    expect(view.display.protein).toBe('1,5 g');
  });

  it('keeps an exact fraction when the servings do not divide evenly', () => {
    const view = values(
      buildNutrition(dish({ servings: 3, ingredients: [{ name: 'Pollo', grams: 100, food: 'pollo-contramuslo' }] }), foods),
    );
    expect(view.perServing.protein).toEqual({ num: 20n, den: 3n });
    expect(view.display.protein).toBe('6,7 g');
  });

  it('counts alcohol in the kcal: 100 g of wine (10 g alcohol), 2 servings → 35 kcal (RF-16)', () => {
    const view = values(buildNutrition(dish({ ingredients: [{ name: 'Vino', grams: 100, food: 'vino' }] }), foods));
    expect(view.perServing.alcohol).toEqual(fromNumber(5));
    expect(view.perServing.kcal).toEqual(fromNumber(35));
    expect(view.display).toEqual({ kcal: '35', protein: '0 g', carbs: '0 g', fat: '0 g' });
  });

  it('takes the kcal from the macros, never from the table kcal (RF-16)', () => {
    const view = values(
      buildNutrition(dish({ servings: 1, ingredients: [{ name: 'Polvo', grams: 100, food: 'proteina' }] }), foods),
    );
    expect(view.display.kcal).toBe('90');
  });

  it('adds several ingredients and divides by the original servings (RF-14, RF-17)', () => {
    const view = values(
      buildNutrition(
        dish({
          servings: 2,
          ingredients: [
            { name: 'Arroz', grams: 150, food: 'arroz' },
            { name: 'Salmón', grams: 200, food: ' salmon-crudo ' },
          ],
        }),
        foods,
      ),
    );
    // protein: (150 · 7 + 200 · 20) / 100 / 2 = 25,25; carbs: 150 · 78 / 100 / 2 = 58,5
    // fat: (150 · 0,6 + 200 · 11) / 100 / 2 = 11,45; kcal: 4 · 25,25 + 4 · 58,5 + 9 · 11,45 = 438,05
    expect(view.perServing.protein).toEqual(fromNumber(25.25));
    expect(view.perServing.carbs).toEqual(fromNumber(58.5));
    expect(view.perServing.fat).toEqual(fromNumber(11.45));
    expect(view.perServing.kcal).toEqual(fromNumber(438.05));
    expect(view.display).toEqual({ kcal: '438', protein: '25,3 g', carbs: '58,5 g', fat: '11,5 g' });
  });

  it('reads the ingredients inside groups', () => {
    const view = values(
      buildNutrition(
        dish({
          ingredients: [
            { title: 'Base', items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] },
            { title: 'Salsa', items: [{ name: 'Soja', grams: 50, food: 'soja' }] },
          ],
        }),
        foods,
      ),
    );
    // protein: (220 · 20 + 50 · 8) / 100 / 2 = 24
    expect(view.perServing.protein).toEqual(fromNumber(24));
  });
});

describe('buildNutrition — "al gusto" and Fuentes (RF-15, RF-23, RF-24)', () => {
  it('does not count an "al gusto" ingredient, even with an existing food, nor lists it in Fuentes', () => {
    const view = values(
      buildNutrition(
        dish({
          ingredients: [
            { name: 'Pollo', grams: 220, food: 'pollo-contramuslo' },
            { name: 'Miel', toTaste: true, food: 'miel' },
          ],
        }),
        foods,
      ),
    );
    expect(view.perServing.carbs).toEqual(fromNumber(0));
    expect(view.sources.map((line) => line.name)).toEqual(['Contramuslo de pollo, crudo']);
  });

  it('lists each food once, in order of first appearance among the ingredients that count', () => {
    const view = values(
      buildNutrition(
        dish({
          ingredients: [
            { title: 'Base', items: [{ name: 'Sal', toTaste: true, food: 'sal' }, { name: 'Soja', grams: 10, food: 'soja' }] },
            { title: 'Relleno', items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] },
            { title: 'Salsa', items: [{ name: 'Más soja', grams: 5, food: 'soja' }, { name: 'Sal', grams: 1, food: 'sal' }] },
          ],
        }),
        foods,
      ),
    );
    expect(view.sources).toEqual([
      { name: 'Salsa de soja', database: 'USDA', reference: 'TEST-soja' },
      { name: 'Contramuslo de pollo, crudo', database: 'USDA', reference: 'TEST-pollo-contramuslo' },
      { name: 'Sal', database: 'USDA', reference: 'TEST-sal' },
    ]);
  });

  it('writes a Fuentes line as "<nombre> — <base> <referencia>"', () => {
    expect(formatSourceLine({ name: 'Salmón, crudo', database: 'BEDCA', reference: '12345' })).toBe(
      'Salmón, crudo — BEDCA 12345',
    );
  });

  it('shows the database trimmed in Fuentes when the table writes it with spaces (RF-1, RF-23)', () => {
    const spaced = validateFoodTable(
      [{ id: 'pepino', name: 'Pepino', source: { database: ' BEDCA ', reference: ' 123 ' }, kcal: 12, protein: 0.6, carbs: 2.2, fat: 0.1 }],
      { exists: true },
    );
    expect(spaced.errors).toEqual([]);
    const view = values(buildNutrition(dish({ ingredients: [{ name: 'Pepino', grams: 100, food: 'pepino' }] }), spaced.index));
    expect(view.sources.map(formatSourceLine)).toEqual(['Pepino — BEDCA 123']);
  });

  it('hides the block when every ingredient is "al gusto" (RF-24)', () => {
    const view = buildNutrition(dish({ ingredients: [{ name: 'Sal', toTaste: true }, { name: 'Miel', toTaste: true, food: 'miel' }] }), foods);
    expect(view).toEqual({ kind: 'hidden' });
  });

  it('hides the block of a draft with every ingredient "al gusto" and valid servings (RF-24)', () => {
    const view = buildNutrition(dish({ draft: true, ingredients: [{ name: 'Sal', toTaste: true }] }), foods);
    expect(view).toEqual({ kind: 'hidden' });
  });

  it('"Macros incompletas" wins over hiding: every ingredient "al gusto" and no servings (RF-24, RF-26)', () => {
    const data = dish({ draft: true, ingredients: [{ name: 'Sal', toTaste: true }] });
    delete data.servings;
    expect(message(buildNutrition(data, foods))).toBe('Macros incompletas: faltan las raciones');
  });
});

describe('buildNutrition — Macros incompletas (RF-26, RF-27)', () => {
  it('names the ingredients without food or with a food that does not exist', () => {
    const view = buildNutrition(
      dish({
        draft: true,
        ingredients: [
          { name: 'Pollo', grams: 220, food: 'pollo-contramuslo' },
          { name: 'Pepino', grams: 100 },
          { name: 'Edamame', grams: 80, food: 'edamame' },
        ],
      }),
      foods,
    );
    expect(view).toEqual({ kind: 'incomplete', message: 'Macros incompletas: faltan Pepino, Edamame' });
  });

  it.each([20, 0, undefined, '2', 2.5])('servings = %j → "faltan las raciones"', (servings) => {
    expect(message(buildNutrition(dish({ draft: true, servings }), foods))).toBe('Macros incompletas: faltan las raciones');
  });

  it('servings missing and an ingredient without food → "faltan las raciones y Pepino"', () => {
    const data = dish({ draft: true, ingredients: [{ name: 'Pepino', grams: 100 }] });
    delete data.servings;
    expect(message(buildNutrition(data, foods))).toBe('Macros incompletas: faltan las raciones y Pepino');
  });

  it.each([
    ['missing', undefined],
    ['an empty list', []],
    ['not a list', 'pollo'],
    ['a list mixing groups and loose ingredients', [{ title: 'Base', items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] }, { name: 'Pepino', grams: 100, food: 'pepino' }]],
    ['a group without title', [{ items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] }]],
    ['a group with a blank title', [{ title: '  ', items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] }]],
    ['a group without ingredients', [{ title: 'Base', items: [] }]],
    ['a group whose ingredients are not a list', [{ title: 'Base', items: 'pollo' }]],
  ])('ingredients that are %s → "faltan los ingredientes"', (_case, ingredients) => {
    expect(message(buildNutrition(dish({ draft: true, ingredients }), foods))).toBe(
      'Macros incompletas: faltan los ingredientes',
    );
  });

  it('no servings and no ingredients → "faltan las raciones y los ingredientes"', () => {
    expect(message(buildNutrition({ name: 'Vacío', draft: true }, foods))).toBe(
      'Macros incompletas: faltan las raciones y los ingredientes',
    );
  });

  it('a dish that is not a set of fields gives the same text', () => {
    expect(message(buildNutrition(undefined, foods))).toBe('Macros incompletas: faltan las raciones y los ingredientes');
  });

  it.each([
    ['without grams and not "al gusto"', { name: 'Pepino', food: 'pepino' }],
    ['with 0 g', { name: 'Pepino', grams: 0, food: 'pepino' }],
    ['with negative grams', { name: 'Pepino', grams: -5, food: 'pepino' }],
    ['with grams that are not a number', { name: 'Pepino', grams: '100', food: 'pepino' }],
    ['"al gusto" with grams', { name: 'Pepino', toTaste: true, grams: 100, food: 'pepino' }],
    ['with an empty food', { name: 'Pepino', grams: 100, food: '' }],
    ['with a blank food', { name: 'Pepino', grams: 100, food: '   ' }],
    ['with the number 123 as food', { name: 'Pepino', grams: 100, food: 123 }],
    ['with a list as food', { name: 'Pepino', grams: 100, food: ['pepino'] }],
    ['with a food in capitals', { name: 'Pepino', grams: 100, food: 'Pepino' }],
  ])('an ingredient %s is listed', (_case, ingredient) => {
    const view = buildNutrition(
      dish({ draft: true, ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, ingredient] }),
      foods,
    );
    expect(message(view)).toBe('Macros incompletas: faltan Pepino');
  });

  it.each([
    ['"sí"', 'sí'],
    ['false', false],
    ['1', 1],
    ['null', null],
  ])('an ingredient with "al gusto" = %s, valid grams and an existing food is a datum not valid: listed, no figures (RF-27)', (_case, toTaste) => {
    const view = buildNutrition(
      dish({
        draft: true,
        ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, { name: 'Pepino', grams: 100, food: 'pepino', toTaste }],
      }),
      foods,
    );
    expect(view).toEqual({ kind: 'incomplete', message: 'Macros incompletas: faltan Pepino' });
  });

  it('an unnamed ingredient with an "al gusto" that is not true is named by its position, together with the servings (RF-27)', () => {
    const view = buildNutrition(
      dish({
        draft: true,
        servings: undefined,
        ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, { grams: 100, food: 'pepino', toTaste: 'sí' }],
      }),
      foods,
    );
    expect(message(view)).toBe('Macros incompletas: faltan las raciones y (sin nombre, n.º 2)');
  });

  it('an ingredient without "al gusto" at all is a normal ingredient that counts', () => {
    const view = values(buildNutrition(dish({ draft: true, ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }] }), foods));
    expect(view.display.protein).toBe('22 g');
  });

  it('names an ingredient without a name by its position among all ingredients, also inside groups', () => {
    const view = buildNutrition(
      dish({
        draft: true,
        ingredients: [
          { title: 'Base', items: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, { name: 'Soja', grams: 10, food: 'soja' }] },
          { title: 'Salsa', items: [{ grams: 10 }] },
        ],
      }),
      foods,
    );
    expect(message(view)).toBe('Macros incompletas: faltan (sin nombre, n.º 3)');
  });

  it('names an entry that is not an ingredient with data by its position', () => {
    const view = buildNutrition(
      dish({ draft: true, ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, 'pepino', null] }),
      foods,
    );
    expect(message(view)).toBe('Macros incompletas: faltan (sin nombre, n.º 2), (sin nombre, n.º 3)');
  });

  it('uses the trimmed name of the ingredient', () => {
    const view = buildNutrition(dish({ draft: true, ingredients: [{ name: '  Pepino  ', grams: 100 }] }), foods);
    expect(message(view)).toBe('Macros incompletas: faltan Pepino');
  });

  it('a missing name alone does not stop the calculation (RF-27)', () => {
    const view = values(buildNutrition(dish({ draft: true, ingredients: [{ grams: 220, food: 'pollo-contramuslo' }] }), foods));
    expect(view.display.protein).toBe('22 g');
  });

  it('never gives partial macros: one valid ingredient and one without food → incomplete', () => {
    const view = buildNutrition(
      dish({ draft: true, ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }, { name: 'Pepino', grams: 100 }] }),
      foods,
    );
    expect(view.kind).toBe('incomplete');
    expect(view).not.toHaveProperty('display');
    expect(view).not.toHaveProperty('sources');
  });
});

describe('buildNutrition — what a draft ignores (RF-25, RF-28)', () => {
  it('ignores a food that does not exist in an "al gusto" ingredient', () => {
    const view = values(
      buildNutrition(
        dish({
          draft: true,
          ingredients: [
            { name: 'Pollo', grams: 220, food: 'pollo-contramuslo' },
            { name: 'Pimienta', toTaste: true, food: 'pimienta-negra' },
          ],
        }),
        foods,
      ),
    );
    expect(view.display.protein).toBe('22 g');
    expect(view.sources).toHaveLength(1);
  });

  it('hides the block when the only "al gusto" ingredient has a food that does not exist', () => {
    expect(buildNutrition(dish({ draft: true, ingredients: [{ name: 'Pimienta', toTaste: true, food: 'no-existe' }] }), foods)).toEqual({
      kind: 'hidden',
    });
  });

  it('ignores unknown keys of an ingredient', () => {
    const view = values(
      buildNutrition(dish({ draft: true, ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo', peso: 3, fod: 'x' }] }), foods),
    );
    expect(view.display.protein).toBe('22 g');
  });

  it('a draft with every datum valid shows its macros like a published dish (RF-25)', () => {
    expect(buildNutrition(dish({ draft: true }), foods)).toEqual(buildNutrition(dish(), foods));
  });
});

describe('buildNutrition — per100g (spec 006, RF-4, RF-5)', () => {
  it('calculates exact per100g macros and kcal (4/4/9/7) and formats displayPer100g', () => {
    // Arroz 150 g (7 P, 78 C, 0.6 F) + Salmón 200 g (20 P, 0 C, 11 F) → totalGrams = 350 g
    // totalP = 10.5 + 40 = 50.5 = 101/2 → per100g P = (101/2 * 100) / 350 = 101/7
    // totalC = 117 → per100g C = 11700 / 350 = 234/7
    // totalF = 0.9 + 22 = 22.9 = 229/10 → per100g F = 2290 / 350 = 229/35
    // kcal = 4*(101/7) + 4*(234/7) + 9*(229/35) = (404 + 936)/7 + 2061/35 = 6700/35 + 2061/35 = 8761/35 ≈ 250.314...
    const view = values(
      buildNutrition(
        dish({
          servings: 2,
          ingredients: [
            { name: 'Arroz', grams: 150, food: 'arroz' },
            { name: 'Salmón', grams: 200, food: 'salmon-crudo' },
          ],
        }),
        foods,
      ),
    );
    expect(view.per100g.protein).toEqual({ num: 101n, den: 7n });
    expect(view.per100g.carbs).toEqual({ num: 234n, den: 7n });
    expect(view.per100g.fat).toEqual({ num: 229n, den: 35n });
    expect(view.per100g.alcohol).toEqual(fromNumber(0));
    expect(view.per100g.kcal).toEqual({ num: 8761n, den: 35n });
    expect(view.displayPer100g).toEqual({
      kcal: '250',
      protein: '14,4 g',
      carbs: '33,4 g',
      fat: '6,5 g',
    });
  });

  it('derives per100g kcal from macros including alcohol (7 kcal/g), never from table kcal', () => {
    const wineView = values(
      buildNutrition(dish({ servings: 2, ingredients: [{ name: 'Vino', grams: 100, food: 'vino' }] }), foods),
    );
    expect(wineView.per100g.alcohol).toEqual(fromNumber(10));
    expect(wineView.per100g.kcal).toEqual(fromNumber(70));
    expect(wineView.displayPer100g).toEqual({ kcal: '70', protein: '0 g', carbs: '0 g', fat: '0 g' });

    const proteinView = values(
      buildNutrition(dish({ servings: 1, ingredients: [{ name: 'Polvo', grams: 50, food: 'proteina' }] }), foods),
    );
    expect(proteinView.per100g.protein).toEqual(fromNumber(22.5));
    expect(proteinView.per100g.kcal).toEqual(fromNumber(90));
    expect(proteinView.displayPer100g.kcal).toBe('90');
  });

  it('excludes "al gusto" ingredients from totalGrams and per100g', () => {
    const withoutToTaste = values(
      buildNutrition(
        dish({
          servings: 2,
          ingredients: [{ name: 'Pollo', grams: 220, food: 'pollo-contramuslo' }],
        }),
        foods,
      ),
    );
    const withToTaste = values(
      buildNutrition(
        dish({
          servings: 2,
          ingredients: [
            { name: 'Pollo', grams: 220, food: 'pollo-contramuslo' },
            { name: 'Miel', toTaste: true, food: 'miel' },
            { name: 'Sal', toTaste: true },
          ],
        }),
        foods,
      ),
    );
    expect(withToTaste.per100g).toEqual(withoutToTaste.per100g);
    expect(withToTaste.per100g.protein).toEqual(fromNumber(20));
    expect(withToTaste.displayPer100g).toEqual(withoutToTaste.displayPer100g);
  });

  it('is completely independent of servings (1 serving vs 4 servings give identical per100g)', () => {
    const ingredients = [
      { name: 'Arroz', grams: 150, food: 'arroz' },
      { name: 'Salmón', grams: 200, food: 'salmon-crudo' },
    ];
    const oneServing = values(buildNutrition(dish({ servings: 1, ingredients }), foods));
    const fourServings = values(buildNutrition(dish({ servings: 4, ingredients }), foods));
    expect(oneServing.per100g).toEqual(fourServings.per100g);
    expect(oneServing.per100g.kcal).toEqual({ num: 8761n, den: 35n });
    expect(oneServing.displayPer100g).toEqual(fourServings.displayPer100g);
  });
});
