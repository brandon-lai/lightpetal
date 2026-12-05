// Lightpetal flower fragment shader: colour from the centre-to-edge gradient,
// and shimmer from each particle's seed and the clock.

precision highp float;
precision highp int;

in float vT;
in float vLight;
in float vSeed;
in float vKind;
in float vRim;
in float vTint;
in float vRipple;

uniform float uClock;
uniform float uShimmer;     // 0 steady .. 1 sparkling
uniform float uShimmerRate; // look preset: Moonlight is slower
uniform float uSparkle;     // 0 under reduced motion
uniform float uLoopT;       // > 0 while recording a seamless loop
uniform float uBloom;
uniform float uGather;
uniform float uExposure;
uniform vec3 uCol[6];       // centre, inner, middle, outer, companion, foliage (linear)

out vec4 outColor;

const float TAU = 6.28318530718;

uint lowbias32(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

float hash(uint s, uint j) {
  return float(lowbias32(s ^ (j * 0x9e3779b9u))) * (1.0 / 4294967296.0);
}

// In loop recording, every rate snaps to a whole number of cycles per loop so
// the last frame meets the first.
float loopRate(float r) {
  if (uLoopT <= 0.0) return r;
  float cycles = max(1.0, floor(r * uLoopT / TAU + 0.5));
  return cycles * TAU / uLoopT;
}

vec3 gradient(float t) {
  // centre -> inner -> middle -> outer
  if (t < 0.12) return mix(uCol[0], uCol[1], t / 0.12);
  if (t < 0.55) return mix(uCol[1], uCol[2], (t - 0.12) / 0.43);
  return mix(uCol[2], uCol[3], smoothstep(0.55, 1.0, t));
}

void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  // Every point is the same crisp dot: a tight Gaussian, clipped to its square.
  const float SHARP = 4.6;
  float a = (exp(-r2 * SHARP) - exp(-SHARP)) / (1.0 - exp(-SHARP));

  uint s = uint(vSeed * 16777216.0);

  bool companion = vKind > 1.5 && vKind < 2.5;
  bool petal = vKind < 1.5 || (vKind > 4.5 && vKind < 5.5);
  vec3 col = companion ? uCol[4] : gradient(vT);
  // While closed, the whole bud is green-white.
  if (petal) col = mix(uCol[0], col, smoothstep(0.0, 0.35, uBloom));
  // Sepals and stem are green; a petal's back greens toward its base.
  col = mix(col, uCol[5], vTint);
  // Light catching an edge runs a little whiter than the face.
  col = mix(col, vec3(1.0), 0.18 * vRim);

  // Shimmer: each particle twinkles at its own rate and phase. The centre is
  // slow and gentle.
  float rate = (0.35 + 1.1 * hash(s, 5u)) * uShimmerRate * (vKind > 0.5 && vKind < 1.5 ? 0.45 : 1.0);
  float phase = hash(s, 7u) * TAU;
  float tw = 0.5 + 0.5 * sin(uClock * loopRate(rate) + phase);
  float depth = uShimmer * (vKind > 0.5 && vKind < 1.5 ? 0.35 : 0.6);
  float shimmer = 1.0 - depth * tw * tw;

  // A rare bright sparkle: about 2% of points, each lighting up briefly.
  float sp = 0.0;
  if (uSparkle > 0.0 && hash(s, 11u) < 0.02) {
    float srate = loopRate(0.21 + 0.25 * hash(s, 13u));
    float x = sin(uClock * srate + hash(s, 17u) * TAU);
    sp = pow(max(x, 0.0), 90.0) * 2.4 * uSparkle * uShimmer;
  }

  float bright = vLight * (shimmer + sp) + vRipple * 0.9 * vLight * 2.0 + vRipple * 0.05;
  outColor = vec4(col * bright * a * uExposure, 1.0);
}
