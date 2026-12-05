// Places particles on the flower once, on the CPU. Each particle stores only
// (petal, u, v, seed); the vertex shader rebuilds its position every frame.
//
// Prefix-stable: particle i depends only on (seed, preset, i), never on the
// total count. A link opened on a phone with 30,000 particles, or a laptop
// that auto-scaled down to 50,000, draws the same flower as the 80,000 on the
// sender's screen, just with fewer points. That is how "a copied link
// reproduces the exact flower" survives per-device defaults and auto-scaling.
//
// Edge-weighted: about half the particles sit on petal rims, so each ring
// reads as a line of light (the PRD's key decision), and the rest fill the
// visible band of each petal and the closed centre.

import { rand } from "./hash";
import type { FlowerPreset } from "./schema";

/** Astilbe particles, stored ahead of the flower so the flower stays a prefix. */
export const COMPANION_COUNT = 12000;

const D2R = Math.PI / 180;
const SEED_SCALE = 16777216;

export interface PetalInfo {
  t: number;
  /** Approximate rim length and visible band area on a unit dome, for weighting. */
  rimLength: number;
  bandArea: number;
}

/** Mirrors petalPoint() in flower.vert.glsl closely enough to weight petals by size. */
export function petalInfo(p: FlowerPreset): PetalInfo[] {
  const n = p.petals.count;
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  const lerp = (pair: [number, number], t: number) => (pair[0] + (pair[1] - pair[0]) * t) * D2R;
  const out: PetalInfo[] = [];
  for (let k = nC; k < n; k++) {
    const t = Math.min(1, Math.max(0, (k - nC) / Math.max(n - nC - 1, 1)));
    const th = lerp(p.shape.rimPolarDegrees, Math.pow(t, p.shape.rimPolarCurve));
    const width = lerp(p.shape.petalWidthDegrees, Math.pow(t, p.shape.widthCurve));
    const drop = lerp(p.shape.sideDropDegrees, t);
    const band = lerp(p.shape.bandDegrees, t);
    // A swirled petal (rose) belongs to a small rosette, shrunk by swirls.scale.
    const swirled = p.swirls.count > 0 && t < p.swirls.extent;
    // A ring that opens only part way (opening.innerReach) stays smaller, so it
    // gets fewer points rather than piling them into a hot spot.
    const reach = p.opening.innerReach + (1 - p.opening.innerReach) * smoothstep(0, 1, t);
    const size = p.opening.closedRadius + (1 - p.opening.closedRadius) * reach;
    const r = (1 + p.shape.flare * smoothstep(0.6, 1, t)) * (swirled ? p.swirls.scale : 1) * size;
    const rimLength = r * (Math.sin(th) * width + 2 * drop);
    const bandArea = r * r * Math.sin(Math.max(th - band / 2, 0.05)) * width * band;
    out.push({ t, rimLength, bandArea });
  }
  return out;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function cdf(weights: number[]): Float64Array {
  const c = new Float64Array(weights.length);
  let sum = 0;
  weights.forEach((w, i) => {
    sum += w;
    c[i] = sum;
  });
  for (let i = 0; i < c.length; i++) c[i]! /= sum;
  return c;
}

function pick(c: Float64Array, r: number): number {
  let lo = 0;
  let hi = c.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (c[mid]! < r) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export interface Sampler {
  preset: FlowerPreset;
  seed: number;
  /** Fills particles [from, to) of the flower into `out` (vec4 each), offset by the companion block. */
  fill(out: Float32Array, from: number, to: number): void;
}

export function createSampler(p: FlowerPreset, seed: number): Sampler {
  const info = petalInfo(p);
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  const density = (t: number) => (1.3 - 0.3 * smoothstep(0, 0.5, t)) * (1 + (p.density.outer - 1) * smoothstep(0.6, 1, t));
  const rimCdf = cdf(info.map((q) => q.rimLength * density(q.t)));
  const faceCdf = cdf(info.map((q) => q.bandArea * density(q.t)));
  const centreShare = nC > 0 ? p.density.centre : 0;
  const rimShare = p.density.rim;
  const crepe = p.edge.crepe;

  return {
    preset: p,
    seed,
    fill(out, from, to) {
      for (let i = from; i < to; i++) {
        const o = (COMPANION_COUNT + i) * 4;
        const r0 = rand(seed, i, 0);
        const r1 = rand(seed, i, 1);
        let u = rand(seed, i, 2) * 2 - 1;
        const r3 = rand(seed, i, 3);
        let k: number;
        let v: number;
        if (r0 < centreShare) {
          // The closed centre: dense, small points, edges a little favoured.
          k = Math.min(nC - 1, Math.floor(r1 * nC));
          v = r3 < 0.45 ? r3 * r3 * 0.09 : (r3 - 0.45) / 0.55;
        } else if (r0 < centreShare + (1 - centreShare) * rimShare) {
          const j = pick(rimCdf, r1);
          k = nC + j;
          // A crisp line: a thin strip right at the rim.
          v = r3 * r3 * 0.035;
        } else {
          const j = pick(faceCdf, r1);
          k = nC + j;
          // Deeper face is mostly hidden under the next petals in, so fewer
          // points go there.
          v = Math.pow(r3, 1.4);
          // Crepe: part of each outer petal's face lines up along fine radial
          // striations, the way crinkled tissue catches light.
          const t = info[j]!.t;
          const share = crepe * 0.5 * smoothstep(0.45, 0.95, t);
          if (rand(seed, i, 4) < share) {
            const lines = 15;
            u = (Math.round(u * lines) + (rand(seed, i, 5) - 0.5) * 0.18) / lines;
            u = Math.max(-1, Math.min(1, u));
          }
        }
        out[o] = k;
        out[o + 1] = u;
        out[o + 2] = v;
        out[o + 3] = Math.floor(rand(seed, i, 6) * SEED_SCALE) / SEED_SCALE;
      }
    },
  };
}

/** The astilbe block, which is the same for every flower under one seed. */
export function fillCompanions(out: Float32Array, seed: number): void {
  for (let i = 0; i < COMPANION_COUNT; i++) {
    const o = i * 4;
    out[o] = -1;
    out[o + 1] = rand(seed ^ 0x5bd1e995, i, 0) * 2 - 1;
    out[o + 2] = rand(seed ^ 0x5bd1e995, i, 1);
    out[o + 3] = Math.floor(rand(seed ^ 0x5bd1e995, i, 2) * SEED_SCALE) / SEED_SCALE;
  }
}
