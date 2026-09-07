# Painterly depth — local auditions, 2026-09-06–07

For the later integrated painted garden and the screenshot-led restoration of hanging
leaves, balanced trees, entrance blossom and meadow motion, see
[PAINTED-GARDEN.md](PAINTED-GARDEN.md#screenshot-feedback-revision-2026-09-07).
The auditions below remain their own historical record.

Neither experiment is selected for shipping. Both default off; the schema, codec,
palette, renderer framework and deployment configuration are unchanged. The branch is
`codex/painterly-depth-experiments`. No epoch is declared by this review.

## Walk the same garden

Start the local Vite server with `npm run dev`. These URLs name the same fixture and seed;
each reload starts its eight-minute dusk. Click into the garden to walk, WASD to move,
Shift to move faster, Escape to release the pointer. Comparing different walking paths or
elapsed times is useful experience, but is not the matched A/B that the screenshots provide.

- [Control](http://127.0.0.1:5173/?fixture=authored&seed=the-garden-v2)
- [Grouped crowns](http://127.0.0.1:5173/?fixture=authored&seed=the-garden-v2&crownGrouping=branch)
- [Near-depth separation](http://127.0.0.1:5173/?fixture=authored&seed=the-garden-v2&depthSeparation=near)

For ordinary trees overhead, use `fixture=sparse-meadow` in the same URLs. The authored
fixture's `under-canopy` capture looks into the grand tree, which the crown audition does
not change. The two switches may be combined for exploration, but the review evaluates
them separately; no claim is made about the combination.

## What changes

**Crowns — `crownGrouping=branch`.** In `treeArmature`, the existing satellite lobes are
grouped around the leader and branch tips instead of each taking an independent bearing.
The original five per-lobe draws are consumed in the same order, even for unused slots.
No new stream, capacity or schema field is introduced. Branches, palette and dab recipe
are held fixed. The grand tree and historical crown modes are untouched.

The changed centres remain CPU data: they feed the tree table, realised envelope,
shadow lobes and export harvest. This does not add a GPU-only silhouette. Existing
differences between render and shadow/export approximations are not redesigned here.

The realised envelope changes, so this is not a population-identity claim. The existing
coverage allocator makes its normal decisions from the new shape. Across the canopy
instrument's five authored stations:

| Measurement | Control | Grouped crowns |
|---|---:|---:|
| Distinct trees | 215 | 219 |
| Median realised coverage | 1.55 | 1.62 |
| Trees below the 1.45 floor | 0 | 0 |
| Minimum neighbour distance | 3.9 m | 3.9 m |
| Entry canopy query coverage | 38% | 41% |
| Corridor canopy query coverage | 28% | 29% |
| Closest tree to grand tree | 19.3 m | 19.3 m |

Canopy query coverage is an envelope measurement, not a pixel measurement of internal gaps.
The measurements are in `shots/lanes/painterly-depth/canopy-{baseline,crowns}.json`.

**Depth — `depthSeparation=near`.** The foreground defocus mix falls from 0.16 to 0.04.
The near/far distances (26/190 m), maximum mix (0.72), blur sigma, palette and atmosphere
remain unchanged. Because the mix interpolates from that floor, the reduction also fades
through the transition region; at and beyond the far threshold it is unchanged. Bloom
reads the defocused frame as before, so tiny highlight-edge changes are expected too.

This is a deliberately modest change. Judge it at viewing size and 1:1; a small contact
sheet largely averages the difference away. Less blur can expose the angular primitive
and crawling edges, which still need a human walking judgement.

## Evidence and reproduction

[Crown comparison, control on the left](shots/lanes/painterly-depth/crown-comparison.png)
and [depth comparison, control on the left](shots/lanes/painterly-depth/depth-comparison.png)
are crops at 1:1. The [full grove comparison](shots/lanes/painterly-depth/ab/first-pass/first-pass-grove-walk.png)
shows control, crowns and depth from left to right.

Captures use the existing headless hardware-adapter guard, DPR 2, live grain, the same
seed and fixed virtual times. No sealed evidence is overwritten.

- `shots/lanes/painterly-depth/ab/control/`: four control frames captured before the
  renderer edits.
- `shots/lanes/painterly-depth/ab/first-pass/`: scoped three-way A/B and the source of
  the crown and depth close crops in the parent lane directory.
- `shots/lanes/painterly-depth-review/ab/<fixture>/`: full six-fixture comparison,
  fourteen poses at dusk and night, separate baseline/crowns/depth directories and
  per-pose comparison sheets. `stats.json` records measured tone values.
- `shots/lanes/painterly-depth-review/ab/midpoint/`: the four authored review poses
  at 240 s, all three variants (12 frames).
- `shots/lanes/painterly-depth-rims-final-<variant>-<fixture>/`: all twelve adversarial
  poses for both experiments, all six fixtures, at 0/480 s (288 frames, 24 sheets).
  The authored crown dusk sheet was inspected; no new terminating edge was apparent
  there. The complete set is available for human review; this is not a blanket
  human-approved no-rim verdict over every frame.

For a scoped re-run, use a NEW name rather than overwriting this review:

```sh
node tools/ab.mjs --lane painterly-depth-followup --name authored \
  --poses grove-walk,under-canopy,ground-detail,pole-wide --t 0,240,480 \
  --variants 'baseline:,crowns:crownGrouping=branch,depth:depthSeparation=near'
```

`--fixture <id>` selects another fixture; `--poses all` selects its entire existing
manifest. Manifests are held fixed across variants so the camera itself does not change.

## Tooling findings

The A/B CLI imported the evidence guard but still parsed arguments permissively and
discarded `--lane`/`--out`. The first invocation printed the scratch destination and failed
before capturing because localhost was sandboxed. The CLI now uses `strictArgs`, consumes
destination options before booting, and supports fixture selection and `--poses all`.
Unknown flags fail. The shared boot guard checks that both new switches were actually
accepted by the engine, rather than trusting the caption's query string.

The rim CLI also needed `--look` wired through before it could audit these variants;
it now uses strict arguments and forwards the look to the existing boot path.
Its first audit captured the twelve frames but correctly refused the contact sheet:
the old sheet path was a sibling of the pinned destination. The sheet now stays inside
the same directory as its frames. The guard is unchanged; the retry uses a new lane path.

The other five fixtures' existing shot manifests still name 780 s as night, while the
authored manifest names 480 s. The comparison captures explicitly use 0/480 s for all
six. The unmodified determinism gate reads each manifest's own times, so its non-authored
night checks are at 780 s, after the dusk has settled (motes and grain still depend on the
absolute virtual time). No manifest is silently rewritten to conceal this distinction.

## Visual reading

**User judgement, 2026-09-07:** both differences are too minimal for the desired visual
impact. The larger concern is that some views look primitive and basic. Neither audition
is selected for adoption. Retain the captures and runnable switches as evidence of what
did not address that concern; further work should address the visible mark vocabulary and
its organisation, rather than treating this as a request for smaller blur adjustments.

Across the full 504-frame comparison, the largest absolute midtone-mass difference
from the matched control is 1.1 percentage points for crowns and 0.2 for depth; every
capture reports 0% clipped black. This bounds the change in overall value structure;
it does not measure whether a crown is attractive or a moving edge is stable.

The crown variant produces more connected, asymmetric passages in the ordinary crowns.
It is a modest regrouping, not a new branch grammar, and its effect varies by tree.
The sparse-meadow overhead frame demonstrates it more clearly than the authored
overhead frame, which looks into the unchanged grand tree. I would not yet call it a
decisive improvement in negative space across the world.

The depth variant is intentionally hard to distinguish in a reduced contact sheet.
Nearby blade and branch edges have more authority at 1:1, but the angular primitive is
also more exposed. Neither test adds painterly surface variation; that remains a
separate decision. A human walk is still needed before selecting either default.

## Shipping boundary

Validation:

| Check | Result |
|---|---|
| `npm run build` (typecheck, Vite, key-leak gate) | PASS |
| `npm test` | 233/233 PASS |
| Default `identity.mjs`, epoch `flowers` | 26/26 byte-identical at tolerance 0 |
| Crown determinism, all six fixtures | 328/336; sparse-meadow has 8 failures |
| Depth determinism, all six fixtures | 329/336; sparse-meadow has 7 failures |
| Unmodified sparse-meadow control | 48/56; also fails |
| Comparison captures | 504 full-set + 12 midpoint frames completed |
| Adversarial rim captures | 288 frames / 24 sheets completed |
| Tool argument/destination checks | Unknown flags rejected; lane and rim sheet outputs verified |

All five other fixtures pass 56/56 independently for each variant. In sparse-meadow,
the control itself differs by 6,552 pixels at max delta 38 in the grove-walk path and
step checks; the crown variant differs by 6,599 at the same maximum. The shared
failure pattern predates enabling either audition. Additional small differences vary
between runs; they are not waived as harmless. The full determinism gate remains RED.
This review does not repair or certify the existing sparse-meadow renderer fault.

The performance profiler has not been run; no frame-cost or headroom claim is made.
No production push is proposed. The gate logs are retained with the local lane evidence.

This is local review work. Push only by explicit instruction, staging paths individually.
`main` remains the GitHub-to-Vercel production trigger. Selecting a variant requires human
visual judgement and a deliberate default change; a changed default picture requires the
existing epoch judgement/declaration process. These switches are not new saved garden
semantics or production quality tiers.

## Follow-on: the painted vision on the full engine

The approved painted study now has an opt-in integration at `?vision=painted`. See
[PAINTED-GARDEN.md](PAINTED-GARDEN.md) for implementation references, original UI and
walk-only pause, chat/export coverage, evidence and the remaining shipping boundary.
The study at `/prototype/painted/` and both auditions above remain available.
