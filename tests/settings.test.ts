import { describe, expect, it } from "vitest";
import { defaults, parseSettings, serializeSettings, type Settings } from "../src/app/settings";

const flowers = ["ranunculus", "garden-rose", "peony"];
const opts = { newSeed: () => 777777, flowers };

describe("settings in the URL", () => {
  it("writes only the seed for a default flower", () => {
    expect(serializeSettings(defaults(123456, "ranunculus"), flowers)).toBe("seed=123456");
  });

  it("round-trips every setting", () => {
    const s: Settings = {
      seed: 482913,
      flower: "peony",
      look: "ember",
      count: 120_000,
      size: 1.4,
      shimmer: 0.8,
      glow: 1.1,
      duration: 45,
      drift: 0.65,
      after: "loop",
      centre: "#a1b2c3",
      edge: "#ffeedd",
      orbit: false,
      companions: true,
      view: { az: -32.5, el: 40, zoom: 0.85 },
    };
    const q = serializeSettings(s, flowers);
    expect(parseSettings(q, opts)).toEqual(s);
    expect(serializeSettings(parseSettings(q, opts), flowers)).toBe(q);
  });

  it("drops the camera while auto-orbit is on, because the view keeps moving", () => {
    const s = { ...defaults(1, "ranunculus"), view: { az: 10, el: 30, zoom: 1 } };
    expect(serializeSettings(s, flowers)).not.toContain("cam");
  });

  it("opens a hand-edited or broken link with defaults rather than failing", () => {
    const s = parseSettings("?seed=abc&flower=lotus&look=neon&n=9999999&size=-4&glow=x&dur=1&after=wilt&c1=zzz&c2=%23ABCDEF&cam=1,2", opts);
    expect(s.seed).toBe(777777);
    expect(s.flower).toBe("ranunculus");
    expect(s.look).toBe("natural");
    expect(s.count).toBe(300_000);
    expect(s.size).toBe(0.3);
    expect(s.glow).toBe(0.6);
    expect(s.duration).toBe(5);
    expect(s.after).toBe("hold");
    expect(s.centre).toBeNull();
    expect(s.edge).toBe("#abcdef");
    expect(s.view).toBeNull();
  });

  it("rounds a typed count to the nearest thousand", () => {
    expect(parseSettings("?seed=5&n=45678", opts).count).toBe(46_000);
  });
});
