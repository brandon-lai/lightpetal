// "Save loop": a short clip of the current view, for X or Instagram. It runs
// seven seconds, one full breath of the held flower (flower.vert.glsl), so on
// repeat it shows no jump. While it records the panel closes, the flower is
// centred and auto-orbit holds still; the frame is scaled to at most 1920 px
// on the long side, the most either site keeps.

import type { App } from "../app/app";
import { actionNote, announce, flash } from "./chrome";
import { coarse, download, isAbort } from "./export";

/** The breathing period in flower.vert.glsl. */
export const LOOP_SECONDS = 7;
const LONG_SIDE = 1920;
const FPS = 30;
/** How long a finished clip waits on a phone for the tap that shares it. */
const PENDING_MS = 120_000;

// MP4 first: X and Instagram take H.264, not WebM. Firefox records WebM only.
const FORMATS: readonly (readonly [mime: string, ext: string])[] = [
  ["video/mp4;codecs=avc1", "mp4"],
  ["video/mp4", "mp4"],
  ["video/webm;codecs=vp9", "webm"],
  ["video/webm", "webm"],
];

export interface VideoFormat {
  mime: string;
  ext: string;
}

export function videoFormat(): VideoFormat | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
  const hit = FORMATS.find(([mime]) => MediaRecorder.isTypeSupported(mime));
  return hit ? { mime: hit[0], ext: hit[1] } : null;
}

/** Records LOOP_SECONDS of the canvas. Resolves with the clip, or null if `signal` stopped it. */
function record(app: App, format: VideoFormat, signal: AbortSignal): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    const src = app.stage.renderer.domElement;
    const k = Math.min(1, LONG_SIDE / Math.max(src.width, src.height));
    // H.264 needs even dimensions.
    const even = (x: number) => Math.max(2, Math.round((x * k) / 2) * 2);
    const canvas = Object.assign(document.createElement("canvas"), { width: even(src.width), height: even(src.height) });
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return reject(new Error("No 2D canvas."));
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
    // Thousands of moving points are hard to compress; too few bits turn them to mush.
    const bits = Math.round(Math.min(16e6, Math.max(4e6, canvas.width * canvas.height * FPS * 0.15)));
    const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: bits });
    const chunks: Blob[] = [];
    let stopped = false;
    let started = -1;
    let last = Number.NEGATIVE_INFINITY;

    const finish = () => {
      release();
      if (recorder.state !== "inactive") recorder.stop();
      else resolve(null);
      track?.stop();
    };
    recorder.addEventListener("dataavailable", (e) => {
      if (e.data.size) chunks.push(e.data);
    });
    recorder.addEventListener("stop", () => resolve(stopped ? null : new Blob(chunks, { type: format.mime.split(";")[0] })));
    recorder.addEventListener("error", () => {
      release();
      track?.stop();
      reject(new Error("The recorder failed."));
    });
    signal.addEventListener(
      "abort",
      () => {
        stopped = true;
        finish();
      },
      { once: true },
    );

    const release = app.capture((frame) => {
      // This runs inside the render loop, outside the promise: a recorder
      // that refuses to start must reject here, or the button would say
      // "Recording…" until the clip's length ran out.
      try {
        const now = performance.now();
        if (started < 0) {
          started = now;
          recorder.start();
        }
        if (now - started >= LOOP_SECONDS * 1000) return finish();
        if (now - last < 1000 / FPS - 4) return;
        last = now;
        ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
        track?.requestFrame();
      } catch (e) {
        release();
        track?.stop();
        reject(e);
      }
    });
  });
}

let pending: File | null = null;
let pendingTimer = 0;

async function sharePending(button: HTMLButtonElement): Promise<void> {
  const file = pending;
  if (!file) return;
  try {
    await navigator.share({ files: [file] });
    pending = null;
    flash(button, "Shared");
  } catch (e) {
    if (isAbort(e)) return;
    pending = null;
    download(file, file.name);
    flash(button, "Saved");
    announce(`Saved ${file.name}`);
  }
}

export async function saveLoop(app: App, format: VideoFormat, button: HTMLButtonElement, panel: HTMLElement): Promise<void> {
  if (pending) return sharePending(button);
  if (app.recording) return;
  const root = document.documentElement;
  const ring = document.querySelector<HTMLElement>(".open");
  ring?.style.setProperty("--rec-dur", `${LOOP_SECONDS}s`);
  button.setAttribute("aria-busy", "true");
  flash(button, "Recording…", 60_000);
  if (panel.matches(":popover-open")) panel.hidePopover();
  root.classList.add("recording");
  announce(`Recording ${LOOP_SECONDS} seconds of the flower.`);
  const controller = new AbortController();
  // A hidden tab stops drawing, which would leave a frozen stretch in the clip.
  const onHide = () => {
    if (document.hidden) controller.abort();
  };
  document.addEventListener("visibilitychange", onHide);
  // The panel closed for the recording; whatever happens next is said there,
  // beside the button that tries again.
  const reopen = (note: string | null) => {
    if (!panel.matches(":popover-open")) panel.showPopover();
    button.focus();
    // After the panel is open, so the note can scroll into view.
    actionNote(note);
  };
  try {
    const blob = await record(app, format, controller.signal);
    if (!blob) {
      const text = "The recording stopped because the page was hidden. Save loop again.";
      flash(button, "Stopped", 2500);
      reopen(text);
      announce(text);
      return;
    }
    const name = `lightpetal-${app.flower.id}-${app.settings.seed}-loop.${format.ext}`;
    const file = new File([blob], name, { type: blob.type });
    if (coarse() && navigator.canShare?.({ files: [file] })) {
      // The share sheet needs a fresh tap: the one that started the
      // recording expired seconds ago. The panel comes back holding the clip.
      pending = file;
      clearTimeout(pendingTimer);
      pendingTimer = window.setTimeout(() => (pending = null), PENDING_MS);
      flash(button, "Share loop", PENDING_MS);
      reopen(null);
      announce("The loop is ready. Share loop saves it or sends it to an app.");
      return;
    }
    download(blob, name);
    flash(button, "Saved");
    announce(`Saved ${name}`);
  } catch {
    const text = "The loop couldn’t be recorded. Save an image instead.";
    flash(button, "Couldn’t record", 3000);
    reopen(text);
    announce(text);
  } finally {
    root.classList.remove("recording");
    button.removeAttribute("aria-busy");
    document.removeEventListener("visibilitychange", onHide);
  }
}
