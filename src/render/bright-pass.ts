// The bloom's bright pass, box-filtered for exports above screen size.
//
// UnrealBloomPass thresholds one bilinear tap per pixel of its half-size
// buffer. On screen that tap averages a 2x2 block of the frame. An export
// keeps the bloom at screen size, so the glow reaches as far as it does on
// screen, but at 4K one tap then averages a 2x2 block out of every 5x5:
// sparse bright points pass the threshold more often, and a 4K export glowed
// 12-24% brighter than the screen. Averaging the whole footprint before the
// threshold gives the bloom what it sees on screen.
//
// Adapted from three.js's LuminosityHighPassShader (MIT, Copyright © 2010-2026
// three.js authors; see THIRD_PARTY_NOTICES.txt).

import { ShaderMaterial, Vector2 } from "three";
import type { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { LuminosityHighPassShader } from "three/addons/shaders/LuminosityHighPassShader.js";

const MAX_TAPS = 6;

const FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec3 defaultColor;
uniform float defaultOpacity;
uniform float luminosityThreshold;
uniform float smoothWidth;
uniform int uTaps;       // taps per side: 1 on screen
uniform vec2 uFootprint; // one bright-pass pixel, in uv

varying vec2 vUv;

void main() {
  vec4 texel = vec4(0.0);
  for (int j = 0; j < ${MAX_TAPS}; j++) {
    if (j >= uTaps) break;
    for (int i = 0; i < ${MAX_TAPS}; i++) {
      if (i >= uTaps) break;
      vec2 o = (vec2(float(i), float(j)) + 0.5) / float(uTaps) - 0.5;
      texel += texture2D(tDiffuse, vUv + o * uFootprint);
    }
  }
  texel /= float(uTaps * uTaps);
  float v = luminance(texel.xyz);
  vec4 outputColor = vec4(defaultColor.rgb, defaultOpacity);
  float alpha = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
  gl_FragColor = mix(outputColor, texel, alpha);
}`;

export interface BrightPass {
  /**
   * Matches the bright pass to a frame `scale` times the bloom's size
   * (`width` x `height`, the screen's drawing buffer). 1 restores the
   * stock single tap.
   */
  match(scale: number, width: number, height: number): void;
}

export function boxBrightPass(bloom: UnrealBloomPass): BrightPass {
  const uniforms = bloom.highPassUniforms as Record<string, { value: unknown }>;
  const taps = { value: 1 };
  const footprint = { value: new Vector2(1, 1) };
  uniforms.uTaps = taps;
  uniforms.uFootprint = footprint;
  bloom.materialHighPassFilter.dispose();
  bloom.materialHighPassFilter = new ShaderMaterial({
    name: "BoxedLuminosityHighPass",
    uniforms,
    vertexShader: LuminosityHighPassShader.vertexShader,
    fragmentShader: FRAG,
  });
  return {
    match(scale, width, height) {
      // One bright-pass pixel spans 2 * scale frame texels a side, and one
      // bilinear tap averages 2.
      taps.value = Math.min(MAX_TAPS, Math.max(1, Math.ceil(scale - 1e-3)));
      footprint.value.set(1 / Math.round(width / 2), 1 / Math.round(height / 2));
    },
  };
}
