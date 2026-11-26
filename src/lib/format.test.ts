import { describe, expect, it } from 'vitest';
import { div, fromNumber } from './exact';
import { formatExactDecimal, formatGrams, formatIngredientLine, formatKcal, formatMacroGrams } from './format';

describe('formatGrams (RF-9)', () => {
  it('shows whole grams without decimals', () => {
    expect(formatGrams(60)).toBe('60 g');
    expect(formatGrams(1000)).toBe('1000 g');
  });

  it('uses a decimal comma', () => {
    expect(formatGrams(12.5)).toBe('12,5 g');
  });

  it('rounds half up to one decimal', () => {
    expect(formatGrams(7.25)).toBe('7,3 g');
    expect(formatGrams(0.05)).toBe('0,1 g');
  });

  it('avoids floating-point rounding errors (1.45 is 1.4499… in binary)', () => {
    expect(formatGrams(1.45)).toBe('1,5 g');
    expect(formatGrams(2.675)).toBe('2,7 g');
    expect(formatGrams(1.005)).toBe('1 g');
  });

  it('drops ",0" after rounding', () => {
    expect(formatGrams(2.04)).toBe('2 g');
    expect(formatGrams(9.96)).toBe('10 g');
    expect(formatGrams(99.95)).toBe('100 g');
  });

  it('rounds down below the half', () => {
    expect(formatGrams(7.24)).toBe('7,2 g');
    expect(formatGrams(0.04)).toBe('0 g');
  });

  it('handles values written in exponent notation', () => {
    expect(formatGrams(1e-7)).toBe('0 g');
    expect(formatGrams(5e-7)).toBe('0 g');
  });
});

describe('formatIngredientLine (RF-8)', () => {
  it('shows name and grams', () => {
    expect(formatIngredientLine({ name: 'Huevo', grams: 60 })).toBe('Huevo — 60 g');
  });

  it('shows name, grams and note', () => {
    expect(formatIngredientLine({ name: 'Huevo', grams: 60, note: '1 huevo grande' })).toBe(
      'Huevo — 60 g (1 huevo grande)',
    );
  });

  it('shows "al gusto" without note', () => {
    expect(formatIngredientLine({ name: 'Sal', toTaste: true })).toBe('Sal — al gusto');
  });

  it('shows "al gusto" with note', () => {
    expect(formatIngredientLine({ name: 'Sal', toTaste: true, note: '1 pizca' })).toBe('Sal — al gusto (1 pizca)');
  });

  it('formats decimal grams with RF-9 rules', () => {
    expect(formatIngredientLine({ name: 'Aceite de oliva', grams: 12.5 })).toBe('Aceite de oliva — 12,5 g');
  });
});

describe('formatMacroGrams (RF-20, RF-21)', () => {
  it('rounds the exact value half up to one decimal (22,45 → "22,5 g")', () => {
    expect(formatMacroGrams(fromNumber(22.45))).toBe('22,5 g');
    expect(formatMacroGrams(fromNumber(12.25))).toBe('12,3 g');
  });

  it('drops ",0" (30 → "30 g")', () => {
    expect(formatMacroGrams(fromNumber(30))).toBe('30 g');
    expect(formatMacroGrams(fromNumber(9.96))).toBe('10 g');
  });

  it('shows tiny values as "0 g" (0,04 → "0 g")', () => {
    expect(formatMacroGrams(fromNumber(0.04))).toBe('0 g');
    expect(formatMacroGrams(fromNumber(0))).toBe('0 g');
    expect(formatMacroGrams(fromNumber(1e-7))).toBe('0 g');
  });

  it('rounds values without a finite decimal (100/3 → "33,3 g")', () => {
    expect(formatMacroGrams(div(fromNumber(100), fromNumber(3)))).toBe('33,3 g');
    expect(formatMacroGrams(div(fromNumber(200), fromNumber(3)))).toBe('66,7 g');
  });

  it('gives the same text as formatGrams for written decimals', () => {
    for (const value of [60, 12.5, 7.25, 0.05, 1.45, 2.675, 99.95, 7.24]) {
      expect(formatMacroGrams(fromNumber(value))).toBe(formatGrams(value));
    }
  });
});

describe('formatKcal (RF-20, RF-21)', () => {
  it('rounds half up to an integer without unit', () => {
    expect(formatKcal(fromNumber(411.5))).toBe('412');
    expect(formatKcal(fromNumber(411.49))).toBe('411');
  });

  it('shows values below 0,5 as "0"', () => {
    expect(formatKcal(fromNumber(0.4))).toBe('0');
    expect(formatKcal(fromNumber(0))).toBe('0');
  });

  it('rounds values without a finite decimal (100/3 → "33")', () => {
    expect(formatKcal(div(fromNumber(100), fromNumber(3)))).toBe('33');
  });
});

describe('formatExactDecimal (messages)', () => {
  it('uses a decimal comma and no trailing zeros', () => {
    expect(formatExactDecimal(fromNumber(60.5))).toBe('60,5');
    expect(formatExactDecimal(fromNumber(60))).toBe('60');
    expect(formatExactDecimal(fromNumber(0.25))).toBe('0,25');
  });

  it('rounds half up to at most maxDecimals (2 by default)', () => {
    expect(formatExactDecimal(div(fromNumber(100), fromNumber(3)))).toBe('33,33');
    expect(formatExactDecimal(fromNumber(0.125))).toBe('0,13');
    expect(formatExactDecimal(fromNumber(0.125), 1)).toBe('0,1');
    expect(formatExactDecimal(fromNumber(9.999))).toBe('10');
    expect(formatExactDecimal(fromNumber(7.25), 0)).toBe('7');
  });

  it('keeps the sign of negative values', () => {
    expect(formatExactDecimal(fromNumber(-10.5))).toBe('-10,5');
    expect(formatExactDecimal(fromNumber(-0.001))).toBe('0');
  });

  it('never uses exponent notation', () => {
    expect(formatExactDecimal(fromNumber(1.5e21))).toBe('1500000000000000000000');
    expect(formatExactDecimal(fromNumber(1e-7))).toBe('0');
  });
});
