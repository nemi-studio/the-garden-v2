# Ambient star delta — lane boundary, 24 September 2026

**The visible star loss falls between full/WebGL2 and ambient/WebGL2. It is an ambient
first-frame initialization error, not a backend population difference or a removed layer.**
It is corrected locally. No interactive source, build output or production route changed.

## Three-way evidence

All three frames use the authored schema, seed `the-garden-v2`, the exact camera in
`src/ambient/shot.ts`, 46° FOV, garden t=0, 1920×1080 CSS and **3840×2160 at DPR 2**.
The capture asserts equal schema, seed, pose and garden time. Both full renderers keep
ordinary material, shadow and output settings. The ambient keeps its existing reductions.

- Before: `shots/lanes/ambient-stars-v1/sky-only-comparison/contact-sheet-before.png`.
- After: `shots/lanes/ambient-stars-v1/sky-only-comparison/contact-sheet-after.png`.
- Viewer: `shots/lanes/ambient-stars-v1/sky-only-comparison/review.html`.
- Source 4K frames, shaders, draw calls and uniforms: `three-way/` and `corrected-three-way/`.

Each sheet has three columns: full/WebGPU, full/WebGL2, ambient/WebGL2. The lower row is a
**1:1 sky-only crop**, x=1000, y=0, 960×240; it contains no tree or ground pixels.
The matched WebGL2 crop changed at **1,082 of 230,400 pixels, maxΔ191** before correction.
After correction it is **byte-identical: 0 changed pixels, maxΔ0**. The full WebGPU/WebGL2
crop retains smaller pixel differences (mean channel Δ1.017, maxΔ16), but both preserve
the star pattern; that pair does not produce the pronounced loss the user identified.

Full/WebGL2 is forced only inside the diagnostic browser: the served JS response changes
one `forceWebGL:!1` literal to `forceWebGL:!0`. The tool asserts exactly one replacement
and records the original asset hash. It writes no interactive asset, configuration or
route. Both actual backends are observed, not inferred from the requested flag.
`tools/ambient-stars.mjs` and `tools/ambient-star-probe.mjs` are never shipped.

## Cause and correction

The same **26,000** stars are submitted in each case. Position and size arrays have equal
SHA-256 hashes. The star vertex/fragment shaders, camera matrices, night gain (2), reveal
(1) and blend state match on the two WebGL2 paths. GPU uniform-buffer readback isolates
one difference: the first ambient star draw receives **screen DPR 1**, while the renderer
and canvas correctly report 2. A redraw at unchanged t=0 receives 2.

Three r185's `ScreenNode.setup()` initializes each new DPR uniform to 1. Its updates run
once per render, so a material lazily compiled after that update can keep the default in
its first draw. The full comparison had already rendered an initialization frame. Ambient's
single-frame capture, and a reduced-motion visitor, kept the unprepared first frame.
This explains why the previous CPU-side DPR check passed while the image was wrong.

`src/ambient/preparePixelRatio.ts:14`, called from `src/ambient/runtime.ts:63`, installs a
**target-local workaround**: new `screenDPR` uniforms start with the actual renderer ratio.
The normal later updates remain in place. It changes neither star sizes/counts nor the
material/grade. It adds no warm-up draw: the corrected reduced-motion capture has exactly
one frame and one star submission. The helper is imported only by the ambient entry;
no shared shader, installed dependency or interactive module is edited.

This is a workaround tied to the installed Three version, not a new rendering mode.
Recheck it when upgrading Three. The regression tool now asserts **uploaded GPU uniforms**
and the **first-frame sky pixels**, rather than trusting a CPU renderer property.
The host poster was regenerated from the corrected first frame. No reduction was removed;
stable compaction, cached 1024² shadows, dust, grain/dither and visibility rules remain.

## Point size, blending and tone mapping

Stars use `PointsNodeMaterial` on an instanced **Sprite quad**, not native GL points
(`src/world/substance.ts:190`, `:236`, `:264`). Observed draws:

- WebGPU: `drawIndexed(6, 26000, ...)` into an `rgba16float` target.
- WebGL2: `drawElementsInstanced(TRIANGLES, 6, UNSIGNED_SHORT, 0, 26000)`.

On this ANGLE/Metal context, `ALIASED_POINT_SIZE_RANGE` is **[1, 511]**. It is irrelevant
to these triangle quads. Their authored size is 1–3.399738 CSS px, about 2–6.8 backing px
at DPR 2. The generated GLSL contains `gl_PointSize = 1.0`, but that line does not control
triangle rasterization and is not a clamp on the stars.

Both paths use additive RGB blending: **SRC_ALPHA + ONE, ADD**; alpha uses ONE + ONE.
The observed WebGL values are 770 / 1 / 32774. Premultiplied-alpha material mode is false.
Both have `NoToneMapping` (0), the same shared linear grade and final sRGB output, with
no separate star tone transform. No blend or tone-mapping discrepancy explains this loss.

## Performance and checks

Final measurement: `shots/lanes/ambient-stars-v1/final-check/report.json`, Apple M5 Pro /
ANGLE Metal, headless Chromium, cold HTTP cache on loopback. Normal rendering does not
use the GPU-readback diagnostic hooks. Mean is CPU work plus `gl.finish()`, after 30 frames.

| Backing buffer | DPR | First completed frame | Mean frame cost | Steady draws |
| --- | ---: | ---: | ---: | ---: |
| 2560×1440 | 2 | 525 ms | 1.99 ms | 17 |
| 3840×2160 | 2 | 480 ms | 2.20 ms | 17 |
| 5120×2880 | 2 | 466 ms | 2.14 ms | 17 |

All stay below the unchanged **8 ms** mean limit. Observed cadence is 25.7–26.1 fps under
the unchanged 30 fps ceiling. Physical mid-range and Internet cold-start acceptance remain
open; these numbers are not a phone/battery certification. Earlier slow observations stay
recorded in `AMBIENT.md`.

Browser contract **41/41**, unit **296/296**, ambient types/build/key-leak checks pass.
Additional regression evidence in `comparison/report.json` asserts equal uploaded star
uniforms, byte-identical WebGL2 sky crops and exactly one ambient frame. Interactive source,
`dist/`, root HTML, package manifest and route/build configurations retain their pre-lane
hashes; see `verification/report.json`. No full-world gate or tolerance was widened.

## Full Garden fallback and analytics

The answer is conditional, not an unconditional yes or no:

1. **WebGPU absent or initial adapter request fails:** the app shows its capability message
   and creates no renderer. Verified by browser fault injection on the unmodified full
   build; see `src/engine/gpu.ts:11` and `src/main.ts:735`.
2. **Preflight succeeds, but renderer initialization later fails:** Three's default
   `getFallback` selects WebGL2, and the app accepts it. A rejected `requestDevice()` after
   successful preflight was tested: the engine starts with a WebGL2 backend and no gate.
   `src/engine.ts:82` passes `forceWebGL:false`; this allows Three's default fallback,
   rather than enforcing the app comment's claim that there is none.

The public live asset `/assets/index-BRaNPx6P.js` was read without running the site: it
contains the same forceWebGL setting, preflight message and library fallback path.
The runtime fault tests use the unchanged local full build, not the production service.

**Affected share of sessions: unknown.** The installed Vercel analytics integration records
page views and `garden grown`, `tend`, `share`, `export` events (`src/analytics.ts`). It records
neither actual renderer backend nor capability/initialization failure stage. Browser shares
cannot identify a GPU device failure, so they would not provide a defensible estimate.
No analytics dashboard export or backend telemetry is available in this lane; no percentage
is invented and no telemetry was added.

**Separate full-build issue — FULL-RENDERER-FALLBACK-01:** the capability message/charter
says no WebGL fallback, but a late initialization failure can select one. Decide explicitly
whether to enforce that policy or support/test the fallback. Measuring incidence would
require a backend-ready event and coarse failure-stage codes, without garden or prompt
content. This is recorded for a separate lane, not implemented here.

## Retained diagnostic limits

`uniform-probe/` retains the first-draw DPR 1 → redraw DPR 2 evidence at unchanged time.
`compile-probe/` and `pass-precompile/` retain unsuccessful preparation experiments; they
are not the final implementation. One intermediate full/WebGL2 PNG was black because its
non-preserved default framebuffer was read in a later browser task. The final tool renders,
finishes and reads that buffer in the **same task**, and rejects empty star crops. It did
not change the renderer's preserve-buffer setting or hide a rendering fault. The valid
baseline is `three-way/`; acceptance is `corrected-three-way/` plus `final-check/`.

**Boundary: ambient first-frame defect fixed locally; interactive Garden untouched;
fallback policy discrepancy recorded separately; nothing deployed.**
