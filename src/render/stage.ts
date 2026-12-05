// The render stage: one THREE.Points drawn additively into a half-float
// buffer, Three.js's UnrealBloomPass for the glow, and a final pass for the
// tone curve, the #050505 ground and film grain.

import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  GLSL3,
  MathUtils,
  OneFactor,
  PerspectiveCamera,
  Points,
  RawShaderMaterial,
  Scene,
  Sphere,
  Spherical,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { FlowerPreset } from "../flower/schema";
import { COMPANION_COUNT, createSampler, fillCompanions, type Sampler } from "../flower/sampler";
import { packFlower } from "./flower-uniforms";
import { boxBrightPass, type BrightPass } from "./bright-pass";
import flowerVert from "./shaders/flower.vert.glsl?raw";
import flowerFrag from "./shaders/flower.frag.glsl?raw";
import finalFrag from "./shaders/final.frag.glsl?raw";

const FOV = 30;
/** The flower's visual radius around the orbit target, in world units. */
const FLOWER_RADIUS = 1.16;
export const TARGET = new Vector3(0, 0.02, 0);
/** Default view: 24 degrees off the flower's axis, like the reference photos. */
export const DEFAULT_POLAR = MathUtils.degToRad(26);
/** The camera's range from the flower's axis, degrees: a hair short of straight above and below. */
export const MIN_POLAR = 4;
export const MAX_POLAR = 176;
/** While auto-orbiting, the camera dips this far toward the side and back again, once a period. */
const SWAY = MathUtils.degToRad(34);
const SWAY_PERIOD = 64;
/** "A few faint motes of light drift in from the edges." */
const MOTES = 160;
/** The particle count the point sizes are tuned at: the desktop default. */
const REFERENCE_COUNT = 80_000;

const FINAL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export type Uniforms = ReturnType<typeof makeUniforms>;

function makeUniforms() {
  const v4 = () => new Vector4();
  const f = { uPet: v4(), uRim: v4(), uSz: v4(), uDrop: v4(), uCup: v4(), uEdge: v4(), uEdge2: v4(), uOpen: v4(), uClosed: v4(), uCentre: v4(), uSwirl: v4(), uMotion: v4(), uShape2: v4(), uBack: v4(), uSepal: v4(), uSepal2: v4(), uStem: v4(), uRecept: v4(), uSeed: v4(), uSeed2: v4(), uPappus: v4(), uHead: v4() };
  return {
    uClock: { value: 0 },
    uGather: { value: 1 },
    uBloom: { value: 1 },
    uFade: { value: 0 },
    uHold: { value: 0 },
    uDark: { value: 1 },
    uMoteGlow: { value: 0.55 },
    uPixelScale: { value: 500 },
    uDpr: { value: 1 },
    uFlowerStart: { value: COMPANION_COUNT },
    uMotes: { value: MOTES },
    uSize: { value: 1 },
    uDensity: { value: 1 },
    uDrift: { value: 0.3 },
    uCompanions: { value: 0 },
    uRayO: { value: new Vector3(0, 0, 50) },
    uRayD: { value: new Vector3(0, 0, -1) },
    uPush: { value: 0 },
    uPushRadius: { value: 0.2 },
    uRipple: { value: new Vector4(0, 0, 0, -1) },
    uShimmer: { value: 0.5 },
    uShimmerRate: { value: 1 },
    uSparkle: { value: 1 },
    uLoopT: { value: 0 },
    uExposure: { value: 0.5 },
    // The dome of packed petals that hides the far side: radius, leak.
    uBody: { value: new Vector4(0.96, 0.015, 0, 0) },
    uCol: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()] },
    uForm: { value: 0 },
    uPet: { value: f.uPet },
    uRim: { value: f.uRim },
    uSz: { value: f.uSz },
    uDrop: { value: f.uDrop },
    uCup: { value: f.uCup },
    uEdge: { value: f.uEdge },
    uEdge2: { value: f.uEdge2 },
    uOpen: { value: f.uOpen },
    uClosed: { value: f.uClosed },
    uCentre: { value: f.uCentre },
    uSwirl: { value: f.uSwirl },
    uMotion: { value: f.uMotion },
    uShape2: { value: f.uShape2 },
    uBack: { value: f.uBack },
    uSepal: { value: f.uSepal },
    uSepal2: { value: f.uSepal2 },
    uStem: { value: f.uStem },
    uRecept: { value: f.uRecept },
    uSeed: { value: f.uSeed },
    uSeed2: { value: f.uSeed2 },
    uPappus: { value: f.uPappus },
    uHead: { value: f.uHead },
    uFrame: { value: 1 },
  };
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 80);
  readonly controls: OrbitControls;
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  private readonly brightPass: BrightPass;
  readonly final: ShaderPass;
  readonly uniforms: Uniforms;
  readonly material: RawShaderMaterial;
  private geometry = new BufferGeometry();
  private readonly points: Points;
  private data = new Float32Array(0);
  private sampled = 0;
  private sampler: Sampler | null = null;
  private swayPhase = 0;
  private swayOffset = 0;
  private companionsSeed = -1;
  private count = 0;
  private companions = false;
  private framing = { dx: 0, dy: 0, s: 1 };
  width = 1;
  height = 1;
  dpr = 1;
  /** Camera distance that frames the whole flower at this aspect ratio. */
  fitDistance = 6;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly dprCap = 2,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.renderer.setClearColor(0x000000, 1);
    this.uniforms = makeUniforms();
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: flowerVert,
      fragmentShader: flowerFrag,
      uniforms: this.uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    });
    this.points = new Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    // All the way round: over the top, past the side and underneath.
    this.controls.minPolarAngle = MathUtils.degToRad(MIN_POLAR);
    this.controls.maxPolarAngle = MathUtils.degToRad(MAX_POLAR);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.33;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.45, 0, 0.5);
    // A tight glow: the finest blur levels carry it and the coarse ones, which
    // spread a haze round the whole flower, are left out, so every bright
    // point keeps a crisp glint.
    (this.bloom.compositeMaterial.uniforms as Record<string, { value: unknown }>).bloomFactors!.value = [1, 0.55, 0.18, 0.04, 0];
    this.brightPass = boxBrightPass(this.bloom);
    this.composer.addPass(this.bloom);
    this.final = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uFrame: { value: 0 },
        uGround: { value: new Vector3(5 / 255, 5 / 255, 5 / 255) },
        uGrain: { value: 0.018 },
        uGrainScale: { value: 1 },
        uWhite: { value: 1 },
      },
      vertexShader: FINAL_VERT,
      fragmentShader: finalFrag,
    });
    this.composer.addPass(this.final);

    this.resize();
    this.setView(0, DEFAULT_POLAR, 1);
  }

  /** Viewport size in CSS px. */
  resize(width = window.innerWidth, height = window.innerHeight): void {
    const zoom = this.zoom;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.uniforms.uDpr.value = this.dpr;
    this.applyFraming();
    this.refit(zoom);
  }

  /**
   * Moves and scales the picture so the flower sits whole in the part of the
   * screen an open panel leaves free. `dx`/`dy` are the free area's centre
   * relative to the screen's, in CSS px; `s` scales the picture (points too).
   */
  setFraming(dx: number, dy: number, s: number): void {
    this.framing = { dx, dy, s };
    this.applyFraming();
  }

  private applyFraming(): void {
    const { dx, dy, s } = this.framing;
    const w = this.width;
    const h = this.height;
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05 && Math.abs(s - 1) < 1e-4) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w * s, h * s, (w * s) / 2 - (w / 2 + dx), (h * s) / 2 - (h / 2 + dy), w, h);
    this.uniforms.uPixelScale.value = ((this.height * this.dpr) / (2 * Math.tan(MathUtils.degToRad(FOV / 2)))) * s;
  }

  private refit(zoom: number): void {
    const a = this.camera.aspect;
    const halfV = Math.tan(MathUtils.degToRad(FOV / 2));
    const halfH = halfV * a;
    // Fill more of a narrow phone screen than a wide desktop one, but stop at
    // 0.8: the ruffled outer tips reach about 1.1x FLOWER_RADIUS across, and
    // at 0.88 they touched the edges of a 390px phone.
    const frac = a >= 1 ? 0.7 : MathUtils.lerp(0.7, 0.8, MathUtils.clamp((1 - a) / 0.5, 0, 1));
    this.fitDistance = FLOWER_RADIUS / (frac * Math.min(halfV, halfH));
    this.controls.minDistance = this.fitDistance * 0.5;
    this.controls.maxDistance = this.fitDistance * 1.8;
    this.setDistance(this.fitDistance * (Number.isFinite(zoom) && zoom > 0 ? zoom : 1));
  }

  /** The flower's radius on screen, in CSS px, before any framing. */
  get flowerScreenRadius(): number {
    const d = this.camera.position.distanceTo(this.controls.target);
    return (FLOWER_RADIUS / (d * Math.tan(MathUtils.degToRad(FOV / 2)))) * (this.height / 2);
  }

  /** Current distance relative to the fitted one (1 = whole flower framed). */
  get zoom(): number {
    if (!this.fitDistance) return 1;
    return this.camera.position.distanceTo(this.controls.target) / this.fitDistance;
  }

  private setDistance(d: number): void {
    const off = this.camera.position.clone().sub(this.controls.target);
    if (off.lengthSq() < 1e-6) off.set(0, 0, 1);
    off.setLength(d);
    this.camera.position.copy(this.controls.target).add(off);
    this.controls.update();
  }

  /**
   * While auto-orbiting, the camera also dips slowly from its tilt toward the
   * side and back, so the flower shows its depth: the bowl of petal backs,
   * the sepals and the stem. The dip is measured from wherever the visitor
   * left the tilt, and always heads for the side, so it never runs into the
   * limits and a drag mid-dip is kept.
   */
  sway(dt: number): void {
    if (!this.controls.autoRotate || dt <= 0) return;
    const off = this.camera.position.clone().sub(this.controls.target);
    const s = new Spherical().setFromVector3(off);
    const base = s.phi - this.swayOffset;
    this.swayPhase = (this.swayPhase + (dt * 2 * Math.PI) / SWAY_PERIOD) % (2 * Math.PI);
    this.swayOffset = Math.sign(Math.PI / 2 - base || 1) * SWAY * 0.5 * (1 - Math.cos(this.swayPhase));
    s.phi = MathUtils.clamp(base + this.swayOffset, MathUtils.degToRad(MIN_POLAR), MathUtils.degToRad(MAX_POLAR));
    this.camera.position.setFromSpherical(s).add(this.controls.target);
  }

  /** Azimuth and polar angle (radians) around the flower, and zoom relative to fit. */
  setView(azimuth: number, polar: number, zoom: number): void {
    // A view that is set is where the camera rests; any dip starts from it.
    this.swayPhase = 0;
    this.swayOffset = 0;
    // Drop the momentum a drag or the auto-orbit leaves in the damped
    // controls first (OrbitControls applies it in full and clears it when
    // damping is off), or the camera glides on past the view it was given.
    const { enableDamping, autoRotate } = this.controls;
    this.controls.enableDamping = false;
    this.controls.autoRotate = false;
    this.controls.update();
    const s = new Spherical(this.fitDistance * zoom, polar, azimuth);
    this.camera.position.setFromSpherical(s).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.controls.enableDamping = enableDamping;
    this.controls.autoRotate = autoRotate;
  }

  getView(): { azimuth: number; polar: number; zoom: number } {
    const s = new Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    return { azimuth: s.theta, polar: s.phi, zoom: s.radius / this.fitDistance };
  }

  /** Loads a flower's particles. Sampling is prefix-stable, so growing the count only appends. */
  setFlower(preset: FlowerPreset, seed: number, count: number, rotation = 0): void {
    this.sampler = createSampler(preset, seed);
    this.sampled = 0;
    const f = packFlower(preset, rotation);
    for (const [key, value] of Object.entries(f)) (this.uniforms as Record<string, { value: unknown }>)[key]!.value = value;
    if (this.companionsSeed !== seed) this.companionsSeed = -1;
    this.ensure(count, seed);
    this.setCount(count);
  }

  private ensure(count: number, seed: number): void {
    const need = COMPANION_COUNT + count;
    if (this.data.length < need * 4) {
      const cap = Math.ceil(need * 1.0);
      const next = new Float32Array(cap * 4);
      next.set(this.data.subarray(0, Math.min(this.data.length, next.length)));
      this.data = next;
      this.geometry.dispose();
      this.geometry = new BufferGeometry();
      this.geometry.setAttribute("position", new BufferAttribute(this.data, 4));
      this.geometry.boundingSphere = new Sphere(new Vector3(0, 0.4, 0), 60);
      this.points.geometry = this.geometry;
      this.companionsSeed = -1;
    }
    if (this.companionsSeed !== seed) {
      fillCompanions(this.data, seed);
      this.companionsSeed = seed;
    }
    if (this.sampler && this.sampled < count) {
      this.sampler.fill(this.data, this.sampled, count);
      this.sampled = count;
    }
    (this.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
  }

  get particleCount(): number {
    return this.count;
  }

  setCount(count: number): void {
    if (this.sampler) this.ensure(count, this.sampler.seed);
    this.count = count;
    // Fewer points draw the same flower, not a fainter one: each point grows
    // as the count drops. Area-preserving growth would be the square root;
    // 0.4 is measured. At the phone's 30,000 it matches the 80,000-point
    // desktop's rim-to-face contrast, and from 10,000 points to 300,000 it
    // keeps the flower's mean brightness between 71 and 95 on a 0–255 scale
    // (86 at 80,000). Uncompensated, it ran from 18 to 129.
    this.uniforms.uDensity.value = Math.pow(REFERENCE_COUNT / count, 0.4);
    this.applyDrawRange();
  }

  setCompanions(on: boolean): void {
    this.companions = on;
    this.uniforms.uCompanions.value = on ? 1 : 0;
    this.applyDrawRange();
  }

  private applyDrawRange(): void {
    if (this.companions) this.geometry.setDrawRange(0, COMPANION_COUNT + this.count);
    else this.geometry.setDrawRange(COMPANION_COUNT, this.count);
  }

  /** Gradient stops in linear RGB: centre, inner, middle, outer, companion, foliage. */
  setColors(stops: readonly (readonly [number, number, number])[]): void {
    stops.forEach((c, i) => this.uniforms.uCol.value[i]?.set(c[0], c[1], c[2]));
  }

  /**
   * Draws the current frame at another drawing-buffer size and returns it as
   * a PNG. Point sizes follow the buffer height (uPixelScale), and the glow
   * is computed at screen resolution and scaled up, so a 4K image looks like
   * the screen rather than a field of tiny dots under a thin glow.
   */
  snapshot(longSide: number | null, frame: number): Promise<Blob> {
    const screenW = Math.round(this.width * this.dpr);
    const screenH = Math.round(this.height * this.dpr);
    const k = longSide ? longSide / Math.max(screenW, screenH) : 1;
    const w = Math.round(screenW * k);
    const h = Math.round(screenH * k);
    const resized = w !== screenW || h !== screenH;
    const framing = this.framing;
    // The image is the flower alone, centred, whatever panel is open.
    this.framing = { dx: 0, dy: 0, s: 1 };
    this.applyFraming();
    if (resized) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(1);
      this.composer.setSize(w, h);
      this.bloom.setSize(screenW, screenH);
      this.brightPass.match(k, screenW, screenH);
      this.uniforms.uPixelScale.value = h / (2 * Math.tan(MathUtils.degToRad(FOV / 2)));
      this.uniforms.uDpr.value = this.dpr * k;
      this.final.uniforms.uGrainScale!.value = k;
    }
    this.render(frame);
    // toBlob copies the bitmap now and encodes later, so the screen-size
    // buffer can be restored straight away.
    const blob = new Promise<Blob>((resolve, reject) =>
      this.renderer.domElement.toBlob((b) => (b ? resolve(b) : reject(new Error("The image could not be encoded."))), "image/png"),
    );
    this.framing = framing;
    if (resized) {
      this.final.uniforms.uGrainScale!.value = 1;
      this.brightPass.match(1, screenW, screenH);
      this.resize(this.width, this.height);
    } else this.applyFraming();
    this.render(frame);
    return blob;
  }

  /** The largest image this GPU can draw, in pixels on the long side. */
  get maxExport(): number {
    const gl = this.renderer.getContext();
    return Math.min(this.renderer.capabilities.maxTextureSize, ...(gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array));
  }

  render(frame: number): void {
    this.final.uniforms.uFrame!.value = frame;
    this.composer.render();
  }

  dispose(): void {
    this.controls.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
