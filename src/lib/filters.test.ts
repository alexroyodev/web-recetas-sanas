import { describe, expect, it } from 'vitest';
import { fromNumber, serializeExact } from './exact';
import {
  EMPTY_FILTER_STATE,
  SORT_LABELS,
  SORT_OPTIONS,
  collectSelectableIngredients,
  filterDishIds,
  formatResultCount,
  hasActiveFilters,
  matchesFilters,
  normalizeSearchText,
  parseFilterParams,
  serializeFilterParams,
  sortDishIds,
  type FilterState,
  type FilterableDish,
  type SerializedPer100g,
  type SortOption,
} from './filters';
import { DISH_TAGS } from './tags';

function per100g(kcal: number, protein: number, carbs: number, fat: number): SerializedPer100g {
  return {
    kcal: serializeExact(fromNumber(kcal)),
    protein: serializeExact(fromNumber(protein)),
    carbs: serializeExact(fromNumber(carbs)),
    fat: serializeExact(fromNumber(fat)),
  };
}

const DISH_POKE: FilterableDish = {
  id: 'poke-de-salmon',
  searchText: normalizeSearchText('Poke de salmón · Bowl fresco con arroz y aguacate · Poké House'),
  tags: ['bowls', 'asiatica'],
  ingredientIds: ['salmon-crudo', 'arroz-blanco', 'aguacate'],
  per100g: per100g(150, 14.5, 16.2, 3.8),
};

const DISH_BURGER: FilterableDish = {
  id: 'hamburguesa-de-ternera',
  searchText: normalizeSearchText('Hamburguesa de ternera · Clásica a la plancha · Five Guys'),
  tags: ['hamburguesas', 'comida-rapida'],
  ingredientIds: ['ternera-picada', 'pan-brioche', 'huevo'],
  per100g: per100g(210.5, 18, 20, 7.5),
};

const DISH_POLLO: FilterableDish = {
  id: 'pollo-teriyaki',
  searchText: normalizeSearchText('Pollo teriyaki · Salteado ligero con arroz · Wok Express'),
  tags: ['asiatica'],
  ingredientIds: ['pechuga-pollo', 'arroz-blanco', 'huevo'],
  per100g: per100g(150.04, 22, 12, 0),
};

const DISH_WITHOUT_PER100G: FilterableDish = {
  id: 'infusion-especiada',
  searchText: normalizeSearchText('Infusión especiada · Solo ingredientes al gusto'),
  tags: ['navidenas'],
  ingredientIds: ['canela'],
};

const ALL_DISHES: FilterableDish[] = [DISH_POKE, DISH_BURGER, DISH_POLLO, DISH_WITHOUT_PER100G];

function state(overrides: Partial<FilterState> = {}): FilterState {
  return { ...EMPTY_FILTER_STATE, ...overrides };
}

describe('normalizeSearchText', () => {
  it('strips Spanish accents/diacritics and lowercases text', () => {
    expect(normalizeSearchText('Salmón')).toBe('salmon');
    expect(normalizeSearchText('SALMÓN')).toBe('salmon');
    expect(normalizeSearchText('Navideñas ÁÉÍÓÚ Ü')).toBe('navidenas aeiou u');
  });

  it('trims and collapses internal whitespace, turning blank text into empty string', () => {
    expect(normalizeSearchText('   ')).toBe('');
    expect(normalizeSearchText('\t\n  ')).toBe('');
    expect(normalizeSearchText('  Poke   de\t salmón  ')).toBe('poke de salmon');
  });
});

describe('collectSelectableIngredients', () => {
  it('collects unique food IDs present in dishes, mapped to labels and sorted in Spanish', () => {
    const foods = new Map([
      ['arroz-blanco', { name: 'Arroz blanco' }],
      ['aguacate', { name: 'Águila marina' }],
      ['noquis', { name: 'Ñoquis de patata' }],
      ['naranja', { name: 'Naranja' }],
      ['zanahoria', { name: 'Zanahoria' }],
      ['no-usado', { name: 'Aceite de oliva' }],
    ]);

    const dishes = [
      { ingredientIds: ['zanahoria', 'noquis', 'arroz-blanco'] },
      { ingredientIds: ['arroz-blanco', 'naranja', 'aguacate', 'desconocido'] },
    ];

    expect(collectSelectableIngredients(dishes, foods)).toEqual([
      { id: 'aguacate', label: 'Águila marina' },
      { id: 'arroz-blanco', label: 'Arroz blanco' },
      { id: 'naranja', label: 'Naranja' },
      { id: 'noquis', label: 'Ñoquis de patata' },
      { id: 'zanahoria', label: 'Zanahoria' },
    ]);
  });

  it('also supports dishes exposing ingredientFoodIds', () => {
    const foods = new Map([
      ['salmon-crudo', { name: 'Salmón crudo' }],
      ['arroz-blanco', { name: 'Arroz blanco' }],
    ]);

    const dishes = [{ ingredientFoodIds: ['salmon-crudo', 'arroz-blanco', 'salmon-crudo'] }];

    expect(collectSelectableIngredients(dishes, foods)).toEqual([
      { id: 'arroz-blanco', label: 'Arroz blanco' },
      { id: 'salmon-crudo', label: 'Salmón crudo' },
    ]);
  });

  it('returns an empty list for 0 dishes', () => {
    const foods = new Map([['arroz-blanco', { name: 'Arroz blanco' }]]);
    expect(collectSelectableIngredients([], foods)).toEqual([]);
  });
});

describe('matchesFilters & filterDishIds', () => {
  it('matches all dishes when filter state is empty', () => {
    expect(filterDishIds(ALL_DISHES, EMPTY_FILTER_STATE)).toEqual([
      'poke-de-salmon',
      'hamburguesa-de-ternera',
      'pollo-teriyaki',
      'infusion-especiada',
    ]);
  });

  describe('text search (RF-8)', () => {
    it('matches name, description, and restaurant case- and accent-insensitively', () => {
      expect(filterDishIds(ALL_DISHES, state({ query: 'salmon' }))).toEqual(['poke-de-salmon']);
      expect(filterDishIds(ALL_DISHES, state({ query: 'SALMÓN' }))).toEqual(['poke-de-salmon']);
      expect(filterDishIds(ALL_DISHES, state({ query: 'clasica' }))).toEqual(['hamburguesa-de-ternera']);
      expect(filterDishIds(ALL_DISHES, state({ query: 'poke house' }))).toEqual(['poke-de-salmon']);
      expect(filterDishIds(ALL_DISHES, state({ query: 'Wok Express' }))).toEqual(['pollo-teriyaki']);
    });

    it('treats whitespace-only query as no text filter', () => {
      expect(filterDishIds(ALL_DISHES, state({ query: '   ' }))).toEqual([
        'poke-de-salmon',
        'hamburguesa-de-ternera',
        'pollo-teriyaki',
        'infusion-especiada',
      ]);
    });
  });

  describe('tags filter (OR, RF-9)', () => {
    it('matches dishes having at least one selected tag', () => {
      expect(filterDishIds(ALL_DISHES, state({ tags: ['asiatica'] }))).toEqual([
        'poke-de-salmon',
        'pollo-teriyaki',
      ]);
      expect(filterDishIds(ALL_DISHES, state({ tags: ['bowls', 'hamburguesas'] }))).toEqual([
        'poke-de-salmon',
        'hamburguesa-de-ternera',
      ]);
      expect(filterDishIds(ALL_DISHES, state({ tags: ['postres'] }))).toEqual([]);
    });
  });

  describe('include ingredients filter (OR, RF-10)', () => {
    it('matches dishes containing at least one included ingredient', () => {
      expect(filterDishIds(ALL_DISHES, state({ includeIngredients: ['aguacate'] }))).toEqual([
        'poke-de-salmon',
      ]);
      expect(
        filterDishIds(ALL_DISHES, state({ includeIngredients: ['aguacate', 'pan-brioche'] })),
      ).toEqual(['poke-de-salmon', 'hamburguesa-de-ternera']);
    });
  });

  describe('exclude ingredients filter (NONE, RF-11, RF-14)', () => {
    it('hides any dish containing any excluded ingredient', () => {
      expect(filterDishIds(ALL_DISHES, state({ excludeIngredients: ['huevo'] }))).toEqual([
        'poke-de-salmon',
        'infusion-especiada',
      ]);
      expect(
        filterDishIds(ALL_DISHES, state({ excludeIngredients: ['huevo', 'arroz-blanco'] })),
      ).toEqual(['infusion-especiada']);
    });

    it('exclusion wins when the same ingredient is in both include and exclude (RF-14)', () => {
      expect(
        filterDishIds(
          ALL_DISHES,
          state({ includeIngredients: ['huevo'], excludeIngredients: ['huevo'] }),
        ),
      ).toEqual([]);

      expect(
        filterDishIds(
          ALL_DISHES,
          state({ includeIngredients: ['huevo', 'aguacate'], excludeIngredients: ['huevo'] }),
        ),
      ).toEqual(['poke-de-salmon']);
    });
  });

  describe('nutritional limits per 100 g (AND, exact BigInt, RF-12)', () => {
    it('enforces exact boundary: 150.0 passes maxKcal=150, while 150.04 fails maxKcal=150', () => {
      expect(matchesFilters(DISH_POKE, state({ maxKcal: 150 }))).toBe(true);
      expect(matchesFilters(DISH_POLLO, state({ maxKcal: 150 }))).toBe(false);
      expect(matchesFilters(DISH_POLLO, state({ maxKcal: 150.04 }))).toBe(true);
    });

    it('supports minProtein (>=), maxCarbs (<=), and maxFat (<=) with exact boundaries', () => {
      expect(filterDishIds(ALL_DISHES, state({ minProtein: 18 }))).toEqual([
        'hamburguesa-de-ternera',
        'pollo-teriyaki',
      ]);
      expect(filterDishIds(ALL_DISHES, state({ maxCarbs: 16.2 }))).toEqual([
        'poke-de-salmon',
        'pollo-teriyaki',
      ]);
      expect(filterDishIds(ALL_DISHES, state({ maxFat: 3.8 }))).toEqual([
        'poke-de-salmon',
        'pollo-teriyaki',
      ]);
    });

    it('handles limit 0 strictly: maxFat=0 only matches dishes with 0 fat per 100 g', () => {
      expect(filterDishIds(ALL_DISHES, state({ maxFat: 0 }))).toEqual(['pollo-teriyaki']);
    });

    it('combines multiple nutritional limits with AND', () => {
      expect(
        filterDishIds(ALL_DISHES, state({ maxKcal: 200, minProtein: 14, maxCarbs: 15, maxFat: 1 })),
      ).toEqual(['pollo-teriyaki']);
    });

    it('shows dishes without per100g when no nutrition limit is active, and hides them when any limit is active', () => {
      expect(matchesFilters(DISH_WITHOUT_PER100G, EMPTY_FILTER_STATE)).toBe(true);
      expect(matchesFilters(DISH_WITHOUT_PER100G, state({ tags: ['navidenas'] }))).toBe(true);
      expect(matchesFilters(DISH_WITHOUT_PER100G, state({ maxKcal: 500 }))).toBe(false);
      expect(matchesFilters(DISH_WITHOUT_PER100G, state({ minProtein: 0 }))).toBe(false);
      expect(matchesFilters(DISH_WITHOUT_PER100G, state({ maxCarbs: 100 }))).toBe(false);
      expect(matchesFilters(DISH_WITHOUT_PER100G, state({ maxFat: 100 }))).toBe(false);
    });
  });

  describe('cross-group AND combination (RF-13)', () => {
    it('requires a dish to satisfy every active filter group simultaneously', () => {
      const combined = state({
        query: 'arroz',
        tags: ['asiatica'],
        includeIngredients: ['arroz-blanco'],
        excludeIngredients: ['huevo'],
        maxKcal: 150,
        minProtein: 14,
      });
      expect(filterDishIds(ALL_DISHES, combined)).toEqual(['poke-de-salmon']);
    });
  });
});

describe('hasActiveFilters', () => {
  it('returns false for empty state, whitespace-only query, and non-default sort alone', () => {
    expect(hasActiveFilters(EMPTY_FILTER_STATE)).toBe(false);
    expect(hasActiveFilters(state({ query: '   ' }))).toBe(false);
    expect(hasActiveFilters(state({ sort: 'kcal-asc' }))).toBe(false);
    expect(hasActiveFilters(state({ sort: 'protein-desc' }))).toBe(false);
    expect(hasActiveFilters(state({ sort: 'time-asc' }))).toBe(false);
  });

  it('returns true when any filter group is active, including numeric limit 0', () => {
    expect(hasActiveFilters(state({ query: 'poke' }))).toBe(true);
    expect(hasActiveFilters(state({ tags: ['bowls'] }))).toBe(true);
    expect(hasActiveFilters(state({ includeIngredients: ['arroz-blanco'] }))).toBe(true);
    expect(hasActiveFilters(state({ excludeIngredients: ['huevo'] }))).toBe(true);
    expect(hasActiveFilters(state({ maxKcal: 0 }))).toBe(true);
    expect(hasActiveFilters(state({ minProtein: 0 }))).toBe(true);
    expect(hasActiveFilters(state({ maxCarbs: 0 }))).toBe(true);
    expect(hasActiveFilters(state({ maxFat: 0 }))).toBe(true);
  });
});

describe('SORT_OPTIONS, SORT_LABELS & sortDishIds (spec 008: RF-1, RF-2)', () => {
  it('exposes the 4 sort options and their Spanish labels', () => {
    expect(SORT_OPTIONS).toEqual(['az', 'kcal-asc', 'protein-desc', 'time-asc']);
    expect(SORT_LABELS).toEqual({
      az: 'Nombre (A–Z)',
      'kcal-asc': 'Menos kcal / 100 g',
      'protein-desc': 'Más proteína / 100 g',
      'time-asc': 'Más rápidos',
    });
  });

  const SORT_DISHES: FilterableDish[] = [
    {
      id: 'poke-de-salmon',
      name: 'Poke de salmón',
      searchText: 'poke de salmon',
      tags: ['bowls'],
      ingredientIds: [],
      per100g: per100g(150, 14.5, 16.2, 3.8),
      totalMinutes: 20,
    },
    {
      id: 'pollo-teriyaki',
      name: 'Pollo teriyaki',
      searchText: 'pollo teriyaki',
      tags: ['asiatica'],
      ingredientIds: [],
      per100g: per100g(150.04, 22, 12, 0),
      totalMinutes: 20,
    },
    {
      id: 'ensalada-cesar',
      name: 'Ensalada César',
      searchText: 'ensalada cesar',
      tags: ['bowls'],
      ingredientIds: [],
      per100g: per100g(150, 22, 8, 5),
      totalMinutes: 10,
    },
    {
      id: 'arroz-con-leche',
      name: 'Árbol de especias',
      searchText: 'arbol de especias',
      tags: ['postres'],
      ingredientIds: [],
      per100g: per100g(210.5, 18, 20, 7.5),
    },
    {
      id: 'infusion-especiada',
      name: 'Infusión especiada',
      searchText: 'infusion especiada',
      tags: ['navidenas'],
      ingredientIds: [],
    },
    {
      id: 'noquis-caseros',
      name: 'Ñoquis caseros',
      searchText: 'noquis caseros',
      tags: ['italiana'],
      ingredientIds: [],
      totalMinutes: 35,
    },
  ];

  it('sorts by Spanish alphabetical name (az) without mutating input', () => {
    const snapshot = SORT_DISHES.map((d) => d.id);
    expect(sortDishIds(SORT_DISHES, 'az')).toEqual([
      'arroz-con-leche',
      'ensalada-cesar',
      'infusion-especiada',
      'noquis-caseros',
      'poke-de-salmon',
      'pollo-teriyaki',
    ]);
    expect(SORT_DISHES.map((d) => d.id)).toEqual(snapshot);
  });

  it('falls back to id when name is omitted in FilterableDish', () => {
    expect(sortDishIds(ALL_DISHES, 'az')).toEqual([
      'hamburguesa-de-ternera',
      'infusion-especiada',
      'poke-de-salmon',
      'pollo-teriyaki',
    ]);
  });

  it('sorts by exact kcal-asc, breaking ties by Spanish name and placing dishes without per100g last', () => {
    expect(sortDishIds(SORT_DISHES, 'kcal-asc')).toEqual([
      'ensalada-cesar', // 150, tie broken before Poke
      'poke-de-salmon', // 150
      'pollo-teriyaki', // 150.04 (exact comparison > 150)
      'arroz-con-leche', // 210.5
      'infusion-especiada', // no per100g, tie broken before Ñoquis
      'noquis-caseros', // no per100g
    ]);
  });

  it('sorts by exact protein-desc, breaking ties by Spanish name and placing dishes without per100g last', () => {
    expect(sortDishIds(SORT_DISHES, 'protein-desc')).toEqual([
      'ensalada-cesar', // 22, tie broken before Pollo
      'pollo-teriyaki', // 22
      'arroz-con-leche', // 18
      'poke-de-salmon', // 14.5
      'infusion-especiada', // no per100g
      'noquis-caseros', // no per100g
    ]);
  });

  it('sorts by time-asc, breaking ties by Spanish name and placing dishes without totalMinutes last', () => {
    expect(sortDishIds(SORT_DISHES, 'time-asc')).toEqual([
      'ensalada-cesar', // 10 min
      'poke-de-salmon', // 20 min, tie broken before Pollo
      'pollo-teriyaki', // 20 min
      'noquis-caseros', // 35 min
      'arroz-con-leche', // no totalMinutes, tie broken before Infusión
      'infusion-especiada', // no totalMinutes
    ]);
  });
});

describe('serializeFilterParams & parseFilterParams (RF-17, spec 008 RF-3)', () => {
  const validIngredients = ['salmon-crudo', 'arroz-blanco', 'aguacate', 'huevo'];

  it('omits empty params and default sort (az) when state has no active filters', () => {
    expect(serializeFilterParams(EMPTY_FILTER_STATE).toString()).toBe('');
    expect(serializeFilterParams(state({ query: '   ', sort: 'az' })).toString()).toBe('');
  });

  it('serializes using the exact URL keys (including orden) and round-trips cleanly', () => {
    const input = state({
      query: '  salmón  ',
      tags: ['bowls', 'asiatica'],
      includeIngredients: ['salmon-crudo', 'arroz-blanco'],
      excludeIngredients: ['huevo'],
      maxKcal: 150,
      minProtein: 14.5,
      maxCarbs: 20,
      maxFat: 0,
      sort: 'protein-desc',
    });

    const params = serializeFilterParams(input);
    expect(params.get('q')).toBe('salmón');
    expect(params.get('tematica')).toBe('bowls,asiatica');
    expect(params.get('incluir')).toBe('salmon-crudo,arroz-blanco');
    expect(params.get('excluir')).toBe('huevo');
    expect(params.get('maxKcal')).toBe('150');
    expect(params.get('minProteina')).toBe('14.5');
    expect(params.get('maxHidratos')).toBe('20');
    expect(params.get('maxGrasa')).toBe('0');
    expect(params.get('orden')).toBe('protein-desc');

    const restored = parseFilterParams(params, { validTags: DISH_TAGS, validIngredients });
    expect(restored).toEqual({
      query: 'salmón',
      tags: ['bowls', 'asiatica'],
      includeIngredients: ['salmon-crudo', 'arroz-blanco'],
      excludeIngredients: ['huevo'],
      maxKcal: 150,
      minProtein: 14.5,
      maxCarbs: 20,
      maxFat: 0,
      sort: 'protein-desc',
    });
  });

  it('serializes and parses all non-default sort values and falls back to az for invalid orden', () => {
    for (const sort of ['kcal-asc', 'protein-desc', 'time-asc'] as SortOption[]) {
      const params = serializeFilterParams(state({ sort }));
      expect(params.toString()).toBe(`orden=${sort}`);
      const parsed = parseFilterParams(params, { validTags: DISH_TAGS, validIngredients });
      expect(parsed.sort).toBe(sort);
    }

    const invalid = parseFilterParams('?orden=inventado', { validTags: DISH_TAGS, validIngredients });
    expect(invalid.sort).toBe('az');
  });

  it('ignores invalid, negative, non-numeric, and unknown URL params cleanly without throwing', () => {
    const params = new URLSearchParams(
      'tematica=inventada,bowls,bowls&maxKcal=-5&incluir=no-existe,aguacate&excluir=desconocido&minProteina=abc&maxHidratos=&maxGrasa=Infinity&orden=invalid&foo=bar',
    );

    const parsed = parseFilterParams(params, { validTags: DISH_TAGS, validIngredients });
    expect(parsed).toEqual({
      query: '',
      tags: ['bowls'],
      includeIngredients: ['aguacate'],
      excludeIngredients: [],
      sort: 'az',
    });
  });

  it('accepts a raw query string as well as URLSearchParams', () => {
    const parsed = parseFilterParams('?q=pollo&maxGrasa=0&orden=time-asc', {
      validTags: DISH_TAGS,
      validIngredients,
    });
    expect(parsed).toEqual({
      query: 'pollo',
      tags: [],
      includeIngredients: [],
      excludeIngredients: [],
      maxFat: 0,
      sort: 'time-asc',
    });
  });
});

describe('formatResultCount (RF-7)', () => {
  it('formats total count without filters (singular and plural)', () => {
    expect(formatResultCount(3, 3, false)).toBe('3 platos');
    expect(formatResultCount(1, 1, false)).toBe('1 plato');
    expect(formatResultCount(0, 0, false)).toBe('0 platos');
  });

  it('formats filtered count with "Mostrando X de Y platos" (and singular for total=1)', () => {
    expect(formatResultCount(2, 3, true)).toBe('Mostrando 2 de 3 platos');
    expect(formatResultCount(1, 3, true)).toBe('Mostrando 1 de 3 platos');
    expect(formatResultCount(0, 3, true)).toBe('Mostrando 0 de 3 platos');
    expect(formatResultCount(1, 1, true)).toBe('Mostrando 1 de 1 plato');
    expect(formatResultCount(0, 1, true)).toBe('Mostrando 0 de 1 plato');
  });
});
