import { describe, expect, it } from 'vitest';
import { div, fromNumber } from './exact';
import {
  SERVINGS_MAX,
  SERVINGS_MIN,
  SERVINGS_PARAM,
  buildServingsUrl,
  clampServings,
  formatScaledGrams,
  formatServingsLabel,
  formatTotalMacrosHeading,
  parseServingsParam,
  scaleGramsExact,
  scaleMacrosTotal,
} from './servings';

describe('servings constants', () => {
  it('defines range 1..12 and query param name "raciones"', () => {
    expect(SERVINGS_MIN).toBe(1);
    expect(SERVINGS_MAX).toBe(12);
    expect(SERVINGS_PARAM).toBe('raciones');
  });
});

describe('clampServings', () => {
  it('keeps integers inside [1..12] unchanged', () => {
    expect(clampServings(1)).toBe(1);
    expect(clampServings(4)).toBe(4);
    expect(clampServings(12)).toBe(12);
  });

  it('clamps values below 1 to 1', () => {
    expect(clampServings(0)).toBe(1);
    expect(clampServings(-5)).toBe(1);
  });

  it('clamps values above 12 to 12', () => {
    expect(clampServings(13)).toBe(12);
    expect(clampServings(99)).toBe(12);
  });

  it('rounds non-integers and handles non-finite numbers safely', () => {
    expect(clampServings(3.6)).toBe(4);
    expect(clampServings(Number.NaN)).toBe(1);
    expect(clampServings(Number.POSITIVE_INFINITY)).toBe(12);
    expect(clampServings(Number.NEGATIVE_INFINITY)).toBe(1);
  });
});

describe('parseServingsParam', () => {
  it('returns valid integer values in [1..12]', () => {
    expect(parseServingsParam(new URLSearchParams('?raciones=1'), 2)).toBe(1);
    expect(parseServingsParam(new URLSearchParams('?raciones=4'), 2)).toBe(4);
    expect(parseServingsParam(new URLSearchParams('?raciones=12'), 2)).toBe(12);
    expect(parseServingsParam('?raciones=6', 2)).toBe(6);
  });

  it('falls back to baseServings when param is missing', () => {
    expect(parseServingsParam(new URLSearchParams(''), 3)).toBe(3);
    expect(parseServingsParam(new URLSearchParams('?otro=5'), 3)).toBe(3);
  });

  it('falls back to baseServings on invalid values', () => {
    for (const raw of ['0', '13', '2.5', '-1', 'abc', '', ' 4', '4 ', '+4']) {
      expect(parseServingsParam(new URLSearchParams({ raciones: raw }), 2)).toBe(2);
    }
  });
});

describe('buildServingsUrl', () => {
  it('adds ?raciones=N when selectedServings differs from baseServings', () => {
    expect(buildServingsUrl('https://ejemplo.test/platos/tortilla', 4, 2)).toBe(
      'https://ejemplo.test/platos/tortilla?raciones=4',
    );
    expect(buildServingsUrl('/platos/tortilla', 4, 2)).toBe('/platos/tortilla?raciones=4');
  });

  it('removes raciones when selectedServings equals baseServings', () => {
    expect(buildServingsUrl('https://ejemplo.test/platos/tortilla?raciones=4', 2, 2)).toBe(
      'https://ejemplo.test/platos/tortilla',
    );
    expect(buildServingsUrl('/platos/tortilla?raciones=4', 2, 2)).toBe('/platos/tortilla');
  });

  it('preserves other query params and #hash', () => {
    expect(buildServingsUrl('https://ejemplo.test/platos/tortilla?vista=simple#ingredientes', 4, 2)).toBe(
      'https://ejemplo.test/platos/tortilla?vista=simple&raciones=4#ingredientes',
    );
    expect(buildServingsUrl('https://ejemplo.test/platos/tortilla?vista=simple&raciones=4#ingredientes', 2, 2)).toBe(
      'https://ejemplo.test/platos/tortilla?vista=simple#ingredientes',
    );
    expect(buildServingsUrl('/platos/tortilla?a=1&raciones=3#pasos', 5, 2)).toBe('/platos/tortilla?a=1&raciones=5#pasos');
    expect(buildServingsUrl('/platos/tortilla?a=1&raciones=3#pasos', 2, 2)).toBe('/platos/tortilla?a=1#pasos');
  });
});

describe('scaleGramsExact and formatScaledGrams', () => {
  it('scales exact integers without decimals (150 g: 2 -> 3 = "225 g")', () => {
    expect(scaleGramsExact(150, 2, 3)).toEqual({ num: 225n, den: 1n });
    expect(formatScaledGrams(150, 2, 3)).toBe('225 g');
  });

  it('formats repeating fractions to 1 decimal with Spanish comma (100 g: 3 -> 1 = "33,3 g")', () => {
    expect(scaleGramsExact(100, 3, 1)).toEqual({ num: 100n, den: 3n });
    expect(formatScaledGrams(100, 3, 1)).toBe('33,3 g');
  });

  it('avoids cumulative rounding drift on round-trip (3 -> 1 -> 3 returns "100 g")', () => {
    expect(formatScaledGrams(100, 3, 1)).toBe('33,3 g');
    expect(formatScaledGrams(100, 3, 3)).toBe('100 g');
  });

  it('handles exact decimals cleanly (12.5 g: 1 -> 2 = "25 g")', () => {
    expect(scaleGramsExact(12.5, 1, 2)).toEqual({ num: 25n, den: 1n });
    expect(formatScaledGrams(12.5, 1, 2)).toBe('25 g');
  });

  it('rounds half up to 1 decimal without trailing ",0"', () => {
    expect(formatScaledGrams(100, 3, 2)).toBe('66,7 g');
    expect(formatScaledGrams(7.25, 1, 1)).toBe('7,3 g');
  });
});

describe('scaleMacrosTotal', () => {
  it('multiplies exact per-serving values before rounding (350.4 * 2 -> "701" kcal)', () => {
    const perServing = {
      kcal: fromNumber(350.4),
      protein: fromNumber(22.45),
      carbs: div(fromNumber(100), fromNumber(3)),
      fat: fromNumber(10),
    };

    expect(scaleMacrosTotal(perServing, 2)).toEqual({
      kcal: '701',
      protein: '44,9 g',
      carbs: '66,7 g',
      fat: '20 g',
    });
  });

  it('drops ",0" when scaled grams are exact integers', () => {
    const perServing = {
      kcal: fromNumber(200),
      protein: fromNumber(12.5),
      carbs: div(fromNumber(10), fromNumber(3)),
      fat: fromNumber(4.5),
    };

    expect(scaleMacrosTotal(perServing, 3)).toEqual({
      kcal: '600',
      protein: '37,5 g',
      carbs: '10 g',
      fat: '13,5 g',
    });
  });
});

describe('formatServingsLabel and formatTotalMacrosHeading', () => {
  it('uses singular for 1 serving and plural otherwise', () => {
    expect(formatServingsLabel(1)).toBe('Para 1 ración');
    expect(formatServingsLabel(2)).toBe('Para 2 raciones');
    expect(formatServingsLabel(12)).toBe('Para 12 raciones');
  });

  it('formats total macros heading with singular/plural', () => {
    expect(formatTotalMacrosHeading(1)).toBe('Total para 1 ración');
    expect(formatTotalMacrosHeading(2)).toBe('Total para 2 raciones');
    expect(formatTotalMacrosHeading(6)).toBe('Total para 6 raciones');
  });
});
