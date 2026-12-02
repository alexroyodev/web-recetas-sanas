import { describe, expect, it } from 'vitest';
import {
  abs,
  add,
  compare,
  compareExact,
  deserializeExact,
  div,
  fromNumber,
  max,
  mul,
  roundHalfUp,
  serializeExact,
  sub,
  type Exact,
} from './exact';

const frac = (num: bigint, den: bigint): Exact => ({ num, den });

describe('fromNumber (RF-14)', () => {
  it('reads decimals exactly as written', () => {
    expect(fromNumber(7.25)).toEqual(frac(29n, 4n));
    expect(fromNumber(22.45)).toEqual(frac(449n, 20n));
    expect(fromNumber(0.1)).toEqual(frac(1n, 10n));
  });

  it('reads integers and zero', () => {
    expect(fromNumber(220)).toEqual(frac(220n, 1n));
    expect(fromNumber(0)).toEqual(frac(0n, 1n));
    expect(fromNumber(-0)).toEqual(frac(0n, 1n));
  });

  it('reads numbers written in exponent notation', () => {
    expect(fromNumber(1e-7)).toEqual(frac(1n, 10_000_000n));
    expect(fromNumber(1.5e21)).toEqual(frac(1_500_000_000_000_000_000_000n, 1n));
    expect(fromNumber(2.5e-7)).toEqual(frac(1n, 4_000_000n));
  });

  it('reads negative numbers', () => {
    expect(fromNumber(-7.25)).toEqual(frac(-29n, 4n));
    expect(fromNumber(-0.5)).toEqual(frac(-1n, 2n));
  });

  it('rejects values that are not finite', () => {
    expect(() => fromNumber(Number.NaN)).toThrow(RangeError);
    expect(() => fromNumber(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('arithmetic (RF-14)', () => {
  it('adds exactly: 0.1 + 0.2 = 0.3', () => {
    expect(add(fromNumber(0.1), fromNumber(0.2))).toEqual(fromNumber(0.3));
  });

  it('subtracts, multiplies and divides as fractions in lowest terms', () => {
    expect(sub(fromNumber(0.3), fromNumber(0.1))).toEqual(fromNumber(0.2));
    expect(mul(fromNumber(220), fromNumber(20))).toEqual(frac(4400n, 1n));
    // 220 g × 20 g/100 g ÷ 2 raciones = 22 g
    expect(div(div(mul(fromNumber(220), fromNumber(20)), fromNumber(100)), fromNumber(2))).toEqual(frac(22n, 1n));
    expect(div(fromNumber(100), fromNumber(3))).toEqual(frac(100n, 3n));
  });

  it('keeps the denominator positive when dividing by a negative number', () => {
    expect(div(fromNumber(1), fromNumber(-2))).toEqual(frac(-1n, 2n));
  });

  it('rejects division by zero', () => {
    expect(() => div(fromNumber(1), fromNumber(0))).toThrow(RangeError);
  });

  it('computes abs and max', () => {
    expect(abs(fromNumber(-7.25))).toEqual(fromNumber(7.25));
    expect(abs(fromNumber(7.25))).toEqual(fromNumber(7.25));
    expect(max(fromNumber(5), fromNumber(10))).toEqual(fromNumber(10));
    expect(max(fromNumber(44), fromNumber(10))).toEqual(fromNumber(44));
  });
});

describe('compare', () => {
  it('orders fractions', () => {
    expect(compare(fromNumber(1), fromNumber(2))).toBe(-1);
    expect(compare(fromNumber(2), fromNumber(1))).toBe(1);
    expect(compare(fromNumber(-1), fromNumber(0.5))).toBe(-1);
  });

  it('is exact at the limit (|50 − 60| = margin 10; 60,5 is over)', () => {
    const margin = fromNumber(10);
    expect(compare(abs(sub(fromNumber(50), fromNumber(60))), margin)).toBe(0);
    expect(compare(abs(sub(fromNumber(50), fromNumber(60.5))), margin)).toBe(1);
    expect(compare(add(fromNumber(0.1), fromNumber(0.2)), fromNumber(0.3))).toBe(0);
  });
});

describe('roundHalfUp (RF-21)', () => {
  it('rounds the exact value, not the binary one (22,45 → 22,5)', () => {
    expect(roundHalfUp(fromNumber(22.45), 1)).toBe(225n);
  });

  it('rounds halves up to an integer (411,5 → 412)', () => {
    expect(roundHalfUp(fromNumber(411.5), 0)).toBe(412n);
  });

  it('rounds down below the half', () => {
    expect(roundHalfUp(fromNumber(0.4), 0)).toBe(0n);
    expect(roundHalfUp(fromNumber(0.04), 1)).toBe(0n);
    expect(roundHalfUp(fromNumber(0.49), 0)).toBe(0n);
  });

  it('rounds 0,05 up to one tenth', () => {
    expect(roundHalfUp(fromNumber(0.05), 1)).toBe(1n);
  });

  it('rounds values without a finite decimal (100/3)', () => {
    const third = div(fromNumber(100), fromNumber(3));
    expect(roundHalfUp(third, 0)).toBe(33n);
    expect(roundHalfUp(third, 1)).toBe(333n);
    expect(roundHalfUp(div(fromNumber(200), fromNumber(3)), 1)).toBe(667n);
  });

  it('rounds tiny values in exponent notation to zero', () => {
    expect(roundHalfUp(fromNumber(1e-7), 1)).toBe(0n);
  });

  it('rejects negative values', () => {
    expect(() => roundHalfUp(fromNumber(-1), 0)).toThrow(RangeError);
  });
});

describe('compareExact (spec 006, RF-12)', () => {
  it('returns 0 for equal fractions, including unreduced equivalents', () => {
    expect(compareExact(frac(1n, 2n), frac(2n, 4n))).toBe(0);
    expect(compareExact(fromNumber(0), frac(0n, 5n))).toBe(0);
    expect(compareExact(fromNumber(150), fromNumber(150))).toBe(0);
  });

  it('orders smaller (-1), larger (1), negative values and zero', () => {
    expect(compareExact(fromNumber(1), fromNumber(2))).toBe(-1);
    expect(compareExact(fromNumber(2), fromNumber(1))).toBe(1);
    expect(compareExact(fromNumber(-3), fromNumber(-1))).toBe(-1);
    expect(compareExact(fromNumber(-1), fromNumber(-3))).toBe(1);
    expect(compareExact(fromNumber(-0.1), fromNumber(0))).toBe(-1);
    expect(compareExact(fromNumber(0), fromNumber(-0.1))).toBe(1);
  });

  it('distinguishes exact boundaries without rounding (150 vs 150.04)', () => {
    expect(compareExact(fromNumber(150.04), fromNumber(150))).toBe(1);
    expect(compareExact(fromNumber(150), fromNumber(150.04))).toBe(-1);
  });
});

describe('serializeExact / deserializeExact (spec 006)', () => {
  it('round-trips exact fractions preserving precision', () => {
    const samples: Exact[] = [
      fromNumber(0),
      fromNumber(150.04),
      fromNumber(-7.25),
      div(fromNumber(100), fromNumber(3)),
    ];
    for (const sample of samples) {
      const pair = serializeExact(sample);
      expect(pair).toEqual([sample.num.toString(), sample.den.toString()]);
      expect(deserializeExact(pair)).toEqual(sample);
    }
  });

  it('reduces and normalizes fractions safely on deserialize', () => {
    expect(deserializeExact(['2', '4'])).toEqual(frac(1n, 2n));
    expect(deserializeExact(['-6', '-9'])).toEqual(frac(2n, 3n));
    expect(deserializeExact(['3', '-6'])).toEqual(frac(-1n, 2n));
    expect(deserializeExact(['0', '7'])).toEqual(frac(0n, 1n));
  });

  it('rejects zero denominator on deserialize', () => {
    expect(() => deserializeExact(['1', '0'])).toThrow(RangeError);
  });
});
