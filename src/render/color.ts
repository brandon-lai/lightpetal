// Colour helpers. OKLab conversion uses Björn Ottosson's published matrices
// ("A perceptual color space for image processing", 2020, public domain), so
// mixed gradient stops stay even in lightness instead of greying out.

export type RGB = [number, number, number];

export function hexToSrgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function srgbToHex([r, g, b]: RGB): string {
  const c = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function srgbToLinear([r, g, b]: RGB): RGB {
  return [toLinear(r), toLinear(g), toLinear(b)];
}

export function linearToSrgb([r, g, b]: RGB): RGB {
  return [toGamma(r), toGamma(g), toGamma(b)];
}

export function linearToOklab([r, g, b]: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToLinear([L, a, b]: RGB): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Mixes two hex colours in OKLab and returns linear RGB. */
export function mixLinear(a: string, b: string, t: number): RGB {
  const A = linearToOklab(srgbToLinear(hexToSrgb(a)));
  const B = linearToOklab(srgbToLinear(hexToSrgb(b)));
  return oklabToLinear([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

export function hexToLinear(hex: string): RGB {
  return srgbToLinear(hexToSrgb(hex));
}

/**
 * Pushes a pale colour further from grey, keeping its lightness. Particles
 * add up toward white where they overlap, so a near-white petal colour reads
 * as plain white on screen unless it starts a little more saturated than the
 * photograph.
 */
export function enrich(lin: RGB, amount: number): RGB {
  const [L, a, b] = linearToOklab(lin);
  return oklabToLinear([L, a * amount, b * amount]);
}
