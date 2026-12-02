/**
 * Exact decimal arithmetic as BigInt fractions (RF-14, RF-16, RF-21).
 * Values are read from the decimal text JavaScript writes for them, so 22.45 is
 * exactly 449/20 and 0.1 + 0.2 is exactly 0.3. No DOM, network or file access.
 */

/** A fraction num/den, always in lowest terms with den > 0. */
export type Exact = { readonly num: bigint; readonly den: bigint };

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

function make(num: bigint, den: bigint): Exact {
  if (den === 0n) throw new RangeError('División entre cero');
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const divisor = gcd(num, den);
  return divisor > 1n ? { num: num / divisor, den: den / divisor } : { num, den };
}

/**
 * Exact value of the number as written: uses String(value), the shortest decimal that
 * identifies the binary number (also in exponent notation, e.g. "1e-7" or "1.5e+21").
 */
export function fromNumber(value: number): Exact {
  if (!Number.isFinite(value)) throw new RangeError(`Número no finito: ${value}`);
  const [mantissa = '0', exponentText = '0'] = String(value).split('e');
  const [integerPart = '0', decimalPart = ''] = mantissa.split('.');
  const exponent = Number(exponentText);

  let num = BigInt(integerPart + decimalPart);
  let den = 10n ** BigInt(decimalPart.length);
  if (exponent > 0) num *= 10n ** BigInt(exponent);
  if (exponent < 0) den *= 10n ** BigInt(-exponent);
  return make(num, den);
}

export function add(a: Exact, b: Exact): Exact {
  return make(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function sub(a: Exact, b: Exact): Exact {
  return make(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mul(a: Exact, b: Exact): Exact {
  return make(a.num * b.num, a.den * b.den);
}

export function div(a: Exact, b: Exact): Exact {
  return make(a.num * b.den, a.den * b.num);
}

export function abs(a: Exact): Exact {
  return a.num < 0n ? { num: -a.num, den: a.den } : a;
}

export function compare(a: Exact, b: Exact): -1 | 0 | 1 {
  // Denominators are positive, so cross-multiplying keeps the order.
  const left = a.num * b.den;
  const right = b.num * a.den;
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Exact comparison by cross-multiplication (spec 006, RF-12). */
export function compareExact(a: Exact, b: Exact): -1 | 0 | 1 {
  return compare(a, b);
}

/** Serializes an exact fraction as a `[num, den]` string pair without precision loss. */
export function serializeExact(e: Exact): [string, string] {
  return [e.num.toString(), e.den.toString()];
}

/** Restores an exact fraction from a `[num, den]` string pair, reducing and normalizing safely. */
export function deserializeExact([num, den]: readonly [string, string]): Exact {
  return make(BigInt(num), BigInt(den));
}

export function max(a: Exact, b: Exact): Exact {
  return compare(a, b) >= 0 ? a : b;
}

/**
 * Rounds a non-negative value half up to `decimals` decimals and returns it as a scaled
 * integer: floor(x · 10^decimals + 1/2). E.g. 22,45 with 1 decimal → 225n; 411,5 with 0 → 412n.
 */
export function roundHalfUp(x: Exact, decimals: number): bigint {
  if (x.num < 0n) throw new RangeError('roundHalfUp solo admite valores no negativos');
  const scale = 10n ** BigInt(decimals);
  return (2n * x.num * scale + x.den) / (2n * x.den);
}
