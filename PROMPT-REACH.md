# Prompt reach in the drawn night — 14 September 2026

**Live at garden.nemi.studio — code release b468000.** Approved on 14 September; production verification completed 15 September. The pre-release findings and carried exceptions below remain the record.

[Warm/cool comparison](shots/lanes/prompt-reach/warm-cool-comparison.png) ·
[Suggestion contact sheet](shots/lanes/prompt-reach/suggestions-reviewed.png) ·
[Corpus overview](shots/lanes/prompt-reach/corpus-overview.png)

## What was wrong

The gardener was returning valid colour changes. The renderer was losing part of them:

- `src/world/time.ts`: retuning changed the sky's FROM register but left its TO register at construction. A settled tend could therefore disagree with reopening the same schema. Install both ends for every revision, including successive revisions.
- `src/world/atmosphere.ts` and `src/render/drawnMood.ts`: the fixed cream paper addition overwhelmed differences between very dark sky registers, and every air register had the same 4.5% maximum wash. Resolve the paper tint from the existing sky hues, and distinguish clear/settled/hazy/misted coverage at 1.5/4.5/24/42%. The default dusk-teal tint offset is exactly zero; its settled coverage remains 4.5%. Other registers intentionally change. Foliage already responded to palette changes and was not replaced.
- `src/world/poles.ts`: `Color.sub` clamps negatives, so a light could gain blue but could not shed its old red/green. Use signed linear-colour deltas. Pole and ground-light endpoints also sampled the previous rendered frame during settlement; derive both endpoints from the resolved gardens so a moved light stays at its destination, even across a direct time jump.

The ink-and-stipple drawing, night clock, palette clamps, terrain and population algorithms remain. No schema/version, codec, entry predicate, gardener prompt/endpoint/rails/corpus, draw-order rules or export producer changes.

## What the rotation now offers

`src/gardenSuggestions.ts` supplies the words and filters fulfilled/capped requests against the current schema and facing. `src/bar.ts` supplies this to the reusable bar as a callback; `src/ui/components/bar.ts` reads it at each rotation and after tending. The reusable UI has no world dependency.

| Suggestion | Observed effect in this audit |
|---|---|
| Let it grow wilder | Denser grass, tufts and growth |
| Colder | Cooler foliage and sky |
| Put the light behind me | Primary light moves behind the actual camera facing |
| More flowers | More ground flowers |
| Take the trees away | Trees and landmark disappear |
| Mistier | A stronger pale wash over distant drawing |
| Just one light | Extra lights disappear; look behind to see the removed secondary light |
| Make the blossom purple | Pink blossom becomes lavender/plum |
| Quieter | Less flower colour and a calmer wash |
| Let it go to seed | Fuller, looser ground growth |

The old “There should be one great tree” only restated the default garden: its live response changed the note, not the picture. “One light, further off” contained an unsupported distance request; the gardener honestly substituted haze. Those are replaced rather than adding schema controls. An intermediate “More trees” response changed the population but not the entry frame; it is not in the final rotation.

The intermediate white-blossom audition exposed another existing limitation: the schema's `white` stop is hue anchors [96,88,104] under the foliage saturation clamp, and the drawn blossom reads yellow-green. It does change pixels, but does not read as white. It remains recorded as a separate colour issue, not advertised as a suggestion and not silently retuned in this lane.

## Evidence and limits

Real requests went to the current garden endpoint, with their answers saved in `shots/lanes/prompt-reach/final-responses/`. The browser audit replays those actual answers at the network boundary, through the product chat bar and tending path. It is not a claim that every LLM response will always be identical.

Final rotation coverage is the nine unchanged suggestions in `complete-ui/` (00,01,02,03,04,05,06,08,09), plus `purple-ui/16`. All ten visibly change the world. Additional cases cover “Make it warmer”, “Make it colder”, repeated warming/cooling and the resting “Plant something” prompt. All requests carry the schema, original seed and numeric camera facing; all output schemas and seeds survive the long share URL exactly. The short-link mint is deliberately unavailable in this audit to exercise the existing long-URL fallback; production short-link storage was not tested or modified.

For image auditions: seed `the-garden-v2`, 1280×800 at DPR1, time 30, fixed first-person position [-238.66,3.055886285932507,313.91], target [-235.81487379209634,3.055886285932507,304.32327705307495], fov46. Before/after hold all three fixed. Spatial requests also include cardinal turns. This is a deterministic audition, not a fresh-seed entry census.

Final checks:

| Check | Result |
|---|---|
| Build, types, paper-stock contrast, key-leak | Pass |
| Unit regressions | 272/272 |
| Rotating-bar browser checks | 6/6 |
| Final rotating suggestions | 10/10 visibly reach the world |
| Drawn-night-1 grades | 11/11; existing targets unchanged |
| Six-fixture strict determinism, t=0/3600 | **328/336**; eight one-pixel, maxΔ1 failures |
| Recorded prose corpus | **222/224**; bluer/kneel redraw and link image each differ by one pixel, maxΔ1 |
| Prior-epoch identity | **22/26**, three one-pixel frame differences plus the derived night sheet |
| Film | Walk during a tend and maximal Orbit—360 both download, decode and restore correctly at 3840×2400 |

The prior candidate had 336/336 determinism and 224/224 corpus before the last CPU light-settlement fix. That earlier green result is retained, but does not replace the final red result. The source/UI change after the final sweep only changes white to purple in the offered vocabulary and its filter; build/unit and that exact product interaction were checked again. No render or gate code changed after the final sweep.

Film produced 299 frames/9.988s and 599 frames/20.211s respectively, at requested VP9/90 Mbps. Both meet the existing frame/duration budget. The recorder reports 6 and 46 late frames; this is not a claim of perfect 30 fps. All source movies and measured traces remain in `final-gates/film/`.

Three misted-tend diagnostic comparisons against a cold target retain three pixels at maxΔ1. Warm/cool and relocated-light targets agree exactly in the latest UI audit. The strict failures, all source pairs, bounds, pixel values, hashes, seed, time and pose are in `final-gates/failures/signatures.json`. No mismatch was retested until agreement, no tolerance or grade was widened, and no cause such as GPU contention or uninitialised state is asserted without classification.

No fresh-seed census, full static print/viewer suite, complete Film duration/recovery matrix or production verification was rerun. Those producers and the entry predicate were not changed; their standing limitations remain. Six-fixture contact sheets at both night endpoints, the recorded-corpus overview, and Walk/Orbit samples were reviewed for the drawn look.

This shader lane expects a new identity for the intentionally different requested sky/air registers. Proposed name: `drawn-night-prompt-reach-v3`. The standing `drawn-night-film-realtime-v3` evidence is preserved and remains the comparison reference; no epoch is re-recorded or declared without the visual judgement required by LAWS §17. At pre-release review this was a local candidate, explicitly not an all-green release. See the production verification below.


Media retention for this lane: remove **1,281 redundant files /6,686,356,667 bytes** after copying and hash-verifying every final failed pair. The sweep runners separately removed **3,115,554,634 bytes** of passing temporary frames after composing contact sheets. Keep the two final Film recordings, compact six-fixture/corpus/suggestion sheets, recorded replies, source/build fingerprints, all logs/reports, selected original diagnostic pairs and all final failed pairs. `media-retention.json` and `media-retention-result.json` are the exact inventory. Prior lanes and epochs are untouched.


## Release authorisation

Calvin approved deployment after this report. Epoch **drawn-night-prompt-reach-v3** is now declared, preserving its predecessor and all carried reds. The single release recording retains the same three one-pixel/maxΔ1 predecessor frame differences; its 1:1 judgement sheets are in `shots/lanes/prompt-reach-release/epoch-judgement/`. This approval does not reclassify any failed check as green.


### 2026-09-15 — Prompt-reach production verification

**b468000** is live at **garden.nemi.studio**. Served **index-T3FO71Bn.js** and **index-SxnyUCqO.css** match the tested build byte-for-byte. The night Open Graph image is still referenced by the HTML and its served bytes match the local asset. Evidence: `shots/lanes/prompt-reach-release/live-complete/report.json`.

Production checks pass **20/20**: fresh night entry, a normal welcome-button click, real **Make it warmer** and **Make it colder** requests, visible fixed-time colour changes, original seed retention, all three static previews, and Share through **https://garden.nemi.studio/g/3etkxa0dcm** into a fresh context with identical complete schema and seed **2a476t446g**. Warm/cool each change 759,699 pixels of the 1280×800 fixed-pose/time view (74.19%, maxΔ38). This is a real-model production interaction, not replayed replies.

The first live attempt timed out while waiting for the welcome button to become stable, before any tend. Its original report is retained in `live/`. The complete run pauses the engine before the welcome screenshot/click, following the existing deterministic UI test procedure; the button is visible and enabled and is clicked normally. No production code changed to make the check pass. This does not classify why the first automation attempt timed out.

A real production **Walk** Film downloads **74,989,846 bytes**, VP9 at 3840×2400, **299 frames /10.063 seconds** (29.71 fps). It passes the existing functional/timing budget and restores camera, clocks, walking and display state. The UI reports **38/300 frames ran long**, so there is no claim of sustained perfect 30 fps. Movie, sample traces and compact frame sheet remain in `live-film/`.

The release preserves all carried strict-redraw/corpus/entry/Still findings. No gate was widened or relabelled green. Epoch **drawn-night-prompt-reach-v3** records the approved picture and does not close those faults. Remove **27 duplicate release images /140,584,120 bytes** only after verifying the immutable epoch copies; retain both welcome-attempt reports, the live colour frames, export viewer, Film and the three epoch judgement sheets. The exact retention manifest is in the release lane.
