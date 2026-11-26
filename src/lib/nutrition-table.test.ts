import { describe, expect, it } from 'vitest';
import { foodSchema, resolveFoodRef, validateFoodTable, type Food, type FoodValidationError } from './nutrition-table';

/** A valid food: 4·20 + 4·0 + 9·11 = 179 kcal calculated vs 182 in the table. */
function food(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'salmon-crudo',
    name: 'Salmón, crudo',
    source: { database: 'BEDCA', reference: '12345' },
    kcal: 182,
    protein: 20,
    carbs: 0,
    fat: 11,
    ...overrides,
  };
}

/** A food with only fat so the calculated kcal is easy to set: 9 · fat. */
function fatFood(kcal: number, fat: number, id = 'grasa'): Record<string, unknown> {
  return food({ id, kcal, protein: 0, carbs: 0, fat });
}

function without(key: string): Record<string, unknown> {
  const { [key]: _removed, ...rest } = food();
  return rest;
}

function table(...items: unknown[]) {
  return validateFoodTable(items, { exists: true });
}

function fields(errors: FoodValidationError[]): string[] {
  return errors.map((error) => error.field);
}

describe('validateFoodTable: valid foods (RF-1)', () => {
  it('accepts a valid food and indexes it by its id', () => {
    const { index, errors } = table(food());
    expect(errors).toEqual([]);
    expect(index.get('salmon-crudo')).toEqual<Food>({
      id: 'salmon-crudo',
      name: 'Salmón, crudo',
      source: { database: 'BEDCA', reference: '12345' },
      kcal: 182,
      protein: 20,
      carbs: 0,
      fat: 11,
      alcohol: 0,
    });
  });

  it('counts a missing alcohol as 0 and keeps a given one', () => {
    const wine = food({ id: 'vino', kcal: 70, protein: 0, carbs: 0, fat: 0, alcohol: 10 });
    const { index, errors } = table(food(), wine);
    expect(errors).toEqual([]);
    expect(index.get('salmon-crudo')?.alcohol).toBe(0);
    expect(index.get('vino')?.alcohol).toBe(10);
  });

  it('accepts a food with every value at 0 (water)', () => {
    const water = food({ id: 'agua', kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(table(water).errors).toEqual([]);
  });

  it('accepts USDA as database and decimals in the values', () => {
    const usda = food({ source: { database: 'USDA', reference: '175167' }, kcal: 182.5, protein: 20.4 });
    expect(table(usda).errors).toEqual([]);
  });

  it('trims the id and the name', () => {
    const { index, errors } = table(food({ id: '  salmon-crudo ', name: '  Salmón, crudo ' }));
    expect(errors).toEqual([]);
    expect(index.get('salmon-crudo')?.name).toBe('Salmón, crudo');
  });

  it('accepts hyphens anywhere and digits in the id', () => {
    expect(table(food({ id: '-arroz-2-' })).errors).toEqual([]);
  });

  it('two foods with the same name and different ids are valid', () => {
    expect(table(food(), food({ id: 'salmon-crudo-2' })).errors).toEqual([]);
  });

  it('keeps no unknown keys in the output', () => {
    const { index } = table(food());
    expect(Object.keys(index.get('salmon-crudo')!).sort()).toEqual(
      ['alcohol', 'carbs', 'fat', 'id', 'kcal', 'name', 'protein', 'source'].sort(),
    );
  });
});

describe('validateFoodTable: invalid fields (RF-1, RF-2)', () => {
  it('a food without source is not valid', () => {
    const { errors, index } = table(without('source'));
    expect(errors).toEqual([
      {
        foodLabel: 'alimento "salmon-crudo"',
        field: 'source',
        fieldLabel: 'fuente',
        message: 'es obligatoria',
      },
    ]);
    expect(index.size).toBe(0);
  });

  it('trims the spaces around the database: " BEDCA " is accepted as "BEDCA" (RF-1)', () => {
    for (const [database, expected] of [[' BEDCA ', 'BEDCA'], ['  USDA', 'USDA'], ['BEDCA	', 'BEDCA']] as const) {
      const { index, errors } = table(food({ source: { database, reference: '12345' } }));
      expect(errors).toEqual([]);
      expect(index.get('salmon-crudo')?.source).toEqual({ database: expected, reference: '12345' });
    }
  });

  it('a blank database is not valid, nor one that is only BEDCA in other capitals', () => {
    for (const database of ['   ', ' bedca ']) {
      const { errors } = table(food({ source: { database, reference: '1' } }));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({ field: 'source.database' });
    }
  });

  it('a database other than BEDCA or USDA is not valid', () => {
    const { errors } = table(food({ source: { database: 'Mercadona', reference: '1' } }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ field: 'source.database', fieldLabel: 'base de la fuente' });
    expect(errors[0]!.message).toBe('debe ser "BEDCA" o "USDA"');
  });

  it('an empty or blank reference is not valid', () => {
    for (const reference of ['', '   ']) {
      const { errors } = table(food({ source: { database: 'BEDCA', reference } }));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({ field: 'source.reference', message: 'es obligatoria y no puede estar vacía' });
    }
  });

  it('a numeric reference is an error that asks for quotes', () => {
    const { errors } = table(food({ source: { database: 'BEDCA', reference: 1234 } }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      field: 'source.reference',
      fieldLabel: 'referencia de la fuente',
      message: 'debe ser un texto; escríbelo entre comillas',
    });
  });

  it('a negative value is not valid', () => {
    const { errors } = table(food({ fat: -1 }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ field: 'fat', fieldLabel: 'grasas', message: 'debe ser un número mayor o igual que 0' });
  });

  it('a negative alcohol is not valid', () => {
    const { errors } = table(food({ alcohol: -0.5 }));
    expect(fields(errors)).toEqual(['alcohol']);
  });

  it('a food without kcal is not valid', () => {
    const { errors } = table(without('kcal'));
    expect(errors).toEqual([
      { foodLabel: 'alimento "salmon-crudo"', field: 'kcal', fieldLabel: 'kcal', message: 'es obligatorio' },
    ]);
  });

  it('a value written as text is not valid', () => {
    const { errors } = table(food({ protein: '20' }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ field: 'protein', fieldLabel: 'proteínas', message: 'debe ser un número mayor o igual que 0' });
  });

  it('a missing or blank name is not valid', () => {
    expect(table(without('name')).errors[0]).toMatchObject({ field: 'name', fieldLabel: 'nombre' });
    expect(table(food({ name: '   ' })).errors[0]).toMatchObject({ field: 'name', fieldLabel: 'nombre' });
  });

  it('every failing field of a food is reported at once', () => {
    const { errors } = table(food({ name: '', kcal: -1, carbs: 'x', source: { database: 'X', reference: '' } }));
    expect(fields(errors).sort()).toEqual(['carbs', 'kcal', 'name', 'source.database', 'source.reference'].sort());
  });

  it('an entry that is not a set of fields is not valid and is named by its position', () => {
    const { errors } = table(food(), 'arroz');
    expect(errors).toEqual([
      {
        foodLabel: 'alimento n.º 2 de la tabla',
        field: '',
        fieldLabel: 'alimento',
        message: 'debe ser un alimento con identificador, nombre, fuente y valores por 100 g',
      },
    ]);
  });
});

describe('validateFoodTable: identifier (RF-1, RF-3, RF-4)', () => {
  it.each(['Salmon-crudo', 'salmón-crudo', 'piña', 'salmon crudo', 'salmon_crudo'])(
    'the id "%s" is not valid',
    (id) => {
      const { errors, index } = table(food({ id }));
      expect(errors).toEqual([
        {
          foodLabel: `alimento "${id}"`,
          field: 'id',
          fieldLabel: 'identificador',
          message: 'solo admite letras minúsculas sin tilde, números y guiones',
        },
      ]);
      expect(index.size).toBe(0);
    },
  );

  it('a numeric id is not valid', () => {
    const { errors } = table(food({ id: 123 }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ foodLabel: 'alimento n.º 1 de la tabla', field: 'id' });
  });

  it('a food without id is named by its position (RF-3)', () => {
    const { errors } = table(food({ id: 'a' }), food({ id: 'b' }), food({ id: 'c' }), without('id'));
    expect(errors).toEqual([
      { foodLabel: 'alimento n.º 4 de la tabla', field: 'id', fieldLabel: 'identificador', message: 'es obligatorio' },
    ]);
  });

  it('a blank id counts as missing', () => {
    const { errors } = table(food({ id: '   ' }));
    expect(errors).toEqual([
      { foodLabel: 'alimento n.º 1 de la tabla', field: 'id', fieldLabel: 'identificador', message: 'es obligatorio' },
    ]);
  });

  it('a repeated id gives an error for each food with the positions (RF-4)', () => {
    const { errors, index } = table(food(), food({ id: 'otro' }), food({ name: 'Otro salmón' }));
    const message = 'el identificador "salmon-crudo" se repite (alimentos n.º 1, 3)';
    expect(errors).toEqual([
      { foodLabel: 'alimento "salmon-crudo"', field: 'id', fieldLabel: 'identificador', message },
      { foodLabel: 'alimento "salmon-crudo"', field: 'id', fieldLabel: 'identificador', message },
    ]);
    // Only the first one is indexed.
    expect(index.get('salmon-crudo')?.name).toBe('Salmón, crudo');
  });

  it('" salmon-crudo " is trimmed and clashes with "salmon-crudo"', () => {
    const { errors } = table(food(), food({ id: ' salmon-crudo ' }));
    expect(errors).toHaveLength(2);
    expect(errors.every((error) => error.message === 'el identificador "salmon-crudo" se repite (alimentos n.º 1, 2)')).toBe(true);
  });

  it('a malformed and repeated id gives both errors', () => {
    const { errors } = table(food({ id: 'Salmón crudo' }), food({ id: 'otro' }), food({ id: ' Salmón crudo' }));
    const formatErrors = errors.filter((error) => error.message.startsWith('solo admite'));
    const repeatedErrors = errors.filter((error) => error.message.includes('se repite'));
    expect(formatErrors).toHaveLength(2);
    expect(repeatedErrors).toHaveLength(2);
    expect(repeatedErrors[0]!.message).toBe('el identificador "Salmón crudo" se repite (alimentos n.º 1, 3)');
    expect(errors.every((error) => error.foodLabel === 'alimento "Salmón crudo"')).toBe(true);
  });

  it('an invalid food is not indexed for calculation but its id is kept for linking', () => {
    const { index, linkIndex } = table(food({ kcal: -1 }), food({ id: 'Mal Id' }));
    expect(index.size).toBe(0);
    expect(linkIndex.has('salmon-crudo')).toBe(true);
    expect(linkIndex.has('Mal Id')).toBe(true);
  });
});

describe('validateFoodTable: unknown keys (RF-2)', () => {
  it('an unknown key is reported with the food and the key', () => {
    const { errors, index } = table(food({ fiber: 3 }));
    expect(errors).toEqual([
      { foodLabel: 'alimento "salmon-crudo"', field: 'fiber', fieldLabel: 'fiber', message: 'clave desconocida "fiber"' },
    ]);
    expect(index.size).toBe(0);
  });

  it('a misspelled key and the missing right one give both errors', () => {
    const { protein, ...rest } = food();
    const { errors } = table({ ...rest, protien: protein });
    expect(errors.map((error) => error.message).sort()).toEqual(['clave desconocida "protien"', 'es obligatorio'].sort());
    expect(fields(errors).sort()).toEqual(['protein', 'protien']);
  });

  it('an unknown key inside source is reported with its path', () => {
    const { errors } = table(food({ source: { database: 'BEDCA', reference: '1', url: 'x' } }));
    expect(errors).toEqual([
      {
        foodLabel: 'alimento "salmon-crudo"',
        field: 'source.url',
        fieldLabel: 'source.url',
        message: 'clave desconocida "url"',
      },
    ]);
  });

  it('a food without id and with an unknown key is named by its position', () => {
    const { id: _id, ...rest } = food();
    const { errors } = table({ ...rest, idd: 'salmon-crudo' });
    expect(errors).toHaveLength(2);
    expect(errors.every((error) => error.foodLabel === 'alimento n.º 1 de la tabla')).toBe(true);
    expect(errors.map((error) => error.message).sort()).toEqual(['clave desconocida "idd"', 'es obligatorio'].sort());
  });
});

describe('validateFoodTable: coherence (RF-2)', () => {
  it('macros adding up to more than 100 g per 100 g are not valid', () => {
    const { errors } = table(food({ kcal: 590, protein: 30, carbs: 50, fat: 30 }));
    expect(errors).toEqual([
      {
        foodLabel: 'alimento "salmon-crudo"',
        field: '',
        fieldLabel: 'valores por 100 g',
        message: 'proteínas + hidratos + grasas + alcohol suman 110 g, más de 100 g por 100 g',
      },
    ]);
  });

  it('alcohol counts in the sum, and exactly 100 g is valid', () => {
    expect(table(food({ kcal: 900, protein: 0, carbs: 0, fat: 100 })).errors).toEqual([]);
    const over = table(food({ kcal: 900, protein: 0, carbs: 0, fat: 99.9, alcohol: 0.2 })).errors;
    expect(over.map((error) => error.message)).toContain(
      'proteínas + hidratos + grasas + alcohol suman 100,1 g, más de 100 g por 100 g',
    );
  });

  it('adds decimals exactly (0.1 + 0.2 + 99.7 = 100 is valid)', () => {
    expect(table(food({ kcal: 899.8, protein: 0.1, carbs: 0.2, fat: 99.7 })).errors).toEqual([]);
  });

  it('table 50 vs calculated 60: difference equal to the margin (10) is valid', () => {
    expect(table(food({ kcal: 50, protein: 15, carbs: 0, fat: 0 })).errors).toEqual([]);
    expect(table(fatFood(50, 0)).errors.map((error) => error.message)).toEqual([
      'kcal de la tabla 50 y kcal calculadas 0 difieren más del margen (10)',
    ]);
  });

  it('table 50 vs calculated 60,5: difference 10,5 > 10 is not valid and gives both figures', () => {
    const { errors } = table(food({ kcal: 50, protein: 15.125, carbs: 0, fat: 0 }));
    expect(errors).toEqual([
      {
        foodLabel: 'alimento "salmon-crudo"',
        field: 'kcal',
        fieldLabel: 'kcal',
        message: 'kcal de la tabla 50 y kcal calculadas 60,5 difieren más del margen (10)',
      },
    ]);
  });

  it('table 400 vs calculated 440: difference equal to 10 % is valid; 441 is not', () => {
    // 4·20 + 9·40 = 440
    expect(table(food({ kcal: 400, protein: 20, carbs: 0, fat: 40 })).errors).toEqual([]);
    // 4·20,25 + 9·40 = 441
    expect(table(food({ kcal: 400, protein: 20.25, carbs: 0, fat: 40 })).errors).toEqual([
      {
        foodLabel: 'alimento "salmon-crudo"',
        field: 'kcal',
        fieldLabel: 'kcal',
        message: 'kcal de la tabla 400 y kcal calculadas 441 difieren más del margen (40)',
      },
    ]);
  });

  it('applies the margin both ways: 400 vs 441 and 400 vs 359 are not valid', () => {
    const above = table(food({ kcal: 400, protein: 0, carbs: 0, fat: 49 }));
    expect(above.errors.map((error) => error.message)).toEqual([
      'kcal de la tabla 400 y kcal calculadas 441 difieren más del margen (40)',
    ]);
    const atLimit = table(food({ kcal: 400, protein: 10, carbs: 100, fat: 0 }));
    expect(atLimit.errors.map((error) => error.message)).toEqual([
      'proteínas + hidratos + grasas + alcohol suman 110 g, más de 100 g por 100 g',
    ]);
    const below = table(food({ kcal: 400, protein: 89.75, carbs: 0, fat: 0 }));
    expect(below.errors.map((error) => error.message)).toEqual([
      'kcal de la tabla 400 y kcal calculadas 359 difieren más del margen (40)',
    ]);
  });

  it('alcohol counts 7 kcal per gram in the check', () => {
    expect(table(food({ id: 'vino', kcal: 70, protein: 0, carbs: 0, fat: 0, alcohol: 10 })).errors).toEqual([]);
    expect(
      table(food({ id: 'vino', kcal: 0, protein: 0, carbs: 0, fat: 0, alcohol: 10 })).errors.map((e) => e.message),
    ).toEqual(['kcal de la tabla 0 y kcal calculadas 70 difieren más del margen (10)']);
  });

  it('skips the coherence checks when a value is not valid', () => {
    const { errors } = table(food({ kcal: 5000, protein: 'x' }));
    expect(fields(errors)).toEqual(['protein']);
  });
});

describe('validateFoodTable: the table itself (RF-5, RF-6, RF-7)', () => {
  it('a table that does not exist has no errors and no foods', () => {
    const result = validateFoodTable(undefined, { exists: false });
    expect(result.errors).toEqual([]);
    expect(result.index.size).toBe(0);
    // Not even its content is read.
    expect(validateFoodTable('basura', { exists: false }).errors).toEqual([]);
  });

  it('an empty list, or an empty file (undefined / null), is an empty table', () => {
    for (const raw of [[], undefined, null]) {
      const result = validateFoodTable(raw, { exists: true });
      expect(result.errors).toEqual([]);
      expect(result.index.size).toBe(0);
    }
  });

  it.each([[{ id: 'salmon-crudo' }], ['texto'], [42]])('content that is not a list is an error: %j', (raw) => {
    expect(validateFoodTable(raw, { exists: true }).errors).toEqual([
      {
        foodLabel: 'tabla nutricional',
        field: '',
        fieldLabel: 'tabla nutricional',
        message: 'debe ser una lista de alimentos',
      },
    ]);
  });

  it('checks every food of the table and reports every error at once', () => {
    const { errors, index } = table(food({ kcal: -1 }), food({ id: 'b', fiber: 1 }), food({ id: 'c' }), without('id'));
    expect(errors.map((error) => error.foodLabel)).toEqual([
      'alimento "salmon-crudo"',
      'alimento "b"',
      'alimento n.º 4 de la tabla',
    ]);
    expect([...index.keys()]).toEqual(['c']);
  });
});

describe('foodSchema', () => {
  it('parses a valid food into the typed output', () => {
    const result = foodSchema.safeParse(food());
    expect(result.success).toBe(true);
  });
});

describe('resolveFoodRef (RF-9, RF-10)', () => {
  const { index } = table(food(), food({ id: '123' }));

  it('undefined, null, "" and "   " mean no food given', () => {
    for (const value of [undefined, null, '', '   ']) {
      expect(resolveFoodRef(value, index)).toEqual({ kind: 'none' });
    }
  });

  it('finds a food by its trimmed id', () => {
    const ref = resolveFoodRef(' salmon-crudo ', index);
    expect(ref.kind).toBe('found');
    expect(ref.kind === 'found' && ref.food.name).toBe('Salmón, crudo');
  });

  it('compares exactly: uppercase is not found', () => {
    expect(resolveFoodRef('Salmon-crudo', index)).toEqual({ kind: 'notFound', shown: 'Salmon-crudo' });
  });

  it('shows the trimmed text of a missing id', () => {
    expect(resolveFoodRef('  atun  ', index)).toEqual({ kind: 'notFound', shown: 'atun' });
  });

  it('a number is never looked up, even if a text id matches it', () => {
    expect(resolveFoodRef(123, index)).toEqual({ kind: 'notFound', shown: '123' });
  });

  it('a list, an object or a boolean is given but not found', () => {
    expect(resolveFoodRef(['salmon-crudo'], index)).toEqual({ kind: 'notFound', shown: '["salmon-crudo"]' });
    expect(resolveFoodRef({ id: 'x' }, index)).toEqual({ kind: 'notFound', shown: '{"id":"x"}' });
    expect(resolveFoodRef(true, index)).toEqual({ kind: 'notFound', shown: 'true' });
    expect(resolveFoodRef(false, index)).toEqual({ kind: 'notFound', shown: 'false' });
  });

  it('works with the link index of the table too', () => {
    const { linkIndex } = table(food({ kcal: -1 }));
    expect(resolveFoodRef('salmon-crudo', linkIndex).kind).toBe('found');
  });
});
