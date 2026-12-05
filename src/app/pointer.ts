// Pointer and finger: nearby particles part as it passes and settle back
// when it rests, and a tap or click (not a drag) sends a ripple of light.
// Orbit and zoom belong to OrbitControls on the same canvas.

import { Ray, Raycaster, Sphere, Vector2, Vector3 } from "three";
import type { Stage } from "../render/stage";
import { TARGET } from "../render/stage";

const TAP_SLOP_PX = 6;
const TAP_MS = 450;
/** A move counts as "still moving" for this long. */
const MOVE_HOLD_MS = 140;
const ATTACK_S = 0.08;
const RELEASE_S = 0.9;
/** Stand-in for the flower's body, for placing a ripple. */
const HIT = new Sphere(TARGET.clone().setY(-0.08), 1.02);

export class PointerField {
  /** 0..1 strength of the parting, eased. */
  push = 0;
  /** Scales the parting; lower under reduced motion. */
  strength = 1;
  private readonly ndc = new Vector2();
  private readonly target = new Vector2();
  private hasPointer = false;
  private lastMove = -Infinity;
  private readonly down = new Map<number, { x: number; y: number; t: number }>();
  private multiTouch = false;
  private readonly raycaster = new Raycaster();
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly stage: Stage,
    private readonly onTap: (point: Vector3) => void,
  ) {
    const el = stage.canvas;
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      el.addEventListener(type, fn);
      this.off.push(() => el.removeEventListener(type, fn));
    };
    on("pointermove", (e) => {
      this.setTarget(e);
      this.lastMove = performance.now();
    });
    on("pointerdown", (e) => {
      this.setTarget(e);
      this.down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
      if (this.down.size > 1) this.multiTouch = true;
    });
    on("pointerup", (e) => {
      const start = this.down.get(e.pointerId);
      this.down.delete(e.pointerId);
      const wasMulti = this.multiTouch;
      if (this.down.size === 0) this.multiTouch = false;
      if (!start || wasMulti || e.button > 0) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (moved <= TAP_SLOP_PX && performance.now() - start.t <= TAP_MS) this.tap(e);
      // A lifted finger stops parting at once; a mouse keeps hovering.
      if (e.pointerType === "touch") this.lastMove = -Infinity;
    });
    on("pointercancel", (e) => {
      this.down.delete(e.pointerId);
      if (this.down.size === 0) this.multiTouch = false;
      this.lastMove = -Infinity;
    });
    on("pointerleave", () => {
      this.lastMove = -Infinity;
    });
  }

  private toNdc(e: PointerEvent, out: Vector2): Vector2 {
    const r = this.stage.canvas.getBoundingClientRect();
    return out.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private setTarget(e: PointerEvent): void {
    this.toNdc(e, this.target);
    if (!this.hasPointer) {
      this.ndc.copy(this.target);
      this.hasPointer = true;
    }
  }

  private tap(e: PointerEvent): void {
    const ndc = this.toNdc(e, new Vector2());
    this.raycaster.setFromCamera(ndc, this.stage.camera);
    const ray: Ray = this.raycaster.ray;
    const hit = ray.intersectSphere(HIT, new Vector3()) ?? ray.closestPointToPoint(HIT.center, new Vector3());
    this.onTap(hit);
  }

  /** Eases the parting and writes the pointer ray into the shader uniforms. */
  update(dt: number): void {
    const moving = performance.now() - this.lastMove < MOVE_HOLD_MS;
    const goal = moving && this.hasPointer ? this.strength : 0;
    const tau = goal > this.push ? ATTACK_S : RELEASE_S;
    this.push += (goal - this.push) * (1 - Math.exp(-dt / tau));
    if (this.push < 1e-3 && goal === 0) this.push = 0;
    this.ndc.lerp(this.target, 1 - Math.exp(-dt / 0.05));
    const u = this.stage.uniforms;
    u.uPush.value = this.push;
    if (this.push > 0) {
      this.raycaster.setFromCamera(this.ndc, this.stage.camera);
      u.uRayO.value.copy(this.raycaster.ray.origin);
      u.uRayD.value.copy(this.raycaster.ray.direction);
    }
  }

  dispose(): void {
    this.off.forEach((f) => f());
  }
}
