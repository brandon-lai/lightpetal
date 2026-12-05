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
// visible band of each petal and the closed centre. A share goes underneath:
// the backs of the outer petals, drawn only where no petal further out hides
// them, and the sepals, receptacle and stem, so the flower is whole from any
// side.

import { lowbias32, rand } from "./hash";
import type { DandelionPreset, FlowerPreset, LayeredPreset } from "./schema";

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
export function petalInfo(p: LayeredPreset): PetalInfo[] {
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

/** petalHash() in flower.vert.glsl: a fixed random number per petal. */
export function petalHash(k: number, salt: number): number {
  return lowbias32((Math.imul(k, 747796405) + 7) ^ Math.imul(salt, 0x9e3779b9)) / 4294967296;
}

/**
 * The outer petals' backs at full bloom, mirroring backWeight(), backPoint()
 * and backCover() in flower.vert.glsl, so points go only where a back shows.
 */
export function backModel(p: LayeredPreset) {
  const n = p.petals.count;
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  const irr = p.shape.irregularity;
  const spiral = p.petals.spiralDegrees * D2R;
  const lerp = (pair: [number, number], t: number) => (pair[0] + (pair[1] - pair[0]) * t) * D2R;
  const ringT = (k: number) => Math.min(1, Math.max(0, (k - nC) / Math.max(n - nC - 1, 1)));
  const phi = (k: number) => k * spiral + irr * (petalHash(k, 1) - 0.5) * 0.5;
  const halfW = (k: number, t: number) => 0.5 * lerp(p.shape.petalWidthDegrees, Math.pow(t, p.shape.widthCurve)) * (1 + irr * (petalHash(k, 2) - 0.5) * 0.6);
  const rimPolar = (k: number, t: number) => lerp(p.shape.rimPolarDegrees, Math.pow(t, p.shape.rimPolarCurve)) + irr * (petalHash(k, 3) - 0.5) * 0.25;
  const open = (t: number) => p.opening.innerReach + (1 - p.opening.innerReach) * smoothstep(0, 1, t);
  const th0 = (k: number) => {
    const t = ringT(k);
    const closed = lerp(p.opening.closedPolarDegrees, t);
    return closed + (rimPolar(k, t) - closed) * open(t);
  };
  const narrow = (w: number) => 1 - 0.55 * w * w;
  const from = p.underside.backsFromDegrees * D2R;
  const weight = (k: number) => smoothstep(from - 0.17, from, rimPolar(k, ringT(k)));
  const R = 1 + p.shape.flare;
  const baseTh = Math.PI - Math.asin(Math.min(Math.max(p.underside.baseRadius / R, 0), 0.9));
  const tip = p.underside.tipDegrees * D2R;
  const wrap = (a: number) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
  const FIB = [1, 2, 3, 5, 8, 13, 21, 34];
  return {
    weight,
    /** Rough back area of petal k, for choosing petals. */
    area(k: number): number {
      const t = ringT(k);
      return halfW(k, t) * Math.max(baseTh - th0(k), 0.05) * (1 + p.shape.flare * smoothstep(0.6, 1, t));
    },
    /** How much of the back of petal k at (u, w) a petal further out hides. */
    cover(k: number, u: number, w: number): number {
      const t = ringT(k);
      const top = th0(k);
      const au = Math.min(Math.abs(u), 1);
      const side = 1 - Math.sqrt(Math.max(1 - au * au, 0));
      const th = top + tip * side + (baseTh - top - tip * side) * w;
      const ph = phi(k) + u * halfW(k, t) * narrow(w);
      let cover = 0;
      for (const f of FIB) {
        const j = k + f;
        if (j > n - 0.5) break;
        const tj = ringT(j);
        const topJ = th0(j);
        const wj = Math.min(1, Math.max(0, (th - topJ) / Math.max(baseTh - topJ, 0.05)));
        const uj = wrap(ph - phi(j)) / (halfW(j, tj) * narrow(wj));
        cover = Math.max(cover, 1 - smoothstep(0.85, 1, Math.abs(uj)));
      }
      return cover;
    },
  };
}

/** Inverts the CDF of f on [0, 1], so a uniform r maps to x with density proportional to f(x). */
function sampler1d(f: (x: number) => number, bins = 128): (r: number) => number {
  const c = new Float64Array(bins + 1);
  for (let b = 0; b < bins; b++) c[b + 1] = c[b]! + Math.max(f((b + 0.5) / bins), 0);
  const total = c[bins]!;
  return (r) => {
    const target = r * total;
    let lo = 0;
    let hi = bins;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (c[mid]! <= target) lo = mid;
      else hi = mid;
    }
    const span = c[lo + 1]! - c[lo]!;
    return (lo + (span > 0 ? (target - c[lo]!) / span : 0.5)) / bins;
  };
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
  return { preset: p, seed, fill: p.form === "dandelion" ? dandelionFill(p, seed) : layeredFill(p, seed) };
}

type Fill = Sampler["fill"];

/**
 * The sepals, stem and receptacle, which every form shares. `part` (0..1)
 * picks which; the rest are this particle's random numbers. Returns the
 * particle's (part, u, v).
 */
function foliageSampler(p: FlowerPreset, seed: number) {
  // The stem fades as it falls away, so its points thin out with it.
  const stemV = sampler1d((v) => 0.12 + Math.exp(-v * p.stem.length * 0.7));
  // A sepal is widest a little below its middle.
  const sepalV = sampler1d((v) => Math.pow(Math.max(Math.sin(Math.PI * Math.pow(v, 0.65)), 0), 0.9) + 0.04);
  return (i: number, part: number, r1: number, u: number, r3: number): [number, number, number] => {
    const mode = rand(seed, i, 4);
    if (part < 0.55) {
      // A sepal: its outline, its midrib and a stipple between.
      const k = -2 - Math.min(p.sepals.count - 1, Math.floor(r1 * p.sepals.count));
      if (mode < 0.35) return [k, (u < 0 ? -1 : 1) * (0.97 + 0.03 * rand(seed, i, 5)), r3];
      if (mode < 0.5) u = (rand(seed, i, 5) - 0.5) * 0.04;
      return [k, u, sepalV(r3)];
    }
    if (part < 0.9) {
      // The stem: eight ribs and a stipple between.
      if (mode < 0.45) u = Math.round(r1 * 8) / 4 - 1 + (rand(seed, i, 5) - 0.5) * 0.012;
      return [-60, u, stemV(r3)];
    }
    return [-61, u, r3];
  };
}

/**
 * A dandelion clock. Seed k's points: on bristle floor(u * bristles) of its
 * parachute for u >= 0, on its beak for u in [-1, -0.5), on the achene for
 * u in [-0.5, 0); v runs along each from the head outward.
 */
function dandelionFill(p: DandelionPreset, seed: number): Fill {
  const foliage = foliageSampler(p, seed);
  const n = p.seeds.count;
  const fol = p.density.foliage;
  const pappus = p.density.pappus;
  const beak = p.density.beak;
  return (out, from, to) => {
    for (let i = from; i < to; i++) {
      const o = (COMPANION_COUNT + i) * 4;
      const r0 = rand(seed, i, 0);
      const r1 = rand(seed, i, 1);
      const r2 = rand(seed, i, 2);
      const r3 = rand(seed, i, 3);
      let k: number;
      let u: number;
      let v: number;
      if (r0 < fol) {
        [k, u, v] = foliage(i, r0 / fol, r1, r2 * 2 - 1, r3);
      } else {
        k = Math.min(n - 1, Math.floor(r1 * n));
        if (r0 < fol + pappus) {
          u = r2;
          // A little more toward the tips, where the bristles spread apart.
          v = Math.pow(r3, 0.8);
        } else if (r0 < fol + pappus + beak) {
          u = -1 + 0.5 * r2;
          v = r3;
        } else {
          u = -0.5 + 0.5 * r2;
          v = r3;
        }
      }
      out[o] = k;
      out[o + 1] = u;
      out[o + 2] = v;
      out[o + 3] = Math.floor(rand(seed, i, 6) * SEED_SCALE) / SEED_SCALE;
    }
  };
}

function layeredFill(p: LayeredPreset, seed: number): Fill {
  const foliage = foliageSampler(p, seed);
  const info = petalInfo(p);
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  const density = (t: number) => (1.3 - 0.3 * smoothstep(0, 0.5, t)) * (1 + (p.density.outer - 1) * smoothstep(0.6, 1, t));
  const rimCdf = cdf(info.map((q) => q.rimLength * density(q.t)));
  const faceCdf = cdf(info.map((q) => q.bandArea * density(q.t)));
  const centreShare = nC > 0 ? p.density.centre : 0;
  const rimShare = p.density.rim;
  const crepe = p.edge.crepe;

  const back = backModel(p);
  const backPetals: number[] = [];
  for (let k = nC; k < p.petals.count; k++) if (back.weight(k) > 0.01) backPetals.push(k);
  const backCdf = cdf(backPetals.map((k) => back.weight(k) * back.area(k)));
  const foliageShare = p.density.foliage;
  const backShare = backPetals.length > 0 ? p.density.back : 0;
  const frontFrom = centreShare + foliageShare + backShare;

  return (out, from, to) => {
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
      } else if (r0 < centreShare + foliageShare) {
        [k, u, v] = foliage(i, (r0 - centreShare) / foliageShare, r1, u, r3);
      } else if (r0 < frontFrom) {
        // The back of an outer petal: its outline, a few veins and a
        // stipple thinning toward the base. A point a petal further out
        // would hide is placed again, up to seven times.
        const mode = rand(seed, i, 4);
        let pk = r1;
        let w = r3;
        k = backPetals[0]!;
        for (let a = 0; a < 8; a++) {
          if (a > 0) {
            pk = rand(seed, i, 6 + a * 4);
            u = rand(seed, i, 7 + a * 4) * 2 - 1;
            w = rand(seed, i, 8 + a * 4);
          }
          const jit = rand(seed, i, 9 + a * 4);
          k = backPetals[pick(backCdf, pk)]!;
          if (mode < 0.12) {
            // The tip.
            w *= 0.012;
          } else if (mode < 0.3) {
            u = (u < 0 ? -1 : 1) * (0.97 + 0.03 * jit);
          } else if (mode < 0.42) {
            // Five veins, 0.3 apart.
            u = (Math.min(4, Math.floor((u + 1) * 2.5)) - 2) * 0.3 + (jit - 0.5) * 0.02;
            w = 1 - Math.sqrt(1 - w);
          } else {
            w = 1 - Math.sqrt(1 - w);
          }
          if (back.cover(k, u, w) < 0.5) break;
        }
        v = -1 - w;
      } else if (r0 < frontFrom + (1 - frontFrom) * rimShare) {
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
