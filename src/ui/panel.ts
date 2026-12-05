// The settings panel: presets first, Advanced one level down. Native
// controls only (popover, radios, range, color, checkbox), so Escape, focus
// return, arrow keys and screen-reader names come from the browser.

import type { App } from "../app/app";
import { LOOKS, lookById, lookStops } from "../app/looks";
import { AFTER_IDS, RANGES, type Settings } from "../app/settings";
import type { AfterBloom } from "../app/timeline";
import { FLOWERS } from "../flower/library";
import { actionNote } from "./chrome";

type RangeKey = "count" | "size" | "shimmer" | "glow" | "duration" | "drift";

const RANGE_KEYS: readonly RangeKey[] = ["count", "size", "shimmer", "glow", "duration", "drift"];

type ViewKey = "az" | "el" | "zoom";

const VIEW_KEYS: readonly ViewKey[] = ["az", "el", "zoom"];

const AFTER_NAMES: Record<AfterBloom, string> = { hold: "Hold", loop: "Loop with fade", once: "Play once" };

const count = new Intl.NumberFormat("en-US");

/**
 * What each slider's readout shows, and what a screen reader hears. The
 * readouts are plain spans, not <output>: an <output> is a live region, which
 * would say each value a second time and, for the View sliders, read the
 * turning camera aloud. The slider's aria-valuetext speaks it once.
 */
const FORMAT: Record<RangeKey, (v: number) => [shown: string, spoken: string]> = {
  count: (v) => [count.format(v), `${count.format(v)} particles`],
  size: (v) => [v.toFixed(2), v.toFixed(2)],
  shimmer: (v) => [v.toFixed(2), v === 0 ? "0, steady" : v === 1 ? "1, sparkling" : v.toFixed(2)],
  glow: (v) => [v.toFixed(2), v.toFixed(2)],
  duration: (v) => [`${v} s`, `${v} seconds`],
  drift: (v) => [v.toFixed(2), v === 0 ? "0, still" : v === 1 ? "1, windy" : v.toFixed(2)],
};

/** Shown angles take a true minus sign, not a hyphen. */
const signed = (v: number) => (v < 0 ? `\u2212${-v}` : String(v));

/** Tilt is measured from straight above (180° is straight below); Distance is a multiple of the one that frames the whole flower. */
const VIEW_FORMAT: Record<ViewKey, (v: number) => [shown: string, spoken: string]> = {
  az: (v) => [`${signed(v)}°`, `${v} degrees`],
  el: (v) => [`${signed(v)}°`, v <= 90 ? `${v} degrees from above` : `${180 - v} degrees from below`],
  zoom: (v) => [`${v.toFixed(2)}×`, v === 1 ? "1, the whole flower in view" : `${v.toFixed(2)} times the framing distance`],
};

const DEG = 180 / Math.PI;

export interface PanelActions {
  save(fourK: boolean, button: HTMLButtonElement): void;
  /** Absent where the browser can't record video; the button is then removed. */
  loop?: (button: HTMLButtonElement) => void;
  link(button: HTMLButtonElement): void;
  wallpaper(): void;
  isWallpaper(): boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function icon(id: string, className = ""): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#${id}`);
  svg.append(use);
  return svg;
}

function radio(name: string, value: string, label: Node | string, extra?: Node): HTMLLabelElement {
  const input = el("input", { type: "radio", name, value });
  const row = el("label", { className: "choice" }, input);
  if (extra) row.append(extra);
  row.append(label, icon("i-tick", "tick"));
  return row;
}

export function mountPanel(panel: HTMLElement, app: App, actions: PanelActions): () => void {
  const q = <T extends Element>(sel: string) => panel.querySelector<T>(sel)!;

  // ---- flowers and looks, built from the library so a new JSON preset
  // appears here with no code change.
  const flowers = q<HTMLElement>("[data-flowers]");
  for (const f of FLOWERS) {
    const name = el("span", { className: "flower-name" }, el("span", {}, f.name), el("i", { lang: "la" }, f.binomial));
    flowers.append(radio("flower", f.id, name));
  }
  const looks = q<HTMLElement>("[data-looks]");
  const swatches = new Map<string, HTMLElement>();
  for (const l of LOOKS) {
    const sw = el("span", { className: "swatch" });
    swatches.set(l.id, sw);
    looks.append(radio("look", l.id, l.name, sw));
  }
  const after = q<HTMLElement>("[data-after]");
  for (const id of AFTER_IDS) after.append(radio("after", id, AFTER_NAMES[id]));

  panel.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.type !== "radio") return;
    if (t.name === "flower") app.update({ flower: t.value });
    // A look is a whole palette, so it replaces any colors picked by hand.
    if (t.name === "look") app.update({ look: t.value as Settings["look"], centre: null, edge: null });
    if (t.name === "after") app.update({ after: t.value as AfterBloom });
  });

  // ---- sliders: live while dragging; the particle count, which rebuilds
  // buffers, applies on release.
  const ranges = new Map<RangeKey, HTMLInputElement>();
  const outputs = new Map<RangeKey, HTMLElement>();
  let dragging: RangeKey | null = null;
  const showValue = (key: RangeKey, v: number) => {
    const [shown, spoken] = FORMAT[key](v);
    const out = outputs.get(key)!;
    if (out.textContent !== shown) out.textContent = shown;
    ranges.get(key)!.setAttribute("aria-valuetext", spoken);
  };
  for (const key of RANGE_KEYS) {
    const input = q<HTMLInputElement>(`input[data-key="${key}"]`);
    const [lo, hi] = RANGES[key];
    input.min = String(lo);
    input.max = String(hi);
    ranges.set(key, input);
    outputs.set(key, q<HTMLElement>(`[data-out="${key}"]`));
    input.addEventListener("pointerdown", () => (dragging = key));
    input.addEventListener("input", () => {
      const v = Number(input.value);
      showValue(key, v);
      if (key !== "count") app.update({ [key]: v });
    });
    input.addEventListener("change", () => {
      dragging = null;
      if (key === "count") app.update({ count: Number(input.value) });
    });
  }
  addEventListener("pointerup", () => (dragging = null));

  // ---- colors and switches
  const centre = q<HTMLInputElement>("#f-centre");
  const edge = q<HTMLInputElement>("#f-edge");
  centre.addEventListener("input", () => app.update({ centre: centre.value }));
  edge.addEventListener("input", () => app.update({ edge: edge.value }));
  const orbit = q<HTMLInputElement>("#f-orbit");
  const companions = q<HTMLInputElement>("#f-companions");
  orbit.addEventListener("change", () => app.update({ orbit: orbit.checked }));
  companions.addEventListener("change", () => app.update({ companions: companions.checked }));

  // ---- actions
  const button = (name: string) => q<HTMLButtonElement>(`[data-action="${name}"]`);
  // A note under the actions lasts until the next action is pressed.
  panel.addEventListener(
    "click",
    (e) => {
      if ((e.target as Element).closest("[data-action]")) actionNote(null);
    },
    { capture: true },
  );
  button("replay").addEventListener("click", () => app.replay());
  button("pause").addEventListener("click", () => app.setPaused(!app.paused));
  button("save").addEventListener("click", (e) => actions.save(false, e.currentTarget as HTMLButtonElement));
  button("save4k").addEventListener("click", (e) => actions.save(true, e.currentTarget as HTMLButtonElement));
  const loop = actions.loop;
  if (loop) button("loop").addEventListener("click", (e) => loop(e.currentTarget as HTMLButtonElement));
  else {
    button("loop").remove();
    button("wallpaper").classList.remove("wide");
  }
  button("link").addEventListener("click", (e) => actions.link(e.currentTarget as HTMLButtonElement));
  button("wallpaper").addEventListener("click", () => actions.wallpaper());
  button("reset-colours").addEventListener("click", () => app.update({ centre: null, edge: null }));

  // Opening Advanced brings its first controls into view in a short panel.
  const advanced = q<HTMLDetailsElement>("details.advanced");
  advanced.addEventListener("toggle", () => {
    if (!advanced.open) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    advanced.querySelector("summary")!.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  });

  // ---- the view: Turn, Tilt and Distance do from the keyboard, or with
  // one tap, what dragging and pinching do. Choosing a view stops
  // auto-orbit, so the view is kept in the link.
  const views = new Map<ViewKey, HTMLInputElement>();
  const viewOutputs = new Map<ViewKey, HTMLElement>();
  let viewDragging: ViewKey | null = null;
  const viewNow = (): Record<ViewKey, number> => {
    const v = app.stage.getView();
    return { az: v.azimuth * DEG, el: v.polar * DEG, zoom: v.zoom };
  };
  // What a slider shows: whole degrees, and distance to two places.
  const stepped = (key: ViewKey, v: number) => (key === "zoom" ? Math.round(v * 100) / 100 : Math.round(v));
  const showView = (key: ViewKey, v: number) => {
    const [shown, spoken] = VIEW_FORMAT[key](v);
    const out = viewOutputs.get(key)!;
    if (out.textContent !== shown) out.textContent = shown;
    const input = views.get(key)!;
    if (input.getAttribute("aria-valuetext") !== spoken) input.setAttribute("aria-valuetext", spoken);
  };
  for (const key of VIEW_KEYS) {
    const input = q<HTMLInputElement>(`input[data-view="${key}"]`);
    const [lo, hi] = RANGES[key];
    input.min = String(lo);
    input.max = String(hi);
    views.set(key, input);
    viewOutputs.set(key, q<HTMLElement>(`[data-out-view="${key}"]`));
    input.addEventListener("pointerdown", () => (viewDragging = key));
    // A focused slider stops following the orbit (a value that changes under
    // a screen reader is read out each time), so an arrow key first catches
    // up with the camera and then steps from where the flower is now.
    input.addEventListener("keydown", () => (input.value = String(stepped(key, viewNow()[key]))));
    input.addEventListener("input", () => {
      // The other two axes keep their exact values, so moving one slider
      // never nudges the camera along the others.
      const view = { ...viewNow(), [key]: Number(input.value) };
      showView(key, stepped(key, view[key]));
      app.update({ orbit: false, view });
    });
  }
  addEventListener("pointerup", () => (viewDragging = null));
  addEventListener("pointercancel", () => (viewDragging = null));
  // Auto-orbit, drags and pinches move the camera without a settings change,
  // so while the sliders are on screen they follow it frame by frame.
  let viewFrame = 0;
  const followView = () => {
    viewFrame = 0;
    if (!panel.matches(":popover-open") || !advanced.open) return;
    const now = viewNow();
    for (const key of VIEW_KEYS) {
      const input = views.get(key)!;
      if (key === viewDragging || input === document.activeElement) continue;
      const v = stepped(key, now[key]);
      // Compared with the last value written, not input.value: Distance
      // snaps to its 0.05 step, and would otherwise be rewritten every frame.
      if (input.dataset.live !== String(v)) {
        input.value = String(v);
        input.dataset.live = String(v);
      }
      showView(key, v);
    }
    viewFrame = requestAnimationFrame(followView);
  };
  const startFollowing = () => {
    if (!viewFrame) viewFrame = requestAnimationFrame(followView);
  };
  panel.addEventListener("toggle", startFollowing);
  advanced.addEventListener("toggle", startFollowing);
  startFollowing();

  // ---- the scroll cue (.panel::after in main.css): on while more lies
  // below. Watching the children too catches content that grows, such as
  // Advanced opening or a note appearing, inside a panel at its full height.
  const cue = () => panel.toggleAttribute("data-more", panel.scrollTop + panel.clientHeight < panel.scrollHeight - 2);
  panel.addEventListener("scroll", cue, { passive: true });
  const sized = new ResizeObserver(cue);
  sized.observe(panel);
  for (const child of panel.children) sized.observe(child);

  // ---- state -> controls
  const check = (name: string, value: string) => {
    const input = panel.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
    if (input && !input.checked) input.checked = true;
  };
  const note = q<HTMLElement>("#n-count");

  const render = () => {
    const s = app.settings;
    check("flower", s.flower);
    check("look", s.look);
    check("after", s.after);
    for (const l of LOOKS) {
      const [c0, , c2, c3] = lookStops(l, app.flower);
      swatches.get(l.id)!.style.background = `radial-gradient(circle, ${c0} 0 28%, ${c2} 55%, ${c3})`;
    }
    const values: Record<RangeKey, number> = {
      count: app.requestedCount,
      size: s.size,
      shimmer: s.shimmer,
      glow: s.glow,
      duration: s.duration,
      drift: s.drift,
    };
    for (const key of RANGE_KEYS) {
      if (key === dragging) continue;
      const input = ranges.get(key)!;
      if (Number(input.value) !== values[key]) input.value = String(values[key]);
      showValue(key, values[key]);
    }
    const scaled = app.autoScaled;
    note.hidden = !scaled;
    if (scaled) note.textContent = `Drawing ${count.format(app.drawnCount)} so the motion stays smooth on this device.`;

    const [c0, , , c3] = lookStops(lookById(s.look), app.flower);
    const centreHex = s.centre ?? c0;
    const edgeHex = s.edge ?? c3;
    if (document.activeElement !== centre && centre.value !== centreHex) centre.value = centreHex;
    if (document.activeElement !== edge && edge.value !== edgeHex) edge.value = edgeHex;
    button("reset-colours").disabled = !s.centre && !s.edge;
    orbit.checked = app.orbitOn;
    companions.checked = s.companions;
    button("pause").setAttribute("aria-pressed", String(app.paused));
    button("wallpaper").setAttribute("aria-pressed", String(actions.isWallpaper()));
  };
  render();
  app.onChange(render);
  return render;
}
