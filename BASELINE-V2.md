# BASELINE-V2 — FORM II · CLOSE-OUT, measured

**THIS LANE IS CLOSED, AND IT IS CLOSED CARRYING A RED GATE.** The full sweep is run, the epoch
`form2` is declared, and `tools/verify.mjs --fixture sparse-meadow` is **still red at 15/56** —
recorded as a documented open fault rather than hidden, and with no threshold anywhere widened to
make it pass. **A carried red beats a widened gate.** §7.4 is the fault's full signature, §7.6 is
the epoch, and §9 is what a walker should know.

Five of six fixtures are 56/56. The determinism failure that WAS found is fixed (§7.1–§7.2).

---

## THE STATE BEFORE THE CLOSE, 2026-08-10 — kept because §7 was written against it

**THIS LANE IS NOT CLOSED, AND ONE FIXTURE IS WHY.** `verify.mjs` now runs on all six and
**five are 56/56**. The determinism failure §7 was written to declare is FOUND AND FIXED: the
tiled trunk cloud was casting through a path whose instance data this engine cannot reach, and
the limbs now cast through a proxy it owns (`LimbShadow`). `maximal` and `dense-wooded` went
green with it and the picture did not move — the shadow's reach and depth are within a tenth of
a percent of what they were.

`sparse-meadow` remains red at **15/56**, and it is a DIFFERENT and much smaller fault: it
survives `?shadows=0`, it is 0.17% of the frame at meanΔ 1.3, and it lives on the horizon line.
§7.4 is what it is and what has been ruled out. Until it is green the epoch
([LAWS §17](LAWS.md)) stays undeclared, because an epoch declares that the shipped picture is
the picture and on one fixture it still depends on where the camera has been.

Everything in §1–§6 below is the state as of 2026-08-09 and stands. §7 and §8 are 2026-08-10.

---

## THE ORIGINAL HEADER, 2026-08-09

**THIS LANE IS NOT CLOSED.** Everything below is measured and gated, and the two things
[LAWS §17](LAWS.md) and [LAWS §18](LAWS.md) require to close a lane that changes the picture —
the unscoped lane-end sweep across all six fixtures at both endpoints, and the epoch judged by a
person and then declared — have **not been run**. §6 is the list, and until it is empty this file
records a state, not a finish.

The lane was opened on the form lane's walk verdict: the finer marks work, and three things do
not. What follows is what each of them turned out to be.

Captured **2026-08-09**, Apple silicon, headless Chromium on a real GPU, WebGPU backend, seed
`"the-garden-v2"`, ultra only. Reproduce:

```bash
npm test
node tools/v1form.mjs --grand                       # v1's LANDMARK, measured — the §4 correction
node tools/form.mjs --lane form2 --poses
node tools/form.mjs --lane form2 --shots --label after
node tools/form.mjs --lane form2 --shots --look crown=form --label before
node tools/form.mjs --lane form2 --measure --label after
node tools/form.mjs --lane form2 --sheet            # THE REVIEW
node tools/ab.mjs --name bark --lane form2 --poses grove-walk,under-canopy \
  --variants "off:,subtle:paint=bark:subtle,mid:paint=bark:mid,strong:paint=bark:strong"
node tools/verify.mjs
node tools/profile.mjs --shot grove-walk --frames 600
```

---

## 0 · Every gate that has been run

| gate | what it asserts | result |
|---|---|---|
| `npm test` | schema, validator, floor, share codec, prompt, endpoint, patch and tend corpus | **135/135** |
| `tools/verify.mjs` | §2's four determinism checks × fourteen poses, authored fixture | **56/56** |
| `tools/transition.mjs --verify` | byte-identity at a pinned τ **mid-transition**, on the new geometry | **4/4** |
| `tools/gardens.mjs` | thirteen prose gardens: cold boot, link-identity, blacks placed | **91/91** |
| `tools/floor.mjs` | thirteen prose gardens plant a garden, in live marks | **13/13** |
| `tools/reach.mjs` | every schema field reaches the picture | **19/19** |
| `tools/profile.mjs` walking | frame cost in the grove at DPR 2, two interleaved runs | **CPU p50/p95 1.60/2.50 ms · 0 hitches** |
| `tools/verify.mjs` × the other five fixtures | — | **RUN 2026-08-10 · 4 of 5 GREEN, `sparse-meadow` red — §7** |
| `tools/identity.mjs` / `tools/epoch.mjs` | the epoch this lane owes | **NOT DECLARED — see §7.5** |

---

## 1 · THE COMMIT WALL IS GONE, AND IT WAS THE WHOLE LANE

The form lane's report named one debt: `MarkCloud.commit` re-uploads every instance every tick,
so the world's steady-state CPU is linear in its TOTAL MARK COUNT and the garden's ceiling is
about 600,000 marks. Every one of form II's three items is a request for more marks, so this was
paid first, and the brief authorised paying it.

**What it cost to find the right line is the interesting part**, and it is written out in full at
`MarkCloud.commit`. Three attempts, gated each time:

| what was made conditional | `verify.mjs`, authored |
|---|---|
| nothing (the shipped state) | 56/56 |
| the five attributes this file owns | **56/56** |
| those five **+ the instance matrix** | **✗ 4/56** |
| all six, as partial slot RANGES | **✗ 4/56** |

Both failures were `B/under-canopy` at 973,394 px, maxΔ 227 and `B/orbit-high` at 915 px, maxΔ 29
— LAWS §14's STRUCTURAL signature, with `C` reporting the identical counts. The diff is legible
rather than statistical: **every coarse crown and every trunk gone from the frame, with the fine
crown overhead still there.** `__garden.reupload()` — added in this lane, and the diagnostic that
settled it — then renders a frame identical to the cold one, so the CPU arrays were right the
whole time and only the GPU's copy was not.

The cause is not ours. Above the uniform-buffer limit, three re-wraps `mesh.instanceMatrix` in an
`InstancedInterleavedBuffer` of its own and keeps the two in step from an `OnFrameUpdate`
callback (`three/src/nodes/accessors/Instance.js`). The matrix's upload is therefore mediated by
a second buffer object this engine cannot reach, on a schedule it does not control — the same
shape as the bug Phase 2 hit with `instancedBufferAttribute`, one level down and inside the
library. So the matrix still uploads unconditionally, by name, with the table above beside it.

**What it bought, at an unchanged 525,808 marks:** `grove-walk` CPU p50/p95 **5.70/7.70 → 0.95/1.30 ms.**

> **The rule this leaves behind.** An upload change in this engine is a §2 change before it is a
> performance change, and it is settled by `verify.mjs` before it is settled by the profiler.
> Three attempts, two rejections, and in both rejections the arrays were innocent.

---

## 2 · ITEM 1 · THE SEAM IS CLOSED BY DELETING THE THING THAT MADE IT

The brief: the far tier must read as the SAME tree, far dabs never exceeding the near tier's
perceived grain at any distance, the handover far enough out that no walk reveals it.

The measured cause was not the handover's radius or its curve. It was that **one tree was made of
two different marks**: a 0.1167 m mean dab beyond 19.5 m and a 0.0507 m dab inside it — 2.3×
apart — so a crown was 25 touches at range and 57 up close, and no placement of the boundary can
hide a change of grain. `TREE_SCALE_DAB` made it worse again by scaling the dab with the tree, so
a 13 m crown was coarser than the 6 m one beside it.

**THE GRAIN PIN.** One mark size for foliage, everywhere, at every distance, on every size of
tree — `CROWN_CORE_SIZE` / `CROWN_RIM_SIZE`, and `TREE_SCALE_DAB` is zero. This is not an
invention: it is v1's law, quoted from v1's own comment and now measured out of v1's grand tree
(*density grows, mark size never does* — [V1-FORM §4.3](V1-FORM.md)).

**AND THEN THE SECOND FIELD HAD NO REASON TO EXIST.** With the grain pinned, the only thing left
for a handover to cross-fade is coverage — which is a subtler findable band, not no band. So the
near-crown field is gone: **one cloud, one grain, one coverage, at every distance.** There is
nothing to catch because there is nothing to hand over, and no cloud in the world carries a
`handover` any more. `?crown=form` still boots the two-field build, because the seam has to stay
lookable-at ([LAWS §11](LAWS.md)'s corollary).

| | v1 canopy | v1 GRAND | v2 form lane | **v2 FORM II** |
|---|---|---|---|---|
| crown fields | 1 | 1 | **2** | **1** |
| mean dab radius | 0.0302 | 0.0276 | 0.1167 far / 0.0507 near | **0.0507, everywhere** |
| marks across | 69 | 187 | 25 far / 57 near | **80 at every distance** (42–139) |
| marks per crown | 5,600 | 8,503 | 380 far / 3,050 near | **5,469** (1,171–9,000) |

---

## 3 · ITEM 2 · COMPOSITION, AGAINST A RATIO RATHER THAN A TASTE

The walk: *trees read as long thin stems with small caps.* The measurement agreed, and the number
that says so is not the crown's aspect — it is the crown's width against the tree's own height.
**Both v1 trees are as wide as they are tall.** v2's was two thirds of that.

| | v1 canopy | v1 GRAND | v2 form lane | **v2 FORM II** |
|---|---|---|---|---|
| **crown width ÷ tree height** | 1.14 | 1.13 | **0.65** | **1.12** |
| median height | 4.0 | 9.1 | 8.55 | **7.22** |
| height spread | — | — | 2.4× | **3.7×** (3.60–13.13) |
| crown lobes | 8–14 + tip | (81 twig tufts) | 5–7 | **5–11** |
| branch tubes | 0 | 120 | 0–2 | **0–3** |

Five grammar changes, and two of them are new dials rather than new numbers:

1. **Shorter by default, far wider in variance.** `[3.6, 13.5]` at skew 1.9. The short end is the
   one that is easy to leave alone and the one that matters: 3.6 m is a tree you look level at,
   and a grove needs those or the tall ones have nothing to be tall against.
2. **Broader and deeper crowns**, set from the 1.13 ratio rather than from preference.
3. **SPREAD is a dial** (`CROWN_SPREAD`). It was implicit — two bands that happened to add up to
   a spread — and implicit is why the form lane could rework the crown twice without ever moving
   it.
4. **LEAN is a dial** (`TREE_LEAN`), gained by height. It was `place() * 0.09` typed inline
   beside the draw that fed it, which is how a dial stops being a dial: the form lane's report
   does not mention lean once.
5. **Foliage on the limb, not only at its end** (`CROWN_LIMB_LOBES`) — v1's recipe's first clause,
   and the only thing in this grammar that adds crown depth without also adding width.

### 3.1 · The aspect target is RETIRED, and this is the argument

The form lane set a crown-aspect target of ≥ 0.70 from v1's canopy, missed it at 0.61, and left
it open. Form II measures **0.54** and does not treat that as a regression, because the target was
derived from the wrong tree. **v1's grand tree — a broad tree, which is what v2's tree now is —
measures 0.53.** A broad crown is a shallow crown; that is what broad means. The number that was
actually carrying the complaint was crown-width-per-tree-height, and it moved 0.65 → 1.12.

### 3.2 · What broadening the crowns broke, and it was visible in one frame

Wider envelope + spread dial + a lobe halfway down every limb all push foliage DOWNWARD, and
`grove-walk` showed the result at once: a five-metre tree with satellite lobes at knee height, and
the witness standing inside a crown at 2 m, where a 0.1 m dab subtends two hundred pixels and
reads as a flat green plate. That is Phase 2.5's "geometric solid" failure returning by a
completely different route — not a dab that is too big, a dab that is too CLOSE.

`CROWN_FLOOR_FRAC` is v1's `GRANDTREE_CROWN_ZONE_FRAC`, ported: no lobe's underside may fall below
0.56 of the tree's own height. A lobe that would is LIFTED, so the crown keeps its mass and its
spread and stops being something you can walk into.

### 3.3 · The crown budget is per TILE now, and no tree can be left bare

At form II's counts the old sizing — `slots × the biggest crown any one tree may have` — would
allocate 1.9 M slots for a field that grows about thirty trees. `CROWN_MARKS_PER_TILE` is a stated
budget instead, and the per-tree count is a SHARE of it: total what the tile's trees want, and if
that exceeds the budget scale every one of them by the same factor. A crowded tile then differs
from a sparse one in coverage, uniformly, which is a difference the eye reads as density rather
than as damage. `World.stats.crownClamped` reports it, because a budget with no meter on it is a
budget nobody finds out they exceeded. This closes the form lane's §5.4, which was named and
undefended.

---

## 4 · WHAT SHIPS, AND WHAT IT COSTS

| | form lane | **FORM II** |
|---|---|---|
| marks | 527,159 | **1,040,000** (+97%) |
| mark triangles | 4,500,604 | **8,720,500** |
| draw calls | 14 | **13** |
| live flora marks (authored, grove) | 68,101 | **155,949** |
| frame p50 / p95, walking | 8.3 / 9.1 ms | **8.3 / 9.1 ms** |
| **CPU p50 / p95, walking** | **7.10 / 8.90 ms** | **1.60 / 2.50 ms** |
| hitches > 16.7 ms in 600 frames | 2 (in 900) | **0** |
| retained heap growth | +0.4 MB | **+0.4 MB** |

Per [LAWS §7](LAWS.md) the frame number is BISTABLE and is a PASS, never a margin. The CPU number
is the real one: **the world carries twice the marks at a fifth of the cost.** The mark budget is
no longer what the steady-state frame is made of, and the next lane that wants more marks is
bounded by tile-rebuild spikes and GPU raster rather than by upload bandwidth.

---

## 5 · ITEM 3 · PAINT RETURNS TO THE TRUNK — AUDITIONED, NOT DECIDED

The trunk is the one surface in this garden with no mark language on it: it opts out of the
spherical normal, out of the silhouette feather, and out of paint. That reasoning is right about
the MARK levers — `stroke` would shear a 9 m bole along a foliage flow field and call it paint —
and what it quietly bought was one object rendered as a lit tube.

`?paint=bark` is the trunk's own lever, gated on `solid` from the other side so it runs only where
the mark levers do not. One lever rather than three, because the three things the brief names are
three views of one material: a noise field sampled with the along-axis coordinate compressed
(**streaking along the length**), quantised into a few plateaus (**a stepped light response**), and
deepened in the band where the surface turns away (**silhouette edge noise**). It darkens only,
exactly as v1's `BARK_GROOVE_DARKEN` does, for LAWS §9's reason.

v1 did the same thing from the other end and its recipe is on the record: 12 narrow strips around
the circumference, a low-frequency meander along their length, a sparse dropout, and a groove that
cuts to 0.5 (`lib/stippleShader.ts`, `barkStriations`). v2 has no UVs on this geometry — they are
deleted to stay inside the eight-buffer limit — so the frame is the limb's own object space and the
strips are noise rather than a lattice.

**Sheet:** `shots/lanes/scratch/ab/bark/bark-grove-walk.png` and `…-under-canopy.png`, four
columns (off / subtle / mid / strong) at both poses. **Nothing ships.** The lever defaults OFF,
`isShippedLook()` reports a painted build as not-shipped, and no `?paint=` in the URL means no
node is constructed.

---

## 6 · WHAT THIS LANE HAS NOT DONE

1. **The lane-end full sweep** ([LAWS §18](LAWS.md)) — six fixtures at both endpoints, plus both
   rim sweeps. Only the authored fixture has been swept, and only at dusk.
2. **`verify.mjs` on the other five fixtures.** Determinism is the gate with no annotations and
   it is owed per fixture; one of six is not the guarantee.
3. **The epoch** ([LAWS §17](LAWS.md)). This lane changes the shipped picture on purpose and
   changes shader source (`marks.ts`), so an epoch is expected and must be JUDGED by a person at
   1:1 before it is declared. Neither `identity.mjs` nor `epoch.mjs --judge` has been run.
4. **The crown re-audition.** The brief asks for pigment/stroke to be re-auditioned against the
   NEW crowns, because the swatch verdicts were rendered against forms that no longer exist. Only
   the trunk lever was built and auditioned.
5. **The grand tree's armature.** Its GRAIN is pinned by construction — it reads
   `TREE_CROWN_CORE_SIZE`, so its dab fell from 0.1167 to 0.0507 with everything else, taking its
   coverage from 5.1 to ~0.96 (v1's grand tree runs 0.49). But it is still seven lobes on a
   fibonacci shell, and [V1-FORM §4.3](V1-FORM.md) now records what it should be: a crown that IS
   the armature — 81 twig tips carrying tufts, plus coverage on every limb above the crown floor.
6. **`crownClamped` has not been read on a dense fixture.** `maximal` and `dense-wooded` are the
   worlds that press on the per-tile budget and neither has been swept.
7. **The rebuild spike.** Steady-state CPU is 1.6 ms; the worst frame is 7.0 ms and it is a tile
   rebuild, which now builds up to 34,000 marks at once. It fits, with no hitch in 600 frames, and
   it is the thing that will bite first if the mark count doubles again.

### And one thing this lane broke

`form.mjs` had no `--lane` flag, so form II's first pose derivation wrote over the FORM lane's
`poses.json` — [LAWS §13](LAWS.md) rule 2 broken by a tool with no way to obey it. The file is
DERIVED rather than captured and `?crown=form` still boots the world it was derived from, so
re-running `node tools/form.mjs --poses --look crown=form` restored it; that is luck, not a
defence. The flag is the defence and it is now there.

---

# FORM II · CLOSE-OUT — 2026-08-10

The close-out session's brief was six items in order: the grand tree from v1's recovered recipe,
Calvin's crown steer, the shadow sizing, the bark flag, two quiet-machine checks, and then the
sweep and the epoch. Five of the six moved. The sixth is §7, and it stopped the sixth.

Same machine, same conditions as the header above: Apple silicon, headless Chromium on a real
GPU (`apple` / `metal-3`, asserted per [LAWS §19](LAWS.md)), WebGPU, seed `"the-garden-v2"`,
ultra only.

---

## 7 · THE GATE THAT WAS RED — FOUND, FIXED, AND ONE FIXTURE LEFT

`verify.mjs` had been run on `authored` and on nothing else — §6 item 2 named that and called
one of six "not the guarantee". It is now run on all six, and it is the guarantee that is
missing rather than the run:

| fixture | before | **after `LimbShadow`** |
|---|---|---|
| `authored` | 56/56 | **56/56** |
| `bloom-heavy` | 56/56 | **56/56** |
| `minimal` | 56/56 | **56/56** |
| `maximal` | ✗ 2/56 | **56/56** |
| `dense-wooded` | ✗ 4/56 | **56/56** |
| `sparse-meadow` | ✗ 14–16/56 | **✗ 15/56 — a different fault, §7.4** |

### 7.1 · What it was: the tiled trunk cloud, casting through a buffer this engine cannot reach

`dense-wooded` / `under-canopy` failed at **170,084 px, maxΔ 225, meanΔ 36** — the same shot
rendered after a walk differing from the same shot rendered cold, and the difference, read as a
picture rather than as a statistic, was **one trunk lit in one frame and shadowed in the other**.
It reproduced to the pixel, every run, on three of the six fixtures.

**`flora.trunks.mesh.castShadow = false` was the one change that returned 56/56**, and that is
what named the caster. Everything else was ruled out, and the ruled-out list is the useful part
of the finding because each row cost a full gate run:

| the experiment | the result |
|---|---|
| the same build with `?shadows=0` | **56/56** — it is the shadow pass |
| `?shadowfilter=basic` / `pcfsoft` | fails identically → not the lookup, the MAP |
| `?trunk=straight` | fails identically → not the bow |
| the crown proxies' `castShadow` off | **not one pixel moves** → not `CrownShadow` |
| `__garden.shadow()`, cold vs walked | light world matrix, shadow camera world AND projection, shadow matrix, intensity, radius, both biases — **byte-identical** |
| `shadow.needsUpdate` every tick | no change → the map IS being re-rendered |
| `key.updateMatrixWorld()` beside the target's | no change (kept anyway — `poles.ts`) |
| the five conditional attributes made unconditional | no change |
| `onSubmittedWorkDone()` after every `step` | no change → not an unflushed queue |
| an extra `render()` per step, and per `setPose` | no change; the `setPose` one MOVED the failing shots and was reverted |
| the landmark's clouds committed every tick | no change |
| twelve ticks as one `step(12)` vs twelve `step(1)` | **the same wrong frame** → not the tick count |

Same expression, same attributes, same camera, re-rendered every frame — and a different depth
map, in one pass only, growing worse with the number of poses visited. The one mechanism in this
engine already known to fit that description is §1's: **above the uniform-buffer limit three
re-wraps `mesh.instanceMatrix` in an `InstancedInterleavedBuffer` of its own and keeps the two in
step from an `OnFrameUpdate` callback** — a second copy of the matrix, on a schedule this engine
does not control. §1 met that object as an upload that did not land. This is the same object met
from the other side, and it is the second time it has cost this project a determinism failure.

### 7.2 · The fix: the limbs cast the way the crowns already do

`CrownShadow` exists because putting the real crowns in the shadow pass was not AFFORDABLE.
`LimbShadow` now exists because putting the real trunk cloud in it was not RELIABLE — and both
sentences end the same way: *so the shadow is cast by a plain instanced mesh this file owns end
to end*, with no node graph, no fade, and an instance matrix nothing re-wraps.

It is not a workaround bolted to the harness. It is the same architectural answer this codebase
already reached once, applied to the one remaining caster that had not been given it.

| | |
|---|---|
| what casts | two straight tube segments per limb, hinged at the bow's own peak |
| instances | 3,600, in the SHADOW PASS ONLY — no main-pass draw, no extra draw call in the frame |
| the bow | carried by the hinge; the reverse curve in the last fifth is below a texel and is not |
| the landmark | **still casts directly from its own cloud** — 242 slots written once and never rebuilt, nowhere near the limit above, so its bow is exact |
| shadow reach, before → after | 11.35% of the frame at maxΔ 61 / meanΔ 12.9 → **11.22% at maxΔ 61 / meanΔ 13.5** |
| cost | **CPU p50/p95 1.60/2.20 ms, 0 hitches, frame 8.3/8.5** — unchanged |

The reach row is the one that matters: the shadow the walk is judged on is the shadow that was
sized in §8.4, to within a tenth of a percent of the frame.

### 7.3 · `sparse-meadow`, run three times against `authored` — REAL, not churn

The close-out brief asked for this by name: *sparse-meadow verify ×3 interleaved with authored —
settle churn vs real, record either way.* Run on an otherwise idle machine, alternating, before
the fix above:

| round | `authored` | `sparse-meadow` |
|---|---|---|
| 1 | **56/56** | ✗ 15/56 |
| 2 | **56/56** | ✗ 14/56 |
| 3 | **56/56** | ✗ 14/56 |

**It is real.** The same fourteen B and C checks fail in all three rounds at *byte-identical
pixel counts* — 46, 1,163, 81, 8,695, 6,808, 48, 14 — which is the opposite of what churn looks
like, and `authored` is green in all three rounds beside it. The churn is exactly one check:
`D/east-rumour-wide`, **6 px**, present in round 1 and absent in 2 and 3. That is LAWS §14's
contention signature and it is the whole of it.

### 7.4 · What is still red, and what it is not

`under-canopy` left `sparse-meadow`'s list with the fix — that one was §7.1. The rest did not,
and they are a second fault:

| | |
|---|---|
| what fails | B and C on `east-rumour-wide`, `south-rumour-wide`, `kneel-marks`, `grove-walk`, `ground-detail`, `star-field` |
| how big | **6,807 px — 0.17% of the frame — at meanΔ 1.3**, maxΔ 38 |
| where | a **one-pixel line along the horizon**, following the terrain's crest, not on any object |
| survives | `?shadows=0`, `?cosmic=0`, `?grand=0`, `?trees=uniform`, `?cover=1.45` |
| does NOT survive | `?crown=form` — **56/56** |

So it is form II's own, it is on the sky/ground boundary rather than in the garden, and it is
two and a half orders of magnitude smaller than the fault that was fixed. `star-field` — a shot
with almost nothing in it — failing at 14 px is the shape of the clue: whatever moves, moves at
the horizon, and `sparse-meadow` is simply the world with the least in front of it.

It is left located rather than guessed at. The four look-dev flags above cost a full gate run
each and none of them is the door.

### 7.5 · The bounded bisect: the crown system is NOT the door

One time-boxed pass along the only lead left — the new crown system where it touches the horizon:
bounding and culling radii, the tile fade, anything crown-derived that could feed haze or a
frustum at a grazing angle. Every row is a full gate run.

| turned | result |
|---|---|
| `?cover=1.45` (the coverage the lane raised) | red — core four shots unchanged |
| `?trees=uniform` (the size distribution) | red |
| `?grand=0` (the landmark) | red |
| `?cosmic=0` (motes, canopy dust, glowing flora) | red |
| `?post=0` (defocus + bloom — a 1-px edge's most likely amplifier) | red |
| `?grain=0` | red |
| `?grass=phase25` (the whole ground-mark direction) | red |
| `?shadows=0` | red |
| **the fade radius reverted to `n·tile/2`** | **red** — this lane's own change is exonerated |
| **the idle near-crown mesh removed from the scene** | **red** |
| `?crown=form` | **56/56** |

The core four — `kneel-marks`, `grove-walk`, `ground-detail`, `star-field` — fail under every
single one of those flags and the pixel counts barely move. So the crown system is not the door,
and **`?crown=form` passing is best read as that flag moving the world's contents rather than as
removing a mechanism**: it changes every tree's height, crown and position, so whatever sits at
the boundary sits somewhere else.

Two things are worth carrying forward from that. The failure lives in the four shots with the
camera LOW and near the ground, not in the wides — which is not where "a line on the horizon"
first pointed. And the A-check failures (two cold boots of one shot differing) MOVE between runs
while the B/C failures do not, so the fault has a stable core and a flickering contention fringe,
and only the core is worth chasing.

The box closed without the cause. It is carried.

### 7.6 · THE EPOCH — `form2`, declared 2026-08-10, with no predecessor

`shots/epochs/form2/` is the current identity epoch and is **named here, which is what makes it
evidence** ([LAWS §13](LAWS.md) rule 4). `shots/EVIDENCE.json` seals it; the guard was tested by
aiming a capture at it and being refused.

| | |
|---|---|
| `rimsweep-dusk/`, `rimsweep-night/` | 12 no-rim poses at each endpoint — what a later `identity.mjs` diffs against |
| `corpus/<fixture>/dusk`, `…/night` | the lane-end full sweep: six fixtures × 14 poses × both endpoints, **168 stills** |
| total | **192 frames**, shipped look, `apple`/`metal-3`, DPR 2 |

**It has no predecessor, and that is recorded rather than repaired.** The previous epochs' frames
were deleted from disk, so there is nothing to diff against and `epoch.mjs --declare` — whose
whole job is that diff — cannot run. The directory was therefore written by hand and `supersedes`
is `null`. The tool was deliberately NOT patched to tolerate a missing predecessor: a tool that
can declare an epoch without a comparison will one day do it by accident.

**And the epoch carries the red gate in writing.** `shots/epochs/form2/EPOCH.md` records
sparse-meadow's full signature, because the frames in this epoch ARE the build with the fault in
it, and a later lane diffing against them will reproduce it. That is the point of recording it.

### 7.7 · Why the epoch was declared over a red gate

[LAWS §17](LAWS.md) makes an epoch a declaration that the shipped picture IS the picture, and on
one of six fixtures it still depends on where the camera has been. Declaring anyway is a
judgement, taken on Calvin's sign-off, and the argument for it is the alternative:

The two ways to make a gate green are to fix the fault or to widen the gate. The fault did not
fall to a bounded bisect (§7.5) and **the gate was not widened by a single pixel** — no
tolerance, no skipped shot, no fixture quietly dropped from the loop. What is left is to carry
it: `verify.mjs --fixture sparse-meadow` still fails, still at 15/56, still printing the same
counts, and the epoch, this file and `EPOCH.md` all say so in the same words.

A red gate that everyone can see is a debt. A green gate bought by moving the line is a lie about
the build, and it is the one thing this project's laws are most consistently written against.

---

## 8 · WHAT THE CLOSE-OUT LANDED

### 8.0 · Every gate the close-out ran

| gate | result |
|---|---|
| `npm test` | **135/135** |
| `tools/verify.mjs` · `authored` · ×4 including three interleaved rounds | **56/56 every time** |
| `tools/verify.mjs` · `bloom-heavy`, `minimal`, `maximal`, `dense-wooded` | **56/56** |
| `tools/verify.mjs` · `sparse-meadow` | **✗ 15/56 — §7.4** |
| `tools/gardens.mjs` | **91/91** |
| `tools/floor.mjs` | **13/13** |
| `tools/reach.mjs` | **19/19** |
| `tools/transition.mjs --verify` | **4/4** |
| `tools/profile.mjs` walking, interleaved | **CPU p50/p95 1.70/2.50 ms · 0 hitches · frame 8.3/9.0** |
| the lane-end sweep · `identity.mjs` · `epoch.mjs` | **NOT RUN — §7.3** |

Reproduce:

```bash
npm test
for f in authored sparse-meadow dense-wooded bloom-heavy minimal maximal; do
  node tools/verify.mjs --fixture $f            # 3 of 6 are RED — see §7
done
node tools/form.mjs --lane form2 --poses
node tools/form.mjs --lane form2 --measure      # the crowns
node tools/profile.mjs --shot grove-walk --frames 600
node tools/profile.mjs --shot grove-walk --frames 600 --look shadows=0   # the pass, priced
node tools/gardens.mjs && node tools/floor.mjs && node tools/reach.mjs
node tools/transition.mjs --verify

# the gate now takes --look, which is what named the shadow caster:
node tools/verify.mjs --fixture sparse-meadow --look shadows=0
node tools/verify.mjs --fixture sparse-meadow --look crown=form     # 56/56 — see §7.4
```

The landmark and the crown budget are read out of the live world rather than from constants —
`__garden.grand()` and `World.stats.crownShare` / `crownClamped`.


### 8.1 · ITEM 1 · THE GRAND TREE IS AN ARMATURE

§6 item 5: *it is still seven lobes on a fibonacci shell, and [V1-FORM §4.3](V1-FORM.md) now
records what it should be.* It is now what V1-FORM records — v1's measured recipe at v2's scale,
in `grandArmature`.

| | v1 GRAND (measured) | v2 before | **v2 now** |
|---|---|---|---|
| tubes | **121**, depth 4, splits 3 | 1 | **121**, depth 4, splits 3, one draw |
| foliage placement | 81 twig tufts + limb clothing | 7 lobes on a shell | **81 twig tufts + 558 limb clumps** |
| marks | 8,503 | 22,000 | **45,783** |
| mark radius | 0.0276 (its canopy's own band) | 0.1167 → 0.0507 | **0.0507 — the canopy's own dab, unscaled** |
| crown w × h × d | 9.78 × 5.15 × 10.34 | — | **31.35 × 18.40 × 33.66** |
| marks across | 187 | — | **309** |
| COVER | 0.49 | ~0.96 | **0.82** |
| **crown width ÷ tree height** | **1.13** | — | **1.06** |
| realised height | 9.1 | 26 | **29.7** (the recipe's, not the dial's) |

Four things are worth naming beyond the table.

**The height is an OUTPUT.** Only the leader's length comes from the stature
(`GRAND_TRUNK_FRAC`, v1's 3.51-on-9.1); every other length is a decay of its parent's and every
direction a lean off its parent's axis, so the 1.06 ratio and the top-62% crown zone FALL OUT.
The dial says 26 m and the tree stands at 29.7 m, and the honest reading is that the dial sets
the bole while the recipe sets the tree.

**The grain pin reached the landmark.** `grand.dabScale` was `GRAND_DAB_SCALE · grandScale^0.4`
— `TREE_SCALE_DAB`'s exponent, still alive on the one tree big enough for it to show, so an
`immense` landmark carried a 15% coarser dab than the six-metre canopy beside it in the same
frame. Stature now buys marks and never millimetres, which is v1's own law and the whole of
form II's first item finally applied everywhere.

**The crown got a shadow.** Until now the landmark threw a bole's shadow and no crown's. The
nine level-2 subtree balls are its query surface AND its shadow proxy, derived from where the
tufts actually landed.

**The shell is still runnable** — `?grand=shell` boots the seven-lobe crown, `?grand=0` still
removes the landmark. LAWS §11's corollary, on the direction this replaced.

`__garden.grand()` is the instrument; every number above is a bounding box of dabs that were
written, not a constant read back.

### 8.2 · ITEM 2 · THE CROWN STEER — AND THE CEILING THAT WAS HIDING IT

The steer was *solid mass toward v1's canopy register, not sparse stipple*. It had not landed,
and the reason was not the coverage dial:

**`TREE_CROWN_MARKS[1]` was 9,000 and the median crown asks for 10,400.** So every crown at or
above the median got exactly 9,000 dabs — a 13 m emergent and a 7 m tree carried identical mark
counts over envelopes three times apart in area. The size hierarchy Phase 2.6 built was
inverted at the top: **the biggest trees were the sparsest objects in the world.**

It was found by the dial going dead. Sweeping `?cover=` 2.0 · 2.6 · 3.4 produced two nearly
identical frames at the top, because both were clamped to the same 9,000 — LAWS §11's amendment
seen from the inside, where a knob that has stopped moving the picture looks exactly like a knob
that has run out of effect.

| | before | **after** |
|---|---|---|
| `CROWN_DAB_COVER` | 1.45 | **2.60** |
| per-tree ceiling | 9,000 | **26,000** |
| marks per crown, min / p50 / max | 1,171 / 5,469 / 9,000 | **2,100 / 9,806 / 26,000** |
| live crown marks in the field | 154,149 | **323,952** |
| capacity · draw calls · frame p50/p95 | 1,040,000 · 13 · 8.3/9.1 ms | **1,066,000 · 13 · 8.3/8.5 ms** |
| CPU p50 / p95 walking | 1.60 / 2.50 ms | **1.60 / 1.90 ms** |

**Twice the crown density for no capacity, no draw call and no frame cost**, because the ceiling
bounded a look and not an allocation — the dabs come from a per-tree stream and the fill loop
draws exactly `n` times.

2.60 rather than v1's measured 1.60 is a decision and the argument is in `config.ts`: COVER is
computed over the crown's bounding ellipse, v1's canopy FILLS that ellipse and v2's crown after
form II distributes 5–11 lobes over branch endpoints across an envelope 1.76× wider with sky
between them by design. The same ratio over a bigger, gappier envelope is a thinner read, and
the frame said so. 2.60 was chosen by sweeping and stopping where the gain stopped: 1.45 → 2.60
is the difference between a stipple and a mass, 2.60 → 3.40 is nearly invisible for another 30%
of the marks.

`?cover=` stays turnable, for the same reason `?shadow=` does.

**AND THE ALLOCATION IS A CLIFF, MEASURED.** `CROWN_MARKS_PER_TILE` is a per-tile slot range, so
`25 ×` it is the crown cloud's capacity — and capacity is what the frame pays for, because the
instance matrix still uploads unconditionally (§1). 600 walking frames at `grove-walk`:

| per tile | total capacity | CPU p50 / p95 | hitches > 16.7 ms |
|---|---|---|---|
| **34,000 (shipped)** | **1,066,000** | **1.60 / 1.90 ms** | **0** |
| 44,000 | 1,316,000 | 5.00 / 9.10 ms | 9 |
| 60,000 | 1,716,000 | 12.10 / 14.20 ms | 92 |

That is a shelf with a cliff between 1.07 M and 1.32 M, and it revises §1's "the next lane that
wants more marks is bounded by tile-rebuild spikes and GPU raster" — it is bounded by
ALLOCATION, at 1.07 M, and the next lane that wants more has to make the allocation smaller
somewhere else or give the crowns a shared pool instead of a per-tile stride.

**The open item this leaves**, stated because the brief's tiebreak is what it needs:
`World.stats.crownShare` is the smallest share any tile has applied, and in the authored world
it is **0.148** — one crowded tile deep in the corridor grove renders every one of its crowns at
a seventh of its coverage. The brief names the exit (*fewer or more-spread trees before thinner
crowns*) and taking it means moving the tree POPULATION, which is a walk decision.
`crownClamped` (185 at `grove-walk`) says how often; `crownShare` was added this session because
a count of 185 is compatible with every crown losing 2% and with three crowns losing 70%, and
those are a budget working and a budget failing.

### 8.3 · ITEM 2, CONTINUED · A POP-IN, MEASURED AND CLOSED

*No pop-in anywhere* was part of the steer, and there was one. Every tiled field in this world
took its fade radius to be **half the grid's extent**, `n · tile / 2`. That describes the box;
it is not the radius the grid holds. At the instant the camera crosses a cell boundary the grid
re-centres and the new outer column's nearest point is `((n−1)/2) · tile` away — **52 m for the
flora field, where the fade ran to 65 m.**

Not a deduction: `__garden.trees()` at 4 cm either side of `z = 78` reports a 4.7 m tree
**ARRIVING at 55.0 m**, which is 52% of full mark scale, in one frame, in front of you; and at
`z = 0`, four trees **LEAVING at 56–60 m**.

`tileFieldRadius(tiles, tile)` is now the derivation and every tiled field reads it — flora,
ground marks, dust, motes. A field promises exactly as far as it can hold at every camera
position, so a mark that arrives arrives at scale zero. It costs the outer half-cell: the flora
treeline ends at 52 m rather than 65, which moves 3.3% of the frame by meanΔ 6. Buying the 13 m
back costs a bigger grid, and after 8.2 there is no capacity to buy it with.

### 8.4 · ITEM 3 · THE SHADOWS ARE SIZED

The first sizing (0.88 → 0.96 at radius 3.4 → 2.0) did not ground anything, and the tone
statistics could not see the difference: shadows on and off differ by **0.1 in midtone mass**.
The instrument that can is `imagediff` against `?shadows=0` — how much of the frame the shadow
reaches, and how deeply. `grove-walk`, dusk:

| intensity · radius | px reached | maxΔ | meanΔ where it reached |
|---|---|---|---|
| 0.88 · 3.4 (before) | 12.7% | 53 | **9.1** |
| 1.00 · 3.4 | 12.8% | 64 | 10.5 |
| 0.88 · 1.8 | 11.3% | 54 | 11.7 |
| **1.00 · 1.8 (shipped)** | 11.4% | 65 | **13.6** |

**The radius row decided it, and it decided it by removing pixels.** A tighter kernel reaches
1.4% less of the frame and darkens what it does reach by 28% more; a wide kernel was spending
the whole budget on a penumbra no part of which was dark enough to read as contact. What grounds
a trunk is a legible shape at its foot.

Shipped: `SHADOW_INTENSITY [0.96, 1.0]`, `SHADOW_RADIUS [1.8, 1.1]` — **the arc lerps are kept**,
intensity still rising and softness still falling, as the argument in `config.ts` requires.
Measured on the shipped pair: dusk 11.4% at maxΔ 61 / meanΔ 12.9; night 9.8% at maxΔ 25 /
meanΔ 3.9. The night number is small and is not a fault — at `T_SETTLE` the key is 0.62 and a
shadow can only be as deep as the light it removes.

`?shadowradius=` was added beside `?shadow=` for the same reason `?shadow=` exists: a pair that
is judged by walking cannot be swept if only one of them turns.

**And the pass is free**, which is the number the `?shadows=0` A/B was built to get. Interleaved,
600 walking frames each, quiet machine: **shadows off CPU p50/p95 1.90/2.50 ms · shadows on
1.70/2.50 ms**, both 0 hitches, both frame p50/p95 8.3/9.0. A whole second render of the scene at
2048², and it is inside the run-to-run spread.

### 8.4b · AND THE GATE ITSELF GAINED A FLAG

`tools/README` has said since Phase 2.5 that every tool accepts `--look`. `verify.mjs` did not,
and it did not fail — `--look crown=form` and no flag at all returned the same 170,084 px, which
is LAWS §11's amendment exactly: **an override a tool drops does not fail, it agrees with you.**
It agreed about the wrong build for as long as it took to notice the pixel count had not moved.

It reads it now, defaults to the shipped world, and PRINTS the look on any run that is not
shipped. Every row of §7.1's ruled-out table is a run that could not have been made without it.

### 8.5 · ITEM 4 · THE BARK FLAG IS LIVE, AND ITS CEILING IS THE TRUNK

`?paint=bark:mid` and `?paint=bark:strong` both boot, report themselves through
`__garden.info().paint`, and make `isShippedLook()` false. Nothing ships.

`strong` was too faint to form a verdict on — 0.36% of the frame at **maxΔ 10** — so it is
re-sized close to the limit of what a darken-only lever can be: a groove that cuts to 22% against
the old 48%, a rim that nearly doubles it in the turning band, two plateaus rather than three.

**And the measurement is the honest part**: that bought 0.36% → **0.51%** of the frame and
**maxΔ 10 → maxΔ 10**. The ceiling is not the lever, it is the TRUNK: at `grove-walk` and
`under-canopy` the boles are backlit silhouettes at the bottom of the histogram, and half of a
near-black is a few output bytes however hard the groove is cut. A lever that only darkens
(v1's rule, and [LAWS §9](LAWS.md)'s) has nothing to work with on a surface that is already dark.

So the ladder is there to walk and the walk should be taken **where a trunk is lit** — the pole
side of the corridor at dusk — rather than at the two poses the sheet was made from. If the
answer is still "nothing to see", the finding is about where a trunk carries value in this
world, not about the lever.

---

## 9 · WHAT A WALKER SHOULD KNOW

Three things, because the walk is where the rest of this is decided.

**The crowns are twice as dense as they were and the trees are grounded.** Cover 2.60 against
1.45, the per-tree ceiling lifted from 9,000 to 26,000, and the shadow deepened and tightened
until it reads as contact rather than as a wash. Both were sized against measurements (§8.2,
§8.4) and both are turnable live — `?cover=` and `?shadow=` / `?shadowradius=` — so a verdict of
"too much" or "not enough" can be turned into a number without a rebuild.

**The landmark is a different object.** 121 tubes to depth 4 from v1's measured recipe, 81 twig
tufts, and a crown as wide as the tree is tall. `?grand=shell` boots what it replaced, and
`?grand=0` removes it.

**Bark: the ceiling is unlit trunks, and that is the finding.** `?paint=bark:strong` was pushed
close to the limit of what a darken-only lever can be and it bought **nothing in depth** —
maxΔ 10 before, maxΔ 10 after (§8.5). At `grove-walk` and `under-canopy` the boles are backlit
silhouettes sitting at the bottom of the histogram, so half of a near-black is a few output
bytes however hard the groove is cut.

So the question for the walk is not *which stop* — it is **whether a trunk in this world ever
carries enough value for a mark language to live on**. Walk the pole side of the corridor, where
the key rakes a bole directly, and look there. If the answer is that trunks are silhouettes
everywhere the witness stands, then the lever is not the thing that needs re-sizing and the
trunk's own lighting is; that is a bigger question than paint proofing, and it is Calvin's to
open or close. **Nothing ships either way.**

---

### 8.6 · WHAT THE CLOSE-OUT DID NOT DO

1. ~~**The epoch, and `shots/EVIDENCE.json`**~~ — DONE, §7.6.
2. ~~**The lane-end full sweep**~~ — DONE, 168 stills plus both rim sweeps, §7.6.
3. **`sparse-meadow`'s fault — CARRIED, not closed.** §7.4 and §7.5. It is the lane's one
   outstanding debt and it is written into the epoch itself.
3. ~~**The unattributed `grove-walk` p95 of 10–11 ms**~~ — **CLOSED, and it does not reproduce.**
   The brief's item 5a asked for it to be chased on a quiet machine with shadows off, because it
   was present in both states. Interleaved, 600 frames each: **shadows off 1.90/2.50 ms, shadows
   on 1.70/2.50 ms, 0 hitches either way, frame p95 9.0 ms.** There is no 10–11 ms p95 in this
   build to attribute — see 8.4.
4. **The crown re-audition** (§6 item 4) — pigment and stroke against the new crowns. Untouched,
   and now a lane behind two crown changes rather than one.
5. **`crownShare 0.148`** — 8.2.
---

# APPENDIX — BASELINE-V2, the form lane, measured

The verdict this lane was opened on: **v2's atmosphere surpasses v1's; v2's element GEOMETRY
is worse than v1's.** The atmosphere is not touched here and surface treatment stays parked —
every `?paint=` lever is still runnable and still ships off ([LAWS §11](LAWS.md)). This lane
is FORM: what a tree, a bush and a flower are made of.

The benchmark it is measured against is [`V1-FORM.md`](V1-FORM.md), written before the first
line of v2 changed, out of the LIVE v1 scene through [`tools/v1form.mjs`](tools/v1form.mjs) —
which drives v1's own harness and modifies nothing in v1. Read that first; this file is what
the harness says about the answer.

The closing artefact is one sheet — [`shots/lanes/form/REVIEW.png`](shots/lanes/form/REVIEW.png) —
and one question.

Captured **2026-08-08**, Apple silicon, headed Chromium on a real GPU, WebGPU backend, seed
`"the-garden-v2"`, ultra only. Reproduce:

```bash
npm test
node tools/v1form.mjs --all                        # v1, measured out of the live scene
node tools/form.mjs --poses --shots --label v2-new # the review's derived poses
node tools/form.mjs --shots --look crown=phase26 --label v2-old
node tools/form.mjs --measure                      # v2's crowns, out of the tree table
node tools/form.mjs --sheet                        # THE REVIEW
node tools/verify.mjs --fixture <each of six>
node tools/identity.mjs --lane form-check          # against the epoch this lane declared
node tools/reach.mjs
node tools/transition.mjs --verify
node tools/profile.mjs --shot grove-walk --frames 900
```

---

## 0 · Every gate, in one table

| gate | what it asserts | result |
|---|---|---|
| `npm test` | schema, validator, floor, share codec, prompt, endpoint, patch and tend corpus | **135/135** |
| `tools/verify.mjs` × 6 fixtures | §2's four determinism checks × fourteen poses, per fixture | **336/336** |
| `tools/transition.mjs --verify` | byte-identity at a pinned τ **mid-transition**, on the new geometry | **4/4** |
| `tools/gardens.mjs` | thirteen prose gardens: cold boot, link-identity, blacks placed | **91/91** |
| `tools/floor.mjs` | thirteen prose gardens plant a garden, in live marks | **13/13** |
| `tools/reach.mjs` | every schema field reaches the picture | **19/19** — and one of them never had |
| `tools/identity.mjs --lane form-check` | the authored world vs the epoch this lane declared, **`form`** | **26/26 byte-identical** |
| `tools/profile.mjs` walking | frame cost in the grove at DPR 2 | **p50/p95 8.3/9.1 ms, 2 hitches in 900 frames** |

Two of those rows are findings rather than passes, and both are in §4.

---

## 1 · THE FORM, MEASURED — v1, v2 before, v2 after

Every v1 number is measured out of v1's live scene graph; every v2 number is measured out of
the tree table the near-crown field actually renders from (`__garden.trees()`), not re-derived
from `config.ts`. The two agreeing would be worth something; only the second is evidence
([LAWS §7](LAWS.md)).

### The tree

| | v1 | v2 BEFORE | v2 AFTER | |
|---|---|---|---|---|
| marks per crown, near field | **5,600** | 477 | **3,050** | ×6.4 |
| **MARKS ACROSS the crown** | **69** (58–82) | **21** | **57** (41–75) | ×2.7 |
| mark diameter on screen, matched framing | **14.5 px** | 46.6 px | **17.5 px** | −62% |
| crown aspect (semi-h ÷ semi-w) | 0.74 | 0.52 | **0.61** (0.40–0.84) | |
| crown lobes | 8–14 + tip | **1** | **5–7** | |
| branch tubes | **0** | **0** | **0 / 1 / 2** | past v1 |
| marks per crown, beyond 19.5 m | — | 477 | **380** | ×0.8 |

The last row is the point of the row above it. The old build spent its 261,000 flora marks
UNIFORMLY over a 130 m field, which is why the tree you were standing next to got 477 of them
and a tree 40 m away — 200 px tall — also got 477. The new build spends them where they are
read.

### The bush and the flower

| | v1 | v2 BEFORE | v2 AFTER |
|---|---|---|---|
| bush marks | ~650 | 26 | **110–300** |
| bush COVER (`n·r²/(R·H)`) | 4.36 | **0.075** | **~1.5** |
| bush silhouette | mound | one squashed hemisphere | **2–5 lobes, seeded lean** |
| flower | stem tube + petal head, 6 species | **10–22 dabs on a disc** | **stem + 4–8 petals on the golden angle + centre** |

v2's bush and v1's carried almost the same GRAIN and v1's carried **58× the COVER** — so the
correction is a mound where there was a scatter, and the first half of it cost nothing: the
tuft was more than twice as wide as a bush and came in.

---

## 2 · THE BUDGET, AND THE WALL IT IS AGAINST

The brief said perf headroom exists and is for spending. It does, and it has a hard edge that
was not previously written down.

**`MarkCloud.commit` re-uploads every instance every tick** — deliberately, because committing
only on change is what the determinism gate caught losing uploads (LAWS §2, `marks.ts`). So
the world's steady-state CPU is roughly linear in its TOTAL MARK COUNT, and nothing else in
this engine competes:

| build | marks | CPU per frame, STATIC POSE, zero re-tiles |
|---|---|---|
| before | 388,000 | **2.6 ms** |
| a spike, to find the wall | 1,036,000 | **10.9 ms** — misses the 8.33 ms frame |
| **shipped** | **527,159** | **4.3 ms** |

≈ **12.8 µs per 1,000 marks**, and an affordable ceiling near 600,000.

### What ships

| | before | after |
|---|---|---|
| marks | 388,151 | **527,159** (+36%) |
| mark triangles | 3,269,740 | **4,500,604** (+38%) |
| draw calls | 12 | **14** |
| frame p50 / p95, walking | 8.3 / 8.9 ms | **8.3 / 9.1 ms** |
| CPU p50 / p95, walking | 2.70 / 3.10 ms | **7.10 / 8.90 ms** |
| hitches > 16.7 ms in 900 frames | 0 | **2** |
| retained heap growth | +0.4 MB | **+0.4 MB** |

Per [LAWS §7](LAWS.md) the frame number is BISTABLE and is a PASS, never a margin. The CPU
number is the real one and it is the one that moved: **2.70 → 7.10 ms walking.** That is the
spend, it is deliberate, and the honest reading is that the mark budget is now most of the
frame. The next lane that wants more marks cannot have them by asking; it has to make
`commit` upload only what changed, which is a rendering lane with a named risk (the bug that
put the unconditional upload there in the first place) and a gate that has already caught that
exact failure once.

### Why two crown fields rather than one

v1's near grain wants ~2,800 dabs on a v2 crown. Across 450 tree slots that is 1.3 M marks —
unaffordable, and also not wanted. So the crown is drawn twice, and each field fades where the
other takes over (`MarkCloud.handover`):

- the FAR crown keeps the old dab and shrinks to nothing INSIDE 19.5 m;
- the NEAR crown is a 3×3 grid of half-size flora tiles at v1's grain, and shrinks to nothing
  OUTSIDE it.

**The two fades are `√t` and `√(1−t)`, not a ramp.** They multiply the mark's SCALE and
coverage goes as scale², so a linear cross-fade would put every crown at half its mass in the
middle of the band — the most legible possible LOD tell. `C·(1−t) + C·t = C` holds it exactly.

And the boundary is not arbitrary: **at 19.5 m a FAR dab subtends 14.3 px, which is v1's
measured near-field mark size (14.5 px).** The handover happens where the coarse field's grain
has already become the reference's.

---

## 3 · THE EPOCH — declared `form`, 2026-08-08

This lane changes the shipped picture on purpose, so [LAWS §17](LAWS.md) applies from the
front rather than as a surprise. `identity.mjs` reported **20 of 24 frames differing** against
epoch `tending`, worst 1,612,135 px (39.4% of the frame) at maxΔ 232.

**1 · JUDGED.** `node tools/epoch.mjs --judge --lane form` composed the three worst frames as
triptychs with a 1:1 crop of the window holding most of the difference. The 1:1 row is the one
that decides, and on `dusk/08-far-out-east` it shows the recorded epoch's coarse facets and
bare poles beside this build's fine stipple and visible limbs. That is the lane's whole
intention, rendered.

**2 · DECLARED.** `shots/epochs/form/`, superseding `tending`, which stays where it is
forever. `shots/epochs/form/EPOCH.md` carries the per-frame diff summary and the law.

**3 · PINNED.** `identity.mjs --lane form-check` now reads **26/26 byte-identical** against
`form` — this build, measured against the epoch it produced, is identical to it.

---

## 4 · FOUR THINGS THIS LANE BROKE OR FOUND, AND THE FOURTH IS THE BAD ONE

### 4.1 · A stride and a capacity that were the same fact twice

The crown moved into its own cloud and `FLORA_PER_TILE` did not move with it, so
`markBase = slot × FLORA_PER_TILE` strode by the trees-included figure while the understory
cloud was allocated at the new one. `MarkCloud.set` returns quietly on an out-of-range slot —
so **eighteen of twenty-five tiles simply had no bushes and no flowers**, and the frame looked
like a thin garden rather than like a bug. It is one expression now.

### 4.2 · A flower whose head floated

Three stem marks at t = 1/6, 1/2, 5/6 with a half-height of 0.057 m on a 0.35 m stem: 17 cm of
mark over 35 cm of stem, in a foliage colour, against dark ground. Every flower read as a
bloom hovering in mid-air. It looked like a placement bug and was a COVERAGE bug — the marks
were exactly where they were supposed to be and there was nothing between them.

A second one beside it: a five-petal head rendered as two cards, because the petal offset was
`sin(tilt) × headR` ≈ 1.7 cm while each petal was 5 cm across. **A ring is only a ring if the
reach exceeds the petal.** `FLOWER_PETAL_REACH` is the constant that was missing.

### 4.3 · `palette.accent` reached nothing, and had not for three phases

`reach.mjs` reported the field INERT. Read before obeyed ([LAWS §14](LAWS.md)): the same gate
run against `crown=phase26` — the pre-lane geometry — reported it INERT too, so it is not this
lane's regression.

The field was wired. The QUESTION was unanswerable: `palette.accent` chooses which hues the
bloom END of the anchor table carries, and at the authored `blooms: 'occasional'` the threshold
sits above the ground layer's own hue compression, so `ground-detail` contained no
bloom-anchored mark for it to colour. That is [LAWS §7](LAWS.md)'s *a test that cannot fail is
not a test*, met from the other end — a test that cannot pass. The probe now raises the bloom
frequency on both sides, and all 19 fields reach.

`reach.mjs` also gained `--look`, because a gate that cannot be pointed at the build you are
comparing against cannot tell "always broken" from "broken by this lane".

### 4.4 · THE LANE DESTROYED RECORDED EVIDENCE — `shotset --both` silently dropped `--out`

The lane-end sweep was run as
`node tools/shotset.mjs --both --fixture <id> --out shots/lanes/form/sweep/<id>`, which is
[LAWS §13](LAWS.md) rule 2 exactly: *a lane renders into its own directory.*

`shotset.mjs` honoured `--out` only when there was ONE pass — `args.out && passes.length === 1`
— and `--both` is two. So the flag was dropped and the full corpus sweep wrote **over**
`shots/dusk`, `shots/night` and all five per-fixture sets, in the shipped-path locations. Six
fixtures at both endpoints, 168 frames of the `tending` build, gone before the first log line
was read.

**This is LAWS §11's Phase 2.6 amendment with one extra turn of the screw.** That amendment
says *an override a measuring tool silently drops does not fail, it agrees with you*; here it
did not merely measure the wrong thing, it OVERWROTE the thing it should have been measured
against. A lane directory is the one defence §13 has, and a flag that looks like it aims a
tool at one and does not is worse than no flag.

**What was NOT lost.** The epoch evidence — `shots/rimsweep-dusk`, `shots/rimsweep-night`,
`shots/epochs/tending/` and `shots/epochs/form/` — is untouched, and it is what `identity.mjs`
gates on. That gate still reads 26/26.

**What cannot be restored, and why.** Not by re-rendering `?crown=phase26`, because this lane
moved the crown's dabs onto their own per-tree stream — which shifts every tree's placement
draw, so `crown=phase26` today is *the old crown law in a re-rolled world*, not the old bytes.
The `tending` build's contact sets are gone.

**What was done instead.**

1. `shotset.mjs` fixed: `--out` is now authoritative under `--both`, with the endpoint as a
   subdirectory of it. The comment at the site says what it cost.
2. The after sweep re-rendered into `shots/lanes/form/sweep/<fixture>/<endpoint>/` — 168
   frames, where it should have gone.
3. The before-LOOK sweep rendered into `shots/lanes/form/before/<fixture>/<endpoint>/`, so the
   comparison the lost evidence supported is recoverable as a LOOK even though it is not
   recoverable as BYTES. It is labelled as a re-render everywhere it appears.
4. `shots/dusk`, `shots/night` and the per-fixture sets now hold THIS build and are named here
   as the `form` epoch's contact evidence, per §13 rule 4 — which is where they were always
   going to end up, by a route that should not have been taken.

---

## 5 · WHAT THIS LANE DOES NOT CLOSE

1. **The near grain is 57 across against v1's 69, and the far grain is 25.** The near field is
   at the register; the field beyond 19.5 m is not, and in a frame holding both the seam is
   findable if you look for it. Closing it is more marks, and §2 says what more marks cost.
2. **`commit` is the wall.** Until it uploads only what changed, ~600,000 marks is the world's
   ceiling and this build is at 527,159 of it.
3. **A luminous flower patch reads hot at 1.5 m.** [LAWS §9](LAWS.md)'s gate lights a whole
   patch, which was set when a patch was 22 dabs and is now 3–7 flowers of up to 12 marks
   each. The same *a share is a proportion and what the eye reads is a count* correction §9
   has already had to make twice is owed here a third time.
4. **The near field can clip.** Six slots per near tile against ~4.5 candidates; a tree that
   overflows gets no fine crown while its coarse one has faded out, which is an invisible
   tree. Not observed in any fixture including `maximal`, and not defended against either.
5. **v1's bush is still 3× denser than v2's** (COVER 4.36 against ~1.5). The gap closed 20-fold
   and did not close.
6. **The hedge question is untouched** and remains open with Calvin — no species was added.


---

<!-- The lanes below are APPENDICES: each was the current record when it was written, and
     LAWS §11's corollary keeps its rejected directions runnable for as long as it stands. -->

# BASELINE-V2 — the tending lane, measured

Phase 4 deliverable: **the world changes around you.** You enter a garden within a second of
load, on a fresh piece of country; a bar waits at the bottom of the frame; and a sentence
revises the garden you are standing in — no flicker, no rebuild, no cut.

The design argument is [`TENDING.md`](TENDING.md) and it is where to start; this file is what
the harness says about it, **including the gate it did not pass.** Read §1 first.

Captured **2026-08-06**, Apple silicon, headed Chromium on a real GPU, WebGPU backend, seed
`"the-garden-v2"`, ultra only. Reproduce:

```bash
npm test                                    # 135 checks, no browser and no network
npm run build                               # typecheck, bundle, and the no-keys gate
npm run dev
node tools/verify.mjs --fixture authored    # the standing determinism gate
node tools/identity.mjs --lane 4            # the authored world vs the current epoch
node tools/epoch.mjs --judge --lane 4       # the three worst frames, at 1:1, for a person
node tools/seeds.mjs                        # a fresh country, probed
node tools/profile.mjs --fixture dense-wooded --shot grove-walk --frames 300 --t 780 --tend wilder
node tools/transition.mjs --verify          # byte-identity at a pinned τ, MID-TRANSITION
node tools/transition.mjs --all             # a triptych per corpus revision
node tools/gardens.mjs --dpr 1              # thirteen prose gardens
node tools/floor.mjs                        # thirteen prose gardens, in live marks
```

---

## 0 · Every gate, in one table

| gate | what it asserts | result |
|---|---|---|
| `npm test` | schema, validator, floor, share codec, prompt, endpoint, **patch and tend corpus** | **135/135** |
| `tools/verify.mjs --fixture authored` | §2's four determinism checks × fourteen poses | **56/56** |
| `tools/transition.mjs --verify` | byte-identity at a pinned τ **mid-transition**, jumped-to vs walked-to | **4/4** |
| `tools/transition.mjs --all` | thirteen revisions transition with the schedule never behind the wave | **13/13, `behind` 0** |
| `tools/gardens.mjs` | thirteen prose gardens: cold boot, link-identity, blacks placed | **91/91** |
| `tools/floor.mjs` | thirteen prose gardens plant a garden, in live marks | **13/13** |
| `tools/nokeys.mjs` | no key material in the shipped bundle | **clean** |
| `tools/seeds.mjs` | a fresh country plants a garden where the witness wakes, and the probe's prediction is bound to the engine | **24/24, 24/24** |
| `tools/profile.mjs --tend` | p95 during a worst-case transition in the densest grove | **8.5–9.2 ms, 0 frames over 16.7** |
| `tools/identity.mjs` | the authored world vs the current epoch, **`tending`** | **26/26 byte-identical** |

The last row is the lane's finding, resolved. Against `phase-3a` it read 26 of 26 DIFFERING,
which under [LAWS §17](LAWS.md) is the EXPECTED outcome for a lane that touches shader code —
and the hard stop would have been declaring an epoch without a person having looked. §1 is
what was looked at, what it cost, and what was declared.

---

## 1 · THE AUTHORED WORLD MOVED, AND THIS IS THE STOP-AND-REPORT

`tools/identity.mjs --lane 4` reports **17 of 26 comparisons STRUCTURAL or UNCLASSIFIED**
against the immutable Phase 3A evidence. The magnitude is small and the diagnosis is
specific:

Measured properly by `tools/epoch.mjs --judge --lane 4`, which computes the distribution
rather than reading it out of a log:

| | |
|---|---|
| frames that differ at all | **24 of 24** |
| worst frame | `dusk/07-far-out-north` — **9,709 px, 0.237% of the frame, maxΔ 46** |
| median of the differing | **0.002% of the frame, maxΔ 4** |
| where | every STRUCTURAL pose is a long, low look ACROSS the ground |
| where not | plan-down 400, plan-down 1200, orbit-max-alt, long-lens-horizon, high-anti-pole — CONTENTION signatures only (≤ 27 px at maxΔ 1) |

*(An earlier draft of this section said "maxΔ 2–30" from a hand-parsed log. It was wrong in
both directions and the tool is why: the worst is 46 and the median is 4.)*

**The engine is not the problem, and that is measured rather than argued.**
`tools/verify.mjs --fixture authored` reports **56/56**: this build is cold-boot
reproducible, path independent, step-count independent at a pinned `t`, and reproducible at
both endpoints of the long dusk. There is no history in it. What has changed is what this
build renders *compared to the build that recorded the evidence*.

### 1.1 · What it is not — three reverts, each re-run alone

| suspect | reverted in | result |
|---|---|---|
| the terrain's paired region tint | `--lane 4d` | 17 unchanged |
| `geometry.deleteAttribute('uv')` on non-billboard clouds | `--lane 4e` | 17 unchanged |
| haze density and pole colours as uniforms rather than shader literals | `--lane 4c` | 17 unchanged |

The third revert was kept anyway, because it is a real hazard even though it was not this
one: a TSL constant is emitted into the shader source as a literal and a uniform arrives as a
float32 upload, and the two are not the same number in the last bits. Both now carry a
**delta from the authored literal**, exactly 0 when nothing is being tended.

One genuine ulp bug was found and fixed on the way (DECISIONS): growth written as
`root + (p − root)·presence` is not exactly `p` at `presence = 1`, and it moved 3,535 pixels
on the far-out poses. It ships as `fade · presence` plus a sink that is exactly zero at rest.

### 1.2 · What it is

What remains is the mark cloud's own material — the instance-buffer packing and the two
`mix`es that let a mark belong to two gardens. Which is to say:

> **Identity is a property of the compiled shader, not of the arithmetic in it.** Two
> expressions that are provably equal in IEEE-754 need not produce the same pixels once a
> driver has scheduled them.

That is now [LAWS §16](LAWS.md). It does not weaken `verify.mjs`, which is the gate that
protects the world; it narrows `identity.mjs` to what it can actually claim — *this build
renders what the recorded build rendered* — which only survives a lane that touches no shader.

### 1.3 · The resolution: an EPOCH, judged by eye — DECLARED `tending`, 2026-08-06

The protocol is now [LAWS §17](LAWS.md) and `tools/epoch.mjs` is it as a tool.

**1 · JUDGE.** `node tools/epoch.mjs --judge --lane 4` composes the three worst frames as a
triptych — recorded, this build, and the difference amplified ×24 — each with a **1:1 crop of
the 620×400 window holding most of the difference**. The 1:1 row is what decides; a 0.237%
diff is invisible in a thumbnail and *invisible* is the whole question. Sheets in
`shots/lanes/4/epoch-judgement/`.

**2 · DECLARE, ON THE NOD.** `node tools/epoch.mjs --declare <name> --lane 4` writes a new
directory beside the old evidence, never over it, carrying the full per-frame diff table, the
bisection above, and the law it was declared under. The previous epoch stays forever.

**3 · PIN.** `identity.mjs` measures against the current epoch and prints its name and date on
every run, pass or fail. "Byte-identical" never again means a sentence without a date in it.

**And the law that makes it survivable:** a lane that touches shader code EXPECTS an epoch and
says so in its report; a lane that does not expects byte-identity, and an **undeclared**
structural diff remains the hard stop it has always been.

**Declared.** `shots/epochs/tending/`, superseding `phase-3a`, which stays where it is,
forever — twelve frames per sweep in each, both sets intact. `EPOCH.md` beside the frames
carries the full 24-row diff table, the bisection, and the law it was declared under.

> *"mark material learned to transition; eye-judged identical 08-06"*

`identity.mjs` now measures against `tending` and names it on every run. The first run after
the declaration is **26/26 byte-identical**, which is the proof that the pin works: the same
build, measured against the epoch it produced, is identical to it.

The distinction the epoch buys is the one that was missing. Against `phase-3a` this build
differs and it is a fact with a date and a cause. Against `tending` it does not differ, and
the next lane that changes a pixel will be caught — which is the property the gate existed
for and had briefly stopped being able to provide.

---

## 2 · The transition, measured

### 2.1 · Byte-identity at a pinned τ, MID-TRANSITION — 4/4

`tools/transition.mjs --verify`, on `wilder` ("Let it grow wilder"), the revision that moves
the most — eight fields. Two cold browser processes at each of four pinned τ, tolerance 0.

And the second process does not JUMP to the τ, it **walks** — eight `setTime`/`step` pairs
through the transition. So this is [LAWS §2](LAWS.md)'s path independence applied to a world
that is halfway through changing:

| τ | |
|---|---|
| 0.3 s | identical |
| 1.2 s | identical |
| 2.4 s | identical |
| 3.6 s | identical |

`world = f(t, schemaA, schemaB, tStart)` is a function and not a process. That is the claim
the whole mechanism rests on and it is the one gate that could have killed it.

### 2.2 · Thirteen revisions, and the schedule never lost a frame — 13/13

`tools/transition.mjs --all`. `behind` counts frames on which the tile-rebuild scheduler
failed to stay ahead of the growth wave; a tile that learns its second world late is a POP.

| revision | fields moved | marks alive in EITHER garden | behind |
|---|---:|---:|---:|
| more-blooms | 2 | 151,245 | 0 |
| mistier | 1 | 65,822 | 0 |
| light-behind | 1 | 65,941 | 0 |
| one-light | 1 | 129,884 | 0 |
| colder | 3 | 151,245 | 0 |
| **wilder** | **8** | **170,431** | 0 |
| take-the-trees | 4 | 143,466 | 0 |
| great-tree | 2 | 11,147 | 0 |
| lose-the-tree | 1 | 58,957 | 0 |
| quieter-colour | 3 | 92,278 | 0 |
| nothing-to-do | 0 | 58,957 | 0 |
| emptier | 2 | 10,259 | 0 |
| emptier-again | 1 | 10,259 | 0 |

**The union column is the perf finding.** The brief named *two partial worlds alive* as the
performance risk. It is not one, and TENDING.md §4.2 predicted why: two gardens on one seed
share every mark position, so a slot is the SAME MARK in both and the union of two gardens
fits inside one garden's buffers. The busiest transition in the corpus has 170,431 marks
alive in either world — against a capacity of 388,000 that every garden already submits.

The exception is the landmark, which genuinely moves: a stature change puts two grand trees
on screen at once, +22,000 instances in the same cloud, and no new draw call.

### 2.3 · Frame cost DURING a transition — the gate the brief asked for

`tools/profile.mjs --tend`, added this lane. The densest grove (`dense-wooded`), walking at
sprint speed through `grove-walk`, at the deep-night endpoint, with the `wilder` revision —
eight fields, every layer reached — landing as the window opens. **Interleaved**, two rounds
each ([LAWS §7](LAWS.md)):

| | settled | **during a transition** |
|---|---:|---:|
| frame p50 | 8.3 / 8.3 ms | 8.3 / 8.3 ms |
| **frame p95** | 8.7 / 8.6 ms | **9.2 / 8.5 ms** |
| frame p99 | 9.2 / 9.3 ms | 9.4 / 9.1 ms |
| cpu p95 | 3.30 / 3.40 ms | 3.40 / 3.80 ms |
| cpu p99 | 6.40 / 6.50 ms | **8.90 / 9.90 ms** |
| cpu worst | 7.80 / 7.80 ms | 10.50 / 10.20 ms |
| **frames over 16.7 ms** | **0** | **0** |
| schedule behind the wave | — | **0 frames** |

**p95 during a worst-case transition is 8.5–9.2 ms against a 16.7 ms budget**, and not one
frame in 600 crossed it. The transition's cost is real and it lands at p99 and worst — +2.5 ms
of CPU, which is the tile-rebuild bursts the wave schedules — and it does not reach the frame
budget.

**Marks alive in EITHER garden, in the densest grove: 104,161**, against the 388,000 instances
every garden already submits. TENDING.md §4.2 predicted that from LAWS §1 — two gardens on one
seed share every mark position — and this is the measurement.

### 2.4 · Two bugs the landmark triptych found, and it found them by looking

`great-tree` is *"there should be one enormous old tree"* — the one revision that ADDS AN
OBJECT — and its triptych showed three identical frames. Two separate faults, and neither
would have been caught by a gate that only counted:

**1 · A pose that had stopped testing what it claimed.** `transition.mjs` framed every
revision on the destination, and `GRAND_TREE_XZ` is a fixed authored position on the AUTHORED
pole's sightline — so in a garden whose light lies elsewhere the landmark arrives behind the
camera. Exactly the failure `makeshots.mjs` exists to prevent, reached through a tool nobody
thought of as a manifest. A revision that touches the landmark is now framed on the landmark,
DERIVED (LAWS §7). It is deliberately not added to `tools/shots.json`: those fourteen poses
are what `verify.mjs` reports 56/56 over, and a fifteenth would move a published number to fix
a picture in a different tool.

**2 · THE WAVE NEVER REACHED IT.** The grand tree stands 105 u from the waking place; the
wave's reach sizes a 4.83 s window; its unclamped delay was 5.2 s. The tree was scheduled for
after the transition had ended and never grew at all. Delays are now clamped to the window, so
the wave catches up at the far edge and *"the transition is over"* means the same thing
everywhere in the world.

**And a third, found while fixing the second.** When the window closed, `τ` dropped back to
idle — and `mix(a0, a1, 0)` is `a0`, the world you just LEFT. Every transition would have
silently reverted a few seconds after finishing. Going idle is now a thing the WORLD does when
it is ready rather than a thing time does: `(B, B)` is installed everywhere, the tiles rebuild
at the ordinary bounded rate, and only when the last one is single-world does the transition
end. Invisible by construction — at `τ ≥ duration` both representations render B.

### 2.5 · The triptychs

`shots/lanes/4/transition/<revision>-wave.png` — before · mid · after, per revision, with the
levels under each frame. The mid frame is pinned at τ = 45% of the window, which is where the
wave is halfway across the ground-mark field and the near grass has changed while the middle
distance has not.

---

## 3 · The gardener, measured — and the prompt stopped needing rescuing

### 3.1 · The floor's rescue rate: 42% → 0%

Phase 3B, prompt `3b.1`, twelve gardens: **the floor moved `ground.regionScale` on five of
twelve.** Phase 4, prompt `4.1`, thirteen gardens:

| | 3b.1 | 4.1 (bands only) | **4.1 shipped** |
|---|---:|---:|---:|
| `ground.regionScale` rescued | 5/12 (42%) | 0/13 | **0/13** |
| `species.grass` rescued | — | 2/13 | **0/13** |
| **any field rescued** | **5/12** | 2/13 | **0/13** |

The brief's criterion was *rescues become exceptional (< ~10%)*. They became **none**.

The middle column is the finding: teaching the bands alone left a residue, because the floor
is `(cover, regionScale, grass)` JOINTLY and two thirds of a joint property is not two thirds
of the answer. The grass rule that closes it is asserted against `GROUND_MARKS` over the
whole measured grid — every wavelength inside every band, not the edges.

### 3.2 · Said twice, the garden moves twice

The tending-specific criterion, and the one only this lane could fail. `bare-empty-silent`,
already at the sparse end, told *"Emptier still"* twice:

| | moved | `regionScale` proposed |
|---|---|---|
| first | `mood.air` clear → misted, the pole cold-blue → moon-white | untouched |
| second | `mood.air` misted → clear | untouched |

It moves both times and it never re-proposes a wavelength the floor would refuse — which is
what the criterion asked for. **It is also weak on the spirit and that is recorded rather
than dressed up:** the second answer partly undid the first, taking the air back to `clear`
after having taken it to `misted`. "Emptier" has two coherent readings — heavier air hides
more, thinner air leaves less — and the gardener took one and then the other. A garden that
is told the same thing twice should go further, not oscillate. Prompt `4.2`'s problem.

### 3.3 · Coverage: the declared gap is closed, and the surface grew

`KNOWN_COVERAGE_GAPS` was `['blooms:frequent']`. It is now **empty**. The thirteenth prompt
(`the-cottage-border`) reaches `frequent`, and prompt v2 separates `frequent` from `abundant`
in words so there is a register to reach for.

And the claim itself got stronger: coverage is now computed over every garden the gardener
has said — thirteen grown and thirteen tended — because a revision is an answer like any
other, and `light-behind` and `one-light` are the only two things in either corpus that
deliberately move a bearing.

### 3.4 · The minimal-diff law, over the corpus

Thirteen `(garden, sentence)` pairs, each with an expected-changed-field assertion on the
resulting DIFF. All pass. The canonical one:

> **"More flowers."** moves `species.blooms` and `palette.blooms`. It does not touch the trees.

And the one that is about the boundary rather than the range:

> **"It is perfect."** moves nothing outside the two prose lines. The garden is not re-read.

One assertion was widened by a live answer and it is recorded in the corpus itself:
*"Less colour. More green."* also raised `species.grass`, which reads as *more green things*
rather than *a greener register* — a defensible reading the corpus author had not allowed for.
Phase 3B learned that an authored corpus lets you over-assert; this is the same lesson from
the other end.

### 3.5 · Cost and latency

| | grow | tend |
|---|---|---|
| prompt | ~8,050 tokens, cached after the first call | **the same cache entry** |
| answer | 274–572 tokens | **27–420 tokens** |
| cost | $0.0172 / garden | **$0.0120 / revision** |

A tend is cheaper than a grow because a patch is shorter than a document, and it reads the
cache a grow wrote because the system prompt is byte-identical between them. That identity is
asserted on every mock call rather than hoped for.

---

## 4 · A fresh country per visit — measured, and CLOSED

`tools/seeds.mjs`, the default schema on 24 fresh seeds, live marks where the witness wakes:

| | live ground marks |
|---|---:|
| min | 1,740 |
| p10 | 3,256 |
| **median** | **24,978** |
| p90 | 99,612 |
| max | 105,000 |

**Nobody arrives at an unplanted world: 0 of 24 are empty.** That was the stop-and-report
threshold and it is not crossed.

**3 of 24 landed under the 4,000-mark gate**, which is the outcome TENDING.md §1.1
pre-registered a response to: *build `probeSpawn`*. It is built (`src/world/spawn.ts`).

### 4.1 · The split, rather than a reversal

`tools/probe.mjs` argued in Phase 2 that a spawn should NOT be found at boot: *a spawn that
moved whenever a field constant was nudged would move all fourteen poses of every manifest
derived from it.* That is still right — for the six fixtures. It does not cover a fresh
country, which has no manifest to move and no written-down spawn to use. So:

> **A FIXTURE'S SPAWN IS WRITTEN DOWN. A FRESH COUNTRY'S SPAWN IS PROBED.**

On the shipped seed `spawnFor` returns the recorded value unchanged, so every manifest,
contact sheet and rim sweep derived from it is untouched.

### 4.2 · It counts marks, because that is the only number that ever meant anything

The floor's history is two failed attempts at measuring something NEAR the quantity of
interest ([GARDENER §3.2](GARDENER.md)). So the probe does not sample a field: it runs the
ground-mark field's own loop, over the same twenty-five tiles, from the same stream, in the
same draw order, with the same acceptance test — and counts. It walks a ring of candidates
outward from the authored waking place and stops at the **nearest** one that clears the gate.

### 4.3 · Measured, with the probe wired in — 24/24

| | before `probeSpawn` | **after** |
|---|---:|---:|
| min live ground marks | 1,740 | **5,024** |
| p10 | 3,256 | 5,156 |
| median | 24,978 | 24,978 |
| below the gate | **3 / 24** | **0 / 24** |
| empty | 0 / 24 | 0 / 24 |

The probe walked on **3 of 24** seeds — exactly the three that were short — and the worst
needed 16 candidates. Cost, measured: **1–3 ms** when the authored place is already good
(21 of 24), **13–81 ms** when it walks, once, at boot.

### 4.4 · And the second reader is BOUND, not trusted

`liveGroundMarksAt` is a second reader of one law: `flora.ts` decides what a mark is, this
counts how many there would be. A second reader drifts unless something binds it, so
`tools/seeds.mjs` asserts the CPU prediction against the engine's `liveGroundMarks` on every
seed it probes — the same discipline `tools/floor.mjs` applies to the floor's table.

**24 of 24 exact.** Not close: equal.

---

## 5 · What Phase 4 does NOT close

- **The identity gate.** §1. The lane stops and reports rather than re-recording.
- **`probeSpawn`.** §4.
- **The epoch itself.** Judged and waiting; not declared. §1.3.
- **The A/B between transition characters.** `?tend=breath` is implemented, runnable and
  captured by `tools/transition.mjs --ab`, and the sheets were not judged in this lane. The
  shipped character is `wave`; `breath` is the control, kept runnable per [LAWS §11](LAWS.md).
- **A second revision arriving mid-transition.** The engine restores its idle invariant over
  `TEND_SETTLE_SWEEP` (3 s) after the window closes, and the gardener takes ~7 s, so the case
  is not reachable in practice. It is not tested.
- **A second revision arriving mid-transition.** Now reachable in principle, since the settle
  sweep is bounded by tiles rather than by a timer, and still not tested: the gardener takes
  ~7 s and the whole window plus sweep is under 8 s.
- **The endpoint's `MALFORMED` table.** Destroyed by a scripted edit in this lane and
  reconstructed against the endpoint's actual behaviour. There is no git history in this
  repository and no backup on the machine, so the original is not recoverable and the
  reconstruction is not provably the same set of cases. Said out loud in the file itself.
- **Phones.** A plain message, as before.


---

# BASELINE-V2 — the gardener, measured

Phase 3B deliverable: **prose to world.** One model call fills Phase 3A's schema, the answer
is encoded into a URL fragment, and viewing a garden needs no server ever again. Plus the
garden floor — the boundary that stops prose reaching an unplanted world — an entry
experience, and a twelve-prompt mock corpus that lets the whole seam be gated without a
network.

The design argument is [`GARDENER.md`](GARDENER.md) and it is where to start; this file is
what the harness says about it.

Captured **2026-08-06**, Apple silicon, headed Chromium on a real GPU, WebGPU backend, seed
`"the-garden-v2"`, ultra only. Determinism and byte-identity at **DPR 2**; the corpus gate at
DPR 1 (twelve gardens × six captures — the claim is byte-identity, which DPR does not change,
and the wall clock does). Reproduce:

```bash
npm test                                  # 114 checks, no browser and no network
npm run build                             # typecheck, bundle, and the no-keys gate
npm run dev
node tools/identity.mjs --lane 3b         # the authored world vs the evidence before it
node tools/verify.mjs --fixture authored  # the standing determinism gate
node tools/gardens.mjs --dpr 1            # twelve prose gardens
node tools/floor.mjs                      # twelve prose gardens, in live marks
node --import ./tests/resolve-ts.mjs tools/sharesize.mjs
```

---

## 0 · Every gate, in one table

| gate | what it asserts | result |
|---|---|---|
| `npm test` | schema, validator, floor, share codec, gardener prompt, endpoint | **114/114** |
| `tools/identity.mjs --lane 3b` | the authored world vs evidence recorded before this lane | **26/26 byte-identical** |
| `tools/verify.mjs --fixture authored` | §2's four determinism checks × fourteen poses | **56/56** |
| `tools/gardens.mjs` | twelve prose gardens: cold boot, link-identity, blacks placed | **84/84** |
| `tools/floor.mjs` | twelve prose gardens plant a garden, in live marks | **12/12** |
| `tools/nokeys.mjs` | no key material in the 921 kB shipped bundle | **clean, 5/5 patterns** |

Phase 3A's own 336/336 corpus gate and its six contact sheets are unchanged and were not
re-run: nothing in this lane touches `src/world/` outside two NEW files that the fixture path
does not import, and §1 below proves the consequence in pixels rather than in reasoning.

---

## 1 · The authored world is untouched — and this time under a protocol

**26/26 byte-identical.** Twenty-four full-resolution adversarial rim-sweep frames (twelve
poses × two endpoints of the long dusk) and both contact sheets, at tolerance 0.

What is new is not the result, it is the **evidence discipline** ([LAWS §13](LAWS.md)). Phase
3A's claim — *"diff to zero against files written before `schema.ts` existed"* — had a
precondition nothing enforced: the old files had to still be the old files. Every render tool
here writes to a fixed path, so the obvious way to re-check byte-identity is to re-render
over the evidence and diff it against itself. That passes unconditionally and proves nothing,
and it is indistinguishable from success.

So: recorded evidence is immutable; a lane renders into `shots/lanes/<lane>/`; the claim is
the diff between them, **with the file set asserted**. `tools/identity.mjs` is the protocol as
a tool.

```
byte-identity · authored · lane "3b" · dpr 2
  recorded evidence:  shots/rimsweep-{dusk,night}/   (immutable)
  this lane renders:  shots/lanes/3b/                (append-only)

  dusk  · 12 adversarial poses + sheet ..... 13/13 byte-identical
  night · 12 adversarial poses + sheet ..... 13/13 byte-identical
```

### 1.1 · The tool broke the law it was written to enforce, first

`identity.mjs`'s first version transcribed the twelve rim-sweep poses from `rimsweep.mjs`'s
**header comments** rather than importing its table. It reported a **100% diff on eight of
twelve frames, at maxΔ 226** — a catastrophic-looking regression in a world that had not moved
by a bit.

A second copy of a table is a second source of truth ([LAWS §4](LAWS.md)'s corollary, one
directory over), and evidence tooling is subject to every law the engine is. The poses are now
`export`ed from `rimsweep.mjs` and imported. It is recorded here because the failure was
*loud, total and entirely wrong*, which is the most expensive kind of instrument error there
is: the honest reading of that first run was "Phase 3A's headline claim is dead".

---

## 2 · The twelve gardens prose made — 84/84

`tools/gardens.mjs`. Per garden: three poses derived from **that garden's own resolved
world** ([LAWS §7](LAWS.md) — never a hand-copied coordinate), each captured from two cold
boots and once more from the garden's **share link**, plus the black-clip law.

| claim | result |
|---|---|
| A · cold-boot reproducibility, tolerance 0 | 36/36 |
| B · the link renders the same world as the schema | 36/36 |
| C · blacks placed, not crushed ([LAWS §6](LAWS.md)) | 12/12 |

**B is the claim the whole architecture rests on.** `tests/share.test.ts` proves the *schema*
survives the wire; only a pixel diff proves the *world* does. Both are needed and they are
different claims — and B is also what caught this lane's routing bug (§5).

### 2.1 · Value structure — reported, not asserted

At the wake pose, dusk. These are **grades**, and SCHEMA.md §7 already learned the hard way
that `p50 ≥ 55` measures how much sky is in frame rather than whether a garden is graded. A
wood is darker than a meadow. The only law in this table is the last column.

| garden | mid-tone | p50 | bright-spread | clip-blk |
|---|---:|---:|---:|---:|
| bare-empty-silent | 45.8% | 61 | 181 | **0.00%** |
| dense-forest-no-trees | 50.3% | 66 | 179 | **0.00%** |
| flowering-hedge-maze | 66.9% | 73 | 175 | **0.00%** |
| formal-evening-garden | 85.8% | 88 | 162 | **0.00%** |
| moonlit-orchard | 47.4% | 63 | 181 | **0.00%** |
| overgrown-ruin | 46.9% | 63 | 185 | **0.00%** |
| smoky-ember-dusk | 71.4% | 94 | 158 | **0.00%** |
| snow-in-winter | 47.8% | 63 | 183 | **0.00%** |
| the-great-tree | 50.4% | 66 | 176 | **0.00%** |
| the-path-home | 50.7% | 66 | 177 | **0.00%** |
| three-lamps | 51.3% | 67 | 178 | **0.00%** |
| vast-lonely-plain | 50.1% | 66 | 178 | **0.00%** |

Twelve gardens described in English, and not one of them clips black.

---

## 3 · The garden floor — 12/12, and three attempts to measure it

**Every prose garden plants.** Predicted from the floor's table, beside what the world
actually grew:

| garden | live ground marks | predicted | standing |
|---|---:|---:|---:|
| bare-empty-silent | 6,070 | 6,048 | 164 |
| vast-lonely-plain | 6,066 | 6,054 | 212 |
| snow-in-winter | 6,074 | 6,080 | 232 |
| formal-evening-garden | 8,012 | 8,012 | 23,191 |
| flowering-hedge-maze | 10,812 | 10,795 | 68,826 |
| overgrown-ruin | 12,591 | 12,610 | 203,011 |
| smoky-ember-dusk | 14,746 | 14,692 | 34,873 |
| the-great-tree | 14,924 | 14,924 | 29,560 |
| moonlit-orchard | 34,472 | 34,388 | 22,801 |
| three-lamps | 84,531 | 84,531 | 61,089 |
| dense-forest-no-trees | 86,622 | 86,622 | 1,765 |
| the-path-home | 86,622 | 86,622 | 113,935 |

Prediction against reality: **within 0.3% everywhere.** Floor 6,000; gate 4,000 and 150
standing, deliberately looser so the gate is not the table's own test.

For scale, at their own waking places: `sparse-meadow` 11,678, the authored world 84,531,
and **`minimal` zero** — which is the finding this whole section exists because of.

### 3.1 · `minimal` is unplanted because of its WAVELENGTH, not its grass

The fixture review said `minimal` renders an unplanted world and read it as thin grass
(`0.15`). Measured, the cause is `regionScale: 2.5`. At `bare`/2.5 the world plants **zero
marks at any amount of grass** — the region field's wavelength is long enough that the region
the witness wakes in *is* the garden, and that region is empty.

The count is not monotone in `regionScale`. It peaks near 0.95 and collapses in both
directions, and the collapse at the short end is total:

| live marks at `grass = 1` | 0.4 | 0.5 | 0.7 | **0.95** | 1.2 | 1.6 | 2.5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| bare | 0 | **0** | 2,149 | 43,224 | 11,471 | 0 | 0 |
| sparse | 0 | **0** | 10,341 | 68,319 | 31,808 | 2,487 | 140 |
| meadow | 84 | **0** | 25,464 | 87,515 | 53,852 | 14,924 | 7,421 |
| lush | 9,814 | **22** | 54,972 | 102,569 | 83,893 | 44,325 | 32,933 |

"The land changes every thirty metres" and "there is nothing here" are the same sentence at
the wrong wavelength.

### 3.2 · Two wrong measurements before the right one

Both obeyed [LAWS §10](LAWS.md) — real measurements of the live field through the debug API —
and both were wrong, in the same way.

| attempt | what it measured | how it failed |
|---|---|---|
| 1 | `densityAt` at `regionScale` 1, one number per cover | `gardens.mjs` found two gardens clearing it by a wide margin and planting almost nothing |
| 2 | a 2-D `densityAt` grid over a **60 u disc** | read **0.0913** — planted — for a world with **thirty live marks in it** |
| 3 | **`liveGroundMarks`**, 4 covers × 25 wavelengths | predictions within 0.3% |

Attempt 2 is the sharp one: the ground-mark field only reaches ~30 m, so a 60 u mean is
dominated by a ring the marks never occupy. Both failures are one failure — measuring
something *near* the quantity of interest because it was easier to reach than the quantity
itself — and it is now [LAWS §7](LAWS.md)'s newest amendment: **a number being measured is not
evidence of it being the number you needed.**

The instrument that made attempt 3 possible is [LAWS §12](LAWS.md)'s corollary. `liveMarks`
was added in Phase 3A because a draw count reports 388,000 for the emptiest world and the
fullest alike; it is what let "is anything actually growing here?" become a number.

---

## 4 · The share format, measured

`tools/sharesize.mjs`. The founding constraint of the lane — viewing a garden needs no server
— is only true if a garden fits in a URL.

| garden | payload | full URL |
|---|---:|---:|
| the eighteen leaves alone (id `a`, no title, no note) | 40 | 70 |
| **authored, as shipped, with its note** | **284** | **314** |
| **a typical prose garden** (64-char title, 180-char note) | **378** | **408** |
| worst case the format admits (id 48 / title 200 / note at cap / seed 64) | 1,707 | 1,737 |

The eighteen leaves bit-pack to **11 bytes**; everything above that is `id`, `title`, `note`
and `seed` as UTF-8. Against a 2,000-character working ceiling, a typical garden uses **20%**
of the budget and the worst case the format can express uses **87%**.

No compression, and that is a determinism decision rather than a size one: `CompressionStream`
would satisfy the dependency rule but its output is not specified byte-for-byte, so "the same
garden always yields the same link" would become a hope about zlib versions.

---

## 5 · Three bugs this lane found in itself

Recorded in full, because in each case the *gate* was right and the first reading of it was
wrong.

**1 · A rendering contract read as a world name.** The routing rule for the new share
fragment read `harness || fixture || seed || schema` as "the URL names a world", which made
`?harness=1#g=…` boot the SHIPPED garden while claiming to boot the link's. `gardens.mjs`
reported **a million pixels of difference between a garden and its own share link**, and the
codec was innocent. `?harness=1` is a rendering contract; `?fixture=` / `?seed=` / `?schema=`
/ `#g=` are world names. They are orthogonal. [LAWS §11](LAWS.md), amended.

**2 · A floor that rounded toward the floor.** `FLOOR / density` rounded to the *nearest*
hundredth (the share codec's grid), producing `0.0597` against a floor of `0.06` — a garden
the floor had declared floored and that was not, by four ten-thousandths. Not a wrong number;
a wrong **rounding direction** on a quantity whose whole job is to be an inequality.

**3 · A statistic read before the thing it measures had happened.** `gardens.mjs` first read
`liveGroundMarks` at boot rather than after posing, and reported 30 live marks for a *lush*
garden. That one cost an afternoon chasing a floor bug that did not exist — and then turned
out to be masking a real one (§3.2, attempt 2), which is why it is here rather than in a
comment.

---

## 6 · The charter, principle by principle

| | Phase 3B |
|---|---|
| **§1 real light** | untouched. The gardener chooses hues from authored tables; the clamp is downstream of every one of them. |
| **§2 authored substance** | untouched. `liveMarks` says which marks are alive; nothing in this lane can change what a mark *is*. |
| **§3 one destination** | strengthened. `poles: []` is now **unrepresentable** in the share format rather than merely rejected by the validator. |
| **§4 no rim** | re-audited: 24 adversarial frames, byte-identical to the recorded evidence. |
| **§5 the near field** | untouched. |
| **§6 blacks placed** | held over twelve gardens described in English. 0.00% clipped, every one. |

---

## 6.5 · The live run — 2026-08-06

The corpus is no longer authored. `node tools/record.mjs --live`, model `claude-opus-5`,
prompt `3b.1`, effort `medium`; all twelve recordings carry `source: "live"`. Every gate
re-run over them: `npm test` **114/114**, `tools/floor.mjs` **12/12**, `tools/gardens.mjs`
**84/84**, `tools/identity.mjs` **26/26**.

**The `fallbacks` beta is accepted.** Twelve of twelve calls carried
`anthropic-beta: server-side-fallback-2026-07-01` with `fallbacks: "default"` alongside
`output_config.format`; no 400, and the degradation path never fired.

### Cost and latency, per garden

| | |
|---|---|
| prompt | ~5,540 tokens · **5,469 cached** after the first call |
| answer | 267–542 tokens |
| cost | **$0.0122/garden** ($0.041 for the first in a session, $0.011 after) |
| latency | median 6.9 s · slowest 10.8 s |

A garden is called for once, ever, so that is a world's whole lifetime cost.

### What the live answers changed, and what they exposed

**Four tests failed on the swap, and all four were tests of my fixtures rather than of the
system.** They pinned *which* fields the floor moved, *which* rule the emptiness prompt
broke, and *how* the contradictory prompt resolved — every one a property of an answer I had
written to satisfy the test. The live answers were all correct and all different. That is the
sharpest argument yet for recording live: **an authored corpus lets you over-assert, and the
over-assertion is invisible until something else answers.** All four now assert the
invariant; the reasoning is in the test bodies.

**The floor moved `ground.regionScale` on five of twelve gardens** — always at an extreme,
always where the extreme was the right reading of the prose:

| garden | raw | floored | the sentence |
|---|---|---|---|
| bare-empty-silent | bare/**2.5**, grass 0.20 | 1.25, grass 0.89 | "empty ground going on forever" |
| vast-lonely-plain | bare/**2.5**, grass 0.45 | 1.25, grass 0.89 | "goes on and on" |
| snow-in-winter | bare/**2.2**, grass 0.25 | 1.25, grass 0.89 | "everything frozen over" |
| smoky-ember-dusk | sparse/**1.8** | 1.4 | "dry, dusty" |
| flowering-hedge-maze | lush/**0.5**, grass 0.60 | 0.6, grass 0.67 | "close, enclosed" |

The prompt teaches `regionScale` as a free 0.4–2.5 dial with a floor on `grass` alone. The
measured world has dead zones at *both* ends and a floor that is a joint property of
`(cover, regionScale, grass)`. The model is obeying a prompt that describes a world slightly
wider than the one that exists. Recorded, not fixed: `gardenerPrompt.ts` is a frozen
versioned artifact.

**One stop lost.** No live answer picks `palette.blooms: "frequent"`; declared as
`KNOWN_COVERAGE_GAPS` so a new gap still fails.

---

## 7 · What Phase 3B does NOT close

- **Whether the prompt teaches.** Every recorded fixture in the corpus is `"authored"`, not
  `"live"` — this lane was built without a key. That makes the corpus evidence about the
  endpoint, the validator, the floor, the codec and every gate that reads a response, and
  **not** evidence about what the model says. `tools/smoke.mjs --live` is the only instrument
  that can close it, and `tests/gardener.test.ts` states the boundary in a test name so
  nobody has to infer it.
- **Whether the `fallbacks` beta is accepted.** The endpoint sends it and degrades — retrying
  once without it on a 400 that names it — because it could not be verified from here. The
  degradation is tested; the beta is not.
- **Rate limiting worth the name.** Token caps, a body-size limit, a per-IP window and a
  concurrency guard, all per-isolate. Enough that a bored person cannot run up a bill; not
  enough for a determined one. Anything better needs shared state, and shared state is a
  database.
- **The floor's spawn assumption.** `GROUND_MARKS` is measured at the authored spawn on the
  shipped seed. That is where every prose garden wakes — prose carries no seed and no spawn —
  so the guarantee holds exactly where it is applied, and a `?seed=` garden is outside it.
  `probeSpawn` is still unbuilt; `tools/probe.mjs` remains the way a fixture gets one.
- **Phones.** A plain message, as v1 did. Not a smaller version of this experience.

---

# BASELINE-V2 — Phase 3A appendix: the schema, measured

Phase 3A deliverable: a garden DESCRIPTION a language model could write, a deterministic
world built from it, validation as the trust boundary, and six canonical gardens standing
as the regression surface for everything after this lane. No LLM, no network, no new look.

The design argument is [`SCHEMA.md`](SCHEMA.md) and it is where to start; this file is what
the harness says about it.

Captured **2026-08-04/05**, Apple silicon, headed Chromium on a real GPU, WebGPU backend,
**2560×1600 @ DPR 2** (1280×800 CSS), seed `"the-garden-v2"` for all six fixtures, ultra
only. Reproduce:

```bash
npm test                                 # 35 schema + validation checks, no browser needed
npm run dev
node tools/reach.mjs                     # every schema field must move the picture
node tools/probe.mjs --corpus            # where each garden's witness should wake
node tools/makeshots.mjs --corpus        # six derived manifests
for f in authored sparse-meadow dense-wooded bloom-heavy minimal maximal; do
  node tools/shotset.mjs --both --fixture $f
  node tools/verify.mjs --fixture $f
done
node tools/sheet.mjs --corpus --label dusk
node tools/sheet.mjs --corpus --label night
node tools/rimsweep.mjs --fixture maximal --t 0
node tools/rimsweep.mjs --fixture maximal --t 780
node tools/profile.mjs --shot grove-walk --frames 1800 --t 780 --fixture maximal
```

**The six-sheet set is the deliverable.** Dusk: [`shots/dusk-sheet.png`](shots/dusk-sheet.png) ·
[`shots/sparse-meadow/dusk-sheet.png`](shots/sparse-meadow/dusk-sheet.png) ·
[`shots/dense-wooded/dusk-sheet.png`](shots/dense-wooded/dusk-sheet.png) ·
[`shots/bloom-heavy/dusk-sheet.png`](shots/bloom-heavy/dusk-sheet.png) ·
[`shots/minimal/dusk-sheet.png`](shots/minimal/dusk-sheet.png) ·
[`shots/maximal/dusk-sheet.png`](shots/maximal/dusk-sheet.png). Night sheets sit beside each.

---

## 0 · The authored world is byte-identical, and here is what that rests on

The corpus contains the Phase 2.6 world expressed as a schema. It must render **byte-identical**
to the build that preceded this lane — the schema proving it can describe what we already
shipped — and that claim is made four ways, three of them against files written **before** a
line of `schema.ts` existed:

| evidence | result |
|---|---|
| `pole-wide` at DPR 2, full resolution, diffed against a still kept aside before the lane began — re-checked after the refactor, after the `liveMarks` instrumentation, and after the `mood.air` fix | **0 / 4,096,000 px differ, maxΔ 0**, four times |
| `crest` at t = T_SETTLE, full resolution, after the `mood.air` fix — the frame most exposed to a change in extinction | **0 / 4,096,000 px differ** |
| The **24 rim-sweep frames** (12 adversarial poses × both endpoints), re-shot and diffed full-resolution against the pre-lane captures | **24/24 IDENTICAL** |
| Both **contact sheets** — composites of all 28 framed stills — diffed against the pre-lane sheets | **0 / 4,062,648 px differ**, both endpoints |
| `tests/authored.test.ts`: every resolved number against the shipped constant under `Object.is` | **17 checks pass** |

The `mood.air` row matters more than it looks: the fix in §4b routed extinction through the
schema, and `settled` is ×1.0 — so `HAZE_DENSITY * 1 === HAZE_DENSITY` had to be exact for the
authored world to survive a change to the haze integral. It is, and §0's first rule is why.

And the arithmetic version is the one worth reading, because it says *why* rather than
*whether*: resolving the authored schema is an **identity**, not an interpolation that lands
well. Every continuous field is a multiplier or a bias whose authored value is exactly 1 or
exactly 0; every allometric exponent is `pow(h / H_AUTHORED, k)` with `h = H_AUTHORED`; every
discrete field is an enum whose authored stop *is* the shipped literal. There is no
floating-point argument to make. SCHEMA.md §5.

> **A methodological note, because it is a real limitation of the record.** The 28 framed
> stills in `shots/dusk` and `shots/night` were regenerated **in place** partway through this
> lane, before their full-resolution diffs had been taken. The three lines of evidence above
> are all against files that survived that overwrite — the rim sweep, the two sheets, and one
> full-resolution still kept aside at the start. The sheets cover all 28 frames but at a 4×
> downsample; the 24 rim-sweep frames and `pole-wide` are full-resolution byte proofs. It is
> strong evidence and it is not the 28 full-resolution diffs it should have been.

---

## 1 · Determinism — 336/336, six gardens, no exceptions

```
                     A cold-boot   B path-indep   C step-count   D time
authored                  14/14         14/14         14/14      14/14
sparse-meadow             14/14         14/14         14/14      14/14
dense-wooded              14/14         14/14         14/14      14/14
bloom-heavy               14/14         14/14         14/14      14/14
minimal                   14/14         14/14         14/14      14/14
maximal                   14/14         14/14         14/14      14/14
```

Six fixtures × 56 checks, **336/336 at tolerance 0**. This is the gate that gets no
annotations and no conditionals: a value target is a grade and can be argued about per
garden, but determinism is a LAW, and a world description does not get to buy its way out of
byte-identity.

Phase 3A gave it three new ways to fail:

- **The world is now chosen at boot from a URL.** `?fixture=`, `?seed=` and `?schema=` are
  read once, before the engine exists, and installed with `setWorld`. There is deliberately
  no `setSchema` on the debug API: a world that could be replaced in flight would be a world
  with a history, which is exactly what check B forbids.
- **Seeds are derived per world rather than hashed at module load.** `STREAM` became
  `streamsFor(seed)`, and the four terrain lattice seeds, the three field seeds and every
  suffix now come out of `worldFor`. Check A is what proves the derivation is not
  order-dependent.
- **Two hot paths cache through a subscription.** `heightFor` and `densityAt` read their
  seeds from a module local refreshed by `onWorld`, because a property lookup per octave is
  not affordable at 388,000 marks per re-tile. A stale cache would show as a world that
  changed shape after the first tile built — which is what check B walks through fourteen
  poses to catch.

### The gate needs the machine to itself, and this is the first time that has been written down

One sweep of the six was run **concurrently with a CPU-heavy image job** over 168 PNGs, and it
reported two failures: `A/valley-floor` at **8 pixels, maxΔ 1**, and `D/crest` at 13 pixels.
Re-run alone, both fixtures passed 56/56 twice each — four clean runs.

That is worth recording rather than quietly re-running, because it qualifies a claim this
project has made since Phase 1. **Byte-identity holds on a machine that is not sharing its
GPU**, and the failure mode under contention has a signature: a handful of pixels at maxΔ 1.
An engine bug does not look like that. Both of the real ones this gate has caught were
structural — a canopy that vanished, an ember that broadcast — because engine history changes
what is DRAWN, not the last bit of a few pixels. The 8-pixel signature is a scheduling
artefact somewhere below this code, and the honest form of the guarantee is: *bit-identical,
and the gate is an instrument that needs an idle machine the same way the frame-cost metric
needs an interleaved comparison.*

---

## 2 · Value structure — the whole corpus, both endpoints

Rec.709 luma on sRGB bytes, `tools/levels.mjs`. Same yardstick as [`SIGNATURES.md`](SIGNATURES.md),
the v1 baseline, and every phase before this one. `clip` columns are the WORST of the fourteen,
not the mean.

| fixture | air | t | p1/p50/p99 | midtone% | spread | clip blk/wht | sat | p50≥55 | mid≥30% |
|---|---|---|---|---|---|---|---|---|---|
| **authored** | settled | dusk | 27/54/153 | 34.9 | 99 | **0.00**/0.15 | 0.44 | 4/14 | 11/14 |
| **authored** | settled | night | 17/36/150 | 14.9 | 114 | **0.00**/0.25 | 0.39 | 2/14 | 3/14 |
| sparse-meadow | clear ×0.7 | dusk | 31/54/174 | 32.9 | **121** | **0.00**/0.17 | 0.55 | **7/14** | 10/14 |
| sparse-meadow | clear ×0.7 | night | 18/39/186 | **19.2** | **147** | **0.00**/0.29 | 0.36 | 2/14 | 3/14 |
| dense-wooded | hazy ×1.4 | dusk | 30/56/152 | 37.2 | 96 | **0.00**/0.15 | 0.43 | 6/14 | 11/14 |
| dense-wooded | hazy ×1.4 | night | 18/38/151 | 15.6 | 113 | **0.00**/0.26 | 0.42 | 2/14 | 3/14 |
| bloom-heavy | settled | dusk | 28/56/159 | 37.6 | 103 | **0.00**/0.14 | 0.36 | 6/14 | 11/14 |
| bloom-heavy | settled | night | 17/36/154 | 14.7 | 118 | **0.00**/0.25 | 0.42 | 2/14 | 3/14 |
| minimal | clear ×0.7 | dusk | 28/51/143 | **31.3** | 93 | **0.00**/0.14 | 0.48 | 5/14 | 7/14 |
| minimal | clear ×0.7 | night | 17/35/142 | **14.2** | 108 | **0.00**/0.25 | 0.39 | 1/14 | 3/14 |
| maximal | misted ×1.9 | dusk | 31/57/157 | **39.1** | 100 | **0.00**/0.15 | 0.44 | **9/14** | 11/14 |
| maximal | misted ×1.9 | night | 18/38/156 | 16.4 | 118 | **0.00**/0.26 | 0.43 | 2/14 | 3/14 |
| *v2 references* (5) | — | — | 8/77/226 | 44.8 | 149 | 0.79/0.00 | 0.52 | — | — |

**`mood.air` is the loudest field in the schema and it is not the one anybody would guess.**
`maximal` clears `p50 ≥ 55` in **9 of 14** frames — better than any other garden in the corpus
and more than twice the authored world's 4 — because misted air at ×1.9 fills the frame with
lit haze. `minimal`, at ×0.7, is the only fixture to drop a frame below the mid-tone target it
would otherwise have held. Neither is a content effect: it is the air.

**Blacks: 0.00% in all 168 stills.** Six gardens, twelve endpoints, and not one frame clips
black. That is [LAWS §6](LAWS.md) being structural rather than lucky — the black lift sits
after the tone curve, so no path through the output transform can reach 0, and no description
can reach the output transform.

**The pole survives every garden.** `pole-wide` bright-spread at dusk: 177–181 across all six.
At night: 196–199 across all six. The [ref-05 conditional](LOOK.md) — mid-tone mass may fall
below 30% at night *only if* the spread reaches ≥ 160 in pole-facing wides — is met by every
fixture, including the one whose entire content is bare ground and a single light.

### The prediction this lane got wrong, and what it means

[`SCHEMA.md`](SCHEMA.md) §7 was written before the corpus was rendered, and it predicted that
`sparse-meadow` and `minimal` would **miss** the dusk `p50 ≥ 55` and mid-tone targets — on the
reasoning that a garden asked to be nearly empty has less to catch the light.

It is the wrong way round, and the measurement is unambiguous. `sparse-meadow` clears
`p50 ≥ 55` in **7 of 14** frames against the authored world's 4, and carries the widest
bright-spread in the corpus (121 dusk / 147 night against 99 / 114). `minimal` — bare ground,
no groves, no landmark, ONE pole — manages 5/14 and holds 31.3% mid-tone mass.

The mechanism is the one [BASELINE-V2 has recorded since Phase 2.6](#), stated from the other
end: **foliage occludes sky, and sky is where the p50 lives.** Phase 2.6 watched `p50 ≥ 55`
fall from 7/14 to 4/14 while adding a canopy and a 26 m tree, and reported it rather than
tuning around it. The corpus now confirms the same relationship by running the experiment
backwards — take the content away and the number comes back — which is a stronger form of the
claim than the original observation was.

So the honest reading of the `p50 ≥ 55` target is not "the sparse gardens fail it". It is that
**the target measures how much sky is in frame**, and it has been in tension with the vault
since the vault existed. It is reported per fixture and tuned around in none of them.

### The corpus is a colour-clamp test, and the clamp held

`bloom-heavy` and `maximal` both run `palette.blooms: 'abundant'` — the bloom hues own **40%**
of the anchor table against the authored 16%. Every one of those marks still goes through
`anchoredMarkColor`, and the result is a garden that reads as flowered rather than as neon:
saturation mean **0.36** on `bloom-heavy` at dusk, which is the *lowest* in the corpus and well
under the reference mean of 0.52. [LAWS §9](LAWS.md)'s clamp is applied at the one point where
a seed becomes a colour, and no description can reach past it. It is worth saying plainly that
`maximal`'s crowns at 40% bloom read as confetti at 1:1 — that is what the description asked
for, and the point is that it is ugly *inside the discipline* rather than out of it.

---

## 3 · No rim — swept on the fullest garden, both endpoints

Twelve adversarial poses × two endpoints on `maximal`, plus the night sweep on `minimal`,
`tools/rimsweep.mjs`. **No world edge in any of the 36**, and none in the 168 framed stills.
Gradient bands only.

The two fixtures are the two opposite stresses. `maximal` runs `mood.air: 'misted'` — ×1.9 on
extinction, the thickest air any description can ask for, and thick air is the condition under
which a fade band can stop covering a field's boundary. `minimal` runs `clear` at ×0.7 with
almost nothing planted, so the dissolution has the least to hide behind of any world the schema
can describe, and the ground still runs out past visibility rather than stopping.

The schema reaches this system through exactly one field, and it is a **density** rather than a
distance. `GROUND_RADIUS`, the fade bands, the camera-centred mesh and the fog target that *is*
`skyColor` are all unreachable from a description — which is what makes "no rim" a property of
the engine rather than a property of the six gardens that happen to be in the corpus.

---

## 4 · Performance — and the heap measurement v1 was owed

`tools/profile.mjs`, walking the corridor grove at the deep-night endpoint. Three fixtures ×
three runs each, **interleaved** — LAWS §7, learned expensively in Phase 2.6.

| | authored | maximal | minimal |
|---|---|---|---|
| triangles | 3,315,500 | **3,315,500** | 3,315,500 |
| instances drawn | 388,000 | **388,000** | 366,000 |
| draw calls | 12 | **12** | 9 |
| frame p50 / p95 / p99 | 8.3 / 9.0–9.1 / 9.3 ms | 8.3 / **9.1** / 9.3–9.4 ms | 8.3 / 9.0–9.1 / 9.3 ms |
| heap growth, GROSS | +2.2 … +6.2 MB | +1.3 … +13.1 MB | +2.1 … +3.3 MB |
| heap growth, **RETAINED** | **+0.4 MB** | **+0.4 MB** | **+0.4 MB** |

One of the three interleaved rounds landed on the metric's **other stable branch** — p95
16.6–16.7 ms and 50–152 frames over 16.7 ms, *for all three fixtures at once*. That is the
display dropping to 60 Hz, not a cost: the round is internally consistent and the rounds either
side of it are not. It is [LAWS §7](LAWS.md)'s bistability caught live, and it is the argument
for interleaving in one observation — run sequentially, that round would have been whichever
fixture happened to occupy it.

**The emptiest garden costs what the fullest one does, and that is the design rather than a
surprise.** Every fixture submits the same instance buffers; a retired mark is a zero-scale
degenerate, not an absent one. That is precisely what makes an acceptance multiplier free and
what stops any description from allocating anything ([SCHEMA.md §0](SCHEMA.md)). `minimal`'s
three fewer draw calls are the grand tree's crown, trunk and dust — the one thing in the
schema that adds or removes an OBJECT rather than changing an acceptance.

It also means the draw count says nothing about how full a garden is, so `__garden.info()`
now reports `liveGroundMarks` / `liveFloraMarks` / `liveTrunks` beside it. Measured standing
at the corridor grove entry:

| fixture | live ground marks | live flora marks | trunks | instances drawn |
|---|---|---|---|---|
| authored | 18,439 | 35,606 | 29 | 388,000 |
| sparse-meadow | 0 | 3,616 | 7 | 366,000 |
| dense-wooded | 29,062 | 40,955 | 39 | 388,000 |
| bloom-heavy | 48,992 | 35,798 | 27 | 388,000 |
| minimal | 0 | 0 | 0 | 366,000 |
| maximal | 13,379 | 40,334 | 38 | 388,000 |

**`ground.regionScale` moves the regions; it is not a density dial** — and the two rows that
look wrong are the proof. `sparse-meadow` reports zero ground marks *at this spot* while its
contact sheet plainly shows grass at the spawn: its `regionScale` of 1.6 stretches the field to
a 304 u wavelength, and the corridor lands inside a bare region. `maximal` reports fewer than
`authored` for the mirror-image reason — `regionScale` 0.7 gives a 133 u wavelength, and the
corridor lands in a lean patch of a lush garden. Both are the region field doing exactly what
it says. A garden described as lush is not lush everywhere, and that is the difference between
a region field and a slider.

### RETAINED heap, by forced collection — and what it says about the Phase 2.6 hitch

Owed from the v1 lane and paid here. `usedJSHeapSize` alone is **gross**: it counts everything
allocated since the last collection, so a run that churns 10 MB of scratch and frees all of it
reports the same growth as a run that leaks 10 MB. Phase 2.6 reported *"the heap grows ~10 MB
across a run"* and named the flora tile build as the suspect — a hypothesis its instrument
could not distinguish from ordinary churn. `profile.mjs` now forces a collection either side of
the measurement window (`--js-flags=--expose-gc`, taken by this tool only so the flag list that
renders a gated frame is unchanged) and reports both.

**Nine runs, three fixtures, and retained growth is +0.4 MB in every single one** — while gross
growth ranges from +2.1 to +9.9 MB *within the same fixture*. The Phase 2.6 heap growth is a
**garbage rate, not a leak**, and gross was never evidence of anything: it varies 5× run to run
on identical work, because what it actually measures is where the collector happened to be.

That does not retire the hitch — this session saw 0, 1 and 2 frames over 16.7 ms in three
consecutive `authored` runs, matching Phase 2.6's 0–2, and the worst frame reached 41.6 ms
against a p99 of 4.8. It sharpens the diagnosis: the fix is to **amortise the tile build**, not
to hunt a leak, and there is now an instrument that can tell the difference.

---

## 4b · The bug this lane found in itself, and the instrument built to catch the next one

**`mood.air` resolved perfectly and reached nothing.**

Every link in the chain was right except the last. `worldFor` computed
`HAZE_DENSITY × AIR_SCALE[air]`. `__garden.resolved()` reported it. `tests/authored.test.ts`
asserted it under `Object.is`. The fixtures declared it — `maximal` asked for misted air at
×1.9, `minimal` for clear at ×0.7. And `atmosphere.ts` went on reading the constant from
`config.ts`, so all six gardens rendered at one extinction, a tone table was computed, and a
no-rim sweep was published describing itself as *"the thickest air a description can ask for"*.

This is [LAWS §11](LAWS.md)'s Phase 2.6 amendment arriving one level up. That amendment says a
look-dev override a measuring tool silently drops **does not fail — it agrees with you**. A
schema field that reaches nothing is the same failure with a longer chain and a better
disguise: unlike a dropped `--look`, it is visible and correct at every point you would think
to check. Being right about the value is not evidence of being wired to anything.

So the check cannot be *is the value right*. It has to be **does changing it change the
picture**, which is the one question that cannot be accidentally satisfied.
[`tools/reach.mjs`](tools/reach.mjs) boots the authored world, boots it again with one field
moved across its full legal range, and diffs. **All 19 fields now reach**; the tables in §2 and
§3 and the sweeps in §3 are all post-fix.

**The tool then lied about three fields, and both mistakes were mine.** `groves.character` and
`groves.scale` reported INERT at `grove-walk` — a pose standing at the mouth of the *authored*
corridor grove, which is blended in with `max`, so switching the seeded grove field off changes
nothing there. Measured 170 u further out, the same change takes trunks from 451 to 1. And
`species.blooms` reported INERT everywhere, because moving it across its whole range changes
**61 marks of 0.03–0.07 m** in a 130 m field, and no single frame contains them.

The first is a framing error; the second is a real limit of a pixel-based instrument. So the
tool reports three states rather than two — pixels moved, *world* moved but not this frame
(checked against `liveMarks`), or neither — and only the third fails. The general form is the
lesson the tool exists to enforce, turned on itself: **a negative result is only evidence if
the instrument could have produced a positive one.**

---

## 5 · The charter, principle by principle

| LOOK.md | where Phase 3A moved it |
|---|---|
| §1 real light, unreal garden | Unmoved, and now unmovable in a new way. No light, no grade constant and no clamp bound is addressable from a description. Six gardens, one lighting model. |
| §2 the mark is the unit | Deepened by being made describable: species mix is four numbers, and none of them is a count. What prose can change is which marks are KEPT, never how many are drawn. |
| §3 one destination | Made structural. The pole array is ordered by RANK and rank owns gain, so no description can produce two equal lights; `poles: []` is one of the three things the validator refuses outright. The one-pole case keeps a cross-light so its marks still have a lit and a shadow side. |
| §4 no rim | Re-audited on the thickest air the schema can ask for and the emptiest world it can describe. Clean at both. The mechanisms are unreachable; `mood.air` is a density, never a distance. |
| §5 one substance | Untouched. Star count, shell radius and the four particulate layers are budget decisions and stay engine-owned. |
| §6 darkness is placed | 0.00% black clip in all 168 stills. The strongest version of this the project has measured. |

---

## 6 · What Phase 3B inherits

**Closed by Phase 3A:** the world is no longer a file of constants — it is a description, a
validator and a resolver, with the seam sitting exactly where a model will plug into it. The
retained-heap blind spot is closed. The corpus exists. And there is now an instrument
(`tools/reach.mjs`) for the failure mode where a field is correct everywhere except where it
matters.

**Still open, in the order they will hurt:**

1. **No shadows.** Fourth phase running. Unchanged and still the largest look gap.
2. **No GPU-time instrument.** The frame budget's real margin is still unmeasured; §4's p95
   figures are a PASS and not a margin. Now measured across six gardens that all sit at the
   same reading, which tells you the metric is saturated rather than that the gardens are free.
3. **Single-frame hitches, 0–2 per 1,800.** Diagnosis sharpened to a garbage rate in the tile
   build. Amortising the build is the fix.
4. **A description cannot make the world cheaper.** Arity is engine-owned, which is what makes
   the schema safe — and it means `minimal` pays `maximal`'s bill. If a future lane wants a
   description to buy back frame budget, that is a capacity decision and it needs a rule, not
   a schema field.
5. **`p50 ≥ 55` is a measure of how much sky is in frame.** §2 shows it moving with content
   across six gardens. Either the target is re-derived against a corpus rather than against
   five reference paintings, or it is retired.
6. **The corpus shares one seed.** Deliberate — it is what makes the sheets a comparison — but
   it means nothing in this lane tested a schema against terrain it was not written for.
7. **The determinism gate is sensitive to a shared machine** (§1). Documented now, but not
   distinguished automatically: a run under contention and a run with an engine bug both exit
   1. The signatures differ — 8 pixels at maxΔ 1 versus a structural change — and nothing in
   the harness reads that difference yet.
8. **`regionScale` is the one schema field whose effect is positional rather than global.**
   §4's table shows why that is confusing: a lush garden can have a lean corridor. It is
   honest and it is hard to describe in prose, which is a warning about the field rather than
   about the corpus.

---

# BASELINE-V2 — refinement, measured

Phase 2.6 deliverable: trunks that curve the way v1's did, a canopy stippled fine enough to
have depth in it, a garden of trees that are not all the same tree, one grand tree to stand
under, and a ground layer that reads as grass rather than as broken glass. This file is what
the harness says. Phase 2.5's numbers are kept in full below, Phase 2's below that, and
Phase 1's below that — the comparison is most of the story.

Captured **2026-08-04/05**, Apple silicon, headed Chromium on a real GPU, WebGPU backend,
**2560×1600 @ DPR 2** (1280×800 CSS), seed `"the-garden-v2"`, ultra only — no quality tiers,
one shipped configuration ([LAWS §11](LAWS.md)). Reproduce:

```bash
npm run dev
node tools/makeshots.mjs                 # the shot list is DERIVED, and the vault pose moved
node tools/shotset.mjs --both            # 28 stills: 14 poses x {dusk, night}
node tools/levels-image.mjs shots/dusk --label dusk
node tools/levels-image.mjs shots/night --label night
node tools/verify.mjs                    # 56 determinism checks
node tools/profile.mjs --shot grove-walk --frames 1800 --t 780   # worst case
node tools/rimsweep.mjs --t 0
node tools/rimsweep.mjs --t 780
node tools/grain.mjs                     # the LAWS §10 table
```

Contact sheets: [`shots/dusk-sheet.png`](shots/dusk-sheet.png) ·
[`shots/night-sheet.png`](shots/night-sheet.png). Rim audits:
[`shots/rimsweep-dusk-sheet.png`](shots/rimsweep-dusk-sheet.png) ·
[`shots/rimsweep-night-sheet.png`](shots/rimsweep-night-sheet.png).

A/Bs, every one through the same harness at the same seed and the same `t`:

| sheet | what it decides |
|---|---|
| [`shots/ab/grass-*.png`](shots/ab/) | the three ground-mark directions at kneeling distance |
| [`shots/ab/dab-size-*.png`](shots/ab/) | crown dab size, Phase 2.5 vs Phase 2.6 |
| [`shots/ab/trunk-curvature-*.png`](shots/ab/) | the belly-bow, on and off |
| [`shots/ab/hierarchy-*.png`](shots/ab/) | uniform sizes and no landmark, vs graded and grand |
| [`shots/ab/before-after-26-*.png`](shots/ab/) | the whole pass, at both endpoints |
| [`shots/ab/crops/`](shots/ab/crops/) | **the 1:1 crops the decisions were actually taken on** |

The crops are not a nicety. Phase 2.5 recorded that a contact sheet is not a softness test;
Phase 2.6 found the same thing twice over — `trunk=straight` and `trunk=bowed` are nearly
one picture at sheet scale and unmistakable at 1:1, and the trunk bow's segment count is a
decision that exists *only* at 1:1.

---

## 1 · Determinism — 56/56, through three new ways to break it

```
A - cold-boot reproducibility        14/14 identical
B - path independence                14/14 identical to cold boot
C - step-count independence @ t      14/14 identical at 60 steps
D - time is pure AND not constant    14/14 reproducible at t=780, 99.9-100% of pixels moved
```

Phase 2.6 added three things that could each have made this fail:

- **A singleton object outside the tile system.** The grand tree is built once and never
  rebuilt, which makes path independence trivial rather than maintained — but only if its
  one upload lands. Check B is what proves it did: it renders every shot after visiting
  thirteen others, and a first upload that failed would show as a missing tree.
- **A commit removed.** The grand tree's clouds were dropped from the commit-every-tick
  discipline (§4 below, and DECISIONS). That is precisely the class of change the Phase 2
  stale-GPU bug punished, so the gate was re-run against it specifically.
- **Two vertex-stage displacements**, on trunks and on blades. Both are pure functions of
  geometry and a per-instance attribute — no time, no camera history — so checks C and D are
  untouched.

---

## 2 · Value structure — both endpoints

Rec.709 luma on sRGB bytes, `tools/levels-image.mjs`. Same yardstick as
[`SIGNATURES.md`](SIGNATURES.md), the v1 baseline, and every phase before this one.

### The headline

| corpus | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 references** (5 images) | 8 / 77 / 226 | **44.8** | **149** | 0.79 / 0.00 | 66 / 83 / 92 | 0.524 / 0.915 |
| **v2 garden 2.6 — dusk** (14 shots) | 27 / 54 / 153 | **34.9** | **99** | **0.00 / 0.03** | 62 / 68 / 39 | 0.444 / 0.638 |
| **v2 garden 2.6 — night** (14 shots) | 17 / 36 / 150 | **14.9** | **114** | **0.00 / 0.05** | 43 / 44 / 26 | 0.393 / 0.712 |
| v2 garden 2.5 — dusk | 28 / 55 / 155 | 35.4 | 101 | 0.00 / 0.03 | 62 / 68 / 40 | 0.447 / 0.638 |
| v2 garden 2.5 — night | 17 / 37 / 153 | 15.0 | 116 | 0.00 / 0.05 | 43 / 44 / 27 | 0.393 / 0.719 |
| v2 garden 2.0 — dusk | 26 / 52 / 168 | 34.3 | 116 | 0.00 / 0.00 | 64 / 62 / 38 | 0.424 / 0.628 |
| **v1 baseline** (12 shots) | 4 / 21 / 63 | **2.1** | **42** | 0.01 / 0.00 | 10 / 25 / 21 | 0.326 / 0.672 |

**The grade is held, not improved, and that was the target.** Phase 2.6 is a form pass: it
adds foliage, a 26 m tree and 3.8× the ground marks to frames whose value structure was
already graded, and every mean moves by less than a byte — dusk mid-tone 35.4 → **34.9**,
night 15.0 → **14.9**, blacks still 0.00% in all twenty-eight.

**Where it did move, it moved for a structural reason and the reason is measured.** A denser
canopy occludes more bright sky, so `grove-walk` loses 3 points of p50; the per-knob
decomposition is in [`DECISIONS.md`](DECISIONS.md) Part B. Nothing here is a lighting change:
no light, no palette entry, no grade constant was touched in this pass.

### Dusk (t = 0) — per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 26/67/245 | **52.5** | **178** | 0.00/0.05 | 0.305 |
| east-rumour-wide | 26/53/129 | 32.3 | 76 | 0.00/0.00 | 0.564 |
| south-rumour-wide | 28/52/123 | 32.8 | 71 | 0.00/0.00 | 0.530 |
| kneel-marks | 24/39/91 | **33.1** | 52 | 0.00/0.00 | 0.559 |
| under-canopy | 20/39/100 | 8.6 | 61 | 0.00/0.00 | 0.514 |
| grove-walk | 25/52/189 | **31.8** | 137 | 0.00/0.02 | 0.274 |
| horizon-grazing | 24/52/183 | 39.7 | 131 | 0.00/0.01 | 0.374 |
| crest | 40/84/252 | 70.0 | 168 | 0.00/0.15 | 0.253 |
| valley-floor | 29/61/225 | 44.9 | 164 | 0.00/0.02 | 0.281 |
| sky-up | 23/31/48 | 0.2 | 17 | 0.00/0.00 | 0.559 |
| ground-detail | 25/53/94 | **36.2** | 41 | 0.00/0.00 | 0.577 |
| dusk-band | 26/51/115 | 33.4 | 64 | 0.00/0.00 | 0.468 |
| star-field | 23/38/94 | 8.0 | 56 | 0.00/0.00 | 0.675 |
| orbit-high | 43/86/251 | 65.9 | 165 | 0.00/0.12 | 0.288 |
| **mean** | 27/54/153 | 34.9 | 99 | 0.00/0.03 | 0.444 |

### Night (t = T_SETTLE = 780 s) — per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 17/51/249 | 31.4 | **198** | 0.00/0.11 | 0.521 |
| east-rumour-wide | 16/33/133 | 7.2 | 100 | 0.00/0.00 | 0.317 |
| south-rumour-wide | 16/28/104 | 2.8 | 76 | 0.00/0.00 | 0.274 |
| kneel-marks | 16/22/48 | 0.4 | 26 | 0.00/0.00 | 0.285 |
| under-canopy | 16/27/91 | 2.3 | 64 | 0.00/0.00 | 0.350 |
| grove-walk | 18/36/217 | 17.5 | **181** | 0.00/0.05 | 0.422 |
| horizon-grazing | 16/37/199 | 21.9 | **162** | 0.00/0.03 | 0.387 |
| crest | 22/65/252 | 47.7 | **187** | 0.00/0.25 | 0.635 |
| valley-floor | 17/45/241 | 25.2 | **196** | 0.00/0.04 | 0.455 |
| sky-up | 16/25/82 | 1.8 | 57 | 0.00/0.00 | 0.259 |
| ground-detail | 16/25/52 | 0.5 | 27 | 0.00/0.00 | 0.329 |
| dusk-band | 16/29/96 | 8.9 | 67 | 0.00/0.00 | 0.328 |
| star-field | 16/23/80 | 1.7 | 57 | 0.00/0.00 | 0.317 |
| orbit-high | 25/58/252 | 40.0 | **194** | 0.00/0.23 | 0.620 |
| **mean** | 17/36/150 | 14.9 | 114 | 0.00/0.05 | 0.393 |

### Against the definition of done

| target | result |
|---|---|
| **DUSK** — mid-tone mass ≥ 30% in wides | **8/8.** pole-wide 52.5, crest 70.0, orbit-high 65.9, valley-floor 44.9, dusk-band 33.4, south-rumour 32.8, east-rumour 32.3, **grove-walk 31.8** — the tightest in the set, and the one the crown refinement is paid for out of. |
| **DUSK** — bright-pole spread ≥ 120, pole-facing wide | `pole-wide` **178** (2.5: 179). crest 168, orbit-high 165, valley-floor 164, grove-walk 137, horizon-grazing 131 all clear it. |
| **DUSK** — blacks clipped ≤ 0.5% | **0.00% in all 14** — structurally guaranteed ([LAWS §6](LAWS.md)). |
| **NEAR-FIELD** — mid-tone ≥ 30% at t = 0 without facing a pole | **`kneel-marks` 33.1%, `ground-detail` 36.2%.** Down from 36.4/38.5: a blade that is dark at the root and dissolved at the tip contributes less light than a solid shard, and the first grass build cost 3.3 points more than this before the ramp was tuned back (DECISIONS Part D). |
| **NIGHT** — ref-05 conditional: mid-tone MAY fall below 30% ONLY IF spread ≥ 160 in pole-facing wides | **Met.** `pole-wide` **198**, `valley-floor` **196**, `orbit-high` **194**, `crest` **187**, `grove-walk` **181**, `horizon-grazing` **162**. Mid-tone 14.9% against ref 05's 16.0. |
| **NIGHT** — blacks clipped ≤ 0.5% | **0.00% in all 14.** |
| **BIT-IDENTITY** — the grade must survive a form pass | **56/56**, and the grade survived: every corpus mean moves by less than one byte. |
| **GRAIN** — the LAWS §10 table must still hold | **LIVE σ 2.18, STILL σ 4.80 bytes** at viewing scale. No grain constant was touched; re-measured because the frame it is measured on changed. |

**The one target that got worse: `p50 ≥ 55`, 7/14 → 4/14.** pole-wide 67, crest 84,
orbit-high 86, valley-floor 61 clear it; `south-rumour`, `grove-walk` and `ground-detail`
each fell from exactly 55 to 52–53. It has never been met in full — Phase 2 managed 5/14,
Phase 2.5 7/14 — and the mechanism here is the same one the mid-tone table records: more
foliage and a landmark in frame occlude bright sky. It is reported rather than tuned around,
because the alternative was thinning the canopy this pass exists to thicken.

---

## 3 · No rim — re-audited at both endpoints

Twelve adversarial poses × two endpoints, `tools/rimsweep.mjs`. **No world edge in any of
the 24**, and none in the 28 framed stills. Gradient bands only.

Phase 2.6 gave the audit two new ways to fail and it found neither: a 26 m object visible
from far outside the flora field (its own fade radius is 900 u, so what removes it from a
frame is the haze integral rather than a field boundary — at 0.00578/u the air has taken 98%
of it by 675 u), and a ground layer at 3.8× the density, whose tiling boundary would show as
a ring if `GMARK_FADE_BAND` were not doing its job.

---

## 4 · Performance — the refinement, priced

`tools/profile.mjs`, walking through the corridor grove at the deep-night endpoint — the
densest content the engine carries, while moving, which is when the two most expensive
things it does actually happen.

| | Phase 2.5 | **Phase 2.6** |
|---|---|---|
| triangles | 1,334,360 | **3,315,500** |
| marks | 153,500 | **388,000** |
| draw calls | 9 | **12** |
| frame p50 / p95 / p99 | 8.3 / 9.0 / 9.3 ms | **8.3 / 9.0 / 9.3 ms** |
| CPU p50 / p95 / p99 | 0.70 / 0.90 / 3.00 ms | **1.10 / 1.60 / 4.80 ms** |
| frames over 16.7 ms, per 1,800 | 0 | **0 – 2** (three runs: 1, 2, 0) |

Both configurations measured on the same machine in the same session, interleaved three
times each — see the false bisection in [`DECISIONS.md`](DECISIONS.md) for why that
precaution is now standard here.

**Where the geometry went:**

| layer | marks | tris each | triangles |
|---|---|---|---|
| ground marks (blades) | 105,000 | 9 | 945,000 |
| flora marks (crowns, tufts, blooms) | 261,000 | 8 | 2,088,000 |
| grand crown | 22,000 | 8 | 176,000 |
| trunks (450 + the grand one) | 451 | 140 | 63,140 |
| terrain mesh | — | — | 43,360 |

Particulates, unchanged in kind: 26,000 stars, 20,580 ground dust, 3,250 motes, 6,620 canopy
dust (6,300 tiled + 320 in the grand vault).

**2.5× the geometry for +0.7 ms of CPU p95 and no measurable change in frame p95.** The three
extra draw calls are the grand tree's crown, trunk and dust.

**The regression worth naming: single-frame hitches.** Phase 2.5 measured zero frames over
16.7 ms in 1,800; Phase 2.6 measures 0–2 across three runs, with worst-frame CPU of 30–41 ms
against a p99 of 4.8. That shape — a p99 well inside budget with a rare very long frame — is
a JS-side spike, not a GPU cost, and the heap grows ~10 MB across a run. The flora tile build
does substantially more work per rebuild than it did (the fixed-arity crown loop now draws
18 × 560 × 9 values per tile), which is the obvious first place to look. Amortising the tile
build across frames is Phase 3's.

**2.7 ms was being spent re-uploading 22,000 immutable marks every frame**, and removing it
took CPU p50 from 3.80 to 1.00 ms. The full argument is in DECISIONS; the short version is
that `MarkCloud.commit`'s unconditional re-upload exists to defeat a bug whose precondition
is a cloud that changes after being drawn, and the grand tree has no such precondition.

### The instrument has a known blind spot

On a ProMotion display the frame-delta metric is **bistable**: it reads 8.3 ms while the GPU
makes the 120 Hz deadline and 33.3 ms when it misses, with nothing in between. LAWS §7
already held that rAF deltas cannot show headroom. The sharper statement, learned the
expensive way this pass, is that they cannot show **margin**: *"p95 9.0 ms"* means *"under
8.33 ms of GPU, by an unknown amount"*, and it is not evidence of half a budget spare.

`__garden.cpuMs()` instruments the CPU side and is why the 2.7 ms upload was findable at all.
**There is no GPU-time instrument in this harness**, and that is now a named gap rather than
an oversight — the honest reading of the table above is that the CPU cost is measured and the
GPU cost is bounded but not measured.

---

## 4b · The bug this lane found in itself, and the instrument built to catch the next one

**`mood.air` resolved perfectly and reached nothing.**

Every link in the chain was right except the last. `worldFor` computed
`HAZE_DENSITY × AIR_SCALE[air]`. `__garden.resolved()` reported it. `tests/authored.test.ts`
asserted it under `Object.is`. The fixtures declared it — `maximal` asked for misted air at
×1.9, `minimal` for clear at ×0.7. And `atmosphere.ts` went on reading the constant from
`config.ts`, so all six gardens rendered at one extinction, a tone table was computed, and a
no-rim sweep was published describing itself as *"the thickest air a description can ask for"*.

This is [LAWS §11](LAWS.md)'s Phase 2.6 amendment arriving one level up. That amendment says a
look-dev override a measuring tool silently drops **does not fail — it agrees with you**. A
schema field that reaches nothing is the same failure with a longer chain and a better
disguise: unlike a dropped `--look`, it is visible and correct at every point you would think
to check. Being right about the value is not evidence of being wired to anything.

So the check cannot be *is the value right*. It has to be **does changing it change the
picture**, which is the one question that cannot be accidentally satisfied.
[`tools/reach.mjs`](tools/reach.mjs) boots the authored world, boots it again with one field
moved across its full legal range, and diffs. **All 19 fields now reach**; the tables in §2 and
§3 and the sweeps in §3 are all post-fix.

**The tool then lied about three fields, and both mistakes were mine.** `groves.character` and
`groves.scale` reported INERT at `grove-walk` — a pose standing at the mouth of the *authored*
corridor grove, which is blended in with `max`, so switching the seeded grove field off changes
nothing there. Measured 170 u further out, the same change takes trunks from 451 to 1. And
`species.blooms` reported INERT everywhere, because moving it across its whole range changes
**61 marks of 0.03–0.07 m** in a 130 m field, and no single frame contains them.

The first is a framing error; the second is a real limit of a pixel-based instrument. So the
tool reports three states rather than two — pixels moved, *world* moved but not this frame
(checked against `liveMarks`), or neither — and only the third fails. The general form is the
lesson the tool exists to enforce, turned on itself: **a negative result is only evidence if
the instrument could have produced a positive one.**

---

## 5 · The charter, principle by principle

| LOOK.md | where Phase 2.6 moved it |
|---|---|
| §1 real light, unreal garden | Unmoved by design. No light, no palette entry and no grade constant was touched; every change is form. The realism stayed in the physics. |
| §2 the mark is the unit | Deepened. The mark count more than doubled and the mark got *smaller* — which is the pointillist direction, and it is the first pass where the crown mark count is **derived from a coverage target** rather than drawn. |
| §3 one destination | Held, and given company of a different kind. The grand tree is a landmark you walk **under**; the poles remain the only things you walk **toward** and never reach. It stands 7 m off the sightline precisely so it frames the destination instead of eating it. |
| §4 no rim | Re-audited at both endpoints with two new ways to fail. Clean. |
| §5 one substance | Extended into the grand vault: 320 specks, so the biggest crown in the world is not the only one with no lit air in it. |
| §6 darkness is placed | Structurally unchanged and measurably unchanged — 0.00% black clip in all 28, every corpus mean within a byte. |

---

## 6 · What Phase 3 inherits

**Closed by Phase 2.6:** straight trunks, dab size, uniform tree sizes, the glass-shard
ground layer, and a vault shot that had quietly stopped testing the vault.

**Still open, in the order they will hurt:**

1. **No shadows.** The largest look gap for the third phase running, and the case is now
   strongest: a canopy that closes overhead is a canopy that would throw a dappled floor,
   and a 26 m tree is a thing that should lie across the meadow.
2. **No GPU-time instrument.** The frame budget's real margin is unmeasured (§4). Everything
   that follows will be spending against a number nobody can see.
3. **Single-frame hitches, 0–2 per 1,800.** CPU-side, tile-rebuild-shaped. The fix is to
   amortise the flora tile build across frames rather than to shrink it.
4. **`p50 ≥ 55` at dusk, 4/14.** Never met in full by any phase. It is a real tension with
   the canopy: foliage occludes sky, and sky is where the p50 lives.
5. **Distance-graded fineness has a lock on it.** The obvious next lever for spending frame
   budget is coarser far trees — and it cannot be done in the tile builder without making a
   tile's content depend on where the camera was when it was built, which is the history
   LAWS §2 forbids. It needs the tile grid to rebuild on ring change first.
6. **The grand tree is one object with one authored position.** It works, and it is the only
   thing in the flora layer that is not a field. A second one would need a rule, not a
   second constant.

---

# BASELINE-V2 — Phase 2.5 appendix: the look pass, measured

Phase 2.5 deliverable: the Phase 2 garden with its marks softened into dabs, a cosmic
register in the near field, a grain that can actually be seen, and a dusk that moves every
minute. This file is what the harness says. Phase 2's numbers are kept in full below, and
Phase 1's below that — the comparison is most of the story.

Captured **2026-08-03**, Apple silicon, headed Chromium on a real GPU, WebGPU backend,
**2560×1600 @ DPR 2** (1280×800 CSS), seed `"the-garden-v2"`, ultra only — no quality
tiers, one shipped configuration ([LAWS §11](LAWS.md)). Reproduce:

```bash
npm run dev
node tools/shotset.mjs --both            # 28 stills: 14 poses x {dusk, night}
node tools/levels-image.mjs shots/dusk --label dusk
node tools/levels-image.mjs shots/night --label night
node tools/verify.mjs                    # 56 determinism checks
node tools/profile.mjs --shot grove-walk --frames 900 --t 780   # worst case
node tools/rimsweep.mjs --dpr 1 --t 0
node tools/rimsweep.mjs --dpr 1 --t 780
node tools/grain.mjs                     # the LAWS §10 table
node tools/easing.mjs                    # the per-minute drift table
```

Contact sheets: [`shots/dusk-sheet.png`](shots/dusk-sheet.png) ·
[`shots/night-sheet.png`](shots/night-sheet.png).
Before/after, the same fourteen poses through the same harness:
[`shots/ab/sheet-dusk-phase2.png`](shots/ab/sheet-dusk-phase2.png) vs
[`shots/ab/sheet-dusk-phase25.png`](shots/ab/sheet-dusk-phase25.png), and the same pair at
night — plus 28 per-pose side-by-sides in [`shots/ab/before-after-*.png`](shots/ab/).
Softness A/B: [`shots/ab/softness-*.png`](shots/ab/). Rim audits:
[`shots/rimsweep-dusk-sheet.png`](shots/rimsweep-dusk-sheet.png) ·
[`shots/rimsweep-night-sheet.png`](shots/rimsweep-night-sheet.png).

---

## 1 - Determinism - 56/56, with three new ways to break it

```
A - cold-boot reproducibility        14/14 identical
B - path independence                14/14 identical to cold boot
C - step-count independence @ t      14/14 identical at 60 steps
D - time is pure AND not constant    14/14 reproducible at t=780, 97-100% of pixels moved
```

Phase 2.5 added three things that could each have made this fail, and the checks that
would have caught them are worth naming:

- **Motes that MOVE.** The first thing in this world with motion of its own. Its position
  is closed-form in `t`, so check C (12 steps = 60 steps at a pinned `t`) and check D both
  pass. An integrated velocity would have failed both.
- **A post stack.** Defocus and bloom are pure functions of the frame — no accumulation, no
  reprojection — so they cost nothing here. A TAA-class resolve would have failed check C.
- **A CSS-pixel grain cell.** `grainPixel` is driven by the renderer's pixel ratio, which is
  fixed per capture, so the grain field is still a pure function of `(screen position, t)`.

---

## 2 - Value structure - both endpoints

Rec.709 luma on sRGB bytes, `tools/levels-image.mjs`. Same yardstick as
[`SIGNATURES.md`](SIGNATURES.md), the v1 baseline, the Phase 1 skeleton and Phase 2.

### The headline

| corpus | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 references** (5 images) | 8 / 77 / 226 | **44.8** | **149** | 0.79 / 0.00 | 66 / 83 / 92 | 0.524 / 0.915 |
| **v2 garden 2.5 - dusk** (14 shots) | 28 / 55 / 155 | **35.4** | **101** | **0.00 / 0.03** | 62 / 68 / 40 | 0.447 / 0.638 |
| **v2 garden 2.5 - night** (14 shots) | 17 / 37 / 153 | **15.0** | **116** | **0.00 / 0.05** | 43 / 44 / 27 | 0.393 / 0.719 |
| v2 garden 2.0 - dusk | 26 / 52 / 168 | 34.3 | 116 | 0.00 / 0.00 | 64 / 62 / 38 | 0.424 / 0.628 |
| v2 garden 2.0 - night | 18 / 34 / 163 | 15.3 | 129 | 0.00 / 0.01 | 45 / 41 / 25 | 0.400 / 0.770 |
| v2 skeleton (Phase 1, 10 shots) | 35 / 58 / 181 | 41.2 | 123 | 0.00 / 0.00 | 71 / 69 / 45 | 0.394 / 0.597 |
| **v1 baseline** (12 shots) | 4 / 21 / 63 | **2.1** | **42** | 0.01 / 0.00 | 10 / 25 / 21 | 0.326 / 0.672 |

**Dusk improved on every column the charter cares about while getting softer**, which was
the thing most at risk: mid-tone 34.3 -> **35.4**, p50 52 -> **55**, saturation 0.424 ->
**0.447**, blacks still 0.00% in all fourteen. The softness pass was engineered not to
change the light — wrapped diffuse is normalised so it redistributes a mark's light rather
than adding any — and the measurement is the check on that claim.

**The mean bright-spread fell 116 -> 101 and that is not a regression.** It is the far-field
defocus doing its job: p99 comes down in frames whose highlight was a cluster of 1-3 pixel
marks at the horizon, which is exactly the aliasing the defocus exists to remove. Where the
spread is a claim about a POLE it went up — `pole-wide` 168 -> **179** at dusk, 193 ->
**198** at night — and those are the frames the target is stated on.

### Dusk (t = 0) - per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 26/67/246 | **52.1** | **179** | 0.00/0.05 | 0.304 |
| east-rumour-wide | 26/53/130 | 32.8 | 77 | 0.00/0.00 | 0.565 |
| south-rumour-wide | 28/55/130 | 36.1 | 75 | 0.00/0.00 | 0.525 |
| kneel-marks | 25/42/92 | **36.4** | 50 | 0.00/0.00 | 0.567 |
| under-canopy | 22/36/85 | 3.1 | 49 | 0.00/0.00 | 0.530 |
| grove-walk | 31/55/215 | **33.6** | 160 | 0.00/0.04 | 0.269 |
| horizon-grazing | 24/49/185 | 38.9 | 136 | 0.00/0.01 | 0.375 |
| crest | 39/84/252 | 69.9 | 168 | 0.00/0.15 | 0.253 |
| valley-floor | 29/61/225 | 45.0 | 164 | 0.00/0.02 | 0.282 |
| sky-up | 23/31/48 | 0.2 | 17 | 0.00/0.00 | 0.559 |
| ground-detail | 26/55/95 | **38.5** | 40 | 0.00/0.00 | 0.585 |
| dusk-band | 26/51/115 | 33.7 | 64 | 0.00/0.00 | 0.470 |
| star-field | 23/38/102 | 10.1 | 64 | 0.00/0.00 | 0.679 |
| orbit-high | 43/86/251 | 66.0 | 165 | 0.00/0.12 | 0.288 |
| **mean** | 28/55/155 | 35.4 | 101 | 0.00/0.03 | 0.447 |

### Night (t = T_SETTLE = 780 s) - per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 16/51/249 | 31.4 | **198** | 0.00/0.11 | 0.519 |
| east-rumour-wide | 16/33/133 | 7.2 | 100 | 0.00/0.00 | 0.318 |
| south-rumour-wide | 16/29/109 | 2.9 | 80 | 0.00/0.00 | 0.286 |
| kneel-marks | 16/23/50 | 0.4 | 27 | 0.00/0.00 | 0.300 |
| under-canopy | 16/28/105 | 3.3 | 77 | 0.00/0.00 | 0.290 |
| grove-walk | 18/41/235 | 17.4 | **194** | 0.00/0.07 | 0.440 |
| horizon-grazing | 16/36/201 | 21.8 | **165** | 0.00/0.03 | 0.382 |
| crest | 22/65/252 | 47.7 | **187** | 0.00/0.25 | 0.635 |
| valley-floor | 17/45/241 | 25.2 | **196** | 0.00/0.04 | 0.454 |
| sky-up | 16/25/82 | 1.8 | 57 | 0.00/0.00 | 0.259 |
| ground-detail | 16/26/53 | 0.5 | 27 | 0.00/0.00 | 0.341 |
| dusk-band | 16/29/96 | 8.9 | 67 | 0.00/0.00 | 0.329 |
| star-field | 16/23/84 | 1.8 | 61 | 0.00/0.00 | 0.322 |
| orbit-high | 25/58/252 | 40.1 | **194** | 0.00/0.23 | 0.620 |
| **mean** | 17/37/153 | 15.0 | 116 | 0.00/0.05 | 0.393 |

### Against the definition of done

| target | result |
|---|---|
| **DUSK** - bright-pole spread >= 120, pole-facing wide | `pole-wide` **179** (Phase 2: 168). `crest` 168, `orbit-high` 165, `valley-floor` 164, `grove-walk` 160 all clear it. |
| **DUSK** - mid-tone mass >= 30% in wides | **8/8, for the first time.** pole-wide 52.1, east-rumour 32.8, south-rumour 36.1, dusk-band 33.7, crest 69.9, valley-floor 45.0, orbit-high 66.0, and **grove-walk 33.6** - the one shot Phase 2 missed (29.2). |
| **DUSK** - p50 >= 55 | 7/14, up from Phase 2's 5: pole-wide 67, crest 84, orbit-high 86, valley-floor 61, grove-walk 55, ground-detail 55, south-rumour 55. Still missed by 2-4 in east-rumour (53) and dusk-band (51). |
| **DUSK** - blacks clipped <= 0.5% | **0.00% in all 14** - structurally guaranteed ([LAWS §6](LAWS.md)). |
| **NEAR-FIELD** - mid-tone >= 30% at t = 0 without facing a pole | **`kneel-marks` 36.4%, `ground-detail` 38.5%.** Down from 39.5/40.5, and the decomposition in DECISIONS attributes -3.1 of that to the feather removing coverage: a soft-edged blade lets more of the dark ground through than a hard one. Both clear the target with 6+ points to spare. |
| **NIGHT** - ref-05 conditional: mid-tone MAY fall below 30% ONLY IF spread >= 160 in pole-facing wides | **Met.** `pole-wide` **198**, `valley-floor` **196**, `orbit-high` **194**, `grove-walk` **194**, `crest` **187**, `horizon-grazing` **165**. Mid-tone 15.0% against ref 05's 16.0. |
| **NIGHT** - blacks clipped <= 0.5% | **0.00% in all 14.** |
| **SOFTNESS** - the endpoint grades must still pass after the softness pass | **Both do, and dusk is better than before it.** This was the brief's stop condition and it is the reason wrapped diffuse is normalised. |
| **GRAIN** - LIVE perceptible at normal viewing, STILL heavier, both in LAWS | **LIVE σ 2.2 bytes, STILL σ 4.8 bytes** at viewing scale, measured by `tools/grain.mjs`. Phase 2 shipped 0.91 and 1.88. Table in [LAWS §10](LAWS.md). |
| **EASING** - no minute's change ~zero, no minute dominates | **3.12%-4.21% per simulated minute, max/min 1.3×.** Phase 2: 0.86%-5.17%, 6.0×. |

**The one number that got worse.** Highlight clip at deep night, 0.03% -> **0.25%** on
`crest` (0.00% -> 0.15% at dusk). It is the lens bloom widening the pole cores past the
roll-off shoulder, it was priced rather than discovered — bloom strength came down from
0.42 to 0.30 for it, at no measurable cost to spread or mid-tone — and only blacks are
gated. It stays on the watch list it was already on.

---

## 3 - No rim - re-audited at both endpoints

**No world edge in any of the 28 stills, or in either 12-pose adversarial sweep.**

Re-run in full because Phase 2.5 added three things that could each have drawn one:

- **The far-field defocus** blurs across depth discontinuities, and a depth-weighted blur
  is a classic way to manufacture a halo at exactly the horizon. The sweep's 8° long lens
  on the horizon and the plan-downs from 400 u and 1200 u show a gradient band and nothing
  else at both `t = 0` and `t = 780`.
- **The mote field is finite** (170 u square). It fades to nothing over the outer 36% like
  every other finite field in this world, and the far-out poses find air, not an edge.
- **The lens bloom** could have drawn a bright line along the terrain silhouette. It does
  not: it is thresholded above the sky and the terrain never reaches the threshold.

---

## 4 - Performance - the softness and the cosmic register, priced

900 frames per run, DPR 2 (2560×1600), walking at sprint speed through the corridor grove,
**with the post stack on**, at both endpoints. The brief asked specifically for the worst
case, which is `t = T_SETTLE`: the most stars revealed, the most motes out, the poles at
their highest gain.

| run | frame p50/p95/p99 | worst | CPU p50/p95/p99 | CPU worst | >16.7 ms | re-centres / re-tiles |
|---|---|---|---|---|---|---|
| grove-walk, walking, **t = 780** | 8.3 / **8.8** / 9.3 ms | 9.4 ms | 0.70 / 0.90 / 3.10 ms | 6.0 ms | **0** | 12 / 9 |
| grove-walk, walking, t = 0 | 8.3 / **9.1** / 9.2 ms | 9.3 ms | 0.70 / 0.90 / 2.80 ms | 6.3 ms | **0** | 12 / 9 |

**p95 = 8.8 ms in the densest grove at the worst moment of the drift, with the new post
stack, target < 16.7 ms — met, and zero frames over 16.7 ms in 1,800 measured frames.**

The frame deltas are **vsync-bound** at 120 Hz, so 8.3 ms is the measurement floor rather
than the cost; `__garden.cpuMs()` exists for that reason and reports **CPU p95 0.90 ms,
unchanged from Phase 2** despite 39% more geometry and two more particulate layers. The
CPU p99/worst figures are tile rebuilds, still the only spikes in the profile. Heap growth
over 15 s of walking: +7.7 MB, flat across runs.

What Phase 2.5 spent, and on what:

| system | instances | triangles | draw calls |
|---|---|---|---|
| terrain (polar clipmap) | — | 43,360 | 1 |
| ground marks | 27,500 | 220,000 | 1 |
| flora marks (crowns, tufts, blooms) | 126,000 | 1,008,000 | 1 |
| trunks | 450 | 4,500 | 1 |
| sky substance (stars) | 26,000 | — | 1 |
| ground substance (dust) | 20,580 | — | 1 |
| **motes** (new) | 3,250 | — | 1 |
| **canopy dust** (new) | 6,300 | — | 1 |
| sky shell | — | ~6,900 | 1 |
| **total** | **210,080** | **~1,282,760** | **9** |

Triangles are up 39% (920 k -> 1.28 M), almost all of it the crown re-balance; draw calls
7 -> 9, one per new particulate layer. The post stack costs two full-resolution passes plus
a mip chain and does not show above the vsync floor. Alpha-to-coverage on the feathered
marks costs nothing measurable, which is the point of choosing it over transparency: every
mark still renders opaque-queue with depth write.

---

## 5 - The charter, principle by principle

| | principle | status |
|---|---|---|
| §1 | **THE WITNESS** | Unchanged and better served: the near field now has motes at arm's length and lit bloom patches to walk between, which are scale cues a bare meadow did not have. |
| §2 | **THE VAULT** | **Arriving, and now made of the substance.** Canopy dust puts the particulate inside the crown volumes, so the vault is not a lid over a field of marks — it is more of the same field. Full vault walls are still Phase 3. |
| §3 | **THE LIGHT POLE** | `pole-wide` spread **179** at dusk / **198** at night, both up on Phase 2. The lens bloom widens the destination the way a lens does rather than the way a gain does. |
| §4 | **NO RIM** | **Met, re-audited adversarially at both endpoints** against three new ways to draw one. |
| §5 | **ONE SUBSTANCE** | **The strongest it has been.** `Particulate` now has four instantiations — sky, ground, motes, canopy — differing in constructor arguments. From grass fleck to star to firefly to the dust inside a crown, one implementation. |
| §6 | **LUMINOUS DARKNESS** | Dusk 35.4% mid-tone at zero black clip, up on Phase 2's 34.3 and on the skeleton's 41.2 by a smaller margin than before; night falls to 15.0 and buys it with spreads of 165-198. The drift between them now moves every minute of the way. |

---

## 6 - What Phase 3 inherits

Working and load-bearing, in addition to everything Phase 2 handed over:

- **The look-dev switch** ([LAWS §11](LAWS.md)) and `tools/ab.mjs`. Any future look decision
  is two builds and one sheet, and the losers stay runnable as long as the record does.
- **`SoftMarkLightingModel`** — a real lighting model, so a fourth light or a shadow pass
  reaches the marks without a second implementation of the dusk.
- **The per-mark feather attribute.** A new species chooses mass or silhouette per mark, and
  a shadow pass will want exactly that distinction.
- **A measured grain, a measured easing curve and a measured sensitivity model** — three
  constants that used to be taste and are now fits with tools attached.

Named gaps, in the order they matter:

1. **Still no shadows.** Dappled light under a canopy is most of what makes a grove read as
   a place, and the softness pass strengthens the case: a crown that reads as a mass is a
   crown that would take a dappled light. A 153,500-instance shadow pass is the perf
   question, and the profile says there is room.
2. **Two dusk wides sit 2-4 points under `p50 >= 55`** (east-rumour 53, dusk-band 51).
   Phase 2 had four; the flora-palette taste pass it named is still unspent.
3. **Saturation 0.447 vs the references' 0.524.** Improving every phase (0.326 -> 0.394 ->
   0.424 -> 0.447), still short, still the same taste pass.
4. **Highlight clip 0.25% at deep night**, up from 0.03%. Priced, under the black-clip
   allowance, on the watch list.
5. **Alpha-to-coverage caps the feather at 4 samples.** `MARK_FEATHER_MAX` stops at 0.78
   because a wider band starts resolving as dither rather than as gradient. A genuinely
   diffuse dab needs either more samples or a different technique.
6. **`sky-up` and `star-field` stay deep and pole-free by design** — the two shots that
   measure what the sky does alone.

---
---

# BASELINE-V2 — Phase 2 appendix: the garden, measured

*Superseded by the Phase 2.5 record above. Kept in full because the softness, cosmic,
grain and easing decisions are all stated as deltas against these numbers, and a delta
against a deleted baseline is an assertion. The contact sheets this section refers to were
moved to [`shots/phase2/`](shots/phase2/) when the current ones were re-shot; the
reproducible before/after is [`shots/ab/sheet-dusk-phase2.png`](shots/ab/), rendered from
today's build through the look-dev switch (LAWS §11).*

Phase 2 deliverable: a garden of marks, groves and three poles, drifting from dusk to deep
night as a pure function of time. This file is what the harness says about it. Phase 1's
numbers are kept below as an appendix — the comparison is most of the story.

Captured **2026-08-03**, Apple silicon, headed Chromium on a real GPU, WebGPU backend,
**2560×1600 @ DPR 2** (1280×800 CSS), seed `"the-garden-v2"`, ultra only — no quality
tiers. Reproduce:

```bash
npm run dev
node tools/makeshots.mjs                 # derive the 14 poses from the live world
node tools/shotset.mjs --both            # 28 stills: 14 poses × {dusk, night}
node tools/levels-image.mjs shots/dusk --label dusk
node tools/levels-image.mjs shots/night --label night
node tools/verify.mjs                    # 56 determinism checks
node tools/profile.mjs --shot grove-walk --frames 900
node tools/rimsweep.mjs --dpr 1 --t 0
node tools/rimsweep.mjs --dpr 1 --t 780
```

Contact sheets: [`shots/phase2/dusk-sheet.png`](shots/phase2/dusk-sheet.png) ·
[`shots/phase2/night-sheet.png`](shots/phase2/night-sheet.png) — the same fourteen poses,
side by side, was the deliverable image.

---

## 1 · Determinism — 56/56

```
A · cold-boot reproducibility        14/14 identical
B · path independence                14/14 identical to cold boot
C · step-count independence @ t      14/14 identical at 60 steps
D · time is pure AND not constant    14/14 reproducible at t=780, 99.9–100% of pixels moved vs dusk
```

Check **D** is new in Phase 2 and makes two claims at once, deliberately: the same shot at
the same `t` is byte-identical, **and** the same shot at `t = 0` differs from
`t = T_SETTLE`. A world that ignored time entirely would pass the first alone. Check **C**
also stopped being trivial — in Phase 1 nothing was temporal, so step-count independence
was free; now it is a real assertion that pinning `t` stops the clock and that the grain is
a function of `t` rather than of frames rendered.

**The gate earned its keep twice.** It caught a stale-GPU-upload bug that made
`under-canopy` render its entire canopy from a cold boot and nothing but trunks when
reached via another pose — with the CPU-side buffers hashing identical in both, so it was
invisible from JavaScript. Full post-mortem in [`DECISIONS.md`](DECISIONS.md).

---

## 2 · Value structure — both endpoints

Rec.709 luma on sRGB bytes, `tools/levels-image.mjs`. Same yardstick as
[`SIGNATURES.md`](SIGNATURES.md), the v1 baseline and the Phase 1 skeleton.

### The headline

| corpus | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 references** (5 images) | 8 / 77 / 226 | **44.8** | **149** | 0.79 / 0.00 | 66 / 83 / 92 | 0.524 / 0.915 |
| **v2 garden — dusk** (14 shots) | 26 / 52 / 168 | **34.3** | **116** | **0.00 / 0.00** | 64 / 62 / 38 | 0.424 / 0.628 |
| **v2 garden — night** (14 shots) | 18 / 34 / 163 | **15.3** | **129** | **0.00 / 0.01** | 45 / 41 / 25 | 0.400 / 0.770 |
| v2 skeleton (Phase 1, 10 shots) | 35 / 58 / 181 | 41.2 | 123 | 0.00 / 0.00 | 71 / 69 / 45 | 0.394 / 0.597 |
| **v1 baseline** (12 shots) | 4 / 21 / 63 | **2.1** | **42** | 0.01 / 0.00 | 10 / 25 / 21 | 0.326 / 0.672 |

Two things to read off this. **The night row sits almost exactly on reference 05** — the
deep-night starfield ref, at midtone 16.0 and p50 18 — which is the corpus member it is
supposed to resemble. And **dusk is 2.0 points of mid-tone mass and 6 points of p50 below
the Phase 1 skeleton**: 109,000 dark solids standing on the ground subtract more light than
the region tint adds back. That cost is named and priced in the gaps below rather than
graded away.

### Dusk (t = 0) — per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 25/65/233 | **50.7** | **168** | 0.00/0.00 | 0.313 |
| east-rumour-wide | 24/53/121 | 33.5 | 68 | 0.00/0.00 | 0.567 |
| south-rumour-wide | 28/54/121 | 33.0 | 67 | 0.00/0.00 | 0.515 |
| kneel-marks | 26/45/107 | **39.5** | 62 | 0.00/0.00 | 0.569 |
| under-canopy | 17/34/97 | 5.0 | 63 | 0.00/0.00 | 0.483 |
| grove-walk | 25/50/172 | 29.2 | 122 | 0.00/0.00 | 0.283 |
| horizon-grazing | 21/37/150 | 37.3 | 113 | 0.00/0.00 | 0.392 |
| crest | 34/83/250 | 66.9 | 167 | 0.00/0.00 | 0.257 |
| valley-floor | 31/59/195 | 43.2 | 136 | 0.00/0.00 | 0.285 |
| sky-up | 24/31/47 | 0.1 | 16 | 0.00/0.00 | 0.560 |
| ground-detail | 27/57/106 | **40.5** | 49 | 0.00/0.00 | 0.586 |
| dusk-band | 26/51/115 | 34.1 | 64 | 0.00/0.00 | 0.470 |
| star-field | 24/40/101 | 10.7 | 61 | 0.00/0.00 | 0.656 |
| orbit-high | 44/86/249 | 66.9 | 163 | 0.00/0.00 | 0.294 |
| **mean** | 26/52/168 | 34.3 | 116 | 0.00/0.00 | 0.424 |

### Night (t = T_SETTLE = 780 s) — per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | sat mean |
|---|---|---|---|---|---|
| pole-wide | 18/49/242 | 28.6 | **193** | 0.00/0.02 | 0.542 |
| east-rumour-wide | 17/33/122 | 5.6 | 89 | 0.00/0.00 | 0.326 |
| south-rumour-wide | 17/28/84 | 1.7 | 56 | 0.00/0.00 | 0.298 |
| kneel-marks | 16/22/249 | 11.1 | 227 | 0.00/0.02 | 0.271 |
| under-canopy | 16/22/60 | 0.7 | 38 | 0.00/0.00 | 0.265 |
| grove-walk | 19/32/201 | 14.2 | **169** | 0.00/0.01 | 0.447 |
| horizon-grazing | 16/25/158 | 19.4 | 133 | 0.00/0.00 | 0.381 |
| crest | 23/62/251 | 45.1 | **189** | 0.00/0.03 | 0.667 |
| valley-floor | 18/43/227 | 22.4 | **184** | 0.00/0.00 | 0.473 |
| sky-up | 16/23/42 | 0.5 | 19 | 0.00/0.00 | 0.275 |
| ground-detail | 16/30/251 | 16.3 | 221 | 0.00/0.03 | 0.343 |
| dusk-band | 17/29/94 | 7.9 | 65 | 0.00/0.00 | 0.340 |
| star-field | 16/22/56 | 0.6 | 34 | 0.00/0.00 | 0.337 |
| orbit-high | 26/57/251 | 40.5 | **194** | 0.00/0.03 | 0.638 |
| **mean** | 18/34/163 | 15.3 | 129 | 0.00/0.01 | 0.400 |

### Against the definition of done

| target | result |
|---|---|
| **DUSK** · bright-pole spread ≥ 120, pole-facing wide | `pole-wide` **168** — met. `crest` 167, `orbit-high` 163, `valley-floor` 136, `grove-walk` 122 all clear it too. |
| **DUSK** · mid-tone mass ≥ 30% in wides | `pole-wide` 50.7 ✓, `east-rumour` 33.5 ✓, `south-rumour` 33.0 ✓, `dusk-band` 34.1 ✓, `crest` 66.9 ✓, `valley-floor` 43.2 ✓, `orbit-high` 66.9 ✓. `grove-walk` 29.2 ✗ (short by 0.8, and it is a grove interior rather than a wide). |
| **DUSK** · p50 ≥ 55 | met in 5/14 wides+near (`pole-wide` 65, `crest` 83, `orbit-high` 86, `valley-floor` 59, `ground-detail` 57). Missed by 1–5 in `east-rumour` 53, `south-rumour` 54, `dusk-band` 51, `grove-walk` 50. |
| **DUSK** · blacks clipped ≤ 0.5% | **0.00% in all 14** — met with the entire margin. |
| **NIGHT** · the ref-05 conditional: mid-tone MAY fall below 30% ONLY IF spread ≥ 160 in pole-facing wides | **Met.** Every pole-facing wide clears 160: `pole-wide` **193**, `orbit-high` **194**, `crest` **189**, `valley-floor` **184**, `grove-walk` **169**. Mid-tone falls to 15.3% mean — against ref 05's 16.0. |
| **NIGHT** · stars visibly strengthened | **Met.** Reveal threshold sweeps 0.22 → 1.0 (population ×4.5) and gain ×2. `star-field` p99 goes 101 → 56 as the sky drains while the field itself densifies; the sheets show it directly. |
| **NIGHT** · blacks clipped ≤ 0.5% | **0.00% in all 14** — met. |
| **NEAR-FIELD** · mid-tone ≥ 30% at t = 0 *without facing the primary pole* — the luminous-marks proof | **Met: `kneel-marks` 39.5%, `ground-detail` 40.5%**, both aimed at −X, the one bearing with no pole in it (primary −Z, east +X, south +Z), both with bright-pole spread ≤ 62, i.e. genuinely no pole in frame. |

**A note on how that last one was arrived at.** Measured first with the primary pole in
shot, `kneel-marks` passed at 30.0% and proved nothing — the pole was doing the work. The
pose was re-aimed off every pole and the number went **up**, to 39.5%. That is the
luminous-marks claim actually holding: the lit minority plus the region tint carry a
near-field frame on their own.

---

## 3 · No rim — audited at both endpoints

**No world edge in any of the 28 stills, or in either of the two 12-pose adversarial
sweeps.**

The sweep now runs at both `t = 0` and `t = T_SETTLE`, because haze deepens 1.5× and the
sky drains toward black across the drift: a rim hidden by dusk haze could perfectly well
reappear when the horizon band goes dark. It does not. The hardest poses — an 8° lens on
the horizon, plan-down from 1200 u, 2400 u outside the corridor, the deepest bowl looking
out — show a gradient band and nothing else at both times.

Two Phase 2 additions could each have introduced a rim and neither did:

- **The mark fields are finite** (≈ 22 m for ground marks, 75 m for flora). They fade by
  shrinking to nothing over the outer band rather than stopping, and the region field tints
  the terrain itself, so what continues past the marks is the meadow they described.
- **Groves are blobs**, so their edges are places you walk out of rather than a boundary of
  the world.

---

## 4 · Performance — the budget content had to fit inside

900 frames per run, DPR 2 (2560×1600), **919,860 triangles · 109,000 marks · 7 draw calls**,
walking at sprint speed through the corridor grove (the densest content the engine carries).

| run | frame p50/p95/p99 | worst | CPU p50/p95/p99 | CPU worst | >16.7 ms | re-centres / re-tiles |
|---|---|---|---|---|---|---|
| grove-walk, walking, t = 0 | 8.3 / **9.0** / 9.3 ms | 9.4 ms | 0.60 / 0.90 / 3.30 ms | 5.7 ms | **0** | 12 / 9 |
| grove-walk, walking, t = 780 | 8.3 / **9.3** / 9.4 ms | 9.4 ms | 0.50 / 1.00 / 2.90 ms | 5.0 ms | **0** | 12 / 9 |
| pole-wide, static, t = 0 | 8.3 / 8.8 / 9.3 ms | 9.3 ms | 0.40 / 0.70 / 1.20 ms | 1.4 ms | 0 | 0 / 0 |

**p95 = 9.0 ms walking through the densest grove, target < 16.7 ms — met with ~46%
headroom, and zero frames over 16.7 ms in 2,700 measured frames.**

Content did **not** spend the Phase 1 headroom. Phase 1 measured CPU p95 0.80 ms on 43,360
triangles; Phase 2 measures **0.90 ms on 919,860** — a 21× increase in geometry for a 0.1 ms
increase in CPU cost per frame. Three things bought that:

- **7 draw calls total.** Everything that grows is two instanced meshes plus a trunk mesh.
- **The octahedron.** 8 triangles per mark instead of 20 — a 2.5× budget multiplier for a
  difference invisible at the distances marks are seen.
- **Modular tile addressing.** Crossing a boundary rebuilds one row of tiles, not the field.

The same qualifications as Phase 1 apply and are worth repeating: the frame deltas are
**vsync-bound** at 120 Hz, so 8.3 ms is the measurement floor rather than the cost —
`__garden.cpuMs()` exists because of that. And the CPU p99/worst figures are tile rebuilds,
now the only spikes in the profile.

Instance and draw budget actually used:

| system | instances | triangles | draw calls |
|---|---|---|---|
| terrain (polar clipmap) | — | 43,360 | 1 |
| ground marks | 27,500 | 220,000 | 1 |
| flora marks (crowns, tufts, blooms) | 81,500 | 652,000 | 1 |
| trunks | 450 | 4,500 | 1 |
| sky substance (stars) | 26,000 | — | 1 |
| ground substance (dust) | 20,580 | — | 1 |
| sky shell | — | ~6,900 | 1 |
| **total** | **156,030** | **~926,760** | **7** |

---

## 4b · The bug this lane found in itself, and the instrument built to catch the next one

**`mood.air` resolved perfectly and reached nothing.**

Every link in the chain was right except the last. `worldFor` computed
`HAZE_DENSITY × AIR_SCALE[air]`. `__garden.resolved()` reported it. `tests/authored.test.ts`
asserted it under `Object.is`. The fixtures declared it — `maximal` asked for misted air at
×1.9, `minimal` for clear at ×0.7. And `atmosphere.ts` went on reading the constant from
`config.ts`, so all six gardens rendered at one extinction, a tone table was computed, and a
no-rim sweep was published describing itself as *"the thickest air a description can ask for"*.

This is [LAWS §11](LAWS.md)'s Phase 2.6 amendment arriving one level up. That amendment says a
look-dev override a measuring tool silently drops **does not fail — it agrees with you**. A
schema field that reaches nothing is the same failure with a longer chain and a better
disguise: unlike a dropped `--look`, it is visible and correct at every point you would think
to check. Being right about the value is not evidence of being wired to anything.

So the check cannot be *is the value right*. It has to be **does changing it change the
picture**, which is the one question that cannot be accidentally satisfied.
[`tools/reach.mjs`](tools/reach.mjs) boots the authored world, boots it again with one field
moved across its full legal range, and diffs. **All 19 fields now reach**; the tables in §2 and
§3 and the sweeps in §3 are all post-fix.

**The tool then lied about three fields, and both mistakes were mine.** `groves.character` and
`groves.scale` reported INERT at `grove-walk` — a pose standing at the mouth of the *authored*
corridor grove, which is blended in with `max`, so switching the seeded grove field off changes
nothing there. Measured 170 u further out, the same change takes trunks from 451 to 1. And
`species.blooms` reported INERT everywhere, because moving it across its whole range changes
**61 marks of 0.03–0.07 m** in a 130 m field, and no single frame contains them.

The first is a framing error; the second is a real limit of a pixel-based instrument. So the
tool reports three states rather than two — pixels moved, *world* moved but not this frame
(checked against `liveMarks`), or neither — and only the third fails. The general form is the
lesson the tool exists to enforce, turned on itself: **a negative result is only evidence if
the instrument could have produced a positive one.**

---

## 5 · The charter, principle by principle

| | principle | status |
|---|---|---|
| §1 | **THE WITNESS** | First person remains the primary view. Nine of fourteen poses are at true eye height; the spawn moved to a probed meadow (region density 0.83) so the witness no longer wakes in a bare patch. |
| §2 | **THE VAULT** | **Arriving.** Phase 1 reported this absent. The corridor grove now closes overhead on the walking line — `under-canopy` is a canopy against sky, and `grove-walk` is trunks towering past the frame with the primary pole beyond them. Full vault walls are Phase 3; the register has changed. |
| §3 | **THE LIGHT POLE** | One destination, two rumours, differentiated by colour temperature. `pole-wide` spread **168** at dusk / **193** at night. Phase 1's structural anti-pole gap is closed: the same bearing measured 41 then and 67 now, and every wide at every bearing carries pull. |
| §4 | **NO RIM** | **Met, audited adversarially at both endpoints.** 28 stills + 24 adversarial poses, no edge. Finite mark fields fade rather than stop. |
| §5 | **ONE SUBSTANCE** | One `Particulate` for stars and dust, one `MarkCloud` for blade, bush, crown and bloom. The ground dust now reads as one particulate among the marks rather than as the only one. |
| §6 | **LUMINOUS DARKNESS** | Dusk holds 34.3% mid-tone with zero black clipping; night falls to 15.3% and buys it with spreads of 169–194. The drift between them is the principle stated as a motion rather than as a still. |

---

## 6 · What Phase 3 inherits

Working and load-bearing:

- `Timeline` — one scalar, everything derived. A new time-varying value is one `Drift` pair.
- `MarkCloud` — the mark system, at 109,000 instances and 0.9 ms. A fourth species is a
  builder function.
- `densityAt` / `groveAt` / `canopyOver` / `bestCanopySpot` — the world answers questions
  about itself, which is what let the shot list stop guessing.
- `heightFor` — still the single source of truth, now with five consumers.
- A gate that checks four independent determinism claims and has caught two real engine
  bugs that were invisible from JavaScript.

Named gaps, in the order they matter:

1. **Four dusk wides sit 1–5 points under `p50 ≥ 55`**, and dusk mid-tone fell 41.2 → 34.3
   versus the skeleton. The marks cost light. A flora-palette taste pass, not an engine gap.
2. **Saturation 0.424 vs the references' 0.524.** Improving (v1 0.326 → skeleton 0.394 →
   garden 0.424), still short.
3. **No shadows.** Dappled light under a canopy is most of what makes a grove read as a
   place, and a 109,000-instance shadow pass is the obvious next perf question.
4. **Highlights clip at 0.01–0.03% at deep night.** Below the black allowance by an order of
   magnitude, but the number to watch if pole gains rise again.
5. **`sky-up` and `star-field` stay deep and pole-free by design** — the two shots that
   measure what the sky does alone.

---
---

# BASELINE-V2 — Phase 1 appendix: the empty world, measured

Phase 1 deliverable: a walkable empty world that satisfies [`LOOK.md`](LOOK.md) with no
garden content. This file is what the harness says about it.

Captured **2026-08-02**, Apple silicon, headed Chromium on a real GPU, WebGPU backend,
**2560×1600 @ DPR 2** (1280×800 CSS), seed `"the-garden-v2"`, ultra only — no quality
tiers. Reproduce:

```bash
npm run dev
node tools/shotset.mjs --out shots/baseline
node tools/levels-image.mjs shots/baseline --label "v2 skeleton"
node tools/verify.mjs
node tools/profile.mjs --shot pole-wide --frames 900
node tools/rimsweep.mjs --dpr 1
```

Contact sheet: [`shots/baseline-sheet.png`](shots/baseline-sheet.png).
Rim audit sheet: [`shots/rimsweep-sheet.png`](shots/rimsweep-sheet.png).

---

## 1 · Determinism — 30/30

```
A · cold-boot reproducibility  10/10 identical
B · path independence          10/10 identical to cold boot
C · step-count independence    10/10 identical at 60 steps
```

Every shot is bit-identical across **process**, **path** and **step count**
(`tools/verify.mjs`, tolerance 0). Check B is the one worth naming: a shot captured after
posing through the other nine equals the same shot captured cold, which says the engine
has **no history** — no accumulator, no temporal effect, no converging trajectory. Check C
says extra frames are a no-op, so the 12-frame warm-up is slack rather than a convergence
window.

Determinism here is designed in, not imposed: the world reads no clock, and `?harness=1`
boots it paused with the rAF driver detached. See [LAWS §2](LAWS.md).

---

## 2 · Value structure — the SIGNATURES comparison

Rec.709 luma on sRGB bytes, `tools/levels-image.mjs`. Same yardstick as
[`SIGNATURES.md`](SIGNATURES.md) and the v1 baseline.

### The headline: v2 skeleton vs the references vs v1

| corpus | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 references** (5 images) | 8 / 77 / 226 | **44.8** | **149** | 0.79 / 0.00 | 66 / 83 / 92 | 0.524 / 0.915 |
| **v2 skeleton** (10 shots) | 35 / 58 / 181 | **41.2** | **123** | **0.00 / 0.00** | 71 / 69 / 45 | 0.394 / 0.597 |
| **v1 baseline** (12 shots) | 4 / 21 / 63 | **2.1** | **42** | 0.01 / 0.00 | 10 / 25 / 21 | 0.326 / 0.672 |

Read down the three columns that [`LOOK.md`](LOOK.md) calls the charter in one line:

- **Mid-tone mass 2.1% → 41.2%**, against the references' 44.8%. This was the corpus's
  single largest divergence — a ~20× gap — and the skeleton closes ~93% of it with no
  garden content in frame.
- **Bright-pole spread 42 → 123**, against 149. Roughly tripled; ~83% of the way.
- **p50 21 → 58**, against 77. The mass has moved out of the shadow toe.
- **Blacks: 0.00% clipped in all ten shots** (target ≤ 0.5%). The charter's darkness is a
  placement and, per [LAWS §6](LAWS.md), it is structurally incapable of being a crush.

### Per shot

| shot | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| pole-wide | 41/76/239 | 68.4 | **163** | 0.00/0.00 | 77/98/60 | 0.305/0.557 |
| anti-pole-wide | 31/47/88 | 29.0 | 41 | 0.00/0.00 | 48/78/33 | 0.567/0.765 |
| horizon-grazing | 28/31/137 | 35.7 | 106 | 0.00/0.00 | 78/31/28 | 0.382/0.502 |
| crest | 41/83/249 | 70.8 | 166 | 0.00/0.00 | 87/107/57 | 0.299/0.518 |
| valley-floor | 36/64/239 | 48.5 | 175 | 0.00/0.00 | 87/69/43 | 0.275/0.510 |
| sky-up | 27/35/61 | 0.6 | 26 | 0.00/0.00 | 30/35/47 | 0.454/0.667 |
| ground-detail | 35/62/248 | 46.6 | 186 | 0.00/0.00 | 104/63/39 | 0.299/0.573 |
| dusk-band | 36/62/244 | 46.0 | 182 | 0.00/0.00 | 61/85/42 | 0.388/0.639 |
| star-field | 27/36/58 | 0.6 | 22 | 0.00/0.00 | 28/35/44 | 0.726/0.765 |
| orbit-high | 46/88/249 | 66.3 | 161 | 0.00/0.00 | 107/92/55 | 0.241/0.478 |
| **mean** | 35/58/181 | 41.2 | 123 | 0.00/0.00 | 71/69/45 | 0.394/0.597 |

### Against the targets

| target | result |
|---|---|
| **bright-pole spread ≥ 120 in a pole-facing wide shot** | **163** in `pole-wide` — **met**. Six of ten shots exceed 160. |
| **mid-tone mass ≥ 30% in wide shots** | `pole-wide` 68.4 ✓, `dusk-band` 46.0 ✓, `anti-pole-wide` **29.0** ✗ (short by 1.0) |
| **p50 luma ≥ 55** | met in 6/10. Missed in `anti-pole-wide` (47), `horizon-grazing` (31), `sky-up` (35), `star-field` (36) |
| **blacks never clipped > 0.5%** | **0.00% in all ten** — met with the whole margin |

**The four misses are the same shot, four times: a pose aimed away from the only light
pole in an empty world.** `anti-pole-wide` is the deliberate 180° control; `sky-up` and
`star-field` are deep-sky poses framed off the pole; `horizon-grazing` is ground-filled at
a grazing angle in the pole's shadow side. In a world with exactly one luminous
destination and nothing else in it, a pose that excludes the destination has no luminous
elsewhere, and [LOOK.md §3](LOOK.md) is explicit that boundlessness has to be *aimed*.

This is not gradeable away. Lifting the palette to rescue those four drags the six
pole-facing frames past the references' register — which is exactly the compensating move
[LOOK.md §6](LOOK.md) criticises v1 for ("v1's near-black values were compensating for
missing atmosphere and scale"). What closes it is **content**: near-field luminous marks
and more than one pole. It is a Phase-2 gap and it is stated here rather than smoothed
away.

Worth noting alongside: reference 05, the deep-night starfield, sits at p50 **18** with
16% mid-tone and is admissible precisely because it keeps a bright pole (spread 190). Our
two sky-dominant shots sit at p50 35–36 with spread 22–26 — brighter than ref 05 and with
no pole. That comparison is the exact shape of the remaining work.

### Saturation

0.394 mean against the references' 0.524 (v1: 0.326). Real progress, still short. The
references are paintings carrying painters' chroma; closing this is a palette taste pass,
not an engine change.

---

## 3 · No rim — the audit

**No world edge is visible in any of the ten shots, or in any of the twelve adversarial
poses.**

The ten-shot set is *framed*, so it is weak evidence on its own.
[`tools/rimsweep.mjs`](tools/rimsweep.mjs) is the real audit — twelve poses chosen to find
an edge rather than to avoid one:

| pose | what it attacks | verdict |
|---|---|---|
| plan-down from 400 u / 1200 u | the ground disc's shape, if it has one | no edge; uniform haze |
| orbit at 900 u altitude, looking out | the outer edge sits furthest below the vanishing line here | no edge; soft gradient into sky |
| eye level pitched just below the horizon | the vanishing line, magnified | no edge |
| eye level exactly on the horizon, 24° | the seam itself | no edge |
| **8° long lens on the horizon** | a 1 px line would be unmissable | **no edge** |
| 2400 u out, north and east | is there still ground under you outside the corridor? | ground in every direction |
| cardinal +X and −Z from one spot | anisotropy in the field | none |
| deepest bowl (−7.7 u) looking out | far ground clipping through | no edge |
| 300 u up, anti-pole | the dark side, where haze does least work | no edge |

Why it holds by construction rather than by tuning:

1. The ground mesh is **camera-centred** and reaches 3200 u while haze closes at ~400 u, so
   the ground always extends past visibility from any pose.
2. `hazeColor(p)` **is** `skyColor(dir)` — the same expression, evaluated along the ray. The
   two sides of the horizon are one continuous function of direction, so there is no
   expression in the pipeline capable of drawing a line there.
3. The ground-dust field, being finite, **fades to nothing before its tiles stop**, so the
   substance has no boundary either.

**The sweep already earned its place.** The plan-down poses came back near-black, which
exposed that the optical depth was using the density at the ray's *average* height —
correct for horizontal rays, badly wrong for steep ones (from 1200 u the average height is
600 u, `exp(−600/H) ≈ 0`, and the atmosphere disappeared). Replacing it with the exact
integral through an exponential atmosphere fixed it: those poses now measure p50 40–45 with
0.00% black clip. Detail in [`DECISIONS.md`](DECISIONS.md).

**Caveat, stated plainly:** the charter asks for no edge "at any time of the cycle". There
is no day/night cycle in the skeleton — nothing here is temporal, by design, which is what
makes step-count independence hold. The claim proved is across **poses**, not across time.

---

## 4 · Performance — 60 fps class with a very large margin

900 frames per run, DPR 2 (2560×1600), 43,360 terrain triangles + 46,580 marks,
**walking at sprint speed for the whole window** (see [LAWS §7](LAWS.md) — a static-pose
profile never triggers a ground re-centre or a dust re-tile, which are the two most
expensive things this engine does).

| shot | frame p50/p95/p99 | worst | CPU p50/p95/p99 | CPU worst | >16.7 ms | re-centres | heap |
|---|---|---|---|---|---|---|---|
| pole-wide (walking) | 8.3 / **9.0** / 9.3 ms | 9.4 ms | 0.50 / 0.80 / 4.40 ms | 7.7 ms | **0** | 12 | +0.3 MB |
| ground-detail (walking) | 8.3 / **9.0** / 9.3 ms | 9.4 ms | 0.60 / 0.80 / 4.80 ms | 7.9 ms | **0** | 16 | +1.1 MB |
| orbit-high (walking) | 8.3 / **9.1** / 9.3 ms | 9.4 ms | 0.60 / 0.80 / 4.30 ms | 5.2 ms | **0** | 13 | +1.1 MB |
| pole-wide (static) | 8.3 / 9.0 / 9.3 ms | 9.4 ms | 0.60 / 0.80 / 0.90 ms | 1.3 ms | 0 | 0 | +1.1 MB |

**p95 = 9.0–9.1 ms, target < 16.7 ms — met with ~45% headroom, and zero frames over
16.7 ms in 2700 measured frames.**

Two honest qualifications:

- **The frame deltas are vsync-bound.** The display runs at 120 Hz, so 8.3 ms is the
  measurement floor, not the cost. `__garden.cpuMs()` exists for this reason: the real
  engine cost is **p50 0.5–0.6 ms, p95 0.8 ms**. The budget is essentially untouched.
- **The p99/worst CPU figures are the ground re-centre**, ~12–16 of them per 900 frames at
  sprint. Incremental dust re-tiling (7 tiles regenerated per boundary crossing instead of
  49) took the worst frame from 15.4 ms to 7.7 ms by stopping a re-centre and a full
  re-tile from landing together. Still the obvious amortisation target when garden content
  starts competing for the frame.

Long tasks: **0**, in every run. Heap growth over 15 s of walking: ≤ 1.1 MB — the tile
machinery is not leaking.

---

## 4b · The bug this lane found in itself, and the instrument built to catch the next one

**`mood.air` resolved perfectly and reached nothing.**

Every link in the chain was right except the last. `worldFor` computed
`HAZE_DENSITY × AIR_SCALE[air]`. `__garden.resolved()` reported it. `tests/authored.test.ts`
asserted it under `Object.is`. The fixtures declared it — `maximal` asked for misted air at
×1.9, `minimal` for clear at ×0.7. And `atmosphere.ts` went on reading the constant from
`config.ts`, so all six gardens rendered at one extinction, a tone table was computed, and a
no-rim sweep was published describing itself as *"the thickest air a description can ask for"*.

This is [LAWS §11](LAWS.md)'s Phase 2.6 amendment arriving one level up. That amendment says a
look-dev override a measuring tool silently drops **does not fail — it agrees with you**. A
schema field that reaches nothing is the same failure with a longer chain and a better
disguise: unlike a dropped `--look`, it is visible and correct at every point you would think
to check. Being right about the value is not evidence of being wired to anything.

So the check cannot be *is the value right*. It has to be **does changing it change the
picture**, which is the one question that cannot be accidentally satisfied.
[`tools/reach.mjs`](tools/reach.mjs) boots the authored world, boots it again with one field
moved across its full legal range, and diffs. **All 19 fields now reach**; the tables in §2 and
§3 and the sweeps in §3 are all post-fix.

**The tool then lied about three fields, and both mistakes were mine.** `groves.character` and
`groves.scale` reported INERT at `grove-walk` — a pose standing at the mouth of the *authored*
corridor grove, which is blended in with `max`, so switching the seeded grove field off changes
nothing there. Measured 170 u further out, the same change takes trunks from 451 to 1. And
`species.blooms` reported INERT everywhere, because moving it across its whole range changes
**61 marks of 0.03–0.07 m** in a 130 m field, and no single frame contains them.

The first is a framing error; the second is a real limit of a pixel-based instrument. So the
tool reports three states rather than two — pixels moved, *world* moved but not this frame
(checked against `liveMarks`), or neither — and only the third fails. The general form is the
lesson the tool exists to enforce, turned on itself: **a negative result is only evidence if
the instrument could have produced a positive one.**

---

## 5 · The charter, principle by principle

| | principle | status |
|---|---|---|
| §1 | **THE WITNESS** | First person is the primary view: eye 1.62, terrain-following, WASD + mouse, gentle sprint. Orbit is a debug tool on `O`, and explicitly not the composition. Six of ten shots are at true eye height. |
| §2 | **THE VAULT** | **Not yet.** Scale here is *along*, not *overhead* — there is nothing to close over you in an empty world. Region medians run 71/69/45 (up/mid/low) against the references' hugely varying profile. This is the principle a canopy exists to serve; Phase 2. |
| §3 | **THE LIGHT POLE** | Met where it is measured: spread **163** in `pole-wide` vs a target of 120; six shots over 160. Grows as you approach (angular radius `atan(R/d)` from the live eye), lights the haze in front of it, and retargets the key light at the witness. Anisotropic on purpose — a round bright blob low on the horizon reads as a sun, and this is not one. |
| §4 | **NO RIM** | **Met, audited adversarially.** No edge in 22 poses including an 8° lens on the horizon and plan-down from 1200 u. Holds by construction, not by framing. |
| §5 | **ONE SUBSTANCE** | One `Particulate` implementation, two instantiations — sky and ground differ by four constructor arguments. It crosses the horizon honestly: the shell sits *behind* the terrain in depth, so continuity is real rather than painted over. |
| §6 | **LUMINOUS DARKNESS** | Mid-tone mass 2.1% → **41.2%** (references 44.8). Spread 42 → **123** (149). Zero black clipping in ten of ten, structurally guaranteed. Short where the pole is out of frame — the gap named in §2 above. |

---

## 6 · What Phase 2 inherits

Working and load-bearing:

- `heightFor(x, z)` — one height function, pure in position, already read by the mesh, the
  camera and the dust. A fourth consumer costs nothing.
- `tick(dt)` on a virtual clock, with a debug API the harness never needs to reach past.
- `Particulate` — the mark system, ready for a third and fourth instantiation.
- `skyColor(dir)` — one atmosphere shared by sky, haze and pole, so anything luminous added
  to it lights the air for free.
- A harness that gates determinism three ways and audits the horizon adversarially.

Named gaps, in the order they matter:

1. **THE VAULT is absent** — no overhead closure, because there is nothing overhead. The
   largest charter gap and the one content directly answers.
2. **Pole-free poses have no luminous elsewhere** — four shots miss `p50 ≥ 55`. Needs
   near-field luminous marks and more than one pole, not a brighter grade.
3. **Saturation 0.394 vs 0.524** — a palette taste pass.
4. **No day/night cycle**, so the no-rim claim is proved across poses only.
5. **Ground re-centre is the frame-time tail** (CPU p99 ~4.4 ms). Amortise before content
   competes for the budget.

---

## §20 · THE CANOPY LANE — epochs `canopy-ship` and `flowers` (2026-08-14)

Two epochs, declared a few hours apart, because the lane shipped in two halves: the tree work
was approved and the flower work was not, and holding the first hostage to the second would
have been a choice about neither.

`shots/epochs/canopy-ship/` · `shots/epochs/flowers/` · `identity.mjs` measures against
`flowers` and says so by name.

### What moved

| | before | after |
|---|---|---|
| realised crown coverage, p50 | 0.50 | **1.55** |
| **below the 1.45 coverage floor** | **97.1%** | **0.0%** |
| trees with a lobe wider than their own crown | 24.0% | **0.0%** |
| nearest-neighbour distance, minimum | 0.17 m | **3.9 m** |
| entry density | 260 /ha | **89 /ha** |
| nearest ordinary tree to the landmark | 5.2 m | **19.3 m** |
| entry composition break rate, 48 fresh visits | **40%** | **0%** |
| flower patches | 0–6.5 /ha | **23 /ha live** |
| the long dusk | 780 s | **480 s** |

### What it cost — the vault

Canopy cover, sampled on a 40 m disc through `canopyOver`: entry **82% → 38%**, corridor grove
**34% → 28%**, landmark **35% → 29%**. The 82% was a wall of trees and losing it was the point;
the corridor's six points are a real loss on the one walk line [LOOK §2](LOOK.md) asks a canopy
to close over, and they are the honest price of *fewer-but-fuller* at this mark budget. The exit
`CROWN_MARKS_PER_TILE` already named — a shared pool instead of a per-tile stride — is unbuilt.

### The palette's balance, measured after the flowers landed

The question was whether many more, and much larger, bloom-hued marks had moved the picture's
colour. Two measurements, and they disagree in a way worth reading rather than averaging.

**Matched pair, 12 rim poses, `canopy-ship` against `flowers`** — the only true before/after
this lane has, same seed, same poses:

| | dusk before → after | night before → after |
|---|---|---|
| midtone% | 32.7 → **32.9** | 11.1 → **11.2** |
| bright-spread | 94 → **97** | 109 → **112** |
| sat-mean | 0.392 → **0.392** | 0.377 → **0.377** |
| clip blk / wht | 0.00 / 0.00 → unchanged | 0.00 / 0.00 → unchanged |

**Essentially nothing moved — and that is a fact about the INSTRUMENT as much as the picture.**
The rim sweep is twelve adversarial poses chosen to find a world EDGE: plan-down from 1200 u,
2400 u outside the corridor, an 8° lens on the horizon. A knee-high species is nearly absent
from all of them. A future lane should not read these two columns as "flowers changed nothing".

**The shipped fourteen, absolute, against the charter's band:**

| | dusk | night | [LOOK.md](LOOK.md) |
|---|---|---|---|
| p50 | 52 | 31 | v2 refs mean 77 · v1 baseline 21 |
| midtone% | **35.6** | 8.1 | refs mean 44.8 · v1 2.1 |
| bright-spread | 77 (max 179) | 93 (max 198) | refs mean 149 |
| sat-mean | **0.493** (max 0.684) | 0.339 | refs mean 0.524, per-image max 0.575 |
| clip blk / wht | 0.00 / 0.15 | 0.00 / 0.00 | refs ≈ 0 |

Dusk clears the standing dusk targets — midtone ≥ 30%, blacks placed not crushed — and sits
between the v1 baseline and the reference corpus on every axis, which is where this world has
been since Phase 2.6.

**⚠ ONE FIGURE TO LOOK AT BEFORE FILMING LAUNCH MATERIAL.** Dusk `sat-mean` reaches **0.684** on
its most saturated frame, against a reference corpus whose most saturated image is **0.575**.
The median (0.493) is comfortably inside the corpus; it is the TAIL that now runs past it, and
the tail is where the flowers are. Nothing here is a gate — [LOOK.md](LOOK.md) is explicit that
these are directional targets and not thresholds — and nothing was changed on the strength of
it. It is written down because a launch film is chosen from the most colourful frames a garden
offers, which is precisely the tail this measurement is pointing at.

---

## §21 · WHAT LIVE TENDING FOUND — prompt `4.2`, the `golden` register (2026-08-18)

Two visitor-facing reports from Calvin tending the live garden: *foliage colour does not
change*, and *"remove all trees" leaves the grand tree*. Neither turned out to be the fault it
looked like, and the instrument that separated them was **asking the deployed endpoint in a
visitor's own words** — not `tools/reach.mjs`, which had been reporting both fields healthy
throughout.

### 1 · Golden trees — the field was right, the gardener was right, the TABLE was short

`palette.register` has been prose-addressable since Phase 3A: in the GROW response schema, in
the tend patch enum, taught in the prompt's field guide, bound both ways by
`tests/gardener.test.ts`, and proven to move the picture by `tools/reach.mjs`. **The gardener
found it unaided.** Live on prompt 4.1, entry garden, four sentences, four answers naming
`palette.register`:

| said | 4.1 answered |
|---|---|
| "make the trees golden" | `register → sage-warm`, `accent → gold` |
| "I want it to be autumn — the leaves should be turning" | `sage-warm`, `gold`, + `hazy` / `ember` |
| "the leaves should be copper and rust coloured" | `sage-warm`, `gold`, + `ember` |
| GROW "a garden of golden trees at dusk" | `sage-warm`, `gold`, `bloomColour: gold` |

`sage-warm` was the warmest stop the table had, and it is a green: it moves the dominant
anchor from 148° to 128°, twenty degrees toward yellow-green, inside a clamp (sat 0.16–0.42,
light 0.17–0.46) that keeps it matte and dark. Gold is ~42°, **86° outside the enum's warm
end.** `accent: gold` does not rescue it either — the accent colours only bloom-anchored
marks, and `CROWN_HUE_COMPRESS = 0.9` leaves a crown about 7% bloom anchors, so the model's
second lever gilds a few flecks in a green canopy.

**Measured, register-only change, `ground-detail`, entry garden, t=780:**

| deep-green → | pixels moved |
|---|---|
| sage-warm | 24.95% |
| teal-cool | 23.97% |
| blue-green | 28.83% |
| **golden** (new) | **38.70%** |

A field can be WIRED AND INERT ([LAWS §11](LAWS.md)); it can be wired, live, and unreachable
by prose; or it can be all of those and still not answer, because **the value the sentence
wants is not in the table.** `reach.mjs` cannot see the third case by construction — it sets a
field and asks whether the picture moved, and it has no way to ask whether the stop a sentence
wants exists. That is the whole reason this finding arrived from a person standing in a garden
rather than from a gate.

### 2 · The grand tree was already leaving, and on nothing but the model's own judgement

The report was that the landmark survives a removal. It does not, and nothing in the code was
holding it: `applyGardenFloor` never forces `grandTree.present` (rule 3 raises *tufts*, and
says trees are never forced), `composesTheEntry` short-circuits to true without a landmark,
`film.ts`'s `grand` shot falls back to an orbit, and two shipped fixtures already run
`present: false`.

**Live on 4.1, entry garden, eight removal sentences — 8/8 set `grandTree.present: false`**,
alongside `species.trees: 0`, `groves.character: none`, `groves.corridor: false`. The recorded
corpus agreed (`take-the-trees`). And the picture followed: tending the entry garden with that
answer and settling, **flora marks 905,651 → 9,878 and trunks 469 → 0**, the landmark alone
accounting for 45,783 crown marks and 121 limb slots. The settle takes about four seconds
(τ=0 → τ=4 walks 859,868 → 9,878 marks), which is the most likely thing a report of *"it
stayed"* was looking at.

**What was hardening-worthy is the mechanism underneath.** `species.trees` does not reach the
landmark at all — `garden.ts` resolves `grand.present` from `grandTree.present` and nothing
else — so any answer that empties the trees without naming that field leaves one enormous tree
in a bare meadow. 8/8 was the model's own reading of a prompt that never asked for it, and an
8/8 resting on nothing is a 7/8 on a Tuesday. The `## grandTree` section now says it, with the
exception stated in the same breath.

### What shipped

`golden` is the fifth `FOLIAGE_REGISTER` stop and the only one in `FOLIAGE_HUES` that is not a
green: `[50, 38, 62, 26]` — gold, amber, an ochre that has not quite turned, and a russet. It
is **dark ochre and bronze, not poster gold**: the foliage clamp is untouched ([LAWS §9](LAWS.md))
so the brightest leaf is `#a79644` and the darkest `#323024`, the same honest caveat `white`
carries in `BLOOM_COLOUR`. It colours the ground with the crowns — `GMARK_HUE_COMPRESS` puts
ground marks in the foliage end — so a golden garden's grass is straw, which is the reading the
prose wanted and is stated in the prompt.

`palette.register` moved from **2 bits to 3** in `share.ts`. The stop is APPENDED, so no saved
index changes; `SHARE_VERSION` stays 1 for the reason it did when `bloomColour` made the same
move, and the aligned payload does not grow (100 → 101 bits, both 13 bytes).

### Gates, all green after the change

| gate | result |
|---|---|
| `npm test` | **194/194** |
| `tsc --noEmit` | clean |
| `node tools/reach.mjs` | **20/20 fields reach**; `palette.register` 38.70% on `golden` |
| `node tools/floor.mjs` | **13/13** prose gardens plant |
| `node tools/gardens.mjs` | **91/91** — bit-identical across cold boots, link ≡ schema, blacks placed |
| corpus re-record, live | 13 gardens + 14 tends against 4.2, `$0.175` for the tends |

### The live re-ask — the only proof that matters here

Same sentences, prompt 4.2, deployed endpoint, entry garden:

- **4/4 foliage sentences reach `golden`**, and the tend moves palette fields and the two
  prose lines and **nothing else** — a sentence about the colour of leaves does not thin the
  trees.
- **4/4 removals still take the landmark.**
- **Three controls, to prove neither taught rule overfires:** *"warmer — this should feel like
  coming home"* → `sage-warm`, not gold; *"greener"* → `sage-warm`, one step, still green;
  *"take away the small trees but leave the old one"* → `species.trees: 0`, `groves: none`,
  and **`grandTree` untouched.**

### The thirteenth tend

`turning` — *"Let the leaves turn — I want it to be autumn."* on `moonlit-orchard`. Added
because a stop that no end-to-end gate boots is a stop nobody will notice breaking, and made a
TEND rather than a description because a tend is the gesture the finding came from. Live answer:
`palette.register: golden`, `palette.accent: gold`, two prose lines, nothing else.

### Two fossils, found in passing and closed

Both were the same defect: **a number that describes the wire and does not read the wire.**

`tools/sharesize.mjs` printed *"the packed fields themselves: 11 bytes"* as a literal, and
`share.ts` and `GARDENER.md` repeated it. It had been wrong since `palette.bloomColour` and was
wrong before that. **Measured:** the fixed block is 101 bits — **13 bytes** aligned at three
poles, 12 at one — and `sharesize.mjs` now computes it from the payload rather than repeating
it, by subtracting the four length-prefixed strings that follow `align()`.

`GARDENER.md` said *eighteen leaves, sixteen of them enums or bounded numbers*. It has been
**nineteen and seventeen** since `bloomColour`.

**One fossil was left standing, deliberately.** `GARDENER_SYSTEM` still opens with *"eighteen
facts"*. Correcting it is a byte of the frozen artifact, so it costs a prompt version bump and
a full corpus re-record — for a count the model never uses, since the field guide below it is
the actual list. It goes in the next version that has another reason to move.

---

## §22 · THE PLATE REWORK — the drawing stops being a diagram (2026-08-18)

Calvin's verdict, v1's Figma plate against v2's shipped SVG, side by side: *v1 draws the tree,
v2 draws a diagram.* Named precisely — v2 was drawing **construction geometry**: a circle per
crown lobe with a crosshair through it, ellipse outlines, straight trunk lines. v1 draws curved
swept branches, a canopy of thousands of small dot marks, and a trunk in ringed segments that
show the bend.

### The cause was one module below the symptom

**Not one limb in this world is straight.** Every one is a bowed cylinder, and the bow is
applied in the VERTEX STAGE from a per-instance attribute — `aMarkSize.zw`, written by
`setBow`. `harvest.ts` read the instance MATRIX and nothing else, and the matrix describes the
CHORD. So the plate was drawing the one line a limb never occupies except at its two endpoints.

Worse, it was reading them from `flora.limbShadow`, the shadow proxy, which reduces each limb
to **two straight segments hinged at its own bow** — fine for a silhouette at shadow scale, and
a drawing of a hinge.

**Measured on the landmark's trunk:** the belly stands over a metre off the chord.
`tests/export.test.ts` now pins it, along with the second octave's asymmetry — with
`TRUNK_BOW_S_OCTAVE = 0` the curve peaks at the midpoint; at this world's 0.6 it peaks at 0.35
and the far half counter-curves, which is the difference between a bent tube and a grown branch.

### What changed

| | before | after |
|---|---|---|
| limb source | `limbShadow` (2 straight segments) | `flora.trunks` / `grand.trunk` — the clouds actually drawn |
| limb geometry | chord, as a 4-point quad | **swept centreline**, 9 stations fitted to cubics |
| crown | 7 lobe ellipses + crosshairs | **every dab, as a circle** |
| trunk | outline only | outline + **rings along the arc** |
| landmark elements | 4,705 | **46,893** |
| ellipses / dots | 4,579 ellipses | **45,783 dots**, 0 ellipses |
| `<text>` | 0 | 0 |

Two smaller decisions the sheet made for itself, both visible before they were fixed:

- **Ring pitch is per-diameter, not per-sheet.** A pitch fixed in sheet units put the same close
  bands on a two-metre bole and on a twig, and the twigs came out as caterpillars. A woodcut
  rings a thing about once per diameter.
- **A limb's base cap is not stroked.** A base is not an end — it is where wood leaves its
  parent — and closing it with a line draws a bar across the trunk. Two passes shipped that:
  every fork read as a tube stuck on. The pen now runs up one edge, round the tip, back down the
  other, and stops. This costs a second element per limb (a paper-filled occluder carrying no
  ink, plus the open stroke), which is 242 paths against 45,783 dots.

### The weight, measured, and why there is no grain on a single tree

Every dab against the same sheet at four ceilings — landmark, 3/4, outline:

| ceiling | grain | elements | SVG |
|---|---|---|---|
| 60,000 | **1 — every mark** | 46,893 | **4.75 MB** |
| 30,000 | 2 | 24,002 | 2.53 MB |
| 18,000 | 3 | 16,371 | 1.79 MB |
| 9,000 | 6 | 8,743 | 1.04 MB |

Against this project's own yardstick — the FIELD print, whose `fine` is 261,435 objects and
11.10 MB and which [DECISIONS](DECISIONS.md) calls past where Illustrator stays comfortable, and
whose `medium` is 116,290 and 4.94 MB and is the one that document tells you to reach for — a
**full-grain plate is 46,893 objects and 4.64 MB: under medium's bytes and a fifth of its
object count.** So the ceiling is the crown's own size and the landmark is drawn mark for mark.
There was no case for subsampling one tree.

**The grain still exists and still engages**, at framings that reach past one tree: `grove`
carries 114,691 marks in focus and draws 38,231 of them at **1-in-3**. It is an EVEN stride
across the whole set — the same picture at a coarser grain, not its near half — and it is
stated in the sheet's `<desc>` and returned on the `Print`, because a drawing that quietly left
two thirds of a tree out is a drawing lying about what it measured.

### Gates

`npm test` **204/204** (six new, pinning the curve) · `tsc` clean · `node tools/prints.mjs`
green: `plate-grand-outline` 4.64 MB / 46,895 objects / **0 `<text>`**, and no print carries
text except the timestamp bar's one line. The scale bar stays, unlabelled, as §13's review left it.

### Verified on the deployed bundle, the way a visitor pulls one

Not through `import('/src/export/plate.ts')` — that is a dev-server path and proves nothing
about what shipped. Through **garden.nemi.studio → the bar's menu → Export → the Plate
section's own Download**, with the file caught off the download shelf:

```
file        …-plate-grand-outline-7u2b5f140d.svg
<text>      0
bytes       4.58 MB
circles     45,239   crown marks, one element per dot
ellipses    0        lobe outlines — zero is the rework
paths       1,052    swept limbs (occluder + stroke) and rings
cubics (C)  3,872    zero would mean straight-line limbs
lines       3        the scale bar, and nothing else
desc        grand · 3/4 · outline · 46292 elements · 121 limbs · 45239 marks (every mark)
```

`(every mark)` is the grain reporting itself at 1. The count is 45,239 against the 45,783
measured locally because **production drew a fresh visit seed** (`7u2b5f140d`) — a different
crown on a different piece of country, which is the entry path working. The two numbers should
not match, and a lane that expected them to would have been measuring the wrong thing.

Worth recording for the next session that deploys: `vercel inspect`'s `created` timestamps read
hours stale immediately after a push, twice, in this session. **The artefact's own contents are
the reliable proof that a deploy carries a commit** — 45,239 circles and zero ellipses cannot
come from any build but this one.

### Closed

The lane owed one more thing at the point it was committed: a sheet with **v1's plate beside the
new v2's, same framing**. It was never composed, and it is not owed. Calvin judged the reworked
plate directly against his own v1 export — the same comparison that opened the lane, made the
same way — and finalised. The grain-1 filled crown is the default and there are no variants.

What exists as evidence here is the before/after pair of v2 against itself, the four-ceiling
weight table above, and the live pull. The v1 panel was a convenience for a judgement that had
already been made by eye, which is the gate this lane was always going to be settled by.

---

## §23 · THE RANGE LANE — eight registers, nearest reach, and the landmark (2026-08-19)

Calvin, tending: *"cherry blossom works but white blossom does nothing; golden trees works but
purple trees does nothing"*, and separately *"a colour change lands on the meadow trees and
leaves the great tree untouched"*. Three reports. Four causes, and only one of them was the
one in the sentence.

Prompt `4.3` → `4.4`, corpus re-recorded live (13 grow, 19 tend). Nothing in the authored world
moved: `identity.mjs` is 26/26 byte-identical against epoch `flowers`.

### 23.1 · The measurement, and what it changed about the question

[`tools/vocabulary.mjs`](tools/vocabulary.mjs) is new: thirty ordinary visitor sentences
([`tests/gardener/vocabulary.ts`](tests/gardener/vocabulary.ts)) said to the entry garden
through the real endpoint, classified on the engine-visible diff with `id`/`title`/`note`
stripped. Three outcomes — MOVED, SAID (nothing moved and the garden said why), and NOTHING.

| | before (`4.3`) | after (`4.4`) |
|---|---:|---:|
| MOVED | 26 | 25 |
| SAID | 0 | 5 |
| **NOTHING — the do-nothing rate** | **4 / 30 = 13%** | **0 / 30 = 0%** |

**The colour failures were never silent.** They were wrong answers quietly given, and the
before-column says so in one table — the gardener found `palette.register` every time, on the
first try, unprompted:

| paint moved | sentence | before | after |
|---:|---|---|---|
| 17° → 39° | "Blue trees." | `blue-green` | **`dusk-blue`** |
| 27° → 49° | "Lavender flowers." | `dusty-pink` | **`plum`** |
| 28° → 81° | "Purple trees." | `blue-green` | **`plum`** |
| 79° → 79° | "Make the leaves red." | `golden` | **`copper`** |
| 73° → 85° | "Everything copper and rust." | `golden` | **`copper`** |
| 67° → 67° | "Golden trees." | `golden` | `golden` *(control, unchanged)* |
| 25° | "White blossom." | `bloomColour` only | **`bloomColour` + `blooms: frequent`** |

The three sentences a visitor reports as WORKING moved 67–79°; the ones reported as DOING
NOTHING moved 17–38°, having moved the right field just the same. Both reports were true. So:

> **A missing stop does not read as silence. It reads as a wrong answer quietly given** — and
> only a measurement in degrees of paint separates the two.

### 23.2 · Eight registers, and the wire does not move

`copper` `[20, 12, 32, 4]`, `plum` `[300, 318, 282, 336]`, `dusk-blue` `[224, 212, 238, 250]`,
and `plum` `[292, 306, 278]` in the bloom table. Appended, so no saved index moves; three bits
already held eight and now use all eight, so `SHARE_VERSION` stays 1 and the layout is
*unchanged* rather than merely compatible.

`copper` earns its slot on the SECOND sentence: `golden` already answers "copper and rust" at
73°, but a visitor who says "gold" and then *"no — more copper"* had nowhere to go, which is
the repeat failure TENDING §6 is about, pointed at the colour table.

### 23.3 · The palette balance, measured against the charter — `tools/registerstrip.mjs`

Every register, both poses, against BASELINE's own dusk targets (mid-tone ≥ 30%, p50 ≥ 55).
`moved` is coverage against `deep-green`; **`by` is the mean pixel delta — the magnitude**.

| register | pole-wide moved / by | mid% | p50 | grove-walk moved / by | mid% | p50 |
|---|---:|---:|---:|---:|---:|---:|
| deep-green | — | 52.5 | 67 | — | 36.4 | 56 |
| sage-warm | 13.7% / 3.3 | 52.5 | 67 | 10.8% / 4.7 | 36.4 | 56 |
| teal-cool | 13.2% / 2.9 | 52.5 | 67 | 10.6% / 4.2 | 36.3 | 56 |
| blue-green | 16.1% / 4.4 | 52.4 | 67 | 12.3% / 6.6 | 36.2 | 56 |
| golden | 21.7% / 8.4 | 52.6 | 67 | 15.0% / 11.3 | 36.5 | 56 |
| **copper** | 22.5% / 8.7 | 52.2 | 67 | 15.5% / **11.6** | 36.0 | **55** |
| **plum** | 22.9% / 8.3 | 52.1 | 67 | 15.9% / **11.2** | 35.8 | **55** |
| **dusk-blue** | 19.8% / 5.7 | 52.1 | 67 | 14.3% / **8.7** | 35.8 | **55** |

**Every stop clears the charter**, and the analytic worry this lane wrote down first was wrong
in an instructive way. Plum foliage is 24% below `deep-green` in mean MARK ALBEDO — physics,
since only green carries luminance in quantity, and unfixable because LAWS §9 forbids giving a
register its own lightness band. It is **0.6 of a point** below in FRAME mid-tone mass, because
the frame's mass is carried by the sky, the haze and the light, none of which a register
touches. *An analytic swing in albedo is not a swing in the picture.*

Stated because the margin is real: the three new stops sit **exactly on** the `p50 ≥ 55` target
at `grove-walk`, where the five older ones have a point in hand. `grove-walk` is the tightest
shot in the set and a darker register is what spends that point.

Bloom `plum` moves more paint than any other bloom stop — **16.1** at `grove-walk` against
`dusty-pink`'s 12.8.

### 23.4 · White blossom was never a colour stop

`bloomColour` alone repaints the small flower patches on the GROUND. The crowns carry bloom
colour in proportion to `palette.blooms` — about 6% of a crown's dabs at `occasional`, about a
third at `abundant` — so **a tree in blossom is the amount as well as the colour**, and the
prompt taught neither field as being about crowns. `cherry-blossom` works today only because
the model reached `blooms: frequent` unaided; `white-blossom` did not. One paragraph of prompt,
no schema change, and the `blossom` tend asserts both fields move.

### 23.5 · Nearest reach — never silent, never false

Three answers and no fourth: **do it**, **land on the nearest thing and say so**, or **say this
world has none of it**. Carried by a required `reach: { asked, landed }` on the patch — required
with sentinels rather than optional, because GARDENER §8.1 records that optionality is the
grammar expense.

The sentence is composed in [`src/world/reach.ts`](src/world/reach.ts) from a voice table beside
the hues it describes, never by the model, which contributes only the visitor's own word and the
field. And it is checked against the real diff: **a note naming a field that did not move is
dropped**, because a false note is worse than no note.

    "purple, in this garden's plum, which is an aubergine at this light."
    "silver leaves, in this garden's blue-green — the coldest the leaves will take."
    "rain, in this garden's heaviest air."
    "This garden has no wind."

**The residual, stated:** one sentence in thirty — *"Add a pond."* — still falls through to the
backstop, *"Nothing in this garden moved for that."* The prompt names a pond in its own
generosity list and the gardener did not take it, twice. The visitor gets a sentence rather than
silence, which is the guarantee; they do not get a garden, which is the ambition. The backstop
is deliberately a poor sentence so that nobody stops noticing it.

### 23.6 · The landmark was frozen, and it was two defects

Shipped separately as `bedd931`. On a **cold boot** the great tree was always right. On the
TEND path `GrandTree.retune` re-paired half 0 from the colours cached when the tree was BUILT
and never called `build` again — so a palette revision never reached it, and a stature revision
arrived and then went away again at the settle, because half 0 is the tree that left. One
cause: half 0 was treated as a cache of a world that had moved on. Measured with the new
[`tools/landmark.mjs`](tools/landmark.mjs), against a meadow control that arrives at 0.00%:

| revision | before | after |
|---|---:|---:|
| "Golden trees." | 11.10% short | **0.00%** |
| "Colder leaves." | 7.77% short | **0.00%** |
| "White blossom." | 10.10% short | **0.00%** |
| "Make the old tree bigger." | 30.88% short | **0.00%** |

`tend A→B` now equals `cold A→C` exactly: tending a garden to a world produces the same picture,
byte for byte, as booting that world cold.

### 23.7 · Two holes closed in passing, both the same hole

- **`gardens.mjs` booted the grown gardens only.** Every stop in this lane is reached by a
  TEND, so three registers and a bloom colour would have shipped with the charter checks run on
  none of them — the 2026-08-18 finding (*a stop no end-to-end gate boots is a stop nobody will
  notice breaking*) with the word "grown" quietly in front of it. It now boots the tended
  gardens too, walking each tend's base chain: **91 checks → 224.**
- **`BLOOM_COLOUR` had no coverage row**, so a stop added to it was never required to be
  REACHED by a recording. (The facing lane closed the other half the day before by requiring it
  to be NAMED by the prompt. Named and reached are different claims.)

### 23.8 · Gates

| gate | result |
|---|---|
| `npm test` | **233/233** |
| `tsc --noEmit` | clean |
| `tools/identity.mjs --lane range` | **26/26 byte-identical** — the authored world is untouched |
| `tools/verify.mjs --fixture authored` | **56/56** |
| `tools/gardens.mjs` | **224/224** (13 grown + 19 tended) |
| `tools/floor.mjs` | **13/13** |
| `tools/reach.mjs` | **20/20 fields reach the world** |
| `tools/landmark.mjs --lane range` | **4/4 arrive at 0.00%** |
| `tools/registerstrip.mjs` | 8 registers + 6 bloom colours, every stop clears the charter |
| `tools/nokeys.mjs` | clean |
| `tools/vocabulary.mjs` | **do-nothing 13% → 0%** |

Cost: 32 recording calls plus four thirty-sentence measurement runs, about **$2.55** all in.

### 23.9 · Verified live on the deployed path — `garden.nemi.studio`, 2026-08-20

Not the dev server. The three findings, by name, through the endpoint a visitor reaches:

| said | moved | the garden's reply |
|---|---|---|
| **"Purple trees."** | `palette.register = plum` | *"purple, in this garden's plum, which is an aubergine at this light."* |
| **"White blossom."** | `palette.bloomColour = white`, `palette.blooms = frequent`, `species.blooms = 1.2` | *(nothing — it did exactly what was asked, and an exact answer needs no narration)* |
| **"A bit of wind."** | nothing | *"This garden has no wind."* |

**The honesty check, recomputed rather than trusted.** Each reply's schema was diffed against
the garden that was sent, here, and compared with the endpoint's own `changed`: identical in
all three. Then across the whole thirty-sentence production run — eighteen replies carried a
sentence, thirteen of them naming a neighbour — **every one named a field that had genuinely
moved. Zero false notes.**

And the column itself, re-run against production rather than against a dev server:

| | production `4.4` |
|---|---:|
| MOVED | 25 |
| SAID | 5 |
| **NOTHING** | **0 / 30** |

Identical to the local after-column, sentence for sentence. `"Add a pond."` reaches the
backstop on production too — the third run in a row, so it is a property of the prompt and not
a flake, and it is the one thing this lane leaves short.


## Painted garden production epoch · 2026-09-07

Calvin selected the painted feedback revision as the only garden at `garden.nemi.studio`.
The current identity epoch is now **`painted-garden`**, declared under LAWS §§13, 16–17.
`shots/epochs/painted-garden/` contains 24 authored rim frames, two sheets and `EPOCH.md`
with the per-frame comparison against `flowers`, judgement and causal isolation. The old
`flowers` epoch is untouched. All 24 frames intentionally differ from that old picture;
all 24 release frames are byte-identical to the approved painted feedback sweep.

The three worst differences were composed and inspected at 1:1 in
`shots/lanes/painted-release/identity/epoch-judgement/`. The change is the approved painted
material, tree grammar/planting, grass, petals and light treatment, not an unexplained
identity failure. The previous original-renderer control matched `flowers` in 26/26 checks.
The final default switch itself changed zero of the 24 approved painted frames.

The six-fixture feedback gate passed 336/336; the 312-frame full sweep and 24 sheets were
reviewed before release. The release default passed 63/63 interaction/export checks and
241/241 unit tests, plus the production build and key-leak gate. The grand-portrait SVG-only
correction passed its separate 6/6 checks. Walking profiles at DPR 2 on Apple/Metal measured
599 frames each: authored p50/p95 8.4/16.7 ms, maximal 8.3/15.9 ms; neither recorded a frame
above 33.3 ms or a long task. Retained heap grew about 1 MB in each short run. The dev-only
analytics script returned 404 during profiling; no engine exception was reported.

Evidence remains local and append-only under `shots/lanes/painted-feedback/` and
`shots/lanes/painted-release/`. See [RELEASE-NOTES.md](RELEASE-NOTES.md) for the concise
change record and [PAINTED-GARDEN.md](PAINTED-GARDEN.md) for scope and limitations.

## Painted refinement candidate · 2026-09-07

The published painted build's entry census regressed to 48/48 repeatable and 200/200 live
entrances breaking the established composition limits. These baselines were taken before
any refinement. After placement, foliage, atmospheric response and bark changes, the exact
48 baseline seeds pass 48/48, the new repeatable population passes 48/48, and 200 distinct
fresh browser visits to the final local build pass 200/200. Visibility ≥66% and crown width
≤33% remain unchanged. The shared planting rule and actual painted envelope now feed the
entry predicate; it no longer counts the previous renderer's population.

`gardens.mjs` explicitly passes 224/224. All 32 corpus wake poses meet mid-tones ≥30% and
p50 ≥55, with zero clipped blacks. Spread remains a reported shortfall in some gardens
(91–186). The 312-frame, six-fixture 0/480-second sweep also contains zero clipped blacks.
Its 24 contact sheets were inspected. The fixed near-canopy crop's mean/p95 saturation
changes from 0.762/0.871 to 0.341/0.408. This is a crop measurement, not a semantic leaf mask.
Night views still fall below some directional grades, as they did in the published build;
the ordinary authored dusk view now has spread 116 versus the target 120. These limitations
are reported, not hidden by the strict gate result.

The candidate passes build/types/key-leak, 244 unit tests, 63 product/export checks, and
336 determinism checks across six fixtures. Seven sustained Film downloads through the
actual UI contain all 4,800 requested frames, decode without errors, restore the view/walk
and held transition, and average 29.3–30.0 fps. Walking compositor p95 is 16.7 ms authored
and 16.0 ms maximal, with no frames over 33.3 ms and 0.4 MB retained growth in each short run.

New evidence is named under `shots/lanes/painted-refinement/`: `baseline/`, `acceptance/`,
`full-visual-review/`, `grades/`, `film-acceptance-02/`, `product-check-02/`, and `validation/`.
The complete measurements, test scope, tooling corrections and reproduction tools are in
[PAINTED-REFINEMENT.md](PAINTED-REFINEMENT.md). This is a local candidate; the published
deployment and declared `painted-garden` epoch remain unchanged.

### Release approval · 2026-09-07

After the candidate report and preview, Calvin explicitly approved deployment. Epoch
`painted-refinement` now records the reviewed 24 authored rim frames, copied without
alteration from the final sweep. Ten differ from `painted-garden`; the three worst
triptychs and 1:1 crops were inspected. The prior epoch remains intact. This records an
approved intentional picture change, not byte-identity to the predecessor. See
`shots/lanes/painted-refinement-release/` and `shots/epochs/painted-refinement/`.

### Production acceptance · 2026-09-07

`59c79d6` is deployed at `garden.nemi.studio`. The live entry JavaScript/CSS bytes match
the tested build. A new 200-distinct-seed public census passes 200/200 (minimum landmark
visibility 68.97%, maximum foreground width 28.13%). The live product smoke passes 16/16,
including real chat, sharing, walk-only pause and PNG/SVG downloads. A ten-second Film
download decodes 299 frames over 10.28 s, about 29.1 fps, restores state, and reports 129/300
render frames ran long. This observed warning stays in the record. Production evidence is
in `shots/lanes/painted-refinement-release/`; scope and limits are in
[PAINTED-REFINEMENT.md](PAINTED-REFINEMENT.md).

## v3 drawn-world candidate · 2026-09-09

The separate `codex/v3-drawn-world` worktree changes pixel resolution and the drawing-machine
viewer. Calvin selected the ink-and-stipple direction and the shade/colour of audition
`05-leaf-print`; eight final fixed-pose captures reproduce it byte for byte. Epoch
`drawn-v3` records that intentional picture change beside the preserved `painted-refinement`
evidence. This is a local visual identity, not release approval.

Baseline and final fresh censuses each cover 200 distinct visits with zero breaks;
`gardens.mjs` passes 224/224 on both sides. The final candidate passes build/types/key-leak,
244 unit, 63 existing product/export and 15 new viewer checks. All 20 schema fields reach
the world. Seven Film cases decode all 4,800 requested frames, restore engine/tending state
and average 29.3–30.0 fps. The 312-frame full sweep has zero clipped blacks; its 24 contact
sheets were inspected.

**Release remains blocked.** Maximal determinism is 55/56 on the isolated repeat, with two
pixels differing by one byte; the other five fixtures pass 56/56. Identity against
`drawn-v3` is 25/26 on both its first and isolated checks (three pixels, max delta 1, in
`dusk/08-far-out-east.png`). These repeated small differences remain unexplained under
LAWS §14. No tolerance or existing gate changed. Directional spread also falls materially:
authored pole-wide is 79 at dusk / 83 at night against 120; the selected visual balance is
retained and the shortfall disclosed.

Evidence is named under `shots/lanes/v3-baseline/`, `v3-look/`, `v3-acceptance/`,
`v3-diagnosis/`, `v3-identity/`, `v3-identity-verify/` and `v3-identity-isolated/`.
The full scope, failed checks, numerical grades and recording limits are in [V3-LOOK.md](V3-LOOK.md).
Production remains v2.


## v3 paper UI and drawn night · 2026-09-09

Epoch **`drawn-night-paper-v3`** records the user-requested next picture at t=0 and
explicit t=3600, beside preserved `drawn-v3` evidence. The three worst predecessor
triptychs and 1:1 crops were inspected by the agent. All 24 frames intentionally differ
from the predecessor; the independent new-epoch identity check is **26/26 byte-identical**
(24 frames and two sheets). Declaration records a local candidate, not release approval.

Night is the entry condition, with a small bounded one-hour sky drift. Paper tokens replace
frost across the UI, ground washes are stronger, entrance crown habits and mark footprints
differ, and the pole is a textured flat print. The export reveal is slower and respects
reduced motion. Schema/codec/share paths, gardener, terrain, random draw arity, entry
predicate and export producers are unchanged. The standards, reasons and complete results
are in [NIGHT-PAPER.md](NIGHT-PAPER.md).

Build/types/key-leak, 248 unit, 63 product/export, 15 viewer, 9 paper UI, 224 corpus
and 20 schema-reach checks pass. The new **drawn-night-1** image standard passes 11/11;
all 334 captured frames retain the <0.5% black ceiling. Old exposure numbers remain
reported unchanged: 320/334 frames miss spread ≥120 and 17/334 miss mid-tones ≥30%.
This is an explicit drawn-night standard, not a widened historical grade.

The original 200-seed baseline has one terrain obstruction; the same seed still fails
final acceptance (62.07% visibility versus 66%). A separate 200-distinct-seed live cohort
passes 200/200. Historical-time determinism starts at 335/336 with the authored isolated
repeat passing 56/56. The supplemental hour suite starts at 335/336, but maximal's one
isolated repeat is **54/56**, including a canopy difference at 30 pixels, maxΔ24.
This is unresolved under LAWS §14. **Census and full determinism therefore remain red.**
The new authored identity does not excuse those failures.

Film records all seven offered-duration/adversarial cases, decodes and restores state.
Effective cadence is 28.6–30.0fps on this machine, with late-frame warnings retained.
Evidence: `shots/lanes/night-paper-final/`; epoch source and verification:
`night-paper-identity/`, `night-paper-identity-check/`. All 24 final contact sheets were
inspected. The stronger wash is pleasing at walking height but visibly repetitive overhead.
The local review is `http://127.0.0.1:5174/shots/lanes/night-paper-final/review.html`.
No push, preview deployment or production change is part of this iteration.


## 2026-09-09 · release decision: carry the two reds

Calvin explicitly accepts these faults for this release and authorises production after
recording them. This supersedes the preceding candidate's release hold; it does not turn
any failed assertion green or widen a gate.

- **Known entry-predicate limitation:** seed `7o5h5f2g6q`, paired census 1/200 both before
  and after. Landmark visibility 0.6206896551724138; obstruction by ground
  0.3793103448275862; obstruction by crowns 0. The maximum foreground width is
  0.21991288995 before and 0.23497312796686545 after, below the existing 0.33 limit (`tools/entrycensus.mjs:92`, unchanged from HEAD).
  Terrain causes this pre-existing failure. Predicate, population selection and thresholds
  are unchanged in this release lane. Independent fresh census: 0/200.
- **Known open determinism fault, UNCLASSIFIED:** maximal fixture, check D,
  `under-canopy`, t=3600, pose `{"position":[-189,1.857,52.5],"target":[-190.13,13.89,51.76],"fov":82}`, 2560×1600. Retained isolated-run mismatch:
  30 pixels, bounds (440,869)–(793,915), maxΔ24, tolerance 0. The predecessor at t=780
  was 104 pixels, maxΔ14, bounds (1287,1082)–(1471,1322): it cleared on isolated repeat,
  whereas the current t=3600 failure did not clear in its isolated verification.
  `shots/lanes/night-paper-final/determinism-failure/` retains both originals, diff,
  1:1 crops and report. Also retain the isolated t=0 grove-walk 1-pixel/maxΔ1 result;
  the verification log is not rewritten as a pass.

Classification time box opened 18:53:15 UTC; stopped after the single controlled matrix
completed at 19:15:23 UTC (22 minutes elapsed, under two hours). An initial attempt found
no local server and produced no frames; its log is retained. CPU geometry/instance-array
SHA-256 values, matrices and submission settings matched between two cold contexts.
A full mark-buffer reupload changed no CPU bytes and no pixels. Reversing mesh renderOrder
changed 2,691,171 pixels at maxΔ84, identically in both contexts; restoring it restored
all original pixels. Neither intervention reproduced or explained the retained tiny fault.
The cold pair in this diagnostic also matched: **that does not clear the recorded red**.
The evidence cannot distinguish order dependence from uninitialised state, and does not
rule out either. No speculative shader fix, draw-order change, tolerance change, or
repeat-until-green was made. Diagnostic-only interventions died with their browser contexts.
Evidence and executable probe: `shots/lanes/night-paper-release/classification/`.

### Release candidate with paper stocks · 9 September

`PAPER-STOCKS.md` records the later export request and its explicit expansion of producer
scope. Build/types/key-leak and 252 unit tests pass. Product regression: 63/63; compiled
viewer: 24/24; named-stock contract: 261/261. The additional independent timestamp-capture
comparison stays red (4/5, combined print script 265/266); both the initial 3-pixel Sand
and final 1-pixel Terracotta signatures remain in the record. No captured raster was
replayed or substituted, and no assertion was relaxed. These further pixel-repeatability
observations are disclosed alongside, not declared to share a proven cause with, the
carried maximal-canopy red. The stock-contract checks do not claim to fix that open gate.

The final compiled world matches `drawn-night-paper-v3` **26/26 at tolerance 0**, including
all 24 adversarial rim frames and both sheets. Source contract: 160 files checked,
139 unchanged, 21 explicitly authorised seams, zero unexpected changes. Frame capture,
Film producer, CPU harvest, codec/schema/share, gardener, terrain, RNG and entry census
remain unchanged. These are additional targeted release checks after the already-recorded
full night acceptance, not a replacement for its carried failures.

A new actual night entry `public/og.jpg` (1200×630) and updated OG/Twitter metadata replace
the painterly preview. See `NIGHT-PAPER.md` for the launch captures and the judged Orbit
recording: recommend revising the wash's spatial pattern; no wash/camera change is included.

Short-link preflight: existing `/g/j9rrx7j8t6` resolved HTTP 200 on 9 September; its exact
payload and SHA-256 are retained in `night-paper-release/existing-link-before.json` for
post-deploy comparison. Upstash's current published policy archives free databases only
after **at least 30 days without activity**, with advance warning and a restorable backup:
https://upstash.com/docs/redis/help/faq . Paid plans avoid inactivity archival. This known
activity is already within eight days of the 17 September launch; production mint/resolve
will also be verified. No paid-plan change or new recurring job was made.

If the database were archived, its endpoint would disappear: old `/g/` lookups and new
short-ID writes would fail until a database was restored and wired back to the app. The
backup is not an automatic live restore. Existing long `#g=` URLs need no database. New
gardens and tending remain usable; failed short minting falls back to the self-contained
long URL (`src/entry.ts`), preserving sharing. Short minting itself is not independent of
Redis. Restoring into an empty database alone would not recover old `/g/` payloads.

### Production verified by name · 9 September 2026

Source `0e21dd7ff36d20e34005cbc2c51e5fdd01725714` was fast-forwarded to GitHub `main`.
Vercel deployment `dpl_6ku97oNwZJwfcdfYrXcLZtJy38Lh`
(`the-garden-v2-3achksevb-nemi2.vercel.app`) became Ready and was aliased to
**https://garden.nemi.studio**. No new project, domain, schema or store was created.

The domain's served JavaScript matches the tested local bundle byte-for-byte. Its HTML
contains the absolute versioned night OG URL; the served JPEG matches `public/og.jpg`
byte-for-byte. Live acceptance combines **27/27 checks, zero browser exceptions**:

- Fresh, unflagged entry seed `3m697n2u6b` is full night; paper bar, no blur/glow, guided
  pause holds the camera while time continues. The entry image was inspected.
- Exactly one real tend, “Make the blossom white”, returned HTTP 200 and changed the
  schema through the existing gardener. Seed retained. A real short-link POST returned
  HTTP 200 at **20:27:23 UTC** and minted `/g/h6n6sc2n6d`; GET and page round-trip preserved
  its decoded schema and seed. No chat endpoint was mocked.
- The live viewer defaults to Cream and offers all five named stocks. Actual Terracotta
  Still, Plate and Field carry stock metadata and filenames. Each downloaded file matches
  the exact bytes shown in the viewer.
- Live Film Walk 10s records and restores state: VP9, 2560×1600, **300 decoded frames,
  9.970333s**, 11,132,830 bytes. The recorder reports 30fps; the decoded middle frame was
  inspected. The offered Orbit recording is also retained and judged above.
- Previously issued `/g/j9rrx7j8t6` retains exactly its pre-deploy payload and opens that
  same garden in the new night look. A self-contained `#g=` URL opens the new garden
  with **zero short-store requests**.

Evidence: `shots/lanes/night-paper-release/production-acceptance.json`, `production/`
and `production-complete-02/`. The initial probe read stock options before the menu was
visible; its first continuation encountered the new browser context's welcome. These
partial probes are retained. The corrected continuation waited for the actual menu and
entered through Go in, reused the already minted garden, and made no second tend and no
production change. They are UI-test timing corrections, not hidden endpoint failures.

The successful real Redis write/read on 9 September confirms activity before launch.
Even if this is a free database, Upstash's published minimum 30-day inactivity interval
places inactivity archival beyond **9 October**, therefore beyond **17 September**.
This is a conclusion about inactivity under the current published policy, not a claim
that account billing or other service risks were audited. No plan upgrade was made.

Release retains the explicitly accepted census limitation and unclassified repeatability
fault, including the additional tiny print-capture observations. Exact tolerances and all
historical thresholds remain unchanged; the full suite is not represented as all green.

## 2026-09-09 — export and walk UI cleanup (local candidate)

Requested scope: a narrower export viewer with a static/motion entry page, working live
option previews, clear names/icons, zoom and drag, a walk-only pause control, and removal
of the blue viewport edge. No world or print producer changes. The blue edge was measured
on the focused canvas as `rgb(0, 95, 204) auto 1px`, with no box shadow: the native browser
focus rectangle. The canvas now suppresses that rectangle; controls keep the ink focus ring.

The working export pages cap at 832px and centre; the choice page caps at 512px. Still,
Line drawing (Plate), and Dot print (Field) sit above their controls and the actual output.
The shared paper choice persists across formats. Download is one action in a fixed footer
and saves the exact displayed bytes. Motion records explicitly; choosing settings does not
start a recording. A single renderer owner coalesces pending static requests and discards
stale results on navigation/close. Zoom reaches 1–4× with all edges reachable by drag or
native keyboard scrolling; Fit resets the full image. Decorative captions are removed.

Validation (Apple / Metal-3, headless; evidence under `shots/lanes/ui-cleanup/`):

- Build, types, key-leak and all 252 unit checks pass. Build still enforces the five-stock
  4.5:1 contrast floor; existing measured ratios remain unchanged.
- `viewer-compiled-01/report.json`: **48/48** actual product UI checks, including every
  static dropdown, grain/timestamp, all stocks, exact preview/download bytes and filename,
  full-image drag bounds, rapid choices, closed/in-flight cleanup, responsive layout,
  walk-only pause, camera focus, and a playable Film with restored engine state.
- `state-03/report.json`: **12/12** controlled-producer queue/failure checks. No overlapping
  engine owners, only the latest pending options run, failures hide stale downloads,
  close/reopen waits for restoration, and every object URL is released.
- `product-02/checks.json`: **64/64** existing integration checks, including chat changes,
  share round-trip, all producers, held/live walk restoration and fresh entry planting.
- `paper-surfaces/report.json`: **9/9** paper surfaces, ink contrast, normal reveal and
  reduced-motion checks. The familiar paper UI remains one token system.
- `film-compiled-01/report.json`: real **10s Walk**, 11,661,972 bytes, **300 decoded frames**,
  about **10.02s / 29.9fps**, functional and realtime gates pass, engine restored. One of
  300 frames ran long; the viewer reports it rather than hiding it. Producers and offered
  durations are unchanged; the earlier full duration matrix remains the broader evidence.

The strict epoch comparison is **25/26**, not green: all 12 t=0 frames, 11/12 t=3600 frames,
and both contact sheets match. In `identity/rimsweep-night/08-far-out-east.png`, authored
seed `the-garden-v2`, t=3600, pose `[2400,-2.0213121420453413,0]` toward
`[3400,-2.0213121420453413,0]`, fov55, 2560×1600: **one pixel at (2513,334)** changes from
RGBA `[100,132,81,255]` to `[100,132,82,255]`, **maxΔ1**, tolerance0. The tool labels this a
contention signature; the cause is not established. There was no isolated rerun, tolerance
change, renderer adjustment or replacement reference. Full frames, comparison and pose are
retained under `identity/`. No new visual epoch is declared for an interface-only change.

Earlier census and maximal-canopy faults remain recorded and untouched. This lane does
not claim a new census, charter rebaseline or resolution of those faults. Schema, codec,
share links, gardener, terrain, random streams, draw ordering and export producers have no
source diff. This is a local candidate, not a new production deployment.

Partial tests are retained: `viewer-dev-01` used the hidden checkbox input rather than its
clickable label; `viewer-dev-02` caught the Fit-image transition under reduced motion;
`state-01/02` isolate that sizing issue (fixed by immediate geometry transitions). The first
`product` probe looked for the now-hidden Record control without including hidden roles.
These test corrections did not alter any world thresholds. The strict epoch mismatch above
was not rerun or relabelled as a pass.

### UI cleanup release approval — 10 September

The user approved deployment after the local report explicitly disclosed the one-pixel
maxΔ1 strict-identity exception. The release rebuild reproduces the tested assets
`index-B1hae_vg.js` and `index-BBCJlQ1e.css`; types, stock contrast and key-leak pass again.
Publish this candidate through the existing main → Vercel route, retaining its evidence
and every prior limitation. Production verification will be recorded separately.

### UI cleanup production verification — 10 September

Source **3c9b971** is deployed at **garden.nemi.studio**, through production deployment
`https://the-garden-v2-kykovepro-nemi2.vercel.app`. The served HTML names the tested
`index-B1hae_vg.js` / `index-BBCJlQ1e.css`, and both downloaded assets match local bytes.
The actual production viewer passes **48/48** checks: static/motion navigation, every
static setting and paper stock, exact preview/download bytes, full-image drag and zoom,
cleanup after close, responsive layout, the walk-only circular pause, and canvas focus
without the blue edge. A real 10s Film records, plays and restores the live engine.

### Sky wash, hanging foliage and file types — 10 September, local eye review

Candidate based on **96557db**. **Not deployed, not a declared identity epoch.** The user
requested a sky test before publication, then added more overhang and tree sway. Review:
`shots/lanes/sky-overhang-formats/review-final/index.html`, with independent sky and foliage
sliders and a twelve-second fixed-camera canopy clip. Source hashes are retained alongside
the evidence. Existing production and the approved `drawn-night-paper-v3` epoch remain.

The sky adds a restrained stain from each existing pole's colour, direction and presence.
The drawn haze branch excludes it, so it does not become terrain/foliage illumination or
bloom. In the isolated entry A/B the lower ground crop (rows 1001–1599) has **zero changed
pixels**. The existing six-leaf sprays extend 1.4× down and 1.75× out, using the same marks,
streams and tree anchors. Crown skins and leaves share a slow, absolute-time wind field;
wood stays rooted. The query envelope includes the longer sprays and maximum sway, without
altering the entry predicate or thresholds. The grass shader is unchanged.

Baseline census ran before visual edits: **48/48**, minimum landmark visibility
0.8275862068965517, maximum foreground crown width 0.2682893043329676. The same 48 distinct
seeds pass against the final compiled candidate: **48/48**, identical minimum visibility,
maximum width **0.2928102411691712**, under the unchanged **0.33** limit. Records:
`census-baseline.json`, `census-compiled-final.json`. This scoped cohort does not erase the
previously accepted `7o5h5f2g6q` terrain limitation or replace a launch fresh-visit census.

Before and after, four authored poses at t=0/3600 pass all **11 drawn-night-1 checks**.
No exposure, saturation or black ceiling was widened; no new grade is needed for this
proposal. `grades-before/` and `grades-final/` retain numbers and measured crops.
Strict repeatability on authored pole-wide, under-canopy and grove-walk passes **12/12**:
cold repeat, path return, pinned step count, and the t=3600 endpoint; evidence retained in
`determinism/` and `determinism.log`. The fixed-camera motion preview also rewinds to t=0
with **zero differing pixels**. Its measured headless render p95 is 22.8ms; this is preview
evidence, not a new cross-device performance claim. The prior maximal-canopy and one-pixel
far-out identity faults remain open; this lane neither investigates nor retries them.

File types are **PNG/JPG for Still**, **SVG/PNG/JPG for Line drawing and Dot print**.
Native SVG and PNG return untouched; raster copies use the complete native artboard,
including requested timestamp and drawing furniture. The chosen stock remains in filenames
and PNG tEXt/JPEG COM metadata. Field SVG remains one circle per dot. Changing file type
reuses the native captured edition; preview and download own the same converted bytes.
The native producers, schema, codec, gardener and terrain have no source changes.

Validation: **254/254 unit**, build/types, five-stock contrast including its deliberate bad
pair, and key-leak pass. All **40 stock/print/file combinations** pass **130/130 checks**
(`formats-full-quality/`). The compiled viewer passes **67/67**, including actual downloads
in every offered file type, native-byte restoration, mobile layout, zoom, Film record/play
and engine restoration (`viewer-final/`). Controlled queue/failure coverage passes **16/16**
(`queue/`). These are pre-review scoped checks, not a claim that the full release suite or
new epoch declaration has occurred.

The existing garden integration assertions also pass **64/64** (`integration/`): tending
keeps the seed, recolouring preserves geometry, trees depart/return through the same
transition, a shared garden reopens the same schema, and native exports restore camera
and time. Its historical "grass alone" clock-probe name now covers both canopy and grass
because they share `paintedTime`; the test is renamed accordingly without changing its
assertions. Review-page checks confirm images, sliders, video playback and mobile width.

Retained intermediate findings: JPEG quality 0.95 lost fine coloured dots on Sand,
Terracotta and Deep blue; maximum quality fixes this without relaxing the 30dB diagnostic
floor (final JPEG PSNR range 49.37–54.62dB). The first extended viewer test still expected
one download after adding eight explicit format downloads; it now measures the count
before motion and asserts no increase. The first motion recording was interrupted by a
development navigation; the completed clips use the compiled build. All original reports
remain under this lane; none was overwritten or relabelled green.

Evidence: `shots/lanes/ui-cleanup/production-2026-09-10/fingerprint.json` and `viewer/`
(including its report and screenshots). The previously reported strict-identity pixel and
all earlier carried limitations remain recorded; no thresholds or reference frames moved.

### Approved sky / overhang / formats release — 10 September

Calvin approved the visual preview and explicitly requested publication. The source hashes
match the reviewed candidate. Declare **drawn-night-sky-sway-v3**, t=0/3600, beside the
untouched `drawn-night-paper-v3` epoch. This is an intentional picture change, not a new
schema/share version or a repair of the previously carried determinism faults.
The Open Graph image now comes from the approved entry capture at 1200×630; both HTML
image tags carry the new epoch cache key. The social image is an actual renderer capture.

Full release evidence: `shots/lanes/sky-overhang-formats/release/`:

- Build/types, stock contrast and key-leak pass. The approved-source unit result remains
  **254/254**; viewer **67/67**, queue **16/16**, integration **64/64**, and print encoding
  matrix **130/130** remain applicable. Native producer paths and schema/codec are unchanged.
- `gardens.mjs`: **223/224**, over **32** recorded gardens. All link-image comparisons and
  black ceilings pass; one cold-repeat pixel does not. Grades are reported, not silently
  substituted for the existing **drawn-night-1**, which remains **11/11** before/after.
- Six-fixture determinism at t=0/3600: **333/336**. Authored, sparse-meadow, dense-wooded,
  bloom-heavy and minimal each pass 56/56; maximal is 53/56. No tolerance changed.
- Film: **7/7 functional and realtime gates**, covering offered 10/20/30s durations, Walk,
  both orbit types, maximal worlds and an in-progress tend. All 300/600/900 expected frames
  decode; every case restores engine state. Some captures report 1–13 long frames, retained
  in the status rather than hidden; decoded effective rates are 29.4–30.0fps.
- The same approved fixed cohort remains **48/48**. A separate **200 distinct fresh-browser
  visits** yields **198/200**, not green. Each exception also fails in the live predecessor
  at the same seed. Neither entry thresholds nor seed redraw were changed to remove it.

New fresh-cohort observations (visibility minimum .66; foreground-width maximum .33):

| Seed | Predecessor visibility → candidate | Predecessor width → candidate | Blocker |
| --- | --- | --- | --- |
| `6g5d1u6s2d` | .9655172413793104 → .7586206896551724 | .8012585044342395 → 1.119084836487888 | crowns; ground 0 |
| `2e50392t6e` | .7241379310344828 → .6551724137931034 | .7079222609549592 → .7344239699988913 | crowns; ground 0 |

These extend the known entry-predicate limitations; they are not the terrain-only
`7o5h5f2g6q` case. The longer sprays and conservative motion envelope increase measured
obstruction and the second seed also crosses visibility. Both were already rejected by
the foreground-width census in production. `census-fresh.json` and
`census-exceptions-live-predecessor.json` retain both measurements. No green rerun is claimed.

Strict pixel exceptions, seed `the-garden-v2`, 2560×1600, tolerance0:

| Fixture / phase / pose / time | Pixels / maxΔ | Inclusive bounds |
| --- | --- | --- |
| maximal / A / horizon-grazing / 0 | 3 / 1 | (394,106)–(395,303) |
| maximal / A / orbit-high / 0 | 1 / 1 | (995,1109) |
| maximal / D / east-rumour-wide / 3600 | 1 / 1 | (1973,679) |
| purple(tend) / A / kneel / 0 | 1 / 1 | (1798,57) |
| authored / new-epoch repeat / far-out-east / 0 | 21 / 11 | (1332,457)–(1397,547) |

The new-epoch repeat is **24/26**, not green: 23/24 frames and the night sheet match; the
dusk sheet inherits 10px at maxΔ1, bounds (869,893)–(884,913). Far-out-east is **unclassified**,
not asserted to be GPU contention. Pose `[2400,-2.0213121420453413,0]` toward
`[3400,-2.0213121420453413,0]`, fov55. Maximal poses are the unchanged named manifest poses;
their full camera values and every changed pixel's RGBA are in `strict-exceptions.json`.
The corpus kneel uses its unchanged world-derived pose in `gardens.mjs`.
Full corpus/maximal captures and both epoch sweeps are retained. No isolated repeat,
speculative shader fix, replacement reference or gate widening follows these failures.
The previous maximal under-canopy t=3600 30px/maxΔ24 fault and its t=780 104px/maxΔ14
predecessor remain historically open, even though that pose passed this sweep. The earlier
one-pixel far-out-east at t=3600 is likewise not declared repaired.

Release proceeds under the user's explicit publication request and direction to retain
carried reds rather than widen gates. Production verification follows separately.

### Production verification and requested capture cleanup — 10 September

**463f434** is live at **garden.nemi.studio**. The served JavaScript
`index-5bnnE3aq.js`, CSS `index-BBCJlQ1e.css`, and updated `og.jpg` all match the tested
local files byte-for-byte; served HTML carries the new epoch image URL.
`release/live-fingerprint.json` records the hashes and verification time.

The live domain passes **6/6** fresh-entry/tending/link checks: full night from entry,
one real `Make the blossom white` request through `/api/garden`, unchanged seed, actual
short-link minting, and identical complete schema/seed after a fresh-context round trip
through `https://garden.nemi.studio/g/b67pd59mzx`. The live viewer passes **67/67** with no
page errors: actual PNG/JPG/SVG downloads match their previews, navigation and zoom work,
and a real 10s Film records, plays and restores the engine. This does not erase the
strict image/census exceptions above. Records and screenshots: `release/live-entry/`,
`release/live-viewer/` under the sky-overhang-formats lane.

After publication Calvin explicitly requested removal of unnecessary old image checks
from both v2/v3 `shots` folders. **4,958 generated files / 23,548,715,630 bytes** were
removed. This authorised storage cleanup supersedes earlier statements that all full
lane captures remain on disk: successful and superseded full sweeps/duplicate exports
were pruned. Reports/logs, every declared epoch, compact sheets, current approved review,
live proof, representative Film files and the actual unresolved-fault source pairs remain.
All **1,096 retained files** were checked; regular-file SHA-256 values are unchanged.
No tracked source file, reference asset or file outside the requested folders was deleted.
The complete inventory/deletion record is `shots/cleanup-2026-09-10.json` and
`shots/cleanup-2026-09-10-result.json`; [SCREENSHOT-CLEANUP.md](SCREENSHOT-CLEANUP.md)
records the retention policy and totals. Prior full-frame claims remain historical records,
not claims that every superseded diagnostic is still available after this requested cleanup.

### Film at the visitor's pace — 10 September

The supplied Walk WebM is a valid 300-frame, roughly ten-second VP9 file. Its accelerated
movement came from `film.ts`: the old Walk preset swept t=0…480 across every recording,
so a ten-second film compressed eight minutes of ambient motion. The recorder's delivery
rate was not the cause. Orbits instead pinned t=90, freezing their ambience, and calculated
camera altitude from local terrain each frame, producing the reported vertical bob.

Film now starts at the visitor's current t and samples `start + frame/30` for every shot.
Walk offers Slow (.432m/s, guided pace), Medium (3.4m/s, normal walking), and Fast (6.1m/s,
Shift walking); speed affects camera distance only. It retains the walking rig's terrain
eye smoothing. Both orbit types sample the circle once and hold one altitude six metres
above its highest sampled ground. Their target stays fixed. The camera circle joins at
the seam; running ambience is deliberately not a seamless animation loop.

An export-only revision hold preserves an in-progress tend while ambient time advances.
Success, abort, hidden-tab interruption and recorder errors restore pose, mode, input,
timeline, engine clock, guided walk and tend state, and stop capture tracks. Back/Close
cancel. Every completed motion shot downloads automatically, with no preview. The compact
paper panel has a Walk speed selector and a right-aligned Record button. A dropdown outside
the sheet must not count as a backdrop click; the final UI check caught and corrected that
interaction, and closed dialogs no longer inherit the panel's visible flex layout.

The only world-look edit is sky-wash strength **.032 → .0384 (+20%)**. Declare
**drawn-night-film-realtime-v3**, t=0/3600, under Calvin's explicit request for direct
deployment without another preview. Existing epochs remain untouched. Schema, codec,
share version, garden populations, terrain, seed streams and entry thresholds are unchanged.
The standing entry census and its carried limitations above remain applicable; this lane
does not claim a new fresh-seed census or repair those exceptions.

Evidence: `shots/lanes/film-real-time/`:

- Build/types, stock contrast and key-leak pass; **258/258** units.
- **8/8** sustained Film functional/realtime cases: all three speeds, both orbits,
  10/20/30s, maximal gardens and an active tend. Every requested ambient sample advances
  at 1/30s. Every recorded orbit holds constant altitude and ≥6m sampled clearance.
  5,399/5,400 frames decode; maximal grand-orbit decodes 899/900. Rates are 29.3–30.0fps,
  durations within the unchanged budget. Long frames remain reported, not concealed.
- **14/14** recorder fault/clock checks, **19/19** queue/cancellation checks,
  **72/72** final viewer checks, **64/64** product/export integration checks.
- **11/11 drawn-night-1** grades, unchanged. **336/336** six-fixture determinism at
  t=0/3600. New-epoch repeat **26/26**, including 24 adversarial frames and both sheets.
  Passing this sweep does not classify or close earlier repeat faults.
- Corpus **222/224**, not green. All schema digests, mark counts and black ceilings pass.
  Cold repeat and link comparison share the same one-pixel difference in
  `the-cottage-border / wake / t=0`: (1718,500), maxΔ1, RGB (93,132,75) → (93,132,76).
  Seed `the-garden-v2`, 2560×1600; position `[-200,-.3762434844738285,148]`, target
  `[-399.87126181776387,1.6637565155261715,140.8251341911572]`, fov46. This is a newly
  observed location of the still-unclassified strict repeat fault, not an asserted codec
  change or a claimed GPU-contention diagnosis. `strict-exceptions.json` and the original
  A/B/L/A2 frames retain its full signature. No isolated repeat or gate widening follows.

The initial source-inspecting integration invocation used the compiled server and could
not import source modules; its corrected dev-server invocation passes. The first clock
diagnostic imported a duplicate Vite HMR uniform; the diagnostic now resolves the actual
engine module graph. Both initial logs remain, distinct from product failures. The compact
panel's real dropdown failure and its corrected final test are also retained.

Publication carries the strict single-pixel finding under the existing instruction to
record these faults rather than widen gates. All recording fixes and functional acceptance
checks pass. Live verification is recorded separately below.

### Film production verification and evidence retention — 10 September

**2727356** is live at **garden.nemi.studio**. Served `index-DeykxaD_.js` and
`index-SxnyUCqO.css` match the final tested files byte-for-byte. The existing night Open
Graph asset is unchanged and its served bytes also match. `film-real-time/live-fingerprint.json`
records the hashes and verification time.

Production viewer **72/72**, including an actual 10s Walk automatic download and restored
engine state. Both live orbit types also pass functional and realtime gates: Here20s,
600 frames/20.47s; Grand30s,900 frames/30.03s. All recorded poses keep one altitude,
all ambient samples advance at 1/30s, and both files download automatically. **6/6** real
entry/tend/share checks pass; a white-blossom edit preserves the seed and complete schema
through `https://garden.nemi.studio/g/zjj4aqw1hs`. No page errors. This verifies functionality,
not a closure of the carried corpus/identity findings above.

Following the requested storage policy, remove **183 redundant generated media files /
977,126,176 bytes** from this lane after verification. Keep all106 reports/logs and selected
evidence files (257,421,198 bytes), including strict-fault source pairs, compact sheets,
representative speed/shot recordings and live proof; retained hashes are unchanged.
The new118MB canonical epoch and all previous epochs are untouched. The lane's
`cleanup.json` and `cleanup-result.json` record the complete inventory and result.

### Original-colour Still and Orbit — 360 — 10 September

Add **None**, last after the five colour papers, to Still's Paper colour selector. Cream
remains the initial selection. None exports the original screen colours as PNG or JPG,
without ink conversion or the additional print-grain preset. Filename and embedded
metadata explicitly declare `none`. Its optional timestamp is an appended cream strip;
picture pixels are unchanged. This is not another contrast-tested paper pair. Line drawing
and Dot print keep the last actual paper choice, and choosing any actual paper restores
the shared edition across all three.

Add **Orbit — 360**, an automatic twenty-second turn around the grand tree (current place
if absent), with the existing radius choice and no speed/length controls. Camera height
remains constant. Ease into the exact first/last pose and sample a gently reversing ambient
breath so foliage, grass, petals and sky also return to the starting state. Only this
portfolio preset loops its time; regular Film still uses `start + frame/30`. Downloads
remain automatic, with no motion preview.

The scope is export/UI only. No world rendering, schema, codec, seed streams, population,
terrain, entry thresholds or grade standards change. Retain epoch
**drawn-night-film-realtime-v3**. The standing fresh-entry census and its known limitations,
and the historical unclassified strict-pixel faults above, remain applicable and open.
This lane does not claim to have rerun the census or the 224-check prose corpus.

Evidence: `shots/lanes/still-none-orbit360/`:

- Build/types, five stock contrasts, key-leak and **261/261** units pass.
- Original Still product checks **16/16**: all six choices in the requested order;
  None's 2560×1600 PNG is pixel-identical to a settled screen capture; JPG fidelity
  **50.89dB**; preview/download bytes, metadata, optional timestamp, shared paper state,
  and restored view/time pass.
- Existing viewer **72/72**, all-paper file formats **130/130**, queue lifecycle **19/19**,
  recorder failures/clock checks **16/16**, including cancelling the new loop.
- Film **11/11 functional and timing cases** pass: the existing eight speed/shot/duration
  cases and three new 360 cases (authored, maximal, active tend). All 7,200 requested
  frames decode in this non-instrumented matrix, with unchanged timing budgets. The three
  360 clips each decode600 frames in20.033/20.037/20.062s and return exactly to their
  starting camera pose and virtual time. All orbit heights and restoration checks pass.
- `seams-decoded/` reads those same movies. First/last decoded images retain the same
  composition, with30.50/31.05/30.48dB fidelity (lossy VP9, not claimed byte-identical).
  The separately instrumented authored loop's actual raw first/last frames are
  **byte-identical: 0/4,096,000 pixels changed, maxΔ0**. Its two extra raw readbacks add
  capture cost;599/600 frames decode in20.078s, inside the unchanged recorder budget.

The first Still diagnostic read an old PassNode frame before a browser-frame boundary
and inspected the dropdown before its reveal. Correcting that test timing gives the strict
pixel/ordering results above, without changing the producer or its tolerances. The first
Film extraction invocation lost a comma escape; the recorded movies already passed their
functional/decoding checks. `film-seam.mjs` extracts their endpoints with the corrected
filter, without re-recording them. The initial diagnostic logs remain. A grade-frame
collection helper also assumed an `entrance` pose existed in the old determinism manifest;
it does not. The finished authored sweep is retained as a result, the remaining fixtures
continue once, and the standard eight-frame night audition supplies the grade input.

Lane-end acceptance: **336/336** six-fixture determinism at t=0/3600; **26/26**
byte-identical comparisons against `drawn-night-film-realtime-v3`; **11/11 drawn-night-1**
grades with the existing thresholds. No new pixel exception appeared in these sweeps.
Their passing results do not close the earlier unclassified faults or the carried entry
predicate limitations. Passing temporary full-sweep captures are removed after measurement;
logs, reports, source loop endpoints and representative movies remain.

### Original-colour / 360 production verification — 10 September

**5a98495** is live at **garden.nemi.studio**. Served `index-DiNWaHcF.js`,
`index-SxnyUCqO.css` and the existing night `og.jpg` match the tested files byte-for-byte.
The served HTML still names the night Open Graph image. The lane's `live-fingerprint.json`
records their hashes and the verification time.

The live 360 shot automatically downloads a valid **600-frame /20.038s** VP9 file, restores
the view, retains one camera altitude, and closes at exactly the starting pose/time.
The live garden passes **6/6** fresh-night/edit/share checks: `Make the blossom white`
succeeds through the actual gardener; seed and complete schema survive the real Share
action and a fresh-context round-trip through `https://garden.nemi.studio/g/1m0pwxccnp`.

Live original-colour PNG/JPG downloads, exact screen pixels, dropdown order/default,
metadata, paper synchronisation and view restoration pass. The first live Still run is
**15/16**, not green: the optional timestamp comparison was unequal. That initial harness
version retained its Boolean failure but not the timestamped bytes, so the original pixel
count/bounds/maxΔ are unavailable; do not invent a signature or assert a cause. Source
fixture was authored, seed `the-garden-v2`, t=73.25,2560×1600. One bounded diagnostic adds
stored timestamp images and explicit pixel accounting. It passes **16/16**, including
**0 changed pixels / maxΔ0** for the timestamped picture. Both reports and the diagnostic
source/stamped pair remain. This isolated pass does not close or classify the initial
intermittent observation. No shader change, tolerance change, or further repeat follows.
Future runs of `still-none.mjs` retain the full view/time and stamp pixel evidence.

After validation, remove **132 redundant generated media files /851,711,211 bytes**
from this lane under the requested storage policy. Retain91 files /128,654,035 bytes,
including all reports/logs, strict source loop endpoints, timestamp diagnostic images,
compact sheets, and representative local/live downloads; retained hashes are unchanged.
`cleanup-reviewed.json` and `cleanup-result.json` record the inventory and result. The
initial cleanup plan is retained too; its revision adds the timestamp diagnostic pair.
The successful authored sweep's84 temporary images (465,449,122 bytes) are also removed,
with their inventory recorded separately. All previous fault evidence and epochs remain
untouched.


### Film quality audition — 11 September

Calvin approved a **40 Mbps test** after reporting grainy WebM exports. This is an
encoder-only audition against the current 12 Mbps production recorder, not a deployed
quality change. `film-check.mjs --bitrate-mbps 40` overrides only MediaRecorder's
requested bitrate inside the isolated test browser. It records the product request,
test request, browser-reported encoder setting and measured file bitrate. Without the
flag it preserves the product request. No runtime source or grain setting changes.

Evidence: `shots/lanes/film-quality-40mbps/orbit-40/` and `comparison/`. Compare the
retained production movie at `still-none-orbit360/live-loop/` with this local compiled
build of the same runtime. Fixture authored, seed `the-garden-v2`, start t=113.25,
Orbit — 360, medium radius, fov 46, 2560×1600, VP9, Apple / Metal-3. All **600 sampled
camera poses and virtual times are exactly equal** between the two movies.

| Requested bitrate | File bytes | Measured average | Decoded frames / duration |
|---|---:|---:|---|
| Production 12 Mbps | 24,125,339 | 9.63 Mbps | 600 /20.038s |
| Test 40 Mbps | 71,978,033 | 28.72 Mbps | 600 /20.053s |

The browser reports the test encoder setting as 40,000,000 bits/s; actual file bitrate
is lower. The new clip passes the unchanged functional and real-time checks: complete
decode without errors, automatic download, exact loop endpoints, fixed orbit altitude,
ambient timing and full visitor-state restoration. Eleven of 600 requested frames ran
long; all 600 decode and the duration remains within the unchanged budget. This single
headless run does not establish performance on every visitor's machine or every shot.

`comparison/quality-comparison.png` presents matched first-frame crops at 100% against
the retained raw source in `still-none-orbit360/loop-source/`. Leaf stippling and fine
ground-wash boundaries are substantially better preserved at 40 Mbps. Whole first-frame
RGB PSNR rises 29.74→34.37dB; this includes codec colour conversion and is not a whole-film
fidelity score. The second crop in the exploratory JSON is mislabelled “Sky and paper
tooth”; its recorded coordinates select **ground wash**, as the actual sheet shows.
Paper grain remains unchanged. Matching frame 300 images from both movies are also kept.

No render epoch, schema, codec/share contract, gate, threshold or production asset changes.
This scoped audition does not claim a new full-suite acceptance or close any carried
entry/determinism/timestamp fault. The existing 12 Mbps movie is reused, avoiding a
duplicate full recording and further world sweeps.


### Film size and frame-rate auditions — 11 September

Calvin approved comparing **3840×2400 /30 fps /90 Mbps** and **2560×1600 /60 fps
/80 Mbps** with the retained **2560×1600 /30 fps /40 Mbps** test. Run each new case
once, locally, with the same authored seed `the-garden-v2`, start t=113.25, medium-radius
Orbit — 360 and fov 46. Evidence is `shots/lanes/film-size-fps/`: `large-30fps/`,
`native-60fps/`, and `review/`. Both use the Apple / Metal-3 adapter.

The larger recording uses DPR 3 at the same 1280×800 CSS viewport, preserving composition
and the authored grain scale. Its **600 requested camera/time samples exactly match**
the retained 40 Mbps test. It is rendered at 3840×2400, not upscaled.

The 60 fps experiment uses the local Vite development server. The harness substitutes
only the served `filmPath.ts` declaration `FILM_FPS=30` with 60, and records original/
substituted module hashes. No runtime source file is edited. It requests 1200 samples,
with the existing two render/settle steps per output frame. This override is limited
to local 360 shots; Walk's terrain integration is explicitly outside its scope.
The denser orbit survey changes its fixed altitude by -0.00003592584 world units;
this is recorded rather than claiming all poses equal across unlike frame counts.
The unmodified product status still names 30 fps; the packet measurements below
describe the 60 fps audition. Its starting/ending pose and virtual time match exactly.

| Test | Frames decoded / requested | Duration | Average fps | File size | Actual average bitrate |
|---|---:|---:|---:|---:|---:|
| Retained 2560 /30 /40 Mbps | 600/600 | 20.053s | 29.92 | 71,978,033 bytes | 28.72 Mbps |
| Larger 3840 /30 /90 Mbps | 598/600 | 20.134s | 29.70 | 149,223,451 bytes | 59.29 Mbps |
| Native 2560 /60 /80 Mbps | 1199/1200 | 21.470s | 55.85 | 156,828,577 bytes | 58.44 Mbps |

Both files decode without errors and pass resolution, encoder-setting, requested-time,
loop-pose, fixed-altitude, automatic-download and state-restoration checks. Both also
fall inside the **unchanged** Film budget (≤110% duration; ≥97% frames). This does
**not** establish sustained 60 fps: that attempt runs 7.35% long and 1100 of 1200 requested
frames exceed the 16.67ms pacing deadline. Carry it as an unsuccessful sustained 60 fps
experiment. There is no retry, retiming, frame interpolation or widened tolerance.
The larger 30 fps recording drops two frames and runs 0.67% long; that limitation is
reported alongside its passing existing budget.

`review/larger-frame-detail.png` compares matching first-frame foliage and ground crops
at the larger display scale (the old 2560 image is enlarged only for this comparison).
The 3840 export preserves clearer thin leaf edges and distant wash boundaries. Prefer
the larger 30 fps option for portfolio detail, with native 30 fps /40 Mbps as the smaller
option. Do not offer sustained 60 fps based on this recorder experiment.

This is a local audition, with no production deployment, new picture epoch or runtime
source change. No schema, codec/share contract, grade standard, entry predicate or
strict gate changes. No full-suite acceptance is claimed; prior carried faults remain.
The previous 40 Mbps movie is reused, and only two new movies plus scoped comparison
frames are generated. No full world sweep or numbered frame archive is added.


### Larger Film release — 11 September

The approved recording profile now runs through the actual product producer: **30 fps,
90 Mbps requested bitrate, up to 3840×2400**, preserving the current aspect ratio and
swapping the envelope for portrait. The output is rendered at that size, without
upscaling, and the completion message states its actual dimensions. Device texture
limits still apply. The ordinary garden returns to its prior pixel ratio after every
recording, cancellation and failure; window resizing stops capture with a clear message.
The 60 fps test does not become a product setting.

Initial acceptance evidence: `shots/lanes/film-large-release/`. Build, types, key-leak,
five paper-stock contrast checks and **263/263 unit tests** pass. All **11/11 Film cases**
pass the existing functional and real-time budgets, without a bitrate or size override
in the harness: Walk at slow/medium/fast, Here/Grand orbits, all offered durations,
maximal density, active tending and three 360 loops. Encoded size is 3840×2400 throughout;
encoder requests 90,000,000 bits/s. Automatic download, ambient sampling, fixed orbit
height, closed loop poses/times and restored display resolution all pass.

Across these 11 files, **7,188 of 7,200 frames** decode without errors; frame loss is
reported, not claimed absent. Effective rates range 29.11–29.97 fps, with the longest
relative overrun 20.576s for a 20s Here orbit (2.88%). These remain inside the unchanged
97% frame /110% duration acceptance budget. Files are lossy WebM; requested bitrate
is not a guarantee of the browser's measured average.

Recovery passes **18/18 checks**, including cancellation, recorder construction and
asynchronous failure, early recorder stop, GPU readback failure, hidden tab, empty
output, cancelling the 360 loop, and a resized window. Checks now include the original
pixel ratio and canvas dimensions as well as camera, clocks, walk/tend state and
stopped tracks/recorders. The frame-size unit covers landscape, portrait, square,
large displays, a lower device ceiling, and invalid inputs.

The renderer's picture, schema, codec/share contract, population, terrain, entry
predicate and night-grade targets are unchanged. Retain drawn-night-film-realtime-v3
and carry the previously documented entry, strict-pixel and timestamp limitations.
Final visual/determinism acceptance and production verification follow below.


Final larger-Film acceptance: viewer **72/72**, queue **19/19**, six-fixture determinism
**336/336** at t=0/3600, byte identity **26/26** against drawn-night-film-realtime-v3,
and drawn-night-1 grades **11/11** pass. No full fresh-seed census or 224-check prose
corpus is rerun for this export-only change; their standing results and limitations
remain. Passing temporary determinism frames are deleted, with counts/sizes retained
in `acceptance.json`.

**Still remains 15/16, explicitly not fully green.** The initial original-colour PNG
comparison differs at one pixel, (1931,34), maxΔ1: RGBA(93,131,89,255)→(93,130,89,255).
Fixture authored, seed `the-garden-v2`, t=73.25, 2560×1600, first-person pose position
[-200,-0.4362434844738283,148], target[-199.29255710359132,-0.4362434844738283,
138.0250551606377], fov 46. The later timestamped capture is exact (0 changed pixels,
maxΔ0). Retain `still/screen.png`, `still/still-none.png`, `still/timestamped.png`,
`still/report.json` and `still/pixel-signature.json` with both file hashes.

One control against the current production build (index-DiNWaHcF.js, before release)
passes 16/16. `baseline-still-control/` and `baseline-fingerprint.json` retain that
result. This single control does not classify the candidate's intermittent observation
or prove this exact new signature pre-existed. The Still producer has no behavioural
change in this lane; the common device-limit helper is only made public for Film.
Carry this observation alongside the already-open strict-redraw/Still faults under
Calvin's prior carried-red direction. There is no candidate repeat, shader tuning,
retiming or tolerance change, and the passing full determinism suite is not a claimed
fix for this red. This release's exception is stated before deployment.


### Larger Film production verification — 11 September

**b347240** is live at **garden.nemi.studio**. Served `index-C3TCmk4u.js`,
`index-SxnyUCqO.css` and `og.jpg` match the tested build byte-for-byte; the HTML retains
the night Open Graph image. `film-large-release/live-fingerprint.json` records hashes.

Production **Walk** downloads a 3840×2400 VP9 movie at the 90 Mbps requested encoder
setting: 299 frames in 9.973s, 78,941,460 bytes. **Orbit — 360** downloads 599 frames
in 20.118s at 3840×2400, 149,324,779 bytes. Both pass the existing functional/timing
budgets, ambient/camera checks and full view/display restoration. These are measured
frame counts, not a claim of zero dropped frames. Both actual production movies remain
in `live-film/` alongside their sample traces and reports.

Live viewer **72/72** and fresh-night/tend/share **6/6** pass. `Make the blossom white`
succeeds through the real gardener; the original seed and complete schema survive
Share and a fresh-context round trip through `https://garden.nemi.studio/g/tcx5x4yfdp`.
The earlier local one-pixel Still observation remains carried and unclassified; live
viewer success does not close it, and no stricter comparison is silently relabelled green.

Remove **93 redundant passing media files /2,551,217,458 bytes** from this release lane
after live verification. Keep 20 representative media files /260,212,528 bytes in the
reviewed scopes, including both live movies and compact sheets, with hashes unchanged.
All local Still failure images/signatures and pre-deploy control images are retained
outside the pruning scope, as are every report/log and all previous lanes/epochs.
`media-retention.json` and `media-retention-result.json` record the exact manifest.
The full sweep separately removed 2,418,662,434 bytes of successful temporary frames;
its per-fixture inventory remains in `acceptance.json`. No passing frame archive
accumulates for this export change.


### 2026-09-14 — Restore prose reach in the drawn night (local, not deployed)

Candidate based on **94e70e6**, branch `codex/v3-drawn-world`. See [PROMPT-REACH.md](PROMPT-REACH.md) for the diagnosis, final suggestion vocabulary and reproducible audit. Evidence lane: `shots/lanes/prompt-reach/`.

Repair sky target retuning, signed light-colour deltas and schema-derived pole/ground-light settlement. Resolve existing sky and air registers visibly in the drawn wash. No schema, codec, gardener, terrain/population, entry predicate, draw-order, export producer or gate threshold changes. Ten rotating suggestions have real recorded responses and visible product-UI outcomes; fulfilled requests leave the rotation. The final blossom suggestion is purple, replacing a white audition that revealed the pre-existing yellow-green appearance of the white hue anchors.

Build/types/contrast/key-leak pass; units **272/272**, rotation **6/6**, night grades **11/11**. Final six-fixture strict determinism is **328/336**, not fully green. Final corpus is **222/224**, not fully green. An earlier candidate passed 336/336 and 224/224; those earlier logs are retained without substituting them for the final run. No repeat was used to clear the final failures.

All failures below are exactly **1 pixel, maxΔ1**, 2560×1600, seed `the-garden-v2`, Apple/Metal. Exact poses, RGBA values and pair hashes are retained in `final-gates/failures/signatures.json` alongside the copied full-resolution pairs:

| Fixture/gate | Pose | t | Pixel (x,y) |
|---|---|---:|---|
| authored C | horizon-grazing | 0 | 1460,456 |
| authored D | south-rumour-wide | 3600 | 496,541 |
| sparse-meadow B | dusk-band | 0 | 1814,556 |
| bloom-heavy C | horizon-grazing | 0 | 363,255 |
| bloom-heavy D | east-rumour-wide | 3600 | 2089,574 |
| maximal A, B, C | east-rumour-wide | 0 | 2002,744 |
| bluer(tend) corpus A, B/link | kneel | 0 | 1997,778 |

No classification is claimed; the tool's generic “shared GPU” wording is not proof of cause. The corpus link preserves the schema/seed but its pixel equality check is red. These signatures are not asserted to predate this lane. Carry them alongside the earlier open redraw observations; do not widen or relabel the gates.

The prior-epoch identity comparison remains **22/26** against **drawn-night-film-realtime-v3**. Three source frames each differ by one pixel/maxΔ1: dusk/05 at (1020,848), dusk/08 at (194,408), night/03 at (2404,1449); the fourth failure is the derived night sheet. This comparison preceded the final CPU endpoint and wording changes; the shader code is the same as the final candidate. It is not a claimed exact final-build identity pass. The new requested-register picture is recorded for visual judgement as proposed epoch **drawn-night-prompt-reach-v3**, not declared or re-recorded yet.

Latest tending diagnostics retain **3px/maxΔ1** for Mistier, Quieter and Let it go to seed versus a cold target, at t30/DPR1, bounds (482,187)–(1271,305). Each exact pair/signature remains. Cold targets match for the repaired warming/cooling and moved-light cases. The added purple-blossom UI check follows the final build and does not rerun or replace any strict red.

Film **2/2** downloads and decodes at 3840×2400, requested VP9/90 Mbps, with camera/clock/tend/display restoration and no preview: tending Walk 299 frames/9.988s, maximal Orbit—360 599 frames/20.211s. Both pass the existing timing budgets; the UI reports 6/300 and 46/600 late frames. No claim of zero frame loss. All final movies, traces and compact frame sheets remain in `final-gates/film/`.

No new fresh-seed census is claimed. The entry population/predicate are untouched and seed **7o5h5f2g6q** remains the standing limitation. Static producer gates and the full Film duration/recovery matrix were not rerun. No production deployment occurred. Source/schema fingerprints and scoped media-retention manifests accompany the lane; prior evidence and every final failure pair remain.


Media retention for this lane: remove **1,281 redundant files /6,686,356,667 bytes** after copying and hash-verifying every final failed pair. The sweep runners separately removed **3,115,554,634 bytes** of passing temporary frames after composing contact sheets. Keep the two final Film recordings, compact six-fixture/corpus/suggestion sheets, recorded replies, source/build fingerprints, all logs/reports, selected original diagnostic pairs and all final failed pairs. `media-retention.json` and `media-retention-result.json` are the exact inventory. Prior lanes and epochs are untouched.


### 2026-09-14 — Prompt-reach release authorised

Calvin requested deployment after the local comparison and explicit carried-red report. Source and build hashes match the tested candidate exactly. Declare **drawn-night-prompt-reach-v3** from a single new 24-frame recording at t=0/3600, under `shots/lanes/prompt-reach-release/`. Three predecessor frames retain one-pixel/maxΔ1 differences (dusk05, dusk08, night03); inspect their 1:1 judgement sheets and preserve them. This new recording does not supersede any failed determinism/corpus check or classify its cause. The exact epoch summary and consent are in `shots/epochs/drawn-night-prompt-reach-v3/EPOCH.md`.

Publish with the stated exceptions: strict determinism **328/336**, corpus **222/224**, prior identity **22/26**, three tiny mist-target diagnostics and the standing entry/Still limitations. No thresholds were changed. Build/types/stock-contrast/key-leak, **272 units**, **10/10 suggestions**, **6/6 rotation**, **11/11 night grades** and two measured Film cases pass. Production verification is recorded separately after deployment.


### 2026-09-15 — Prompt-reach production verification

**b468000** is live at **garden.nemi.studio**. Served **index-T3FO71Bn.js** and **index-SxnyUCqO.css** match the tested build byte-for-byte. The night Open Graph image is still referenced by the HTML and its served bytes match the local asset. Evidence: `shots/lanes/prompt-reach-release/live-complete/report.json`.

Production checks pass **20/20**: fresh night entry, a normal welcome-button click, real **Make it warmer** and **Make it colder** requests, visible fixed-time colour changes, original seed retention, all three static previews, and Share through **https://garden.nemi.studio/g/3etkxa0dcm** into a fresh context with identical complete schema and seed **2a476t446g**. Warm/cool each change 759,699 pixels of the 1280×800 fixed-pose/time view (74.19%, maxΔ38). This is a real-model production interaction, not replayed replies.

The first live attempt timed out while waiting for the welcome button to become stable, before any tend. Its original report is retained in `live/`. The complete run pauses the engine before the welcome screenshot/click, following the existing deterministic UI test procedure; the button is visible and enabled and is clicked normally. No production code changed to make the check pass. This does not classify why the first automation attempt timed out.

A real production **Walk** Film downloads **74,989,846 bytes**, VP9 at 3840×2400, **299 frames /10.063 seconds** (29.71 fps). It passes the existing functional/timing budget and restores camera, clocks, walking and display state. The UI reports **38/300 frames ran long**, so there is no claim of sustained perfect 30 fps. Movie, sample traces and compact frame sheet remain in `live-film/`.

The release preserves all carried strict-redraw/corpus/entry/Still findings. No gate was widened or relabelled green. Epoch **drawn-night-prompt-reach-v3** records the approved picture and does not close those faults. Remove **27 duplicate release images /140,584,120 bytes** only after verifying the immutable epoch copies; retain both welcome-attempt reports, the live colour frames, export viewer, Film and the three epoch judgement sheets. The exact retention manifest is in the release lane.

### 2026-09-15 — Four woodland profiles (local candidate)

Based on **2e97e7e**, branch `codex/v3-drawn-world`. [WOODLAND-STYLES.md](WOODLAND-STYLES.md)
records implementation, scope, reproduction and evidence. Silver birch, weeping willow,
English oak and copper beech join the original/blossom trees. Entrance positions, historical
placement draws, schema, codec, gardener, terrain, predicate, UI and export producers stay
unchanged. Tree shape, bark, printed footprint and breeze traits intentionally change.

Evidence: `shots/lanes/woodland-styles/`. **Before any source change**, live census 30/30
and drawn-night grades 11/11. **After visual changes**, the same 30 seeds pass; minimum
landmark visibility stays **79.31%**, maximum foreground width **28.14% → 27.35%**.
A separate fresh-browser census is **30 visits / 30 distinct seeds / 0 breaks**, minimum
visibility **86.21%**, maximum foreground width **27.93%**. No predicate or threshold
change. This does not retire the standing terrain limitation **7o5h5f2g6q**.

Build/types/stock-contrast/key-leak pass. Units **276/276**, night grades **11/11** under
unchanged `drawn-night-1`, all six strict fixture runs **336/336** on the first final sweep.
The corpus is **223/224**, not fully green: `A/overgrown-ruin/kneel`, seed `the-garden-v2`,
**t=0**, 2560×1600, **1 pixel at (1385,766), maxΔ1**, A RGBA(69,91,66,255),
B RGBA(69,91,65,255). The share-link image is byte-identical to A. Full images and hashes,
exact pose and pixel bounds remain in `final-gates/failures/`. No repeat to clear and no
cause claimed. The historic maximal-canopy fault is not closed by this passing fixture run.

All **45** stock print cases pass (five stocks, Still/Plate/Field, stamped and whole-garden
variants). All **11** Film cases pass functional, restoration and real-time checks at
3840×2400 VP9: Walk, Orbit, Grand and Orbit360, including maximal/tending worlds and all
10/20/30-second durations. Decoded effective frame rates are **28.93–29.98 fps**; late-frame
warnings remain visible. No claim of perfect 30 fps. A browser-only buffer check passes
**14/14** assertions for centre/style, paired colours, bow and slot reuse.

The eye review is `review.html`: four clearly labelled controlled profile auditions,
ordinary entry comparison, actual ten-second walk, and the red check. Four authored poses
at t=0/3600 plus full fixture sheets and 24 rim frames were inspected. The controlled
profile tool substitutes only the first entrance tree's style in a served development
module; source/response hashes are recorded and no such flag ships.

**Candidate epoch: drawn-night-woodland-v3**, pending eye approval. Approved epoch
`drawn-night-prompt-reach-v3` and its index remain untouched. The existing 24 rim frames were
compared without a second render: **20/24 byte-identical**; far-east changes
**1,803,583 / 1,817,498 pixels at maxΔ228**; cardinal-plus-X changes **2 pixels at maxΔ8/9**.
`epoch-comparison.json` retains the distribution. No tolerance changed and no production
push/deployment was made.

Woodland media retention: retain the failed A/B/link trio after checking its hashes, all
24 candidate rim frames, final authored views, the four-profile audition, compact gate
sheets, reports and two representative original recordings. Remove **467 redundant
files / 4,372,240,269 bytes** listed in `media-retention.json`; the sweep runner had already
removed **504 passing temporary frames / 2,393,654,242 bytes** after composing its sheets.
The lane now occupies approximately **497 MiB**. Earlier lanes and approved epochs are
untouched. Desktop/mobile review layout, both images and video metadata were checked.

### 2026-09-16 — Woodland release authorised

Calvin requested deployment after the woodland comparison and carried-red report. The
production build and source hashes match the tested candidate exactly. Declare epoch
**drawn-night-woodland-v3** from the existing 24 approved t=0/3600 candidate frames, copied
by hash into `shots/lanes/woodland-release-20260916/`; no second render or gate retry was
used. Three predecessor triptychs were composed and inspected. The approved epoch retains
the full distribution: 20/24 unchanged; two intentionally changed woodland views and two
two-pixel cardinal differences. Previous epochs remain untouched.

Publish the tested result: build/types/contrast/key-leak pass; 276 units, 336 strict fixture
checks, 11 night grades, paired and fresh entry censuses, 45 stock print cases and 11 Film
cases pass. **Corpus 223/224 remains red**, with the full signature retained in the
woodland lane. No tolerance change, no diagnosis of the prior open faults, and no claim
of perfect sustained 30 fps. Live verification follows separately.


### 2026-09-16 — Woodland production verification

**98dd506** is live at **garden.nemi.studio**. Served **index-BRaNPx6P.js** and
**index-SxnyUCqO.css** match the tested candidate byte-for-byte. The night Open Graph
image remains referenced in HTML and its served bytes match the existing night asset.
Evidence: `shots/lanes/woodland-release-20260916/`.

Production checks pass **22/22**: fresh night entry, normal welcome-button click, woodland
entrance profiles, real **Make it warmer** and **Make it colder** requests, visible
fixed-time colour changes, stable seed and tree-profile assignments, all three static
previews, and Share reopening through **https://garden.nemi.studio/g/tehh86vh9g**
with the same complete schema and seed **7o3t632s4l**. All four new
woodland kinds occur in the live entry's tree window. No page errors were recorded.
Warm/cool change 624,968 / 655,072 pixels at maxDelta33/123 respectively in the
1280x800 fixed-pose/time view.

A production **Walk** Film downloads **73,921,960 bytes**, VP9 at **3840x2400**,
**299 frames / 9.988 seconds** (29.94 fps). It passes the existing functional
and timing budgets, with camera, clocks, walking, display and tending state restored.
The UI reports **4/300 frames ran long**; this is not a claim of perfect 30 fps.
The real movie, sample trace, compact sheet and report remain in `live-film/`.

Epoch **drawn-night-woodland-v3** records the approved new picture. The **223/224 corpus**
result and its one-pixel/maxDelta1 exception remain unchanged, alongside prior open
faults. No gate was widened or relabelled green. Remove **27 redundant release
images / 140,092,536 bytes** after checking the immutable epoch copies; retain all
live records, the movie, compact sheets and every earlier failed pair.

## 2026-09-24 — isolated ambient target (local, acceptance pending)

`AMBIENT.md` is the lane boundary and decision ledger. Evidence is under
`shots/lanes/ambient-v1/`. This is a separately built locked shot using the same World,
with a WebGL2 backend, no UI/input, no output grain, visibility/reduced-motion scheduling,
and stable draw compaction. The full Garden build configuration and routes are untouched.

Final browser contract **21/21**, unit **296/296**, types/build/stock contrast/key-leak pass.
The full authored identity suite is **26/26 byte-identical** at tolerance zero against
`drawn-night-woodland-v3`, in `shots/lanes/ambient-v1-full-identity/`. Earlier unrelated
repeatability faults remain open. No epoch of the interactive Garden was redeclared.

Actual local hardware: Apple M5 Pro / ANGLE Metal, headless Chromium. Final cold-HTTP-cache
loopback sample: first completed frame **475ms**, steady CPU+GPU-completion mean **2.12ms**,
**14 draws**, 1920×1080 backing buffer. JavaScript: **272,399 bytes gzip**, 963,461 raw.
Static draw instances (including shadow proxies) **1,121,057 → 108,804**. This does not
reduce the original world's CPU generation or peak allocations by the same proportion.

The first early probe was **1,611ms**. Later samples do not certify a cold driver cache,
and this machine is not a mid-range laptop. Physical-phone and mid-range-laptop numbers
are **not measured**; a phone viewport on this Mac is explicitly just a layout check.
The 1.5s cold-start target remains unaccepted, not widened. `measure.html` prepares the
actual-device collection, with device label, resource transfer sizes and GPU identity.

The actual Vimeo hero (`1227535308`, “tg-web-walk-03”) was identified in the host page and
its t=0 frame retained. It uses a different garden/pose from the saved authored master.
`comparison/contact-sheet.png` makes that distinction visible while separately comparing
the equivalent full and ambient frames. Its exact share/take is still needed to match it.
No host-page edit, production deploy, schema, codec, gardener or export data-path change.

## 2026-09-24 — ambient fidelity correction (local)

The fixed 1920×1080 backing-area limit and DPR 1.5 cap are removed. Native DPR now has
a floor of 2. Output grain/dither and all three dust draws are restored. Grain and sprite
size use the renderer's actual DPR; no host grain overlay remains. Other ambient choices
are retained. No interactive source, build artifact or route changed (132 file hashes).

Final evidence: `shots/lanes/ambient-fidelity-v1/final-check/`, browser **41/41**; embed
**3/3**; unit **296/296**; ambient types/build/key-leak pass. On Apple M5 Pro / ANGLE Metal,
1920×1080 CSS at DPR 2 (3840×2160 backing): first completed frame **465 ms**, CPU+GPU mean
**2.33 ms**, **17 steady draws**. The DPR-2 ultrawide case (5120×2880 backing) is **1.99 ms**.
Both sit below 8 ms; the 30 fps ceiling holds. All measurements are headless, cold HTTP
cache over loopback, not cold-driver, physical-phone or mid-range-laptop certification.

`matched-comparison/` asserts the same schema, seed, camera, time, DPR and 4K dimensions on
both panels, with native-pixel foliage/ground crops. The earlier `comparison/` exposed a
DPR-1 renderer behind an enlarged canvas (stars/dust too small); that diagnostic and the
preliminary measurements remain retained. The final correction sets actual renderer DPR.

`AMBIENT.md` records the current ledger, measurements, integration and limits. Earlier
1.611 s and 1.005 s first-frame observations remain evidence. No gate widening, full-Garden
epoch or deployment. Physical-device/Internet budgets and eye approval remain open.

## 2026-09-24 — ambient star isolation and first-frame correction (local)

`AMBIENT-STARS.md` is this lane's boundary. Before/after three-way sheets in
`shots/lanes/ambient-stars-v1/sky-only-comparison/` hold the same schema, seed, camera, time and
3840×2160/DPR-2 dimensions. The loss falls between full/WebGL2 and ambient/WebGL2.
It was not star removal: all three submit the same 26,000 quads and position/size arrays.
GPU readback found ambient's first star DPR uniform at 1 despite renderer DPR 2; the
unchanged-time redraw supplied 2. Native point clamp ([1,511]) does not apply to these
triangle sprites; blending and tone mapping match.

The ambient-only `preparePixelRatio.ts` seeds new Three screenDPR uniforms from the actual
renderer. No extra warm-up draw, count/size multiplier, shared shader edit or interactive
change. The 960×240 sky crop goes from 1,082 differing pixels / maxΔ191 to **0 / 0** against
full/WebGL2, on ambient's first and only reduced-motion frame. That supersedes the earlier
fidelity lane's CPU-only DPR assurance. Browser **41/41**, unit **296/296**, ambient
types/build/key-leak pass. 4K/DPR 2: **480ms first frame, 2.20ms mean, 17 draws**, M5 Pro
headless local measurement. The 8ms gate and 30fps ceiling are unchanged.

Actual full-build fallback was tested: absent WebGPU or failed initial adapter blocks,
but device creation failing after preflight silently starts WebGL2. Live public JS has
the same configuration. Analytics has no backend/failure event; session incidence is
unknown. FULL-RENDERER-FALLBACK-01 is handed over separately, not fixed here.
Diagnostic failures/attempts remain in this lane; corrected-three-way and final-check
are acceptance. No production deploy or full-Garden epoch change.

## 2026-09-24 — ambient hosting/embed preparation (not deployed)

Scope: `ambient/webflow-embed.html`, the separate `ambient/public/measure.html`,
`tools/ambient-embed-check.mjs`, and ambient integration documentation. No renderer,
interactive UI, Garden build/route, schema, gardener or fallback changes; no identity epoch.
`FULL-RENDERER-FALLBACK-01` remains outside this lane.

- `npm run build:ambient`: types, production build and key-leak pass. Relative asset
  URLs remain `./assets/…`. `measure.html` and `preview.html` ship but are not requested
  by the ambient root. `embed.js` and the poster also stay outside that root request graph.
- Separate-project settings documented in `AMBIENT-EMBED.md`: root `ambient`, outside-root
  source enabled, dashboard install/build/output overrides. Local rehearsal of that build
  command produced `ambient/dist` byte-identical to `dist-ambient`; no Vercel settings changed.
- `shots/lanes/ambient-embed-v1/check-2/report.json`: **53/53** browser/build-contract
  checks. All refused gates request only the poster; no iframe, second asset or application
  console output. Cross-origin lazy start, stable 16:9 layout, offscreen pause/resume,
  changed reduced-motion policy, measurement export and diagnostic stop all verified.
- Local physical host: Apple M5 Pro, headless Chromium/ANGLE Metal, WebGL2, a 1280×720 CSS
  shot at DPR 2 (2560×1440 backing), cache disabled, loopback HTTP. First completed frame
  **481.2 ms**, mean CPU+GPU cost **2.1607 ms**, **17** steady draws, **26.14fps** observed.
  Transfer **274,090 bytes**, including headers and ambient document/scripts; excludes
  diagnostic HTML and host poster. This is not Internet/CDN or physical phone evidence.
- JavaScript: 963,710 B raw / 272,524 B gzip / 219,559 B Brotli. Poster: 283,513 B AVIF.
  A separate 390px/reduced-motion diagnostic on the SAME Mac correctly reports one frame,
  null mean, and refused host admission. It is not a phone sample.
- `shots/lanes/ambient-embed-v1/verification/report.json`: **142 protected files unchanged**,
  including all `src/`, interactive `dist/`, `api/`, package files, root HTML and both Vite
  configurations, plus `vercel.json`. No full-world gates rerun for this non-rendering lane.
- The first `check/` attempt stopped at Chromium's loopback local-network block; retained
  as incomplete harness evidence. `check-2/` serves real built bytes under two intercepted
  HTTPS origins; it does not imply hosted or physical-device acceptance.

Pending: `ambient.nemi.studio` DNS returned ENOTFOUND; no deployment was authorized here.
No physical Android/iPhone or thermal/battery measurements available. The actual Webflow
AVIF URL is still required in the 3,108-character inline snippet. Keep 768px provisionally;
portrait phones get the poster, but a fresh landscape-phone visit can pass. No empirical
mobile recommendation until the documented physical-device procedure is completed.

## 2026-09-25 — isolated ambient deployment wiring, live

`ambient.nemi.studio` now serves the existing ambient application at `/` from Vercel
project **garden-ambient**, deployment `dpl_GBypLEppuEbwk8eBziESkGZbLDZC`.
The old project root was empty with Vite/`dist`, and the production override selected
`npm run build` from `main`/`b7b9ff2`. Ambient source was still local. Thus both domains
served the interactive `index-BRaNPx6P.js` before this lane.

Added only deployment entry/config/wrapper in `ambient/`, deployment notes, a live smoke
check and documentation records. Project Root Directory is now `ambient`, outside-root
source enabled, framework Other, install `npm --prefix .. ci --include=dev`, build
`npm run build` inside ambient, output `dist` inside ambient. The wrapper invokes the
existing root `build:ambient`, verifies ambient identity/protocol and copies its existing
`dist-ambient` output. No shared-source refactor or embed/runtime modification.

Evidence: `shots/lanes/ambient-wiring-v1/`. Ambient production build/types/key-leak pass;
5/5 unit, 41/41 runtime, 53/53 embed/build and 21/21 live checks. Live root/JavaScript and
separate helper/diagnostic documents match local bytes. Actual production cross-origin
iframe handshake, offscreen/hidden pause and resume pass, no UI/onboarding or console errors.
All 290 protected files across V2/V3 unchanged. The interactive project's production remains
`dpl_6PeXRvEXE5xrCVXzxGq8E6AzKQVo`, its public bundle and project settings unchanged.

Deployed by explicit project name from isolated source-upload staging. No Git commit/push,
root Vercel link change or interactive deployment triggered. The initial network-failed
upload created no deployment; retry succeeded. No picture epoch or gate changes.
`ambient/DEPLOYMENT.md` records settings and the future Git-source requirement.
