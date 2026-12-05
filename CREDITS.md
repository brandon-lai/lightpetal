# Credits

Everything Lightpetal ships is its own work or under an open licence. The licence texts that travel with the bundle are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt), which is also served at `/THIRD_PARTY_NOTICES.txt`.

## Shipped code and fonts

| Work | Author | Licence | Used for |
| --- | --- | --- | --- |
| [three.js](https://threejs.org) 0.187.0 | three.js authors | MIT | WebGL2 renderer, `THREE.Points`, OrbitControls, and the post-processing chain from its examples: EffectComposer, RenderPass, ShaderPass and UnrealBloomPass |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) via @fontsource-variable 5.3.0 | The Atkinson Hyperlegible Next Project Authors (Braille Institute of America) | SIL OFL 1.1 | Interface text |
| [Brygada 1918](https://github.com/kosmynkab/Brygada-1918) via @fontsource-variable 5.3.0 | The Brygada 1918 Project Authors | SIL OFL 1.1 | The flower's name, the panel title, the names in the flower picker, the 404 line |

The fonts are self-hosted as WOFF2 files in the bundle, and nothing is loaded from a third-party server.

## Methods and papers

These were read and their ideas re-implemented. No code was copied from them.

- **Phyllotaxis and the golden angle.** H. Vogel, "A better way to construct the sunflower head", *Mathematical Biosciences* 44 (1979), 179–189. Petals sit on a spiral with 137.508° between neighbours. Each flower preset sets its own divergence angle.
- **Fibonacci parastichies.** In a golden-angle spiral, the petals that overlap petal *k* are *k* − 2, 3, 5, 8, 13, 21 and 34. The vertex shader uses those neighbours to hide the part of each petal that the next ones cover, which is what turns the rims into scalloped arcs. The background is P. Prusinkiewicz and A. Lindenmayer, *The Algorithmic Beauty of Plants* (Springer, 1990), chapter 4.
- **Integer hashing.** Chris Wellons, ["Prospecting for Hash Functions"](https://nullprogram.com/blog/2018/07/31/) (2018). Its `lowbias32` is public domain (Unlicense), and the CPU and the shaders run the same function. Seeds and streams are mixed with well-known odd multipliers:
  - 0x9e3779b9, the golden-ratio constant (D. Knuth, *The Art of Computer Programming* vol. 3, §6.4);
  - 0x9e3779b1 and 0x85ebca77, xxHash32's first two primes (Yann Collet);
  - 747796405, PCG's LCG multiplier (M. E. O'Neill, 2014).
- **Prefix-stable sampling.** Each particle is a pure function of (seed, flower, index). A lower count therefore draws the same flower with fewer points, the same idea as counter-based random number generators (J. Salmon et al., "Parallel random numbers: as easy as 1, 2, 3", SC11, 2011).
- **OKLab.** Björn Ottosson, ["A perceptual color space for image processing"](https://bottosson.github.io/posts/oklab/) (2020), with his published matrices (public domain). It's used to mix gradient stops and to push pale stops away from white so their tint survives additive blending.
- **sRGB transfer function.** IEC 61966-2-1:1999, in the final pass.
- **Bloom.** three.js's UnrealBloomPass, which follows the bloom in Unreal Engine 4: a mip chain of Gaussian blurs added back over the frame. Lightpetal soft-caps its strength with a `tanh` so the glow never washes the flower out. Its bright pass is three.js's LuminosityHighPassShader, adapted to box-filter the frame first, so a 4K export glows like the screen.
- **Translucent petal edges.** Three studies from [gokayfem/glsl-studies](https://github.com/gokayfem/glsl-studies) (MIT, © 2026 Gökay Aydoğan, read at commit eedc89b) were read as method references:
  - `plants/lib/14_rose_petals` (rim highlights and the crease under each edge);
  - `fibres/03_silk_membrane` (thin-sheet transmission: Beer–Lambert attenuation and Henyey–Greenstein forward scattering, after C. Donner and H. W. Jensen, 2005, and Kubelka–Munk, 1931);
  - `fibres/04_torn_paper_edge` (ragged outlines).

  None of their code is in Lightpetal. Its translucency is a simpler term of its own: light through a petal grows with the grazing angle, `(1 − |N·V|)²`.

## The flower itself

- **The PRD.** "Bloom: A Flower Made of Light", by Brandon. It defines the flower's anatomy, colours, timeline and interaction, and describes the peony and garden rose.
- **The dandelion clock.** Its anatomy follows two sources. The first is the Burke Herbarium Image Collection's [*Taraxacum officinale*](https://burkeherbarium.org/imagecollection/taxon.php?Taxon=Taraxacum%20officinale) page (D. Knoke and D. Giblin): 13–21 inner bracts, at first erect, then reflexed, and a beak 2.5–4 times the achene's length. The second is C. Cummins et al., ["A separated vortex ring underlies the flight of the dandelion"](https://eprints.gla.ac.uk/171858/), *Nature* 562 (2018), 414–418: a parachute of about 100 bristles radiating from one point.
- **What to draw next.** The candidate list in the README draws on:
  - World Flora Online's [*Passiflora caerulea* L.](https://www.worldfloraonline.org/taxon/wfo-0000479867) for the blue passionflower;
  - J. Swinton, E. Ochu and the MSI Turing's Sunflower Consortium, "Novel Fibonacci and non-Fibonacci structure in the sunflower", *Royal Society Open Science* 3 (2016), 160091, [doi:10.1098/rsos.160091](https://doi.org/10.1098/rsos.160091). It found that Fibonacci counts are common in sunflower heads but not universal, so a sunflower drawn here should not promise them.
- **Reference photos.** Two photographs of a white ranunculus with astilbe and stock, taken by Brandon at home on 4 December 2026. They were used privately to study the flower's structure and to sample colours. They are not in this repository, the deployment, the social image or any still.

## Images in this repository

The favicon, apple-touch-icon, the social preview (`og.jpg`) and the no-WebGL still (`still.webp`) are rendered from Lightpetal itself by `scripts/stills.mjs`. The interface icons were drawn for this product.

## Tools (not shipped)

| Tool | Licence | Used for |
| --- | --- | --- |
| Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, oxlint 1.96.0 | MIT | Build, type-checking, tests, lint |
| [culori](https://culorijs.org) 4.0.2 | MIT | Building the OKLCH ramps and measuring contrast at design time |
| transitions-agent 0.11.2 | MIT | The motion scan |
| ffmpeg | LGPL/GPL | Encoding the launch recording, outside the repository |
