# LAWS — the rules v2 does not renegotiate

[`LOOK.md`](LOOK.md) is the charter: what the picture must be. This file is the
engineering constitution underneath it: the invariants that make the charter *checkable*,
and that every later phase inherits whether it wants to or not.

Five are ported from v1, where they were learned the hard way. §2 and §4 are new in
Phase 1, and both exist because v1's harness had to *manufacture* from outside a property
the engine should have had from the start. §8–§10 are new in Phase 2, and all three are
about keeping Phase 1's guarantees true once the world has content and moves. §11 is new in
Phase 2.5 and is about what a look-dev lane owes the gates that run after it.

Phase 2.5 also amended §5, §8, §9 and §10 rather than adding laws for them — the amendments
are marked in place. §10's is the one worth reading first: it shipped a grain that satisfied
every word of the law and that nobody could see.

Phase 2.6 added no law and amended three: §7 (the frame-cost metric is bistable, so it can
show a pass and never a margin), §9 (a lit share is a proportion and what the eye reads is a
count — the same mistake, met a second time from the other end), and §11 (an override a
measuring tool silently drops does not fail, it agrees with you). All three are the same
kind of amendment: a law that was true, obeyed, and quietly measuring nothing.

Phase 3A added §12 and amended §7 and §11. §12 is the one to read: it was written as a
determinism precaution in Phase 2 and turned out, three phases later, to be the property that
makes a world DESCRIBABLE. The two amendments extend an existing discipline from the look-dev
knobs to the world itself — the gates now run per fixture, and every fixture defaults to the
one that ships.

Phase 4 added §15, §16 and §17. §15 is how a world can be revised while somebody is standing
in it without acquiring a history. §16 and §17 are one finding and its procedure: identity
turned out to be a property of the compiled shader rather than of the arithmetic in it, so
"byte-identical" needs a date on it — and the decision about whether a difference matters
needs a person in it.

Phase 3B added §13 and §14 and amended §7 and §11. Both new laws are about EVIDENCE rather
than about the picture, and both were already true as practice before they were written down:
§13 is why "byte-identical to what shipped" is still checkable a phase later, and §14 is what
lets a failing determinism gate be read rather than merely obeyed. The amendments record the
lane's own two measurement failures, which are the same failure twice — a number that was
measured, and was not the number that mattered.

§18 is added after Phase 4 and is unlike every law above it: it is about how a lane is RUN
rather than about what the world is. §7 says what a claim about the picture must rest on
and never said when to go and get it, so the safe reading — sweep everything after every
edit — became the expensive one. §18 names the three moments a full sweep belongs to and
scopes everything else. The working-discipline form of it lives in [`CLAUDE.md`](CLAUDE.md);
this is the authority.

§19 is added 2026-08-09 and is the second law about how a lane is run. It is the other half
of §16: a shader is compiled FOR an adapter, so the adapter is part of the identity — and it
had been a silent premise of a shipped guarantee since the day captures went headless, since
what that measurement actually showed was that headless and headed agree *on this adapter*.
Nothing asserted it. A software rasteriser passed the GPU gate, rendered a different picture,
and would have written it under the same filename as a frame drawn on Metal. §19 asserts the
adapter at `launch()` and refuses anything else by name.

§20 is added 2026-08-19 and is not a new discipline: it is [§12](#12--the-arity-is-engine-owned-the-acceptance-is-prose-addressable)
answered in the one dimension §12 never mentioned. §12 settled how MUCH a description may
say and left WHERE unanswered, because until a visitor could speak to a garden from inside it
nobody had asked. §20 draws the line before the question is answered rather than after, so
that the field which would carry a place — if one is ever built — arrives against a rule
instead of writing one.

A law is not a style preference. Breaking one of these does not make the picture worse in
a way you can see and then decide about — it makes a guarantee somewhere else silently
false.

---

## §1 · THE SEED IS THE WORLD

*(ported from v1)*

Everything variable in this world descends from ONE string, [`WORLD_SEED`](src/world/config.ts).
No `Math.random`. No `Date.now`. No `performance.now` in world code. No reading uninitialised
memory and hoping.

Seeded values come from two primitives, both in [`src/engine/rng.ts`](src/engine/rng.ts):

- `rngFor(id)` — a mulberry32 stream seeded by FNV-1a of an identity string. Keys
  *sequences* off *identities*.
- `latticeHash(ix, iz, seed)` — a single value keyed off a 2D integer cell. Keys *fields*
  off *positions*.

The second one is why `heightFor` can be a pure function of position rather than of
traversal order (§4).

**Consequence:** the same seed yields the same WORLD on every machine, forever, with nothing
persisted. Change the seed string and you get a different world; change anything else and you
are supposed to get the same one.

**And the word `world` in that sentence is load-bearing** ([§16](#16--a-changed-shader-is-a-changed-picture),
added in Phase 4). What is invariant forever is every number `worldFor` produces — where each
mark stands, how big it is, what colour it drew. What is invariant only *within a deployed
build* is the last bits of the pixels a driver renders from those numbers. This law promises
the first and has never been able to promise the second; Phase 3B's documents said "the same
world, bit for bit, forever" and that conflated them.

**PHASE 3A MADE THE SEED AN ARGUMENT, AND SPLIT ONE FACT INTO TWO.** `worldFor(schema, seed)`
takes it explicitly, and `STREAM` became `streamsFor(seed)` — the suffixes character for
character unchanged, so `streamsFor(WORLD_SEED)` yields exactly the strings Phase 2.6 hashed.
The split is the law restated rather than weakened: **the seed is the WORLD, and the schema is
the GARDEN that grows on it.** The same description at two seeds is one garden on two pieces of
country; the same seed at two descriptions is one piece of country planted twice. The corpus
holds the seed fixed on purpose, so every difference between two contact sheets is a difference
the description asked for.

What did NOT move: the terrain. `heightFor` reads only the seed, so the land under all six
canonical gardens is the same land — which is what makes the crest, the valley and the walk
corridor comparable across the corpus at all (§4, §7).

---

## §2 · DETERMINISM IS AN ENGINE FEATURE, NOT A TEST FIXTURE

*(new in v2 — the direct lesson of v1's harness)*

Time in this engine is `tick(dt)`. The wall clock is a **driver**, not a definition.
`requestAnimationFrame` is one implementation of that driver and it is the default one;
`__garden.step(n)` is another. Nothing in the world can tell them apart, because nothing
in the world reads a clock — it reads the `dt` it is handed.

The engine therefore exposes, as ordinary public API and not behind a build flag
([`src/debug.ts`](src/debug.ts)):

```
__garden.pause() / resume()      the driver, detachable
__garden.step(n)                 n ticks of exactly 1/60 s, each rendered
__garden.setPose(pose)           exact camera placement; both controllers go inert
__garden.setMode(mode)           fp | orbit | posed
__garden.setInput(input)         synthetic movement (scripted camera, profiler)
__garden.heightFor(x, z)         THE height function (§4)
__garden.info()                  seed, frame, pose, dpr, size, world stats
__garden.cpuMs()                 CPU cost of the last driven frame
__garden.capture()               PNG of the exact current frame, after GPU completion
```

**Why this is a law and not a convenience.** v1's harness had to take over
`requestAnimationFrame` so that no frame would render during load, stub a React DevTools
global hook to locate r3f's zustand store, and mutate a live `OrbitControls` object to
place the camera — three separate intrusions, all of them fragile, all of them existing
only because the engine had no opinion about time and no door to its camera. Determinism
imposed from outside is a property of the harness. Determinism designed in is a property
of the engine, and only the second kind survives a refactor.

**The gate.** [`tools/verify.mjs`](tools/verify.mjs) asserts three separate claims, because
"deterministic" quietly means three different things:

- **A · cold-boot reproducibility** — the same shot in two browser processes is byte-identical.
- **B · path independence** — a shot captured after visiting the other thirteen equals the
  same shot captured cold. *This is the strong one:* it says the engine has no history.
- **C · step-count independence at a pinned t** — 12 steps equals 60 steps. In Phase 1 this
  was trivially true because nothing was temporal; in Phase 2 it is a real claim about the
  time freeze and about the grain being a function of `t` rather than of frames rendered.
- **D · time is a pure function, and it is not constant** (Phase 2) — the same shot at the
  same `t` is byte-identical, AND the same shot at `t = 0` differs from `t = T_SETTLE`. The
  pair is the point: a world that ignored time entirely would pass the first check alone.

If a capture is not bit-identical, **that is an engine bug, not a harness bug.** Fix the
engine. Phase 2 exercised this twice and both times the gate was right — see
[`DECISIONS.md`](DECISIONS.md) for the stale-GPU-upload bug and the ember-broadcast bug it
caught, neither of which was visible from JavaScript.

---

## §3 · THE SUFFIX-STREAM LAW

*(ported from v1, verbatim in force)*

To add a new seeded property to something that already exists, you **open a new stream**:

```ts
const bright = rngFor(`${seed}:brightness`)   // a NEW stream
```

You do **not** insert a draw into the middle of an existing stream. A stream's draw order
is LAW; inserting shifts every later draw and silently re-rolls the entire world.

Where appending to an existing stream is genuinely right, the draw goes at the **END** and
the canonical order is written down at the site (see `GroundSubstance.buildTile`). Every
suffix in the world is declared in one place, [`STREAM` in `src/world/config.ts`](src/world/config.ts),
so "is this suffix taken?" is a file lookup rather than a grep.

---

## §4 · ONE HEIGHT FUNCTION

*(new in v2)*

`heightFor(x, z)` in [`src/world/terrain.ts`](src/world/terrain.ts) is the single source of
truth for where the ground is. The ground mesh, the first-person camera, the ground dust,
and everything ever planted here read **that function and only that function**.

It is a **pure function of position** — no accumulation, no traversal order, no "build the
world first" step. That is what makes a second consumer free to add, and it is what makes
§2's path independence possible at all: a camera-following mesh whose vertices came from a
stateful generator could not be re-centred without drifting.

Corollaries:

- **No GPU transliteration.** The height field is not re-implemented in a shader for
  displacement. A CPU copy and a GPU copy of "the same" noise are two sources of truth
  wearing one name, and they will disagree at the fourth decimal place on the day it
  matters.
- **Normals come from the analytic gradient**, not from a finite difference over mesh
  neighbours. Mesh-relative normals depend on tessellation; tessellation moves when the
  mesh re-centres; shading would shimmer. `heightAndGrad` returns both, and the gradient
  is as much a pure function of position as the height is.

---

## §5 · THE COLOUR-SPACE LAW

*(ported from v1)*

> Every colour is **authored in sRGB** and **lives in linear**. There is exactly one
> `srgbToLinear` per shader seam and exactly one sRGB encode at the end of the pipeline.
> A value that crosses the seam must be **transferred**, never **reinterpreted**.

In v2 that is four concrete facts:

1. Authoring happens once, at module load, in [`src/world/palette.ts`](src/world/palette.ts).
   Nothing downstream ever sees an sRGB byte.
2. The scene renders into a **linear HDR** buffer (`pass()` → `HalfFloatType`). Lighting,
   haze and additive marks all composite in linear, unbounded above.
3. [`src/render/grade.ts`](src/render/grade.ts) applies exactly **one** tone transform:
   exposure → contrast → saturation → highlight roll-off → grain → black lift → dither.
4. three applies exactly **one** sRGB encode, last. `renderer.toneMapping` is pinned to
   `NoToneMapping` **precisely so it cannot become a second transform**.

Phase 2.5 added a post stack — far-field defocus and a lens bloom — and put it at step
**0**, in linear HDR, BEFORE the tone transform. That placement is the law, not a
preference: bloom is light spilling in a lens and defocus is light landing in the wrong
place, and both happen to RADIANCE. Run after the roll-off they would be blurring a
*picture of* light, which is a different operation that happens to look similar until the
highlights are involved. Nothing was added to the tone transform itself; it is still one.

If `srgbToLinear` ever appears inside a shader that is not a material's authored-colour
seam, the law is broken and the picture is wrong by a gamma.

---

## §6 · DARKNESS IS A PLACEMENT, NEVER A CRUSH

*(v2's reading of [LOOK.md §6](LOOK.md), promoted to a law because it is structural)*

The measured finding across both corpora is that *neither the references nor v1 clip their
blacks* — v1's darkness was a **choice of placement**, not a crush artefact. v2 abandons
the placement and keeps the discipline.

Made structural in two places, not left to taste:

- **The black lift** (`BLACK_LIFT`) is applied after the tone curve, so **no path through
  the output transform can reach 0**. The ≤0.5% black-clip target is not something the
  grade happens to satisfy; it is something the grade cannot violate.
- **Contrast is multiplicative, not additive.** `y = p·(x/p)^k`, not `y = (x−p)·k + p`. The
  additive form has a zero crossing at `x = p(k−1)/k` — with the shipped k and pivot, every
  value below sRGB byte 40 would be crushed to black *and its hue with it*, while a black
  lift applied afterwards hid the damage in the clip statistic. The multiplicative form
  cannot cross zero.

---

## §7 · WHAT IS MEASURED IS WHAT IS CLAIMED

*(ported from v1: validation as a trust boundary)*

A claim about the picture is made with `tools/`, at DPR 2, against the fourteen-shot
manifest at both endpoints of the long dusk, or it is not made. In particular:

- **Frame cost is measured while WALKING.** A profiler holding a frozen pose measures a
  lie about this engine: the two most expensive things it does (re-centring the ground
  mesh, re-tiling the dust field) are triggered by movement and never happen in a static
  frame. `--static` exists only to price the difference.
- **rAF deltas are vsync-bound and cannot show headroom.** `__garden.cpuMs()` exists so the
  real number is reportable.
- **AND THEY CANNOT SHOW MARGIN EITHER** (Phase 2.6). On a variable-refresh display the
  metric is BISTABLE: it reads 8.3 ms while the GPU makes the 120 Hz deadline and 33.3 ms
  when it misses, with nothing in between. So *"p95 9.0 ms"* means *"under 8.33 ms of GPU,
  by an unknown amount"* — it is a PASS, never a measure of how much budget is left, and it
  must not be quoted as one. The corollary bit twice in one pass: a transient machine state
  looks exactly like a regression, so a frame-cost comparison is only evidence when the two
  configurations are run INTERLEAVED and REPEATED. A 1% geometry change appearing to
  quadruple frame time is a reason to re-measure, not a bisection result.
- **"No rim" is an eye's verdict, and the eye gets an adversarial set.** The fourteen shots
  are framed; [`tools/rimsweep.mjs`](tools/rimsweep.mjs) is twelve poses chosen to *find* an
  edge — plan-down from 1200u, 2400u outside the corridor, an 8° lens on the horizon — run
  at BOTH endpoints, because a rim hidden by dusk haze could reappear when the horizon band
  drains.
- **THE SHOT LIST IS DERIVED, NOT TYPED** (Phase 2). Poses come from
  [`tools/makeshots.mjs`](tools/makeshots.mjs), which resolves every eye height against
  `heightFor`, finds the corridor's real crest and valley by search, and asks
  `bestCanopySpot` where the canopy actually is. Hand-typed coordinates stop testing what
  they claim the moment the seed or the spawn moves: the under-canopy shot would still
  render, just with no canopy in it, and the contact sheet would look fine.
- **A test that cannot fail is not a test.** The near-field mid-tone target is measured on
  frames aimed AWAY from every pole. Measured with the primary pole in shot it passed
  comfortably and proved nothing about the marks.
- **AND A SHOT LIST IS DERIVED PER WORLD, NOT PER PROJECT** (Phase 3A). Once there are six
  gardens there are six manifests, because eye heights, the corridor's canopy spot, the poles
  and the spawn are properties of a PARTICULAR world. Six sheets sharing one hand-copied shot
  list would be six sets of poses aimed at the authored world's furniture. `makeshots.mjs
  --corpus` derives all six, and it prints a warning when a fixture's vault shot has no crown
  overhead — `minimal` has none, and the shot has to say so rather than render empty sky and
  look fine.
- **AND THE GATE IS AN INSTRUMENT WITH A PRECONDITION** (Phase 3A). Run concurrently with a
  CPU-heavy image job, `verify.mjs` reported two failures at **8 pixels, maxΔ 1** and 13
  pixels; run alone, the same two fixtures passed 56/56 twice each. So the guarantee's honest
  form is *bit-identical on a machine that is not sharing its GPU*. The signature is what
  distinguishes the two cases and it should be read before the exit code: an engine bug does
  not look like eight pixels at maxΔ 1. Both of the real ones this gate has caught were
  structural — a canopy that vanished, an ember that broadcast — because history changes what
  is DRAWN, not the last bit of a few pixels.
- **DETERMINISM IS THE GATE WITH NO ANNOTATIONS.** A value target is a grade and can be
  argued about per garden; §2's four checks are a law and run over every fixture at tolerance
  0. A world description does not get to buy its way out of byte-identity. 336/336.
- **AND A NUMBER BEING MEASURED IS NOT EVIDENCE OF IT BEING THE NUMBER YOU NEEDED**
  (Phase 3B). §11's amendment says being right about a value is not evidence of being wired
  to anything. This is the other half, and Phase 3B met it twice building one constant.
  The garden floor was first set from `densityAt` at one wavelength per cover, then from a
  two-dimensional `densityAt` grid sampled over a 60 u disc. Both were real measurements of
  the live field through the debug API, obeying every word of §10 — and both were measuring
  something NEAR the quantity of interest because it was easier to reach than the quantity
  itself. The 60 u disc is the sharper case: the ground-mark field only extends ~30 m, so the
  mean was dominated by a ring the marks never occupy, and it read a planted 0.0913 for a
  world with **thirty live marks in it**. The floor is now a table of `liveGroundMarks`, which
  is the quantity the guarantee is about, and its predictions land within 0.3% of what the
  world actually grows. **When a constant governs a threshold, measure the thing the threshold
  is stated in — a proxy that correlates is a proxy that stops correlating somewhere.**

The rim sweep has already earned its place once: it is what caught the average-height
approximation in the haze integral (see [`DECISIONS.md`](DECISIONS.md)).

---

## §8 · TIME IS A PURE FUNCTION OF `t`

*(new in Phase 2)*

Every time-varying value in this world is `f(t)`, where `t` is virtual elapsed seconds.
Not `f(path)`, not `f(frames rendered)`, not an accumulator. `Timeline` holds one scalar
and derives the sky's four colours, the haze scale, every pole's gain, the sky
substance's brightness and population, the ground dust's gain, all three light
intensities, and the grain's phase.

**Why it is a law and not an implementation detail.** A conventional day/night cycle
integrates state per frame and is therefore a HISTORY — and a history is exactly what
§2's path independence forbids. Set `t = 400` and the world is precisely what it would
have been had you stood here for four hundred seconds, whether you got there by waiting,
by scrubbing, or by a harness pinning it. That is what let Phase 2 add a moving world
without weakening a single Phase 1 guarantee.

Corollaries:

- **Entry is always `t = 0`, and the drift is monotone.** It never brightens; reloading
  returns to dusk. The drift is something presence buys, not a loop you can wait out.
- **The pacing is chosen by measurement, not by the shape of a curve** (Phase 2.5). Phase 2
  eased with `smoothstep`, whose zero derivative at 0 made the first four minutes of a
  thirteen-minute arc a dead zone. The replacement integrates a MEASURED sensitivity model
  so the per-MINUTE change in the frame is flat — 3.1–4.2% against `smoothstep`'s
  0.9–5.2%. `tools/easing.mjs` is what the claim is made with; a curve's plot is not
  evidence about what a viewer notices, because the picture is a nonlinear function of the
  phase.
- **`setTime` FREEZES.** `step(n)` advances time by `n/60` s, so "pin `t = 0` and render 12
  frames" would otherwise capture `t = 0.2` — reproducible, but a lie about what the shot
  is. A pinned `t` has to mean what it says or check D is measuring nothing.
- **BOTH endpoints are graded states.** Dusk holds the Phase 1 targets. Deep night is
  admitted under the ref-05 conditional: mid-tone mass may fall below 30% *only if* the
  bright-pole spread reaches ≥ 160 in pole-facing wides. Dark has to buy the pole.

---

## §9 · THE AUTHORED-COLOUR CLAMP IS A CONTRACT

*(ported from v1, in force from Phase 2 when there was finally something to colour)*

A growing thing does not get to pick its own colour. It draws an ANCHOR from a weighted
table (~84% deep greens and teals, ~16% bloom accents) and the result is clamped into
night-garden discipline: saturation capped so nothing goes neon, lightness floored so
nothing goes to mud, blooms lifted in value so they read luminous rather than merely pale.

The clamp is applied at the ONE point where a seed becomes a colour
([`anchoredMarkColor`](src/world/palette.ts)), so there is no path by which an
out-of-palette value can reach a buffer. Floors are applied BEFORE ceilings, so a ceiling
always wins on conflict — the matte-pigment invariant.

**THE LIT FEW (v1's ANCHORS law).** A seeded MINORITY of marks carry a lit albedo plus a
capped additive ember. v1's wording, which Phase 2 had to relearn empirically: *the glow
must be made of DISCRETE LIT MARKS, not a gradient.* Three constraints keep it that way:

- the share is small and layer-specific (0.5% of ground marks, 1.8% of foliage, 12% of
  blooms) — the ground layer needs its own because it carries an order of magnitude more
  marks than everything else, and the same gate that reads as sparks up a tree reads as
  fairy lights in the grass;
- the ember is the mark's own hue **pulled toward its own luminance** (`EMBER_SAT`), because
  a fully saturated ember is an LED, not a lit leaf;
- `EMBER_LUMA_CAP` is a hard per-channel ceiling in linear, so no tuning pass can promote a
  spark into a lamp.

**A SHARE IS NOT PORTABLE BETWEEN LAYERS OF DIFFERENT POPULATION** (amended Phase 2.6). The
ground layer's own share is written above as a fact about the ground. It is not — it is the
general rule, and Phase 2.6 met it again from the other end. `LUMEN_CROWN_MARK_SHARE` (0.4)
was set for a crown of ~300 dabs, where it lights about 120; applied unchanged to the grand
tree's crown of 12,000 it lit 4,800, which is not a tree with sparks in it but a lamp with
leaves painted on. The grand crown carries its own constant and lights ~145 — the same
ABSOLUTE presence, in a crown forty times the size.

Stated once, so it stops being rediscovered per layer: **a lit share is a proportion, and
what the eye reads is a count.** Any layer whose population differs by an order of magnitude
needs its own constant, and that constant is set BY the count it produces.

**THE LUMINOUS FEW** (Phase 2.5). The near-field cosmic pass admits *true* emissives for a
much smaller set: a seeded ~14% of bloom PATCHES and ~5.5% of crowns, gated per OBJECT
rather than per mark, at `EMBER_LUMA_CAP_LUMINOUS` (0.66) instead of `EMBER_LUMA_CAP`
(0.38). Three constraints keep this a hierarchy rather than a glow-bomb, and the first is
the one that matters:

- **The cap is a SECOND constant, carried per mark**, not a raised version of the first.
  Raising what a lit leaf may do and raising what a lit *tree* may do must not be the same
  edit — the ordinary lit minority is ~1.8% of every crown in the world, and it is what
  goes wrong at scale.
- **The gate is per object.** 12% of the dabs in a bloom patch is glitter; every dab in one
  patch in seven is a light in the garden. The difference is the whole point of the pass.
- **Not even a luminous crown lights all of itself** (`LUMEN_CROWN_MARK_SHARE`, 0.4). v1's
  wording still governs: the glow is made of discrete lit marks.

---

## §10 · GRAIN IS DETERMINISTIC FROM BIRTH

*(new in Phase 2)*

The film grain advances in DISCRETE steps of the VIRTUAL clock — `floor(t · GRAIN_HZ)` —
and is otherwise a pure function of screen position. Never the wall clock, never a frame
counter, never accumulated deltas.

This is a law because of what it cost the last time. v1 inherited a grain effect from a
library whose shader was `rand(uv · (1 + time))` while its comment claimed to be static;
pinning it cost that lane a virtual clock injected over `requestAnimationFrame`, a
90-frame warm-up pump, and a long investigation. v2's grain was deterministic before it
was visible.

**Two jobs, as named presets** — one implementation, two intensity constants:

| preset | amplitude | measured σ at viewing scale | for |
|---|---|---|---|
| `LIVE` | `GRAIN_LIVE` (0.040) | **2.2 sRGB bytes** | what the world wears while you are in it. Default. |
| `STILL` | `GRAIN_STILL` (0.090) | **4.8 sRGB bytes** | heavier, for capture and print, where a frame is looked at rather than moved through. |

Switch with `__garden.setGrain('live' | 'still')`.

**Grain sits BEFORE the black lift in the post chain**, and that ordering is load-bearing:
grain is signed, and grain applied last could push a shadow pixel to zero and quietly
break the one guarantee §6 makes structural. With the lift downstream, no path through the
output transform can still reach 0.

### Phase 2.5 added the second half of this law: *and it is measured*

Phase 2 satisfied every word above and still shipped a grain nobody could see. The audit
([`DECISIONS.md`](DECISIONS.md), Phase 2.5 §3) found σ **0.91 bytes** at viewing scale for
`LIVE` — below one step of the 8-bit output it lives in, i.e. arithmetically incapable of
being perceived. Two things were true at once and neither was visible from the shader:

1. **The amplitude had never been measured.** It was chosen by reading `0.028` and
   reasoning about it. `tools/grain.mjs` renders the same pose twice, differing only in the
   grain term, and reports the per-pixel σ of the difference in OUTPUT BYTES.
2. **The grain was authored in DEVICE pixels.** At the shipped DPR 2 its period was half a
   CSS pixel, so the display's own downsample averaged four independent samples together
   and halved σ before anyone looked. The seed is now quantised to a CSS pixel
   (`grainPixel`), which makes the amplitude mean the same thing at DPR 1 and DPR 2.

So the law now has a number attached, and the number is the thing the constant is set BY:

> **An intensity constant that has never been measured is a guess wearing a decimal point.**
> Change `GRAIN_LIVE` or `GRAIN_STILL` and re-run `tools/grain.mjs`; the table above is
> what it must say.

---

## §11 · ONE SHIPPED CONFIGURATION, AND THE KNOBS DEFAULT TO IT

*(new in Phase 2.5)*

A look-dev lane needs two builds of the same world differing in exactly one decision, so
[`src/lookdev.ts`](src/lookdev.ts) reads a handful of overrides from the query string —
`mark`, `post`, `ease`, `cosmic`, `grain`, `bloom`, `crown`, and from Phase 2.6 `trees`,
`grass`, `grand` and `trunk`. They are the only thing in this engine that reads a URL other
than `?dpr=` and `?harness=`.

**Every one of them defaults to the shipped value.** `?harness=1&dpr=2` — the string every
gate uses — therefore boots the world that ships, and `verify.mjs`, `rimsweep.mjs`,
`profile.mjs` and `levels-image.mjs` all measure the product rather than whatever a flag
left on by accident produced. `isShippedLook()` exists so `__garden.info()` can say so.

Three things this is NOT, stated because each is a real temptation:

- **Not quality tiers.** There is one target configuration and it is ultra. A knob that
  makes the world cheaper is a knob someone will ship by mistake.
- **Not a weakening of §1.** No override feeds a seeded stream. None of them can change
  what a mark IS — only how the renderer draws one, or where on its own curve the clock
  starts. The seed is still the world.
- **Not a permanent home for rejected work.** `mark=sprite`, `ease=reanchored` and
  `grass=fine` are the A/Bs' losers, kept because a decision whose alternative cannot be
  re-rendered is a decision no one can check. When a phase's record is closed and its sheets
  are stale, the losers go with them.

The corollary is the load-bearing part: **a rejected direction has to stay runnable for as
long as the document that rejects it is the current record.** `crown=phase2` exists only
because the crown re-balance was the one softness decision that was geometry rather than
rendering, and without it "before" would have been a comparison against a memory.

**A FIELD IS NOT A FIELD UNTIL A SYSTEM READS IT** (Phase 3A) — the same amendment as the one
below, one level further out and with a better disguise. `mood.air` resolved correctly, was
reported by `__garden.resolved()`, was asserted under `Object.is` by a unit test, was declared
by two fixtures — and `atmosphere.ts` went on reading the constant, so six gardens rendered at
one extinction and a no-rim sweep called itself thick air it did not have. Being right about a
value is not evidence of being wired to anything, and the check therefore cannot be *is the
value right*: it has to be **does changing it change the picture**, which is the only question
that cannot be accidentally satisfied. `tools/reach.mjs` is that question, and it must be run
when a field is added.

**A KNOB IS NOT A KNOB UNTIL A TOOL READS IT** (Phase 2.6). `tools/README` claimed from the
day this law was written that every tool accepts `--look`. `profile.mjs` silently ignored
it, so every attempt to price a look-dev decision profiled the shipped build instead and
reported a plausible number — three identical answers in a row is what finally exposed it.
An override that a measuring tool drops does not fail; it agrees with you. So the law's real
demand is not that the knobs exist but that **`isShippedLook()` is reachable from every tool
that makes a claim**, which is why `profile.mjs` now prints the look whenever it is not the
shipped one.

**AND THE SAME NOW GOVERNS THE WORLD ITSELF** (Phase 3A). `?fixture=`, `?seed=` and
`?schema=` join the look-dev knobs as things that read a URL, and every one of them defaults
to the shipped garden — so `?harness=1&dpr=2`, the string every gate has used since Phase 1,
still boots exactly what it booted before, character for character. The corollary is stronger
than for the look knobs, because a wrong fixture is a wrong WORLD rather than a wrong
rendering of the right one: **`bootWorld` asserts that the fixture it got is the fixture it
asked for**, comparing `__garden.info().garden.fixture` and throwing on a mismatch. Phase
2.6's amendment above says a dropped override agrees with you; a dropped fixture would agree
with you about a different garden.

**A RENDERING CONTRACT IS NOT A WORLD NAME** (Phase 3B). Phase 3B added a fifth way to name a
world — the share fragment `#g=…` — and the first routing rule for it read
`harness || fixture || seed || schema` as *"the URL names a world"*. That quietly made
`?harness=1#g=…` boot the SHIPPED garden while claiming to boot the link's; `tools/gardens.mjs`
reported a million pixels of difference between a garden and its own share link, and the codec
was innocent.

The mistake was conflating two different things a URL says. **`?harness=1` is a RENDERING
CONTRACT** — boot paused, detach the driver — and `?fixture=`, `?seed=`, `?schema=` and `#g=`
are **WORLD NAMES**. They are orthogonal, and the harness has always combined them:
`?harness=1&fixture=minimal` boots minimal. So the precedence is a query name, then a fragment,
then the shipped world; and `?harness=1&dpr=2` carries no world name at all, which is why this
amendment makes §11's founding sentence *sharper* rather than weaker. **The entry experience
appears only when the URL says nothing whatsoever**, and the harness never types a URL that
could reach it.

---

## §12 · THE ARITY IS ENGINE-OWNED, THE ACCEPTANCE IS PROSE-ADDRESSABLE

*(new in Phase 3A — and it is Phase 2's fixed-arity rule, promoted)*

Phase 2 wrote the fixed-arity rule as a comment in [`flora.ts`](src/world/flora.ts) and as a
determinism precaution: every per-item loop draws the SAME NUMBER of values from its stream
whether or not the item ends up existing, so that nudging a density constant cannot silently
re-roll the world. Phase 3A discovered that the same rule is what makes a garden
**describable**, which is a large enough claim to be its own law:

> Everything a description can say about HOW MUCH grows is a multiplier on an **ACCEPTANCE
> TEST**, applied after the draw that decided where the thing would be. Nothing a description
> can say is a **COUNT**.

Concretely: `species.grass`, `species.tufts`, `species.trees` and `species.blooms` scale the
test a mark has to pass. `GMARK_PER_TILE`, `TREE_MAX_PER_TILE`, `TREE_CROWN_MARKS[1]`,
`FLORA_PER_TILE` and every capacity derived from them are engine constants and are not
reachable from a schema, a URL or a model.

**Three things follow, and the first is why this is a law rather than a preference.**

1. **THE SUFFIX-STREAM LAW SURVIVES PROSE.** Trees, tufts and bloom patches share ONE stream
   and are drawn in that order — eighteen, then seven, then five. A field that changed how
   many trees were *drawn* would shift the stream offset of every tuft and every bloom in the
   world: a schema field for one species silently re-rolling two others, which is precisely
   what §3 exists to forbid. Because the multiplier reaches only the acceptance test, turning
   the trees down leaves every bloom exactly where it was.

2. **NO DESCRIPTION CAN ALLOCATE.** A capacity is `slots × per-tile arity`. The emptiest
   garden in the corpus and the fullest one build the same instance buffers and submit the
   same twelve draw calls over the same 388,000 instances; the difference is which of them
   are degenerate. A field that could raise a count could raise it to 200,000.

3. **THE FAILURE MODE IS LEGIBLE.** "Denser than the field can express" is a clamp with a
   reason, not an out-of-memory.

**The cost, stated because it is real and it is permanent.** A nearly-empty garden pays a full
garden's frame budget. That is the price of the guarantee, and it is not a bug to be optimised
away later without a rule: a description that could make the world CHEAPER is a description
that could ship a quality tier, which §11 already forbids from the other direction.

**The corollary for the draw statistics.** Once a retired mark is a degenerate rather than an
absent one, a draw count says nothing about how full a garden is — `minimal` and `maximal` both
report 388,000. `MarkCloud.liveMarks` exists for that reason and is maintained O(1) in
`set`/`hide`, because the alternative is scanning 105,000 floats per tick to report a
statistic. A number that cannot distinguish the emptiest world from the fullest one is not a
measure of content, and reporting it as one is how a corpus stops testing what it claims.

---

## §13 · EVIDENCE IS APPEND-ONLY

*(new in Phase 3B, and it is the precondition Phase 3A's headline claim was resting on)*

Phase 3A published a claim this project now depends on:

> The authored fixture is **byte-identical** to the pre-schema build: 24 full-resolution
> rim-sweep frames and both contact sheets diff to zero against files written **before
> `schema.ts` existed**.

That claim has a precondition nothing enforced: **the old files have to still be the old
files.** Every render tool in `tools/` writes to a fixed path, so the obvious way to re-check
byte-identity is to re-render over the evidence and diff it against itself — which passes
unconditionally, proves nothing, and looks exactly like success. It is the purest form of the
failure §7 keeps meeting: not a wrong answer, an instrument that cannot produce a wrong one.

So:

1. **RECORDED EVIDENCE IS IMMUTABLE.** `shots/rimsweep-dusk/`, `shots/rimsweep-night/`, the
   sheets beside them and the per-fixture sets are the record of a build. Nothing overwrites
   them — not a re-run, not a tidy-up, not a lane that is "sure nothing changed".
2. **A LANE RENDERS INTO ITS OWN DIRECTORY.** `shots/lanes/<lane>/`. Append, never replace.
3. **THE CLAIM IS THE DIFF BETWEEN THEM**, at tolerance 0, **with the file set asserted.** A
   sweep that rendered eleven frames and diffed eleven to zero has said nothing about the
   twelfth, and a diff over a set nobody counted passes when the set is empty.
4. **WHEN A LANE INTENDS TO CHANGE THE PICTURE**, the new directory becomes the evidence by
   being NAMED as such in [`BASELINE-V2.md`](BASELINE-V2.md), and the old one stays where it
   is. The history of what this world looked like is append-only, because that is the only
   form in which "byte-identical to what shipped" remains a checkable sentence a phase later.

[`tools/identity.mjs`](tools/identity.mjs) is the protocol as a tool, and it is the easy path
on purpose — a discipline that is more work than the thing it prevents is a discipline that
lapses. Phase 3B: **26/26 byte-identical.**

**The corollary, learned by breaking it in the same file.** `identity.mjs`'s first version
transcribed the twelve rim-sweep poses from `rimsweep.mjs`'s *header comments* rather than
importing its table, and reported a 100% diff on eight of twelve frames. A second copy of a
table is a second source of truth — §4's corollary, one directory over — and here it produced
a catastrophic-looking regression in a world that had not moved by a bit. **Evidence tooling
is subject to every law the engine is.** The poses are now `export`ed and imported.

**AND THE SECOND HALF OF THAT COROLLARY, LEARNED BY DESTROYING EVIDENCE** (the form lane).
The corollary above is about a tool that reported a false failure. This is the same sentence
with the consequence inverted, and it is worse.

Rule 2 says a lane renders into its own directory, and `shotset.mjs` has a `--out` flag that
says it will. It honoured that flag only when the run had ONE pass — and `--both`, the flag
that captures both endpoints of the long dusk, is two. So

```
node tools/shotset.mjs --both --fixture <id> --out shots/lanes/form/sweep/<id>
```

— which is rule 2, written out — silently dropped `--out` and wrote the whole corpus sweep
**over** `shots/dusk`, `shots/night` and every per-fixture set. 168 frames of the previous
epoch's build, gone before the first log line was read, by a command that was obeying this
law in every character a person types.

This is §11's Phase 2.6 amendment — *an override a measuring tool silently drops does not
fail, it agrees with you* — with the screw turned once more: **this one did not merely measure
the wrong thing, it overwrote the thing it should have been measured against.** So the law
gains a demand rather than an apology:

> **A TOOL THAT CAN WRITE INTO A LANE DIRECTORY MUST NOT BE ABLE TO SILENTLY NOT.** `--out` is
> not a convenience on a capture tool; it is the only mechanism this law has. A flag that
> looks like it aims a tool at a lane directory and does not is worse than no flag, because
> the discipline it defeats is the one that would have caught it.

The recovery is also on the record, because it is short: **there wasn't one.** The lane had
moved the crown's dabs onto a per-tree stream, which shifts every tree's placement draw, so
re-rendering the previous look reproduces the old crown LAW in a re-rolled world and not the
old BYTES. §11's corollary keeps a rejected direction runnable; it does not keep a deleted
frame. What survived did so because it lived in an epoch directory (§17), which nothing but
`--declare` writes to — and that is now the argument for epochs owning MORE of this project's
evidence rather than less.

### THE ENFORCEMENT CLAUSE

Everything above this line is a rule a person has to keep. That was the arrangement for two
phases and it has a failure rate, so the law now has a MECHANISM as well as a sentence:

> **Evidence is append-only AND the tools physically refuse to break it.**

[`tools/evidence.mjs`](tools/evidence.mjs) is the law as code, and every tool that can write a
frame goes through it. Four clauses, and each is the general form of a bug this project has
actually shipped:

**1 · SEALED PATHS ARE REFUSED.** [`shots/EVIDENCE.json`](shots/EVIDENCE.json) registers the
standing evidence — every epoch, every recorded corpus, every contact set and sheet the
documents link to. Every tool refuses them as an output destination, by name, with the rule
quoted. **There is no flag that unseals**, not `--force-dest`, not anything: the whole point
is that a moment of carelessness cannot reach the frames. `epoch.mjs --declare` is the ONE
exemption, it takes it in one grep-able line, and the unseal is scoped to the single new
directory it is creating — a run that has unsealed `shots/epochs/<name>` still cannot touch
`shots/dusk`. A directory stops being evidence only by being removed from the register in a
reviewable edit.

**2 · LANE WORK GOES UNDER `shots/lanes/<lane>/`, INCLUDING BY DEFAULT.** Any destination
inside `shots/` that is not under `shots/lanes/` needs `--force-dest`, and the resolved path
is printed back before a single frame renders. The defaults moved too, and that is the load-
bearing half: `shotset.mjs` used to default to `shots/<fixture>/<label>` and `rimsweep.mjs` to
`shots/rimsweep-<label>`, so **the easiest thing to type was the thing that overwrote the
record.** Paths outside `shots/` are not policed — a scratch directory is not a claim about
the world.

**3 · A DESTINATION, ONCE RESOLVED, IS PINNED.** Every guarded write must land inside it. This
is the `--out` bug's direct fix, and it catches the exact shape of it: a flag that was READ
and then discarded. A tool that accepts `--out` and writes elsewhere is a hard error, because
`--out` is not a convenience on a capture tool — it is the only mechanism this law has.

**4 · AN UNCONSUMED FLAG ABORTS THE RUN.** `strictArgs` records every flag the caller passed
and fails if one was never read. Unknown flags abort too. This is §11's Phase 2.6 amendment
promoted from a warning to a mechanism: *an override a tool silently drops does not fail, it
agrees with you* — and this project has now paid for that twice, once in a wrong measurement
and once in deleted frames.

**The guard sits at the CHOKEPOINT, not at the call sites.** `capturePng` in
[`tools/boot.mjs`](tools/boot.mjs) is where every capture tool's frames are actually written,
so a tool that forgets to resolve a destination still cannot write over sealed evidence — it
cannot write a frame at all without coming through the guard. A rule enforced once, in the one
place the bytes pass, is a different kind of object from a rule enforced in twenty-two places
that each have to remember.

---

## §14 · A FAILING GATE IS READ BEFORE IT IS OBEYED

*(new in Phase 3B — §7's contention paragraph, promoted and given numbers)*

§7 records that the determinism gate has a precondition: run concurrently with a CPU-heavy
image job, `verify.mjs` reported two failures at **8 pixels, maxΔ 1**; run alone, the same two
fixtures passed 56/56 twice each. So the honest form of the guarantee is *bit-identical on a
machine that is not sharing its GPU* — and a non-zero diff is therefore **not** automatically
an engine bug.

That has been true since Phase 3A and it was carried as a paragraph of prose, which is a way
of asking every future reader to remember it. It is now a **classification**, because the two
cases do not resemble each other and the numbers say which is which:

| signature | shape | what it is |
|---|---|---|
| **CONTENTION** | ≤ 64 px, < 0.01% of the frame, **maxΔ 1** | the GPU was shared. Re-run alone. Not a bug. |
| **STRUCTURAL** | thousands of pixels, or a delta an eye could see | history changed what is **drawn**. An engine bug ([§2](#2--determinism-is-an-engine-feature-not-a-test-fixture)). |
| **UNCLASSIFIED** | anything else — many pixels at maxΔ 1, few pixels at a large delta | **fails.** Neither hypothesis explains it. |

The third row is the law's actual content. Two categories would let every awkward result be
filed under "probably the machine", which is how a real bug ships; a result that neither
hypothesis explains has to stay unexplained and loud. Both real determinism bugs this project
has caught were structural — a canopy that vanished, an ember that broadcast — because history
changes *what is drawn*, and contention changes the last bit of a handful of pixels.

`classify()` in [`tools/identity.mjs`](tools/identity.mjs) is the implementation, and
[`tools/gardens.mjs`](tools/gardens.mjs) prints the same guidance beside its own failures.

**What this law is NOT.** It is not permission to re-run until green. A contention signature
is a reason to re-run **alone, once**, and a second contention signature on a quiet machine is
an unexplained result, which is the third row.

---

## §15 · A REVISION IS A PARAMETER, NOT AN EVENT

*(new in Phase 4, and it is §2 extended rather than §2 weakened)*

Phase 4 lets a garden be revised while somebody is standing in it. [§2](#2--determinism-is-an-engine-feature-not-a-test-fixture)
forbids a world with a history, and [`debug.ts`](src/debug.ts) said in as many words that
there could therefore be no `setSchema`:

> capacities, seeds, the anchor table and the sky endpoints are all read at construction, so
> a world that could be replaced in flight would be a world with a history.

Every clause of that is still true, and none of it is what this lane does. **A revision does
not replace a world; it installs a SECOND one alongside the first, with a start time**:

```
    world = f(t, schemaA, schemaB, tStart)          τ = t − tStart
```

`t` is the same virtual clock the long dusk is a function of ([§8](#8--time-is-a-pure-function-of-t)).
There is no second clock, no tween object, no animation driver and no accumulator — which is
to say there is nothing that COULD have a history. Pin `t` and the transition is pinned; scrub
`t` backwards and the garden un-grows.

**The four rules that make this §2 rather than an exception to it:**

1. **THE ENGINE IS STILL CONSTRUCTED ONCE.** `setWorld` still precedes `new Engine()` and is
   still the only way a world is installed before it. `setTendWorlds` adds; it never replaces.
2. **NOTHING MAY BE ALLOCATED BY A REVISION** ([§12](#12--the-arity-is-engine-owned-the-acceptance-is-prose-addressable)).
   Every capacity is fixed at construction, including the doubled grand-tree cloud that
   carries a landmark leaving and a landmark arriving at once.
3. **EVERY IN-FLIGHT VALUE IS A PURE FUNCTION OF `τ`**, and is EXACTLY its idle value at
   `τ ≤ 0`. Not approximately: `x + (y − x)·0 === x` and `x·1 === x` are exact in IEEE-754,
   and the one place this lane wrote a form that was *nearly* exact — `root + (p − root)·1`,
   which loses the low bits of `p` — moved 3,535 pixels and was caught by the identity gate.
4. **WHEN A TILE LEARNS ITS SECOND WORLD IS NOT OBSERVABLE.** A tile's contents are a pure
   function of `(tile, τ)`, and a tile that has not been rebuilt holds the world being tended
   FROM in both slots — which is what the ramp renders for it anyway until the wave reaches
   it. So the rebuild is a SCHEDULING problem with a proof obligation, not a state change; and
   the obligation is counted (`behind`) rather than assumed, because a tile that learns late
   is a pop nobody can reproduce.

**The corollary, and it is the one to remember.** A pinned `t` is not real time. The scheduler
spends a bounded number of tiles per frame because it is racing a wave through a real clock;
a harness that pins `t` and renders is asking for the world THAT `t` DESCRIBES, so
`World.resettle` makes the next pump unbounded. Without that, a mid-transition capture would
depend on how many frames the harness happened to step to reach it — which is precisely the
history this law exists to forbid, re-entering through the instrument.

---

## §16 · A CHANGED SHADER IS A CHANGED PICTURE

*(new in Phase 4, and it is the lane's most expensive finding)*

Phase 4 added two `mix`es and a buffer packing to the mark cloud's material. The arithmetic
is provably identity at rest — every added term is multiplied by exactly 1 or added as
exactly 0 — and [`tools/verify.mjs`](tools/verify.mjs) reports **56/56**: the build is
cold-boot reproducible, path independent, step-count independent and time-pure.

And [`tools/identity.mjs`](tools/identity.mjs) reports **17 of 26 frames STRUCTURAL** against
the immutable Phase 3A evidence: 55 to 3,535 pixels, 0.00%–0.09% of a frame, at maxΔ 2–30,
on exactly the poses that are a long low look across the ground.

Three candidates were reverted independently and re-run, and none of them was the cause (the
terrain's paired tint; a deleted `uv`; the haze and pole colours as uniforms). What remains is
the mark material itself. So:

> **Identity is a property of the compiled shader, not of the arithmetic in it.** Two
> expressions that are provably equal in IEEE-754 do not necessarily produce the same pixels
> once a driver has scheduled them, and a project that gates on byte-identity is gating on the
> shader SOURCE as much as on the world.

**What this changes about how the gates are read**, and it is the load-bearing part:

| gate | what it can still prove |
|---|---|
| `verify.mjs` | THIS BUILD has no history. Unaffected, and it is the property that actually protects the world. |
| `identity.mjs` | this build renders what the RECORDED BUILD rendered. Only survives a lane that does not touch a shader. |

The second is not weaker than it was; it is narrower than it was believed to be. [§13](#13--evidence-is-append-only)
already provided for a lane that changes the picture — the new directory becomes the evidence
by being NAMED in [`BASELINE-V2.md`](BASELINE-V2.md) and the old one stays where it is. What
§16 adds is that **a lane can change the picture without intending to**, and that the right
response is to say so with the bisection rather than to re-record quietly and move on.

---

## §17 · THE IDENTITY EPOCH

*(new in Phase 4, and it is the procedure §16 needs to be survivable)*

[§16](#16--a-changed-shader-is-a-changed-picture) says identity is a property of the compiled
shader. [§13](#13--evidence-is-append-only) says evidence is append-only and a lane that
*intends* to change the picture names new evidence. Between them sits the case Phase 4 found
and neither covered: **a lane that changes the picture without intending to.**

Re-recording quietly is the failure this whole discipline exists to prevent. Lowering the
tolerance is worse, because it decides by arithmetic exactly the question that has to be
decided by looking. So:

### 1 · JUDGE BEFORE RE-RECORDING

`node tools/epoch.mjs --judge --lane <n>` composes the **three worst frames by maxΔ** as a
triptych — the recorded frame, this build's frame, and the difference amplified — each with a
**1:1 crop of the window holding most of the difference**. The 1:1 row is the one that
decides. A 0.24% diff at maxΔ 46 is invisible in a thumbnail, and *invisible* is the entire
question.

**A person looks and says.** Imperceptible-or-acceptable is a judgement, not a threshold, and
this project does not have a number that can make it.

### 2 · DECLARE, ON THE NOD, AS AN EPOCH

`node tools/epoch.mjs --declare <name> --lane <n>` writes a **new directory beside the old
evidence, never over it.** The previous epoch stays where it is, forever — §13 is not relaxed
by this law, it is instanced by it. Each epoch carries, in `EPOCH.md`:

- the full per-frame diff summary against the epoch it supersedes;
- the **bisection** that named the cause, so a future reader can tell a shader change from a
  bug without re-deriving it;
- the law it was declared under.

### 3 · EVERY CLAIM NAMES ITS EPOCH

`identity.mjs` measures against the current epoch and **prints its name and its date** on
every run, pass or fail. "Byte-identical" is never again a sentence without a date in it, and
`--epoch <name>` measures against an older one on purpose, so *what has this world done since
two epochs ago* stays a question with an answer.

### 4 · THE LAW ITSELF

> **A lane that touches shader code EXPECTS an epoch and says so in its report.** A lane that
> does not touch shader code expects byte-identity, and an **UNDECLARED structural diff
> remains a hard stop** — the same hard stop it has always been.

The asymmetry is the content. A structural diff from a lane that rewrote a material is a
fact to be judged; a structural diff from a lane that only moved a constant is a bug, and it
is a bug precisely because nothing in that lane could have changed a compiled shader. What
this law forbids is the third thing: a lane that changed a shader, did not say so, and
re-recorded because the gate was inconvenient.

---

## §18 · THE FULL SWEEP IS A LANE EVENT, NOT A HEARTBEAT

*(added after Phase 4. It is the first law about how a lane is RUN rather than about what
the world is, and it exists because §7 says what a claim must rest on and nothing said
WHEN to go and get it.)*

[§7](#7--what-is-measured-is-what-is-claimed) is a law about sufficiency: a claim about the
picture is made at DPR 2, against the full manifest, at both endpoints, or it is not made.
Read as a habit rather than as a bar, it turns into a full evidence sweep after every edit
— which is not more rigour, it is the same rigour paid for many times over, and the cost
falls on the middle of the lane where nothing is being claimed yet.

**A FULL SWEEP — all poses, both endpoints, all fixtures, rim sweeps — RUNS AT EXACTLY
THREE MOMENTS:**

1. **At lane end.** Mandatory, unscoped, and it is what the report's claims rest on.
2. **At an epoch re-record**, because [§17](#17--the-identity-epoch) is decided by looking
   and looking needs the frames.
3. **When diagnosing a failing gate that needs the full picture**, because
   [§14](#14--a-failing-gate-is-read-before-it-is-obeyed) says a failing gate is read before
   it is obeyed, and reading one sometimes takes everything.

**Nowhere else. Never as routine per-step verification.**

### Mid-lane, capture the SCOPED subset

The poses and the fixture(s) the change can plausibly reach, and no more:

| the change | what it may capture |
|---|---|
| a shader or material edit | 3–4 representative poses, on ONE fixture |
| a species change | the poses that contain that species |
| a tooling-only change | nothing |

**If a capture tool has no scoping flag (`--shots a,b,c` / `--fixture X`), the lane adds one
before it uses the tool.** This is not a nicety — it pays for itself inside the same lane,
and a tool that can only render everything is a tool that quietly argues for rendering
everything. [`shotset.mjs`](tools/shotset.mjs) (`--only`, `--fixture`),
[`capture.mjs`](tools/capture.mjs) (one shot by name, `--fixture`) and
[`verify.mjs`](tools/verify.mjs) (`--only`, `--fixture`) already scope.
[`rimsweep.mjs`](tools/rimsweep.mjs) and [`identity.mjs`](tools/identity.mjs) do not scope
by pose, and a lane that wants either one mid-lane owes that flag first.

### `verify.mjs` is exempt

The determinism triple gate is cheap and may be run freely, as often as is useful. It is
also the gate that actually protects the world ([§16](#16--a-changed-shader-is-a-changed-picture)),
so there is no version of this law that discourages running it.

### The law itself

> **A full sweep is gathered at lane end, at an epoch, or to read a failing gate. Every
> other capture is scoped to what the change can reach.**

What this law changes is WHEN evidence is gathered. What it does not change, and must never
be read as changing, is **how much evidence a finished lane presents** — the lane-end sweep
is unscoped and mandatory, and §7 still decides what a claim is allowed to rest on. A lane
that arrives at its report with a scoped subset has not obeyed this law, it has broken §7
by way of it.

---

## §19 · THE ADAPTER IS PART OF THE IDENTITY

*(added 2026-08-09. It is the second law about how a lane is RUN, and like §18 it was
already true as practice — it had simply never been asserted, which turned out to mean it
was never true at all.)*

[§16](#16--a-changed-shader-is-a-changed-picture) established that identity is a property of
the compiled shader rather than of the arithmetic in it, and
[§17](#17--the-identity-epoch) put a date on "byte-identical" because of it. This law is the
other half of the same finding: **a shader is compiled FOR an adapter.** The same source on a
different adapter is a different picture, by exactly the reasoning §16 already accepts.

That condition has been load-bearing since 2026-08-08 without being written down. The
decision to render captures headless rests on a measurement — headless and headed agree —
and the reason they agree, stated in DECISIONS, is that both report `apple` / `metal-3`.
The claim was never "headless is byte-identical"; it was always "headless is byte-identical
**on this adapter**". The adapter was a silent premise of a shipped guarantee.

### What was actually checked, and what was not

[`src/engine/gpu.ts`](src/engine/gpu.ts) opens an adapter and confirms that *an* adapter
opened. It never asks which. [`GPU_ARGS`](tools/boot.mjs) ASKS for the real GPU, and nothing
confirmed it got one — and the gap between asking and getting is the whole of this law.
It is [§11](#11--one-shipped-configuration-and-the-knobs-default-to-it)'s corollary in a
place nobody had looked: *a knob is not a knob until a tool reads it*, and the adapter is a
knob that Chromium sets from a flag list.

Measured on this machine, 2026-08-09, same page, same six seconds of continuous rendering:

| launch flags | adapter | frames in 6 s | console |
|---|---|---|---|
| `GPU_ARGS` (the harness) | **`apple` / `metal-3`** | 687 | clean |
| `--enable-unsafe-webgpu --enable-features=Vulkan` | **`google` / `swiftshader`** | 9 | device lost |
| *(no GPU flags)* | no adapter at all | — | the gate fires |

The middle row is one dropped flag from the first — `--use-angle=metal` is what keeps this
machine off SwiftShader — and it renders a picture that nothing in the harness would have
questioned, under the same filename, into the same directory, beside frames drawn on Metal.
**A software rasteriser is not a slower way to the right frame. It is a different frame that
looks like a good one**, which is the only kind of bad frame this harness cannot survive.

### The assertion

Every capture tool in [`tools/`](tools/) obtains its browser from
[`launch()`](tools/boot.mjs), and the adapter is asserted there. Not in `bootWorld`, which
looks like the chokepoint and is not: six tools launch a browser and never call it
(`floor`, `gardens`, `seeds`, `transition`, `v1form`, and `boot` itself). A law enforced in
a place six tools walk past is not enforced.

A refusal **names the adapter it found**. "Refused" on its own sends the reader to look at
their code; `google / swiftshader ← a SOFTWARE rasteriser` sends them to look at their flags,
which is where the fault is.

### No relaxation flag

There is none, and adding one would repeal this law rather than qualify it. Moving to a
machine that is not this one is a **reviewed edit to `REQUIRED_ADAPTER` plus a line in
DECISIONS** — deliberately the same doctrine
[§13](#13--evidence-is-append-only) applies to unsealing evidence, and for the same reason:
the easiest thing to type must not be the thing that admits a bad frame. A flag would make
"just this once" a keystroke, and evidence admitted that way is indistinguishable afterwards
from evidence that was not.

### The law itself

> **No frame is captured before the hardware adapter is asserted at `launch()`. A software
> rasteriser is refused, by name. There is no relaxation flag — moving machines is a
> reviewed edit to `REQUIRED_ADAPTER` plus a DECISIONS line.**

**And a disagreement is epoch-class.** If this machine ever reports an adapter other than
`apple` / `metal-*`, that is a change of render environment exactly as
[§17](#17--the-identity-epoch) means it, and it is a hard stop rather than a constant to
widen. The working-discipline form of this law lives in
[`CLAUDE.md`](CLAUDE.md) §4; this is the authority.

---

## §20 · A DESCRIPTION SAYS WHERE THE LAND IS DISPOSED, NEVER WHERE A THING STANDS

*(new 2026-08-19 — and it is [§12](#12--the-arity-is-engine-owned-the-acceptance-is-prose-addressable)
extended into space rather than excepted from it)*

[§12](#12--the-arity-is-engine-owned-the-acceptance-is-prose-addressable) settled what a
description may say about HOW MUCH grows: a multiplier on an acceptance test, never a count.
It said nothing about WHERE, because for three phases nothing could ask — prose arrived from
a text box with no one standing anywhere. Phase 4 put the text box in the world, and the
first sentence a person says from inside a garden is a sentence with a *here* in it.

The schema has no notion of place and that is not an omission. Every named place in this
world — the waking place, the corridor grove, the landmark — is a seed-independent constant
in [`config.ts`](src/world/config.ts), and the schema's whole vocabulary about the last two is
two booleans. [`SCHEMA.md` §3](SCHEMA.md) cut `grandTree.position` with the sentence this law
generalises:

> A coordinate in a schema is a landmark that happened.

> **A description may say where the LAND is disposed. It may never say where a THING stands.**

An acceptance test is already a function of position — `groveAt` blends an authored disc into
a seeded field and has since Phase 2. So a *position-varying acceptance* is inside §12, not an
exception to it: it changes whether a mark that was already placed is kept, it draws no extra
value from any stream, and it cannot allocate. A **thing** is different in kind. A tree, a
bench, a pond, a wall is an object with a count, and a count is what §12 forbids in any
dimension.

**What this permits, if it is ever built.** A bounded region the land is disposed toward —
`groves.corridor` with its centre carried rather than hardcoded. The three §12 consequences
survive it whole: the suffix streams do not move, no description allocates, and "denser than
the field can express" is still a clamp with a reason.

**What it forbids, permanently.** *"Put a tree there."* Also `grandTree.position`, and for a
reason that does not generalise to the clause above: the entry composition is BUILT from
`GRAND_TREE_XZ` ([`config.ts`](src/world/config.ts)), so a description that could move the
landmark could move the frame every visit opens on.

### The corollary, which is what this law is actually for today

**Knowing where a visitor stands is not the same as writing it down.** The gardener may be
TOLD which way somebody is facing — that is how *"put the light behind me"* resolves to a
compass point the schema already has — and none of it reaches the schema, the codec, the link
or the world. Context to an endpoint is not a field, and the test of the difference is
whether the answer can be written in the eighteen leaves that already exist. Deixis that
resolves into an existing field is reading a sentence. Deixis that needs a new field to land
in is a place, and a place is what the line above governs.

### Drawn-night amendment · 9 September 2026

The user's “V3 — PAPER UI + NIGHT GARDEN” brief supersedes §8's dusk-at-entry and
bright-pole exposure condition for the next identity. Entry stays t=0; the sky drifts
within night over one hour. Time remains analytic, pinning remains exact, and the
schema's sky register remains tendable. The original dusk curve, grade targets and
capture times remain historical evidence, not the active aesthetic requirement.

`NIGHT-PAPER.md` defines **drawn-night-1** before the look changes: strict black ceiling,
readable entry exposure, local leaf/ground separation and muted saturation. Historical
mid-tone, median and bright-pole spread are still reported unchanged. The replacement
addresses a small printed light and flat colour masses; it does not waive determinism,
entry obstruction, the palette clamp or the need to judge a moving picture by eye.
