// A flower is data, not code. Each preset is one JSON file in ./presets; this
// module describes the fields and checks every one, so a typo or a missing
// field in a new file fails loudly instead of drawing a broken flower.

export type OpeningOrder = "outsideIn" | "insideOut";
export type CentreType = "closedBud" | "fullCentre" | "none";

export interface FlowerPreset {
  /** URL key, lowercase. */
  id: string;
  /** Shown in the picker. */
  name: string;
  /** Shown bottom left, in italics. */
  binomial: string;
  petals: {
    /** Total petals, the centre's included. */
    count: number;
    /** Divergence angle between neighbours, degrees. The golden angle is 137.508. */
    spiralDegrees: number;
  };
  shape: {
    /** Where the rims sit at full bloom, degrees from the flower's axis: [innermost, outermost]. */
    rimPolarDegrees: [number, number];
    /** Exponent on ring position; under 1 packs rings toward the edge. */
    rimPolarCurve: number;
    /** How much of the circle one petal spans, degrees of azimuth: [inner, outer]. */
    petalWidthDegrees: [number, number];
    widthCurve: number;
    /** How far a rim turns inward at the petal's sides, degrees: [inner, outer]. Small values read as rings, large ones as scallops. */
    sideDropDegrees: [number, number];
    /** How much of each petal shows below its rim before the next petal in covers it, degrees: [inner, outer]. */
    bandDegrees: [number, number];
    /** Vertical scale of the dome: 1 round, under 1 flatter. */
    flatten: number;
    /** Lifts or sinks the whole open flower. */
    height: number;
    /** How far the outermost petals reach past the dome, as a share of its radius. */
    flare: number;
    /** Per-petal randomness in position, width and angle, 0..1. Peony is loose; ranunculus is strict. */
    irregularity: number;
    /** How far a rim climbs from one side of its petal to the other, degrees. Rims that climb read as a spiral (rose); level rims read as rings. */
    twistDegrees: number;
    /**
     * Overall size on screen. The camera frames every flower the same way, so
     * a flower whose open petals reach farther than the ranunculus's would
     * overflow a phone. 1 is the ranunculus; set it to the ranunculus's reach
     * divided by this flower's, both measured across the screen at full bloom.
     */
    scale: number;
  };
  /** How far each rim stands proud of the petal beneath it: [inner, outer]. */
  cupDepth: [number, number];
  /** Exponent on ring position for the cup; under 1 keeps cups deep only near the centre. */
  cupCurve: number;
  edge: {
    /** Wave amplitude along the rim: [inner, outer]. */
    ruffle: [number, number];
    /** Waves along one rim. */
    ruffleWaves: number;
    /** Share of outer-petal face points that line up into crepe striations, 0..1. */
    crepe: number;
    /** Notches in the outline itself (a ragged edge), 0..1. */
    noise: number;
    /** Per-point scatter on the outer petals. */
    jitter: number;
    /** Light passing through thin petals seen edge-on, 0..1. */
    translucency: number;
  };
  light: {
    /** Brightness of the whole flower. Broad petals hide fewer face points than tight rings, so a rose needs less than a ranunculus to glow the same. */
    gain: number;
  };
  opening: {
    order: OpeningOrder;
    /** 0..0.9: how much of the bloom is spent staggering ring after ring. */
    spread: number;
    /** Rim positions inside the closed bud, degrees: [inner, outer]. */
    closedPolarDegrees: [number, number];
    /** Bud size relative to the open flower. */
    closedRadius: number;
    closedHeight: number;
    /** How far the innermost ring opens, 0..1; rings further out open more, the outermost fully. Under 1 keeps a cupped mound in the middle (peony). */
    innerReach: number;
  };
  centre: {
    type: CentreType;
    /** How many of the innermost petals form the centre. */
    petals: number;
    radius: number;
    height: number;
    /** Rim positions on the centre, degrees from its top: [first, last]. */
    rimPolarDegrees: [number, number];
    petalDegrees: number;
  };
  /** Rose: the inner spiral split into several swirls (an old rose's quarters), each a small rosette leaning outward. 0 swirls is one spiral. */
  swirls: {
    count: number;
    /** Share of the rings (from the centre) that belong to the swirls, 0..1. */
    extent: number;
    /** How far each swirl sits from the axis, as a share of the flower's radius. */
    offset: number;
    /** How far each swirl leans outward, degrees. */
    tiltDegrees: number;
    /** Size of one swirl relative to the whole flower. */
    scale: number;
  };
  motion: {
    /** Multiplies the drift setting. Peony is looser. */
    drift: number;
    /** Multiplies the breathing pulse. */
    breath: number;
  };
  /** Where the particles go. */
  density: {
    /** Share of particles in the centre. */
    centre: number;
    /** Share of the rest that sit on rims; the remainder fill faces. */
    rim: number;
    /** Density multiplier on the outermost petals (under 1 is sparser). */
    outer: number;
  };
  /** Natural colours, centre to edge. */
  colors: {
    centre: string;
    inner: string;
    middle: string;
    outer: string;
  };
}

type Range = readonly [number, number];

const RANGES: Record<string, Range> = {
  "petals.count": [8, 400],
  "petals.spiralDegrees": [30, 180],
  "shape.rimPolarCurve": [0.2, 4],
  "shape.widthCurve": [0.2, 4],
  "shape.flatten": [0.2, 1.5],
  "shape.height": [-1, 1],
  "shape.flare": [0, 0.5],
  "shape.irregularity": [0, 1],
  "shape.twistDegrees": [-60, 60],
  "shape.scale": [0.5, 1.5],
  cupCurve: [0.1, 4],
  "edge.ruffleWaves": [0, 40],
  "edge.crepe": [0, 1],
  "edge.noise": [0, 1],
  "edge.jitter": [0, 0.1],
  "edge.translucency": [0, 2],
  "light.gain": [0.3, 2],
  "opening.spread": [0, 0.9],
  "opening.closedRadius": [0.05, 1],
  "opening.closedHeight": [-1, 1.5],
  "opening.innerReach": [0, 1],
  "centre.petals": [0, 60],
  "centre.radius": [0, 0.6],
  "centre.height": [-1, 1.5],
  "centre.petalDegrees": [5, 120],
  "swirls.count": [0, 8],
  "swirls.extent": [0, 1],
  "swirls.offset": [0, 0.6],
  "swirls.tiltDegrees": [0, 60],
  "swirls.scale": [0.1, 1],
  "motion.drift": [0, 4],
  "motion.breath": [0, 4],
  "density.centre": [0, 0.5],
  "density.rim": [0, 0.95],
  "density.outer": [0.1, 2],
};

const HEX = /^#[0-9a-f]{6}$/i;

function get(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, key) => (o && typeof o === "object" ? (o as Record<string, unknown>)[key] : undefined), obj);
}

/** Throws with every problem listed, so a broken preset is easy to fix. */
export function validatePreset(raw: unknown, source = "preset"): FlowerPreset {
  const problems: string[] = [];
  const p = raw as FlowerPreset;
  for (const key of ["id", "name", "binomial"] as const) {
    if (typeof get(raw, key) !== "string" || !(get(raw, key) as string).length) problems.push(`${key} must be a non-empty string`);
  }
  if (typeof p?.id === "string" && !/^[a-z][a-z0-9-]*$/.test(p.id)) problems.push("id must be lowercase letters, digits and hyphens");
  for (const [path, [lo, hi]] of Object.entries(RANGES)) {
    const v = get(raw, path);
    if (typeof v !== "number" || !Number.isFinite(v)) problems.push(`${path} must be a number`);
    else if (v < lo || v > hi) problems.push(`${path} is ${v}, outside ${lo}..${hi}`);
  }
  for (const path of ["shape.rimPolarDegrees", "shape.petalWidthDegrees", "shape.sideDropDegrees", "shape.bandDegrees", "cupDepth", "edge.ruffle", "opening.closedPolarDegrees", "centre.rimPolarDegrees"]) {
    const v = get(raw, path);
    if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => typeof x === "number" && Number.isFinite(x))) problems.push(`${path} must be a pair of numbers`);
  }
  if (!["outsideIn", "insideOut"].includes(String(get(raw, "opening.order")))) problems.push("opening.order must be outsideIn or insideOut");
  if (!["closedBud", "fullCentre", "none"].includes(String(get(raw, "centre.type")))) problems.push("centre.type must be closedBud, fullCentre or none");
  for (const key of ["centre", "inner", "middle", "outer"]) {
    const v = get(raw, `colors.${key}`);
    if (typeof v !== "string" || !HEX.test(v)) problems.push(`colors.${key} must be a #rrggbb colour`);
  }
  const count = get(raw, "petals.count");
  const centre = get(raw, "centre.petals");
  if (typeof count === "number" && typeof centre === "number" && centre >= count) problems.push("centre.petals must be fewer than petals.count");
  if (problems.length) throw new Error(`${source}: ${problems.join("; ")}`);
  return p;
}
