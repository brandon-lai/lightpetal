// Packs a flower preset into the vec4 uniforms the vertex shader reads.
// The layout is documented at the top of flower.vert.glsl.

import { Vector4 } from "three";
import type { DandelionPreset, FlowerPreset, LayeredPreset } from "../flower/schema";

const D2R = Math.PI / 180;

export interface FlowerUniformValues {
  uForm: number;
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
  uBack: Vector4;
  uSepal: Vector4;
  uSepal2: Vector4;
  uStem: Vector4;
  uRecept: Vector4;
  uSeed: Vector4;
  uSeed2: Vector4;
  uPappus: Vector4;
  uHead: Vector4;
  uFrame: number;
}

const FORMS = { layered: 0, dandelion: 1 } as const;

const CENTRE_TYPES = { closedBud: 0, fullCentre: 1, none: 2 } as const;

export function packFlower(p: FlowerPreset, rotation = 0): FlowerUniformValues {
  const zero = () => new Vector4();
  // What every form shares; the rest stays zero unless the form uses it.
  const u: FlowerUniformValues = {
    uForm: FORMS[p.form],
    uPet: zero(),
    uRim: zero(),
    uSz: zero(),
    uDrop: zero(),
    uCup: zero(),
    uEdge: zero(),
    uEdge2: new Vector4(0, 0, 0, p.light.gain),
    uOpen: zero(),
    uClosed: zero(),
    uCentre: zero(),
    uSwirl: zero(),
    uMotion: new Vector4(p.motion.drift, p.motion.breath, 0, 0),
    uShape2: zero(),
    uBack: zero(),
    uSepal: new Vector4(p.sepals.count, p.sepals.length, p.sepals.width, p.sepals.angleDegrees * D2R),
    uSepal2: new Vector4(p.sepals.bendDegrees * D2R, p.sepals.reflex, p.sepals.lobes, 0),
    uStem: new Vector4(p.stem.radius, p.stem.length, p.stem.lean, 0),
    uRecept: new Vector4(p.receptacle.radius, p.receptacle.length, 0, 0),
    uSeed: zero(),
    uSeed2: zero(),
    uPappus: zero(),
    uHead: zero(),
    uFrame: p.scale,
  };
  return p.form === "dandelion" ? packDandelion(p, rotation, u) : packLayered(p, rotation, u);
}

function packLayered(p: LayeredPreset, rotation: number, u: FlowerUniformValues): FlowerUniformValues {
  const nC = p.centre.type === "none" ? 0 : p.centre.petals;
  return {
    ...u,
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
    uShape2: new Vector4(p.swirls.scale, p.shape.irregularity, p.shape.twistDegrees * D2R, p.opening.innerReach),
    uBack: new Vector4(p.underside.bowl, p.underside.baseRadius, p.underside.tipDegrees * D2R, p.underside.backsFromDegrees * D2R),
  };
}

function packDandelion(p: DandelionPreset, rotation: number, u: FlowerUniformValues): FlowerUniformValues {
  return {
    ...u,
    uPet: new Vector4(p.seeds.count, p.seeds.spiralDegrees * D2R, 0, rotation),
    uSeed: new Vector4(p.seeds.reachDegrees * D2R, p.seeds.irregularity, p.opening.closedDegrees * D2R, p.opening.spread),
    uSeed2: new Vector4(p.achene.length, p.achene.radius, p.beak.length, 0),
    uPappus: new Vector4(p.pappus.bristles, p.pappus.length, p.pappus.spreadDegrees * D2R, p.pappus.curlDegrees * D2R),
    uHead: new Vector4(p.opening.closedHeight, p.opening.height, 0, 0),
  };
}
