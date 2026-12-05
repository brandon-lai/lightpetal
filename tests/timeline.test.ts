import { describe, expect, it } from "vitest";
import { MOTE_GLOW, Timeline, sample, schedule } from "../src/app/timeline";

const run = (tl: Timeline, seconds: number, step = 1 / 60) => {
  for (let s = 0; s < seconds; s += step) tl.advance(step);
};

describe("schedule", () => {
  it("matches the PRD's default run: dark to 2 s, gathering to 6 s, open by 30 s", () => {
    const s = schedule(30, "hold");
    expect(s).toMatchObject({ darkEnd: 2, gatherEnd: 6, openEnd: 30 });
    expect(s.holdEnd).toBe(Number.POSITIVE_INFINITY);
  });

  it("keeps the dark and gathering beats short for a long bloom", () => {
    const s = schedule(120, "hold");
    expect(s.darkEnd).toBe(2.5);
    expect(s.gatherEnd).toBe(8.5);
    expect(s.openEnd).toBe(120);
  });

  it("still opens for a while at the shortest duration", () => {
    const s = schedule(5, "loop");
    expect(s.openEnd - s.gatherEnd).toBeGreaterThan(3);
    expect(s.fadeEnd).toBeGreaterThan(s.holdEnd);
  });
});

describe("sample", () => {
  const s = schedule(30, "loop");
  it("is dark with no flower at load", () => {
    expect(sample(0, s)).toMatchObject({ gather: 0, bloom: 0, moteGlow: 0, fade: 0 });
  });
  it("has a closed, gathered bud at the end of gathering", () => {
    const v = sample(6, s);
    expect(v.gather).toBeCloseTo(1);
    expect(v.bloom).toBeCloseTo(0);
    expect(v.moteGlow).toBe(MOTE_GLOW);
  });
  it("is fully open at the duration and breathing three seconds later", () => {
    expect(sample(30, s).bloom).toBeCloseTo(1);
    expect(sample(30, s).hold).toBe(0);
    expect(sample(33, s).hold).toBe(1);
  });
  it("opens steadily, never backwards", () => {
    let last = -1;
    for (let t = 6; t <= 30; t += 0.25) {
      const b = sample(t, s).bloom;
      expect(b).toBeGreaterThanOrEqual(last);
      last = b;
    }
  });
});

describe("Timeline", () => {
  it("loops: falls dark, then a new bud gathers from the start", () => {
    const tl = new Timeline(30, "loop");
    const s = tl.schedule;
    run(tl, s.fadeEnd - 0.05);
    expect(tl.values().fade).toBeGreaterThan(0.98);
    run(tl, 0.1);
    expect(tl.cycles).toBe(1);
    expect(tl.t).toBeLessThan(0.1);
    expect(tl.values()).toMatchObject({ gather: 0, fade: 0 });
  });

  it("play-once rests in the dark with motes until replayed", () => {
    const tl = new Timeline(30, "once");
    run(tl, tl.schedule.fadeEnd + 20);
    expect(tl.isResting).toBe(true);
    expect(tl.values().gather).toBe(0);
    expect(tl.values().moteGlow).toBeCloseTo(MOTE_GLOW);
    tl.replay();
    run(tl, 6);
    expect(tl.isResting).toBe(false);
    expect(tl.values().gather).toBeGreaterThan(0.99);
  });

  it("replay at full bloom folds back to the bud, then opens again", () => {
    const tl = new Timeline(30, "hold");
    run(tl, 40);
    expect(tl.values().bloom).toBeCloseTo(1);
    tl.replay();
    run(tl, 1);
    const mid = tl.values().bloom;
    expect(mid).toBeGreaterThan(0.05);
    expect(mid).toBeLessThan(0.95);
    run(tl, 1.5);
    expect(tl.isBlending).toBe(false);
    expect(tl.t - tl.schedule.gatherEnd).toBeGreaterThanOrEqual(0);
    expect(tl.t - tl.schedule.gatherEnd).toBeLessThan(0.05);
    expect(tl.values().gather).toBeCloseTo(1);
    run(tl, 30);
    expect(tl.values().bloom).toBeCloseTo(1);
  });

  it("dissolve swaps once, while everything is scattered", () => {
    const tl = new Timeline(30, "hold");
    run(tl, 40);
    let swaps = 0;
    let gatherAtSwap = -1;
    tl.dissolve(() => {
      swaps++;
      gatherAtSwap = tl.values().gather;
    });
    run(tl, 3);
    expect(swaps).toBe(1);
    expect(gatherAtSwap).toBeCloseTo(0);
    run(tl, tl.schedule.gatherEnd - tl.t);
    expect(tl.values().gather).toBeGreaterThan(0.99);
    expect(tl.values().bloom).toBeLessThan(0.05);
  });

  it("a second switch during a dissolve takes the newer flower only", () => {
    const tl = new Timeline(30, "hold");
    run(tl, 40);
    const swapped: string[] = [];
    tl.dissolve(() => swapped.push("peony"));
    run(tl, 1);
    tl.dissolve(() => swapped.push("rose"));
    run(tl, 3);
    expect(swapped).toEqual(["rose"]);
  });

  it("seeking during a dissolve still makes the swap", () => {
    const tl = new Timeline(30, "hold");
    run(tl, 40);
    let swaps = 0;
    tl.dissolve(() => swaps++);
    run(tl, 1);
    tl.seek(40);
    expect(swaps).toBe(1);
    run(tl, 3);
    expect(swaps).toBe(1);
  });

  it("changing the duration mid-bloom keeps the flower where it is", () => {
    const tl = new Timeline(30, "hold");
    run(tl, 18);
    const before = tl.values().bloom;
    tl.configure(60, "hold");
    expect(tl.values().bloom).toBeCloseTo(before, 2);
  });

  it("switching to hold mid-fade gathers the petals back up instead of jumping", () => {
    const tl = new Timeline(30, "loop");
    run(tl, tl.schedule.holdEnd + 3);
    const before = tl.values().fade;
    expect(before).toBeGreaterThan(0.2);
    tl.configure(30, "hold");
    expect(tl.values().fade).toBeCloseTo(before, 5);
    run(tl, 2.5);
    expect(tl.values().fade).toBe(0);
    expect(tl.values().bloom).toBeCloseTo(1);
  });
});
