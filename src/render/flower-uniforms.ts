// Packs a flower preset into the vec4 uniforms the vertex shader reads.
// The layout is documented at the top of flower.vert.glsl.

import { Vector4 } from "three";
import type { FlowerPreset } from "../flower/schema";

const D2R = Math.PI / 180;

export interface FlowerUniformValues {
  uPet: Vector4;
  uRim: Vector4;
  uSz: Vector4;
  uDrop: Vector4;
  uCup: Vector4;
  uEdge: Vector4;
  uEdge2: Vector4;
  uOpen: Vector4;
  uClosed: Vector4;
  uCentre: Vector4;
  uSwirl: Vector4;
  uMotion: Vector4;
  uShape2: Vector4;
  uFrame: number;
}

const CENTRE_TYPES = { closedBud: 0, fullCentre: 1, none: 2 } as const;

export function packFlower(p: FlowerPreset, rotation = 0): FlowerUniformValues {
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  return {
    uPet: new Vector4(p.petals.count, p.petals.spiralDegrees * D2R, nC, rotation),
    uRim: new Vector4(p.shape.rimPolarDegrees[0] * D2R, p.shape.rimPolarDegrees[1] * D2R, p.shape.rimPolarCurve, p.shape.flatten),
    uSz: new Vector4(p.shape.petalWidthDegrees[0] * D2R, p.shape.petalWidthDegrees[1] * D2R, p.shape.widthCurve, p.shape.flare),
    uDrop: new Vector4(p.shape.sideDropDegrees[0] * D2R, p.shape.sideDropDegrees[1] * D2R, p.shape.bandDegrees[0] * D2R, p.shape.bandDegrees[1] * D2R),
    uCup: new Vector4(p.cupDepth[0], p.cupDepth[1], p.cupCurve, p.shape.height),
    uEdge: new Vector4(p.edge.ruffle[0], p.edge.ruffle[1], p.edge.ruffleWaves, p.edge.noise),
    uEdge2: new Vector4(p.edge.crepe, p.edge.jitter, p.edge.translucency, p.light.gain),
    uOpen: new Vector4(p.opening.order === "outsideIn" ? 1 : -1, p.opening.spread, p.opening.closedPolarDegrees[0] * D2R, p.opening.closedPolarDegrees[1] * D2R),
    uClosed: new Vector4(p.opening.closedRadius, p.opening.closedHeight, CENTRE_TYPES[p.centre.type], p.centre.radius),
    uCentre: new Vector4(p.centre.height, p.centre.rimPolarDegrees[0] * D2R, p.centre.rimPolarDegrees[1] * D2R, p.centre.petalDegrees * D2R),
    uSwirl: new Vector4(p.swirls.count, p.swirls.extent, p.swirls.offset, p.swirls.tiltDegrees * D2R),
    uMotion: new Vector4(p.motion.drift, p.motion.breath, 0, 0),
    uShape2: new Vector4(p.swirls.scale, p.shape.irregularity, p.shape.twistDegrees * D2R, p.opening.innerReach),
    uFrame: p.shape.scale,
  };
}
