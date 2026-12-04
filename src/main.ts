import "./styles/main.css";
import { MathUtils } from "three";
import { flowerById } from "./flower/library";
import { enrich, hexToLinear } from "./render/color";
import { DEFAULT_POLAR, Stage } from "./render/stage";

function hasWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const q = new URLSearchParams(location.search);

if (!hasWebGL2()) {
  document.documentElement.classList.add("no-webgl");
} else {
  const stage = new Stage(canvas);
  const preset = flowerById(q.get("flower"));
  const seed = Number(q.get("seed")) || 424242;
  const count = Number(q.get("n")) || 80000;
  stage.setFlower(preset, seed, count);
  const c = preset.colors;
  stage.setColors([c.centre, c.inner, c.middle, c.outer, "#D8B89C"].map((h) => enrich(hexToLinear(h), 1.6)));
  stage.uniforms.uBloom.value = Number(q.get("bloom") ?? 1);
  stage.uniforms.uExposure.value = Number(q.get("exp") ?? 0.5);
  stage.bloom.strength = Number(q.get("glow") ?? 0.45);
  stage.controls.autoRotate = false;
  const az = MathUtils.degToRad(Number(q.get("az") ?? 0));
  const el = q.has("el") ? MathUtils.degToRad(Number(q.get("el"))) : DEFAULT_POLAR;
  stage.setView(az, el, Number(q.get("zoom") ?? 1));

  let frame = 0;
  const start = performance.now();
  const draw = () => {
    const t = (performance.now() - start) / 1000;
    stage.uniforms.uClock.value = t;
    stage.controls.update();
    stage.render(t, Math.floor(t * 24));
    frame++;
  };
  const loop = () => {
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  addEventListener("resize", () => stage.resize());
  // Debug hooks for tuning captures; removed from the shipped entry in Phase 3.
  const merge = (a: any, b: any): any => {
    if (Array.isArray(b) || typeof b !== "object" || b === null) return b;
    const out: any = { ...a };
    for (const key of Object.keys(b)) out[key] = merge(a?.[key], b[key]);
    return out;
  };
  const variant = (patch: object, n = count) => {
    stage.setFlower(merge(preset, patch), seed, n);
  };
  Object.assign(window, { __lp: { stage, draw, variant, preset, get frame() { return frame; } } });
}
