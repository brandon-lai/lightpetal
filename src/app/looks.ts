// The four looks from the PRD, one tap each. A look sets the colour gradient
// and nudges shimmer and glow; it never changes the flower's shape.

import type { FlowerPreset } from "../flower/schema";
import { enrich, hexToLinear, mixLinear, type RGB } from "../render/color";
import type { LookId } from "./settings";

type Stops = [string, string, string, string, string, string];

export interface Look {
  id: LookId;
  name: string;
  /** centre, inner, middle, outer, companion, foliage (#rrggbb); null takes the flower's own colours. */
  stops: Stops | null;
  /** Saturation boost so pale stops survive additive blending (see enrich()). */
  enrich: number;
  shimmerRate: number;
  glowGain: number;
}

export const LOOKS: readonly Look[] = [
  { id: "natural", name: "Natural", stops: null, enrich: 1.6, shimmerRate: 1, glowGain: 1 },
  // Cool white and pale blue, with a slower shimmer.
  { id: "moonlight", name: "Moonlight", stops: ["#e2f6fb", "#e2f1fa", "#f1f8ff", "#bdd7f5", "#a9b9ca", "#9fb8b4"], enrich: 1.25, shimmerRate: 0.55, glowGain: 1 },
  // Warm gold and amber, with a stronger glow.
  { id: "ember", name: "Ember", stops: ["#f9ecaf", "#fede8e", "#ffca7c", "#f9a04a", "#d1966d", "#b49a5a"], enrich: 1.1, shimmerRate: 1, glowGain: 1.4 },
  // Pure white points, no gradient.
  { id: "monochrome", name: "Monochrome", stops: ["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#e8e8e8", "#bdbdbd"], enrich: 0, shimmerRate: 1, glowGain: 1 },
];

export const ASTILBE = "#d8b89c";

export function lookById(id: LookId): Look {
  return LOOKS.find((l) => l.id === id) ?? LOOKS[0]!;
}

/** The look's gradient as hex stops, before any colour overrides. */
export function lookStops(look: Look, flower: FlowerPreset): Stops {
  if (look.stops) return look.stops;
  const c = flower.colors;
  return [c.centre, c.inner, c.middle, c.outer, ASTILBE, c.foliage];
}

/**
 * Linear RGB stops for the shader. A centre or edge override replaces that
 * end of the gradient and pulls its neighbouring stop part of the way, so
 * the ramp stays smooth.
 */
export function gradientStops(look: Look, flower: FlowerPreset, centre: string | null, edge: string | null): RGB[] {
  const [c0, c1, c2, c3, comp, leaf] = lookStops(look, flower);
  const stops: RGB[] = [
    centre ? hexToLinear(centre) : hexToLinear(c0),
    centre ? mixLinear(c1, centre, 0.5) : hexToLinear(c1),
    edge ? mixLinear(c2, edge, 0.35) : hexToLinear(c2),
    edge ? hexToLinear(edge) : hexToLinear(c3),
    hexToLinear(comp),
    hexToLinear(leaf),
  ];
  return stops.map((s) => enrich(s, look.enrich));
}
