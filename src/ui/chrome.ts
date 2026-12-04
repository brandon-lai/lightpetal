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

  // The settings icon recedes after three seconds without movement. It never
  // hides while the panel is open, and focus brings it back (CSS).
  const sleep = () => {
    if (!panel.matches(":popover-open")) root.classList.add("idle");
  };
  const wake = () => {
    root.classList.remove("idle");
    clearTimeout(timer);
    timer = window.setTimeout(sleep, IDLE_MS);
  };
  for (const type of ["pointermove", "pointerdown", "wheel", "keydown", "focusin"] as const) {
    addEventListener(type, wake, { passive: true, capture: true });
  }
  panel.addEventListener("toggle", wake);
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
