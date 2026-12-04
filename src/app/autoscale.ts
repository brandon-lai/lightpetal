// Lowers the particle count when frames run long.
//
// The PRD asks for the first 2 s to be measured. Those seconds are the dark
// opening, when almost every point is culled, so they understate what a full
// bloom costs. The watch therefore keeps measuring in 2 s windows until the
// first bloom has opened, cutting at most a few times. Only the drawn count
// changes: sampling is prefix-stable, so a lower count draws the same flower
// with fewer points, and the link stays as it was.
//
// A cut that does not speed things up means the frame rate is capped by
// something other than the points (Low Power Mode holds Safari at 30 fps,
// for one). That cut is undone and the watch stops, rather than stripping
// the flower down to the minimum for nothing.

export interface BudgetOptions {
  /** Seconds ignored at the start (shader compile, first uploads). */
  warmup: number;
  /** Seconds per measurement window. */
  window: number;
  /** Median frame time (ms) that counts as slow. */
  slowMs: number;
  /** Frame time (ms) a cut aims for. */
  targetMs: number;
  minCount: number;
  maxCuts: number;
  /** Seconds after which the watch stops. */
  watchUntil: number;
}

export const DEFAULT_BUDGET: BudgetOptions = {
  warmup: 0.5,
  window: 2,
  slowMs: 20,
  targetMs: 15,
  minCount: 10_000,
  maxCuts: 3,
  watchUntil: 36,
};

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export interface BudgetCut {
  from: number;
  to: number;
  medianMs: number;
  at: number;
  /** How many windows had been measured when this cut was made. */
  window: number;
  /** Set when the next window showed the cut did not help. */
  undone?: boolean;
}

export class FrameBudget {
  readonly cuts: BudgetCut[] = [];
  /** Median of every window measured so far, for the report. */
  readonly windows: number[] = [];
  done = false;
  private deltas: number[] = [];
  private windowStart: number;

  constructor(private readonly o: BudgetOptions = DEFAULT_BUDGET) {
    this.windowStart = o.warmup;
  }

  /**
   * Feeds one frame: `t` is seconds of visible running time, `dtMs` the
   * frame's delta. Returns a lower count when the frames ran slow.
   */
  frame(t: number, dtMs: number, count: number): number | null {
    if (this.done || t < this.windowStart) return null;
    // Long gaps are a hidden tab or a stall, not the frame rate.
    if (dtMs > 0 && dtMs < 250) this.deltas.push(dtMs);
    if (t < this.windowStart + this.o.window) return null;
    const enough = this.deltas.length >= 8;
    const m = enough ? median(this.deltas) : 0;
    this.deltas = [];
    this.windowStart = t + 0.5;
    if (t >= this.o.watchUntil) this.done = true;
    if (!enough) return null;
    this.windows.push(m);
    const last = this.cuts[this.cuts.length - 1];
    if (last && !last.undone && this.windows.length === last.window + 1 && m > last.medianMs * 0.85) {
      last.undone = true;
      this.done = true;
      return last.from;
    }
    if (m <= this.o.slowMs || count <= this.o.minCount) return null;
    const next = Math.max(this.o.minCount, Math.floor((count * Math.min(0.9, Math.max(0.35, this.o.targetMs / m))) / 1000) * 1000);
    if (next >= count) return null;
    this.cuts.push({ from: count, to: next, medianMs: m, at: t, window: this.windows.length });
    if (this.cuts.length >= this.o.maxCuts) this.done = true;
    return next;
  }
}
