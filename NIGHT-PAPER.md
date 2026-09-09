# Paper UI · drawn night · 9 September 2026

The user requests night at entry, a small hour-long drift within night, paper UI,
stronger ground brushwork, distinct entrance crowns and a printed light shape. This is
the next picture identity after `drawn-v3`. No production deployment is part of this lane.

## Standard, written before the look changes

The selected Growth/01 night frame is the exposure anchor. Its dark blue-charcoal paper,
readable sage marks and pink blossom remain the family. Entry is still virtual t=0;
animation is never advanced by a fake 480-second offset. The sky moves monotonically
from the existing night register to a slightly deeper version over 3,600 seconds.
Light, stars and motes begin in their full-night condition. Wind and petals retain time.
Sky register edits still tend through the existing mechanism; no schema fields are added.

The historical dusk grades (mid-tones ≥30%, p50 ≥55, p99−p50 ≥120; night's conditional
spread ≥160) remain reported unchanged. They describe an atmospheric scene with a broad
luminous pole. A small flat printed light cannot occupy the same bright percentile without
being enlarged or given a halo. Those are the wrong remedies for this brief.

The new **drawn-night-1** standard therefore separates page exposure from local drawing
legibility. It is a new standard, not a new set of thresholds inside the historical gate:

- All captured frames: clipped blacks remain <0.5%. Schema clamp and exact repeatability
  remain unchanged. Historical exposure grades are still reported for every frame.
- Fixed authored entry and pole-wide at t=0 and t=3600: median remains ≥55, with at least
  30% mid-tones. Night should retain the chosen readable colour level, not become black.
- Fixed authored under-canopy crop (x 8%, y 10%, width 50%, height 60%): p90−p10 ≥24
  display levels. This measures separation between drawn marks and their mass instead of
  asking an off-screen pole to supply contrast. Saturation p95 ≤0.55 protects muted greens.
- Fixed authored valley-floor lower third: p90−p10 ≥16 display levels, so ground passages
  remain perceptible away from the light. These crop thresholds require visible tonal
  separation, but do not substitute for inspecting the entry and moving walk.
- The same sky register at both hour endpoints must differ, without time changing terrain,
  population, seeds, camera or share data. Changes during the first hour must be monotone
  in sky luminance. No claim of the old measured dusk pacing is carried into the night.

The crop standards apply to those named poses, not arbitrary sky-only or empty gardens.
The six-fixture full sweep and recorded corpus remain adversarial eye checks. Any failure
is reported; values above are not adjusted after seeing the candidate's results.

## Census and time fixtures

The entry predicate, 66% landmark visibility threshold and 33% foreground-width ceiling
stay fixed. Baseline: 200 fresh distinct visits, **1/200 fails**, minimum visible 62%,
maximum foreground 28%. The failing seed is retained in `night-paper-baseline/census-before.json`;
the obstruction is terrain. This predates the look work. Re-test the same cohort after the
crown changes as well as 200 new visits. Inspect the worst entry frames in the new light;
the geometric census alone does not measure ink contrast.

Baseline corpus: **224/224**, retained at `garden-corpus-DTlVwv` in the OS temporary
directory; the baseline log is copied into this lane. Existing 0/480 and 0/780 fixture
times remain historical elapsed-time samples. Add explicit 0/3600 endpoint acceptance
without relabelling those old captures. New epoch metadata must record endpoint times;
historical epochs must not inherit a new duration from today's config.

## Scope

Keep schema, codec, share URLs, gardener, terrain, seed selection, entry predicate and
export producers unchanged. Entrance crown habit and leaf coverage are the one authorised
geometry refinement: same planted centres, same tree slots and same random draw arity.
The CPU armature remains shared by rendering, queries, shadows and Plate.
Paper surfaces, text, ink borders, focus and reveal timing are central tokens. No blur,
glow or cast shadow. The reveal respects reduced motion and never changes exported bytes.

## Acceptance record

Implemented locally in `codex/v3-drawn-world`; **not accepted for production**. Epoch
`drawn-night-paper-v3` is declared beside `drawn-v3`, with explicit elapsed times 0 and
3600. The directory names `dusk`/`night` remain legacy evidence labels; their times are in
the new manifest. Historical epochs and fixture manifests are unchanged.

Evidence is append-only under `shots/lanes/night-paper-baseline/`, `night-paper-look/`,
`night-paper-final/`, `night-paper-identity/` and `night-paper-identity-check/`.
The local visual review is `shots/lanes/night-paper-final/review.html`.

| Check | Final result |
|---|---|
| Build, types, key-leak | Pass |
| Unit | 248/248 |
| Product / exports | 63/63 |
| Drawing-machine viewer | 15/15 |
| Paper UI, contrast, motion preferences | 9/9; no page errors |
| `gardens.mjs` recorded grade/balance corpus | 224/224, baseline and final |
| Schema field reach / tending | 20/20 |
| New `drawn-night-1` grade | 11/11 across 334 full-sweep frames and named crops |
| Six historical-time determinism fixtures | 335/336 initially; authored isolated repeat 56/56 |
| Six supplemental 0/3600 determinism fixtures | 335/336 initially; maximal isolated repeat **54/56 — fails** |
| Same 200 baseline seeds, unchanged entry thresholds | **199/200 — fails**, same terrain obstruction as baseline |
| 200 new live visits, 200 distinct seeds | 200/200 |
| New epoch identity | 26/26: 24 rim frames and both sheets byte-identical at tolerance 0 |
| Film | All seven recordings and decodes functional; all offered durations exercised; cadence warnings below |

The new identity result measures the authored fixture only. It does not supersede the
maximal-fixture failure or turn the full determinism suite green. Previous v3's recorded
failures also remain historical facts.

### Eye and exposure

The agent inspected the fixed entry, under-canopy, all 24 six-fixture contact sheets,
seven Film start/middle/end sequences, actual paper surfaces, the two worst census entries,
and three predecessor triptychs including 1:1 crops. The supplied Growth/01–02 images remain
the shade/colour anchor. The entry has readable sage marks against charcoal-blue night,
a pink accent, broader light ground passages and differing entrance crown habits.
The near-white UI uses the same paper stock as Plate. The 720ms export fade introduces
the stock before the decoded marks settle; reduced motion reaches both panel and backdrop.

An aesthetic limit remains visible: the ground's broken wash becomes a fairly regular,
camouflage-like pattern in high overhead views. It reads more naturally as passages from
walking height. This candidate is ready for human visual judgement, not a claim of final
approval by Calvin.

Authored entry: mid-tone mass **62.91% → 60.30%**, median **67 → 68** at 0/3600;
pole-wide **60.30% → 57.17%**, median **66 → 66**. All 334 frames have 0% clipped blacks.
Under-canopy mark/wash range is 64 against ≥24; foliage p95 saturation is 0.451 against
≤0.55. Ground range is 60 against ≥16. Each local value holds at both endpoints.

The old numbers were also applied unchanged: 17/334 frames miss the old mid-tone target,
none miss the old median or black targets, and 320/334 miss spread ≥120. Of 167 hour-end
frames, 166 have spread below 160. These are reported historical diagnostics, not silently
passed old exposure checks. `gardens.mjs`'s 224 grade/balance checks are a separate corpus
gate and pass; that result is not a substitute for these image measurements.

### Census and determinism findings

Seed `7o5h5f2g6q` retains **62.07% landmark visibility**, below 66%, with 37.93% blocked
by ground and none by crowns. Its largest foreground crown changes from 21.99% to 23.50%
of frame width, still below 33%. No paired or fresh visit breaches the foreground-width
limit. The new live cohort's minimum visibility is 72.41%. The terrain, seed-redraw
predicate and thresholds were not changed to remove this failure.

The first final census attempts were interrupted by `ERR_NETWORK_CHANGED` and a browser
ready timeout; neither wrote a completed census. The completed reruns are labelled
`paired-complete` and `fresh-complete`. They are not retries of a measured red result.

The historical authored mismatch was one pixel at t=480 and cleared in its one isolated
repeat. The hour maximal run initially differed by one level at one pixel; its isolated
repeat then failed at grove-walk (1 pixel, maxΔ1) and under-canopy at t=3600 (**30 pixels,
maxΔ24**). This is **unclassified and unresolved** under LAWS §14, not an allowed rounding
tolerance. The affected canopy bounds are (440,869)–(793,915) in a 2560×1600 frame.
Originals, difference image and 1:1 crops are retained in
`night-paper-final/determinism-failure/`. No diagnosis or speculative shader fix is claimed.
Both the census and full determinism gate therefore remain release blockers.

### Film headroom

All seven cases record rather than decline, restore the previous garden state and hold
the tending transition during capture. Decoded frames stay within the existing recorder
gate, but that does not mean every case sustains a perfect 30fps.

| Recording | Decoded frames | Duration | Effective fps | Render frames reported late |
|---|---:|---:|---:|---:|
| Authored walk 10s | 300 | 10.02s | 29.9 | 1/300 |
| Authored orbit 20s | 600 | 20.50s | 29.3 | 12/600 |
| Authored grand-tree 30s | 900 | 30.02s | 30.0 | 8/900 |
| Maximal walk 30s | 900 | 30.00s | 30.0 | 0/900 |
| Maximal orbit 30s | 899 | 31.09s | 28.9 | 94/900 |
| Maximal grand-tree 30s | 899 | 31.43s | 28.6 | 239/900 |
| Tending walk 10s | 299 | 10.15s | 29.4 | 54/300 |

This is one machine, hardware adapter `apple / metal-3`, headless Chromium. It demonstrates
working offered exports, not universal recording headroom. No producer was altered.

### Changed seams

- `src/ui/tokens.css` owns the paper ramp, ink, hairlines, focus and reveal duration;
  bar/menu/panel/select/toast/artwork/export CSS consumes it. `index.html` notes now use tokens.
- `src/world/time.ts` and `config.ts` own night entry and the bounded hour drift. `T_SETTLE`
  remains 480 for historical and existing producer paths; virtual elapsed time starts at zero.
- `paintedPlanting.ts`, `paintedRecipe.ts` and `flora.ts` carry two entrance crown habits
  and different leaf footprints through the shared tree records, retaining slots and draws.
- `src/render/drawnGarden.ts` resolves broader flat ground washes; `poles.ts` supplies a
  slightly irregular, textured printed light; `atmosphere.ts` prevents it being stamped
  again through foreground haze.
- `tools/night-grades.mjs` and `night-ui.mjs` record the new standards. Verify/identity/epoch
  tools accept explicit endpoint times; existing assertions and tolerance remain unchanged.

The source-contract comparison covers 160 protected baseline files: 148 unchanged, 12
explicit authorised seams, zero unexpected changes. Schema, codec, share routes, terrain,
random generator, gardener prompt/endpoint/corpus and every export producer remain unchanged.

### Corrections during acceptance

The first open-crown habit suppressed its hanging lobes too strongly; the existing
product check caught it. The corrected rule applies the broad-shelf change only to
already horizontal lobes and keeps the narrow hanging ones. Pendant crowns also keep
some horizontal shelves. The leaf footprint travels in a per-tree array alongside the
existing presence data, read by both near and far crown writers. The historical CPU
row layout, tree/mark slots, draw counts and GardenSchema remain unchanged.

The initial acceptance attempt is retained under `night-paper-acceptance`, and the
corrected candidate is measured under `night-paper-final`. The former found more than
only single-byte variance: maximal under-canopy at t=780 differed at 104 pixels, maxΔ14,
within a small foliage crop. The isolated corrected-candidate check passed 4/4, so this
is not a claimed diagnosis or fix. No speculative shader workaround was kept.

The new UI probe initially booted without product UI, then attempted Escape on the
intentionally non-dismissible welcome, then inherited the capture harness's reduced-motion
preference. Those are probe errors, corrected to use a real visit, Go in, and both motion
preferences explicitly. A real improvement found during that check: reduced motion now
also reaches the dialog backdrop, not only the dialog element.

## 9 September · authorised production successor

The user now explicitly authorises deployment carrying the accepted terrain census
limitation and the unclassified determinism fault. See the dated release decision in
BASELINE-V2 and DECISIONS, which supersedes this document's earlier hold without rewriting
its results. A single classification matrix stopped after 22 minutes; no cause or fix
is claimed, and no predicate or gate was widened.

The later paper-stocks request explicitly extends export scope: the five named pairs now
apply to Still, Plate and Field. See PAPER-STOCKS.md for the changed producer seams, all
stock checks and the additional tiny raster-repeat observations. Earlier statements that
export producers were untouched describe the preceding paper/night candidate only.

The Open Graph image is now a genuine `drawn-night-paper-v3` entry capture, with updated
alt text and a versioned absolute image URL. A fresh launch bundle of entry, under-canopy
and walking-view captures is retained under `night-paper-release/launch/`. Historical
references and old evidence remain historical; they are not substituted or overwritten.
The only tracked launch raster in this repository was `public/og.jpg` (favicon excluded).
External case-study documents/images have not been located or replaced.

The actual offered twenty-second **Orbit — here** was recorded through the compiled
viewer and decoded: 600 frames, 20.42s, 29.4fps, 12/600 render frames late; state restored.
Its start/middle/end frames make the ground's regular pattern plainly visible. The existing
camera is six metres above local terrain (`src/export/film.ts`, ORBIT_EYE), not an extreme
aerial shot. **Recommendation: break the wash into larger, varied, irregular areas with
quiet gaps.** Lowering the camera would reduce the evidence of the pattern while limiting
the shot, and the world should support this view. Neither wash nor camera was changed
silently; the recommendation is a separate visual refinement. The recording and judged
frames are in `night-paper-release/orbit/`.
