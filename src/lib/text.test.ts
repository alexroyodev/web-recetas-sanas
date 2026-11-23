import { describe, expect, it } from 'vitest';
import { compareDishNames, nameKey, normalizeText } from './text';

describe('normalizeText (RF-5)', () => {
  it('treats an empty string as absent', () => {
    expect(normalizeText('')).toBeUndefined();
  });

  it('treats a whitespace-only string as absent', () => {
    expect(normalizeText('   ')).toBeUndefined();
    expect(normalizeText(' \t\n ')).toBeUndefined();
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeText(' a ')).toBe('a');
    expect(normalizeText('  Casa Lucio ')).toBe('Casa Lucio');
  });

  it('returns undefined for non-string values', () => {
    expect(normalizeText(undefined)).toBeUndefined();
    expect(normalizeText(null)).toBeUndefined();
    expect(normalizeText(42)).toBeUndefined();
    expect(normalizeText(true)).toBeUndefined();
    expect(normalizeText({})).toBeUndefined();
  });
});

describe('nameKey (RF-23)', () => {
  it('ignores case and accents', () => {
    expect(nameKey('Pollo teriyaki')).toBe(nameKey('pollo teriyáki'));
    expect(nameKey('ÁVILA')).toBe(nameKey('avila'));
    expect(nameKey('Pingüino')).toBe(nameKey('pinguino'));
  });

  it('ignores surrounding whitespace', () => {
    expect(nameKey('  Pollo teriyaki ')).toBe(nameKey('Pollo teriyaki'));
  });

  it('keeps ñ distinct from n', () => {
    expect(nameKey('Pina')).not.toBe(nameKey('Piña'));
    expect(nameKey('PIÑA')).toBe(nameKey('piña'));
  });

  it('keeps ñ distinct from n even when written in decomposed form', () => {
    const decomposed = 'Piña';
    expect(nameKey(decomposed)).toBe(nameKey('Piña'));
    expect(nameKey(decomposed)).not.toBe(nameKey('Pina'));
  });
});

describe('compareDishNames (RF-20)', () => {
  const sorted = (names: string[]) => [...names].sort(compareDishNames);

  it('places ñ after n and after any other "Pin…" name', () => {
    expect(sorted(['Pizza', 'Piña', 'Pinza', 'Pina'])).toEqual(['Pina', 'Pinza', 'Piña', 'Pizza']);
  });

  it('ignores accents when ordering', () => {
    expect(sorted(['avión', 'Ávila', 'avena'])).toEqual(['avena', 'Ávila', 'avión']);
  });

  it('ignores case when ordering', () => {
    expect(sorted(['banana', 'Arroz', 'calabaza', 'Bacalao'])).toEqual(['Arroz', 'Bacalao', 'banana', 'calabaza']);
    expect(compareDishNames('pollo', 'POLLO')).toBe(0);
    expect(compareDishNames('teriyaki', 'teriyáki')).toBe(0);
  });
});
