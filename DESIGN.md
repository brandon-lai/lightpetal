---
version: alpha
name: Lightpetal
description: A lit specimen in a dark gallery. The flower is the only light in the room, and the interface is the small label card beside it. One warm ivory ramp, one bud-green accent taken from the flower's closed centre, Brygada 1918 italic for names and Atkinson Hyperlegible Next for everything else.
colors:
  primary: "#d5e6bb"
  on-primary: "#1b220f"
  background: "#050505"
  panel: "#11100e"
  control: "#171613"
  control-hover: "#1f1e1a"
  selected: "#1b220f"
  on-selected: "#e8f4d7"
  foreground: "#f1efe4"
  strong: "#f9f7ee"
  muted: "#adaba1"
  name: "#c7c4b9"
  line: "#2a2924"
  line-strong: "#65635d"
  line-selected: "#bfd49e"
  focus: "#d5e6bb"
  scrollbar: "#44423d"
  light-centre: "#e4f0d2"
  light-inner: "#eef3e2"
  light-middle: "#fbf7ec"
  light-outer: "#f6e4d6"
  light-astilbe: "#d8b89c"
typography:
  name:
    fontFamily: Brygada 1918 Variable
    fontSize: 0.9375rem
    fontWeight: 420
    lineHeight: 1.4
  title:
    fontFamily: Brygada 1918 Variable
    fontSize: 1.25rem
    fontWeight: 460
    lineHeight: 1.2
  body:
    fontFamily: Atkinson Hyperlegible Next Variable
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.45
  control:
    fontFamily: Atkinson Hyperlegible Next Variable
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.45
  label:
    fontFamily: Atkinson Hyperlegible Next Variable
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.45
rounded:
  swatch: 4px
  control: 8px
  panel: 20px
  pill: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  edge: 12px
  name-inset: 20px
  hit: 44px
motion:
  press:
    duration: 150ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  hover:
    duration: 150ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  enter:
    duration: 200ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  exit:
    duration: 150ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  idle:
    duration: 700ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
components:
  name-label:
    textColor: "{colors.name}"
    backgroundColor: "{colors.background}"
    typography: "{typography.name}"
  settings-icon:
    textColor: "{colors.name}"
    backgroundColor: "{colors.background}"
    rounded: "{rounded.pill}"
    width: 44px
    height: 44px
  settings-icon-open:
    textColor: "{colors.strong}"
    backgroundColor: "{colors.control}"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.panel}"
    padding: 12px
    width: 360px
  panel-title:
    textColor: "{colors.strong}"
    backgroundColor: "{colors.panel}"
    typography: "{typography.title}"
  legend:
    textColor: "{colors.muted}"
    backgroundColor: "{colors.panel}"
    typography: "{typography.label}"
  button:
    backgroundColor: "{colors.control}"
    textColor: "{colors.foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: 44px
  button-hover:
    backgroundColor: "{colors.control-hover}"
    textColor: "{colors.strong}"
  button-pressed:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.on-selected}"
  choice:
    backgroundColor: "{colors.control}"
    textColor: "{colors.foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: 44px
  choice-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.on-selected}"
  flower-binomial:
    textColor: "{colors.muted}"
    backgroundColor: "{colors.control}"
    typography: "{typography.name}"
  colour-well:
    backgroundColor: "{colors.control}"
    rounded: "{rounded.control}"
    padding: 4px
    height: 44px
  native-control-accent:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  focus-ring:
    backgroundColor: "{colors.focus}"
    width: 2px
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  input-border:
    backgroundColor: "{colors.line-strong}"
    width: 1px
  selected-border:
    backgroundColor: "{colors.line-selected}"
    width: 1px
  scrollbar-thumb:
    backgroundColor: "{colors.scrollbar}"
  link:
    textColor: "{colors.primary}"
    backgroundColor: "{colors.background}"
  flower-centre-light:
    textColor: "{colors.light-centre}"
    backgroundColor: "{colors.background}"
  flower-inner-light:
    textColor: "{colors.light-inner}"
    backgroundColor: "{colors.background}"
  flower-middle-light:
    textColor: "{colors.light-middle}"
    backgroundColor: "{colors.background}"
  flower-outer-light:
    textColor: "{colors.light-outer}"
    backgroundColor: "{colors.background}"
  astilbe-light:
    textColor: "{colors.light-astilbe}"
    backgroundColor: "{colors.background}"
---

# Lightpetal design

## Overview

**Mode: Experience.** The flower leads and the interface recedes. There is no landing copy and nothing to press first. The page is a canvas, the flower's name in the bottom-left corner, and one settings icon in the bottom-right that fades after three seconds of stillness.

**Scene.** Someone opens a link late in the evening, on a laptop or a phone in a dim room, and the screen is the only light. That settles the dark ground and the low density, and it's why every surface sits close to black.

**World: a lit specimen in a dark gallery.** The mechanism, in one sentence, is that tens of thousands of points of light gather into a flower and open on their own. Generative pieces in this category usually ship the same page: black, a neon accent, a dat.GUI-style slider HUD in monospace and a frosted-glass panel. To get out of that rut I looked to the visitor's world rather than the tool's:
- a florist's cold room at closing time;
- a herbarium sheet with its typed label;
- a museum vitrine with one spot lamp;
- a botanical plate with its Latin caption;
- one stem in a bud vase on a candle-lit table;
- a contact print drying in a darkroom.

Those span paper, glass and light, and plant and cloth. The vitrine with its small printed label carries the mechanism best. The flower is the only light source, and everything else is the label card beside it. The binomial is set in italic because botanical names are, and the panel reads as the specimen card you'd turn over to find the details.

**Signature: light on the petal edges.** Most particles sit on the petal rims, so each ring of the ranunculus reads as a fine line of light with a dimmer stipple beneath it. Every point is a crisp dot; nothing in the flower is blurred. Petals seen edge-on let more light through, a grazing-angle translucency term that stands in for the crepe-paper glow of thin petals. Additive blending plus a capped bloom pass lets the dense centre glow on its own. This is what someone describes an hour later, and the interface never competes with it.

**Mirror test.** A neighbouring "generative flower" PRD would land on black, neon, mono and glass. Three decisions changed:
- The accent is the bud's own green-white (#d5e6bb), sampled from the flower, not a neon.
- Type is a herbarium italic serif with a highly legible grotesque, not monospace.
- The panel is opaque, ivory-tinted label stock with a ring shadow, not frosted glass.

## Colors

**Posture: restrained.** There are two ramps, both built in OKLCH with culori and both tinted toward the flower:
- **Ivory**, hue 95, chroma 0.005 to 0.016. Sampled from the middle petals in Brandon's reference photos. It carries every surface, line and text step.
- **Bud**, hue 125, chroma 0.035 to 0.075. The closed green-white centre. It carries the one accent role (primary, focus and selected), so "chosen" and "the flower's heart" are the same colour.

The ground is the PRD's #050505, never pure black, and no surface is pure white.

**Roles:**
- **Surfaces:** page #050505, panel ivory-925 #11100e, control ivory-900 #171613, control hover ivory-850 #1f1e1a, selected bud-900 #1b220f.
- **Text:** body ivory-100 #f1efe4, strong ivory-50 #f9f7ee, muted ivory-400 #adaba1, the flower's name ivory-300 #c7c4b9, selected bud-100 #e8f4d7.
- **Lines:** divider ivory-800, the colour-well border ivory-600, the selected border bud-300.
- **Effects:** `--ring` is ivory at 10%. It's used for the panel's outline and the look swatches' inner outline.

**The light palette is separate from the interface palette.** The petals' colours (centre #e4f0d2, inner #eef3e2, middle #fbf7ec, outer #f6e4d6 and astilbe #d8b89c) are the PRD's starting points, tuned on screen against the photos. They live in each flower's JSON preset and in the four looks (src/app/looks.ts), not in tokens.css, because they are light added to a black buffer rather than paint on a surface. Pale stops are pushed out from white in OKLab (`enrich`) so their tint survives additive blending.

**Measured contrast.** Text pairs come from `scripts/contrast.mjs` on the running app at 1440 and 390, with the panel closed, open and with Advanced open, plus the 404. All runs had 0 failures.

| Pair | Where | Ratio |
| --- | --- | --- |
| muted #adaba1 on control #171613 | the binomial under each flower in the picker | **7.85:1 (lowest)** |
| muted #adaba1 on panel #11100e | hint, legends, slider values, notes | 8.25:1 |
| muted #adaba1 on ground #050505 | 404 body | 8.84:1 |
| name #c7c4b9 over the canvas | the binomial bottom left, pixel-sampled under full bloom, grain and glow, companions on and off | 11.27:1 against the brightest pixel |
| on-selected #e8f4d7 on selected #1b220f | chosen flower, look and mode | 14.31:1 |
| primary #d5e6bb on ground | the 404's link | 15.39:1 |
| foreground #f1efe4 on control | buttons and rows | 15.68:1 |
| strong #f9f7ee on ground | the 404 head | 18.99:1 |

Non-text pairs, computed with culori:
- focus ring on panel: 14.37:1;
- focus ring on control: 13.67:1;
- settings icon on ground: 11.67:1;
- selected border: 11.89:1;
- colour-well border: 3.17:1, the lowest non-text pair and above 3:1.

The divider (1.30:1) is decorative.

## Typography

Two faces, both self-hosted from @fontsource-variable under the SIL Open Font License:
- **Brygada 1918, italic only.** Used for the flower's name, the panel title and the 404 line: the specimen label. Brygada is a revival of a 1918 Polish typeface, a working text face rather than a display costume, and its italic is a true italic. `font-synthesis: none` keeps the browser from ever faking one. Every binomial carries `lang="la"`.
- **Atkinson Hyperlegible Next, roman.** Used for every control, hint and announcement. It was drawn by the Braille Institute for low-vision readers, and here it's small text on a dark panel, often read by a sleepy eye.

**Sizes** are 13 (legends, hints, notes), 14 (controls), 15 (body and the name) and 20 px (the panel title). Leading is 1.45. Slider values use tabular numerals so they don't jitter while dragging. There are no tracked caps and no eyebrows.

## Layout

**Two quiet corners and nothing else at rest.**
- The name sits bottom left, 20 px in and 24 px up.
- The settings icon sits bottom right on the 12 px edge.
- Both add `env(safe-area-inset-*)`, so they clear the iPhone home indicator and notch.

The camera frames the flower against the shorter side of the viewport, so it never collides with either corner. Save loop recentres it for the clip.

**The panel** is a native `popover` anchored above the icon, bottom right, up to 360 px wide and never taller than the viewport. It scrolls inside itself with `overscroll-behavior: contain`. Under 520 px it becomes a bottom sheet: full width, at most 70dvh, with rounded top corners only. The order is the PRD's:
1. Flower
2. Look
3. Actions (bloom again, pause motion, save image, save at 4K, save loop, copy link, wallpaper mode), with the action note under them
4. Advanced, one level down in a `<details>`. Its View group (Turn, Tilt, Distance and Auto-orbit) moves the camera without a pointer.

**The scroll cue.** Phone scrollbars are invisible at rest, so wherever the panel scrolls (the sheet always does, the desktop panel only on a short window) a 48 px fade dims its bottom edge while there's more below. It's a sticky `::after` pinned to the visible bottom, and `data-more` shows it. The fade is twice the reviewer's suggested 24 px because in landscape at 844×390 the cut fell in the gap below a row, where 24 px of fade over empty panel showed nothing. At the end of the scroll it fades out, so it never dims the last row. `scroll-padding-block-end` keeps keyboard focus clear of it.

Every target is at least 44 px. Flower rows are 52 px because they carry two lines.

## Elevation & Depth

**One raised surface, the panel.** Its depth is a ring (`--ring`, ivory at 10%) plus two soft drop shadows over a `1px solid transparent` border, never a visible border plus a shadow. Real borders appear only where they mean something:
- the Advanced divider;
- the colour wells' input border;
- the selected state's bud-300 outline.

The panel's backdrop stays transparent, so the flower keeps shimmering behind it.

**In the flower**, depth is light:
- additive points;
- an occluder, a dome over the top and a bowl under it, that hides whatever the flower's own body hides, from above or below;
- points behind the flower's middle are a little dimmer, never softer;
- the PRD's bloom pass (UnrealBloomPass: strength soft-capped at 0.95, radius 0, threshold 0.5, weighted toward its finest levels) makes the densest points glint, without a halo.

Film grain (1.8%) lives in the final pass and fades out above dark tones, so it sits *under* the glow rather than on top of it.

## Shapes

Radii are concentric:
- panel 20 = control 8 + padding 12;
- colour well 8 = swatch 4 + padding 4;
- the settings icon and the look swatches are pills.

Icons are drawn for this product on a 24 px grid: a 1.75 stroke, round caps and joins, `currentColor`, matched to Atkinson's medium weight. They are sliders, close, replay, pause, image, clip, link, share, expand, chevron and tick. There are no emoji and no icon font.

## Motion & Micro-interaction

**Interface motion** uses the ease-out family only: `cubic-bezier(0.23, 1, 0.32, 1)`.
- **Press:** `scale: 0.96` over 150 ms on buttons, radio rows, the settings icon and the 404 link. It applies only under `prefers-reduced-motion: no-preference`, and never when disabled.
- **Hover:** colour and fill over 150 ms, only under `(hover: hover)`.
- **Panel:** enters over 200 ms (opacity, a 4 px rise and a 0.98 scale from the bottom-right corner, using `@starting-style`) and exits faster, over 150 ms. The phone sheet rises 12 px instead. Under reduced motion only the opacity fade remains.
- **The idle fade is deliberately slow: 700 ms.** After three seconds without movement the settings icon recedes rather than blinking out. Any movement, a hover or keyboard focus brings it back at once (focus-visible has a 0 s transition).
- **The recording ring** fills linearly over the seven seconds of Save loop. It's a progress indicator for elapsed time, so linear is the honest curve. The ring is page chrome outside the canvas and never appears in the clip.
- **Keyboard-driven actions don't add motion of their own.** Space replays the bloom and Enter sends the ripple with no interface animation, the View sliders move the camera at once, and Escape closes the panel with the same 150 ms exit as a click.
- **The scroll cue** fades in over 200 ms and out over 150 ms, like the panel.

**The flower's motion** is the product, and it's slow on purpose: calm, not busy.

| Beat | Default timing | What happens |
| --- | --- | --- |
| Dark | 0 to 2 s | Black, with a few faint motes drifting in from the edges. |
| Gathering | 2 to 6 s | The motes pull into a small green-white bud. |
| Opening | 6 to 30 s | Rings peel back outside-in along the spiral; inner rings open less, and the centre stays closed. |
| Holding | after 30 s | A breath every 7 s (the PRD asks for 6 to 8 s). Every point twinkles at its own rate and phase, with a rare sparkle and a slow drift. |
| Fading | loop and play-once | Petals loosen, and points drift down and dim like drying stock. A dandelion's seeds instead let go one by one and sail off on the wind, turning parachute-up, and then the bare head fades. Then a new bud gathers. |

The dark and gathering beats are clamped rather than scaled, so a 120 s bloom doesn't open with eight seconds of black.

**The dandelion's opening** follows a real clock: the closed head is a white tuft in its bracts, and the beaks lengthen to lift it out. Then the seeds splay, top first and a little at random, from a brush to an umbrella to a ball, and each parachute unfolds last. The bracts fold back down the stalk as it opens.

**Auto-orbit** turns the flower once about every three minutes, and every 64 s it sways the tilt 34° toward a side view and back, so the underside comes round without a drag.

Other timings:
- A tap sends a ripple of brightness that lives for 4 s.
- The cursor parts nearby points with an 80 ms attack and a 0.9 s release.

**Reduced motion keeps the bloom and gentles everything else.** Under `prefers-reduced-motion`:
- the bloom takes 1.5 times as long;
- auto-orbit is off unless the visitor turns it on;
- shimmer amplitude is halved and its rate cut to 0.6;
- there are no sparkles;
- drift, breathing and pointer parting are halved;
- camera re-framing jumps instead of gliding.

A **Pause motion** button stops everything, for WCAG 2.2.2.

## Voice & Content Strategy

The voice is quiet and plain, like a gallery label: short sentences, full stops, no exclamation marks, no "Oops" and no marketing. Names are the flower's own: the picker shows the common name, with the binomial under it in italic Latin.

The strings, all in the product's words:
- **Hint**, matched to the pointer with `(pointer: coarse)`:
  - mouse: "Drag to turn the flower, scroll or pinch to come closer, and click to send a ripple of light through it. Space plays the bloom again, and Enter sends a ripple."
  - touch: "Drag to turn the flower, pinch to come closer, and tap to send a ripple of light through it."
- **Action note.** A failed action leaves a sentence under the actions until the next one. It says what happened and what to try:
  - "The image couldn’t be saved. Try again."
  - "The 4K image couldn’t be saved. Try Save image."
  - "The link couldn’t be copied. Copy it from the address bar."
  - "The recording stopped because the page was hidden. Save loop again."
  - "The loop couldn’t be recorded. Save an image instead."

  A failed or stopped Save loop reopens the panel with the note, focus on the button. In a scrolled panel the note scrolls just into view, clear of the fade.
- **Announcements** go to a polite live region. They're the action note's sentences, plus:
  - "Saved lightpetal-….png"
  - "Link copied. It opens this exact flower."
  - "Recording 7 seconds of the flower."
  - "The loop is ready. Share loop saves it or sends it to an app."
- **No WebGL2:** "This flower is drawn live with WebGL2, which this browser isn’t running. Here is a still of it. To watch it bloom, turn on hardware acceleration or open it in a current browser." The still is rendered by Lightpetal itself.
- **404:** "Nothing has grown here yet." / "This address doesn't lead to a flower." / "Back to the flower", under a few motes: the dark beat before a bloom.

## Components

All behaviour is native. The PRD pins Vite, TypeScript and Three.js rather than React, so there is no shadcn here. The non-React equivalents from craft.md §11 carry the same guarantees: Escape, focus return, arrow keys and form semantics come from the platform.
- **Settings panel:** `<section popover>` opened by a `popovertarget` button. Escape and light dismiss come free, and focus returns to the icon.
- **Flower, Look and After bloom:** native radio groups (arrow keys move the choice) drawn as rows and chips. The radio stays in the tab order, and `:has(input:focus-visible)` draws the ring on the row.
- **Advanced:** `<details>`/`<summary>`, with a chevron that rotates 180°.
- **Sliders:** `<input type=range>` with a `<label>` and a `<span class="readout">` beside it. The readout is plain text, never an `<output>`: that's a live region, which would repeat what the slider's `aria-valuetext` already says, and read out the View values as the camera turns. Negative angles take a true minus (−34°). The particle count has a note that explains device defaults and auto-scaling. Values apply live while dragging; the expensive particle rebuild waits for release.
- **View (Turn, Tilt, Distance):** the same sliders, so the camera has keyboard, single-tap and screen-reader control (WCAG 2.1.1, 2.5.1 and 2.5.7). Each value reads as words, such as "26 degrees from above". They follow the camera while it auto-orbits and the panel is open, an arrow key steps from where the camera actually is, and moving one turns auto-orbit off, as a drag does.
- **Colours:** `<input type=color>` in a 44 px well, with a Reset button.
- **Toggles:** native checkboxes (auto-orbit and the astilbe sprays). Pause motion and Wallpaper mode are `aria-pressed` buttons.
- **Native controls** take `accent-color: var(--primary)`. The page sets `caret-color`, `::selection` (bud at 30%), thin ivory scrollbars and `color-scheme: dark`.
- **Focus:** a 2 px bud-200 outline at a 2 px offset that appears instantly. The flower's canvas is a Tab stop as wide as the screen, so its ring sits 2 px inside the edge (`outline-offset: -2px`). A click focuses it without a ring.
- **The flower** is the first Tab stop: `<canvas tabindex="0" role="img">`, with `aria-keyshortcuts="Enter Space"`. Focus on it is what lets Enter and Space work again after the panel closes.

## Do's and Don'ts

**Do:**
- Keep the flower the only light: every interface surface is darker than its dimmest petal.
- Put new colour roles on the ivory or bud ramps, and fix a failing pair by moving lightness on the same ramp.
- Add flowers as JSON presets; the schema validates them.
- Measure contrast on the rendered stack, including over the canvas.

**Don't:**
- Use neon, gradient text, glass blur, glow halos on UI, monospace labels or tracked-caps eyebrows.
- Put landing copy or a start button in front of the flower.
- Animate anything the keyboard drives, or use ease-in or bounce on UI.
- Use Brandon's reference photos anywhere public: not in the repo, the deploy, the og:image or any still.

**Lint record:**
- `sloplint index.html 404.html --scope app` reports 0 REFLEX and 0 WARN. Its only FAIL is **gate 20** ("no Hallmark stamp"), which is Hallmark's own bookkeeping and a known false positive outside its flow.
- **38ii** (italic display) is waived on the record in both stylesheets, for the reasons in Typography.
- The `transitions-agent` motion scan scores **100/100** with no findings.
