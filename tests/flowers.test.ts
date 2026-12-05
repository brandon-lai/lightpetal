import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FLOWERS, flowerById } from "../src/flower/library";
import { COMPANION_COUNT, createSampler } from "../src/flower/sampler";
import { validatePreset, type FlowerPreset } from "../src/flower/schema";

const dir = join(__dirname, "../src/flower/presets");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
const load = (file: string): FlowerPreset => JSON.parse(readFileSync(join(dir, file), "utf8"));

/** Flower particles [0, n) for a preset and seed, as (petal, u, v, seed) rows. */
function particles(p: FlowerPreset, seed: number, n: number): Float32Array {
  const out = new Float32Array((COMPANION_COUNT + n) * 4);
  createSampler(p, seed).fill(out, 0, n);
  return out.subarray(COMPANION_COUNT * 4);
}

describe("flower library", () => {
  it("is every JSON file in presets/, so a new flower needs only a file", () => {
    expect(FLOWERS.map((f) => `${f.id}.json`).sort()).toEqual([...files].sort());
    expect(FLOWERS[0]!.id).toBe("ranunculus");
    expect(FLOWERS.map((f) => f.id)).toEqual(expect.arrayContaining(["peony", "rose"]));
  });

  it("falls back to the ranunculus for an unknown id", () => {
    expect(flowerById("lotus").id).toBe("ranunculus");
  });
});

describe("validatePreset", () => {
  it("names every problem in one error", () => {
    const bad = structuredClone(load("ranunculus.json")) as unknown as Record<string, Record<string, unknown>>;
    bad.opening!.innerReach = 1.4;
    delete bad.light;
    bad.centre!.petals = bad.petals!.count;
    let message = "";
    try {
      validatePreset(bad, "bad.json");
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/^bad\.json: /);
    expect(message).toContain("opening.innerReach is 1.4, outside 0..1");
    expect(message).toContain("light.gain must be a number");
    expect(message).toContain("centre.petals must be fewer than petals.count");
  });
});

describe("sampler", () => {
  it("is prefix-stable: a lower count draws the same first particles", () => {
    const p = flowerById("ranunculus");
    const small = particles(p, 1234, 3000);
    const large = particles(p, 1234, 30000);
    expect(Array.from(large.subarray(0, small.length))).toEqual(Array.from(small));
  });

  it("gives a ring that opens only part way fewer points (opening.innerReach)", () => {
    const peony = flowerById("peony");
    const open = { ...peony, opening: { ...peony.opening, innerReach: 1 } };
    const nC = peony.centre.petals;
    const innerQuarter = nC + (peony.petals.count - nC) / 4;
    const share = (p: FlowerPreset) => {
      const rows = particles(p, 7, 20000);
      let inner = 0;
      for (let i = 0; i < rows.length; i += 4) if (rows[i]! >= nC && rows[i]! < innerQuarter) inner++;
      return inner / (rows.length / 4);
    };
    expect(share(peony)).toBeLessThan(share(open) * 0.85);
  });
});
