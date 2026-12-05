// The running piece: one Stage, one Timeline, and the settings that drive
// them. The settings panel (src/ui) talks to this and nothing else.

import { MathUtils, Vector3 } from "three";
import { flowerById } from "../flower/library";
import type { FlowerPreset } from "../flower/schema";
import { DEFAULT_POLAR, Stage } from "../render/stage";
import { FrameBudget } from "./autoscale";
import { gradientStops, lookById } from "./looks";
import { PointerField } from "./pointer";
import { DESKTOP_COUNT, MOBILE_COUNT, type Settings } from "./settings";
import { Timeline } from "./timeline";

export interface AppOptions {
  reducedMotion: boolean;
  mobile: boolean;
  /** Dev only: busy-waits this many ms per frame at 80,000 points (scaled by
   * the drawn count, as GPU cost is) to prove the auto-scale. */
  stressMs?: number;
}

/** Glow setting (0–1.5) to bloom-pass strength, soft-capped so it never washes the flower out. */
export function glowStrength(glow: number, gain = 1): number {
  const cap = 0.95;
  return cap * Math.tanh((glow * gain * 0.8) / cap);
}

const RIPPLE_LIFE = 4;

/** Where a ripple sent from the keyboard starts: the heart of the flower, just under the bud's top. */
const HEART = new Vector3(0, 0.4, 0);

export class App {
  readonly stage: Stage;
  readonly timeline: Timeline;
  readonly pointer: PointerField;
  readonly budget = new FrameBudget();
  settings: Settings;
  flower: FlowerPreset;
  reduced: boolean;
  readonly mobile: boolean;
  /** Pause motion (WCAG 2.2.2): time stops; pointer, orbit drag and zoom still work. */
  paused = false;
  /** Set when the visitor toggles auto-orbit, which then beats the reduced-motion default. */
  private orbitChosen: boolean | null = null;
  /** Upper bound from the auto-scale; the drawn count is min(setting, cap). */
  private cap = Number.POSITIVE_INFINITY;
  /** Seconds of motion, never reset: shimmer, drift and breathing run on it. */
  private clock = 0;
  /** Seconds of visible running time, for the frame budget. */
  private active = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  private frameNo = 0;
  private readonly recent: number[] = [];
  private readonly listeners = new Set<() => void>();
  /** Where the flower should sit (see Stage.setFraming), and where it is on the way there. */
  private framingTarget = { dx: 0, dy: 0, s: 1 };
  private framingNow = { dx: 0, dy: 0, s: 1 };
  /** The part of the screen an open panel leaves free, or null for all of it. */
  private freeArea: { x: number; y: number; w: number; h: number } | null = null;
  /** Set while a clip records (see capture): called with the canvas after every frame. */
  private frameHook: ((canvas: HTMLCanvasElement) => void) | null = null;
  private readonly cleanups: (() => void)[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    settings: Settings,
    private readonly opts: AppOptions,
  ) {
    this.settings = settings;
    this.reduced = opts.reducedMotion;
    this.mobile = opts.mobile;
    this.stage = new Stage(canvas);
    this.flower = flowerById(settings.flower);
    this.timeline = new Timeline(this.effectiveDuration(), settings.after);
    this.stage.setFlower(this.flower, settings.seed, this.drawnCount);
    this.pointer = new PointerField(this.stage, (p) => this.tap(p));
    this.applyAll();
    const v = settings.view;
    if (v) this.stage.setView(MathUtils.degToRad(v.az), MathUtils.degToRad(v.el), v.zoom);
    else this.stage.setView(0, DEFAULT_POLAR, 1);

    const onVisibility = () => (document.hidden ? this.stop() : this.start());
    document.addEventListener("visibilitychange", onVisibility);
    this.cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
    const onResize = () => this.stage.resize();
    addEventListener("resize", onResize);
    this.cleanups.push(() => removeEventListener("resize", onResize));
    // With auto-orbit off the camera is part of the link, so a view the
    // visitor settles on is kept.
    const onEnd = () => {
      if (!this.orbitOn) this.captureView();
    };
    this.stage.controls.addEventListener("end", onEnd);
    this.cleanups.push(() => this.stage.controls.removeEventListener("end", onEnd));
  }

  private captureView(): void {
    const v = this.stage.getView();
    const round = (x: number, k: number) => Math.round(x * k) / k;
    this.settings = {
      ...this.settings,
      view: { az: round(MathUtils.radToDeg(v.azimuth), 10), el: round(MathUtils.radToDeg(v.polar), 10), zoom: round(v.zoom, 100) },
    };
    this.emit();
  }

  // ---- settings ---------------------------------------------------------

  /** The count this visitor asked for, or the device default. */
  get requestedCount(): number {
    return this.settings.count ?? (this.mobile ? MOBILE_COUNT : DESKTOP_COUNT);
  }

  /** What is actually drawn, after the auto-scale. */
  get drawnCount(): number {
    return Math.min(this.requestedCount, this.cap);
  }

  get autoScaled(): boolean {
    return this.drawnCount < this.requestedCount;
  }

  get orbitOn(): boolean {
    return this.orbitChosen ?? (this.settings.orbit && !this.reduced);
  }

  private effectiveDuration(): number {
    // Reduced motion: a slower bloom.
    return Math.min(this.settings.duration * (this.reduced ? 1.5 : 1), 180);
  }

  /** Applies a change. Returns the keys that changed. */
  update(patch: Partial<Settings>): (keyof Settings)[] {
    const changed = (Object.keys(patch) as (keyof Settings)[]).filter((k) => JSON.stringify(patch[k]) !== JSON.stringify(this.settings[k]));
    if (!changed.length) return changed;
    const prev = this.settings;
    this.settings = { ...prev, ...patch };
    if (changed.includes("count")) {
      // A count chosen by hand is respected; the auto-scale stops second-guessing it.
      this.budget.done = true;
      this.cap = Number.POSITIVE_INFINITY;
      this.stage.setCount(this.drawnCount);
    }
    const view = this.settings.view;
    if (changed.includes("view") && view) this.stage.setView(MathUtils.degToRad(view.az), MathUtils.degToRad(view.el), view.zoom);
    if (changed.includes("orbit")) {
      this.orbitChosen = this.settings.orbit;
      if (!this.settings.orbit && !changed.includes("view")) this.captureView();
    }
    if (changed.includes("flower") || changed.includes("seed")) {
      const next = flowerById(this.settings.flower);
      const seed = this.settings.seed;
      this.timeline.dissolve(() => {
        this.flower = next;
        this.stage.setFlower(next, seed, this.drawnCount);
        this.applyColors();
        this.emit();
      });
    }
    this.applyAll();
    this.emit();
    return changed;
  }

  setReducedMotion(reduced: boolean): void {
    if (reduced === this.reduced) return;
    this.reduced = reduced;
    this.applyAll();
    this.emit();
  }

  private applyAll(): void {
    const s = this.settings;
    const u = this.stage.uniforms;
    const look = lookById(s.look);
    u.uSize.value = s.size;
    u.uShimmer.value = s.shimmer * (this.reduced ? 0.5 : 1);
    u.uShimmerRate.value = look.shimmerRate * (this.reduced ? 0.6 : 1);
    u.uSparkle.value = this.reduced ? 0 : 1;
    u.uDrift.value = s.drift * (this.reduced ? 0.5 : 1);
    this.stage.bloom.strength = glowStrength(s.glow, look.glowGain);
    this.stage.setCompanions(s.companions);
    this.syncOrbit();
    this.pointer.strength = this.reduced ? 0.5 : 1;
    this.timeline.configure(this.effectiveDuration(), s.after);
    this.applyColors();
  }

  private applyColors(): void {
    const s = this.settings;
    this.stage.setColors(gradientStops(lookById(s.look), this.flower, s.centre, s.edge));
  }

  // ---- actions ------------------------------------------------------------

  replay(): void {
    this.timeline.replay();
    this.emit();
  }

  ripple(at: Vector3): void {
    this.stage.uniforms.uRipple.value.set(at.x, at.y, at.z, 0);
  }

  /** The keyboard's tap: a ripple out from the heart of the flower. */
  rippleFromHeart(): void {
    this.tap(HEART);
  }

  private tap(at: Vector3): void {
    this.ripple(at);
    // Play-once ended in the dark: a tap brings the flower back.
    if (this.timeline.isResting) this.replay();
  }

  /**
   * Keeps the whole flower in view beside an open panel: `free` is the
   * unobscured part of the screen in CSS px, or null for all of it.
   */
  frameFreeArea(free: { x: number; y: number; w: number; h: number } | null): void {
    this.freeArea = free;
    this.reframe();
  }

  private reframe(): void {
    const W = this.stage.width;
    const H = this.stage.height;
    // A clip is of the flower alone, centred, whatever panel is open.
    const free = this.frameHook ? null : this.freeArea;
    if (!free || free.w < 1 || free.h < 1) this.framingTarget = { dx: 0, dy: 0, s: 1 };
    else {
      const s = Math.min(1, Math.min(free.w, free.h) / Math.min(W, H));
      this.framingTarget = { dx: free.x + free.w / 2 - W / 2, dy: free.y + free.h / 2 - H / 2, s };
    }
    // Reduced motion: the flower moves at once rather than gliding. A clip
    // starts already centred.
    if (this.reduced || this.frameHook) this.easeFraming(Number.POSITIVE_INFINITY);
  }

  private syncOrbit(): void {
    this.stage.controls.autoRotate = this.orbitOn && !this.paused && !this.frameHook;
  }

  get recording(): boolean {
    return this.frameHook !== null;
  }

  /**
   * Hands every drawn frame to `fn` until the returned function is called.
   * Meanwhile the flower stays centred and auto-orbit holds still, so a clip
   * of one breath loops without a jump.
   */
  capture(fn: (canvas: HTMLCanvasElement) => void): () => void {
    this.frameHook = fn;
    this.syncOrbit();
    this.reframe();
    this.emit();
    return () => {
      if (this.frameHook !== fn) return;
      this.frameHook = null;
      this.syncOrbit();
      this.reframe();
      this.emit();
    };
  }

  private easeFraming(dt: number): void {
    const t = this.framingTarget;
    const n = this.framingNow;
    if (n.dx === t.dx && n.dy === t.dy && n.s === t.s) return;
    const k = 1 - Math.exp(-dt * 9);
    const near = Math.abs(t.dx - n.dx) < 0.3 && Math.abs(t.dy - n.dy) < 0.3 && Math.abs(t.s - n.s) < 0.001;
    this.framingNow = near || k >= 1 ? { ...t } : { dx: n.dx + (t.dx - n.dx) * k, dy: n.dy + (t.dy - n.dy) * k, s: n.s + (t.s - n.s) * k };
    this.stage.setFraming(this.framingNow.dx, this.framingNow.dy, this.framingNow.s);
  }

  /** The current frame as a PNG: screen size, or `longSide` px on the long side. */
  snapshot(longSide: number | null = null): Promise<Blob> {
    return this.stage.snapshot(longSide, Math.floor(this.clock * 24));
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncOrbit();
    this.emit();
  }

  /** Called whenever something the panel shows may have changed. */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  // ---- loop -----------------------------------------------------------------

  start(): void {
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Stops drawing entirely (hidden tab). Time does not pass while stopped. */
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  get isRunning(): boolean {
    return this.running;
  }

  private readonly tick = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const dtMs = this.last ? now - this.last : 1000 / 60;
    this.last = now;
    if (this.opts.stressMs) {
      const until = performance.now() + (this.opts.stressMs * this.drawnCount) / DESKTOP_COUNT;
      while (performance.now() < until) {
        // Dev-only busy wait to simulate a slow device.
      }
    }
    this.step(Math.min(dtMs, 100) / 1000, dtMs);
  };

  /** One frame. `dt` is clamped seconds; `dtMs` the raw delta for the budget. */
  step(dt: number, dtMs = dt * 1000): void {
    this.active += dt;
    this.recent.push(dtMs);
    if (this.recent.length > 120) this.recent.shift();
    if (!this.budget.done) {
      const next = this.budget.frame(this.active, dtMs, this.drawnCount);
      if (next !== null) {
        this.cap = next;
        this.stage.setCount(this.drawnCount);
        this.emit();
      }
    }
    const motion = this.paused ? 0 : dt;
    this.clock += motion;
    this.timeline.advance(motion);
    const v = this.timeline.values();
    const u = this.stage.uniforms;
    u.uClock.value = this.clock;
    u.uDark.value = v.dark;
    u.uMoteGlow.value = v.moteGlow;
    u.uGather.value = v.gather;
    u.uBloom.value = v.bloom;
    u.uHold.value = v.hold * (this.reduced ? 0.5 : 1);
    u.uFade.value = v.fade;
    const rip = u.uRipple.value;
    if (rip.w >= 0) rip.w = rip.w + dt > RIPPLE_LIFE ? -1 : rip.w + dt;
    this.pointer.update(dt);
    this.easeFraming(dt);
    this.stage.sway(motion);
    this.stage.controls.update(motion);
    this.stage.render(Math.floor(this.clock * 24));
    // Read the frame before the browser presents (and may clear) it.
    this.frameHook?.(this.stage.renderer.domElement);
    this.frameNo++;
  }

  /** Median of the last two seconds of frame deltas. */
  get frameMs(): number {
    const s = [...this.recent].sort((a, b) => a - b);
    return s.length ? s[s.length >> 1]! : 0;
  }

  get frames(): number {
    return this.frameNo;
  }

  dispose(): void {
    this.stop();
    this.pointer.dispose();
    this.cleanups.forEach((f) => f());
    this.stage.dispose();
  }
}
