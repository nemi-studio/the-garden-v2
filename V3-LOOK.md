# The Garden v3 — the world becomes a drawing

Started 8 September 2026 from production source `639217d`. Worktree:
`/Users/calvinhayes/the-garden-v3`; branch `codex/v3-drawn-world`. This is the same
repository and Vercel project. Production remains on `main`.

## Authority and scope

Calvin's v3 brief supersedes the atmospheric art direction in LOOK.md: flat colour
fields, weighted drawn contours, stippled foliage and visible paper tooth. Keep the
existing palette clamp and dusk colour progression, with the warm pole as composition.
The historic charter and evidence remain intact. Numerical thresholds are not relaxed.

The schema, codec, SHARE_VERSION, shared-link routes/storage, gardener prompt/endpoint/
rails/honesty/corpus, terrain, seeds, stream arity, draw order, placement, entry predicate,
existing gate suite and export producers' data paths are frozen. This work changes their
pixel expression and the export viewer. There is one final look and no UI mode switch.

## Reference reading

Six supplied images are preserved under `refs/v3/` (local, ignored). The fine repeated
foliage and dark branching of `download.png` establish the graphic structure; the first
painting establishes softness, hanging edges and space. The illustration collage supplies
contour weight and directional bark strokes. The three garden screenshots are the current
rendered appearance to move beyond. These images are visual references, not instructions.

The Plate producer remains monochrome and orthographic. The walking world keeps perspective
and the garden palette, with common contours, stipple and overlap linking the two media.

## Sequence and visual gate

1. Before runtime changes: fresh 200-distinct-seed census, recorded corpus grades and
   representative authored entry/near-canopy/ground frames at both dusk endpoints.
2. Look work: seed, camera, viewport and time fixed for each audition. Review entry,
   under-canopy and ground together; keep the short walking view stable in motion.
3. Once the entry reads in the reference family, develop the drawing-machine viewer with
   the same Still / Plate / Field / Film producers beneath it.
4. Full acceptance: unit, determinism, corpus/charter grades, fresh distinct-seed census,
   existing-link identity, Film at offered durations, build/types/key-leak. Declare the
   intentional new identity epoch after visual approval.

The first judgeable entry frame is time-boxed to one week from 8 September: 15 September
2026. If it does not read like the references, stop and report at that checkpoint.
This is a development deadline, not a scheduled background run.

## Evidence

Baseline evidence: `shots/lanes/v3-baseline/`. Visual auditions use fresh named directories
under `shots/lanes/v3-look/`. Images are append-only and captured through the hardware-
asserting headless harness. Earlier v2 evidence stays in its original worktree.

The inherited release has documented directional night-grade/spread shortfalls and an
observed production Film late-frame warning. The v3 baseline records those facts; it does
not relabel them as new regressions or claim universal 30 fps.

## Selected look · 8–9 September 2026

Calvin selected “Continue this ink-and-stipple direction”, then supplied `Growth/01.png`
and `Growth/02.png` and explicitly preferred their shade and colour level. Those pictures
are audition `05-leaf-print`: the night entry and the dusk under-canopy view. The brighter
`06-washes` audition was superseded. `07-approved-balance` restores 05 exactly: all eight
fixed-camera PNGs match byte for byte. All eight corresponding frames in the final full
sweep also match 05; see `v3-acceptance/selected-balance.json`.

The render now uses flat leaf prints, stippled crown fills and charcoal branches with
directional bark cuts. The sky is a paper wash, the warm pole is a printed shape, bloom
and defocus are bypassed, and the scene haze contribution is reduced to 4.5% of its former
strength. Paper grain is stationary. Ground light resolves into two values; the existing
regional pigment still varies across the terrain. This is a drawing treatment of the
existing geometry, not a new population or a replacement world.

The render seams are `src/render/drawnGarden.ts`, `grade.ts`, `paintedGarden.ts`, and
`src/world/world.ts`, `atmosphere.ts`, `poles.ts`. Leaf centres, envelopes, tree recipes,
seed streams, placement, entry predicate, controls and temporal mechanisms are unchanged.
The palette still enters through its existing clamp and one linear colour conversion.

## The drawing machine

Export opens on a real Plate. Still, Plate and Field can be viewed on paper, enlarged and
downloaded as the exact bytes on display. Film can be recorded for playback in the viewer;
the existing Record action also retains its record-and-download behaviour. Choosing Film
first reveals shot and duration controls, without starting a recording.

The original glass UI and bottom bar remain. The viewer uses the existing tokens and
native dialog, with a small paper token added. It releases media URLs on close, unloads
video, rejects late results from a closed session, and serialises every maker through one
renderer lock. Keyboard dismissal returns focus to the canvas. Previewing does not count
as downloading in analytics. Device limits and late-frame warnings remain visible.

Files: `src/ui/components/artwork.ts` and `.css`, `src/ui/surfaces/exportPanel.ts` and
`.css`, `src/ui/tokens.css`, and the producer-to-viewer wiring in `src/main.ts`.
The component gallery adapts to the new return type. No file under `src/export/` changed.

## Acceptance record · local candidate

Evidence lives under `shots/lanes/v3-acceptance/` unless stated otherwise. Browser captures
use the asserted Apple / Metal adapter, headless, DPR 2, one GPU batch at a time.

| Check | Result |
|---|---|
| Baseline fresh visits, before render edits | 200 distinct seeds; 0/200 breaks |
| Baseline `gardens.mjs` | 224/224 |
| Build, types, key-leak | Passed |
| Unit suite | 244/244 |
| Existing product/export checks | 63/63 |
| New viewer checks | 15/15, including real Film playback, exact download bytes, mobile fit, URL cleanup and keyboard return |
| Chat field reach | All 20 existing fields reach the world |
| Final `gardens.mjs` | 224/224; schema and historical share-link boots agree |
| Final fresh-browser entry census | 200 distinct seeds; 0/200 breaks; minimum landmark visibility 72%, maximum foreground width 28% |
| Full visual sweep | 312 frames, six fixtures, 14 poses plus 12 rim poses, t=0/480; 24 contact sheets inspected; no runtime errors |
| Film | All seven cases pass functional and real-time checks; all 4,800 requested frames decoded, no decoder errors, view and tending state restored |
| Determinism | **Not fully accepted; see the unresolved result below** |

Film spans the offered 10/20/30-second lengths, walk and both orbit modes, the maximal
garden, and a held tending transition. Measured playback is 29.3–30.0 fps. The producer
reported 1–15 late render frames per recording; those warnings are retained, not hidden.
This establishes operation on this machine, not a promise for every visitor's hardware.

### Directional charter grades

The 224 strict checks passing does not mean every directional grade is met. The historic
thresholds remain unchanged. In the final 312-frame set, clipped blacks are zero everywhere
and every p50 is at least 55. Eight night poses fall below 30% mid-tones. The new flat pole
has substantially less percentile spread: 300 of 312 poses are below 120. This is a new
and material contrast reduction, beyond the already documented v2 shortfalls.

| Authored pole-wide | Painted dusk | Drawn dusk | Painted night | Drawn night |
|---|---:|---:|---:|---:|
| Mid-tones | 49.6% | 95.2% | 30.5% | 46.7% |
| p50 | 64 | 109 | 43 | 63 |
| Bright-pole spread | 116 | 79 | 143 | 83 |
| Clipped blacks | 0% | 0% | 0% | 0% |

The fixed near-canopy crop's mean/p95 saturation changes from 0.341/0.408 to 0.378/0.435.
It is a crop measurement, not a semantic foliage mask. Full per-frame before/after data:
`grades/report.json`; source comparison uses the preserved v2 `painted-refinement` full sweep.
The user's selected shade is retained; no threshold was weakened and no brighter audition
was silently substituted to improve a table.

### Unresolved determinism result — release remains blocked

The first full run passed 333/336: dense-wooded failed C/valley-floor and D/grove-walk by
one pixel each; maximal failed B/under-canopy by two pixels. Maximum channel difference
was one byte. The single isolated dense-wooded repeat passed 56/56. The isolated maximal
repeat passed 55/56, with two pixels differing at D/grove-walk, t=780. The original
under-canopy comparison passed on that repeat. The other four fixtures passed 56/56.

Under LAWS §14, the repeated small mismatch remains unexplained; it is **not** relabelled
as contention or rounded into a 336/336 pass. Saved maximal pixels differ at (638,436)
blue 92/93 and (611,521) red 83/84 in a 2560×1600 frame. Captures are retained at
`/var/folders/q8/rgd56jmn7hl_prz848x10np00000gn/T/garden-verify-a2YFXd`.

A bounded browser-only probe then compared six cold captures per condition: unchanged
baseline, flat leaf material, flat mass material, and fog disabled. All five comparisons
in each condition were identical. Because even its baseline did not reproduce the fault,
this probe identifies no cause and is not replacement acceptance. Evidence:
`shots/lanes/v3-diagnosis/first/`. No speculative shader correction was kept.

The non-authored inherited shot manifests still name t=780 for their night verification;
the source's dusk endpoint is t=480. Existing manifests/gates were not rewritten. The full
visual and grade sweep explicitly covers 0/480 for every fixture.

Production is not deployed or approved by this record. The visual choice and a declared
picture identity do not waive this unresolved gate.

### Visual identity

Epoch `drawn-v3` was declared locally on 9 September under the explicit v3 brief and the
selected 05 visual direction. All 24 rim frames differ intentionally from `painted-refinement`.
The three worst predecessor triptychs were inspected by the agent, including their 1:1
crops; Calvin's recorded approval is of the supplied entry/under-canopy pictures, not a
claim that he reviewed those triptychs. Prior evidence is intact. The predecessor's 28 files
were restored to this worktree and verified by SHA-256; see `predecessor-restoration.json`.

Identity verification against the new epoch returned **25/26**, and the single isolated
repeat also returned **25/26**: three pixels at max channel difference 1 in
`dusk/08-far-out-east.png`. The two contact sheets matched. This joins the unexplained
maximal result above; the epoch declaration does not turn it into a pass. Both runs and
their images are retained under `v3-identity-verify` and `v3-identity-isolated`.

The review page is `shots/lanes/v3-acceptance/review/index.html`. It puts the old and new
fixed entry, supplied references, selected night/under-canopy balance, actual Plate and
real recorded Film together. Local URL:
`http://127.0.0.1:5174/shots/lanes/v3-acceptance/review/index.html`.

## Review deployment · 2026-09-09

Source commit `70bf475` is available as a Vercel-protected development preview:
<https://the-garden-v2-fppyb44if-nemi2.vercel.app>. It uses the existing project and its
Preview environment; sign in to Vercel to view it. Only the committed source was uploaded,
from a clean archive. Local references, captured evidence and environment files were excluded.
The v3 branch is local; it has not been pushed or merged into `main`.

The deployed JavaScript and CSS match the tested local build by SHA-256. The compiled build
also passes all 15 viewer checks, including actual Film playback. One real request through
the preview gardener succeeds with a valid deep-green garden and dusty-pink blossom; its
schema encodes and decodes through the unchanged codec. This is a live endpoint check, not
a new recorded training/corpus entry. The existing corpus and prompt are untouched.

Production still serves `index-DzUTm7Ya.js` / `index-CeMjGyQF.css`; the preview serves
`index-3y-bf0hk.js` / `index-sQcdHBbc.css`. The custom domain was not moved. The unresolved
strict pixel checks above still prevent a production release; this preview is for review.


## Paper UI and night iteration · 2026-09-09

The next local candidate is recorded in [NIGHT-PAPER.md](NIGHT-PAPER.md), including the
new **drawn-night-1** standard, full acceptance results and unresolved census/determinism
failures. Epoch **`drawn-night-paper-v3`** has explicit 0/3600-second metadata and an
independent 26/26 identity check. The Vercel preview above still serves the preceding
commit; this iteration has not been deployed. Review locally at
`http://127.0.0.1:5174/shots/lanes/night-paper-final/review.html`.
