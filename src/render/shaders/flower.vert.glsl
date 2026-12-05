// Lightpetal flower vertex shader.
//
// Every particle carries only (petal, u, v, seed). Its position is rebuilt
// here each frame from the flower preset uniforms and one bloom value, so the
// whole life of the flower (motes, bud, opening, holding, fading) runs on the
// GPU.
//
// Petal model: each petal is a spherical cap on a dome (a nested "shingle").
// Its free rim is the cap's outer edge, and only a band just inside the rim is
// sampled, because the rest lies under the petals nearer the centre. The rim
// is lifted off the dome (the cup), so each rim stands proud of the petal
// beneath it, and that petal's deep, dim band reads as the crease under the
// edge. Method notes and sources are in CREDITS.md.

precision highp float;
precision highp int;

in vec4 position; // x: petal index (-1 = companion), y: u in [-1, 1], z: v in [0, 1], w: seed in [0, 1)

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;

uniform float uClock;     // loop-safe clock for shimmer, drift and breathing
uniform float uGather;    // 0 = scattered motes, 1 = assembled bud or flower
uniform float uBloom;     // 0 = closed bud, 1 = full bloom
uniform float uFade;      // 0 = fresh, 1 = fallen and dark (loop mode)
uniform float uHold;      // 0..1 breathing amplitude once the bloom is held
uniform float uDark;      // 0..1 progress through the dark opening phase
uniform float uMoteGlow;  // brightness of the scattered motes

uniform float uPixelScale; // drawing-buffer px per world unit at distance 1
uniform float uDpr;
uniform float uFlowerStart; // buffer index of the first flower particle (companions come first)
uniform float uMotes;       // how many flower particles show as motes in the dark
uniform float uSize;
uniform float uDensity;     // (80,000 / drawn count)^0.4: fewer points, each larger
uniform float uDrift;
uniform float uCompanions;

uniform vec3 uRayO;
uniform vec3 uRayD;
uniform float uPush;      // 0..1, eased on the CPU so parted points settle back
uniform float uPushRadius;
uniform vec4 uRipple;     // xyz origin, w age in seconds (negative = none)

// Flower preset, packed (see src/render/flower-uniforms.ts).
uniform vec4 uPet;     // count, spiral (rad), centre petals, rotation (rad)
uniform vec4 uRim;     // rim polar inner, outer (rad), polar curve, flatten
uniform vec4 uSz;      // petal width inner, outer (rad of azimuth), width curve, outer flare
uniform vec4 uDrop;    // side drop inner, outer (rad), band inner, outer (rad)
uniform vec4 uCup;     // cup inner, cup outer, cup curve, height offset
uniform vec4 uEdge;    // ruffle inner, ruffle outer, ruffle waves, edge noise
uniform vec4 uEdge2;   // crepe, jitter, translucency, light gain
uniform vec4 uOpen;    // order (+1 outside-in, -1 inside-out), spread, closed polar inner, outer (rad)
uniform vec4 uClosed;  // closed radius, closed height, centre type, centre radius
uniform vec4 uCentre;  // centre height, centre polar inner, outer (rad), centre petal radius (rad)
uniform vec4 uSwirl;   // count, extent (0..1 of rings), offset, tilt (rad)
uniform vec4 uMotion;  // drift scale, breath scale, unused, unused
uniform vec4 uShape2;  // swirl scale, irregularity, twist (rad), inner reach
uniform float uFrame;   // the preset's overall scale (shape.scale); 1 = the ranunculus
uniform vec4 uBody;    // body radius (of the dome), light leaking through it, 0, 0
uniform vec3 cameraPosition;

out float vT;        // 0 = centre .. 1 = outermost edge (colour gradient coordinate)
out float vLight;    // geometric brightness before shimmer
out float vSoft;     // 0 crisp .. 1 soft
out float vSeed;
out float vKind;     // 0 petal, 1 centre, 2 companion, 3 mote
out float vRim;      // 1 on the rim line, 0 deep in the face
out float vRipple;

const float PI = 3.14159265359;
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

vec3 sph(float th, float ph) {
  return vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph));
}

vec3 rotAxis(vec3 v, vec3 k, float a) {
  float c = cos(a);
  float s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

const float BUD_LIGHT = 0.16;

float smooth01(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}

// Ring position of petal k: 0 at the centre's edge, 1 at the outermost petal.
float ringT(float k) {
  return clamp((k - uPet.z) / max(uPet.x - uPet.z - 1.0, 1.0), 0.0, 1.0);
}

// A fixed random number per petal.
float petalHash(float k, uint salt) {
  return hash(uint(k) * 747796405u + 7u, salt);
}

// Rose: the inner rings split into swirls, each a small rosette of its own.
bool isSwirled(float k) {
  return uSwirl.x > 0.5 && ringT(k) < uSwirl.y;
}

// Azimuth of a petal's middle. A swirled petal is numbered within its own
// swirl, so each swirl is a golden-angle spiral and its petals do not pile up
// on two sides (every fourth petal of one spiral is 190 degrees on, not 137.5).
// Irregularity (peony) loosens the spiral.
float petalPhi(float k) {
  float phi = k * uPet.y;
  if (isSwirled(k)) {
    float g = mod(k - uPet.z, uSwirl.x);
    phi = floor((k - uPet.z) / uSwirl.x) * uPet.y + g * 2.39996;
  }
  return phi + uPet.w + uShape2.y * (petalHash(k, 1u) - 0.5) * 0.5;
}

float petalHalfWidth(float k, float t) {
  return 0.5 * mix(uSz.x, uSz.y, pow(t, uSz.z)) * (1.0 + uShape2.y * (petalHash(k, 2u) - 0.5) * 0.6);
}

float petalRimPolar(float k, float t) {
  return mix(uRim.x, uRim.y, pow(t, uRim.z)) + uShape2.y * (petalHash(k, 3u) - 0.5) * 0.25;
}

// Opening progress for a ring, with the per-ring delay.
float ringOpen(float t) {
  float spread = uOpen.y;
  float order = uOpen.x > 0.0 ? 1.0 - t : t;
  float delay = order * spread;
  return smooth01((uBloom - delay) / max(1.0 - spread, 0.05));
}

// How far ring t has opened: its staggered progress, capped by how far that
// ring opens at all. A peony's inner rings stay cupped into a mound.
float petalOpen(float t) {
  return ringOpen(t) * mix(uShape2.w, 1.0, smooth01(t));
}

// Rim polar angle of petal j at azimuth phi, or -1 outside the petal's span.
float rimAt(float j, float phi, out float uj) {
  float tj = ringT(j);
  float d = mod(phi - petalPhi(j) + PI, TAU) - PI;
  uj = d / petalHalfWidth(j, tj);
  if (abs(uj) >= 1.0) return -1.0;
  float oj = petalOpen(tj);
  float th0 = mix(mix(uOpen.z, uOpen.w, tj), petalRimPolar(j, tj), oj);
  return th0 - mix(uDrop.x, uDrop.y, tj) * (1.0 - sqrt(1.0 - uj * uj)) + uShape2.z * 0.5 * uj;
}

// How much of a point on petal k at (th, phi) lies under a petal nearer the
// centre (x), and its polar distance outward from the nearest such rim (y).
// In a golden-angle spiral the petals that overlap k are k minus a Fibonacci
// number, so seven checks find them. Covered points are dimmed, not removed:
// a thin petal lets some light through. The distance gives the crease, the
// shadow a rim casts on the petal just outside it.
// A swirled petal is covered only by petals of its own swirl, which are
// numbered every `count` petals; a swirl and the cup around it do not cover
// each other.
vec2 coverAt(float k, float th, float phi) {
  float cover = 0.0;
  float gap = 1.0;
  bool sk = isSwirled(k);
  float stride = sk ? uSwirl.x : 1.0;
  for (int f = 0; f < 7; f++) {
    float j = k - stride * float(f == 0 ? 2 : f == 1 ? 3 : f == 2 ? 5 : f == 3 ? 8 : f == 4 ? 13 : f == 5 ? 21 : 34);
    if (j < uPet.z) break;
    if (isSwirled(j) != sk) continue;
    float uj;
    float tr = rimAt(j, phi, uj);
    if (tr > 0.0) {
      float inside = 1.0 - smoothstep(0.8, 1.0, abs(uj));
      cover = max(cover, smoothstep(0.0, 0.012, tr - th) * inside);
      if (th > tr) gap = min(gap, mix(1.0, th - tr, inside));
    }
  }
  return vec2(cover, gap);
}

// The flower's body: the packed inner petals form a dome that light from
// behind cannot cross, so a point whose line of sight to the camera runs
// through that dome is hidden, all but the little light a thin petal lets
// through. Without this, rings on the far side of the dome stack up into a
// bright limb and the flower reads as a glowing ball.
// Takes the point and the camera in the flower's own (unscaled) space.
float bodyOcclusion(vec3 p, vec3 cam) {
  float o = ringOpen(0.5);
  float a = uBody.x * mix(uClosed.x, 1.0, o);
  float b = a * mix(1.0, uRim.w, o);
  vec3 sc = vec3(1.0 / a, 1.0 / b, 1.0 / a);
  vec3 q = (p - vec3(0.0, mix(uClosed.y, uCup.w, o), 0.0)) * sc;
  vec3 d = (cam - p) * sc;
  float s = -dot(q, d) / dot(d, d);
  if (s <= 0.0) return 0.0;
  float m = length(q + d * min(s, 1.0));
  return 1.0 - smoothstep(0.86, 1.0, m);
}

// Position on petal k at (u, v) for opening o. Returns the normal in n, the
// ring coordinate in t and the rim weight in rim.
//
// A petal spans an arc of azimuth. Its rim follows a line of latitude across
// the middle and turns inward at the sides, where the petal tucks under its
// neighbours, so overlapping rims read as near-concentric contour lines. The
// visible band runs from the rim toward the centre, sloping down from the
// raised rim to the dome (the cup), which leaves a dim crease just outside
// the next rim in.
vec3 petalPoint(float k, float u, float v, float o, uint s, out vec3 n, out float t, out float rim, out vec2 cover) {
  t = ringT(k);

  float phi0 = petalPhi(k);
  float thOpen = petalRimPolar(k, t);
  float thClosed = mix(uOpen.z, uOpen.w, t);
  float th0 = mix(thClosed, thOpen, o);

  float halfW = petalHalfWidth(k, t);
  float drop = mix(uDrop.x, uDrop.y, t);
  float band = mix(uDrop.z, uDrop.w, t);
  float petalPhase = float(lowbias32(uint(k) * 747796405u + 1u) & 4095u) * 0.0015;

  float au = min(abs(u), 1.0);
  float side = 1.0 - sqrt(max(1.0 - au * au, 0.0));
  // Ragged edge noise (peony) notches the outline itself.
  float rag = uEdge.w * (0.6 * sin(u * 9.0 + petalPhase * 7.0) + 0.4 * sin(u * 21.0 + petalPhase * 13.0));
  // Twist (rose): the rim climbs from one side of the petal to the other, so
  // overlapping rims read as a spiral rather than as rings.
  float thRim = th0 - drop * side - abs(rag) * 0.045 + uShape2.z * 0.5 * u;
  float th = thRim - v * band;
  float ph = phi0 + u * halfW;
  vec3 dir = sph(th, ph);

  float R = mix(uClosed.x, 1.0, o) * (1.0 + uSz.w * smoothstep(0.6, 1.0, t) * o);
  float cupT = mix(uCup.x, uCup.y, pow(t, uCup.z));
  float cup = cupT * mix(0.3, 1.0, o) * (1.0 - 0.55 * side);
  float w = 1.0 - v;
  float ruffleAmp = mix(uEdge.x, uEdge.y, smoothstep(0.55, 1.0, t)) * mix(0.25, 1.0, o);
  float wav = sin(u * uEdge.z * 3.14159 + petalPhase * 5.0) + 0.35 * sin(u * uEdge.z * 8.5 + petalPhase * 11.0);
  float lift = cup * w * w + ruffleAmp * wav * w * w * w;
  vec3 p = dir * R * (1.0 + lift);

  vec3 eTh = vec3(cos(th) * cos(ph), -sin(th), cos(th) * sin(ph));
  vec3 ePh = vec3(-sin(ph), 0.0, cos(ph));

  // Rose: the inner rings form several small rosettes (the quarters of an
  // old garden rose). Each is this same dome shrunk about its top, leaned
  // outward and moved off the axis toward its own side.
  if (isSwirled(k)) {
    float g = mod(k - uPet.z, uSwirl.x);
    float beta = g * TAU / uSwirl.x + uPet.w;
    vec3 toward = vec3(cos(beta), 0.0, sin(beta));
    vec3 axis = vec3(sin(beta), 0.0, -cos(beta));
    vec3 top = vec3(0.0, R, 0.0);
    p = rotAxis((p - top) * uShape2.x, axis, uSwirl.w) + top + toward * uSwirl.z * R;
    dir = rotAxis(dir, axis, uSwirl.w);
    eTh = rotAxis(eTh, axis, uSwirl.w);
  }

  // A closed bud is round; the open flower settles into a flatter dome.
  float flatK = mix(1.0, uRim.w, o);
  p.y = p.y * flatK + mix(uClosed.y, uCup.w, o);

  // The face rises toward the rim, so it tilts toward the centre.
  float slope = 2.0 * cup * w / max(band, 0.02);
  n = normalize(dir - eTh * slope);
  n.y /= max(flatK, 0.2);
  n = normalize(n);

  rim = 1.0 - smoothstep(0.0, 0.1, v);
  cover = coverAt(k, th, ph);
  return p;
}

// The closed centre: small incurved petals wrapped into a button.
vec3 centrePoint(float k, float u, float v, uint s, out vec3 n, out float rim) {
  float nC = max(uPet.z, 1.0);
  float tb = k / max(nC - 1.0, 1.0);
  float phi = k * uPet.y + uPet.w;
  float rb = uClosed.w;
  bool full = uClosed.z > 0.5;

  float thRim = mix(uCentre.y, uCentre.z, tb);
  float rho = uCentre.w * mix(0.75, 1.0, tb);
  float psi = u * 1.75;
  float d = rho * (1.0 - v * 0.85);
  if (full) {
    // A full centre (peony) is a mound of crumpled petaloids: loosely placed,
    // with frilled edges that catch the light in short broken arcs.
    phi += (petalHash(k, 6u) - 0.5) * 0.9 * uShape2.y;
    thRim += (petalHash(k, 7u) - 0.5) * 0.35 * uShape2.y;
    float ph = petalHash(k, 5u) * TAU;
    d *= 1.0 + (0.08 + 0.3 * uEdge.w) * (0.6 * sin(psi * 6.0 + ph) + 0.4 * sin(psi * 13.0 + ph * 2.3)) * (1.0 - v);
  }
  // The petal hangs from its rim, so the cap centre lies below it.
  float thC = thRim + rho;
  vec3 c = sph(thC, phi);
  vec3 eTh = vec3(cos(thC) * cos(phi), -sin(thC), cos(thC) * sin(phi));
  vec3 ePh = vec3(-sin(phi), 0.0, cos(phi));
  vec3 tang = cos(psi) * (-eTh) + sin(psi) * ePh;
  vec3 dir = cos(d) * c + sin(d) * tang;
  float q = d / rho;
  // Incurved: the rim tucks in over the centre. Type 1 (a full, crumpled
  // centre) is rougher.
  float crumple = full ? 0.06 * sin(psi * 9.0 + k * 1.3) * q : 0.0;
  vec3 p = dir * rb * (1.0 - 0.10 * q * q + crumple);
  p.y = p.y * 0.92 + uCentre.x;
  n = normalize(dir + tang * 0.25 * q);
  rim = 1.0 - smoothstep(0.0, 0.1, v);
  return p;
}

// Astilbe sprays behind the flower, after the dried plumes in the reference
// arrangement: each plume is a leaning, nodding axis with short side
// branches, and each branch is a spike of tiny floret clusters on a bare
// stalk. The sprays are a backdrop: they are laid out in the camera's frame
// (R right, U up, B away), so however the flower is turned they rise behind
// it and never swing in front of it.
// Per plume: x and base y in the screen plane, plume length, depth behind.
const vec4 PLUME_A[4] = vec4[4](
  vec4(-1.26, 0.02, 1.25, 1.00),
  vec4(-0.52, 0.72, 1.00, 1.65),
  vec4(0.58, 0.52, 1.32, 1.30),
  vec4(1.36, -0.34, 1.12, 0.85)
);
// Per plume: lean, nod (outward bend that grows toward the tip), seed, unused.
const vec4 PLUME_B[4] = vec4[4](
  vec4(0.20, 0.30, 3.0, 0.0),
  vec4(0.03, 0.05, 7.0, 0.0),
  vec4(-0.06, 0.14, 11.0, 0.0),
  vec4(0.24, 0.38, 5.0, 0.0)
);
const float BRANCHES = 16.0;
const float FLORETS = 7.0;

vec3 companionPoint(float u, float v, uint s, out vec3 n, out float tk) {
  vec3 cd = normalize(cameraPosition - vec3(0.0, 0.2, 0.0));
  vec3 U = normalize(vec3(0.0, 1.0, 0.0) - cd * cd.y);
  vec3 R = normalize(cross(U, cd));
  vec3 B = -cd;
  int pi = int(min(floor(hash(s, 31u) * 4.0), 3.0));
  vec4 A = PLUME_A[pi];
  vec4 Bp = PLUME_B[pi];
  uint ps = uint(Bp.z);
  float sgn = sign(A.x);
  float len = A.z;
  vec3 base = vec3(0.0, 0.2, 0.0) + R * A.x + U * A.y + B * A.w;
  vec3 p;
  vec3 radial = R;
  float roll = hash(s, 41u);
  if (roll < 0.10) {
    // Stem: a thin stalk below the plume, fading into the dark.
    float a = v;
    p = base - U * (0.85 * a) - R * sgn * 0.06 * a * a;
    p += (vec3(hash(s, 53u), hash(s, 59u), hash(s, 61u)) - 0.5) * 0.004;
    tk = 0.0;
    n = cd;
    return p;
  }
  float a;
  float w;
  float b;
  if (roll < 0.19) {
    // The terminal spike and the bare axis between branches.
    a = roll < 0.16 ? 0.84 + 0.16 * v : v * 0.84;
    w = 0.0;
    b = -1.0;
  } else {
    b = floor(hash(s, 43u) * BRANCHES);
    a = (b + 0.25 + 0.5 * hash(ps + uint(b), 3u)) / BRANCHES * 0.84;
    float f = floor(hash(s, 47u) * FLORETS);
    // Florets crowd the outer two thirds of each branch; a few points trace
    // the bare stalk near the axis.
    w = hash(s, 49u) < 0.08 ? v * 0.15 : 0.15 + 0.85 * (f + 0.5 + 0.3 * (hash(s, 51u) - 0.5)) / FLORETS;
  }
  float lean = Bp.x * a + Bp.y * a * a;
  vec3 axisPt = base + U * (len * a) + R * (sgn * len * lean);
  vec3 axisDir = normalize(U + R * (sgn * (Bp.x + 2.0 * Bp.y * a)));
  p = axisPt;
  float cluster = 0.012;
  if (b >= 0.0) {
    vec3 side = normalize(cross(axisDir, B));
    float phi = b * 2.39996 + float(pi) * 1.3 + (hash(ps + uint(b), 5u) - 0.5) * 0.7;
    radial = cos(phi) * side + sin(phi) * B * 0.8;
    // Lower branches are longer, so the plume tapers to a point.
    float lb = len * (0.33 * pow(1.0 - a / 0.84, 0.8) + 0.05) * (0.75 + 0.5 * hash(ps + uint(b), 9u));
    // Each branch leaves the axis at about 55 degrees and curves upward.
    p += lb * (radial * (0.8 * w - 0.22 * w * w) + axisDir * (0.5 * w + 0.32 * w * w));
    cluster = mix(0.030, 0.016, w) * (len / 1.2) * mix(1.0, 0.6, a);
  } else {
    cluster = mix(0.024, 0.010, smoothstep(0.84, 1.0, a));
  }
  // A floret is a small round cluster of points, denser at its heart, which
  // gives the plume its granular, crumbly texture.
  vec3 jit = normalize(vec3(hash(s, 53u), hash(s, 59u), hash(s, 61u)) * 2.0 - 1.0 + 1e-4);
  p += jit * sqrt(hash(s, 57u)) * cluster * (w > 0.14 || b < 0.0 ? 1.0 : 0.2);
  tk = 1.0;
  n = normalize(cd + 0.35 * radial);
  return p;
}

// Where a particle waits before it gathers: scattered beyond the frame edges,
// creeping inward through the dark phase.
vec3 motePoint(uint s, float drift) {
  float a = hash(s, 101u) * TAU;
  float z = hash(s, 103u) * 2.0 - 1.0;
  float rr = sqrt(1.0 - z * z);
  vec3 dir = vec3(rr * cos(a), z * 0.7, rr * sin(a));
  float r = mix(3.6, 2.4, uDark) + hash(s, 107u) * 1.2;
  vec3 p = dir * r + vec3(0.0, 0.3, 0.0);
  p += drift * vec3(sin(uClock * 0.11 + a * 3.0), sin(uClock * 0.07 + z * 5.0), cos(uClock * 0.09 + a * 2.0)) * 0.25;
  return p;
}

void main() {
  float k = position.x;
  float u = position.y;
  float v = position.z;
  uint s = uint(position.w * 16777216.0);
  vSeed = position.w;

  vec3 n = vec3(0.0, 1.0, 0.0);
  float t = 0.0;
  float rim = 0.0;
  float kind = 0.0;
  vec3 p;
  float baseLight;
  float sizeW;
  // Closed petals pack every point into a small bud, and additive light
  // piles up there until it is a white blob in a haze. Each petal's light is
  // scaled by how far it has opened, so the bud has the same surface
  // brightness as the open flower.
  float opened = 1.0;

  if (k < -0.5) {
    // Companion astilbe.
    kind = 2.0;
    float plumeFlag;
    p = companionPoint(u, v, s, n, plumeFlag);
    t = 1.0;
    // Stems are a faint line that fades out downward; plumes carry the light.
    baseLight = mix(0.09 * (1.0 - v), 0.34, plumeFlag) * uCompanions;
    sizeW = mix(0.7, 1.0, plumeFlag);
  } else if (k < uPet.z - 0.5) {
    kind = 1.0;
    p = centrePoint(k, u, v, s, n, rim);
    t = 0.0;
    // A full centre (peony) is a froth of frilled edges, so its rims carry
    // more of the light than a closed bud's.
    baseLight = uClosed.z > 0.5 ? mix(0.3, 1.25, rim) : mix(0.45, 1.0, rim);
    sizeW = 0.6;
    // A closed bud keeps its place while the rest opens; it sinks a touch
    // into the opened cup.
    p.y -= 0.04 * ringOpen(0.0);
    p *= mix(0.85, 1.0, smooth01(uBloom * 2.0));
    opened = smooth01(uBloom * 1.4);
  } else {
    float tk = ringT(k);
    float o = petalOpen(tk);
    // Loop mode: petals loosen as they fade.
    float loosen = uFade * (0.35 + 0.65 * hash(s, 211u));
    opened = ringOpen(tk);
    vec2 cover;
    p = petalPoint(k, u, v, min(o + loosen * 0.4, 1.25), s, n, t, rim, cover);
    // Face points dim with depth below the rim (the crease); rims are the line.
    float face = pow(1.0 - v, 1.4);
    float crease = smoothstep(0.0, 0.07, cover.y);
    baseLight = mix((0.036 + 0.15 * face) * mix(0.2, 1.0, crease), 1.5, rim) * mix(1.0, 0.08, cover.x);
    // Faces are a soft fill and rims a crisp line. Outer petals: sparser,
    // larger, softer.
    sizeW = mix(1.0, 1.45, smoothstep(0.65, 1.0, t)) * mix(2.2, 0.75, rim);
    // Slight jitter for the ruffle on the outer petals.
    vec3 jit = vec3(hash(s, 17u), hash(s, 19u), hash(s, 23u)) - 0.5;
    p += jit * uEdge2.y * smoothstep(0.55, 1.0, t);
  }
  if (kind < 1.5) baseLight *= uEdge2.w;

  // Breathing: a slow scale pulse about every 7 s once the bloom is held.
  float breath = 1.0 + uHold * uMotion.y * 0.012 * sin(uClock * TAU / 7.0);
  p *= breath;

  // Drift: small, slow, per particle.
  float dr = uDrift * uMotion.x;
  vec3 ph = vec3(hash(s, 61u), hash(s, 67u), hash(s, 71u)) * TAU;
  vec3 rate = 0.18 + vec3(hash(s, 73u), hash(s, 79u), hash(s, 83u)) * 0.22;
  p += dr * 0.012 * sin(uClock * rate + ph);
  // Wind: toward the windy end the whole flower sways a little on its stem.
  float sway = dr * uDrift * 0.03;
  if (sway > 0.0) {
    vec3 base = vec3(0.0, -0.8, 0.0);
    vec3 q = p - base;
    q = rotAxis(q, vec3(1.0, 0.0, 0.0), sway * sin(uClock * 0.23));
    q = rotAxis(q, vec3(0.0, 0.0, 1.0), sway * sin(uClock * 0.17 + 1.3));
    p = q + base;
  }

  // Gathering from (and dissolving into) scattered motes.
  uint ms = s;
  // The first few flower particles are the motes. Sampling is prefix-stable
  // and the auto-scale only trims the end, so these are always drawn.
  float id = float(gl_VertexID) - uFlowerStart;
  float isMote = step(0.0, id) * (1.0 - step(uMotes, id));
  float stagger = hash(ms, 109u);
  float g = smooth01((uGather * 1.6 - stagger * 0.6));
  vec3 m = motePoint(ms, 1.0);
  // Spiral in rather than fly straight.
  float swirl = (1.0 - g) * (1.4 + stagger);
  // The preset's scale shrinks a gathered flower about its base, never the
  // motes, so a flower switch (made while everything is scattered) shows no jump.
  float fr = kind < 1.5 ? uFrame : 1.0;
  vec3 pr = rotAxis(p, vec3(0.0, 1.0, 0.0), swirl) * fr;
  p = mix(m, pr, g);

  // Loop fade: particles drift down and away like drying petals.
  if (uFade > 0.0) {
    float f = smooth01(uFade * 1.4 - hash(s, 223u) * 0.4);
    p.y -= f * f * (0.6 + hash(s, 227u) * 1.6);
    p.xz *= 1.0 + f * 0.25 * hash(s, 229u);
    p += f * 0.08 * vec3(sin(uClock * 0.3 + ph.x), 0.0, cos(uClock * 0.27 + ph.y));
  }

  // Cursor push: points near the pointer ray part sideways, then settle back.
  if (uPush > 0.001) {
    vec3 rel = p - uRayO;
    float along = dot(rel, uRayD);
    vec3 perp = rel - uRayD * along;
    float dist = length(perp);
    // A Gaussian keeps the parting soft: the steepest compression is about
    // 2x, so the moved points do not pile up into a bright ring.
    float sigma = uPushRadius * 0.75;
    p += normalize(perp + 1e-5) * exp(-dist * dist / (sigma * sigma)) * uPushRadius * 0.45 * uPush;
  }

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float occ = kind < 0.5 || kind > 1.5 ? bodyOcclusion(p / uFrame, cameraPosition / uFrame) * (1.0 - uFade) : 0.0;

  // Lighting in view space: a soft key from the upper left, plus light
  // passing through thin petals seen edge-on (translucency).
  vec3 nv = normalize(mat3(modelViewMatrix) * n);
  vec3 vdir = normalize(-mv.xyz);
  vec3 L = normalize(vec3(-0.45, 0.8, 0.45));
  float lambert = 0.62 + 0.38 * max(dot(nv, L), 0.0);
  float facing = dot(nv, vdir);
  float front = mix(0.32, 1.0, smoothstep(-0.35, 0.3, facing));
  float trans = pow(1.0 - abs(facing), 2.0) * uEdge2.z * mix(0.4, 1.0, t) * (1.0 - 0.6 * smoothstep(0.8, 1.0, t));
  float light = baseLight * lambert * front + trans * (0.15 + 0.85 * rim) * baseLight;
  light *= mix(BUD_LIGHT, 1.0, opened);
  // A sheet of points seen edge-on stacks up along the line of sight and
  // glows brighter than the same sheet face-on; an opaque petal would not.
  // Thin it out by how edge-on the surface is.
  if (kind < 1.5) light *= mix(1.0, mix(0.3, 1.0, smoothstep(0.05, 0.55, abs(facing))), mix(1.0, 0.6, rim));

  // Depth cue: points behind the flower's middle are dimmer and softer.
  vec4 centreView = modelViewMatrix * vec4(0.0, 0.25 * fr, 0.0, 1.0);
  float zRel = (centreView.z - mv.z) / fr;
  float far = smoothstep(-0.4, 1.0, zRel);
  light *= mix(1.0, 0.42, far);
  light *= 1.0 - occ * (1.0 - uBody.y);
  float soft = clamp(far * 0.8 + smoothstep(0.65, 1.0, t) * 0.5 * (1.0 - rim), 0.0, 1.0);
  // Petal faces are a soft haze of light; the rims stay crisp.
  if (kind < 0.5) soft = max(soft, 0.9 * (1.0 - rim));

  // Ripple from a tap: a soft ring of brightness travelling outward.
  float rip = 0.0;
  if (uRipple.w >= 0.0) {
    float dist = length(p - uRipple.xyz) / fr;
    float front0 = uRipple.w * 0.9;
    rip = exp(-pow((dist - front0) / 0.09, 2.0)) * exp(-uRipple.w * 0.9);
  }
  vRipple = rip;

  // Motes: while scattered only the motes show, each a faint even point; the
  // rest fade in as they arrive.
  float arrive = g * g;
  float moteVis = isMote * uMoteGlow * (1.0 - g);
  float vis = kind > 1.5 ? g : max(arrive, moteVis);
  light = kind > 1.5 ? light * g : light * arrive + 0.5 * moteVis;
  if (uFade > 0.0) light *= 1.0 - smooth01(uFade * 1.25 - hash(s, 233u) * 0.25);

  float px = uPixelScale / max(-mv.z, 0.05);
  float size = 0.0105 * uSize * sizeW * px * (1.0 + soft * 0.7);
  // While scattered, a mote is a single soft point. Gathered flower points
  // grow when there are fewer of them (uDensity), so the flower keeps its
  // coverage and brightness at any count, and shrink with the preset's scale
  // (fr), as if the camera had stepped back.
  size = mix(max(size, 2.2 * uDpr), size * (kind < 1.5 ? uDensity * fr : 1.0), g);
  // Keep tiny points from aliasing: shrink brightness instead of size.
  float minPx = 1.2;
  if (size < minPx) {
    light *= size / minPx;
    size = minPx;
  }
  // Energy: a softer, larger point spreads the same light thinner.
  light /= (1.0 + soft * 0.7);
  gl_PointSize = size;

  vT = kind > 1.5 ? 1.0 : (kind > 0.5 ? 0.0 : 0.06 + 0.94 * t);
  vLight = light;
  vSoft = soft;
  vKind = kind;
  vRim = rim;
  if (vis < 0.001 || light < 0.0005) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
