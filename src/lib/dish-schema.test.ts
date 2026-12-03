import { describe, expect, it } from 'vitest';
import { draftIngredientGroupSchema, draftIngredientSchema, ingredientSchema, publishedDishSchema } from './dish-schema';

/** A valid published dish. */
function validDish(): Record<string, unknown> {
  return {
    name: 'Pollo teriyaki',
    description: 'Versión ligera del clásico, con salsa casera sin azúcar añadido.',
    totalMinutes: 30,
    difficulty: 'fácil',
    servings: 2,
    inspiredBy: 'Restaurante X',
    photo: 'pollo-teriyaki.jpg',
    ingredients: [
      { name: 'Contramuslo de pollo', grams: 300 },
      { name: 'Huevo', grams: 60, note: '1 huevo grande' },
      { name: 'Sal', toTaste: true },
    ],
    steps: ['Corta el pollo en dados.', 'Saltea a fuego fuerte.'],
  };
}

/** Fields (dot-joined paths) of the issues produced for `data`; [] when valid. */
function failingFields(data: Record<string, unknown>): string[] {
  const result = publishedDishSchema.safeParse(data);
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.map(String).join('.'));
}

function withField(field: string, value: unknown): Record<string, unknown> {
  return { ...validDish(), [field]: value };
}

function withoutField(field: string): Record<string, unknown> {
  const data = validDish();
  delete data[field];
  return data;
}

describe('publishedDishSchema — valid dish', () => {
  it('accepts a valid dish', () => {
    expect(failingFields(validDish())).toEqual([]);
  });

  it('trims texts and treats empty optional texts as absent (RF-5)', () => {
    const result = publishedDishSchema.safeParse({
      ...validDish(),
      name: '  Pollo teriyaki  ',
      description: '  Ligero.  ',
      inspiredBy: '   ',
      photo: ' pollo-teriyaki.jpg ',
      steps: ['  Corta el pollo.  '],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.name).toBe('Pollo teriyaki');
    expect(result.data.description).toBe('Ligero.');
    expect(result.data.inspiredBy).toBeUndefined();
    expect(result.data.photo).toBe('pollo-teriyaki.jpg');
    expect(result.data.steps).toEqual(['Corta el pollo.']);
  });

  it('accepts a dish without the optional fields', () => {
    const data = validDish();
    delete data.inspiredBy;
    delete data.photo;
    expect(failingFields(data)).toEqual([]);
  });

  it('accepts servings 1 and 12 and a description of exactly 160 characters', () => {
    expect(failingFields(withField('servings', 1))).toEqual([]);
    expect(failingFields(withField('servings', 12))).toEqual([]);
    expect(failingFields(withField('description', 'ñ'.repeat(160)))).toEqual([]);
  });

  it('accepts draft as a boolean', () => {
    expect(failingFields(withField('draft', true))).toEqual([]);
    expect(failingFields(withField('draft', false))).toEqual([]);
  });
});

describe('publishedDishSchema — invalid data reports the right field (RF-1, RF-22)', () => {
  it.each([0, 13, 2.5, -1, '2'])('rejects servings = %s', (value) => {
    expect(failingFields(withField('servings', value))).toEqual(['servings']);
  });

  it.each([0, 2.5, -10, '30'])('rejects totalMinutes = %s', (value) => {
    expect(failingFields(withField('totalMinutes', value))).toEqual(['totalMinutes']);
  });

  it.each(['', '   '])('rejects an empty description (%j)', (value) => {
    expect(failingFields(withField('description', value))).toEqual(['description']);
  });

  it('rejects a description of 161 characters (counted after trimming)', () => {
    expect(failingFields(withField('description', 'a'.repeat(161)))).toEqual(['description']);
    expect(failingFields(withField('description', `  ${'a'.repeat(160)}  `))).toEqual([]);
  });

  it.each(['facil', 'Fácil', 'muy difícil', ''])('rejects difficulty = %j', (value) => {
    expect(failingFields(withField('difficulty', value))).toEqual(['difficulty']);
  });

  it.each(['', '   '])('rejects a name made only of spaces (%j)', (value) => {
    expect(failingFields(withField('name', value))).toEqual(['name']);
  });

  it.each(['name', 'description', 'totalMinutes', 'difficulty', 'servings', 'ingredients', 'steps'])(
    'rejects a missing %s',
    (field) => {
      expect(failingFields(withoutField(field))).toEqual([field]);
    },
  );

  it('rejects draft that is not a boolean', () => {
    expect(failingFields(withField('draft', 'yes'))).toEqual(['draft']);
  });

  it('reports every failing field at once', () => {
    const fields = failingFields({ ...validDish(), servings: 0, totalMinutes: 0, name: ' ' });
    expect(fields.sort()).toEqual(['name', 'servings', 'totalMinutes']);
  });
});

describe('publishedDishSchema — non-string required text (name, description)', () => {
  function issues(data: Record<string, unknown>): { field: string; message: string }[] {
    const result = publishedDishSchema.safeParse(data);
    if (result.success) return [];
    return result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  }

  it.each([1984, true, false, ['Pollo'], { text: 'Pollo' }])('reports "debe ser un texto" for name = %j', (value) => {
    expect(issues(withField('name', value))).toEqual([{ field: 'name', message: 'debe ser un texto' }]);
  });

  it.each([1984, true, ['Desc'], { text: 'Desc' }])('reports "debe ser un texto" for description = %j', (value) => {
    expect(issues(withField('description', value))).toEqual([{ field: 'description', message: 'debe ser un texto' }]);
  });

  it.each([undefined, null, '', '   '])('still reports "es obligatorio y no puede estar vacío" for missing/blank name (%j)', (value) => {
    expect(issues(withField('name', value))).toEqual([
      { field: 'name', message: 'es obligatorio y no puede estar vacío' },
    ]);
  });

  it.each([undefined, null, '', '   '])('still reports "es obligatorio y no puede estar vacío" for missing/blank description (%j)', (value) => {
    expect(issues(withField('description', value))).toEqual([
      { field: 'description', message: 'es obligatorio y no puede estar vacío' },
    ]);
  });
});

describe('publishedDishSchema — photo (RF-3)', () => {
  it.each([
    'https://example.com/foto.jpg',
    'http://example.com/foto.jpg',
    'HTTPS://EXAMPLE.COM/FOTO.JPG',
    '//example.com/foto.jpg',
    'data:image/png;base64,AAAA',
  ])('rejects a photo given as a link (%s)', (value) => {
    const result = publishedDishSchema.safeParse(withField('photo', value));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.map((i) => i.path.join('.'))).toEqual(['photo']);
    expect(result.error.issues[0]?.message).toBe(
      'la foto debe ser un archivo del proyecto, no un enlace',
    );
  });

  it('treats an empty photo as absent', () => {
    const result = publishedDishSchema.safeParse(withField('photo', '  '));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.photo).toBeUndefined();
  });
});

describe('publishedDishSchema — photo and restaurant must be text when given (RF-1, RF-3, RF-5, RF-22)', () => {
  function issues(data: Record<string, unknown>): { field: string; message: string }[] {
    const result = publishedDishSchema.safeParse(data);
    if (result.success) return [];
    return result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  }

  it.each([5, ['pollo.jpg'], { file: 'pollo.jpg' }, true])('rejects photo = %j', (value) => {
    expect(issues(withField('photo', value))).toEqual([
      { field: 'photo', message: 'debe ser el nombre de un archivo del proyecto' },
    ]);
  });

  it.each([5, ['Restaurante X'], { name: 'Restaurante X' }, false])('rejects inspiredBy = %j', (value) => {
    expect(issues(withField('inspiredBy', value))).toEqual([{ field: 'inspiredBy', message: 'debe ser un texto' }]);
  });

  it.each([null, '', '   ', undefined])('treats photo and inspiredBy = %j as not given', (value) => {
    const result = publishedDishSchema.safeParse({ ...validDish(), photo: value, inspiredBy: value });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.photo).toBeUndefined();
    expect(result.data.inspiredBy).toBeUndefined();
  });

  it('reports both fields at once with the other errors (RF-25)', () => {
    expect(issues({ ...validDish(), photo: 5, inspiredBy: 5, servings: 0 }).map((i) => i.field).sort()).toEqual([
      'inspiredBy',
      'photo',
      'servings',
    ]);
  });
});

describe('publishedDishSchema — steps (RF-13)', () => {
  it('rejects an empty list of steps', () => {
    expect(failingFields(withField('steps', []))).toEqual(['steps']);
  });

  it.each(['', '   '])('rejects an empty step (%j) pointing to its position', (value) => {
    expect(failingFields(withField('steps', ['Corta el pollo.', value]))).toEqual(['steps.1']);
  });

  it('keeps the steps in the written order', () => {
    const result = publishedDishSchema.safeParse(withField('steps', ['Uno', 'Dos', 'Tres']));
    expect(result.success && result.data.steps).toEqual(['Uno', 'Dos', 'Tres']);
  });
});

describe('publishedDishSchema — error messages are in Spanish', () => {
  it('uses a Spanish message for each failing field', () => {
    const result = publishedDishSchema.safeParse({});
    expect(result.success).toBe(false);
    if (result.success) return;
    for (const issue of result.error.issues) {
      expect(issue.message).not.toMatch(/Invalid|expected|received/i);
    }
  });
});

/** A valid published dish whose ingredients are `ingredients`. */
function withIngredients(ingredients: unknown): Record<string, unknown> {
  return withField('ingredients', ingredients);
}

/** Issues (dot-joined path + message) produced for a dish with the given ingredients. */
function ingredientIssues(ingredients: unknown): { field: string; message: string }[] {
  const result = publishedDishSchema.safeParse(withIngredients(ingredients));
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    field: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

function ingredientFields(ingredients: unknown): string[] {
  return ingredientIssues(ingredients).map((issue) => issue.field);
}

describe('publishedDishSchema — ingredients (RF-6, RF-7, RF-22)', () => {
  it('accepts grams with decimals and keeps them as written', () => {
    const result = publishedDishSchema.safeParse(
      withIngredients([
        { name: 'Aceite de oliva', grams: 12.5 },
        { name: 'Ajo', grams: 7.25 },
      ]),
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.ingredients).toEqual([
      { name: 'Aceite de oliva', grams: 12.5 },
      { name: 'Ajo', grams: 7.25 },
    ]);
  });

  it('accepts an optional note, trims texts and treats an empty note as absent (RF-5, RF-7)', () => {
    const result = publishedDishSchema.safeParse(
      withIngredients([
        { name: '  Huevo  ', grams: 60, note: '  1 huevo grande  ' },
        { name: 'Sal', toTaste: true, note: '   ' },
        { name: 'Pimienta', toTaste: true },
      ]),
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.ingredients).toEqual([
      { name: 'Huevo', grams: 60, note: '1 huevo grande' },
      { name: 'Sal', toTaste: true },
      { name: 'Pimienta', toTaste: true },
    ]);
  });

  it.each([
    ['missing', { grams: 100 }],
    ['empty', { name: '', grams: 100 }],
    ['only spaces', { name: '   ', grams: 100 }],
  ])('rejects an ingredient whose name is %s', (_label, ingredient) => {
    expect(ingredientFields([{ name: 'Huevo', grams: 60 }, ingredient])).toEqual([
      'ingredients.1.name',
    ]);
  });

  it.each([0, -5, -0.5])('rejects grams = %s', (grams) => {
    expect(ingredientFields([{ name: 'Huevo', grams }])).toEqual(['ingredients.0.grams']);
  });

  it.each(['60', Number.POSITIVE_INFINITY, Number.NaN])('rejects non-numeric grams (%s)', (grams) => {
    expect(ingredientFields([{ name: 'Huevo', grams }])).toEqual(['ingredients.0.grams']);
  });

  it('rejects an ingredient with neither grams nor "al gusto"', () => {
    const issues = ingredientIssues([{ name: 'Huevo' }]);
    expect(issues.map((i) => i.field)).toEqual(['ingredients.0.grams']);
    expect(issues[0]?.message).toBe('debe tener gramos mayores que 0 o ser "al gusto"');
  });

  it('rejects an ingredient "al gusto" that also has grams', () => {
    const issues = ingredientIssues([{ name: 'Sal', toTaste: true, grams: 2 }]);
    expect(issues.map((i) => i.field)).toEqual(['ingredients.0.grams']);
    expect(issues[0]?.message).toBe('un ingrediente "al gusto" no puede tener gramos');
  });

  it.each([false, 'sí', 1])('rejects toTaste = %j (only true is allowed)', (toTaste) => {
    expect(ingredientFields([{ name: 'Sal', toTaste }])).toContain('ingredients.0.toTaste');
  });

  it('reports every invalid ingredient at once', () => {
    expect(
      ingredientFields([
        { name: '', grams: 10 },
        { name: 'Huevo', grams: 60 },
        { name: 'Sal', grams: 0 },
      ]),
    ).toEqual(['ingredients.0.name', 'ingredients.2.grams']);
  });

  it('rejects an empty list of ingredients', () => {
    expect(ingredientFields([])).toEqual(['ingredients']);
  });

  it('rejects ingredients that are not a list', () => {
    expect(ingredientFields('huevo, sal')).toEqual(['ingredients']);
  });
});

describe('publishedDishSchema — ingredient groups (RF-10, RF-22)', () => {
  const sauce = { title: 'Para la salsa', items: [{ name: 'Salsa de soja', grams: 15 }] };
  const chicken = { title: 'Para el pollo', items: [{ name: 'Contramuslo de pollo', grams: 300 }] };

  it('accepts a list of groups, trimming titles and keeping the order', () => {
    const result = publishedDishSchema.safeParse(
      withIngredients([{ ...chicken, title: '  Para el pollo  ' }, sauce]),
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.ingredients).toEqual([chicken, sauce]);
  });

  it('accepts a single list of ingredients (no groups)', () => {
    expect(failingFields(validDish())).toEqual([]);
  });

  it.each([
    ['loose first', [{ name: 'Sal', toTaste: true }, sauce]],
    ['group first', [sauce, { name: 'Sal', toTaste: true }]],
  ])('rejects mixing loose ingredients and groups (%s)', (_label, ingredients) => {
    expect(ingredientIssues(ingredients)).toEqual([
      { field: 'ingredients', message: 'no se pueden mezclar ingredientes sueltos y grupos' },
    ]);
  });

  it.each([
    ['missing', { items: sauce.items }],
    ['empty', { title: '', items: sauce.items }],
    ['only spaces', { title: '   ', items: sauce.items }],
  ])('rejects a group whose title is %s, pointing to the group', (_label, group) => {
    expect(ingredientFields([chicken, group])).toEqual(['ingredients.1.title']);
  });

  it.each([
    ['an empty list', { title: 'Para la salsa', items: [] }],
    ['no items', { title: 'Para la salsa' }],
  ])('rejects a group with %s, naming the group', (_label, group) => {
    const issues = ingredientIssues([chicken, group]);
    expect(issues.map((i) => i.field)).toEqual(['ingredients.1.items']);
    expect(issues[0]?.message).toContain('"Para la salsa"');
  });

  it('points to the invalid ingredient inside a group', () => {
    expect(
      ingredientFields([
        chicken,
        {
          title: 'Para la salsa',
          items: [
            { name: 'Soja', grams: 15 },
            { name: 'Miel', grams: -1 },
          ],
        },
      ]),
    ).toEqual(['ingredients.1.items.1.grams']);
  });

  it('uses Spanish messages for ingredient and group errors', () => {
    const issues = [
      ...ingredientIssues([{}, { name: 'Sal', toTaste: 'x', grams: 'y' }]),
      ...ingredientIssues([{ title: 3, items: 'x' }]),
      ...ingredientIssues([{ title: 'Salsa', items: [{}] }]),
    ];
    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) {
      expect(issue.message).not.toMatch(/Invalid|expected|received/i);
    }
  });
});

describe('publishedDishSchema — every error at once inside an entry (RF-25)', () => {
  it('reports the name and the "al gusto" with grams errors of the same ingredient', () => {
    expect(ingredientIssues([{ name: '', toTaste: true, grams: 5 }])).toEqual([
      { field: 'ingredients.0.name', message: 'es obligatorio y no puede estar vacío' },
      { field: 'ingredients.0.grams', message: 'un ingrediente "al gusto" no puede tener gramos' },
    ]);
  });

  it('reports the name and the missing grams errors of the same ingredient', () => {
    expect(ingredientIssues([{ name: ' ' }])).toEqual([
      { field: 'ingredients.0.name', message: 'es obligatorio y no puede estar vacío' },
      { field: 'ingredients.0.grams', message: 'debe tener gramos mayores que 0 o ser "al gusto"' },
    ]);
  });

  it('reports the title and the "no ingredients" errors of the same group', () => {
    const issues = ingredientIssues([{ title: '', items: [] }]);
    expect(issues.map((i) => i.field)).toEqual(['ingredients.0.title', 'ingredients.0.items']);
    expect(issues[1]?.message).toBe('el grupo debe tener al menos 1 ingrediente');
  });

  it('reports the mixing error and the errors of each entry of a mixed list', () => {
    expect(
      ingredientIssues([
        { name: 'Sal', grams: 0 },
        { title: 'Salsa', items: [{ name: '', grams: 15 }] },
      ]).map((i) => i.field),
    ).toEqual(['ingredients', 'ingredients.0.grams', 'ingredients.1.items.0.name']);
  });
});

describe('publishedDishSchema — no default English messages reachable (RNF-1)', () => {
  const english = /Invalid|expected|received/i;

  function messages(data: unknown): string[] {
    const result = publishedDishSchema.safeParse(data);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  }

  it('uses a Spanish message for an ingredient written as plain text (e.g. "- Sal 5 g")', () => {
    expect(ingredientIssues(['Sal 5 g'])).toEqual([
      { field: 'ingredients.0', message: 'debe ser un ingrediente con nombre y gramos o "al gusto"' },
    ]);
  });

  it('uses a Spanish message for an ingredient inside a group written as plain text', () => {
    expect(ingredientIssues([{ title: 'Salsa', items: ['Soja 15 g'] }])).toEqual([
      { field: 'ingredients.0.items.0', message: 'debe ser un ingrediente con nombre y gramos o "al gusto"' },
    ]);
  });

  it('uses Spanish messages for a dish that is not an object', () => {
    for (const data of ['Pollo', 3, null, [], undefined]) {
      const found = messages(data);
      expect(found.length).toBeGreaterThan(0);
      for (const message of found) expect(message).not.toMatch(english);
    }
  });

  it.each([
    ['name', 3],
    ['description', ['x']],
    ['totalMinutes', 'treinta'],
    ['difficulty', 2],
    ['servings', null],
    ['ingredients', { name: 'Sal' }],
    ['ingredients', [null, 3, true]],
    ['ingredients', [{ title: ['x'], items: { name: 'Soja' } }]],
    ['steps', 'Corta y saltea.'],
    ['steps', [3, null, {}]],
    ['draft', 'no'],
  ])('uses a Spanish message when %s = %j', (field, value) => {
    const found = messages(withField(field, value));
    expect(found.length).toBeGreaterThan(0);
    for (const message of found) expect(message).not.toMatch(english);
  });
});

describe('ingredient food (spec 002, RF-8)', () => {
  it.each([
    ['an id', 'salmon-crudo'],
    ['an empty text', ''],
    ['only spaces', '   '],
    ['a number', 123],
    ['a list', [1]],
    ['an object', { id: 'salmon-crudo' }],
    ['a boolean', true],
    ['null', null],
  ])('accepts food given as %s and keeps it as written', (_label, food) => {
    const result = publishedDishSchema.safeParse(withIngredients([{ name: 'Salmón', grams: 220, food }]));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.ingredients).toEqual([{ name: 'Salmón', grams: 220, food }]);
  });

  it('accepts food in an ingredient "al gusto" and inside a group', () => {
    expect(
      ingredientIssues([
        { title: 'Base', items: [{ name: 'Salmón', grams: 220, food: 'salmon-crudo' }, { name: 'Sal', toTaste: true, food: 'sal' }] },
      ]),
    ).toEqual([]);
  });
});

describe('unknown keys in an ingredient of a published dish (spec 002, RF-11, RF-12)', () => {
  it('reports an unknown key with its own path and a Spanish message', () => {
    expect(ingredientIssues([{ name: 'Salmón', grams: 220, fod: 'salmon-crudo' }])).toEqual([
      { field: 'ingredients.0.fod', message: 'clave desconocida "fod"' },
    ]);
  });

  it('reports the unknown key and the missing grams when the grams are under a misspelled key', () => {
    expect(ingredientIssues([{ name: 'Huevo', gram: 60 }])).toEqual([
      { field: 'ingredients.0.grams', message: 'debe tener gramos mayores que 0 o ser "al gusto"' },
      { field: 'ingredients.0.gram', message: 'clave desconocida "gram"' },
    ]);
  });

  it('reports one error per unknown key, together with the other errors of the ingredient', () => {
    expect(ingredientFields([{ name: '', grams: 0, nota: 'x', comida: 'y' }])).toEqual([
      'ingredients.0.name',
      'ingredients.0.grams',
      'ingredients.0.nota',
      'ingredients.0.comida',
    ]);
  });

  it('reports an unknown key of an ingredient inside a group', () => {
    expect(
      ingredientIssues([{ title: 'Salsa', items: [{ name: 'Soja', grams: 15 }, { name: 'Miel', grams: 10, grasm: 3 }] }]),
    ).toEqual([{ field: 'ingredients.0.items.1.grasm', message: 'clave desconocida "grasm"' }]);
  });

  it('names keys that also exist on every object (e.g. "constructor") as unknown', () => {
    expect(ingredientFields([{ name: 'Huevo', grams: 60, constructor: 1, toString: 'x' }])).toEqual([
      'ingredients.0.constructor',
      'ingredients.0.toString',
    ]);
  });

  it('accepts every valid key at once', () => {
    expect(ingredientIssues([{ name: 'Huevo', grams: 60, note: '1 grande', food: 'huevo' }])).toEqual([]);
  });
});

describe('unknown keys at dish level (publishedDishSchema)', () => {
  function issues(data: Record<string, unknown>): { field: string; message: string }[] {
    const result = publishedDishSchema.safeParse(data);
    if (result.success) return [];
    return result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  }

  it('reports one error per unknown top-level key with its own path and Spanish message', () => {
    expect(issues({ ...validDish(), vidoes: [], inspiredby: 'Restaurante X' })).toEqual([
      { field: 'vidoes', message: 'clave desconocida "vidoes"' },
      { field: 'inspiredby', message: 'clave desconocida "inspiredby"' },
    ]);
  });

  it('reports unknown top-level keys together with other field errors (RF-25)', () => {
    expect(issues({ ...validDish(), servings: 0, calorias: 300 })).toEqual([
      { field: 'servings', message: 'debe ser un número entero de 1 a 12' },
      { field: 'calorias', message: 'clave desconocida "calorias"' },
    ]);
  });

  it('names keys that also exist on every object (e.g. "constructor") as unknown', () => {
    expect(issues({ ...validDish(), constructor: 1, toString: 'x' })).toEqual([
      { field: 'constructor', message: 'clave desconocida "constructor"' },
      { field: 'toString', message: 'clave desconocida "toString"' },
    ]);
  });

  it('accepts known top-level keys validated outside the schema (videos, tags)', () => {
    const result = publishedDishSchema.safeParse({ ...validDish(), videos: [], tags: ['bowls'] });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).not.toHaveProperty('videos');
    expect(result.data).not.toHaveProperty('tags');
  });
});

describe('draft ingredient schemas ignore unknown keys (spec 002, RF-28)', () => {
  it('accepts an unknown key in a draft ingredient and leaves it out of the result', () => {
    const result = draftIngredientSchema.safeParse({ name: 'Huevo', grams: 60, fod: 'huevo', food: 'huevo' });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({ name: 'Huevo', grams: 60, food: 'huevo' });
    expect(result.data).not.toHaveProperty('fod');
  });

  it('still applies the other ingredient rules to a draft ingredient', () => {
    expect(draftIngredientSchema.safeParse({ name: 'Huevo', gram: 60 }).success).toBe(false);
  });

  it('accepts a draft group whose ingredients have unknown keys', () => {
    const result = draftIngredientGroupSchema.safeParse({ title: 'Base', items: [{ name: 'Huevo', grams: 60, peso: 1 }] });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({ title: 'Base', items: [{ name: 'Huevo', grams: 60 }] });
  });

  it('the published ingredient schema rejects the same ingredient and keeps only known keys when valid', () => {
    expect(ingredientSchema.safeParse({ name: 'Huevo', grams: 60, fod: 'huevo' }).success).toBe(false);
    expect(ingredientSchema.safeParse({ name: 'Huevo', grams: 60, food: 'huevo' }).data).toEqual({
      name: 'Huevo',
      grams: 60,
      food: 'huevo',
    });
  });
});
