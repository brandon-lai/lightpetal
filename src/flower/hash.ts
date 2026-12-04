// Counter-based hashing so particle i depends only on (seed, i), never on how
// many particles exist. That is what makes sampling prefix-stable.
//
// lowbias32 is Chris Wellons's integer hash from "Prospecting for Hash
// Functions" (2018), released into the public domain (Unlicense). The vertex
// shader uses the same function, so CPU and GPU agree bit for bit.

export function lowbias32(x: number): number {
  x >>>= 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

/** Uniform float in [0, 1) for particle `i`, stream `j`, under `seed`. */
export function rand(seed: number, i: number, j: number): number {
  const h = lowbias32(lowbias32(seed ^ Math.imul(i + 1, 0x9e3779b1)) ^ Math.imul(j + 1, 0x85ebca77));
  return h / 4294967296;
}

/** A fresh visitor seed: six digits, easy to read in a URL. */
export function newSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return 100000 + (buf[0]! % 900000);
}
