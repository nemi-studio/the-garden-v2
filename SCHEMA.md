# SCHEMA — the garden description, and what it is not allowed to ask

*Phase 3A DESIGN note. Written at lane start, before a line of it existed, because the
argument below is the lane's actual work and the code is its consequence.*

[`LOOK.md`](LOOK.md) is the charter. [`LAWS.md`](LAWS.md) is the constitution. This file is
the **contract a future LLM fills from prose** — the description of a garden that a model
can write from a paragraph of English, and that the engine can turn into a world without
any of its guarantees becoming negotiable.

v1's law holds verbatim and everything below is downstream of it:

> **THE SCHEMA ASKS FACTS THE MODEL CAN KNOW. THE ENGINE OWNS CONSEQUENCES.**

A gardener knows there are three light poles and that the far one is warm. A gardener does
not know `coreGain 4.4`, `vertStretch 1.9`, or that the halo must not share the core's
anisotropy or the zenith turns orange at dusk. The first is a fact about a garden; the
second is a fact about *this renderer*, and a schema that asks for it is a schema that has
moved the engine's decisions into a text box.

---

## 0 · The finding this lane turned on

Phase 2's fixed-arity rule was written as a determinism precaution ([`flora.ts` header](src/world/flora.ts)):
every per-item loop draws the same number of values from its stream whether or not the item
ends up existing, so that nudging a density constant cannot re-roll the world. Phase 3A
discovered that the same rule is **the thing that makes a garden describable at all**, and
it deserves promotion from a comment to a design principle:

> **THE ARITY IS ENGINE-OWNED. THE ACCEPTANCE IS PROSE-ADDRESSABLE.**

Every field the schema exposes for "how much of this grows" is a multiplier on an
**acceptance test**, applied *after* the draws that decide where a thing would be. None of
them is a **count**. The distinction is the whole of §3 below, and it buys three things at
once:

1. **The suffix-stream law survives prose** ([LAWS §3](LAWS.md)). `species.trees` and
   `species.blooms` are drawn from the same `floraTile` stream, sequentially, 18 trees then
   7 tufts then 5 bloom patches. If `species.trees` changed the *number of trees drawn*, it
   would shift every tuft and every bloom in the world — a schema field for one species
   silently re-rolling another. Because it changes only whether a tree that was already
   placed is *kept*, the stream offset of every later draw is untouched. **Turn the trees
   down and the blooms do not move.** That is the property the brief asks for, and the
   fixed-arity rule is why it is free rather than something the resolver has to maintain.
2. **The frame budget is bounded by construction.** A capacity is `slots × per-tile arity`,
   both engine constants, so no schema can allocate a buffer. `maximal` and `minimal` build
   the *same size* instance buffers and differ only in how many slots are hidden. A schema
   that could raise a count could raise it to 200,000.
3. **The failure mode is legible.** "Denser than the field can express" is a clamp with a
   reason, not an out-of-memory.

Everything below either follows from this, or is an enum whose stops are authored values.

---

## 1 · The shape

```ts
worldFor(schema: GardenSchema, seed: string): ResolvedWorld
```

Two arguments, and the split is [LAWS §1](LAWS.md) restated: **the seed is the world; the
schema is the garden that grows on it.** The same schema at two seeds is the same garden
described, on different land. The same seed at two schemas is one piece of country,
planted twice. The corpus in [`src/world/fixtures.ts`](src/world/fixtures.ts) holds the
seed fixed at `"the-garden-v2"` on purpose, so every difference between two contact sheets
is a difference the *schema* asked for.

```ts
interface GardenSchema {
  schemaVersion: 1
  id: string                 // slug; names the fixture, the shot manifest and the sheet
  title: string              // one line of human prose
  note?: string              // the description this was written from, if there was one

  ground:    { cover: Cover; regionScale: number }
  species:   { grass: number; tufts: number; trees: number; blooms: number }
  groves:    { character: GroveCharacter; scale: number; corridor: boolean }
  grandTree: { present: boolean; stature: Stature }
  palette:   { register: FoliageRegister; accent: BloomAccent; blooms: BloomFrequency }
  mood:      { air: AirRegister; sky: SkyRegister }
  poles:     PoleSpec[]      // 1..3, ORDERED BY RANK — poles[0] is the destination
}
```

Eighteen leaves. Every one of them is a sentence a gardener could say.

---

## 2 · Every field, with its range and its authored value

The **authored** column is the value at which the schema resolves to the world that shipped
in Phase 2.6, *exactly*. That column is not documentation — it is a test
([`tests/authored.test.ts`](tests/authored.test.ts)), and it is why the corpus can contain
"the world we already shipped, described as a schema" as one of its six fixtures.

### 2.1 `ground` — what the land is disposed to grow

| field | type | range / stops | authored | what a gardener says |
|---|---|---|---|---|
| `cover` | enum | `bare` `sparse` `meadow` `lush` | `meadow` | "mostly open ground" / "a meadow" |
| `regionScale` | number | 0.4 – 2.5 | **1.0** | how far you walk between changes of character |

`cover` shifts the **edges of the density field** — `smoothstep(-0.45 + b, 0.5 + b, n)` with
`b` ∈ {+0.30, +0.14, **0**, −0.20} — so it moves what fraction of the land is disposed to
grow *and the terrain's own tint with it*. It is one dial reaching three systems, which is
the point of `field.ts` having existed since Phase 2: the ground, the marks and the flora
agree because they read one function.

`regionScale` multiplies `DENSITY_WAVELENGTH` (190 u). At 0.4 you cross a region every 30 m;
at 2.5 the land changes once in a walk. Authored 1.0 is an exact identity — see §5.

### 2.2 `species` — the mix

| field | type | range | authored | reaches |
|---|---|---|---|---|
| `grass` | number | 0 – 1.5 | **1.0** | the ground-mark acceptance test |
| `tufts` | number | 0 – 1.5 | **1.0** | the tuft acceptance test |
| `trees` | number | 0 – 1.5 | **1.0** | the tree acceptance test (against the grove field) |
| `blooms` | number | 0 – 1.5 | **1.0** | the bloom-patch acceptance test |

Four multipliers, all **on acceptance, never on a count** (§0). `0` empties a layer without
touching a stream; `1.5` saturates it — and saturating it cannot exceed the per-tile arity,
so 1.5 and 15 would draw the same garden. The validator clamps to 1.5 and says so rather
than letting a caller believe the difference is real.

### 2.3 `groves` — where the trees clump

| field | type | range / stops | authored | notes |
|---|---|---|---|---|
| `character` | enum | `none` `rare` `scattered` `wooded` `dense` | `scattered` | shifts the grove threshold band |
| `scale` | number | 0.4 – 2.5 | **1.0** | multiplies `GROVE_WAVELENGTH` (240 u) |
| `corridor` | boolean | — | **true** | the authored grove on the spawn→pole walk line |

`character` biases `smoothstep(GROVE_T0 + b, GROVE_T1 + b, n)` by {+0.22, **0**, −0.16,
−0.30} for rare/scattered/wooded/dense. `none` suppresses the seeded field outright — it is
the one stop that is not a bias, because "no groves" is a statement about the world and not
a threshold.

`corridor` is separate from `character` on purpose, and the reason is the one already
written in [`field.ts`](src/world/field.ts): the charter's canopy test wants a grove on the
natural walking line, and leaving that to a seeded field means re-rolling the seed until it
happens. A schema that says "wooded" has not said "and one of them is on the path".

### 2.4 `grandTree` — the thing you walk under

| field | type | stops | authored |
|---|---|---|---|
| `present` | boolean | — | **true** |
| `stature` | enum | `tall` (18 m) `towering` (26 m) `immense` (34 m) | `towering` |

**Position is not in the schema.** The engine puts the landmark on the spawn→primary
sightline where the corridor grove is, because that is *why it is a landmark* — Phase 2.6
sited it 7 m off the sightline precisely so it frames the destination instead of eating it,
and that is a composition decision, not a garden fact. `stature` scales the trunk radius by
`(h/26)^1.15` and the crown lobes by `(h/26)^0.6` — the same allometry the ordinary trees
use, so an immense tree is proportionally slimmer in the crown and thicker in the trunk.

### 2.5 `palette` — colour, inside the clamp

| field | type | stops | authored |
|---|---|---|---|
| `register` | enum | `deep-green` `sage-warm` `teal-cool` `blue-green` `golden` `copper` `plum` `dusk-blue` | `deep-green` |
| `accent` | enum | `gold-rose` `gold` `rose` `pale` | `gold-rose` |
| `bloomColour` | enum | `mixed` `white` `dusty-pink` `gold` `sage` `plum` | `mixed` |
| `blooms` | enum | `none` `rare` `occasional` `frequent` `abundant` | `occasional` |

**`register` holds eight stops and four of them are not greens.** `golden` is bronze and ochre,
`copper` is rust one step past it, `plum` is a dusk-violet that renders as an aubergine, and
`dusk-blue` is slate and indigo past the cyans. None of them is the bright version of its own
name, because the clamp below is not negotiable — and every one of them colours the GROUND with
the crowns, because `register` names the world's foliage register and not one species'.

Three bits, eight stops, and the field is now **full**: a ninth is a fourth bit and a wire
layout change (`share.ts`, and `tests/share.test.ts` pins the count).

Why there are eight rather than five is measured rather than argued, and the measurement
corrected the shape of the question. `golden` was added when a live visitor found that
*"make the trees golden"* returned a slightly yellower green. Thirty ordinary sentences later
([BASELINE-V2 §23](BASELINE-V2.md)) the residue was precise: the gardener chose the RIGHT FIELD
every time, and the sentences a person calls "it works" moved 67–79° of anchor hue while the
ones they call "it does nothing" moved 17–38°. So the failure mode has a name now —

> **A missing stop does not read as silence. It reads as a wrong answer quietly given.**

— and it needs a measurement in degrees of paint to see at all, which is why
[`tools/vocabulary.mjs`](tools/vocabulary.mjs) reports one and
[`tools/registerstrip.mjs`](tools/registerstrip.mjs) reports its pixel equivalent.

**A pale `blossom` register was scoped and deliberately not built.** A register colours the
ground, so a pale register is a pale field — straw under straw — and nobody who says "white
blossom" means that. A tree in blossom is a crown carrying pale BLOOM-anchored dabs, which
`bloomColour` and `blooms` already express together: at `occasional` about 6% of a crown's dabs
take the bloom floors, at `abundant` about a third. The fix was one paragraph of prompt, not a
stop.

The schema selects **which hues are in the anchor table and how much of the table they
own**. It cannot touch `SAT_FLOOR`, `SAT_CEILING`, `LIGHT_FLOOR`, `LIGHT_CEILING` or any of
their bloom counterparts, because [LAWS §9](LAWS.md) makes the clamp a *contract*: a
growing thing does not pick its own colour, and neither does a paragraph of prose about it.
`register` supplies four foliage hues, `accent` three bloom hues, `blooms` the cumulative
weights — authored `occasional` is the shipped `[0.3, 0.55, 0.72, 0.84, 0.9, 0.965, 1.0]`,
i.e. ~84% foliage / ~16% bloom, and `abundant` reaches 40% without a single value escaping
the clamp, because the clamp is applied downstream of every one of them at the one point
where a seed becomes a colour.

`blooms: 'none'` is the interesting stop: its thresholds saturate at 1.0 by the fourth
foliage anchor, so the bloom hues become *unreachable* rather than merely rare. A garden
with no flowers is a garden whose bloom patches are green.

### 2.6 `mood` — the register within the dusk arc

| field | type | stops | authored |
|---|---|---|---|
| `air` | enum | `clear` (×0.7) `settled` (×1.0) `hazy` (×1.4) `misted` (×1.9) | `settled` |
| `sky` | enum | `dusk-teal` `moonlit-blue` `ember` | `dusk-teal` |

`air` multiplies `HAZE_DENSITY`. It is the only dissolution control the schema gets, and it
is a *density*, never a distance — the mechanisms of no-rim (the camera-centred mesh that
outruns visibility, the fog target that IS `skyColor`, the fade bands on every finite field)
are charter-level and unreachable.

`sky` selects an authored **pair** of colour sets: four dusk hues and four night hues, both
already inside the value structure the grade was tuned against. It does **not** select a
point on the arc. The arc itself — `T_SETTLE`, the monotone drift, the measured perceptual
easing, "entry is always t = 0" — is [LAWS §8](LAWS.md), and §8's pacing was chosen by
`tools/easing.mjs` against a measured sensitivity model. Prose cannot ask for a faster dusk
any more than it can ask for a different gamma.

### 2.7 `poles` — one destination, up to two rumours

```ts
interface PoleSpec { bearing: Compass; temperature: PoleTemperature }
type Compass = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'
type PoleTemperature = 'warm-gold' | 'cold-blue' | 'dusky-rose' | 'moon-white' | 'pale-green'
```

Authored: `[{n, warm-gold}, {e, cold-blue}, {s, dusky-rose}]`.

**The array is ordered by rank and the rank is the hierarchy.** `poles[0]` is the
destination and gets the primary's gain, radius, stretch and distance; `poles[1]` and
`poles[2]` get the rumours'. A schema cannot make two poles equally bright, because
[LOOK §3](LOOK.md) is one luminous destination per scene and three equal lights are three
suns and no destination. What prose *can* say is how many there are, which way they lie,
and what colour they are — all three of which a gardener knows.

`bearing` is eight compass points, resolved through an **authored placement table** (rank ×
compass → position). It is a table rather than `radius·(sin θ, cos θ)` for one reason and it
is the same reason `POLES` was a literal in Phase 2: the exact placement of the destination
is a composition decision (1.8° above the eye at spawn, so it reads as a place at the end of
the world rather than as a sun), and a trig identity would have re-derived it into something
merely correct.

---

## 3 · What the schema is NOT allowed to ask, and why

The brief's instruction is that a field which cannot be honoured without violating a
charter law **is the wrong field** — cut it and record why. Seven were cut. Each of these
was in a draft.

| cut field | why |
|---|---|
| `species.*PerTile` (counts) | §0. A count changes stream arity, so turning the trees down would re-roll every bloom in the world through the shared `floraTile` stream — and would let prose allocate a buffer. Acceptance multipliers buy the same expressive range with neither cost. |
| `poles[].brightness` / `.gain` | [LOOK §3](LOOK.md) hierarchy. A schema that can say "two bright lights" can say "no destination". Rank owns gain; prose owns count, bearing and colour. |
| `mood.duskLength` / `.pacing` / `.entryPhase` | [LAWS §8](LAWS.md). The arc is engine, and its pacing was set by *measurement* (`tools/easing.mjs`, a fitted sensitivity model), not by taste. `DUSK_ENTRY_PHASE = 0.27` is the recorded A/B loser precisely because re-anchoring entry cost 5.8–9.9 points of mid-tone mass and broke a gate. A prose field for it would be a text box wired to the one knob already known to break the charter. |
| `palette.saturation` / `.lightness` / `.floors` | [LAWS §9](LAWS.md). The clamp is a contract applied at the one point where a seed becomes a colour, so that no path exists by which an out-of-palette value reaches a buffer. A schema field for the ceiling *is* that path. |
| `terrain.*` (relief, roughness, octaves) | [LAWS §4](LAWS.md) + [§7](LAWS.md). `heightFor` is the single source of truth and the entire shot list is DERIVED from it — eye heights, the corridor crest and valley, the spawn probe. Moving the land moves every pose in every manifest, which is legitimate for a new world and not something a *description of a garden* should do as a side effect. The schema describes what grows; the seed describes the country. |
| `noRim.*` / fade radii / ground radius | [LOOK §4](LOOK.md) is charter level: a visible world edge is a bug, not a setting. The mechanisms (camera-centred mesh out to 3200 u, fog target ≡ `skyColor`, fade bands on every finite field) are not addressable, and `mood.air` is the *only* dissolution control, expressed as a density so it cannot reach a boundary. |
| `grandTree.position` | It is a landmark because of where it stands relative to the walk line and the destination. A coordinate in a schema is a landmark that happened. |

Also not in the schema, and worth naming because they look like garden facts and are not:
the eye height and walk speed (the witness is engine), the spawn (**derived by probe** —
see §6), tile sizes and fade bands (arity/budget), `STAR_COUNT` and the shell radius
(budget, and the substance is one implementation by charter), every ember cap and lit share
([LAWS §9](LAWS.md)'s "the glow is made of discrete lit marks" is a count, and a count is
what a share fails to be portable as), the grain, and the post stack.

---

## 4 · Validation is the trust boundary

Ported from v1 as philosophy, not as code. Three rules, in the order they fire:

1. **Parse.** Never throws, for any input, including `null`, a string, a cyclic object, or a
   `GardenSchema` from a future version. The return is always a *usable* schema.
2. **Clamp.** A number outside its range is clamped to the range and an issue is recorded
   with `got` and `used`. A missing field takes its authored default. A malformed field
   takes its authored default. **Degradation is deterministic** — the same malformed input
   always yields the same world, which is what makes a bad LLM response reproducible
   instead of merely bad.
3. **Reject with a reason.** Only where a charter law is at stake. There are exactly three:
   - **not a description** — not an object, not JSON, or a `schemaVersion` this build does
     not know. Rejected whole, falling back to the authored schema, because a future field
     silently ignored is worse than a future schema loudly refused: the first renders a
     world nobody asked for and says nothing.
   - **no destination** — an empty `poles` array. LOOK §3 owes every scene one luminous
     destination, so this is clamped *up* to a single primary.
   - **too many ranks** — more than three poles, truncated. A fourth has no rank, and
     inventing one would invent a hierarchy the charter reserves.

   All three set `ok: false` and all three still return a world. "Refused" means *said so
   and fell back*, never *threw*.

Every issue carries `path`, `kind`, `message`, `got` and `used`. `ok` is false only when an
ERROR fired; clamps are WARNINGs and a clamped schema is a working schema.

**Round-trip is a property, not a hope.** `validate(JSON.parse(JSON.stringify(s))).schema`
deep-equals `s` for every valid `s` — proved over 500 pseudo-random valid schemas drawn
from `rngFor` (no `Math.random`; [LAWS §1](LAWS.md) applies to the tests too). And
`validate(validate(x).schema).issues` is empty for every `x` whatsoever, including 2,000
random corruptions of valid schemas: **whatever comes out of the validator validates
clean.** That idempotence is the actual boundary — downstream code may assume its input is
a `GardenSchema` because there is no other way in.

---

## 5 · Why `resolve(authored)` is byte-identical, and why that is by construction

The corpus contains the world that shipped, expressed as a schema, and it must render
**byte-identical** to today's build. That is not a tolerance; it is the schema proving it
can describe what we already have.

It is bought by two rules, neither of which is a special case for the authored fixture:

- **Every continuous field is a MULTIPLIER or a BIAS whose authored value is exactly 1 or
  exactly 0.** `x * 1 === x` and `x + 0 === x` are exact in IEEE-754 for every finite `x`, so
  the authored resolution is an *identity*, not a round-trip through a `lerp` that happens
  to land. Every allometric exponent is applied as `Math.pow(h / H_AUTHORED, k)`, and
  `Math.pow(1, k) === 1` exactly.
- **Every discrete field is an ENUM whose authored stop is the shipped literal.** No
  interpolation, no derivation. The anchor table for `blooms: 'occasional'` *is* the array
  from `palette.ts`; the placement for `{n, rank 0}` *is* `[-120, 34, -980]`.

There is therefore no floating-point argument to make. `tests/authored.test.ts` asserts
`Object.is` on every resolved numeric field against the Phase 2.6 constants, and
`tools/verify.mjs --fixture authored` asserts it again in pixels.

---

## 6 · Two things the fixture carries that the schema does not

**The spawn.** Where the witness wakes up was chosen in Phase 2 by *probing* the world —
the densest open point with the primary pole ahead of it — because the authored Phase 1
spawn had landed in a bare patch. It is not a garden fact and it is not in the schema. It is
a **probe result**, recomputed per fixture by `tools/makeshots.mjs` and recorded in that
fixture's shot manifest, exactly as the corridor crest and the canopy spot already are
([LAWS §7](LAWS.md): the shot list is derived, not typed).

**The shot manifest.** One per fixture, in `tools/shots/<id>.json`, derived from that
fixture's live world. The authored fixture's manifest is `tools/shots.json`, unchanged and
untouched, which is what makes the byte-identity claim a claim about the same fourteen
poses rather than about fourteen new ones.

---

## 7 · The corpus

Six schemas, one seed, standing as the regression surface for everything after this lane.

| fixture | what it is for |
|---|---|
| `authored` | the Phase 2.6 world, described. The byte-identity proof. |
| `sparse-meadow` | thin cover, few trees, no landmark, cool sky, two poles. The low-content end. |
| `dense-wooded` | wooded groves, tall canopy, an immense landmark. The occlusion end — and the one that pressures `p50` hardest. |
| `bloom-heavy` | abundant blooms on a warm accent. The colour-clamp stress case. |
| `minimal` | bare ground, no groves, no landmark, one pole. The degenerate world that must still render, still dissolve, and still have a destination. |
| `maximal` | every acceptance at ceiling, dense groves, immense landmark, three poles, misted air. The budget and no-rim stress case. |

Whatever they do to the value targets, all six must hold determinism, no-rim, and blacks
placed rather than crushed — because those are laws and not grades. The results table is in
[`BASELINE-V2.md`](BASELINE-V2.md).

> **This section predicted the opposite of what happened, and the prediction is left
> standing above the correction because the correction is the interesting part.**
>
> It said: *`sparse-meadow` and `minimal` are expected to miss the dusk `p50 ≥ 55` and
> mid-tone targets — the charter's value targets were measured against a world with content
> in it, and a garden the gardener asked to be nearly empty has less to catch the light.*
>
> Measured, it is the wrong way round. `sparse-meadow` clears `p50 ≥ 55` in **7 of 14**
> frames against the authored world's 4, and carries the corpus's widest bright-spread;
> `minimal` — bare ground, one pole — manages 5/14 and holds 32.5% mid-tone mass. The
> mechanism is the one BASELINE-V2 has recorded since Phase 2.6, arriving from the other
> direction: **foliage occludes sky, and sky is where the p50 lives.** Phase 2.6 watched the
> number fall from 7/14 to 4/14 while adding a canopy; the corpus ran the experiment
> backwards and got it back.
>
> So `p50 ≥ 55` is not a measure of whether a garden is graded. It is a measure of how much
> sky is in frame, and it has been in tension with the vault since the vault existed.

---

## 8 · What this lane deliberately did not build

**The LLM.** No network, no prompt, no model. The schema is the seam; fixtures stand in for
the gardener. When a model does arrive it fills this contract and nothing downstream of the
validator learns that anything changed — which is the whole reason the seam is here rather
than at the world.

> **Phase 3B built it, and nothing downstream of the validator learned that anything
> changed.** See [`GARDENER.md`](GARDENER.md). Three things this document said would be true
> now are:
>
> - the model fills this contract and is clamped by `validateSchema` on the ordinary path,
>   not as a fallback — a language model is an untrusted schema author like any other;
> - the authored world is still byte-identical, re-proved under an evidence protocol
>   ([LAWS §13](LAWS.md)) rather than against files a re-render could have overwritten;
> - §0's arity rule turned out to buy a third thing nobody was looking for: because a
>   garden is `(schema, seed)` and both are small by construction, **a garden fits in a URL**
>   — 408 characters for a typical one — so viewing one needs no server at all.
>
> One thing this document did not anticipate. §7's fixture table calls `minimal` *"the
> degenerate world that must still render"*, and it does render — but measured in live marks
> it plants **nothing at all** where the witness wakes. That is fine for a fixture and not
> fine for somewhere prose can send someone, so Phase 3B added a **second stage** after this
> one: `applyGardenFloor`, applied to prose and never to the corpus. This contract is
> unchanged; the floor sits beside it. [`GARDENER.md` §3](GARDENER.md).
