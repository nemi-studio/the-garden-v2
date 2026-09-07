# Painted garden refinement — 7 September 2026

Refinement of the painted release at `200527c`. The measurements below were completed
locally before Calvin approved deployment on 7 September 2026. Production verification is
recorded separately so the local acceptance results retain their original scope.

## What changed

- **Entrance composition:** three tall entrance trees now frame the approach, with narrower
  crowns at useful distances inside the existing tile field. The small pink blossom sits
  beside the landmark sightline. Heights remain 16/18/20 m and 4.5 m. No extra tree slots or
  streaming radius were added.
- **One planting rule:** [paintedPlanting.ts](src/world/paintedPlanting.ts) supplies position,
  kind, size and presence to both [Flora](src/world/flora.ts) and the
  [entry predicate](src/world/spawn.ts). The predicate reads the pure painted tree recipe's
  actual crown envelope, including lean and hanging sprays. It no longer estimates the
  previous renderer's smaller trees.
- **Quieter foliage:** [paintedColour](src/world/flora.ts) chooses the quieter part of the
  existing authored saturation/lightness clamp. The
  [canopy material](src/render/paintedGarden.ts) also restrains green chroma after lighting
  and before the common display grade, preserving luminance. The original clamp remained
  active; it did not constrain the final colour after illumination and grading.
- **Middle-distance air:** crown bodies and leaves use the same atmospheric factor and
  sky-ray colour as the garden. Their optical response increases through middle distance and
  returns to the ordinary response by 180 m. There is one fog mix, with no additional pass,
  independent fog colour or temporal history. Near detail and the far landmark remain legible.
- **Grown wood:** [paintedRecipe.ts](src/world/paintedRecipe.ts) has a slimmer bowed leader
  and thinner, irregular roots with a lower attachment. The trunk primitive retains fourteen
  height rings, adds subtle radial variation, and uses nine radial segments. Warmer, lighter
  bark lives beside the original bark constant in [config.ts](src/world/config.ts).

The schema, codec, terrain function, seed suffixes and historical stream draw counts are
unchanged. The four anchors still occupy existing lattice slots. Their presence and blossom
colour/amount remain governed by the existing prose-addressable controls. Grass sway,
ambient petals, the minimal UI and the four export producers remain in place.

## Census: baseline, visual work, final acceptance

All baseline runs finished before runtime changes. All acceptance runs finished after the
last placement, foliage, atmosphere and trunk change. No runtime edits overlapped captures.
The thresholds remain landmark visibility ≥66% and foreground crown width ≤33% of frame.

| Population | Build | Entries breaking the shot |
|---|---|---:|
| Repeatable seed-redraw population | Published revision, local baseline | 48/48 |
| Bare fresh visits | `https://garden.nemi.studio` baseline | 200/200 |
| Exact saved 48 baseline seeds | Final local candidate | 0/48 |
| Repeatable population accepted by the updated predicate | Final local candidate | 0/48 |
| Bare fresh browser visits, no seed or harness parameter | Final local candidate | 0/200 |

The final 200 visits contain 200 distinct seeds. Minimum landmark visibility is 72%; the
widest measured foreground crown is 28%. The 48 repeatable visits require 148 seed draws.
The saved-seed comparison separates placement improvement from a changed redraw population.
These are observed landscape-viewport results, not a guarantee for every seed or viewport.

Evidence: `shots/lanes/painted-refinement/baseline/`,
`shots/lanes/painted-refinement/acceptance/`, and the corresponding `validation/census-*.log`.
[entrycensus.mjs](tools/entrycensus.mjs) now accepts `--seeds <prior-report.json>` for the
fixed cohort, checks distinct seeds, and has an explicit `--gate` exit failure. Previously a
census with broken entries still exited successfully.

## Charter grades, with the gaps visible

`gardens.mjs --dpr 2 --keep`: **224/224 checks pass** across 32 grown/tended prose gardens.
Every corpus wake pose has ≥30% mid-tones, p50 ≥55, and zero clipped blacks. The reported
bright-pole spread ranges from 91 to 186, so this is **not** a claim that every corpus garden
satisfies spread ≥120. The corpus tool asserts reproducibility, share-link identity and
placed blacks; the remaining values are directional grades under SCHEMA §7.

The full candidate sweep contains 312 frames: six fixtures, fourteen poses plus twelve rim
poses, at 0 and 480 seconds. All 24 contact sheets were inspected. The no-rim dissolution,
held grass roots, hanging crown texture and warm trunk edges remain visible. All 312 frames
have zero clipped blacks.

The same crop of `authored-under-canopy-0.png` on both builds gives:

| Fixed canopy crop | Approved painted release | Candidate |
|---|---:|---:|
| Mean saturation | 0.762 | 0.341 |
| p95 saturation | 0.871 | 0.408 |

This is an explicitly recorded image rectangle, not a semantic mask of every leaf.

The ordinary authored destination view shows why a pass count cannot replace the grades:

| View | Mid-tones, before → after | p50, before → after | Spread, before → after |
|---|---:|---:|---:|
| Dusk, `pole-wide` | 45.4% → 49.6% | 60 → 64 | 120 → 116 |
| Night, `pole-wide` | 22.6% → 30.5% | 42 → 43 | 144 → 143 |

The dusk view is four points below the spread target after the median rises. Night's median
still falls below 55. Across the full six-fixture sweep, night fixture means remain at
15.7–19.2% mid-tones and p50 38.0–42.7; the previous release was already below those targets.
This pass slightly raises night mid-tones where it changes foliage. It does not retune the
whole dusk exposure to force every upward, downward and anti-pole pose through a single band.

Full per-frame before/after grades and per-fixture summaries:
`shots/lanes/painted-refinement/grades/report.json`. The reproducible reader is
[painted-grades.mjs](tools/painted-grades.mjs); it captures nothing and preserves the source
evidence. Full pictures: `shots/lanes/painted-refinement/full-visual-review/`.

## Sustained Film

[film-check.mjs](tools/film-check.mjs) operates the actual Export panel at 2560×1600 and
downloads its WebM files. Decoding happens after the browser closes, so decoding cannot
consume recording headroom. It exercises all three offered lengths, all three camera modes,
the maximal fixture, and a held transition while recording. No Film production code changed.

| Case | Decoded frames | Playback seconds | Average fps | Late render frames |
|---|---:|---:|---:|---:|
| Authored walk, 10 s | 300 | 10.03 | 29.9 | 2 |
| Authored orbit here, 20 s | 600 | 20.47 | 29.3 | 12 |
| Authored grand orbit, 30 s | 900 | 30.07 | 29.9 | 13 |
| Maximal walk, 30 s | 900 | 30.04 | 30.0 | 2 |
| Maximal orbit here, 30 s | 900 | 30.36 | 29.6 | 13 |
| Maximal grand orbit, 30 s | 900 | 30.06 | 29.9 | 17 |
| During tending, walk, 10 s | 300 | 10.02 | 29.9 | 1 |

All 4,800 requested frames decode. All seven cases restore the camera, time, pause state,
walk and held transition; start/middle/end sheets were inspected. There are no decoding
errors. Film has no headroom-based refusal in the current implementation: it continues and
reports late render frames. These files demonstrate successful sustained recording on the
tested Metal machine, including the modest wall-clock stretching of the local orbit.

Evidence: `shots/lanes/painted-refinement/film-acceptance-02/` and `validation/film-02.log`.
The first tooling run is retained: its second case bypassed the menu's UI state, and its
decoder initially forced variable-rate timestamps onto a 30 fps output timebase. The tool
now uses the real menu and preserves the WebM millisecond timebase when decoding.

## Validation record

- Production build, types and key-leak gate: pass.
- Unit checks: 244/244, including unique entrance slots, prose-controlled presence, and a
  repeatable 200-entry CPU redraw/floor regression.
- Product and export checks: 63/63. These include the real chat form with a deterministic
  endpoint response, recolouring without rotating trees, adding blossoms, removing trees,
  share reopening, PNG/SVG producers, Film restoration and the walk-only pause control.
  No external model call is claimed by this fixture-driven UI check.
- Determinism: 336/336, all six fixtures, cold process/path/step/time checks at tolerance zero.
  The authored manifest uses 0/480 seconds; the other manifests still name their historic
  0/780 endpoints, which lie after the same 480-second dusk settles. The separate full
  visual/grade sweep explicitly uses 0/480 for all six.
- Walking compositor profiles, DPR 2, 600-frame request per fixture: authored p50/p95
  8.3/16.7 ms; maximal 8.3/16.0 ms. Neither run has a frame over 33.3 ms or a long task.
  Retained heap grows 0.4 MB in each short run. These are short-run passes on this machine,
  not a universal performance margin.

Logs and profiles: `shots/lanes/painted-refinement/validation/`. The first product-check
run retained three failed assertions that still encoded the former blossom coordinates;
the test now derives its expected anchor from the shared planting specification and binds
that expectation to the actual rendered tree table. The final 63/63 run is `product-check-02`.

## Release approval and identity

Calvin approved deployment on 7 September 2026 after the local report and preview, including
the directional grade limits above. The new epoch is `painted-refinement`, superseding
`painted-garden` under LAWS §§13, 16 and 17. The release lane preserves the final review's
24 authored rim frames and two sheets without alteration. Ten frames differ from the prior
epoch; the three worst predecessor/current/amplified triptychs were inspected at 1:1.
The changes are intentional foliage, wood and planting differences. The old evidence stays
untouched; no runtime source changed during release preparation.

Epoch evidence: `shots/epochs/painted-refinement/`. Release evidence:
`shots/lanes/painted-refinement-release/`. Within-build determinism is demonstrated above;
byte-identity to the old approved picture is neither expected nor claimed.

## Production verification · 7 September 2026

Implementation commit `59c79d6` was pushed to GitHub `main` and deployed by Vercel as
`the-garden-v2-kouvnfrk7-nemi2.vercel.app`, with `garden.nemi.studio` pointing to that Ready
production deployment. The public HTML names the tested JavaScript/CSS entry assets and
their downloaded bytes match the local build exactly. Shared routes return 200; old
prototype paths, including trailing slashes, redirect to the sole garden with 308 responses.

The **production** fresh-browser census passes **200/200**, with 200 distinct seeds drawn
by the deployed build, no seed or harness parameter. Minimum landmark visibility is 68.97%;
maximum foreground crown width is 28.13%. The 66%/33% limits remain unchanged. Four worst
visibility frames are preserved, and the worst frame was inspected.

The live product smoke passes **16/16** with no browser exceptions: all four revised
entrance anchors, standard blossom, welcome walk, walk-only pause, minimal bar, one real
chat change to white blossom, preserved seed, share reopening, valid Still PNG and Plate/
Field vector downloads, and restoration of the held garden after export.

The actual Film panel also records and downloads a ten-second guided walk on production.
The file decodes without errors and restores camera, time and held walk. This run contains
**299 decoded frames**, lasts **10.28 s**, and averages **29.1 fps**. The UI reports
**129 of 300 requested render frames ran long**. It passes the existing functional and
duration gates, but this is a successful recording with a late-frame warning, not a claim
that production recording always holds 30 fps. The seven local endurance results above
remain their own measurements. The production start/middle/end sheet was inspected.

Production evidence is append-only under `shots/lanes/painted-refinement-release/`:
`production-assets-routes.json`, `census-production.json`, `worst-production/`,
`production-smoke/report.json`, and `production-film/report.json`. Only release records
were edited after this production verification; runtime source remains `59c79d6`.
