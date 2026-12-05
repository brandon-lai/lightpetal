// The life of one flower, as six numbers the shaders read.
//
//   dark      0 → 1 through the dark opening; motes creep in from the edges
//   moteGlow  brightness of the few scattered motes
//   gather    0 = scattered motes, 1 = assembled bud or flower
//   bloom     0 = closed bud, 1 = full bloom (each ring adds its own delay)
//   hold      breathing amplitude once the bloom is held
//   fade      0 = fresh, 1 = fallen and dark (loop and play-once)
//
// The PRD's default run is dark 0–2 s, gathering 2–6 s, opening 6–30 s, then
// holding. Other durations keep the dark and gathering beats short (they are
// clamped, not scaled) so a 120 s bloom does not open with eight seconds of
// black.

export type AfterBloom = "hold" | "loop" | "once";

export interface TimelineValues {
  dark: number;
  moteGlow: number;
  gather: number;
  bloom: number;
  hold: number;
  fade: number;
}

export interface Schedule {
  darkEnd: number;
  gatherEnd: number;
  openEnd: number;
  holdEnd: number;
  fadeEnd: number;
}

/** Peak brightness of the scattered motes. */
export const MOTE_GLOW = 0.55;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** Half linear, half smoothstep: eases the ends without stalling the middle. */
const ease = (x: number) => {
  const t = clamp(x, 0, 1);
  return 0.5 * t + 0.5 * smooth(t);
};

export function schedule(duration: number, after: AfterBloom): Schedule {
  const d = clamp(duration, 5, 180);
  const darkEnd = clamp(d / 15, 0.4, 2.5);
  const gatherEnd = darkEnd + clamp((d * 4) / 30, 1, 6);
  const openEnd = Math.max(d, gatherEnd + 2);
  // Loop and play-once hold the full bloom for a while, then fade.
  const holdEnd = after === "hold" ? Number.POSITIVE_INFINITY : openEnd + clamp(d / 2, 8, 30);
  const fadeEnd = holdEnd + clamp(d / 4, 4, 10);
  return { darkEnd, gatherEnd, openEnd, holdEnd, fadeEnd };
}

/** Values at time `t` (seconds) into one cycle. */
export function sample(t: number, s: Schedule): TimelineValues {
  const moteRamp = Math.min(1.2, s.darkEnd * 0.8);
  return {
    dark: smooth(t / s.darkEnd),
    moteGlow: MOTE_GLOW * smooth(t / moteRamp),
    gather: ease((t - s.darkEnd) / (s.gatherEnd - s.darkEnd)),
    bloom: ease((t - s.gatherEnd) / (s.openEnd - s.gatherEnd)),
    hold: smooth((t - s.openEnd) / 3),
    fade: Number.isFinite(s.holdEnd) ? clamp((t - s.holdEnd) / (s.fadeEnd - s.holdEnd), 0, 1) : 0,
  };
}

function lerpValues(a: TimelineValues, b: TimelineValues, k: number): TimelineValues {
  const m = (x: number, y: number) => x + (y - x) * k;
  return {
    dark: m(a.dark, b.dark),
    moteGlow: m(a.moteGlow, b.moteGlow),
    gather: m(a.gather, b.gather),
    bloom: m(a.bloom, b.bloom),
    hold: m(a.hold, b.hold),
    fade: m(a.fade, b.fade),
  };
}

export type Phase = "dark" | "gather" | "open" | "hold" | "fade";

interface Blend {
  from: TimelineValues;
  to: TimelineValues;
  elapsed: number;
  duration: number;
  /** Cycle time to resume from when the blend ends. */
  resumeAt: number;
  onDone?: () => void;
}

export class Timeline {
  /** Seconds into the current cycle. */
  t = 0;
  /** Completed cycles (loop and play-once). */
  cycles = 0;
  private sched: Schedule;
  private blend: Blend | null = null;
  /** Play-once: the cycle has ended and the motes wait in the dark for a replay. */
  private resting = false;

  constructor(
    private duration: number,
    private after: AfterBloom,
  ) {
    this.sched = schedule(duration, after);
  }

  get schedule(): Schedule {
    return this.sched;
  }

  get phase(): Phase {
    const { t, sched: s } = this;
    if (t < s.darkEnd) return "dark";
    if (t < s.gatherEnd) return "gather";
    if (t < s.openEnd) return "open";
    if (t < s.holdEnd) return "hold";
    return "fade";
  }

  get isResting(): boolean {
    return this.resting;
  }

  get isBlending(): boolean {
    return this.blend !== null;
  }

  /**
   * Changes the duration or after-bloom mode mid-run. The current position
   * keeps its place within its phase, so the flower does not jump.
   */
  configure(duration: number, after: AfterBloom): void {
    if (duration === this.duration && after === this.after) return;
    const old = this.sched;
    const next = schedule(duration, after);
    const before = this.values();
    const wasFading = this.phase === "fade" && !this.resting;
    const map = (from: number, to: number, nFrom: number, nTo: number) => {
      const k = (this.t - from) / (to - from);
      return nFrom + clamp(k, 0, 1) * (nTo - nFrom);
    };
    switch (this.phase) {
      case "dark":
        this.t = map(0, old.darkEnd, 0, next.darkEnd);
        break;
      case "gather":
        this.t = map(old.darkEnd, old.gatherEnd, next.darkEnd, next.gatherEnd);
        break;
      case "open":
        this.t = map(old.gatherEnd, old.openEnd, next.gatherEnd, next.openEnd);
        break;
      case "hold":
        // Coming out of hold mode starts the hold clock afresh (keeping the
        // breath already ramped in), so the fade waits its full turn.
        this.t = Number.isFinite(old.holdEnd) && Number.isFinite(next.holdEnd) ? map(old.openEnd, old.holdEnd, next.openEnd, next.holdEnd) : next.openEnd + Math.min(this.t - old.openEnd, 3);
        break;
      case "fade":
        this.t = Number.isFinite(next.holdEnd) ? map(old.holdEnd, old.fadeEnd, next.holdEnd, next.fadeEnd) : next.openEnd + 3;
        break;
    }
    if (after !== "once") this.resting = false;
    if (this.blend) {
      // A fold or dissolve under way resumes at the same beat of the new schedule.
      const b = this.blend;
      b.resumeAt = b.resumeAt === old.gatherEnd ? next.gatherEnd : b.resumeAt === old.darkEnd ? next.darkEnd : b.resumeAt;
    }
    this.duration = duration;
    this.after = after;
    this.sched = next;
    if (wasFading && !Number.isFinite(next.holdEnd)) {
      // Switched to hold while the petals were falling: gather them back up.
      this.blend = { from: before, to: sample(this.t, next), elapsed: 0, duration: 2, resumeAt: this.t };
    }
  }

  /** Advances by `dt` seconds. */
  advance(dt: number): void {
    if (!(dt > 0)) return;
    if (this.blend) {
      const b = this.blend;
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.blend = null;
        this.t = b.resumeAt;
        b.onDone?.();
      }
      return;
    }
    if (this.resting) {
      this.t = Math.min(this.t + dt, this.sched.darkEnd);
      return;
    }
    this.t += dt;
    if (this.t >= this.sched.fadeEnd) {
      // Everything has fallen dark: a new bud gathers from the start.
      this.t = 0;
      this.cycles++;
      if (this.after === "once") this.resting = true;
    }
  }

  values(): TimelineValues {
    const now = sample(this.t, this.sched);
    if (!this.blend) return now;
    const k = smooth(this.blend.elapsed / this.blend.duration);
    return lerpValues(this.blend.from, this.blend.to, k);
  }

  private startBlend(to: TimelineValues, resumeAt: number, duration: number, onDone?: () => void): void {
    this.blend = { from: this.values(), to, elapsed: 0, duration, resumeAt, onDone };
  }

  /** Space bar, or a tap once play-once has ended: replays the bloom from the bud. */
  replay(): void {
    if (this.blend) return;
    const now = this.values();
    const s = this.sched;
    if (this.resting) {
      // Play-once has ended in the dark: gather from here.
      this.resting = false;
      this.startBlend(sample(s.darkEnd, s), s.darkEnd, 0.6);
    } else if (now.gather > 0.98 && now.fade < 0.02) {
      // Fold the flower back into its bud, ring by ring, then open again.
      this.startBlend(sample(s.gatherEnd, s), s.gatherEnd, 0.6 + 1.9 * now.bloom);
    } else if (this.t < s.darkEnd) {
      // Still dark: skip straight to the gathering.
      this.startBlend(sample(s.darkEnd, s), s.darkEnd, 0.6);
    } else if (this.phase === "fade") {
      // Falling apart: scatter what is left, then gather a new bud.
      this.startBlend(sample(s.darkEnd, s), s.darkEnd, 1.4);
    }
    // While gathering, the bud is already on its way.
  }

  /**
   * Flower switching: the current flower comes apart into drifting particles,
   * `swap` runs while everything is scattered (so the change is invisible),
   * and the new bud gathers.
   */
  dissolve(swap: () => void, duration = 2.4): void {
    const now = this.values();
    const s = this.sched;
    // A dissolve already under way just takes the newer swap.
    const pending = this.blend;
    if (pending?.onDone && pending.to.gather === 0 && pending.resumeAt === s.darkEnd) {
      pending.onDone = swap;
      return;
    }
    this.resting = false;
    const scattered: TimelineValues = { ...now, dark: 1, moteGlow: MOTE_GLOW, gather: 0, fade: 0 };
    this.startBlend(scattered, s.darkEnd, now.gather < 0.02 ? 0.3 : duration, swap);
  }

  /** Jumps to a time in the cycle (captures and tests). */
  seek(t: number): void {
    // A dissolve cut short still makes its swap, or the old flower would stay
    // on screen under the new flower's name.
    const pending = this.blend?.onDone;
    this.blend = null;
    pending?.();
    this.resting = false;
    this.t = Math.max(0, Number.isFinite(this.sched.fadeEnd) ? Math.min(t, this.sched.fadeEnd - 1e-3) : t);
  }
}
