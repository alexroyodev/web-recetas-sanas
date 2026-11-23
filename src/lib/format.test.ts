import { describe, expect, it } from 'vitest';
import { formatGrams, formatIngredientLine } from './format';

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
