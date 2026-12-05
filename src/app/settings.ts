// Every setting, plus the seed, lives in the URL, so a copied link draws the
// exact flower. Only values that differ from the defaults are written, so a
// plain visit stays a short link.

import type { AfterBloom } from "./timeline";

export type LookId = "natural" | "moonlight" | "ember" | "monochrome";
export const LOOK_IDS: readonly LookId[] = ["natural", "moonlight", "ember", "monochrome"];
export const AFTER_IDS: readonly AfterBloom[] = ["hold", "loop", "once"];

export interface View {
  /** Degrees around the flower. */
  az: number;
  /** Degrees off the flower's axis. */
  el: number;
  /** Distance relative to the framed flower. */
  zoom: number;
}

export interface Settings {
  seed: number;
  flower: string;
  look: LookId;
  /** Particle count, or null for this device's default. */
  count: number | null;
  size: number;
  shimmer: number;
  glow: number;
  /** Seconds from load to full bloom. */
  duration: number;
  drift: number;
  after: AfterBloom;
  /** Colour overrides (#rrggbb), or null for the look's own. */
  centre: string | null;
  edge: string | null;
  orbit: boolean;
  companions: boolean;
  /** Camera, kept in the link only while auto-orbit is off. */
  view: View | null;
}

export const RANGES = {
  count: [10_000, 300_000],
  size: [0.3, 3],
  shimmer: [0, 1],
  glow: [0, 1.5],
  duration: [5, 120],
  drift: [0, 1],
  az: [-180, 180],
  el: [4, 176],
  zoom: [0.5, 1.8],
} as const;

export const DESKTOP_COUNT = 80_000;
export const MOBILE_COUNT = 30_000;

export function defaults(seed: number, flower: string): Settings {
  return {
    seed,
    flower,
    look: "natural",
    count: null,
    size: 1,
    shimmer: 0.5,
    glow: 0.6,
    duration: 30,
    drift: 0.3,
    after: "hold",
    centre: null,
    edge: null,
    orbit: true,
    companions: false,
    view: null,
  };
}

const clamp = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, x));
const HEX = /^[0-9a-f]{6}$/i;

function num(q: URLSearchParams, key: string, range: readonly [number, number]): number | undefined {
  const raw = q.get(key);
  if (raw === null || raw.trim() === "") return undefined;
  const v = Number(raw);
  return Number.isFinite(v) ? clamp(v, range) : undefined;
}

function hex(q: URLSearchParams, key: string): string | null {
  const raw = (q.get(key) ?? "").replace(/^#/, "");
  return HEX.test(raw) ? `#${raw.toLowerCase()}` : null;
}

/**
 * Reads settings from a query string. Anything missing or malformed falls
 * back to its default rather than failing, so a hand-edited link still opens.
 */
export function parseSettings(search: string, opts: { newSeed: () => number; flowers: readonly string[] }): Settings {
  const q = new URLSearchParams(search);
  const seedRaw = Number(q.get("seed"));
  const seed = Number.isInteger(seedRaw) && seedRaw > 0 && seedRaw < 2 ** 31 ? seedRaw : opts.newSeed();
  const flowerRaw = q.get("flower");
  const s = defaults(seed, flowerRaw && opts.flowers.includes(flowerRaw) ? flowerRaw : opts.flowers[0]!);
  const look = q.get("look");
  if (look && (LOOK_IDS as readonly string[]).includes(look)) s.look = look as LookId;
  const count = num(q, "n", RANGES.count);
  if (count !== undefined) s.count = Math.round(count / 1000) * 1000;
  s.size = num(q, "size", RANGES.size) ?? s.size;
  s.shimmer = num(q, "shimmer", RANGES.shimmer) ?? s.shimmer;
  s.glow = num(q, "glow", RANGES.glow) ?? s.glow;
  s.duration = num(q, "dur", RANGES.duration) ?? s.duration;
  s.drift = num(q, "drift", RANGES.drift) ?? s.drift;
  const after = q.get("after");
  if (after && (AFTER_IDS as readonly string[]).includes(after)) s.after = after as AfterBloom;
  s.centre = hex(q, "c1");
  s.edge = hex(q, "c2");
  if (q.get("orbit") === "0") s.orbit = false;
  if (q.get("comp") === "1") s.companions = true;
  const cam = (q.get("cam") ?? "").split(",").map(Number);
  if (cam.length === 3 && cam.every(Number.isFinite)) {
    s.view = { az: clamp(cam[0]!, RANGES.az), el: clamp(cam[1]!, RANGES.el), zoom: clamp(cam[2]!, RANGES.zoom) };
  }
  return s;
}

const fmt = (x: number, places = 2) => String(Number(x.toFixed(places)));

/** The query string for a link that reproduces these settings. */
export function serializeSettings(s: Settings, flowers: readonly string[]): string {
  const d = defaults(s.seed, flowers[0]!);
  const q = new URLSearchParams();
  q.set("seed", String(s.seed));
  if (s.flower !== d.flower) q.set("flower", s.flower);
  if (s.look !== d.look) q.set("look", s.look);
  if (s.count !== null) q.set("n", String(s.count));
  if (s.size !== d.size) q.set("size", fmt(s.size));
  if (s.shimmer !== d.shimmer) q.set("shimmer", fmt(s.shimmer));
  if (s.glow !== d.glow) q.set("glow", fmt(s.glow));
  if (s.duration !== d.duration) q.set("dur", fmt(s.duration, 0));
  if (s.drift !== d.drift) q.set("drift", fmt(s.drift));
  if (s.after !== d.after) q.set("after", s.after);
  if (s.centre) q.set("c1", s.centre.slice(1));
  if (s.edge) q.set("c2", s.edge.slice(1));
  if (!s.orbit) q.set("orbit", "0");
  if (s.companions) q.set("comp", "1");
  if (!s.orbit && s.view) q.set("cam", [fmt(s.view.az, 1), fmt(s.view.el, 1), fmt(s.view.zoom)].join(","));
  // Commas are legal in a query; leaving them bare keeps a pasted link readable.
  return q.toString().replaceAll("%2C", ",");
}
