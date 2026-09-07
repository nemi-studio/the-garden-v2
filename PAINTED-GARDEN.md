# The painted vision on the full garden engine

Release summary: [RELEASE-NOTES.md](RELEASE-NOTES.md).

The painted garden is now the sole production renderer, selected for release on
2026-09-07. Open `http://localhost:5173/` for entry and chat, or add `?fixture=authored`
for the fixed review world. Old `vision` flags no longer select a renderer and are removed
from saved links. Prototype source is retained for development history; production
prototype URLs redirect to the garden. Earlier validation sections below are historical.

The painted vocabulary grows through the real terrain, flora tiles, landmark, schema,
tending and export paths. The feedback revision restores the study's tree grammar and
four entrance anchors within the existing tile slots. The wider garden remains seeded
and schema-driven; it does not repeat the study's finite thirteen-tree arrangement.

## What moved

| Experience | Implementation |
|---|---|
| Layered canopy | `src/world/paintedRecipe.ts`, `src/world/flora.ts`: a broad roof, seven branching boughs, lowered curtains, surface leaves and six-leaf hanging sprays. Each lobe retains its own three radii and rotation in the CPU tree table. |
| Pigment and depth | `src/render/paintedGarden.ts`: deterministic scalar brush texture, matte lighting, irregular envelopes. Bodies receive the existing crown/limb shadows. |
| Moving grass | `src/world/marks.ts`: rooted tufts bend with a spatial wave derived only from virtual time and their world centre. |
| Floating petals | `src/world/paintedPetals.ts`: fixed seeded candidates drift, flutter and hop above `heightFor`. Their analytic CPU positions also enter the drawing harvest. |
| Entrance planting | `src/world/flora.ts`: three substantial trees and one 4.5 m blossom tree frame the existing entrance. Trees throughout the field use the same branching grammar; ordinary green trees range from 11–21 m. |
| Blossom controls | Existing `palette.bloomColour` recolours flowering trees; `palette.blooms` changes seeded blossom acceptance. `none` removes flowering trees and petals. No individual-tree or exact-count control is added. |
| Original interface | `src/main.ts`, `src/ui/surfaces/welcome.ts`, `src/ui/components/bar.ts`: the original glass UI, Take a walk in onboarding and the menu, one transport icon in the bottom bar. |
| Guided walk | `src/view/walk.ts`, `src/engine.ts`: a gentle local circuit from the current view, using `heightFor`; a canvas click or movement key hands back to first person. |
| Walk-only pause | The route retains its virtual-time offset while dusk, grass, and chat-driven growth continue. Resuming continues from the held point. |
| Chat and sharing | Existing `/api/garden`, validation, floor, tending and codec. A saved revision drops stale fixture/seed/schema query names and the obsolete rendering flag. |

No schema or codec change, dependency, backend route, alternate world driver, or generated
bitmap asset is introduced. New body pigments use named `painted:v1` streams; tree form,
fringe, blossom acceptance and petals use separate `painted:v2` identities. Existing
placement and armature streams do not gain draws. Added capacity is fixed by engine constants,
not a description. `__garden.info().stats.vision` and `look.shipped` report the shipped renderer.

## The drawing machine

All four original export sections and their options remain in the existing export panel:

- **Still:** PNG from the actual painted frame, at the requested resolution and grain.
- **Field:** editable SVG halftone derived from that frame, including pigment and lighting.
- **Plate:** vector interpretation of the live branches, crown dabs, flowers, and canopy
  bodies. Grove drawings include the landmark's foliage alongside its branches. Coarse
  views use envelopes; detailed views use the actual dab positions. It is
  a geometric drawing, not a tracing of the material's brush texture.
- **Film:** the existing walk and two orbit shots, with the guided camera suspended during
  recording and restored afterward. A film requested during tending holds that transition
  moment rather than rewinding or completing the live revision.

Harvest now reads paired mark presence at the export moment. Removing trees therefore
removes the new bodies from both the view and the drawing. Still/Field restore a visible
canvas even if the engine was paused; film restores the previous clock pin and walk state.
Export buttons prevent two producers from borrowing the renderer simultaneously.

## Review

Evidence is appended under `shots/lanes/painted-garden/`; no epoch has been declared.
`tools/painted-check.mjs` exercises real UI controls and producers. Its chat response is
stubbed with a valid schema to test the existing form → validation → tending → share flow
without a paid model call. The gardener prompt now explains recolouring versus adding
blossom through the existing palette fields; the server implementation is unchanged.

`tools/painted-garden.mjs` captures every preset, both endpoints and optional adversarial
rim poses. Both tools assert the Apple/Metal adapter and refuse existing output names.

```sh
node --import ./tests/resolve-ts.mjs tools/painted-check.mjs --out shots/lanes/painted-garden/<fresh-check>
node --import ./tests/resolve-ts.mjs tools/painted-garden.mjs --out shots/lanes/painted-garden/<fresh-review> --fixtures authored,sparse-meadow,dense-wooded,bloom-heavy,minimal,maximal --times 0,480 --rims
```

### Validation, 2026-09-07

| Check | Result |
|---|---|
| Build, TypeScript and key-leak gate | PASS |
| Unit tests | 237/237 PASS |
| Original renderer against epoch `flowers` | 26/26 byte-identical, tolerance 0 |
| Painted determinism: authored, dense-wooded, bloom-heavy, minimal, maximal | Each 56/56 PASS |
| Painted determinism: sparse-meadow | 50/56; gate remains RED |
| Final UI, camera, chat, share and export checks | 44/44 PASS, no browser errors |
| Visual sweep at t = 0 and 480 | 312 frames, 24 sheets, six fixtures; no browser errors |
| Vector drawing review | Five SVGs rasterised and inspected; corrected grove inspected separately |

Evidence: [final interaction/producer results](shots/lanes/painted-garden/final-state-check/checks.json),
[visual capture report](shots/lanes/painted-garden/full-visual-review/review.json),
[drawing previews](shots/lanes/painted-garden/drawing-review/),
[corrected grove](shots/lanes/painted-garden/grove-complete-review/grove.svg), and
[gate logs](shots/lanes/painted-garden/validation/). The grove correction is export-only
and was checked after the 44-check run; it does not change the scene's pixels.

The sparse-meadow failure predates this integration, as recorded in `PAINTERLY-DEPTH.md`.
The fresh original-renderer control again differs by 6,552 pixels at max delta 38 in
grove path/step checks; the painted variant differs by 6,033 at the same maximum. The
painted run also fails under-canopy and star-field path/step checks. Small failures vary
between runs and are not waived. The overall painted gate is **330/336, not a pass**.
The maximal run initially lost its page during a source reload; its isolated retry passed
56/56. Both logs are retained. The gate uses each existing shot manifest's pinned times
(authored 0/480; the five other manifests still specify 0/780); the visual sweep uses the
current eight-minute dusk endpoint, 480, from `T_SETTLE`.

The original desktop/WebGPU gate remains. Added surface geometry needs performance
profiling before any default change; neither phone support nor frame-rate headroom is
established. Film coverage is a one-second, 30-frame producer smoke for each shot, not a
full 10/20/30-second endurance test. The final run reported 1, 12 and 15 late frames for
walk, orbit and grand orbit respectively. Sustained recording performance remains open.
The guided route is a local terrain-following circuit, with no obstacle planning.

This is a first integrated preview, with the schema, seeded placements and drawing paths
preserved. Further art direction should judge the full garden's flower shapes, palette
variation and composition against the approved study. It is not a selected default, an
epoch declaration, or a production deployment.

### Screenshot feedback revision, 2026-09-07

The seven images in `refs/painted-feedback/` are visual references. Their browser chrome
and prototype controls are not UI requirements. This revision restores the study's broad
roof, drooping curtains and loose leaf sprays while retaining the original garden UI.

`paintedRecipe.ts` writes twelve independently proportioned lobes and thirteen wood
records per tree, including seven boughs and five grounded roots. The initial integration
discarded each lobe's height when it wrote the tree table; the painted table now retains
height, depth and rotation. The mass and leaf positions share one deformed envelope.
Thirty percent of the existing leaf budget forms hanging six-leaf sprays. The landmark
uses the same grammar at its schema-selected stature.

Three entrance trees (16, 18 and 20 m) and a small blossom tree (4.5 m) occupy existing
candidate cells relative to the immutable entrance pose. Nearby candidates are suppressed
to give these crowns room. These anchors follow the existing corridor switch and tree
presence; the blossom also follows flower presence. The default mixed gold/rose palette
makes it pink. A user-selected blossom colour takes precedence. More flowering trees are
accepted from a fixed seeded candidate set as `palette.blooms` increases. This is an
intentional change to the preview's planting, not a claim of original placement identity.

Grass bends up to 10 cm at the tip with fixed roots. Up to 600 seeded petal candidates
drift and hop analytically in virtual time, with paired colour and presence during tending.
Their current CPU positions enter the export harvest. `debug.ts` now retains both spawn
and entrance facing when resolving a revision; colour edits no longer rotate the entrance
planting in a fresh country. The optional legacy near-crown field follows the same tree
presence; the current Form II renderer still uses one crown grain.

The final drawing inspection exposed a pre-existing grand-portrait issue: neighbouring
wood entered the portrait while its foliage did not. Harvest now records the landmark's
wood separately. A grand portrait draws that wood and its crown; without a landmark it
falls back to the complete grove. This correction changes SVG selection only.

| Final check | Result |
|---|---|
| TypeScript, production build, key-leak gate | PASS |
| Unit tests, including tree identity, capacities, rooted wood and envelope containment | 241/241 PASS |
| Original renderer vs epoch `flowers` | 26/26 byte-identical |
| Painted determinism, all six fixtures | 336/336 PASS in this run |
| UI, chat, sharing, motion, tending, fresh entry and all export producers | 63/63 PASS |
| Corrected grand portrait and no-landmark fallback | 6/6 PASS; both SVGs inspected |
| Full visual sweep | 312 frames, 24 inspected sheets, no browser errors |

Evidence is under `shots/lanes/painted-feedback/`: [interaction results](shots/lanes/painted-feedback/verified-interactions/checks.json),
[full sweep](shots/lanes/painted-feedback/full-visual-review/review.json),
[drawing previews](shots/lanes/painted-feedback/drawing-review-v2/),
[corrected grand portrait and fallback](shots/lanes/painted-feedback/portrait-check/),
and [gate logs](shots/lanes/painted-feedback/validation/).
Chat acceptance uses the real form with controlled endpoint replies; it is not an evaluation
of the live model's interpretation. Initial test failures included an unused duplicate Vite
uniform and an assertion on the inactive legacy near buffer; corrected tests target the
loaded shader and the crown clouds actually drawn. Earlier results remain recorded.

The original sparse-meadow control remains red: **47/56**, including the same 6,552-pixel,
max-delta-38 grove path/step failure. The new painted geometry passes this corpus; it does
not establish a root-cause fix of that original engine issue. Film remains a one-second
producer smoke per camera, with sustained recording performance unproven. No default,
epoch, schema, codec, dependency or deployment change is made.

The final film smoke reported 0, 12 and 13 late frames out of 30 for walk, orbit and
grand orbit respectively. The SVG-only portrait correction was checked separately after
the 63-check run and visual/determinism sweep; it does not change scene pixels.
