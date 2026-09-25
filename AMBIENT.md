# Ambient Garden — fidelity lane boundary, 24 September 2026

**25 September deployment update:** [ambient hosting is now wired and live](ambient/DEPLOYMENT.md). The earlier preparation report below is historical; the existing embed is unchanged.

Latest integration follow-up: [hosting preparation, gated Webflow embed and physical-device protocol](AMBIENT-EMBED.md). No deployment has been performed.

Latest follow-up: [star isolation and first-frame correction](AMBIENT-STARS.md). That report
supersedes the star-fidelity claim below and contains the current three-way comparison,
performance measurements and full-build fallback findings.

The ambient entry is a separate static build from this repository, using the existing
World, materials, schema, seed, terrain and animation. It imports no input controller,
gardener, export viewer, analytics or UI. This correction is local and not deployed.
The interactive Garden's source, existing build output and route configuration are unchanged.

## Run and embed

```sh
npm run dev:ambient       # localhost:5175
npm run build:ambient     # dist-ambient/, never dist/
npm run preview:ambient   # localhost:4175
```

Serve **dist-ambient/** at **https://ambient.nemi.studio/** as an independent static
site. Relative asset URLs are retained. The Garden keeps its ordinary build and root
`dist/` directory. Do not reuse its root `vercel.json`; the new project's settings and
project-local staging instructions are in [AMBIENT-EMBED.md](AMBIENT-EMBED.md).

The production host block is [`ambient/webflow-embed.html`](ambient/webflow-embed.html):
one inline Webflow Embed with a high-priority Webflow-hosted AVIF poster, a fixed 16:9
box and a lazy, gated iframe. Replace its explicit AVIF placeholder with the uploaded
Webflow asset URL. Width >=768 CSS px, normal motion, no saveData, and successful WebGL2
are all required. Refused visits fetch only the poster. The previous unguarded example
has been superseded by this block.

**preview.html** remains an intentionally ungated visual/thermal diagnostic using the
existing helper. **measure.html** measures physical devices independently of host policy
and reports what the host gate would decide. Neither page is fetched by the ambient root.
Grain and dither remain renderer-owned; neither the preview nor embed adds a grain layer.
The local poster is 283,513 bytes and is never fetched by the renderer.

The production block uses the existing source/origin-checked child handshake. Offscreen
or hidden means no scheduled render rAF and no time catch-up. A newly disallowed policy
removes the iframe. The transparent canvas reveals the base poster until the first GPU
submission completes, and on renderer/context failure. The 30fps ceiling, WebGL2 backend,
locked shot and all rendering decisions below remain unchanged.

## Current visual decisions

The authored shot is unchanged: seed `the-garden-v2`, authored schema, the camera in
`src/ambient/shot.ts`, 46° field of view, and t=0. The camera is static; the original
ambient motion and night drift retain normal speed. A fixed 16:9 image cover-crops to
other aspect ratios.

| Decision | Cost or reduction | Visual consequence |
| --- | --- | --- |
| Native DPR, with a minimum of 2 | No fixed backing dimension or area ceiling | A 1920×1080 CSS viewport renders 3840×2160; a 2560×1080 viewport renders a 5120×2880 cover image. Restores fine edges on wide screens. |
| Renderer DPR and grain scale agree | Renderer receives the real ratio, rather than a pre-enlarged DPR-1 canvas | Stars and dust retain their authored screen size. Grain uses the same CSS-pixel scale as the full Garden. |
| `buildOutput(..., {grain:true,dither:true})` | Restores both output shader stages | Renderer-owned tooth and edge dither. No host overlay. Shared output code/defaults unchanged in this lane. |
| Restore ground dust and both canopy-dust draws | Steady draws 14 → 17 | Original fine flecks restored. Every measured mean remains below the requested 8 ms limit. |
| Stable removal of empty/off-camera plant records — retained | 1,121,057 static instances → 108,804 including shadow proxies | Original order, positions, colour and in-frame marks retained. Conservative motion/bow margins protect frame edges. |
| Off-camera shadow casters retained | Shadow proxies not camera-culled | Offscreen trees still shade visible ground. |
| Cached 1024² shadow map — retained | Three shadow draws avoided after first frame; quarter of full-map texels | Coarser shadow boundary sampling remains the deliberate visual concession. |
| Static camera, 30 fps cap and visibility suspension — retained | Bounded activity | Normal-speed movement, with no user interaction or camera drift. |

The boot still creates full shared-world CPU candidate arrays before compacting GPU
submission. The 90.3% instance reduction is not an equivalent peak-memory or startup-work
reduction. With the resolution cap removed, target memory and fill rate scale with viewport
area and native DPR. That tradeoff is intentional; actual mobile acceptance remains open.

## Measurements

Final evidence: `shots/lanes/ambient-fidelity-v1/final-check/report.json`.
Hardware: **Apple M5 Pro / ANGLE Metal**, headless Chromium, cold HTTP cache over loopback.

| CSS viewport | DPR | Backing buffer | First completed frame | Mean frame cost | Steady draws | Observed fps |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| 1280×720 | 2 | 2560×1440 | 495 ms | 2.30 ms | 17 | 28.0 |
| 1920×1080 | 2 | 3840×2160 | 465 ms | 2.33 ms | 17 | 26.2 |
| 2560×1080 | 2 | 5120×2880 | 474 ms | 1.99 ms | 17 | 26.1 |
| 390×390 (layout only) | 3 | 2080×1170 | 463 ms | 1.94 ms | 17 | 26.2 |

The last row is a phone-shaped viewport on the **same Mac GPU**, not a physical phone.
Each mean includes CPU work and GPU completion (`gl.finish()`), excludes the first 30
frames, and averages 120 subsequent frames. Normal playback does not synchronously finish
the GPU each frame. First-frame time is navigation start through completed GPU submission,
not display scanout. Actual counters include the output draw; shadow generation adds work
to the first frame only.

At 3840×2160, **2.33 ms** uses about **7%** of the 33.33 ms budget, leaving roughly **31 ms**.
The unchanged rAF scheduler stays below 30 fps; its observed 26–28 fps cadence is not a
claim of exactly 30 delivered frames each second. No threshold was widened.

JavaScript totals **963,557 bytes raw / 272,458 bytes gzip / 219,623 bytes Brotli**.
HTML/helper/poster are additional. The renderer fetches no fonts or texture images.
Preview and measurement documents are separate and not loaded by the ambient root.

These are local samples, not certification of a mid-range laptop, physical phone, battery
consumption or Internet cold load. HTTP cache isolation does not reset the OS/driver shader
cache. The first probe in the original ambient lane took **1,611 ms**; the preliminary
fidelity run took **1,005 ms**. Both remain evidence rather than being replaced by faster
later samples. The original 1.5 s mid-range cold-start target remains unaccepted.
For an actual-device run, serve the artifact and use **measure.html** in a fresh private
tab, enter the device/network, and save the 240-frame JSON report.

## Matching comparison and verification

`shots/lanes/ambient-fidelity-v1/matched-comparison/contact-sheet.png` contains only the
full Garden and corrected ambient. Each source is **3840×2160 at DPR 2**. The harness
asserts equal seed, complete schema, camera position/target/FOV, garden time, renderer DPR,
grain scale and dimensions. The full Garden is the existing `dist/` served read-only,
with ordinary look defaults. Ambient is its separately built artifact.

The sheet pairs the whole frame at equal display size, then **native 1:1 pixel crops**
of foliage and ground. `review.html` toggles the two full frames in the same position and
offers native-pixel inspection. `sources.json` and both renderer reports record provenance.
The leaf, grass and star edges now read at the same scale. These are different GPU
backends with a retained shadow-map reduction, so this is visual comparison, not a claim
of byte identity between the two renderers.

- Browser contract **41/41**: native size/DPR, restored output/detail, measured 8 ms limit,
  30 fps ceiling, reduced motion, no UI/input listeners, context failure/loss, lazy host
  load, offscreen/hidden suspension, resume and exact repeated locked frames.
- Embed checks **3/3**: no host grain, matching loaded poster, renderer grain/native DPR.
- Unit **296/296**; ambient types/build and key-leak checks pass.
- All **132** snapshotted interactive source/build/route files unchanged by this correction;
  recorded in `verification/interactive-unchanged.json`. The previous ambient lane's
  full-Garden identity result remains 26/26 at tolerance zero; it was not rerun or widened.
- Existing unrelated Garden repeatability faults remain open. No schema, codec, share-link,
  gardener, full-Garden epoch, route or production deployment changes.

The preliminary `comparison/` is retained: it caught renderer DPR still being 1 despite
an enlarged backing store. That shrank stars/dust while the grain alone had correct scale.
The final runtime passes the actual DPR to the renderer, and `matched-comparison/` is the
corrected evidence. `acceptance-check/` remains the preliminary measurement; `final-check/`
is the acceptance report. No old evidence was overwritten.

The older four-panel comparison mixed in a different Vimeo garden. It is historical only;
the new sheet settles the full-Garden/ambient comparison without that mismatch. Matching
the exact existing Vimeo hero still requires its source garden/take if desired.

**Lane boundary: fidelity corrections complete locally; ready for eye review. Physical
mid-range and Internet cold-load acceptance remain open. Not deployed.**
