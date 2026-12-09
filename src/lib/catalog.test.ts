import { describe, expect, it } from 'vitest';
import {
  formatAllErrors,
  formatValidationErrors,
  selectVisibleDishes,
  toDraftView,
  validateCatalog,
  type ValidationError,
} from './catalog';
import {
  NO_PHOTOS,
  draftEntry,
  entry,
  incompleteDraftEntry,
  invalidEntryWithName,
  invalidEntryWithoutName,
  NO_FOODS,
  foodData,
  foodIndex,
  validDishData,
  validEntry,
  videoData,
  TEST_IG,
  TEST_IG_URL,
  TEST_TT,
  TEST_TT_URL,
  TEST_VIMEO_URL,
  TEST_YT,
  TEST_YT_PROFILE,
  TEST_YT_URL,
} from './test-fixtures';
import { validateFoodTable } from './nutrition-table';
import { legalBuildIssues, validateLegalTexts, validateOwner } from './legal';

/** "dishId field" pairs, handy to compare errors without their messages. */
function errorKeys(errors: ValidationError[]): string[] {
  return errors.map((error) => `${error.dishId} ${error.field}`);
}

describe('validateCatalog — valid published dishes', () => {
  it('returns no errors and the dishes with their id, sorted by name (RF-20)', () => {
    const catalog = validateCatalog(
      [
        validEntry('pizza', 'Pizza'),
        validEntry('pina', 'Piña'),
        validEntry('avena', 'avena'),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['avena', 'pina', 'pizza']);
    expect(catalog.published[0]).toMatchObject({ id: 'avena', name: 'avena', servings: 2, draft: false });
  });

  it('returns an empty catalog for no entries', () => {
    expect(validateCatalog([], NO_PHOTOS, foodIndex)).toEqual({ published: [], drafts: [], errors: [] });
  });

  it('accepts a photo that exists in the project (RF-4)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'pollo.jpg' })],
      new Set(['pollo.jpg']),
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published[0]?.photo).toBe('pollo.jpg');
  });
});

describe('validateCatalog — invalid published dishes (RF-22, RF-24, RF-25)', () => {
  it('returns every error of every dish in a single call (RF-25)', () => {
    const catalog = validateCatalog(
      [validEntry('ok', 'Plato correcto'), invalidEntryWithName(), invalidEntryWithoutName()],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual([
      'tortilla-ligera servings',
      'tortilla-ligera ingredients.1.title',
      'tortilla-ligera ingredients.2.items.0.grams',
      'tortilla-ligera steps.1',
      'plato-sin-nombre name',
      'plato-sin-nombre steps',
    ]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['ok']);
  });

  it('identifies a dish without a name by its id (RF-24)', () => {
    const [error] = validateCatalog([invalidEntryWithoutName()], NO_PHOTOS, foodIndex).errors;
    expect(error).toMatchObject({ dishId: 'plato-sin-nombre', field: 'name' });
    expect(error?.dishName).toBeUndefined();
  });

  it('keeps the name of a dish that has one, to identify it', () => {
    const [error] = validateCatalog([invalidEntryWithName()], NO_PHOTOS, foodIndex).errors;
    expect(error).toMatchObject({ dishId: 'tortilla-ligera', dishName: 'Tortilla ligera' });
  });

  it('rejects a photo that does not exist in the project (RF-4)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'no-existe.jpg' })],
      new Set(['pollo.jpg']),
      foodIndex,
    );
    expect(catalog.errors).toEqual([
      expect.objectContaining({ dishId: 'pollo', field: 'photo' }),
    ]);
    expect(catalog.errors[0]?.message).toContain('no-existe.jpg');
    expect(catalog.published).toEqual([]);
  });

  it('also reports a missing photo when other fields fail (RF-25)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'no-existe.jpg', servings: 0 })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['pollo servings', 'pollo photo']);
  });

  it('reports a photo given as a link only once, as a link (RF-3)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'https://example.com/pollo.jpg' })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([
      expect.objectContaining({
        field: 'photo',
        message: 'la foto debe ser un archivo del proyecto, no un enlace',
      }),
    ]);
  });

  it.each([['"true"'], [1], [null], ['sí']])('rejects draft that is not a boolean (%s)', (draft) => {
    const catalog = validateCatalog([validEntry('pollo', 'Pollo', { draft })], NO_PHOTOS, foodIndex);
    expect(errorKeys(catalog.errors)).toEqual(['pollo draft']);
    expect(catalog.published).toEqual([]);
  });

  it('treats draft: false as a published dish', () => {
    const catalog = validateCatalog([validEntry('pollo', 'Pollo', { draft: false })], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    expect(catalog.published).toHaveLength(1);
  });
});

describe('validateCatalog — a dish file that is not a set of fields (RF-22, RF-25, RNF-1)', () => {
  const NOT_A_DISH = 'el plato debe ser un conjunto de campos (nombre, descripción, ingredientes…)';

  it.each([
    ['an empty file', undefined],
    ['null', null],
    ['a plain text', 'hola'],
    ['a number', 5],
    ['a list', ['nombre: Pollo', 'raciones: 2']],
  ])('reports %s as a Spanish error of that dish, together with the errors of the other dishes', (_, data) => {
    const catalog = validateCatalog(
      [{ id: 'roto', data }, invalidEntryWithoutName(), validEntry('ok', 'Plato correcto')],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors[0]).toEqual({ dishId: 'roto', field: '', fieldLabel: 'plato', message: NOT_A_DISH });
    expect(errorKeys(catalog.errors)).toEqual(['roto ', 'plato-sin-nombre name', 'plato-sin-nombre steps']);
    expect(catalog.drafts).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['ok']);
  });

  it('names it by its id in the single error text', () => {
    const { errors } = validateCatalog([{ id: 'roto', data: null }, invalidEntryWithoutName()], NO_PHOTOS, foodIndex);
    const lines = formatValidationErrors(errors).split('\n');
    expect(lines[0]).toBe('3 errores en 2 platos:');
    expect(lines[1]).toBe(`- Plato roto: plato — ${NOT_A_DISH}`);
  });
});

describe('validateCatalog — repeated names among published dishes (RF-23)', () => {
  it('rejects two dishes whose names differ only in case and accents', () => {
    const catalog = validateCatalog(
      [validEntry('pollo-teriyaki', 'Pollo teriyaki'), validEntry('pollo-2', 'pollo teriyáki')],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['pollo-teriyaki name', 'pollo-2 name']);
    for (const error of catalog.errors) {
      expect(error.message).toContain('pollo-teriyaki');
      expect(error.message).toContain('pollo-2');
    }
    expect(catalog.errors[0]?.message).toContain('"Pollo teriyaki"');
    expect(catalog.published).toEqual([]);
  });

  it('does not treat "Pina" and "Piña" as the same name', () => {
    const catalog = validateCatalog([validEntry('pina', 'Pina'), validEntry('pinya', 'Piña')], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.name)).toEqual(['Pina', 'Piña']);
  });

  it('detects a repeated name even when one of the dishes has other errors', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Gazpacho'), validEntry('b', 'GAZPACHO', { servings: 0 })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['a name', 'b servings', 'b name']);
  });

  it('reports every dish of a name repeated three times', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Gazpacho'), validEntry('b', 'gazpacho'), validEntry('c', 'Gazpachó')],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['a name', 'b name', 'c name']);
  });
});

describe('formatValidationErrors (RF-22, RF-24, RF-25)', () => {
  const errors = validateCatalog([invalidEntryWithName(), invalidEntryWithoutName()], NO_PHOTOS, foodIndex).errors;
  const text = formatValidationErrors(errors);
  const lines = text.split('\n');

  it('builds a single text with a header and one line per error', () => {
    expect(lines[0]).toBe('6 errores en 2 platos:');
    expect(lines).toHaveLength(1 + 6);
  });

  it('names each dish by its name and id, or only by its id when it has no name (RF-24)', () => {
    expect(lines[1]).toMatch(/^- Plato "Tortilla ligera" \(tortilla-ligera\): raciones \[servings\] — /);
    expect(lines[5]).toMatch(/^- Plato plato-sin-nombre: nombre \[name\] — /);
  });

  it('names steps by their number', () => {
    expect(text).toContain('paso 2 [steps.1] — el paso no puede estar vacío');
  });

  it('names a group without a title by its number, and other groups by their title', () => {
    expect(text).toContain('grupo 2: título [ingredients.1.title]');
    expect(text).toContain('grupo "Salsa", ingrediente 1 ("Yogur"): gramos [ingredients.2.items.0.grams]');
  });

  it('names a loose ingredient by its number and name', () => {
    const [error] = validateCatalog(
      [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 60 }, { name: 'Sal' }] })],
      NO_PHOTOS,
      foodIndex,
    ).errors;
    expect(formatValidationErrors([error!])).toContain('ingrediente 2 ("Sal"): gramos [ingredients.1.grams]');
  });

  it('uses the singular for a single error', () => {
    const one = validateCatalog([validEntry('pollo', 'Pollo', { servings: 0 })], NO_PHOTOS, foodIndex).errors;
    expect(formatValidationErrors(one).split('\n')[0]).toBe('1 error en 1 plato:');
  });

  it('returns an empty text when there are no errors', () => {
    expect(formatValidationErrors([])).toBe('');
  });

  it('keeps the errors of each dish together, in dish order', () => {
    const mixed = validateCatalog(
      [validEntry('a', 'Gazpacho', { servings: 0 }), validEntry('b', 'gazpacho'), validEntry('c', 'Pisto', { totalMinutes: 0 })],
      NO_PHOTOS,
      foodIndex,
    ).errors;
    const dishOrder = formatValidationErrors(mixed)
      .split('\n')
      .slice(1)
      .map((line) => /\((\w)\)/.exec(line)?.[1]);
    expect(dishOrder).toEqual(['a', 'a', 'b', 'c']);
  });
});

describe('fixtures', () => {
  it('validDishData is a valid published dish', () => {
    expect(validateCatalog([entry('x', validDishData())], NO_PHOTOS, foodIndex).errors).toEqual([]);
  });
});

describe('validateCatalog — drafts (RF-26, RF-29, RF-31)', () => {
  it('accepts an incomplete draft without errors and leaves the bad fields undefined', () => {
    const catalog = validateCatalog([incompleteDraftEntry()], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    expect(catalog.published).toEqual([]);
    expect(catalog.drafts).toHaveLength(1);
    const [draft] = catalog.drafts;
    expect(draft).toMatchObject({ id: 'lasana-calabacin', isDraft: true, name: 'Lasaña de calabacín', totalMinutes: 30 });
    expect(draft!.steps).toBeUndefined();
    expect(draft!.photo).toBeUndefined();
    expect(draft!.servings).toBeUndefined();
  });

  it('does not report a draft named like a published dish, nor two drafts with the same name', () => {
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo teriyaki'),
        draftEntry('pollo-2', validDishData({ name: 'pollo teriyáki' })),
        draftEntry('pollo-3', { name: 'Pollo Teriyaki' }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['pollo']);
    expect(catalog.drafts.map((dish) => dish.id).sort()).toEqual(['pollo-2', 'pollo-3']);
  });

  it('validates the same dish fully once it is published (draft: false)', () => {
    const draft = incompleteDraftEntry();
    const published = entry(draft.id, { ...(draft.data as Record<string, unknown>), draft: false });
    const catalog = validateCatalog([published], NO_PHOTOS, foodIndex);
    expect(errorKeys(catalog.errors)).toEqual(['lasana-calabacin servings', 'lasana-calabacin steps']);
    expect(catalog.drafts).toEqual([]);
    expect(catalog.published).toEqual([]);
  });

  it('checks repeated names once a draft is published', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo teriyaki'), validEntry('pollo-2', 'pollo teriyáki', { draft: false })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['pollo name', 'pollo-2 name']);
  });
});

describe('toDraftView (RF-29, RF-30)', () => {
  it('keeps every valid field of a complete draft', () => {
    const view = toDraftView(draftEntry('pollo', validDishData()), NO_PHOTOS);
    expect(view).toMatchObject({
      id: 'pollo',
      isDraft: true,
      name: 'Pollo teriyaki',
      totalMinutes: 30,
      difficulty: 'fácil',
      servings: 2,
      ingredients: [
        { name: 'Contramuslo de pollo', grams: 300 },
        { name: 'Sal', toTaste: true },
      ],
      steps: ['Corta el pollo en dados.', 'Saltea a fuego fuerte.'],
    });
  });

  it('treats invalid or missing fields as not given', () => {
    const view = toDraftView(
      draftEntry('x', {
        name: '   ',
        description: 'a'.repeat(161),
        totalMinutes: 0,
        difficulty: 'imposible',
        servings: 2.5,
        inspiredBy: '',
        photo: 'https://example.com/foto.jpg',
      }),
      NO_PHOTOS,
    );
    expect(view).toEqual({ id: 'x', isDraft: true });
  });

  it('keeps a local photo only when it exists', () => {
    expect(toDraftView(draftEntry('x', { photo: 'pollo.jpg' }), NO_PHOTOS).photo).toBeUndefined();
    expect(toDraftView(draftEntry('x', { photo: 'pollo.jpg' }), new Set(['pollo.jpg'])).photo).toBe('pollo.jpg');
  });

  it('keeps only the valid ingredients and the non-empty steps', () => {
    const view = toDraftView(
      draftEntry('x', {
        ingredients: [{ name: 'Huevo', grams: 60 }, { name: 'Sal' }, { grams: 10 }, { name: 'Pimienta', toTaste: true }],
        steps: ['Bate.', '   ', 3, ' Cuaja. '],
      }),
      NO_PHOTOS,
    );
    expect(view.ingredients).toEqual([
      { name: 'Huevo', grams: 60 },
      { name: 'Pimienta', toTaste: true },
    ]);
    expect(view.steps).toEqual(['Bate.', 'Cuaja.']);
  });

  it('keeps only the valid groups, each with its valid ingredients', () => {
    const view = toDraftView(
      draftEntry('x', {
        ingredients: [
          { title: 'Base', items: [{ name: 'Huevo', grams: 60 }, { name: 'Cebolla', grams: 0 }] },
          { items: [{ name: 'Sal', toTaste: true }] },
          { title: 'Salsa', items: [{ name: 'Yogur' }] },
          { title: 'Vacío' },
        ],
      }),
      NO_PHOTOS,
    );
    expect(view.ingredients).toEqual([{ title: 'Base', items: [{ name: 'Huevo', grams: 60 }] }]);
  });

  it('drops ingredients and steps when nothing valid is left, or when groups and loose ingredients are mixed', () => {
    const view = toDraftView(
      draftEntry('x', {
        ingredients: [{ name: 'Huevo', grams: 60 }, { title: 'Salsa', items: [{ name: 'Yogur', grams: 125 }] }],
        steps: ['  '],
      }),
      NO_PHOTOS,
    );
    expect(view.ingredients).toBeUndefined();
    expect(view.steps).toBeUndefined();
    expect(toDraftView(draftEntry('x', { ingredients: [{ name: 'Sal' }], steps: 'Bate.' }), NO_PHOTOS)).toEqual({
      id: 'x',
      isDraft: true,
    });
  });
});

describe('drafts with optional texts that are not text (RF-1, RF-3, RF-29)', () => {
  it.each([5, ['pollo.jpg'], { file: 'pollo.jpg' }, true])('drops photo = %j and inspiredBy of the same kind without errors', (value) => {
    const data = validDishData({ photo: value, inspiredBy: value });
    const catalog = validateCatalog([draftEntry('pollo', data)], new Set(['pollo.jpg']), foodIndex);
    expect(catalog.errors).toEqual([]);
    const view = toDraftView(draftEntry('pollo', data), new Set(['pollo.jpg']));
    expect(view).not.toHaveProperty('photo');
    expect(view).not.toHaveProperty('inspiredBy');
    expect(view.name).toBe('Pollo teriyaki');
  });

  it('keeps a valid photo and restaurant of a draft', () => {
    const view = toDraftView(
      draftEntry('pollo', { photo: ' pollo.jpg ', inspiredBy: ' Restaurante X ' }),
      new Set(['pollo.jpg']),
    );
    expect(view).toEqual({ id: 'pollo', isDraft: true, photo: 'pollo.jpg', inspiredBy: 'Restaurante X' });
  });
});

describe('selectVisibleDishes (RF-20, RF-21, RF-27, RF-28, RF-30)', () => {
  const catalog = validateCatalog(
    [
      validEntry('pizza', 'Pizza'),
      draftEntry('sin-nombre-b'),
      draftEntry('pina', { name: 'Piña' }),
      validEntry('avena', 'avena'),
      draftEntry('sin-nombre-a', { name: '  ' }),
      draftEntry('pinza', { name: 'Pinza', servings: 20 }),
    ],
    NO_PHOTOS,
      foodIndex,
  );

  it('returns only the published dishes without drafts', () => {
    expect(catalog.errors).toEqual([]);
    expect(selectVisibleDishes(catalog, { includeDrafts: false }).map((dish) => dish.id)).toEqual(['avena', 'pizza']);
  });

  it('sorts published dishes and drafts together by name, unnamed drafts last by id', () => {
    const visible = selectVisibleDishes(catalog, { includeDrafts: true });
    expect(visible.map((dish) => dish.id)).toEqual(['avena', 'pinza', 'pina', 'pizza', 'sin-nombre-a', 'sin-nombre-b']);
    expect(visible.filter((dish) => 'isDraft' in dish).map((dish) => dish.id)).toEqual([
      'pinza',
      'pina',
      'sin-nombre-a',
      'sin-nombre-b',
    ]);
  });

  it('returns an empty list for an empty catalog, with or without drafts', () => {
    const empty = validateCatalog([], NO_PHOTOS, foodIndex);
    expect(empty).toEqual({ published: [], drafts: [], errors: [] });
    expect(selectVisibleDishes(empty, { includeDrafts: false })).toEqual([]);
    expect(selectVisibleDishes(empty, { includeDrafts: true })).toEqual([]);
  });

  it('shows nothing on the published site when every dish is a draft', () => {
    const onlyDrafts = validateCatalog([draftEntry('a', { name: 'A' })], NO_PHOTOS, foodIndex);
    expect(selectVisibleDishes(onlyDrafts, { includeDrafts: false })).toEqual([]);
  });
});

describe('ingredients without a name in the error messages (spec 002, RF-13)', () => {
  /** Formatted error lines (without the header) of a published dish with these ingredients. */
  function errorLines(ingredients: unknown): string[] {
    const { errors } = validateCatalog([validEntry('pollo', 'Pollo', { ingredients })], NO_PHOTOS, foodIndex);
    return formatValidationErrors(errors).split('\n').slice(1);
  }

  it('names the fifth ingredient without a name "(sin nombre, n.º 5)", counting inside the groups', () => {
    const lines = errorLines([
      {
        title: 'Base',
        items: [
          { name: 'Arroz', grams: 100, food: 'arroz' },
          { name: 'Salmón', grams: 200, food: 'salmon-crudo' },
        ],
      },
      {
        title: 'Salsa',
        items: [{ name: 'Soja', grams: 15, food: 'soja' }, { name: 'Miel', grams: 10, food: 'miel' }, { grams: 0 }],
      },
    ]);
    // Without a name, with 0 g and without a food: the errors of spec 001 and spec 002 together (RF-12, RF-13).
    expect(lines).toEqual([
      '- Plato "Pollo" (pollo): grupo "Salsa", ingrediente (sin nombre, n.º 5): nombre [ingredients.1.items.2.name] — es obligatorio y no puede estar vacío',
      '- Plato "Pollo" (pollo): grupo "Salsa", ingrediente (sin nombre, n.º 5): gramos [ingredients.1.items.2.grams] — debe ser un número mayor que 0',
      '- Plato "Pollo" (pollo): grupo "Salsa", ingrediente (sin nombre, n.º 5): alimento [ingredients.1.items.2.food] — sin alimento',
    ]);
  });

  it('names a loose fifth ingredient with a blank name, or that is not an ingredient with data, by its global number', () => {
    const named = [1, 2, 3, 4].map((n) => ({ name: `Ingrediente ${n}`, grams: 10, food: 'arroz' }));
    expect(errorLines([...named, { name: '   ', grams: 0 }])).toContain(
      '- Plato "Pollo" (pollo): ingrediente (sin nombre, n.º 5): gramos [ingredients.4.grams] — debe ser un número mayor que 0',
    );
    expect(errorLines([...named, 'Sal 5 g'])).toEqual([
      '- Plato "Pollo" (pollo): ingrediente (sin nombre, n.º 5) [ingredients.4] — debe ser un ingrediente con nombre y gramos o "al gusto"',
    ]);
  });

  it('counts a group without a list of ingredients as 0 and a loose entry of a mixed list as 1', () => {
    const lines = errorLines([
      { title: 'Vacío', items: 'nada' },
      { name: 'Huevo', grams: 60 },
      { title: 'Salsa', items: [{ name: 'Soja', grams: 15 }, { grams: 5, toTaste: true }] },
    ]);
    expect(lines.some((line) => line.includes('grupo "Salsa", ingrediente (sin nombre, n.º 3): nombre'))).toBe(true);
  });

  it('keeps naming an ingredient with a name by its position and name', () => {
    const items = [
      { name: 'Huevo', grams: 60, food: 'huevo' },
      { name: 'Sal', grams: 0, food: 'sal' },
    ];
    expect(errorLines([{ title: 'Base', items }])).toEqual([
      '- Plato "Pollo" (pollo): grupo "Base", ingrediente 2 ("Sal"): gramos [ingredients.0.items.1.grams] — debe ser un número mayor que 0',
    ]);
  });
});

describe('unknown keys of ingredients in the catalog (spec 002, RF-11, RF-28)', () => {
  it('reports the dish, the ingredient and the unknown key of a published dish', () => {
    const { errors, published } = validateCatalog(
      [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 60, fod: 'huevo' }] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(published).toEqual([]);
    expect(formatValidationErrors(errors).split('\n')[1]).toBe(
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): fod [ingredients.0.fod] — clave desconocida "fod"',
    );
  });

  it('shows an unknown key like "constructor" by its name', () => {
    const { errors } = validateCatalog(
      [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 60, food: 'huevo', constructor: 1 }] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errors.map((error) => error.fieldLabel)).toEqual(['ingrediente 1 ("Huevo"): constructor']);
  });

  it('ignores unknown keys of a draft ingredient and keeps the ingredient in the draft view', () => {
    const draft = draftEntry('pollo', validDishData({ ingredients: [{ name: 'Huevo', grams: 60, fod: 'huevo' }] }));
    const catalog = validateCatalog([draft], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    expect(catalog.drafts[0]!.ingredients).toEqual([{ name: 'Huevo', grams: 60 }]);
    expect(
      toDraftView(draftEntry('x', { ingredients: [{ title: 'Base', items: [{ name: 'Huevo', grams: 60, peso: 1 }] }] }), NO_PHOTOS)
        .ingredients,
    ).toEqual([{ title: 'Base', items: [{ name: 'Huevo', grams: 60 }] }]);
  });
});

describe('unknown keys at dish level in the catalog', () => {
  it('reports unknown top-level keys on a published dish', () => {
    const { errors, published } = validateCatalog(
      [validEntry('pollo', 'Pollo', { vidoes: [], inspiredby: 'Restaurante X' })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(published).toEqual([]);
    expect(formatValidationErrors(errors).split('\n').slice(1)).toEqual([
      '- Plato "Pollo" (pollo): vidoes [vidoes] — clave desconocida "vidoes"',
      '- Plato "Pollo" (pollo): inspiredby [inspiredby] — clave desconocida "inspiredby"',
    ]);
  });

  it('shows an unknown top-level key like "constructor" by its name', () => {
    const { errors } = validateCatalog([validEntry('pollo', 'Pollo', { constructor: 1 })], NO_PHOTOS, foodIndex);
    expect(errors).toEqual([
      {
        dishId: 'pollo',
        dishName: 'Pollo',
        field: 'constructor',
        fieldLabel: 'constructor',
        message: 'clave desconocida "constructor"',
      },
    ]);
  });

  it('ignores unknown top-level keys on a draft', () => {
    const draft = draftEntry('pollo', validDishData({ vidoes: [], inspiredby: 'Restaurante X' }));
    const catalog = validateCatalog([draft], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    expect(catalog.drafts).toHaveLength(1);
    expect(catalog.drafts[0]).not.toHaveProperty('vidoes');
    expect(catalog.drafts[0]).not.toHaveProperty('inspiredby');
  });
});

describe('food links of published dishes (spec 002, RF-9, RF-10, RF-12)', () => {
  /** Errors of a published dish "Pollo" with these ingredients, against the test table. */
  function linkErrors(ingredients: unknown, foods = foodIndex): ValidationError[] {
    return validateCatalog([validEntry('pollo', 'Pollo', { ingredients })], NO_PHOTOS, foods).errors;
  }

  it('the test table has no errors and every fixture dish is linked', () => {
    expect(foodIndex.errors).toEqual([]);
    expect(foodIndex.index.size).toBe(foodData().length);
    expect(linkErrors(validDishData().ingredients)).toEqual([]);
  });

  it('reports an ingredient that counts without a food: "sin alimento" with the path .food (RF-9)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 60 }] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([
      {
        dishId: 'pollo',
        dishName: 'Pollo',
        field: 'ingredients.0.food',
        fieldLabel: 'ingrediente 1 ("Huevo"): alimento',
        message: 'sin alimento',
      },
    ]);
    expect(catalog.published).toEqual([]);
  });

  it.each([[''], ['   '], [null]])('treats a food given as %j as "sin alimento" (definition of food given)', (food) => {
    expect(linkErrors([{ name: 'Huevo', grams: 60, food }]).map((error) => error.message)).toEqual(['sin alimento']);
  });

  it('reports a food that does not exist: "alimento no encontrado: Salmon-crudo" (RF-9)', () => {
    const errors = linkErrors([{ name: 'Salmón', grams: 200, food: 'Salmon-crudo' }]);
    expect(errors).toEqual([
      expect.objectContaining({ field: 'ingredients.0.food', message: 'alimento no encontrado: Salmon-crudo' }),
    ]);
    expect(formatValidationErrors(errors).split('\n')[1]).toBe(
      '- Plato "Pollo" (pollo): ingrediente 1 ("Salmón"): alimento [ingredients.0.food] — alimento no encontrado: Salmon-crudo',
    );
  });

  it('finds a food written with spaces around it', () => {
    expect(linkErrors([{ name: 'Salmón', grams: 200, food: ' salmon-crudo ' }])).toEqual([]);
  });

  it.each([
    [123, 'alimento no encontrado: 123'],
    [[1], 'alimento no encontrado: [1]'],
    [true, 'alimento no encontrado: true'],
  ])('reports a food that is not a text (%j) as not found', (food, message) => {
    expect(linkErrors([{ name: 'Huevo', grams: 60, food }]).map((error) => error.message)).toEqual([message]);
  });

  it('reports an "al gusto" ingredient with a food that does not exist, inside a group (RF-10)', () => {
    const errors = linkErrors([
      { title: 'Base', items: [{ name: 'Huevo', grams: 60, food: 'huevo' }, { name: 'Sal', toTaste: true, food: 'sal-fina' }] },
    ]);
    expect(errors).toEqual([
      expect.objectContaining({
        field: 'ingredients.0.items.1.food',
        fieldLabel: 'grupo "Base", ingrediente 2 ("Sal"): alimento',
        message: 'alimento no encontrado: sal-fina',
      }),
    ]);
  });

  it('accepts an "al gusto" ingredient without a food or with a food that exists (RF-10)', () => {
    expect(
      linkErrors([
        { name: 'Huevo', grams: 60, food: 'huevo' },
        { name: 'Sal', toTaste: true },
        { name: 'Pimienta', toTaste: true, food: '  ' },
        { name: 'Sal gorda', toTaste: true, food: 'sal' },
      ]),
    ).toEqual([]);
  });

  it('reports both errors of an ingredient with 0 g and without a food (RF-12)', () => {
    const errors = linkErrors([{ name: 'Yogur', grams: 0 }]);
    expect(errors.map((error) => `${error.field} — ${error.message}`)).toEqual([
      'ingredients.0.grams — debe ser un número mayor que 0',
      'ingredients.0.food — sin alimento',
    ]);
  });

  it('checks the links even when the ingredient list or other fields fail (RF-12)', () => {
    const errors = linkErrors([{ name: 'Huevo', grams: 60 }, { title: 'Salsa', items: [{ name: 'Soja', grams: 15, food: 'soya' }] }]);
    expect(errors.map((error) => `${error.field} — ${error.message}`)).toEqual([
      'ingredients — no se pueden mezclar ingredientes sueltos y grupos',
      'ingredients.0.food — sin alimento',
      'ingredients.1.items.0.food — alimento no encontrado: soya',
    ]);
  });

  it('adds nothing for an entry that is not an ingredient with data (the schema already reports it)', () => {
    expect(linkErrors(['Huevo 60 g']).map((error) => error.field)).toEqual(['ingredients.0']);
  });

  it('does not report as not found a food that is in the table with invalid data (its table error stops the build)', () => {
    const table = validateFoodTable([...foodData(), { id: 'pepino', name: 'Pepino', kcal: -1 }], { exists: true });
    expect(table.errors.length).toBeGreaterThan(0);
    expect(linkErrors([{ name: 'Pepino', grams: 80, food: 'pepino' }], table)).toEqual([]);
  });

  it('collects the link errors of every dish together with the other errors (RF-12)', () => {
    const catalog = validateCatalog(
      [
        validEntry('a', 'Plato A', { servings: 0, ingredients: [{ name: 'Huevo', grams: 60 }] }),
        validEntry('b', 'Plato B', { ingredients: [{ name: 'Miel', grams: 10, food: 'miel-de-cana' }] }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(errorKeys(catalog.errors)).toEqual(['a servings', 'a ingredients.0.food', 'b ingredients.0.food']);
  });

  it('accepts drafts with missing or unknown foods, also "al gusto" ones (RF-28, RF-29)', () => {
    const catalog = validateCatalog(
      [
        draftEntry(
          'borrador',
          validDishData({
            ingredients: [
              { name: 'Pepino', grams: 80 },
              { name: 'Edamame', grams: 50, food: 'edamame' },
              { name: 'Sal', toTaste: true, food: 'no-existe' },
              { name: 'Soja', grams: 15, food: 123 },
            ],
          }),
        ),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.drafts.map((draft) => draft.id)).toEqual(['borrador']);
  });

  it('builds the site with an empty or missing table when every ingredient is "al gusto" (RF-6)', () => {
    const ingredients = [
      { name: 'Sal', toTaste: true },
      { name: 'Pimienta', toTaste: true },
    ];
    for (const foods of [NO_FOODS, validateFoodTable([], { exists: true })]) {
      const catalog = validateCatalog([validEntry('pollo', 'Pollo', { ingredients })], NO_PHOTOS, foods);
      expect(catalog.errors).toEqual([]);
      expect(catalog.published).toHaveLength(1);
    }
  });

  it('reports every ingredient with a food when the table does not exist (RF-6, RF-9)', () => {
    expect(linkErrors(validDishData().ingredients, NO_FOODS).map((error) => error.message)).toEqual([
      'alimento no encontrado: pollo-contramuslo',
    ]);
  });
});

describe('formatAllErrors (spec 002, RF-12)', () => {
  const table = validateFoodTable(
    [
      { id: 'pepino', name: 'Pepino', source: { database: 'BEDCA', reference: '1' }, kcal: 50, protein: 1, carbs: 2, fat: 0.1 },
      { name: 'Sin id', source: { database: 'USDA', reference: '2' }, kcal: 0, protein: 0, carbs: 0, fat: 0 },
    ],
    { exists: true },
  );
  const dishErrors = validateCatalog(
    [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 0 }] })],
    NO_PHOTOS,
    foodIndex,
  ).errors;

  it('joins the table errors and the dish errors in a single text, table first, with one header', () => {
    expect(table.errors).toHaveLength(2);
    expect(formatAllErrors(table.errors, dishErrors).split('\n')).toEqual([
      '4 errores: 2 en la tabla nutricional y 2 en 1 plato',
      '- alimento "pepino": kcal [kcal] — kcal de la tabla 50 y kcal calculadas 12,9 difieren más del margen (10)',
      '- alimento n.º 2 de la tabla: identificador [id] — es obligatorio',
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): gramos [ingredients.0.grams] — debe ser un número mayor que 0',
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): alimento [ingredients.0.food] — sin alimento',
    ]);
  });

  it('leaves out the part of the header that has no errors', () => {
    expect(formatAllErrors([], dishErrors).split('\n')[0]).toBe('2 errores: 2 en 1 plato');
    expect(formatAllErrors(table.errors.slice(0, 1), []).split('\n')).toEqual([
      '1 error: 1 en la tabla nutricional',
      '- alimento "pepino": kcal [kcal] — kcal de la tabla 50 y kcal calculadas 12,9 difieren más del margen (10)',
    ]);
  });

  it('shows an error of the whole table once, without repeating its name', () => {
    const notAList = validateFoodTable({ id: 'pepino' }, { exists: true });
    expect(formatAllErrors(notAList.errors, [])).toBe(
      '1 error: 1 en la tabla nutricional\n- tabla nutricional — debe ser una lista de alimentos',
    );
  });

  it('returns an empty text when there are no errors', () => {
    expect(formatAllErrors([], [])).toBe('');
    expect(formatAllErrors([], [], [])).toBe('');
  });
});

describe('formatAllErrors with legal errors (spec 004, RF-12, RF-14, RF-15)', () => {
  const SECRET_NAME = 'Titular Secreto Ficticio';
  const SECRET_EMAIL = 'titular.secreto@ejemplo';
  const table = validateFoodTable({ id: 'pepino' }, { exists: true });
  const dishErrors = validateCatalog(
    [validEntry('pollo', 'Pollo', { ingredients: [{ name: 'Huevo', grams: 0 }] })],
    NO_PHOTOS,
    foodIndex,
  ).errors;
  const texts = validateLegalTexts([
    { id: 'privacidad-y-cookies', data: { status: 'borrador', updated: '2026-11-27' } },
    { id: 'aviso-legal', data: { status: 'aprobado', updated: '2026-02-30', autor: 'X' } },
  ]);
  const owner = validateOwner({ name: SECRET_NAME, email: SECRET_EMAIL });
  const legalErrors = legalBuildIssues({
    issues: [...texts.issues, ...owner.issues],
    texts: texts.texts,
    isDev: false,
    verificationMode: false,
    onVercel: false,
  });

  it('puts the legal lines first, in a single text with the table and dish errors and one header', () => {
    expect(formatAllErrors(table.errors, dishErrors, legalErrors).split('\n')).toEqual([
      '7 errores: 4 en la información legal, 1 en la tabla nutricional y 2 en 1 plato',
      '- Texto legal "Aviso legal": autor — clave desconocida',
      '- Texto legal "Aviso legal": fecha de actualización — debe ser una fecha real con el formato "AAAA-MM-DD", p. ej. "2026-11-27"',
      '- Texto legal "Privacidad y cookies": estado — está en borrador',
      '- Datos del titular: correo — no es un correo válido',
      '- tabla nutricional — debe ser una lista de alimentos',
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): gramos [ingredients.0.grams] — debe ser un número mayor que 0',
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): alimento [ingredients.0.food] — sin alimento',
    ]);
  });

  it('never contains the owner name or email (RF-15)', () => {
    const text = formatAllErrors(table.errors, dishErrors, legalErrors);
    expect(text).not.toContain(SECRET_NAME);
    expect(text).not.toContain(SECRET_EMAIL);
    expect(text).not.toContain('secreto');
  });

  it('names a whole-text error and the verification mode error without a field', () => {
    const missing = validateLegalTexts([{ id: 'aviso-legal', data: { status: 'aprobado', updated: '2026-11-27' } }]);
    const onVercel = legalBuildIssues({
      issues: missing.issues,
      texts: missing.texts,
      isDev: false,
      verificationMode: true,
      onVercel: true,
    });
    expect(formatAllErrors([], [], onVercel).split('\n')).toEqual([
      '2 errores: 2 en la información legal',
      '- Texto legal "Privacidad y cookies" — falta el archivo privacidad-y-cookies.md',
      '- Modo de verificación local: ALLOW_DRAFT_LEGAL — no puede usarse en Vercel; quítalo de las variables de entorno del proyecto en Vercel',
    ]);
  });

  it('joins two parts with "y" as before', () => {
    expect(formatAllErrors([], dishErrors, legalErrors).split('\n')[0]).toBe(
      '6 errores: 4 en la información legal y 2 en 1 plato',
    );
  });
});

describe('nutrition of the dishes in the catalog (spec 002, RF-14, RF-25, RF-26)', () => {
  it('gives each valid published dish its macros per serving', () => {
    const catalog = validateCatalog([validEntry('pollo', 'Pollo')], NO_PHOTOS, foodIndex);
    expect(catalog.errors).toEqual([]);
    const [dish] = catalog.published;
    expect(dish!.nutrition.kind).toBe('values');
    // 300 g of chicken (20 g protein, 4,4 g fat per 100 g), 2 servings: 30 g protein, 6,6 g fat, 179,4 kcal.
    expect(dish!.nutrition).toMatchObject({
      kind: 'values',
      display: { kcal: '179', protein: '30 g', carbs: '0 g', fat: '6,6 g' },
      sources: [{ name: 'Contramuslo de pollo, crudo', database: 'USDA', reference: 'TEST-pollo-contramuslo' }],
    });
  });

  it('hides the macros of a published dish whose ingredients are all "al gusto"', () => {
    const catalog = validateCatalog(
      [validEntry('ensalada', 'Ensalada', { ingredients: [{ name: 'Sal', toTaste: true }] })],
      NO_PHOTOS,
      NO_FOODS,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published[0]!.nutrition).toEqual({ kind: 'hidden' });
  });

  it('gives each draft its nutrition: values when complete, "Macros incompletas" otherwise', () => {
    const catalog = validateCatalog(
      [
        draftEntry('completo', validDishData({ name: 'Completo' })),
        incompleteDraftEntry(),
        draftEntry('sin-enlazar', validDishData({ name: 'Sin enlazar', ingredients: [{ name: 'Pepino', grams: 100 }] })),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    const byId = Object.fromEntries(catalog.drafts.map((draft) => [draft.id, draft.nutrition]));
    expect(byId.completo!.kind).toBe('values');
    expect(byId['lasana-calabacin']).toEqual({ kind: 'incomplete', message: 'Macros incompletas: faltan las raciones' });
    expect(byId['sin-enlazar']).toEqual({ kind: 'incomplete', message: 'Macros incompletas: faltan Pepino' });
  });

  it('never gives "Macros incompletas" to the valid published dishes of the fixtures', () => {
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo'),
        validEntry('grupos', 'Grupos', {
          ingredients: [
            { title: 'Base', items: [{ name: 'Huevo', grams: 60, food: 'huevo' }] },
            { title: 'Salsa', items: [{ name: 'Yogur', grams: 125, food: ' yogur ' }, { name: 'Sal', toTaste: true, food: 'sal' }] },
          ],
        }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.nutrition.kind)).toEqual(['values', 'values']);
  });
});

describe('creator videos in the catalog (spec 003, RF-1, RF-14–RF-18, RF-20)', () => {
  const YT_VIDEO = { platform: 'youtube', id: TEST_YT, shape: 'horizontal', kind: 'watch' };
  const TT_VIDEO = { platform: 'tiktok', id: TEST_TT, shape: 'vertical', kind: 'tiktok', tiktokUser: '@ana' };
  const IG_VIDEO = { platform: 'instagram', id: TEST_IG, shape: 'instagram', kind: 'post' };

  /** Formatted error lines (without the header) of a published dish with these videos. */
  function videoErrorLines(videos: unknown): string[] {
    const { errors } = validateCatalog([validEntry('pollo', 'Pollo', { videos })], NO_PHOTOS, foodIndex);
    return formatValidationErrors(errors).split('\n').slice(1);
  }

  it('gives every dish without videos (absent, null or []) an empty list (RF-1)', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Plato A'), validEntry('b', 'Plato B', { videos: null }), validEntry('c', 'Plato C', { videos: [] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.videos)).toEqual([[], [], []]);
  });

  it('keeps the valid videos of a published dish, parsed and in the written order', () => {
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo', {
          videos: [
            videoData(TEST_TT_URL),
            videoData(` ${TEST_YT_URL} `, { creator: ' Ana Cocina ', profile: TEST_YT_PROFILE }),
            videoData(TEST_IG_URL, { profile: '   ' }),
          ],
        }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published[0]!.videos).toEqual([
      { url: TT_VIDEO, creator: 'Ana Cocina' },
      { url: YT_VIDEO, creator: 'Ana Cocina', profile: TEST_YT_PROFILE },
      { url: IG_VIDEO, creator: 'Ana Cocina' },
    ]);
    expect(catalog.published[0]!.videos[2]).not.toHaveProperty('profile');
  });

  it('puts a Vimeo video, an error of spec 001 and one of spec 002 in a single message, naming "vídeo 2: dirección" (RF-14, RF-17)', () => {
    const table = validateFoodTable([...foodData(), { id: 'pepino', name: 'Pepino', kcal: -1 }], { exists: true });
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo', {
          servings: 13,
          ingredients: [{ name: 'Huevo', grams: 60 }],
          videos: [videoData(TEST_YT_URL), videoData(TEST_VIMEO_URL)],
        }),
        validEntry('ok', 'Ok'),
      ],
      NO_PHOTOS,
      table,
    );
    expect(errorKeys(catalog.errors)).toEqual(['pollo servings', 'pollo ingredients.0.food', 'pollo videos.1.url']);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['ok']);

    const text = formatAllErrors(table.errors, catalog.errors);
    const lines = text.split('\n');
    expect(lines[0]).toBe(`${table.errors.length + 3} errores: ${table.errors.length} en la tabla nutricional y 3 en 1 plato`);
    expect(lines.slice(-3)).toEqual([
      '- Plato "Pollo" (pollo): raciones [servings] — debe ser un número entero de 1 a 12',
      '- Plato "Pollo" (pollo): ingrediente 1 ("Huevo"): alimento [ingredients.0.food] — sin alimento',
      '- Plato "Pollo" (pollo): vídeo 2: dirección [videos.1.url] — no es una dirección admitida de YouTube, TikTok o Instagram',
    ]);
  });

  it('names the video by its position and the field: creador, perfil or the unknown key (RF-14)', () => {
    expect(
      videoErrorLines([
        videoData(TEST_YT_URL, { creator: '   ', profile: 'http://www.youtube.com/@ana' }),
        videoData(TEST_TT_URL, { autor: 'Ana', constructor: 1 }),
      ]),
    ).toEqual([
      '- Plato "Pollo" (pollo): vídeo 1: creador [videos.0.creator] — es obligatorio y no puede estar vacío',
      '- Plato "Pollo" (pollo): vídeo 1: perfil [videos.0.profile] — debe empezar por https://',
      '- Plato "Pollo" (pollo): vídeo 2: autor [videos.1.autor] — clave desconocida "autor"',
      '- Plato "Pollo" (pollo): vídeo 2: constructor [videos.1.constructor] — clave desconocida "constructor"',
    ]);
  });

  it('names a video that is not a set of data by its position, and the list as "vídeos" (RF-14, RF-15)', () => {
    expect(videoErrorLines([TEST_YT_URL])).toEqual([
      '- Plato "Pollo" (pollo): vídeo 1 [videos.0] — debe ser un vídeo con dirección y nombre del creador',
    ]);
    expect(videoErrorLines(TEST_YT_URL)).toEqual(['- Plato "Pollo" (pollo): vídeos [videos] — debe ser una lista de vídeos']);
  });

  it('reports more than 3 videos and a repeated one in the same message (RF-15, RF-16, RF-17)', () => {
    expect(
      videoErrorLines([
        videoData(TEST_YT_URL),
        videoData(`https://youtu.be/${TEST_YT}`),
        videoData(TEST_TT_URL),
        videoData(TEST_IG_URL, { creator: '' }),
      ]),
    ).toEqual([
      '- Plato "Pollo" (pollo): vídeos [videos] — puede tener como máximo 3 vídeos (tiene 4)',
      '- Plato "Pollo" (pollo): vídeo 4: creador [videos.3.creator] — es obligatorio y no puede estar vacío',
      '- Plato "Pollo" (pollo): vídeo 2: dirección [videos.1.url] — el mismo vídeo aparece en las posiciones 1 y 2',
    ]);
  });

  it('accepts the same video in two different dishes (RF-16)', () => {
    const catalog = validateCatalog(
      [
        validEntry('a', 'Plato A', { videos: [videoData(TEST_YT_URL)] }),
        validEntry('b', 'Plato B', { videos: [videoData(`https://youtu.be/${TEST_YT}`)] }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.videos)).toEqual([
      [{ url: YT_VIDEO, creator: 'Ana Cocina' }],
      [{ url: YT_VIDEO, creator: 'Ana Cocina' }],
    ]);
  });

  describe('drafts (RF-18, RF-20)', () => {
    const DRAFT_VIDEOS = [
      videoData(TEST_VIMEO_URL),
      videoData(TEST_YT_URL, { creator: '' }),
      videoData(TEST_YT_URL, { profile: 'http://www.youtube.com/@ana', autor: 'Ana' }),
      videoData(`https://youtu.be/${TEST_YT}`),
      'https://www.tiktok.com/@ana/video/1',
      videoData(TEST_TT_URL),
    ];

    it('gives no errors for invalid videos of a draft and keeps only the valid ones', () => {
      const catalog = validateCatalog([draftEntry('borrador', validDishData({ videos: DRAFT_VIDEOS }))], NO_PHOTOS, foodIndex);
      expect(catalog.errors).toEqual([]);
      const expected = [
        { url: YT_VIDEO, creator: 'Ana Cocina' },
        { url: TT_VIDEO, creator: 'Ana Cocina' },
      ];
      expect(catalog.drafts[0]!.videos).toEqual(expected);
      expect(toDraftView(draftEntry('borrador', { videos: DRAFT_VIDEOS }), NO_PHOTOS).videos).toEqual(expected);
    });

    it('leaves the videos out of a draft without valid videos, also when the list is not a list', () => {
      for (const videos of [undefined, [], 'nada', [videoData(TEST_VIMEO_URL)]]) {
        expect(toDraftView(draftEntry('x', { videos }), NO_PHOTOS)).toEqual({ id: 'x', isDraft: true });
      }
    });

    it('checks every video once the same draft is published (draft: false)', () => {
      const catalog = validateCatalog(
        [entry('borrador', validDishData({ videos: DRAFT_VIDEOS, draft: false }))],
        NO_PHOTOS,
        foodIndex,
      );
      expect(catalog.published).toEqual([]);
      expect(catalog.drafts).toEqual([]);
      expect(errorKeys(catalog.errors)).toEqual([
        'borrador videos',
        'borrador videos.0.url',
        'borrador videos.1.creator',
        'borrador videos.2.profile',
        'borrador videos.2.autor',
        'borrador videos.4',
        'borrador videos.2.url',
        'borrador videos.3.url',
      ]);
    });
  });
});

describe('tags in the catalog (spec 006, RF-1, RF-2, RF-3)', () => {
  it('gives every published dish without tags (absent, null or []) an empty list (RF-1)', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Plato A'), validEntry('b', 'Plato B', { tags: null }), validEntry('c', 'Plato C', { tags: [] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.tags)).toEqual([[], [], []]);
  });

  it('preserves valid tags of a published dish in written order (RF-1)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { tags: ['asiatica', 'bowls'] })],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published[0]!.tags).toEqual(['asiatica', 'bowls']);
  });

  it('puts an invalid tag, a duplicate tag, and an error from another spec in a single formatAllErrors output (RF-2)', () => {
    const table = validateFoodTable([...foodData(), { id: 'pepino', name: 'Pepino', kcal: -1 }], { exists: true });
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo', {
          servings: 13,
          tags: ['asiatica', 'inventada', 'asiatica'],
        }),
        validEntry('pasta', 'Pasta', {
          tags: 'italiana',
        }),
        validEntry('ok', 'Ok'),
      ],
      NO_PHOTOS,
      table,
    );
    expect(errorKeys(catalog.errors)).toEqual([
      'pollo servings',
      'pollo tags.1',
      'pollo tags.2',
      'pasta tags',
    ]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['ok']);

    const text = formatAllErrors(table.errors, catalog.errors);
    const lines = text.split('\n');
    expect(lines[0]).toBe(`${table.errors.length + 4} errores: ${table.errors.length} en la tabla nutricional y 4 en 2 platos`);
    expect(lines.slice(-4)).toEqual([
      '- Plato "Pollo" (pollo): raciones [servings] — debe ser un número entero de 1 a 12',
      expect.stringContaining('- Plato "Pollo" (pollo): temáticas 2 [tags.1] — "inventada" no es una temática válida'),
      '- Plato "Pollo" (pollo): temáticas 3 [tags.2] — la temática "asiatica" está repetida en las posiciones 1 y 3',
      '- Plato "Pasta" (pasta): temáticas [tags] — debe ser una lista de temáticas',
    ]);
  });

  it('accepts a draft with mixed valid/invalid/duplicate tags without errors and rejects it once published (RF-3)', () => {
    const mixedTags = ['bowls', 'inventada', 42, 'asiatica', 'bowls'];
    const draft = draftEntry('borrador', validDishData({ tags: mixedTags }));
    const draftCatalog = validateCatalog([draft], NO_PHOTOS, foodIndex);
    expect(draftCatalog.errors).toEqual([]);
    expect(draftCatalog.drafts[0]!.tags).toEqual(['bowls', 'asiatica']);
    expect(toDraftView(draft, NO_PHOTOS).tags).toEqual(['bowls', 'asiatica']);

    const emptyTagDraft = validateCatalog([draftEntry('sin-tags', validDishData({ tags: ['no-existe'] }))], NO_PHOTOS, foodIndex);
    expect(emptyTagDraft.errors).toEqual([]);
    expect(emptyTagDraft.drafts[0]!.tags).toEqual([]);
    expect(toDraftView(draftEntry('x', { tags: ['no-existe'] }), NO_PHOTOS)).toEqual({ id: 'x', isDraft: true });

    const publishedCatalog = validateCatalog(
      [entry('borrador', validDishData({ tags: mixedTags, draft: false }))],
      NO_PHOTOS,
      foodIndex,
    );
    expect(publishedCatalog.published).toEqual([]);
    expect(errorKeys(publishedCatalog.errors)).toEqual(['borrador tags.1', 'borrador tags.2', 'borrador tags.4']);
  });
});

describe('ingredientFoodIds in the catalog (spec 006, RF-10, RF-11)', () => {
  it('exposes distinct valid food IDs on published dishes for flat and grouped ingredient lists', () => {
    const catalog = validateCatalog(
      [
        validEntry('plano', 'Plato plano', {
          ingredients: [
            { name: 'Pollo', grams: 200, food: 'pollo-contramuslo' },
            { name: 'Pollo extra', grams: 100, food: ' pollo-contramuslo ' },
            { name: 'Sal', toTaste: true, food: 'sal' },
            { name: 'Pimienta', toTaste: true },
          ],
        }),
        validEntry('grupos', 'Plato en grupos', {
          ingredients: [
            {
              title: 'Base',
              items: [
                { name: 'Arroz', grams: 100, food: 'arroz' },
                { name: 'Huevo', grams: 60, food: 'huevo' },
              ],
            },
            {
              title: 'Salsa',
              items: [
                { name: 'Yogur', grams: 125, food: ' yogur ' },
                { name: 'Huevo duro', grams: 60, food: 'huevo' },
                { name: 'Sal', toTaste: true, food: 'sal' },
              ],
            },
          ],
        }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    const byId = Object.fromEntries(catalog.published.map((dish) => [dish.id, dish.ingredientFoodIds]));
    expect(byId.plano).toEqual(['pollo-contramuslo', 'sal']);
    expect(byId.grupos).toEqual(['arroz', 'huevo', 'yogur', 'sal']);
  });

  it('exposes distinct valid food IDs on draft dishes for flat and grouped lists, ignoring missing or unknown foods', () => {
    const catalog = validateCatalog(
      [
        draftEntry('borrador-plano', {
          name: 'Borrador plano',
          ingredients: [
            { name: 'Huevo', grams: 60, food: 'huevo' },
            { name: 'Desconocido', grams: 50, food: 'no-existe' },
            { name: 'Sin food', grams: 30 },
            { name: 'Mal tipo', grams: 10, food: 123 },
            { name: 'Sal', toTaste: true, food: ' sal ' },
            { name: 'Otro huevo', grams: 60, food: 'huevo' },
          ],
        }),
        draftEntry('borrador-grupos', {
          name: 'Borrador en grupos',
          ingredients: [
            {
              title: 'Base',
              items: [
                { name: 'Salmón', grams: 150, food: 'salmon-crudo' },
                { name: 'Desconocido', grams: 20, food: 'fantasma' },
              ],
            },
            {
              title: 'Salsa',
              items: [
                { name: 'Soja', grams: 15, food: 'soja' },
                { name: 'Salmón extra', grams: 50, food: 'salmon-crudo' },
              ],
            },
          ],
        }),
        draftEntry('borrador-vacio', { name: 'Sin ingredientes' }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    const byId = Object.fromEntries(catalog.drafts.map((draft) => [draft.id, draft.ingredientFoodIds]));
    expect(byId['borrador-plano']).toEqual(['huevo', 'sal']);
    expect(byId['borrador-grupos']).toEqual(['salmon-crudo', 'soja']);
    expect(byId['borrador-vacio']).toEqual([]);
  });
});

describe('recommended products in the catalog (spec 012, RF-5)', () => {
  it('gives every published dish without recommended (absent, null or []) an empty list', () => {
    const catalog = validateCatalog(
      [
        validEntry('a', 'Plato A'),
        validEntry('b', 'Plato B', { recommended: null }),
        validEntry('c', 'Plato C', { recommended: [] }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.recommended)).toEqual([[], [], []]);
  });

  it('keeps valid recommended items trimmed and in written order', () => {
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo', {
          recommended: [
            { name: '  Wok de acero  ', url: ' https://amzn.to/wok ', note: '  Ideal a fuego alto  ' },
            { name: 'Báscula', url: 'https://example.com/bascula', note: '   ' },
          ],
        }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published[0]!.recommended).toEqual([
      { name: 'Wok de acero', url: 'https://amzn.to/wok', note: 'Ideal a fuego alto' },
      { name: 'Báscula', url: 'https://example.com/bascula' },
    ]);
  });

  it('formats recommended field errors with Spanish labels (recomendados, recomendado N: campo)', () => {
    const catalog = validateCatalog(
      [
        validEntry('pollo', 'Pollo', {
          recommended: [
            { name: '', url: 'http://inseguro.example.com', precio: 10 },
          ],
        }),
        validEntry('pasta', 'Pasta', { recommended: 'sarten' }),
      ],
      NO_PHOTOS,
      foodIndex,
    );
    expect(catalog.published).toEqual([]);
    const lines = formatValidationErrors(catalog.errors).split('\n').slice(1);
    expect(lines).toEqual([
      '- Plato "Pollo" (pollo): recomendado 1: nombre [recommended.0.name] — es obligatorio y no puede estar vacío',
      '- Plato "Pollo" (pollo): recomendado 1: dirección [recommended.0.url] — debe empezar por https://',
      '- Plato "Pollo" (pollo): recomendado 1: precio [recommended.0.precio] — clave desconocida "precio"',
      '- Plato "Pasta" (pasta): recomendados [recommended] — debe ser una lista de recomendados',
    ]);
  });

  it('handles recommended permissively on drafts and strictly once published', () => {
    const mixed = [
      { name: 'Invalido', url: 'http://example.com' },
      { name: 'Wok', url: 'https://amzn.to/wok', extra: 'ignorado' },
    ];
    const draft = draftEntry('borrador', validDishData({ recommended: mixed }));
    const draftCatalog = validateCatalog([draft], NO_PHOTOS, foodIndex);
    expect(draftCatalog.errors).toEqual([]);
    expect(draftCatalog.drafts[0]!.recommended).toEqual([{ name: 'Wok', url: 'https://amzn.to/wok' }]);
    expect(toDraftView(draft, NO_PHOTOS).recommended).toEqual([{ name: 'Wok', url: 'https://amzn.to/wok' }]);
    expect(toDraftView(draftEntry('x', { recommended: 'mal' }), NO_PHOTOS)).toEqual({ id: 'x', isDraft: true });

    const publishedCatalog = validateCatalog(
      [entry('borrador', validDishData({ recommended: mixed, draft: false }))],
      NO_PHOTOS,
      foodIndex,
    );
    expect(publishedCatalog.published).toEqual([]);
    expect(errorKeys(publishedCatalog.errors)).toEqual(['borrador recommended.0.url', 'borrador recommended.1.extra']);
  });
});
