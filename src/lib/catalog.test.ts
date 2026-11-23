import { describe, expect, it } from 'vitest';
import {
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
  validDishData,
  validEntry,
} from './test-fixtures';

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
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['avena', 'pina', 'pizza']);
    expect(catalog.published[0]).toMatchObject({ id: 'avena', name: 'avena', servings: 2, draft: false });
  });

  it('returns an empty catalog for no entries', () => {
    expect(validateCatalog([], NO_PHOTOS)).toEqual({ published: [], drafts: [], errors: [] });
  });

  it('accepts a photo that exists in the project (RF-4)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'pollo.jpg' })],
      new Set(['pollo.jpg']),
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
    const [error] = validateCatalog([invalidEntryWithoutName()], NO_PHOTOS).errors;
    expect(error).toMatchObject({ dishId: 'plato-sin-nombre', field: 'name' });
    expect(error?.dishName).toBeUndefined();
  });

  it('keeps the name of a dish that has one, to identify it', () => {
    const [error] = validateCatalog([invalidEntryWithName()], NO_PHOTOS).errors;
    expect(error).toMatchObject({ dishId: 'tortilla-ligera', dishName: 'Tortilla ligera' });
  });

  it('rejects a photo that does not exist in the project (RF-4)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'no-existe.jpg' })],
      new Set(['pollo.jpg']),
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
    );
    expect(errorKeys(catalog.errors)).toEqual(['pollo servings', 'pollo photo']);
  });

  it('reports a photo given as a link only once, as a link (RF-3)', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo', { photo: 'https://example.com/pollo.jpg' })],
      NO_PHOTOS,
    );
    expect(catalog.errors).toEqual([
      expect.objectContaining({
        field: 'photo',
        message: 'la foto debe ser un archivo del proyecto, no un enlace',
      }),
    ]);
  });

  it.each([['"true"'], [1], [null], ['sí']])('rejects draft that is not a boolean (%s)', (draft) => {
    const catalog = validateCatalog([validEntry('pollo', 'Pollo', { draft })], NO_PHOTOS);
    expect(errorKeys(catalog.errors)).toEqual(['pollo draft']);
    expect(catalog.published).toEqual([]);
  });

  it('treats draft: false as a published dish', () => {
    const catalog = validateCatalog([validEntry('pollo', 'Pollo', { draft: false })], NO_PHOTOS);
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
    );
    expect(catalog.errors[0]).toEqual({ dishId: 'roto', field: '', fieldLabel: 'plato', message: NOT_A_DISH });
    expect(errorKeys(catalog.errors)).toEqual(['roto ', 'plato-sin-nombre name', 'plato-sin-nombre steps']);
    expect(catalog.drafts).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['ok']);
  });

  it('names it by its id in the single error text', () => {
    const { errors } = validateCatalog([{ id: 'roto', data: null }, invalidEntryWithoutName()], NO_PHOTOS);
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
    const catalog = validateCatalog([validEntry('pina', 'Pina'), validEntry('pinya', 'Piña')], NO_PHOTOS);
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.name)).toEqual(['Pina', 'Piña']);
  });

  it('detects a repeated name even when one of the dishes has other errors', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Gazpacho'), validEntry('b', 'GAZPACHO', { servings: 0 })],
      NO_PHOTOS,
    );
    expect(errorKeys(catalog.errors)).toEqual(['a name', 'b servings', 'b name']);
  });

  it('reports every dish of a name repeated three times', () => {
    const catalog = validateCatalog(
      [validEntry('a', 'Gazpacho'), validEntry('b', 'gazpacho'), validEntry('c', 'Gazpachó')],
      NO_PHOTOS,
    );
    expect(errorKeys(catalog.errors)).toEqual(['a name', 'b name', 'c name']);
  });
});

describe('formatValidationErrors (RF-22, RF-24, RF-25)', () => {
  const errors = validateCatalog([invalidEntryWithName(), invalidEntryWithoutName()], NO_PHOTOS).errors;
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
    ).errors;
    expect(formatValidationErrors([error!])).toContain('ingrediente 2 ("Sal"): gramos [ingredients.1.grams]');
  });

  it('uses the singular for a single error', () => {
    const one = validateCatalog([validEntry('pollo', 'Pollo', { servings: 0 })], NO_PHOTOS).errors;
    expect(formatValidationErrors(one).split('\n')[0]).toBe('1 error en 1 plato:');
  });

  it('returns an empty text when there are no errors', () => {
    expect(formatValidationErrors([])).toBe('');
  });

  it('keeps the errors of each dish together, in dish order', () => {
    const mixed = validateCatalog(
      [validEntry('a', 'Gazpacho', { servings: 0 }), validEntry('b', 'gazpacho'), validEntry('c', 'Pisto', { totalMinutes: 0 })],
      NO_PHOTOS,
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
    expect(validateCatalog([entry('x', validDishData())], NO_PHOTOS).errors).toEqual([]);
  });
});

describe('validateCatalog — drafts (RF-26, RF-29, RF-31)', () => {
  it('accepts an incomplete draft without errors and leaves the bad fields undefined', () => {
    const catalog = validateCatalog([incompleteDraftEntry()], NO_PHOTOS);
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
    );
    expect(catalog.errors).toEqual([]);
    expect(catalog.published.map((dish) => dish.id)).toEqual(['pollo']);
    expect(catalog.drafts.map((dish) => dish.id).sort()).toEqual(['pollo-2', 'pollo-3']);
  });

  it('validates the same dish fully once it is published (draft: false)', () => {
    const draft = incompleteDraftEntry();
    const published = entry(draft.id, { ...(draft.data as Record<string, unknown>), draft: false });
    const catalog = validateCatalog([published], NO_PHOTOS);
    expect(errorKeys(catalog.errors)).toEqual(['lasana-calabacin servings', 'lasana-calabacin steps']);
    expect(catalog.drafts).toEqual([]);
    expect(catalog.published).toEqual([]);
  });

  it('checks repeated names once a draft is published', () => {
    const catalog = validateCatalog(
      [validEntry('pollo', 'Pollo teriyaki'), validEntry('pollo-2', 'pollo teriyáki', { draft: false })],
      NO_PHOTOS,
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
    const catalog = validateCatalog([draftEntry('pollo', data)], new Set(['pollo.jpg']));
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
    const empty = validateCatalog([], NO_PHOTOS);
    expect(empty).toEqual({ published: [], drafts: [], errors: [] });
    expect(selectVisibleDishes(empty, { includeDrafts: false })).toEqual([]);
    expect(selectVisibleDishes(empty, { includeDrafts: true })).toEqual([]);
  });

  it('shows nothing on the published site when every dish is a draft', () => {
    const onlyDrafts = validateCatalog([draftEntry('a', { name: 'A' })], NO_PHOTOS);
    expect(selectVisibleDishes(onlyDrafts, { includeDrafts: false })).toEqual([]);
  });
});
