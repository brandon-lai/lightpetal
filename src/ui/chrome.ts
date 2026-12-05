// The page around the flower: the idle fade, wallpaper mode, and the quiet
// announcements a screen reader hears after an action.

const IDLE_MS = 3000;

export interface Chrome {
  readonly wallpaper: boolean;
  setWallpaper(on: boolean): void;
  onWallpaperChange(fn: (on: boolean) => void): void;
}

type FullscreenRoot = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FullscreenDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };

const fullscreenElement = () => document.fullscreenElement ?? (document as FullscreenDoc).webkitFullscreenElement ?? null;

function enterFullscreen(): void {
  const root = document.documentElement as FullscreenRoot;
  try {
    // iPhone Safari has neither; wallpaper mode then just hides the interface.
    const p = root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen?.();
    if (p instanceof Promise) p.catch(() => {});
  } catch {
    // Refused (no user gesture, or an iframe without permission): stay windowed.
  }
}

function exitFullscreen(): void {
  if (!fullscreenElement()) return;
  const doc = document as FullscreenDoc;
  const p = document.exitFullscreen ? document.exitFullscreen() : doc.webkitExitFullscreen?.();
  if (p instanceof Promise) p.catch(() => {});
}

export function mountChrome(panel: HTMLElement): Chrome {
  const root = document.documentElement;
  let timer = 0;
  let wallpaper = false;
  const listeners = new Set<(on: boolean) => void>();
  // Where the pointer was on screen when the interface last went, and where
  // it is now. Screen coordinates, because entering fullscreen moves the page
  // under a cursor that stays put.
  let anchor: { x: number; y: number } | null = null;
  let pointer: { x: number; y: number } | null = null;

  // The settings icon recedes after three seconds without movement. It never
  // hides while the panel is open, and focus brings it back (CSS).
  const sleep = () => {
    if (panel.matches(":popover-open")) return;
    root.classList.add("idle");
    anchor = pointer;
  };
  const wake = () => {
    root.classList.remove("idle");
    clearTimeout(timer);
    timer = window.setTimeout(sleep, IDLE_MS);
  };
  // A move counts once the pointer has travelled 3 px since the interface
  // went, so a browser's own pointer event under a still cursor doesn't wake it.
  addEventListener(
    "pointermove",
    (e) => {
      pointer = { x: e.screenX, y: e.screenY };
      if (anchor && root.classList.contains("idle") && Math.hypot(pointer.x - anchor.x, pointer.y - anchor.y) < 3) return;
      wake();
    },
    { passive: true, capture: true },
  );
  addEventListener(
    "pointerdown",
    (e) => {
      pointer = { x: e.screenX, y: e.screenY };
      wake();
    },
    { passive: true, capture: true },
  );
  for (const type of ["wheel", "keydown"] as const) {
    addEventListener(type, wake, { passive: true, capture: true });
  }
  // Closing the panel fires "toggle" and hands focus back to the settings
  // button just after wallpaper mode has hidden everything. Neither is the
  // visitor, so in wallpaper mode only their own input wakes the interface;
  // a keyboard user's Tab still does, through keydown.
  const wakeUnlessWallpaper = () => {
    if (!wallpaper) wake();
  };
  addEventListener("focusin", wakeUnlessWallpaper, { passive: true, capture: true });
  panel.addEventListener("toggle", wakeUnlessWallpaper);
  wake();

  const setWallpaper = (on: boolean) => {
    if (on === wallpaper) return;
    wallpaper = on;
    root.classList.toggle("wallpaper", on);
    if (on) {
      if (panel.matches(":popover-open")) panel.hidePopover();
      enterFullscreen();
      // Everything but the flower goes at once, until the pointer moves.
      clearTimeout(timer);
      root.classList.add("idle");
      anchor = pointer;
    } else {
      exitFullscreen();
      wake();
    }
    listeners.forEach((fn) => fn(on));
  };

  const onFullscreenChange = () => {
    if (!fullscreenElement() && wallpaper) setWallpaper(false);
  };
  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("webkitfullscreenchange", onFullscreenChange);
  // Without the Fullscreen API, Escape still leaves wallpaper mode.
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && wallpaper && !fullscreenElement()) setWallpaper(false);
  });

  return {
    get wallpaper() {
      return wallpaper;
    },
    setWallpaper,
    onWallpaperChange: (fn) => listeners.add(fn),
  };
}

/** Says `text` once through the polite live region. */
export function announce(text: string): void {
  const region = document.getElementById("announce");
  if (!region) return;
  region.textContent = "";
  window.setTimeout(() => (region.textContent = text), 60);
}

/**
 * Puts a sentence under the panel's actions, or clears it with null. It stays
 * until the next action, so an error and its way out never live only in a
 * label that reverts after a few seconds.
 */
export function actionNote(text: string | null): void {
  const note = document.querySelector<HTMLElement>("[data-action-note]");
  if (!note) return;
  note.textContent = text ?? "";
  note.hidden = !text;
  // A scrolled panel (Advanced open, or the phone sheet) can hold the note out
  // of view; bring it just into view, clear of the fade (scroll-padding).
  if (text) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    note.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }
}

const flashes = new WeakMap<HTMLElement, number>();

/** Swaps a button's label for a short confirmation, then puts it back. */
export function flash(button: HTMLButtonElement, text: string, ms = 2200): void {
  const label = button.querySelector("span");
  if (!label) return;
  if (!label.dataset.label) label.dataset.label = label.textContent ?? "";
  label.textContent = text;
  clearTimeout(flashes.get(button));
  flashes.set(
    button,
    window.setTimeout(() => (label.textContent = label.dataset.label ?? ""), ms),
  );
}
