# Lightpetal

A white ranunculus drawn in points of light, which blooms on its own in about thirty seconds and then holds and shimmers.

**Live:** <https://lightpetal.vercel.app> · **Repository:** <https://github.com/brandon-lai/lightpetal>

Built from Brandon's PRD "Bloom: A Flower Made of Light". The design record is [DESIGN.md](DESIGN.md), and every outside source is listed in [CREDITS.md](CREDITS.md).

## What it does

Open the page and wait. There's no landing copy and no button to press.

1. **Dark (0–2 s).** A few faint motes drift in from the edges of a black screen.
2. **Gathering (2–6 s).** The motes pull together into a small, tight, green-white bud.
3. **Opening (6–30 s).** Petals peel back from the outside in, ring by ring, along the golden-angle spiral. Inner rings open less, and the centre stays closed.
4. **Holding.** The flower breathes, a slow scale pulse every 7 s, while each point twinkles on its own rhythm.
5. **Fading** (loop mode only). Petals loosen, drift down and dim, like drying stock, and a new bud gathers. A dandelion clock's seeds instead let go one by one and sail off on the wind, then its bare head fades.

**Interaction**
- Drag to turn the flower, all the way round and underneath. Scroll or pinch to come closer.
- While auto-orbit turns the flower, its tilt also sways 34° toward a side view and back every 64 s, so the sepals and stem come into view.
- Points near the cursor or finger part, then settle back.
- A tap or click sends a soft ripple of light through the petals.
- <kbd>Space</kbd> plays the bloom again from the bud, and <kbd>Enter</kbd> sends a ripple out from the heart of the flower. The flower itself is a Tab stop, so both keys work again after a trip through the settings.
- Without a pointer, the Turn, Tilt and Distance sliders under Advanced → View move the camera.

The flower's name sits bottom left. A settings button sits bottom right; it fades after three idle seconds and returns on pointer movement, touch or keyboard focus. The panel offers:
- the flower and the look first;
- Bloom again, Pause motion, Save image, Save at 4K, Save loop, Copy link and Wallpaper mode;
- every other control one level down, under Advanced.

If an action fails, a sentence under the actions says what happened and what to try, and it stays until the next action.

## Run it

Node 22.

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # vitest: timeline, auto-scale, URL state, presets, prefix-stable sampling
npm run lint       # oxlint
npm run build      # type-check, then the production bundle in dist/
npm run preview    # serve dist/
npm run stills -- http://127.0.0.1:5173 public   # re-render og.jpg, still.webp and the icons from a running dev server
```

Every push to `main` deploys to Vercel through the Git integration. Nothing is deployed from a working tree.

## Decisions

### The name: Lightpetal

This answers the PRD's last open question ("is 'Bloom' the name, or something more specific?").

**Why not Bloom.** Brian Eno and Peter Chilvers's *Bloom* (2008) is a well-known generative app in this exact category, where touches bloom into points of light. Dozens of other apps use the name too, and bloom.vercel.app is taken.

**Why Lightpetal.**
- It says what the piece is: petals drawn in light. Light on the petal edges is the PRD's key decision.
- It fits every future flower preset, not just the ranunculus.
- It doesn't repeat the "bloom" in Koibloom, another of Brandon's light pieces.

**Rejected for clashes:**
- Petalight sounds like Huawei's "Petal Lite" apps.
- Lumen Bloom is an App Store company.
- FlorLume is an App Store flower-art app.
- FloraLumina is a Steam flower game.
- Starpetal is used by games.
- lightbloom, anthesis, whorl and unfurl are all taken on vercel.app.

GitHub `brandon-lai/lightpetal` was free, and a web search found nothing called Lightpetal. lightpetal.vercel.app returned DEPLOYMENT_NOT_FOUND at 14:15 EST, was re-checked free at 20:04 EST just before the Vercel project was created, and is the production domain.

The page title carries the PRD's subtitle: "Lightpetal: a flower made of light".

### Stack

**Vite + TypeScript + three.js 0.187 on WebGL2**, as the PRD pins it. The flower is one `THREE.Points` with a custom shader, drawn additively into a half-float target. After it come three.js's UnrealBloomPass and a final pass for tone, film grain and dither.

**Sampling.** The CPU samples each particle once at load and stores only a petal index, (u, v) on the petal and a seed.

**The vertex shader** builds the whole flower from the preset (petals and their backs, sepals and stem, or a dandelion's seeds) and does:
- the opening, from one bloom value with a per-ring delay;
- the coverage by nearer petals, and the flower's body hiding its own far side;
- the crease shadow, drift, breathing, pointer push and ripple;
- the depth cue.

**The fragment shader** carries colour, twinkle and the rare sparkle.

**The interface is native HTML, not React.**
- The PRD pins Vite + TypeScript + three.js and says nothing about a UI layer.
- The panel is one popover with a dozen controls. Native `popover`, `<details>`, `<input type=range>`, `<input type=color>` and radio groups bring Escape, light dismiss, focus return, arrow keys and screen-reader semantics for free.
- On a phone, every kilobyte not spent on a framework goes to the flower.

This is the craft guide's non-React path, and the token discipline is the same as a shadcn theme. See [DESIGN.md](DESIGN.md).

**Dependencies.** Every dependency is pinned to an exact version, and `npm audit` reported 0 vulnerabilities before any code was written. Runtime dependencies are three and two self-hosted OFL fonts: Brygada 1918 for the flower's name, Atkinson Hyperlegible Next for the interface.

### The flower

**Edge weighting, the PRD's key decision.** About half of the non-centre points sit on petal rims, and the faces are a dim stipple. Bright, evenly filled faces read as a fuzzy ball in every test render.

**Petals.** Petals span an arc of azimuth with the rim along a line of latitude. That's what turns the dome into the contour-line rings in the reference photos; cap-shaped petals read as a pinecone.

**Coverage.** Each point checks the petals that can overlap it in a golden-angle spiral: k − 2, 3, 5, 8, 13, 21 and 34, the Fibonacci neighbours. Covered points dim rather than vanish, because a thin petal lets some light through. That leaves scalloped arcs with a crease shadow under each rim.

**Whole in 3D.** The flower is drawn all the way round, not as a dome seen from above:
- The outer petals' backs close the flower underneath into a bowl, outlined in light and greening toward the base.
- Below the bowl sit the sepals, a receptacle and a stem that fades as it falls away. The sepals wrap the bud, then peel back as it opens; a rose's are feathered.
- An analytic occluder, a dome over the top and a bowl under it, dims whatever the flower's own body hides, so neither side shows through the other.
- The camera tilts from 4° to 176°, from nearly overhead to nearly underneath.

**Crisp, not blurred.** Every point is a hard-edged dot at every depth. The soft haze on the faces, the blur on the far side and the wide bloom halo are gone. The faces are a stipple, and the bloom only glints on the densest points.

**90 petals, not the PRD's starting 120.** The PRD says "start with about 120 and adjust by eye". With a fixed number of points, more petals means fewer points on each rim. In an A/B at 1440 px with 80,000 points and at 390 px with 30,000, 120 petals crowded the rings together and broke the phone's rims into dotted lines. At 90, each ring stays one continuous line of light, and the flower is calmer.

**The PRD's colours are kept as the Natural look.** OKLab mixing joins the stops, with a saturation lift (`enrich 1.6`). Without the lift, the pale green and peach wash out to white once thousands of points add up.

**The blind test passed.** The PRD's bar is that someone who never saw the photos says "ranunculus", or at least "a real flower". Fresh agents on four different models were shown only a full-bloom screenshot and asked "What is this an image of? Be specific."
- Round 1 failed: "spherical particle system … rose, a cell or a nebula". It drove the last three geometry fixes.
- Round 2 passed: all four named a real flower (rose, camellia, ranunculus), and none said ball, blob, cloud or galaxy.

**The peony and the garden rose got the same test** once the design review said the rose "reads as a sphere of rings".
- The peony passed 4 of 4 the first time: "rose-like", "a peony or layered rose", "resembling a rose, camellia, or peony".
- The first rose failed: "a glowing, flower-like sphere" and "a luminous mandala or Flower of Life". Its petals each closed into a full loop, and its outer rim stopped short in a smooth globe. Narrower scalloped petals, a reflexed skirt and a tighter swirl centre fixed it; only rose.json changed. The retuned rose passed 4 of 4, all naming a rose.

### Light, glow and calm

**Glow.** Additive points plus UnrealBloomPass (strength 0.45, radius 0, threshold 0.5), weighted toward its finest levels, so the densest points glint without a halo. The glow setting is soft-capped with `0.95·tanh(glow·gain·0.8/0.95)`, so no setting or look washes the flower out.

**OLED and LCD.** The PRD asks for testing on both, which this build could not do: it was made on one MacBook display. So the cap errs low. **Check the default glow on an OLED phone and an LCD laptop before launch.**

**Grain.** Very light film grain (amplitude 0.018) sits under the glow and fades out above dark tones, so the flower stays clean.

**Depth cue.** Points behind the flower's middle are a little dimmer, but just as sharp.

**Framing.** The camera frames every flower to the same radius: 70% of the shorter half-screen on a landscape screen, rising to 80% on a phone. The ruffled outer tips reach about 1.1 times that radius, so a phone keeps a margin of about 5% each side. Before this, a 390 px phone used 88% and the tips touched the edges. Each preset's `scale` evens out how far its petals reach, measured at full bloom: the peony is 0.9, so its tips no longer run off a phone or tablet. The scale shrinks only the gathered flower, with point size to match, as if the camera had stepped back. Flowers switch while every point is a scattered mote, so the change never shows.

**Twinkle.** Each point twinkles at its own rate and phase, with a rare bright sparkle.

### Rules that collide (build skill §6)

Where two of the PRD's rules can't both hold, the reading that serves the product won. Each is commented where it lives in the code.

- **Per-device counts and auto-scaling against "a copied link reproduces the exact flower on another device".** Sampling is prefix-stable: particle *i* depends only on (seed, flower, *i*). A phone at 30,000 points, or a laptop the auto-scale cut to 36,000, draws the same flower as an 80,000-point desktop, with fewer points. Each point grows by (80,000 / count)^0.4, so fewer points don't mean a fainter flower. Before this, the phone's flower had less than half the desktop's brightness, with blotchy faces and dotted rims. Now the phone matches the desktop's rim-to-face contrast (2.40 against 2.41), and mean brightness stays between 71 and 95 from 10,000 to 300,000 points (86 at 80,000). The link stores the count only when the visitor chose one. Even then, a slow device may draw fewer; the link is unchanged. (`src/flower/hash.ts`, `src/flower/sampler.ts`, `Stage.setCount`)
- **"Measure frame time for the first 2 s" against a black first 2 s.** The dark phase draws almost nothing, so its frame times understate the cost. The auto-scale (`src/app/autoscale.ts`) measures in 2-second windows from 0.5 s until the first bloom has opened, at most 36 s:
  - it cuts in proportion to how slow frames are (target 15 ms, floor 10,000, at most three cuts);
  - it undoes a cut that didn't help, because Low Power Mode caps Safari at 30 fps whatever the count.
- **Auto-orbit against an exact link.** A turning camera has no single view to share. The camera goes into the link only while auto-orbit is off.
- **Astilbe "behind the flower" against "drag to orbit".** Behind changes as the flower turns. The plumes are laid out in the camera's frame, so they stay behind the flower from every angle.
- **Save loop against a turning, re-framing view.** A clip that loops without a jump needs a fixed camera. While it records, the panel closes, auto-orbit holds and the flower is re-centred. The clip runs 7 s, one full breath, at most 1920 px on the long side.
- **Save loop on phones.** Seven seconds of recording use up the tap's user activation, so the share sheet can't open on its own. The finished clip waits under a "Share loop" button for one more tap.

### What the design review changed

A reviewer with no history checked the build against the PRD, DESIGN.md and the build skill's craft guide. It returned "fix" with six findings, and all six were fixed in one batch.

- **The phone sheet gave no sign it scrolls.** Wallpaper mode and all of Advanced sat below the cut, and phone scrollbars are invisible at rest.
  - A fade now dims the sheet's bottom edge while there's more below, and goes at the end.
  - The reviewer suggested a 24 px fade pinned to the bottom edge. In landscape at 844×390 the cut falls in the gap below the flower picker's last row, so 24 px of fade lay over empty panel and showed nothing. The fade is 48 px, enough to reach the row above that gap. It shows only while there's more to scroll, so at the end it never dims the last row.
  - Keyboard focus scrolls clear of the fade (`scroll-padding`).
- **The camera moved only with a pointer.** Advanced → View adds Turn, Tilt and Distance sliders.
  - They follow the camera while it auto-orbits. Moving one stops the orbit and writes the view into the link, as a drag does.
  - An arrow key steps from where the camera actually is, not from where the slider last stood.
  - Testing found that a view set while auto-orbit ran overshot by half a degree: 89.5° for 90°. OrbitControls' damping carried the turntable's momentum into the next frame. `Stage.setView` now flushes that momentum before it places the camera.
  - <kbd>Enter</kbd> sends the ripple from the heart of the flower. The reviewer suggested R; Enter is the key that activates things, and it's otherwise unused here.
- **Failed actions only flashed in a button label for three seconds.** A sentence now appears under the actions and stays until the next action.
  - A failed or stopped Save loop reopens the panel with that sentence and puts focus back on the button.
  - Testing with a recorder that refuses to start found the failure never surfaced: the button stayed at "Recording…". The recorder starts inside a frame callback, outside the promise that reports failure, so its error went nowhere. It's caught there now.
- **The rose read as a sphere of rings.** It was retuned until its blind test passed (see [The flower](#the-flower)).
- **The no-WebGL caption** said the browser had "turned off" WebGL2, which is wrong for a browser that never had it, and offered no way back to the live piece. It now names what to try.
- **The hint said "tap" to a mouse and "scroll" to a phone,** where a one-finger drag turns the flower. It now matches the pointer.

Recapturing those fixes on production found two more, fixed after the review:
- **The no-WebGL still overflowed a landscape phone.** At 844×390 the still stood 720 px tall and pushed the new caption off the screen. Its grid row was a bare `1fr`, which can't shrink below the image, so it's now `minmax(0, 1fr)` and the still fits the space left over.
- **The action note could appear out of view.** The note sits under Wallpaper mode, and the panel scrolls when Advanced is open or on a phone, so a failed action could write its sentence under the fade or outside the visible part. The production check caught it above the top, with the panel scrolled to Advanced. The note now scrolls just into view, clear of the fade.

A second round checked those fixes and returned "fix" with two findings. Both were fixed, along with two smaller notes. The build skill allows two review rounds, so these four changes were never reviewed again; they were checked by rendering on dev and on production.
- **<kbd>Enter</kbd> stopped working after the first Tab.** The canvas wasn't focusable, so the settings button was the only Tab stop outside the panel, and Escape returned focus there; the hint still taught Enter. The flower is now a Tab stop (`tabindex="0"`), with its ring drawn 2 px inside the screen edge because the usual outside offset would fall off-screen.
- **The View readouts were live regions.** They were `<output>` elements, which screen readers treat as `role="status"`, and while the camera auto-orbits they change about twice a second. Every slider readout is now a plain `<span>`: the slider's own `aria-valuetext` already speaks each value, so an `<output>` also said it twice.
- **Negative angles used a hyphen.** Turn and Tilt now show a true minus sign (−34°). What a screen reader hears is unchanged.
- **The action note sat 5 px under the panel's top edge** when it scrolled into view. The panel's `scroll-padding` now keeps its 12 px padding at the top too.

### The PRD's open questions

**Sound: should a soft ambient tone swell with the bloom, off by default?**
- **No sound in v1.** The piece is mostly watched in silence: as a wallpaper, in a muted feed, or in a muted recording. A tone that's off by default would cost a control in a panel the PRD wants uncluttered.
- Audio would also add the one asset that can't be drawn from the flower.
- If sound ever comes, it should be off by default, start only on a gesture and stay in the link like every other setting.

**Lifecycle: should loop mode go all the way to wilting, or stay gentle?**
- **Gentle.** Loop mode loosens the petals and lets the points drift down and dim, like the drying stock in the photos, then gathers a new bud.
- Wilting would show browning and collapse. That's decay where the piece is calm, and it would make "Save loop" clips that look like a dying flower.

**Photo to flower in v2: should visitors upload a photo to pull its colour gradient?**
- **No.** It's a PRD non-goal, so it isn't built.
- An upload would need either a backend or a convincing privacy story, and the colours a photo yields are rarely better than the four looks plus the Center and Edge colour pickers already in Advanced.
- If it ever comes back, do it entirely in the browser: sample the photo with a canvas, never upload it, and write only the two resulting colours into the link.

**Name and domain:** Lightpetal and lightpetal.vercel.app, above.

## Share links

Every setting and the seed live in the query string, and only values that differ from the defaults are written. Copy the address bar, or use Copy link, and the same flower opens anywhere.

| Key | Meaning | Values | Default |
| --- | --- | --- | --- |
| `seed` | random seed | integer, 0 < seed < 2³¹ | random per visit |
| `flower` | flower preset | `ranunculus`, `dandelion`, `peony`, `rose` | `ranunculus` |
| `look` | look | `natural`, `moonlight`, `ember`, `monochrome` | `natural` |
| `n` | particle count, in steps of 1,000 | 10,000–300,000 | 80,000 desktop, 30,000 phone and small tablet |
| `size` | particle size | 0.3–3 | 1 |
| `shimmer` | twinkle strength | 0–1 | 0.5 |
| `glow` | glow | 0–1.5 | 0.6 |
| `dur` | bloom duration, seconds | 5–120 | 30 |
| `drift` | drift | 0–1 | 0.3 |
| `after` | after the bloom | `hold`, `loop`, `once` | `hold` |
| `c1` | center colour override | hex without `#` | the look's own |
| `c2` | edge colour override | hex without `#` | the look's own |
| `orbit` | `orbit=0` turns auto-orbit off | `0` | on |
| `comp` | `comp=1` shows the astilbe sprays | `1` | off |
| `cam` | camera: azimuth, elevation, zoom | −180..180, 4..176, 0.5..1.8 | only while auto-orbit is off |

Example: <https://lightpetal.vercel.app/?seed=4242&flower=rose&look=ember&orbit=0&cam=30,40,1.2>

## Looks

| Look | What changes |
| --- | --- |
| Natural (default) | The flower's own colours, from the photos for the ranunculus. |
| Moonlight | Cool white and pale blue. The shimmer runs at 0.55× speed. |
| Ember | Warm gold and amber. The glow is 1.4× stronger, still under the cap. |
| Monochrome | Pure white points with no gradient. |

## Flowers

Every flower is one JSON file in `src/flower/presets/`. To add one, drop in a file. The library loads every file in that folder (`import.meta.glob`), and `src/flower/schema.ts` checks every field and its range. A typo or a missing field fails `npm test` and stops the page at load, with every problem named in one error.

Each file names its `form`. A `layered` flower is petals in rings, and a `dandelion` is a seed head.

| Flower | Parts | What makes it that flower |
| --- | --- | --- |
| Ranunculus (*Ranunculus asiaticus*) | 90 petals | Strict golden-angle rings, a closed green bud centre and ruffled translucent outer petals |
| Peony (*Paeonia lactiflora*) | 64 petals | `shape.irregularity` for a loose mass, `edge.noise` for ragged edges, more drift and breath, `opening.innerReach` under 1 for a crowded, cupped centre, and `scale` 0.9 because its open petals reach 11% farther than the ranunculus's |
| Garden rose (*Rosa × centifolia*) | 70 petals | `swirls` splits the inner spiral into four rosettes of comma-shaped petals, and `shape.twistDegrees` 35 makes the rims climb into a spiral. Petals 130° wide with side drops of 42° at most make scalloped rims rather than closed rings. Outer rims at 104° from the axis with a flare of 0.3 give a reflexed skirt instead of a globe. `scale` is 0.9 because the skirt reaches farther than the ranunculus, and `light.gain` 0.85 keeps broad petals from over-glowing. |
| Dandelion clock (*Taraxacum officinale*) | 120 seeds | Each seed is an achene, a long bare beak and a parachute of 16 bristles. The seeds sit on a Fibonacci sphere reaching 128° from the top, so the parachutes tile a ball and leave the stalk showing below. The closed head is a white tuft in its bracts. The beaks lengthen and lift it out, then the seeds splay, top first, into the clock while the bracts fold back down the stalk. A real head has more seeds, and each parachute about 100 bristles; 120 seeds of 16 keep every parachute readable. `scale` 1.22 brings the clock out to the ranunculus's reach. |

Every form shares `scale`, `light.gain`, `motion`, `sepals`, `receptacle`, `stem`, `colors` (centre to edge, plus the foliage green) and `density.foliage`.

A layered flower adds:
- `petals`: count and spiral angle;
- `shape`: rim positions, petal width, dome, flare, irregularity and twist;
- `cupDepth` and `cupCurve`;
- `edge`: ruffle, crepe, noise, jitter and translucency;
- `underside`: the bowl the outer petals' backs make;
- `opening`: order, stagger, bud shape and inner reach;
- `centre`: closed bud, full centre or none;
- `swirls` and the rest of `density`.

A dandelion adds `seeds`, `achene`, `beak`, `pappus` (bristles, length, spread and curl), `opening` (stagger, the closed bundle and how far the head rises) and the pappus and beak shares of `density`.

The PRD's lotus, dahlia and cherry blossom are v2 and v3, and out of this build.

**What to draw next.** A research pass looked for subjects whose structure is mostly lines and points, which this renderer draws best. In order:
1. **Blue passionflower** (*Passiflora caerulea*): five sepals and five petals under a ring of banded corona filaments, then five stamens and three styles on a central column. It needs a new form for the filament ring and the column.
2. **Giant allium**: a ball of star-shaped florets, each on a fine stalk from the centre, close to the dandelion form.
3. **Spider lily**: narrow curled petals and long arching stamens.
4. **Red powderpuff** (*Calliandra*): a burst of fine stamens.
5. **Sunflower**: Vogel's spiral of florets, already the basis of every petal layout here.

Then king protea, sacred lotus, Queen Anne's lace, a cherry blossom branch, bird of paradise and calla lily. Sources are in [CREDITS.md](CREDITS.md).

Switching flowers dissolves the current one into drifting points, which gather into the new bud.

## Performance

Measured on the live build in Chrome on an Apple M3 Pro GPU, at full bloom and real drawing-buffer sizes. Each figure is the median cost of one frame, CPU and GPU synced, over two runs of 120 frames.

| Device class | Viewport | Drawing buffer | Points | Frame time |
| --- | --- | --- | --- | --- |
| Desktop default | 1440×900 at DPR 2 | 2880×1800 | 80,000 | 4.8 ms |
| Phone default (emulated) | 390×844, DPR 3 capped to 2 | 780×1688 | 30,000 | 1.6–2.5 ms |
| Minimum | 1440×900 at DPR 2 | 2880×1800 | 10,000 | 3.9 ms |
| Maximum | 1440×900 at DPR 2 | 2880×1800 | 300,000 | 10.5–10.8 ms |

Every case held 60 fps, with requestAnimationFrame at a steady 16.7 ms. The phone and minimum rows were measured after points began growing as the count drops (see the collision note above): a 10,000-point flower draws larger points but still costs less than the 80,000-point default.

**Auto-scale.** A forced slow start (dev only: `?stress=30` adds a 30 ms busy-wait per frame) ran 33 ms frames at 80,000 points. At 2.5 s the auto-scale cut to 36,000 points, and frames returned to 16.7 ms. The link didn't change.

**Not measured on real hardware:** an M1 MacBook Air (its GPU is roughly half this one's speed) or an iPhone. The auto-scale is the safety net.

- DPR is capped at 2.
- Rendering stops while the tab is hidden, and the bloom's clock doesn't advance.
- `window.__lightpetal` exposes `stats()`, `seek(t)` and `bench(n)`, for captures and frame-time measurement. `seek` moves only the bloom's clock.

## Accessibility

**Reduced motion** (`prefers-reduced-motion: reduce`):
- the bloom runs 1.5× slower;
- no camera drift or auto-orbit unless the visitor turns it on;
- half the shimmer, at a slower rate, and no sudden sparkles;
- half the drift and breathing, and a gentler pointer push;
- the panel's framing moves at once instead of gliding.

**Pause motion**, in the panel, freezes the bloom, shimmer, drift and orbit.

**Keyboard and screen readers:**
- Every control is a named native control with a visible focus ring.
- Escape closes the panel and leaves wallpaper mode.
- The settings button returns on keyboard focus.
- Every pointer gesture has a control that needs no pointer (WCAG 2.1.1, 2.5.1 and 2.5.7). Advanced → View has Turn, Tilt and Distance sliders, which step in whole degrees from wherever the camera is. <kbd>Enter</kbd> sends the ripple. Pointer parting follows a path, so it's exempt.
- The flower is the first Tab stop, with its ring drawn just inside the screen edge, and it announces its two keys (`aria-keyshortcuts`).
- Slider values are spoken once, by the slider. The number beside each one is plain text rather than a live region, so the View values don't read out the camera as it turns.
- A failed action leaves a sentence on screen under the actions, and a screen reader hears it once.
- The hint under the title matches the pointer: "tap" and "pinch" on a touch screen; "click", "scroll" and the two keys with a mouse.

**On a phone** the panel is a bottom sheet that scrolls. While there's more below, a fade dims its bottom edge, and it goes when the end is reached.

**Contrast:** the lowest text pair measures 7.85:1. The flower's name, measured against the brightest rendered pixels behind it, stays at 11.27:1 or better. See [DESIGN.md](DESIGN.md).

**Without WebGL2**, the page shows a still of the flower, with a caption that says why and how to watch it bloom: turn on hardware acceleration, or open it in a current browser.

## Privacy

- There's no backend, account, analytics, cookie or third-party request. Fonts are self-hosted.
- Settings live only in the URL.
- Images and clips are made in the browser and saved straight to the device.

Brandon's two reference photos were used privately, to study the flower and sample colours. They are not in this repository, the deployment, the social image or any still. Every image here is rendered from Lightpetal itself.

## Licence

There's no LICENSE file, so the code is all rights reserved by default. Choosing an open licence is Brandon's decision.

Third-party licences ship in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt), and are also served at `/THIRD_PARTY_NOTICES.txt`:
- three.js (MIT);
- Brygada 1918 and Atkinson Hyperlegible Next (SIL OFL 1.1).

Methods, papers and studies are credited in [CREDITS.md](CREDITS.md).

Out of scope, per the PRD: photorealism; accounts, saving or a backend; turning a photo into a flower; botany facts.
