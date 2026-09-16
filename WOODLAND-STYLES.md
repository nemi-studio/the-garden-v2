# Woodland styles — 15 September 2026

Approved for deployment on 16 September 2026, based on `2e97e7e`. Live verification is recorded below when complete.

Four woodland profiles join the original trees and pink blossom. The picture stays in the
drawn-night register: flat pigment, printed leaf marks, ink edges and paper tooth.

| Profile | Shape and marks | Bark and movement |
|---|---|---|
| Silver birch | Tall, narrow, smaller leaves and finer, more open stipple | Silver-grey with broken dark horizontal dashes; light sway |
| Weeping willow | Lower, broad field crown; elongated leaves and long pendant sprays | Muted olive-grey, darker foliage; slower, wider sway |
| English oak | Broad, irregular field crown, low crooked boughs and larger leaf marks | Warm dark bark, thicker trunk; restrained sway |
| Copper beech | Upright, layered crown; copper/plum leaves | Smoother slate bark; gentle sway |

## Where the change lives

- `src/world/woodland.ts`: named profiles and stable tree-identity selection. Ordinary
  non-blossom trees select original/birch/willow/oak/beech at 24/26/12/26/12 percent of the
  private identity stream. These are probabilities, not quotas in each garden.
- `src/world/paintedPlanting.ts`: the same four entrance positions now frame the approach
  with birch, oak, beech and the existing blossom. Heights and crown proportions vary;
  field trees are broader than the entrance specimens.
- `src/world/paintedRecipe.ts`: four architectures within the existing **13 limbs and
  12 lobes**. Each profile consumes the same fixed number of private structure draws.
  Trunk/branch endpoints, crown masses, leaf queries and CPU envelopes share this recipe.
- `src/world/flora.ts`: carries identity through the existing coarse/near leaf fields,
  mass skins, trunk colours and harvest queries. The tree-table layout is unchanged;
  identity uses a small side array, like the existing print-footprint array.
- `src/world/marks.ts`: opting-in tree clouds store style in the fourth component of their
  existing centre attribute. Other clouds keep three components. No extra vertex buffer,
  draw call, instance capacity or leaf-count budget is introduced. A reused slot resets
  its style; paired colours and bow retain their existing offsets.
- `src/render/drawnGarden.ts`: birch lenticels, smooth beech bark and profile-specific
  stipple. `src/render/paintedGarden.ts`: profile gain/pace on the shared analytic breeze.
  Trunks remain rooted and Film uses the same clock.
- `src/world/palette.ts`: profile pigment inside the existing foliage saturation and
  lightness clamp. Copper/plum is an engine-owned hue family; its warm/cool shift follows
  the existing palette register. Both sides of a tend are evaluated.

## Preserved contracts

Schema, SHARE_VERSION, codec, share endpoints, gardener prompt/rails/corpus, terrain,
historical placement streams, entry predicate and thresholds, draw order, UI and all export
producer source files are unchanged. `shots/lanes/woodland-styles/protected-files.json`
compares their hashes against the starting revision.

The tree *geometry* intentionally changes, so this is a picture-identity change. It does not
promise the same pixels as the previous renderer. Existing links still encode the same
schema and seed; all 96 corpus link-frame comparisons pass on this candidate.

General tree-density, palette, blossom and other existing prompts continue through the same
mechanism. **Named species commands such as “add a willow” are not added**: that would be
separate gardener/schema contract work. This lane introduces a stable automatic woodland mix.

An initial oak entrance silhouette exceeded the existing seed-redraw width check. Its
entrance-only height/width were reduced to 90%/80% of that profile's initial anchor size.
The predicate and its thresholds were not changed. Field oaks retain their broad form.

## Evidence and acceptance

All paths below are under `shots/lanes/woodland-styles/`. Captures use the asserted
Apple/Metal adapter. Runtime changes were finished before the final gate sweep.

| Check | Result |
|---|---|
| Before-edit fresh entry census | 30 visits, 30 distinct seeds, 0 breaks |
| After-edit census of the same seeds | 30/30 pass; minimum landmark visibility remains 79.31%; maximum foreground crown width falls from 28.14% to 27.35% |
| Further fresh-browser acceptance census | 30 visits, 30 distinct seeds, 0 breaks; minimum visibility 86.21%, maximum foreground crown width 27.93% |
| Night grades, before and after | 11/11 each, unchanged `drawn-night-1` standard |
| Build, types, contrast and key-leak | Pass |
| Units | 276/276 |
| Six-fixture strict determinism | 336/336 on the first final run |
| Prose-garden corpus | **223/224 — one unclassified pixel failure remains red** |
| Paper-stock exports | 45/45 cases, all five stocks; element/weight/metadata/geometry checks pass |
| Film | 11/11 functional and real-time checks, 3840 × 2400 VP9; all offered durations represented |
| Tree buffer layout/reuse | 14/14 assertions across ordinary and woodland layouts |

Film was decoded, not just saved: effective rates range **28.93–29.98 fps**, with restoration
of camera, clocks and tending state. The UI reported late frames; this is not a claim that
this display sustained perfect 30 fps. No timing budget changed.

The corpus failure is `A/overgrown-ruin/kneel`, seed `the-garden-v2`, **t=0**, 2560×1600:
pixel **(1385,766)** changes from RGBA **(69,91,66,255)** to **(69,91,65,255)**, **maxΔ1**.
The link frame is byte-identical to A. Full A/B/link images, hashes, bounds and the exact
derived camera are retained in `final-gates/failures/`. It was not re-run to clear, and the
tool's generic “shared GPU” message is not a diagnosis. No tolerance was widened.

The historical maximal-canopy fault and the terrain-obstructed entry seed `7o5h5f2g6q`
remain open records. This lane's passing six-fixture run does not establish their cause or
close them.

## Eye review and identity

Open `review.html` for the four profiles, before/after entrance and an actual ten-second
walk. `profile-audition-02/` is explicitly a **controlled profile audition**: a dev-server
response substitution puts each production profile on the same first entrance anchor.
It changes no repository source, has no runtime toggle and records both response hashes.
The ordinary entry, fixed-pose captures, rim sweep, corpus, stocks and Film use the
unmodified candidate. `tools/woodland-review.mjs` reproduces the four-profile audition.

`final-frames/` holds four fixed authored poses at t=0 and 3600. Full six-fixture contact
sheets, 24 rim frames and recording sample sheets are in `final-gates/`. These have been
inspected; the willow's pendant shape, birch bark and copper beech remain legible in the
drawn world. Existing high-overhead ground-wash patterning is outside this tree lane.

Proposed identity name: **drawn-night-woodland-v3**. Against the approved
`drawn-night-prompt-reach-v3`, 20/24 rim frames remain byte-identical. Two far-east frames
intentionally change heavily (1,803,583 / 1,817,498 pixels, maxΔ228); the two cardinal-plus-X
frames differ by two pixels at maxΔ8/9. `epoch-comparison.json` records every comparison.
The approved epoch and index remain untouched until Calvin has reviewed this picture,
following `LAWS.md` §17 / `tools/epoch.mjs`.

No production push or deployment occurred. The review page also states the carried red.

Media retention follows the user's earlier cleanup request: exact inventories and hashes
are in `media-retention.json` and `final-gates/acceptance.json`. Keep all failures, final
rim frames, compact sheets and two representative movies; remove redundant intermediate
captures and passing export duplicates. The review's linked images/video remain available.
