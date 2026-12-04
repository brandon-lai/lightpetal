// Final pass: soft tone curve, the #050505 ground, and film grain that lives
// in the shadows so it sits under the glow rather than on top of it.

uniform sampler2D tDiffuse;
uniform float uFrame;
uniform vec3 uGround;   // display-referred background (sRGB 0..1)
uniform float uGrain;
uniform float uGrainScale; // >1 when exporting above screen size, so grain keeps its size
uniform float uWhite;

varying vec2 vUv;

uint lowbias32(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

float noise(uvec2 p, uint f) {
  return float(lowbias32(p.x + lowbias32(p.y + lowbias32(f)))) * (1.0 / 4294967296.0);
}

vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec3 hdr = texture2D(tDiffuse, vUv).rgb;
  // A soft shoulder: dense light rolls toward white instead of clipping.
  vec3 mapped = 1.0 - exp(-hdr * uWhite);
  vec3 c = toSRGB(mapped);
  // Light adds onto the near-black ground.
  vec3 outc = uGround + c * (1.0 - uGround);

  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  uvec2 px = uvec2(gl_FragCoord.xy / uGrainScale);
  uint f = uint(uFrame);
  float g = (noise(px, f) + noise(px + 7919u, f + 31u)) - 1.0;
  outc += g * uGrain * (1.0 - smoothstep(0.03, 0.4, l));
  // Dither against banding in the glow.
  outc += (noise(px, 977u) - 0.5) / 255.0;
  gl_FragColor = vec4(outc, 1.0);
}
