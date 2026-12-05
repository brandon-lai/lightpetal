// Renders the shipped stills from Lightpetal itself, never from a photo:
//   public/og.jpg              1200×630 link preview, the flower beside its name
//   public/still.webp          1200×1200, shown where WebGL2 is off
//   public/apple-touch-icon.png 180×180, the flower from above
//   public/favicon.ico         16/32/48 px, rasterised from public/favicon.svg
//
// Usage: start the dev server (npm run dev), then
//   node scripts/stills.mjs [dev-url] [out-dir]
// It needs Google Chrome with a GPU (CHROME=/path/to/chrome to override) and
// reads the dev-only window.__lp hook, so it can't run against a build.

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const base = (process.argv[2] ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const out = resolve(process.argv[3] ?? "public");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SEED = 4242;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), "lightpetal-stills-"));
const chrome = spawn(
  CHROME,
  ["--headless=new", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"],
  { stdio: "ignore" },
);
const quit = (code) => {
  chrome.kill();
  setTimeout(() => {
    rmSync(profile, { recursive: true, force: true });
    process.exit(code);
  }, 300);
};
setTimeout(() => {
  console.error("Timed out.");
  quit(2);
}, 180_000);

let target;
for (let i = 0; i < 80 && !target; i++) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
  } catch {
    // Chrome is still starting.
  }
  if (!target) await sleep(250);
}
if (!target) {
  console.error("Chrome didn't start.");
  quit(1);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
let seq = 0;
const waiting = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
  }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = ++seq;
    waiting.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (body) => {
  const r = await send("Runtime.evaluate", { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "evaluation failed");
  return r.result?.result?.value;
};

/** Opens the flower at a size and holds it at full bloom, camera still. */
async function open(width, height, dpr, query = "") {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: false, screenWidth: width, screenHeight: height });
  await send("Page.navigate", { url: `${base}/?seed=${SEED}&orbit=0${query}` });
  for (let i = 0; i < 80; i++) {
    if (await evaluate("return !!window.__lp?.app")) break;
    await sleep(250);
  }
  await evaluate(`
    const app = __lp.app;
    app.update({ count: 80000 });
    __lightpetal.seek(40);
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 600));
  `);
}

// In-page helpers: render the current frame and hand back base64.
const helpers = `
  const app = __lp.app;
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const load = (blob) => createImageBitmap(blob);
  const b64 = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.readAsDataURL(blob); });
  const encode = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const canvas2d = (w, h) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; return [c, x]; };
`;

const write = (name, data) => {
  writeFileSync(join(out, name), Buffer.from(data, "base64"));
  console.log("wrote", join(out, name));
};

// og.jpg: drawn at twice the size on a wider canvas, then cropped and halved,
// so the flower sits right of centre with its name beside it, clear of the
// corner where X prints the domain. JPEG, because a PNG of this much fine
// light weighs 1.2 MB and some link previews (WhatsApp) skip images that big.
await open(1540, 630, 2);
write(
  "og.jpg",
  await evaluate(`${helpers}
    app.stage.setView(0, 0.42, 1);
    await frame();
    const shot = await load(await app.snapshot(null));
    const [c, x] = canvas2d(1200, 630);
    x.drawImage(shot, 0, 0, 2400, 1260, 0, 0, 1200, 630);
    x.fillStyle = css("--text-strong");
    x.font = "italic 420 66px " + css("--font-name");
    x.fillText("Lightpetal", 88, 318);
    x.fillStyle = css("--text-name");
    x.font = "400 25px " + css("--font-ui");
    x.fillText("A flower made of light", 92, 362);
    return b64(await encode(c, "image/jpeg", 0.9));
  `),
);

// still.webp: the fallback where WebGL2 is off.
await open(1200, 1200, 1);
write(
  "still.webp",
  await evaluate(`${helpers}
    await frame();
    const shot = await load(await app.snapshot(null));
    const [c, x] = canvas2d(1200, 1200);
    x.drawImage(shot, 0, 0);
    return b64(await encode(c, "image/webp", 0.88));
  `),
);

// apple-touch-icon.png: from above, the whole flower inside iOS's rounded
// mask, drawn at 2× and reduced (at 4× the rims average into grey).
await open(360, 360, 1);
write(
  "apple-touch-icon.png",
  await evaluate(`${helpers}
    app.stage.setView(0, 0.1, 0.84);
    await frame();
    const shot = await load(await app.snapshot(null));
    const [c, x] = canvas2d(180, 180);
    x.drawImage(shot, 0, 0, 360, 360, 0, 0, 180, 180);
    return b64(await encode(c, "image/png"));
  `),
);

// favicon.ico: PNG entries at 16, 32 and 48 px from the drawn SVG mark.
const sizes = [16, 32, 48];
const pngs = JSON.parse(
  await evaluate(`${helpers}
    const img = new Image();
    img.src = "/favicon.svg";
    await img.decode();
    const out = [];
    for (const s of ${JSON.stringify(sizes)}) {
      const [c, x] = canvas2d(s, s);
      x.drawImage(img, 0, 0, s, s);
      out.push(await b64(await encode(c, "image/png")));
    }
    return JSON.stringify(out);
  `),
).map((s) => Buffer.from(s, "base64"));
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((png, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(sizes[i] % 256, e);
  header.writeUInt8(sizes[i] % 256, e + 1);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(png.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += png.length;
});
writeFileSync(join(out, "favicon.ico"), Buffer.concat([header, ...pngs]));
console.log("wrote", join(out, "favicon.ico"));

ws.close();
quit(0);
