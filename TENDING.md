# TENDING — the world changes around you

*Phase 4 DESIGN note, written at lane start and before the code, in the order
[`GARDENER.md`](GARDENER.md) and [`SCHEMA.md`](SCHEMA.md) were. The argument is the lane's
work; the code is its consequence. Numbers claimed here as MEASURED are measured, and the
tool that measured them is named. Numbers claimed here as PROPOSED are proposals, and
[`BASELINE-V2.md`](BASELINE-V2.md) is where they become measurements or get corrected.*

[`LOOK.md`](LOOK.md) is the charter. [`LAWS.md`](LAWS.md) is the constitution.
[`SCHEMA.md`](SCHEMA.md) is the contract. [`GARDENER.md`](GARDENER.md) is what fills it.
This file is **what happens when it is filled a second time.**

---

## 0 · The correction, and the one sentence it turns on

Phase 3B shipped a **lobby**. A title, a text field, a button, and a garden on the other
side of them. It is a good lobby and it is the wrong shape, because it puts a form between
a person and the thing the form is about — and the thing the form is about is a place you
stand in.

v1's soul, restored:

> **You enter the garden first. You tend it from inside, by speaking to it.**

Everything below follows from that sentence and from one other, which is the whole of §4:

> **`world = f(t, schemaA, schemaB, tStart)`** — still a pure function, still capturable at
> any pinned `t`, still with no history. A revision is a **parameter**, not an event.

Phase 3B's closing line said *"there is no edit-this-garden path; a different sentence is a
different garden and a different link."* That was true of a lane that had no way to change
a world without rebuilding one. This lane builds the way, and the reason it can be done
without breaking [LAWS §2](LAWS.md) is the finding in §4.2.

---

## 1 · ENTRY — what remains of the landing page

**Nothing remains of it as a page.** The landing page had four jobs and three of them
survive somewhere else:

| the landing page did | where it goes |
|---|---|
| the small-screen and WebGPU checks | **unchanged.** They were always the gate, not the page — [`showGate`](src/engine/gpu.ts) runs before anything is offered, exactly as now. A text box that leads to a GPU gate is a text box that lied, and that is still true when the text box is in the world. |
| held the prose field | becomes **the bar** (§3). |
| said what failed, in the same quiet type | becomes the bar's own reason line, with the same `SAID` map and the same codes. A reason is still a sentence someone standing at a text box can act on; the text box has just moved. |
| said the title, "THE GARDEN" | **deleted.** The garden is the title. Nothing that can be shown by the world gets a caption. |

What replaces the page is: `boot()` chooses a world within milliseconds, `grow()` builds
the engine, and the bar arrives quietly a beat later. **No form, no synopsis, no lobby.**
The `?dev=1` switcher and the `#notes` line are unchanged.

### 1.1 · A fresh seed per visit, and the honest problem with that

The default world is the authored schema — `meadow`/1, scattered groves, a corridor, a
grand tree, three lights — on a **fresh seed**, generated per visit from
`crypto.getRandomValues` and written into the fragment with `history.replaceState`
**before the first frame**. So it is yours from the first moment and it is shareable from
the first moment; there is never an instant when the address bar and the world disagree.

The seed is generated in the boot path, not in world code, so [LAWS §1](LAWS.md) is
untouched: nothing seeded reads a random source, it reads *the seed*, which is now chosen
one layer further out exactly as `?seed=` already chooses it.

**And this walks straight into the one thing Phase 3B declared open.** [BASELINE-V2 §7](BASELINE-V2.md):

> **The floor's spawn assumption.** `GROUND_MARKS` is measured at the authored spawn on the
> shipped seed. That is where every prose garden wakes — prose carries no seed and no spawn
> — so the guarantee holds exactly where it is applied, and a `?seed=` garden is outside it.

A fresh seed per visit makes **every** visit a `?seed=` garden. The floor's table is a
measurement of one piece of country, and the whole point of a seed is that it is a different
piece of country. So this lane owes a measurement before it owes an opinion:
`tools/seeds.mjs` boots the default schema on N seeds and reports `liveGroundMarks` at the
waking place. Three outcomes and three responses, decided in advance so the result cannot be
read to taste:

- **the distribution clears the floor everywhere** — say so with the histogram, and the
  fresh seed costs nothing;
- **a tail lands short** — build `probeSpawn` (named as unbuilt since Phase 3A), which is a
  pure function of `(schema, seed)` and therefore does not touch the share format: a link
  re-probes and gets the same answer;
- **a tail lands at zero** — stop and report, because that is a person arriving at an
  unplanted world, which is the exact thing [GARDENER §3](GARDENER.md) exists to prevent.

---

## 2 · THE BAR

v1's garden-bar, in v2's world. Bottom of frame, one line high, no chrome around it.

- **It is a LEAF component that owns its own timer.** The rotating placeholder suggestions
  advance on a timer that lives inside the bar and touches nothing else. This is the v1
  hitch lesson and it is law here: a timer that lives in a parent re-renders the parent,
  and a parent that re-renders during a walk is a hitch in the walk. The bar cannot reach
  the engine, cannot reach the world, and cannot cause a frame.
- **It never obscures the world.** It sits in the bottom margin over the vignette, where
  the grade has the least to say.
- **Esc or a click away returns to walking**, and the bar **must never trap the
  pointer-lock flow**: focusing it releases the lock deliberately (you cannot type while
  the mouse is looking around), and dismissing it hands the lock back on the next click on
  the canvas. The failure this rule exists to forbid is the one every in-game console has:
  a text field that swallows `W` while the pointer is still locked, so the witness walks
  into a tree while you type the word "walk".
- **The placeholders are suggestions in the imperative of a gardener**: *"let it grow
  wilder"*, *"put the light behind me"*, *"take the flowers away"*, *"colder"*. They
  rotate slowly (PROPOSED: 7 s, cross-faded over 600 ms) and stop rotating the moment
  anything is typed.

---

## 3 · THE CONSIDERING STATE — seven real seconds, and it must be alive for all of them

Measured, Phase 3B, twelve live calls: **median 6.9 s, slowest 10.8 s.** A spinner for
6.9 s is an apology. The design has to make the wait mean something, and the only material
available that is honest about the wait is **the world itself**.

**The shape is a breath, and it has three beats.**

| beat | what happens | when |
|---|---|---|
| **the inhale** | the bar's caret stills and its line settles to what was typed, unedited. The world's **motes begin to drift inward**, toward the witness — the near-field cosmic register gathering, as if the air were paying attention. | 0 → ~2.5 s |
| **the hold** | the gathering approaches an **asymptote it never reaches**. Deliberately: a progress indication that completes before the work does is a lie, and this one cannot complete. The garden is holding its breath and it can hold it for as long as it takes. | ~2.5 s → the answer |
| **the exhale** | the answer arrives and the gathered motes are **released outward** — and the release *is* the first frame of the transition (§4). The wave that changes the world is the breath going out. | the answer |

Three things this deliberately is not: not a spinner, not a percentage, not a cancel. And
one thing it deliberately is: **continuous with the transition**. The considering state and
the transition are the same gesture in two halves, which is what stops the answer from
arriving as a cut.

**Mechanically** it is the same mechanism as §4 and obeys the same law: the gather is
`f(t − tAsked)`, driven by one uniform, and it is **exactly zero** when nothing has been
asked — so every gate that has ever run renders exactly what it rendered before
(`x + v·0 === x` in IEEE-754, for every finite `x`).

**Honest failure** is unchanged in principle and now happens in place: the motes settle
back over ~1.5 s, the bar returns with the reason, and the world was never touched.

---

## 4 · THE TRANSITION — the lane's centrepiece

### 4.1 · The mechanism

```
    world = f(t, schemaA, schemaB, tStart)

    τ = (t − tStart)          in seconds, and NOT clamped to a monotone driver:
                              scrub t backwards and the garden un-grows, because
                              the transition is a function of t and nothing else.
```

`tStart` is a **virtual timestamp on the world clock** — the same `t` the long dusk is a
function of ([LAWS §8](LAWS.md)). That is the whole trick: `__garden.setTime(tStart + 2.1)`
pins the world in the middle of a transition, and it pins it the same way on every machine
forever. There is no second clock, no animation driver, no tween object, and therefore
nothing that could have a history.

### 4.2 · Why this does not break LAWS §2 — and the finding that made it cheap

[LAWS §2](LAWS.md) forbids a world with a history, and `debug.ts` says in as many words
that there is no `setSchema` *"because capacities, seeds, the anchor table and the sky
endpoints are all read at construction."* Every clause of that is still true. What this
lane adds is not a way to **replace** a world; it is a second world **alongside** the
first, with a start time, and a set of pure functions of all three. The engine is still
constructed exactly once, on a world that already exists, and it is never rebuilt.

And then the architecture handed the lane a gift, which is worth stating as a finding
because it is the reason this is affordable at all:

> **Two gardens on one seed share every mark position.** [LAWS §1](LAWS.md) split the seed
> from the schema — *the seed is the WORLD, the schema is the GARDEN that grows on it* — so
> `heightFor` is seed-only, every mark's `(x, z)` comes from a seeded stream, and every
> per-mark size and rotation comes from constants. **Nothing a description can say moves a
> mark.** It can only decide whether the mark exists, and what colour it is.

Which means slot *k* of a mark cloud is **the same mark** in `schemaA` and in `schemaB`.
The union of two gardens fits in one garden's buffers; the transition cannot cost more
instances than the densest garden it is between. The "two partial worlds alive" risk the
brief names is real for exactly one object in this world — the grand tree, whose stature
genuinely moves its lobes — and it is priced in §4.6.

The one exception, and it is handled rather than hoped: `flora.ts` **packs** its marks into
a tile's slot range, so which slot a mark lands in depends on what exists. During a
transition, a tile is packed **by the union** — a mark gets a slot if it exists in either
world — so slot identity is stable across the window. When the two worlds are the same
world, the union packing *is* the current packing, character for character, which is what
keeps the authored fixture byte-identical.

### 4.3 · What interpolates, and what grows

| | how it changes | why |
|---|---|---|
| sky registers (8 hues) | **lerp**, in linear, over the whole window | continuous, and the colour-space law ([LAWS §5](LAWS.md)) says where |
| haze density (`mood.air`) | **lerp** | continuous |
| pole colour temperature | **lerp** of core and halo, in linear | a light changing colour is a light changing colour |
| pole **bearing** | **dim → jump → kindle** | see §4.5 |
| pole **count** | **gain to zero / gain from zero** | a light going out, a light coming up |
| the region tint on the ground | per-vertex **lerp** of the two density fields | it is a colour |
| a mark that exists in **both** | position identical; **colour lerps** on its own ramp | it is the same mark |
| a mark that exists in **B only** | **grows**: scale 0 → 1 on its own ramp, in seeded draw order | §4.4 |
| a mark that exists in **A only** | **settles**: scale 1 → 0, ground marks withdrawing toward their root | a blade that shrinks toward its root reads as going back into the ground; a blade that shrinks toward its centre reads as a bug |
| the grand tree's stature | two trees: the old one settles, the new one grows | §4.6 |

**Nothing morphs.** There is no expression anywhere in this that turns one tree into
another tree, because that is the tell that says *software* rather than *garden*.

### 4.4 · The ramp, and where the choreography comes from for free

Every mark's own transition runs on a per-mark ramp:

```
  r(mark) = smoothstep(delay, delay + W, τ)

  delay   = LEAD  +  ORDER·k̂  [ + RADIAL·|centre − origin| / v ]
```

and — this is the part worth the note — **`delay` needs no new attribute and no new stream.**

- `k̂` is the mark's index **within its tile**, read from `instanceIndex`. Slots are laid
  out in draw order, so `k̂` *is* the seeded draw order: for a flora tile that means trees,
  then tufts, then bloom patches, each species revealing in the order its stream drew it.
  [LAWS §3](LAWS.md)'s suffix streams have been describing a natural reveal sequence for
  two phases; this is the first thing to read it.
- the radial term is computed from `aMarkCentre`, which every cloud already carries for the
  distance fade.

So the two attributes this lane adds to a mark cloud are only:
`aMarkColorB` (vec3) and `aMarkGrow` (vec2 — presence in A, presence in B).
Presence is then one `mix`: `presence = mix(a0, a1, r)`. A mark alive in both worlds is
`mix(1, 1, r) = 1` for every `r`, exactly, so it never flickers by a bit.

### 4.5 · The two characters, to be A/B'd

Both are the same expression with `RADIAL` set differently, so the A/B is a genuine
one-decision comparison ([LAWS §11](LAWS.md)).

- **`wave`** — a growth wave radiating from the witness, ground-up. `RADIAL > 0`. The
  garden changes around you outward, so the change is something you are **in the middle
  of** rather than something you are watching.
- **`breath`** — uniform global emergence, ordered only by draw order. `RADIAL = 0`. The
  whole garden exhales at once and the species arrive in sequence.

PROPOSED durations, to be confirmed or corrected by the A/B:

| | `wave` | `breath` |
|---|---|---|
| lead-in (the held beat before anything moves) | 0.45 s | 1.2 s |
| per-mark window `W` | 0.7 s | 0.7 s |
| draw-order spread per tile | 0.5 s | 0.9 s |
| wave speed | 22 u/s (the 20 u ground field crossed in ~0.9 s, the 65 u flora field in ~3 s) | — |
| **total** | **≈ 4.5 s** | **≈ 3.5 s** |

The number to defend is the total. 0.3 s is a UI animation and says *a value changed*;
30 s is weather and says *time passed*; the long dusk already owns "time passed" and takes
780 s to say it. **4.5 s is the length of an answer** — slow enough that it is the world
moving rather than the screen updating, fast enough that it is unmistakably a reply to the
sentence just typed.

**The lead-in is not a pause, it is a budget.** See §4.7.

### 4.6 · The poles, and why a bearing does not slide

A pole is not an object, it is a term inside `skyColor` — which means it is also a term in
`hazeColor`, evaluated per fragment on everything the air touches. Two consequences:

1. **The graph is built with three pole slots always**, each with a `gain` uniform, so a
   garden going from one light to three needs no shader recompile. A gain of exactly 0
   contributes exactly 0, so a one-pole world renders bit-identically to what it renders
   today, and the per-fragment ceiling is what the three-pole authored world already
   measures.
2. **A bearing change is not an interpolation.** A light that slides across the horizon is
   a morph, and worse, it is a light *travelling*, which is a thing lights do not do. So
   the rank dims to zero over the first half of the window, its position jumps at the
   crossover — **at gain exactly zero, so the jump is unobservable** — and it kindles at
   the new bearing over the second half. A light goes out in the north and comes up in the
   west. LOOK §3 is preserved at every instant: there is never a second destination.

   The **directional key light** is treated differently and on purpose: it slerps its
   bearing and keeps its intensity, because it is not an object in the sky, it is the
   direction shading comes from — so what the eye reads is the world turning, not a lamp
   moving. If the sky's destination went out while the key light also went out, the
   transition would be a blackout, and a blackout is not a garden answering.

The **grand tree** is the one thing whose marks genuinely move, because stature scales the
lobes. It gets a second cloud: the old tree settles while the new one grows. Cost: one
extra 22,000-instance cloud and up to three extra draw calls, **only** while a landmark is
changing, and a one-time build of ~22 k marks (PROPOSED ~4–6 ms, one frame, inside the
lead-in — measured in BASELINE).

### 4.7 · The rebuild is invisible, and that is a proof rather than a hope

A tile must be rebuilt to learn its second world. A full rebuild of every tile is **not**
affordable in one frame: the measured worst frame in this project is **41.6 ms** and it is
a rebuild of one *row* ([BASELINE-V2 §4](BASELINE-V2.md)), so all twenty-five rows-worth is
an order of magnitude past the budget. Rebuilding every tile every frame — the naive way to
make a transition — is off the table by a factor of about twenty.

It is also unnecessary, and the argument is the same purity argument the whole engine rests
on:

> A tile's contents are a **pure function of `(tile, τ)`**. A tile that has not yet been
> rebuilt holds `A` in both slots, which is what the ramp would render for it anyway **as
> long as the wave has not reached it**. So *when* a tile is rebuilt cannot be observed —
> provided it is rebuilt before its own marks are due to move.

Which turns the rebuild into a **scheduling problem with a proof obligation**: rebuild in
wave-arrival order, at a bounded number of tiles per frame, and assert that the schedule is
always ahead of the wave. The lead-in is the head start, and the wave's own speed is the
budget: the flora field's outermost tiles are not due until ~3 s, which is ~180 frames to
spread ~25 expensive builds over.

**And most revisions need no rebuild at all.** The endpoint returns a minimal diff (§5), so
the engine can ask *what actually differs* once per tend and skip whole layers:

| what the utterance moved | tiles that must be rebuilt |
|---|---|
| `mood.*`, `poles.*` only | **none** — the whole transition is uniforms |
| `palette.*` only | all, for colour (cheap: no field evaluation) |
| `species.*`, `ground.*`, `groves.*`, `grandTree.*` | all, both fields evaluated |

"Mistier", "colder sky" and "put the light behind me" therefore cost **zero CPU** beyond
the uniforms. That is the minimal-diff law reaching all the way into the frame budget,
which is a better argument for it than the one it was proposed with.

---

## 5 · THE ENDPOINT BECOMES AN EDITOR

`POST /api/garden` grows a second shape:

```
  { prose }                    → a garden          (Phase 3B, unchanged)
  { schema, prose }            → a revised garden  (Phase 4)
```

### 5.1 · The minimal-diff law is a construction, not a behaviour

> **Fields the utterance does not address come back bit-identical.**

The obvious implementation is to ask for a whole schema back and hope the model copies the
rest faithfully. That is a behaviour, it is checkable only statistically, and it fails
silently — "more blooms" quietly nudging `regionScale` is exactly the failure that makes a
tended garden feel like a slot machine.

So the model is asked for a **patch**: `output_config.format` describes a document where
every group and every leaf is *optional*, and the endpoint applies it onto the current
schema. Fields the model does not mention are not merely *expected* to be unchanged, they
are **untouched**, by construction. Three consequences, all good:

1. the law holds structurally, and the gate below tests the model's *judgement about what
   the sentence is about* rather than its copying;
2. the answer is much shorter — PROPOSED 40–120 tokens against 267–542 — which is cheaper
   **and faster**, and §3 says exactly how much a second of latency is worth here;
3. `id` is not in the patch at all. A garden keeps its name while it is tended; `title` and
   `note` may be revised, and `note` becomes the sentence that last shaped the garden.

The gate is a mock corpus of ~12 `(schema, utterance)` pairs with **expected-changed-field**
assertions on the resulting diff — *"more blooms" must not touch the trees*. Assertions are
on the diff and not on the patch, so a model that helpfully re-sends an unchanged value
still passes and a model that moves a tree still fails.

### 5.2 · One prompt, two tasks, one cache prefix

`gardenerPrompt.ts` v2 remains **one frozen system prompt** and gains the editing rules;
the difference between growing and tending is entirely in the **user turn**. That is a cost
decision as much as a design one: the system prompt is 98% of the input and identical on
every call, so it is a cache write once and a cache read forever
([GARDENER §6.2](GARDENER.md), $0.011/garden after the first). Two prompts would be two
cache prefixes and two corpora to keep honest, for a document that is 90% the same.

`GARDENER_PROMPT_VERSION` goes to `4.1` and the corpus is re-recorded, because a recording
is evidence about the prompt that produced it and about nothing else.

---

## 6 · THE MEASURED WORLD — what v2 teaches that v1 did not

Phase 3B's live run found the prompt describing a world slightly wider than the one that
exists. [BASELINE-V2 §6.5](BASELINE-V2.md):

> **The floor moved `ground.regionScale` on five of twelve gardens** — always at an extreme,
> always where the extreme was the right reading of the prose.

**42% rescued is not a floor working, it is a prompt failing.** The floor's job is to catch
the case prose genuinely reaches; catching two gardens in five means the model is being
told to walk into a wall and the wall is being congratulated for holding. And the prompt
was not wrong about English — it was wrong about the world:

- it sells `regionScale` as a **free 0.4 → 2.5 dial**, monotone in "how varied";
- the measured field is **not monotone**, peaks near 0.95, and **collapses at both ends**;
- at `bare`/2.5 and at `*`/0.5 the world plants **nothing at any amount of grass**;
- the floor is a **joint property of `(cover, regionScale, grass)`**, not a grass floor.

v2 therefore teaches the **measured** world:

- the honest range for `regionScale` is roughly **0.6 → 1.4**, with the useful extremes
  named per cover rather than in general;
- the **dead zones are named**: near 0.5, and above ~1.6 on bare or sparse ground, the
  garden empties out — and the sentence *"the land barely changes"* is expressed by `cover`
  and by air, not by stretching the wavelength until nothing grows;
- the **joint rule** is stated as one line the model can apply: *thin ground and a long
  wavelength cannot both be true of a planted garden.*

**Success criteria, and they are the lane's:**

- re-running the live corpus against v2, rescues become **exceptional (< ~10%)** — one
  garden in twelve, not five;
- **repeated revisions of an extreme garden do not re-propose out-of-range values turn
  after turn.** This is the tending-specific half and the one only this lane can fail: a
  gardener that is told "even emptier" three times must not walk back to 2.5 each time and
  be floored each time. The tend corpus carries the repeat.

---

## 7 · GATES

Everything standing still stands. New, or newly conditioned:

| gate | what it asserts | run by |
|---|---|---|
| **byte-identity at a pinned `t`, INCLUDING mid-transition** | the same pinned `t` in two cold processes is bit-identical, at `τ` before, during and after | `tools/transition.mjs --verify` |
| **the authored world is untouched** | the immutable evidence still diffs to zero ([LAWS §13](LAWS.md)) | `tools/identity.mjs --lane 4` |
| **endpoint grades hold at transition end** | every corpus revision's settled world holds LAWS §6 | `tools/gardens.mjs --tend` |
| **the floor holds through every revision** | a revised schema is floored, and the revision of a floored garden is floored | `npm test`, `tools/floor.mjs --tend` |
| **minimal-diff** | ~12 `(schema, utterance)` pairs, expected-changed-fields | `npm test` |
| **prompt v2 rescue rate** | < ~10% on the re-run live corpus | `tools/record.mjs --live`, read in BASELINE |
| **no rim at any transition phase** | the rim sweep, at `τ` = 0.25 / 0.5 / 0.75 | `tools/rimsweep.mjs --tend` |
| **p95 during a worst-case transition** | ≤ 16.7 ms in the densest grove, both characters | `tools/profile.mjs --tend` |
| **the share link is always the latest state** | the fragment equals `encodeGarden(B)` from the moment the answer lands | `npm test`, and by construction |

**The stop condition, stated in advance.** If the transition cannot be made beautiful
without breaking a founding assumption — determinism, the single construction, the fixed
arity, the floor, the frame budget — this lane **stops and reports**. The trade is Calvin's
to see, not to discover shipped.

> ── AT LANE CLOSE ────────────────────────────────────────────────────────────
> **The stop condition fired.** Not on determinism — `verify.mjs` reports 56/56 and
> `transition.mjs --verify` reports byte-identity at four pinned τ *mid-transition*, walked-to
> equalling jumped-to. It fired on `identity.mjs`: the authored world renders differently from
> the build that recorded the evidence, by ≤ 30/255 on ≤ 0.09% of pixels, and three candidate
> causes were reverted and re-run before the remaining one was named. It is the mark material
> itself, which is to say the transition.
>
> [BASELINE-V2 §1](BASELINE-V2.md) is the report, with the bisection and the two ways out.
> No new baseline has been named and the Phase 3A evidence is untouched.

---

## 8 · What this lane deliberately does not build

- **Element placement.** Field-level tending only: an utterance moves the eighteen leaves
  and nothing else. "Put a tree there" is not in the vocabulary and adding it would put a
  coordinate in a description, which [SCHEMA §2.4](SCHEMA.md) refuses for reasons that have
  not changed.
- **Undo.** The share link is the history: every state has a URL, and the back button is
  the browser's. A stack of worlds is a world with a history by another name.
- **Schema changes.** Frozen. The eighteen leaves are the eighteen leaves.
- **A second seed per tend.** Tending changes the garden, never the country. `tStart`
  changes, `schemaB` changes, the seed does not — which is also what makes §4.2's finding
  true and the transition affordable.
