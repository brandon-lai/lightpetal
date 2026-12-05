// The stylesheet is linked from index.html, so it applies even if this module never loads.
import { App } from "./app/app";
import { parseSettings, serializeSettings } from "./app/settings";
import { newSeed } from "./flower/hash";
import { FLOWERS } from "./flower/library";
import { mountChrome } from "./ui/chrome";
import { prepareLinkButton, saveImage, shareLink } from "./ui/export";
import { saveLoop, videoFormat } from "./ui/loop";
import { mountPanel } from "./ui/panel";

function hasWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/**
 * Phones and small touch tablets (an iPad mini, long side under 1,100 px) get
 * the lighter default of 30,000 points; larger tablets and laptops get 80,000.
 */
function isMobile(): boolean {
  const short = Math.min(screen.width, screen.height);
  const long = Math.max(screen.width, screen.height);
  return short < 600 || (matchMedia("(pointer: coarse)").matches && long < 1100);
}

/** Keys typed into a control belong to the control. */
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && !!target.closest("input, textarea, select, button, summary, a, [contenteditable], dialog, [popover]");
}

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const flowerIds = FLOWERS.map((f) => f.id);

if (!hasWebGL2()) {
  document.documentElement.classList.add("no-webgl");
} else {
  const settings = parseSettings(location.search, { newSeed, flowers: flowerIds });
  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const app = new App(canvas, settings, {
    reducedMotion: reducedQuery.matches,
    mobile: isMobile(),
    stressMs: import.meta.env.DEV ? Number(new URLSearchParams(location.search).get("stress")) || 0 : 0,
  });
  reducedQuery.addEventListener("change", (e) => app.setReducedMotion(e.matches));

  // The seed goes into the address bar at once, so even a link copied
  // straight from it draws this exact flower. Slider drags are coalesced:
  // browsers throttle a page that rewrites its URL every frame.
  let urlTimer = 0;
  const syncUrl = () => {
    clearTimeout(urlTimer);
    const q = serializeSettings(app.settings, flowerIds);
    if (location.search.slice(1) !== q) history.replaceState(null, "", `${location.pathname}?${q}`);
  };
  syncUrl();
  app.onChange(() => {
    clearTimeout(urlTimer);
    urlTimer = window.setTimeout(syncUrl, 250);
  });

  const name = document.querySelector<HTMLElement>(".name i");
  const showName = () => {
    if (name && name.textContent !== app.flower.binomial) name.textContent = app.flower.binomial;
    const label = `A ${app.flower.name.toLowerCase()} drawn in points of light on a dark background`;
    if (canvas.getAttribute("aria-label") !== label) canvas.setAttribute("aria-label", label);
  };
  showName();
  app.onChange(showName);

  const panel = document.querySelector<HTMLElement>("#settings")!;
  const chrome = mountChrome(panel);
  const linkButton = panel.querySelector<HTMLButtonElement>('[data-action="link"]')!;
  prepareLinkButton(linkButton);
  const video = videoFormat();
  const renderPanel = mountPanel(panel, app, {
    save: (fourK, button) => void saveImage(app, fourK, button),
    loop: video ? (button) => void saveLoop(app, video, button, panel) : undefined,
    link: (button) => void shareLink(button, syncUrl),
    wallpaper: () => chrome.setWallpaper(!chrome.wallpaper),
    isWallpaper: () => chrome.wallpaper,
  });
  chrome.onWallpaperChange(renderPanel);

  // An open panel moves the flower into the space it leaves free, when it
  // would otherwise cover part of it (a phone's bottom sheet, a tablet).
  const frameForPanel = () => {
    if (!panel.matches(":popover-open")) return app.frameFreeArea(null);
    const r = panel.getBoundingClientRect();
    const radius = app.stage.flowerScreenRadius * 0.92;
    const cx = innerWidth / 2;
    const cy = innerHeight / 2;
    const nearX = Math.max(r.left, Math.min(cx, r.right));
    const nearY = Math.max(r.top, Math.min(cy, r.bottom));
    if (Math.hypot(nearX - cx, nearY - cy) > radius) return app.frameFreeArea(null);
    const sheet = r.width >= innerWidth - 1;
    app.frameFreeArea(sheet ? { x: 0, y: 0, w: innerWidth, h: Math.max(0, r.top) } : { x: 0, y: 0, w: Math.max(0, r.left), h: innerHeight });
  };
  panel.addEventListener("toggle", frameForPanel);
  new ResizeObserver(frameForPanel).observe(panel);
  addEventListener("resize", frameForPanel);

  // Space replays the bloom; Enter is the keyboard's tap, a ripple of light.
  addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    if (e.key === " ") {
      e.preventDefault();
      app.replay();
    } else if (e.key === "Enter") {
      e.preventDefault();
      app.rippleFromHeart();
    }
  });

  app.start();

  // Diagnostics for captures and frame-time measurement. Read-only apart from
  // seek(), which only moves the bloom's clock.
  Object.assign(window, {
    __lightpetal: {
      stats: () => ({
        drawn: app.drawnCount,
        requested: app.requestedCount,
        cuts: app.budget.cuts,
        windows: app.budget.windows,
        frameMs: app.frameMs,
        frames: app.frames,
        running: app.isRunning,
        phase: app.timeline.isResting ? "rest" : app.timeline.phase,
        t: app.timeline.t,
        values: app.timeline.values(),
        dpr: app.stage.dpr,
        buffer: [app.stage.renderer.domElement.width, app.stage.renderer.domElement.height],
      }),
      seek: (t: number) => app.timeline.seek(t),
      /** Draws `n` frames back to back, waiting on the GPU after each; returns ms per frame. */
      bench: (n = 120) => {
        const gl = app.stage.renderer.getContext();
        const px = new Uint8Array(4);
        const times: number[] = [];
        for (let i = 0; i < n; i++) {
          const t0 = performance.now();
          app.step(1 / 60);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          times.push(performance.now() - t0);
        }
        times.sort((a, b) => a - b);
        const at = (q: number) => Number(times[Math.min(times.length - 1, Math.floor(q * times.length))]!.toFixed(2));
        return { median: at(0.5), p90: at(0.9), drawn: app.drawnCount };
      },
    },
  });
  if (import.meta.env.DEV) {
    // Tuning hook: redraw the current flower with part of its preset changed.
    const merge = (x: unknown, y: unknown): unknown => {
      if (Array.isArray(y) || typeof y !== "object" || y === null) return y;
      const out: Record<string, unknown> = { ...(x as Record<string, unknown>) };
      for (const k of Object.keys(y)) out[k] = merge((x as Record<string, unknown> | undefined)?.[k], (y as Record<string, unknown>)[k]);
      return out;
    };
    const variant = (patch: object) => app.stage.setFlower(merge(app.flower, patch) as typeof app.flower, app.settings.seed, app.drawnCount);
    Object.assign(window, { __lp: { app, variant } });
  }
}
