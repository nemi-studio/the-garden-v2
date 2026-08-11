# V1-FORM — what v1's elements actually are, measured

The form lane's premise is a verdict: **v2's atmosphere surpasses v1's; v2's element GEOMETRY
is worse than v1's.** A verdict is not a number, and this lane is not allowed to move until
the gap it is closing has one. So this file is the benchmark: v1's tree, bush and flower
measured out of the LIVE v1 scene, set beside v2's, at a framing where the two pictures are
comparable.

It is written before the first line of v2 changed, and nothing in it is a re-derivation from
either codebase's constants — every v1 number below came out of the running scene graph
through [`tools/v1form.mjs`](tools/v1form.mjs), which drives v1's own harness and modifies
nothing in v1. (Where a v2 number is derived rather than measured it says so; the v2 column is
re-measured live at lane end through `__garden.trees()`.)

**The bar this lane is judged against is not "closer to v1".** It is *the v2 tree beats the v1
tree*, at walking distance and at wide. v1 is the floor, not the ceiling — and §4 below is
where the ceiling is.

> **§4 CARRIES A CORRECTION (form II).** It said v1's shipped tree has no branches either.
> That is true of v1's CANOPY and false of v1's GRAND TREE, which branches to depth 4 and is
> the best-composed object in either codebase. The error came out of this file's own
> instrument — the benchmark measures v1's live `?stress=` garden, and that garden has never
> contained a grand tree. §4.2 is the mechanism; §4.3 is the recipe, measured.

---

## 1 · HOW THE TWO WORLDS ARE MADE COMPARABLE

v1 is a diorama on an orbit camera in a ±80 world whose trees are ~4 units tall. v2 is a
witness at 1.62 m in a metric world whose trees are 5.5–13 m tall. **No world-unit number
crosses between them**, and a table that put v1's `0.028` beside v2's `0.117` without saying
so would be comparing two different rulers.

Two things do cross, and both are used throughout:

- **MARKS ACROSS** — the crown's own width divided by one mark's diameter. Dimensionless, and
  it is what the eye reads as *grain*: how many separate touches make up this tree.
- **ON-SCREEN PIXELS AT A MATCHED FRAMING** — pin the crown to the same apparent width in the
  frame, and a mark's size in device pixels is directly comparable.

The matched framing is measured off v1 and is the lane's unit of composition:

| framing | what it is | crown width on screen |
|---|---|---|
| **walking** | v1's near read — a 4.0 u crown at 7.12 u, fov 46, 1600 px frame | **998 px** |
| **wide** | the same crown at treeline range: silhouette, not stipple | **290 px** |

`tools/form.mjs` SOLVES v2's camera distance for those pixel widths against a crown it asks
the live world for (`bestCanopySpot` → `canopyOver`) — never a typed coordinate, because this
lane moves the crowns and a typed pose would frame empty air and look fine (LAWS §7).

**What is deliberately NOT matched is the stance.** v1 is framed from v1's orbit camera and v2
from v2's witness at eye height. Asking v2 to stand where v1's camera stood would judge v2
against the one view [`LOOK.md`](LOOK.md) explicitly does not carry over.

---

## 2 · THE TREE

### v1 — measured, 7 canopy crowns in the walking frame

| | min | p50 | max |
|---|---|---|---|
| marks per crown | 4,402 | **5,600** | 6,002 |
| mark radius (v1 units) | 0.0166 | **0.0302** | 0.0384 |
| crown extent w × h × d | 3.44 × 2.20 × 3.12 | **4.57 × 3.07 × 3.73** | 4.57 × 3.20 × 4.40 |
| **marks across** | 58 | **69** | 82 |
| crown aspect (semi-h ÷ semi-w) | — | **0.74** | — |
| COVER (`n·r² / (R·H)`) | — | **1.60** | — |

Construction ([`lib/assemblies.ts`](../the-garden/lib/assemblies.ts) `buildCanopy`): a swept,
tapered trunk tube with a belly bow plus a second-octave reverse curve, crowned by **8–14
squashed-sphere blobs on a Fibonacci shell** (`CROWN_SHELL_FACTOR` 0.75 of the crown radius,
Y-flattened to 0.7), each blob filled with **~400 marks proportional to its own radius**
(`CANOPY_CROWN_COUNT_BASE`), plus one guaranteed **tip clump** burying the trunk terminus.

Three of those are doing the work, and they are the three v2 does not do:

1. **The crown is a CLUSTER OF CLUMPS, not an ellipsoid.** 8–14 blobs at ±45% radius jitter
   on a spread shell — big mother-clumps with small satellites, air between them, a ragged
   silhouette you can count the lumps of.
2. **The trunk enters the cloud and is visible inside it.** `CROWN_SEAT_DEPTH` seats the shell
   0.35 crown-radii BELOW the trunk tip, and the TERMINATION LAW puts a clump on the tip so no
   tube ever ends in open air.
3. **The grain is fine.** ~5,600 marks, 69 across.

### v2 before this lane — derived from `config.ts` at the median tree (`crown=phase26`)

| | value |
|---|---|
| marks per crown | **477** (derived: `COVER·R·H / meanDab²`, clamped [240, 560]) |
| mean dab radius (m) | **0.1167** |
| crown extent w × h | **5.0 × 2.6** |
| **marks across** | **21** |
| crown aspect | **0.52** |
| COVER | **2.00** |
| branch tubes per tree | **0** |
| crown lobes per tree | **1** |

### The gap, at the matched walking framing

| | v1 | v2 before | v2 ÷ v1 |
|---|---|---|---|
| mark diameter on screen | **14.5 px** | **46.6 px** | **3.2× too coarse** |
| marks across the crown | **69** | **21** | **3.3× too few** |
| marks per crown | **5,600** | **477** | **11.7× too few** |
| crown aspect (h ÷ w) | 0.74 | 0.52 | **flatter — a parasol, not a canopy** |
| crown lobes | 8–14 + tip | 1 | — |

Those five rows are the lane, and the pictures say the same thing faster than the table does:

| | walking |
|---|---|
| v1 | [`shots/lanes/form/v1/v1-walking.png`](shots/lanes/form/v1/v1-walking.png) |
| v2 before | [`shots/lanes/form/v2-old/form-walking.png`](shots/lanes/form/v2-old/form-walking.png) |

v1's is a lumpy cloud of thousands of small round touches with a curved trunk running up
inside it. v2's is a **flat disc of countable flat facets on a bare pole** — the lollipop the
brief names, and at this range the individual dabs read as confetti rather than as foliage.

**The COVER note, because it is the one number that goes the OTHER way.** v2 already carries
*more* coverage than v1 (2.00 against 1.60) — v2's crown is not too thin, it is too COARSE.
Which is why the brief's instruction is size down AND count up rather than simply count up:
holding COVER at 2.0 while tripling the fineness would cost 9× the marks and buy a denser
mass, not a finer one. The lane holds the **READ** — v1's grain — and lets COVER fall toward
v1's 1.6, which is what makes the target 4,100 marks rather than 5,100.

---

## 3 · THE OTHER TWO SPECIES

### Bush

| | v1 (measured, 8 clouds) | v2 before (derived) |
|---|---|---|
| marks | **~650** | **26** |
| extent w × h | **0.90 × 0.35** | 2.0 × 0.8 |
| marks across | **19.6** | 20.8 |
| **COVER** | **4.36** | **0.075** |
| silhouette | mound, per-specimen radius/squash bands | one squashed hemisphere |

Marks-across is nearly identical and **COVER differs by 58×**. That is the whole finding: v1's
bush is a dense little MOUND and v2's tuft is a wispy scatter at the same grain. v2's tuft is
also more than twice as wide as v1's bush while carrying 4% of its marks, so it reads as a few
flecks hovering over grass rather than as a shrub with a silhouette.

### Flower

v1's flower ([`buildFlower`](../the-garden/lib/assemblies.ts)) is a real assembly: a swept
**stem tube**, a **petal-structured head** on one of six species presets (daisy, coneflower,
bell, dome, star, lantern), a centre boss, and — where the species asks for it — a filament
spray and an orb dome. Petals are placed on the golden angle with per-flower dimension draws.

v2's "bloom patch" is **10–22 dabs scattered on a disc at ground level**, lifted by their own
size plus a small jitter. There is no stem, no head, no petal, and no structure — it is a
coloured smudge on the floor. At walking distance that is the single least-resolved thing in
the v2 garden.

---

## 4 · v1'S CANOPY HAS NO BRANCHES — *AND ITS GRAND TREE DOES*

> **CORRECTION, form II.** The paragraphs below were written in the form lane as *"v1 has no
> branches either"*, and one clause of that was true and the rest was wrong. It is corrected
> here rather than deleted, because the shape of the error matters more than the error:
> §4.1 is what still stands, §4.2 is what was wrong and how the instrument produced it, and
> §4.3 is the recipe that should have been on this page from the beginning.

### 4.1 · What stands: THE CANOPY is a single swept tube

v1's ordinary tree — the one there are twelve of in a garden — is a **single swept tube**.
`canopyLayout` builds one trunk centreline and puts the crown on a shell around its top;
there is no fork anywhere in `buildCanopy`. So v1's ordinary tree reads as a tree without
branches, and it earns that on **crown structure and grain alone** — clumped lobes, a trunk
seated inside the cloud, and 69 marks across.

That still sets the form lane's two jobs apart, and both still hold:

- **Matching v1's canopy** is a job about GRAIN and CROWN CLUMPING. It was most of the
  visible gap and the form lane closed most of it.
- **Beating it** is what an armature is for.

### 4.2 · What was wrong, and why the instrument said it

The form lane went on: *the recursive armature is wired only to `grandtree`, which v1's own
`KIND_SCALE` comments call a PROBE, "not a judged dial", and which does not appear in the
shipped garden.* Three claims, and the last two are false:

| the claim | the fact |
|---|---|
| the armature is wired only to `grandtree` | **true** — `spikeTubes` has exactly one caller, `buildGrandTree` |
| `grandtree` is a "PROBE, not a judged dial" | **the PROBE comment is about the SCALE DIAL, not the tree.** `KIND_SCALE.grandtree` and `KIND_UNIT_SCALE.grandtree` are both `1.0` and both say so: *"neutral until the drawn-ness verdict (no per-tree variation yet)"*, *"footprint/minDist governance waits on the drawn-ness verdict"*. What is deferred is per-tree variation, not the tree |
| it "does not appear in the shipped garden" | **false.** It is in the Gardener's tool enum and its prose, in `validation.ts`'s kind enum, in `KIND_CAPS` at **1 per garden** (the strictest cap v1 has), in `INSTANCE_COST`, in `placement.ts` at a min-distance of 6.0 — the largest footprint of any kind — and it has its own spawn notice. It is v1's LANDMARK, governed as one |

And the mechanism of the error is [`tools/v1form.mjs`](tools/v1form.mjs) itself, which is
the reason this correction is a page rather than a footnote. `--measure` walks v1's **live**
scene, exactly as LAWS §7 asks — and the live scene it walks is v1's `?stress=` synthetic
garden, whose `buildStressGarden` plants **canopy, bush, patch and hedge, and nothing else**.
There has never been a grand tree in the frame the benchmark measures. The instrument was
sound, the discipline was obeyed, and the population was wrong.

> **LAWS §7's amendment, met from the widest end.** *A number being measured is not evidence
> of it being the number you needed.* Phase 3B met this as a proxy that correlated; this is
> the version where the quantity was not near the one of interest at all — it was drawn from
> a population the object of interest was not in, and every individual number was correct.
> **A sampling frame is an instrument, and an instrument that cannot see the subject reports
> its absence as a property of the world.**

`v1form.mjs --grand` is the fix: it plants one through v1's real hydrate path, waits for it
to be in the scene before it measures anything, and reports both the live crown and the
skeleton out of `spikeTubes` itself. Everything in §4.3 comes from that run.

### 4.3 · THE RECIPE — v1's grand tree, measured

| | value |
|---|---|
| tubes | **121** — depth 4, splits 3, `(3⁵−1)/2`, merged into ONE draw |
| tubes / mean base radius / mean length, per level | 1 · 0.170 · 3.51 → 3 · 0.0935 · 2.75 → 9 · 0.0514 · 2.16 → 27 · 0.0283 · 1.69 → **81 · 0.0156 · 1.32** |
| total drawn limb | **184 units** of tube on a 9.1-unit tree |
| taper / length decay | **0.55 / 0.78** per level, uniform |
| branch lean | **33° ± 12°** off the parent axis, azimuth `az₀ + k·2π/3 ± 0.75 rad` |
| curvature | belly-bow + second-octave reverse curve, `curveAmp` **0.21 of the tube's own length**, on a random perpendicular axis with a random sign, plus a gravity droop of `0.04·L·frac²` |
| crown marks | **8,503** (7,815–8,503 over three seeds) |
| mark radius | **0.020 / 0.0276 / 0.035** — the CANOPY's own band |
| crown extent w × h × d | **9.78 × 5.15 × 10.34** |
| **marks across** | **187** |
| **COVER** (`n·r²/(R·H)`) | **0.49** |
| height | **9.1** — against the canopy's 4.0 |

Four things in that table are the recipe, and they are not the four the form lane guessed at.

1. **THE CROWN IS THE ARMATURE, not a shell around it.** There is no crown ellipsoid and no
   crown shell anywhere in `buildGrandTree`. Foliage is placed in exactly two ways: a **tuft
   of 40–70 marks at radius 0.35 on every one of the 81 terminal twig tips**, and **4–7 marks
   at radius 0.26 on every path point above 0.62 of the skeleton's height** — the branch
   coverage that clothes the upper limbs. The silhouette is therefore a *consequence* of where
   the limbs went, which is why the tree can be 10 units wide and still read as one object.

2. **THE GRAIN IS PINNED, AND IT IS PINNED TO THE SMALL TREE.** `grandTreeMarkScale` is
   `CANOPY_UNIT_BASE × BUSH.unitScale` — the *same two constants* a neighbouring canopy's
   crown mark reads. v1's comment states the law outright: **"density grows, mark size never
   does."** A tree twice as tall gets 1.5× the marks at 1× the mark size, and the measurement
   confirms it: 0.0276 against the canopy's 0.0302. This is the single most important line in
   this document for form II's first item, and v2 currently does the opposite —
   `TREE_SCALE_DAB` scales the dab WITH the tree, and `grand.dabScale` scales it again.

3. **THE COVER IS LOW AND THAT IS THE POINT.** 0.49 against the canopy's 1.60 — a third the
   density. The grand tree is not a bigger cloud, it is a **sparser** one spread over three
   times the area, and what fills the gap is the limbs you can see through it. A crown at
   canopy COVER on this envelope would want 28,000 marks and would be a balloon.

4. **IT IS WIDER THAN IT IS TALL.** Crown span 9.8–10.3 against a total tree height of 9.1,
   and a crown depth of 5.15 — so the crown is **1.13× the tree's height across** and occupies
   the top 56% of it. v1's canopy is 1.14× its height across. **Both v1 trees are as wide as
   they are tall**, and this is the number form II's composition item is about: v2's median
   tree is 13.0 m tall carrying a 5.0 m crown — **0.38×**, a third of v1's proportion.

| | v1 canopy | v1 GRAND | v2 (before form II) | **v2 GRAND, built** |
|---|---|---|---|---|
| height | 4.0 | **9.1** | 7.8 (median) | **29.7** (realised; the dial says 26) |
| crown width ÷ tree height | 1.14 | **1.13** | **0.65** | **1.06** |
| marks | 5,600 | **8,503** | 3,050 near / 380 far | **45,783** |
| mark radius | 0.0302 | **0.0276** | scales with the tree | **0.0507 — the canopy's own, unscaled** |
| marks across | 69 | **187** | 57 near / 25 far | **309** |
| COVER | 1.60 | **0.49** | 1.60 | **0.82** |
| branch tubes | 0 | **120** | 0–2 | **120** |
| foliage placement | 8–14 blobs on a shell | 81 twig tufts + limb coverage | 7 lobes on a shell | **81 twig tufts + 558 limb clumps** |

> **THE RECIPE WAS BUILT — form II close-out, 2026-08-10.** The v2 column above is measured out
> of the live world through `__garden.grand()`, which is `trees()`'s counterpart for the one
> tree that is not in the tile field: every extent in it is a bounding box of dabs that were
> written, not a constant read back. The build is `grandArmature` in `src/world/flora.ts`; the
> reasoning is [DECISIONS](DECISIONS.md), 2026-08-10, and the rest of the numbers are
> [BASELINE-V2 §8.1](BASELINE-V2.md).
>
> **Only one number in that column is set by a constant, and it is not the height.**
> `GRAND_TRUNK_FRAC` is v1's 3.51-on-9.1 and sets the LEADER; every length after it is a decay
> of its parent's and every direction a lean off its parent's axis. So the 29.7 m and the 1.06
> ratio are consequences of the recipe rather than targets it was fitted to — which is the
> property that makes 1.13 v1's number rather than v1's preference.
>
> **Where v2 departs, and why**: COVER is 0.82 against v1's 0.49 (the walk asked for mass, and
> `GRAND_TUFT_COVER` carries that raise explicitly), and the gravity droop is applied to each
> limb's TIP rather than along its length, because v2's limbs are instanced cylinders bent by a
> shared vertex-stage expression with no gravity term. The endpoint reproduces exactly and the
> curve approximates.

The pictures, measured at the two framings this document uses (v1's; v2's are not reproduced
here — the close-out ran no sweep, see [BASELINE-V2 §7.3](BASELINE-V2.md)):

| | walking | wide |
|---|---|---|
| v1 grand tree | [`shots/lanes/form2/v1-grand/v1-grand-walking.png`](shots/lanes/form2/v1-grand/v1-grand-walking.png) | [`shots/lanes/form2/v1-grand/v1-grand-wide.png`](shots/lanes/form2/v1-grand/v1-grand-wide.png) |

The walking frame is the argument. A sinuous bole divides into three at about a third of its
height; the limbs are **visible through the crown** rather than buried under it; the crown is
a broad, shallow, lobed mass with real sky between its lobes; and it is unmistakably the same
species as the small canopies standing beside it in the same frame, because the marks are the
same size. Everything form II asks for in items 1 and 2 is in that one image.

---

## 5 · THE TARGETS THIS LANE IS BUILDING TO

Derived from §2 and §3, at v2's median tree (crown semi-axes 2.5 × 1.3 m):

| quantity | v2 before | **target** | **achieved** | why |
|---|---|---|---|---|
| marks across (near field) | 21 | **≥ 56** | **57** (41–75) | v1's 69 at v1's COVER; 56 lands the mark at ~18 px against v1's 14.5 |
| marks per crown (near field) | 477 | **~2,800** | **3,050** | `COVER 1.6 × (H/R) × across²` |
| marks per crown (beyond ~20 m) | 477 | **~450** | **380** | a 40 m tree is 200 px tall; 477 marks there is 10 marks per pixel |
| crown aspect | 0.52 | ~~**≥ 0.70**~~ | **0.54** (0.35–0.71) | **RETIRED, form II.** The target came from v1's CANOPY. v1's GRAND tree — a broad tree, which is what v2's now is — measures **0.53**. A broad crown is a shallow crown; see §4.3 |
| crown lobes | 1 | **3–7** | **5–7** | v1's 8–14 blobs, distributed over branch ENDPOINTS rather than a shell |
| branch tubes | 0 | **1–2 medium, 0 small** | **0 / 1 / 2** | past v1 |
| bush COVER | 0.075 | **~1.6** | **~1.5** | v1's mound is 4.36; 1.6 is what the budget buys |
| flower | disc of dabs | **stem + petal head** | **stem + 4–8 petals + centre** | v1 has six species; v2 gets one grammar with seeded variety |

**FORM II re-aimed three of these and added the one row that was missing.** The `achieved` column
above is the FORM lane's; form II's is [`BASELINE-V2.md`](BASELINE-V2.md) §2 and §3. The row that
was missing is the one the composition complaint was actually about:

| quantity | v1 canopy | v1 GRAND | v2 form lane | v2 FORM II |
|---|---|---|---|---|
| **crown width ÷ tree height** | 1.14 | **1.13** | 0.65 | **1.12** |
| crown grains in the world | 1 | 1 | **2**, 2.3× apart | **1** |
| marks across, near / far | 69 | 187 | 57 / 25 | **80 / 80** |
| dab scales with the tree | no | **no** | yes (`^0.4`) | **no** |

**And the budget ceiling, measured rather than assumed.** The brief says perf headroom exists
and is for spending. It does — but not without limit, and the limit is not the GPU:

| marks in the world | CPU per frame (static pose, no re-tiling) |
|---|---|
| 388,000 (shipped) | **2.6 ms** |
| 1,036,000 (spike) | **10.9 ms** |

The frame budget is 8.33 ms at 120 Hz, and `MarkCloud.commit` re-uploads **every instance
every tick** — deliberately, because committing only on change is what the determinism gate
caught losing uploads (LAWS §2, `marks.ts`). So the wall is upload bandwidth at roughly
**12.8 µs per 1,000 marks**, and the affordable ceiling is **~600,000 marks** with room left
for tile builds.

600,000 marks cannot give every tree in a 130 m field 2,800 dabs — that would take 1.3 M. It
can give the trees you are STANDING NEXT TO 2,800 each while the far field carries fewer than
it carries today, which is the brief's "distance-graded density allowed" and is what §5's two
different crown targets are.

---

## 6 · WHAT THE LANE LANDED

**527,159 marks · 4,500,604 mark triangles · 14 draw calls · frame p50/p95 8.3/9.1 ms
walking · CPU p50 2.70 → 7.10 ms.** Every target in §5 met or within 15% of it, except the
crown aspect (0.61 against 0.70) and the far-field grain, which are the two open items.

The full record, the epoch, and the four things this lane broke or found are in
[`BASELINE-V2.md`](BASELINE-V2.md) §1–§5. The review is
[`shots/lanes/form/REVIEW.png`](shots/lanes/form/REVIEW.png).

The `achieved` column above was measured with `node tools/form.mjs --measure`, which reads
`__garden.trees()` — the tree table the near-crown field renders from. It is the same kind of
number as v1's column: what the frame is made of, not what the code intends.
