// "Save image": the current frame as a PNG at screen size or 4K, and the
// share link. On a phone both go through the share sheet when it can take
// them, since a download there lands somewhere hard to find.

import type { App } from "../app/app";
import { actionNote, announce, flash } from "./chrome";

const FOUR_K = 3840;

export const coarse = () => matchMedia("(pointer: coarse)").matches;

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

export async function saveImage(app: App, fourK: boolean, button: HTMLButtonElement): Promise<void> {
  if (button.getAttribute("aria-busy") === "true") return;
  button.setAttribute("aria-busy", "true");
  flash(button, "Saving…", 60_000);
  try {
    const long = fourK ? Math.min(FOUR_K, app.stage.maxExport) : null;
    const blob = await app.snapshot(long);
    const name = `lightpetal-${app.flower.id}-${app.settings.seed}${fourK ? "-4k" : ""}.png`;
    const file = new File([blob], name, { type: "image/png" });
    if (coarse() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        flash(button, "Shared");
        return;
      } catch (e) {
        if (isAbort(e)) {
          flash(button, "Not saved", 1500);
          return;
        }
        // The share sheet refused (its gesture expired while encoding): download instead.
      }
    }
    download(blob, name);
    flash(button, "Saved");
    announce(`Saved ${name}`);
  } catch {
    // Saving at 4K can run out of GPU memory where the screen size still fits.
    const text = fourK ? "The 4K image couldn’t be saved. Try Save image." : "The image couldn’t be saved. Try again.";
    flash(button, "Couldn’t save", 3000);
    actionNote(text);
    announce(text);
  } finally {
    button.removeAttribute("aria-busy");
  }
}

export async function shareLink(button: HTMLButtonElement, flushUrl: () => void): Promise<void> {
  flushUrl();
  const url = location.href;
  if (coarse() && navigator.share) {
    try {
      await navigator.share({ title: document.title, url });
      return;
    } catch (e) {
      if (isAbort(e)) return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    flash(button, "Link copied");
    announce("Link copied. It opens this exact flower.");
  } catch {
    const text = "The link couldn’t be copied. Copy it from the address bar.";
    flash(button, "Couldn’t copy", 3000);
    actionNote(text);
    announce(text);
  }
}

/** Labels the link button for what it will do here. */
export function prepareLinkButton(button: HTMLButtonElement): void {
  if (!(coarse() && "share" in navigator)) return;
  const label = button.querySelector("span");
  if (label) label.textContent = "Share link";
  button.querySelector("use")?.setAttribute("href", "#i-share");
}
