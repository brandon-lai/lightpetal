import { describe, expect, it } from "vitest";
import { FrameBudget } from "../src/app/autoscale";

/** Runs `seconds` of frames at `ms` each; returns every count change in order. */
function run(b: FrameBudget, start: number, seconds: number, ms: (count: number) => number, count: number) {
  const changes: number[] = [];
  let t = start;
  while (t < start + seconds && !b.done) {
    const dt = ms(count);
    t += dt / 1000;
    const next = b.frame(t, dt, count);
    if (next !== null) {
      changes.push(next);
      count = next;
    }
  }
  return { changes, count, t };
}

describe("FrameBudget", () => {
  it("never cuts a device that keeps up", () => {
    const b = new FrameBudget();
    expect(run(b, 0, 40, () => 16.7, 80_000).changes).toEqual([]);
    expect(b.done).toBe(true);
    expect(b.windows.length).toBeGreaterThan(5);
  });

  it("cuts in proportion to how slow the frames are", () => {
    const b = new FrameBudget();
    // 40 ms frames: 80k * 15/40 = 30k.
    const { changes } = run(b, 0, 3, () => 40, 80_000);
    expect(changes).toEqual([30_000]);
    expect(b.cuts[0]).toMatchObject({ from: 80_000, to: 30_000, medianMs: 40 });
  });

  it("keeps cutting while each cut helps, down to the floor", () => {
    const b = new FrameBudget();
    // Cost scales with the count: 80k takes 64 ms, so it needs several cuts.
    const { changes, count } = run(b, 0, 40, (n) => Math.max(16.7, (n / 80_000) * 64), 80_000);
    expect(changes.length).toBeGreaterThan(1);
    expect(changes.length).toBeLessThanOrEqual(3);
    expect(count).toBeGreaterThanOrEqual(10_000);
    expect(changes.every((c, i) => i === 0 || c < changes[i - 1]!)).toBe(true);
  });

  it("undoes a cut that did not help and stops watching", () => {
    const b = new FrameBudget();
    // Capped at 30 fps whatever the count, as in Low Power Mode.
    const { changes, count } = run(b, 0, 40, () => 33.3, 80_000);
    expect(changes).toEqual([36_000, 80_000]);
    expect(count).toBe(80_000);
    expect(b.done).toBe(true);
    expect(b.cuts[0]!.undone).toBe(true);
  });

  it("ignores the warm-up and long stalls", () => {
    const b = new FrameBudget();
    // Slow only during warm-up, then a hidden-tab gap, then normal frames.
    expect(b.frame(0.2, 80, 80_000)).toBeNull();
    expect(b.frame(0.4, 80, 80_000)).toBeNull();
    let t = 0.5;
    let cut: number | null = null;
    for (let i = 0; i < 400; i++) {
      const dt = i === 50 ? 5000 : 16.7;
      t += 16.7 / 1000;
      cut = b.frame(t, dt, 80_000) ?? cut;
    }
    expect(cut).toBeNull();
  });

  it("never goes below the minimum count", () => {
    const b = new FrameBudget();
    expect(run(b, 0, 3, () => 200, 12_000).changes).toEqual([10_000]);
  });
});
