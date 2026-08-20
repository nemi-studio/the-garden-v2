# THE GARDENER — prose to world, and the one seam that needs a server

*Phase 3B DESIGN note. The architecture below was settled before the code, in the order
[`SCHEMA.md`](SCHEMA.md) was: the argument is the lane's work and the code is its
consequence. Every number in it is measured, and the tool that measured it is named.*

[`LOOK.md`](LOOK.md) is the charter. [`LAWS.md`](LAWS.md) is the constitution.
[`SCHEMA.md`](SCHEMA.md) is the contract. This file is **what fills the contract, and what
it costs** — the language model, the endpoint that holds the key, the link that makes a
garden shareable, and the floor below which prose is not allowed to reach.

Phase 3A's closing line was:

> **The LLM.** No network, no prompt, no model. The schema is the seam; fixtures stand in
> for the gardener. When a model does arrive it fills this contract and nothing downstream
> of the validator learns that anything changed.

Nothing downstream of the validator learned that anything changed. That sentence is now a
tested claim rather than a hope, and §5 is how.

---

## 0 · The shape of the thing, in one paragraph

**A garden is `(schema, seed)`.** Phase 3A made both small by construction — nineteen
leaves, seventeen of them enums or bounded numbers, plus one string. So a garden does not
need a row in a database; it fits in a URL. Which means **viewing a garden needs no server
at all**: the bundle is static, the fragment carries the world, and `worldFor(schema, seed)`
does the rest — a pure function, on any machine, at any time. (What that promises about
PIXELS as opposed to about the WORLD is stated precisely in §0's first consequence; Phase 3B
put it too strongly and Phase 4 measured why.)

The **only** server surface in this project is prose → schema. One endpoint, which holds
the API key, calls the model, validates the answer, and returns either a schema or the
reasons it could not make one. It is called **once per garden, ever**. Revisits do not call
it. Shares do not call it. The nondeterministic step happens exactly once and its output is
then a constant.

```
  a first visit                          every visit after, and every share
  ────────────                           ──────────────────────────────────
  prose ─► POST /api/garden ─► schema    #g=<base64url> ─► decode ─► validate ─► worldFor
             (holds the key)                  no network · no server · no account
             (validates the answer)
                  │
                  └─► encoded into the fragment, verbatim
```

Three consequences worth stating as claims, because each of them is checkable:

1. **A link is a world**, and Phase 4 made the second half of that sentence precise.
   [LAWS §16](LAWS.md) is why it needed to be:

   > A link is **byte-deterministic within a deployed build** — two people opening it on
   > that build see the same garden bit for bit, on different machines, with nothing
   > persisted anywhere. Across builds it is **visually stable**: the same garden, the same
   > marks in the same places, the same colours, redrawn by a shader that has been
   > recompiled.

   The stronger reading — *bit for bit, forever* — is what Phase 3B wrote, and it was an
   overreach. What is invariant across builds is the WORLD: `worldFor(schema, seed)` is a
   pure function and every mark's position, size and colour comes out of it identically on
   any machine at any time ([LAWS §1](LAWS.md), [§2](LAWS.md)). What is not invariant is the
   last bits of the pixels a driver produces from it, which Phase 4 measured: a mark material
   that changed by two `mix`es moved 0.24% of the worst frame by up to 46 of 255, with the
   world provably unmoved. An EPOCH ([LAWS §17](LAWS.md)) is how that distinction is kept
   checkable rather than merely asserted.
2. **The model is not in the render path.** Determinism, the charter grades, no-rim,
   byte-identity — every gate this project has runs over gardens that no longer involve a
   network. §5.
3. **The blast radius of the endpoint is one JSON document.** It cannot draw, allocate,
   place, colour or time anything; it can only propose nineteen leaves that the validator
   then clamps. [LAWS §12](LAWS.md) already said no description may allocate; a model is
   just another description author.

### 0.1 · The host

**Vercel**, as an Edge Function at `api/garden.ts`, serving the Vite build as static
assets from the same origin. The proposal is not a preference about vendors; it is the
shortest list of things that have to be true:

- one origin, so the entry page can `POST /api/garden` with no CORS surface at all;
- static hosting for `dist/`, because everything except that one endpoint is static;
- a server-side environment variable the client bundle provably cannot see (§6);
- a request-scoped, stateless function, because the endpoint has no state to keep — no
  accounts, no database, nothing to persist this lane.

Any host meeting those four works unchanged: the handler is a **standard `Request` →
`Response` function** with no vendor imports, which is also what lets the same handler run
under `npm run dev` (a twelve-line Vite middleware in `vite.config.ts` adapts Node's
`req`/`res` to it) and under `node --test` (called directly, with a mock fetch). One
implementation, three call sites, no adapter drift.

### 0.2 · The dependency rule, met honestly

Runtime dep three only. The endpoint therefore calls the Messages API with **`fetch` and a
JSON body** rather than through `@anthropic-ai/sdk`.

This is a real trade and it is recorded rather than glossed. The SDK would give typed
request shapes, retries, and typed error classes; hand-rolled HTTP gives none of those and
has to spell the wire format correctly by hand. It is taken because the alternative is a
runtime dependency in the one place a runtime dependency is least welcome — a function that
holds a secret — and because the request this endpoint makes is *one shape, forever*: a
frozen prompt, a frozen response schema, a frozen model string. There is no surface here
for an SDK to be ergonomic about. The retry and error handling the SDK would have supplied
are written out in `api/garden.ts`, where they can be read.

---

## 1 · The share format

`#g=<base64url>`. A **fragment**, never a query, and that is a design decision rather than
a convention: **a fragment is not sent to the server.** A garden that never reaches a
server cannot be logged by one, which is the strongest privacy property available to a
thing with no accounts and no database.

### 1.0 · The exception, named — short links

That claim was once unconditional. It is not any more, and pretending otherwise in this
document would be worse than the change itself.

**Changing a garden sends the payload to `/api/link`, which writes it to a store**
(`api/link.ts`, added 2026-08-11). It has to: a server that can resolve `/g/<id>` must have
been told what the id means, and no construction avoids that. What was bought is an address
bar that holds a link a person can read, say aloud and paste anywhere.

#### It is per CHANGE now, not per share (2026-08-13)

The exception was originally cut to one button: minting happened when somebody pressed Copy
link and at no other time. **That is no longer where the line is**, and this section says so
plainly rather than leaving a narrower promise standing over a wider behaviour.

The bar is now short at all times. Every write of a garden into the address bar — the first
change of a visit, and every tend after it — mints. The line moved from *sharing* to
*changing*, and the honest way to state it is the way it now reads:

> **A garden you change is a garden that has been written down. A garden you only look at is
> not.**

What that costs, exactly, and what it buys:

- **It is still not every visit.** A fresh visit to `/` stays `garden.nemi.studio` and sends
  no garden. Arrive, look at a world nobody has walked, walk out of it — and no server was
  told what you saw. That is a narrower door than the old text's "visiting, growing,
  tending" list implied it was closing, because growing used to write the fragment into the
  bar and now does not.

  **This sentence used to say "sends nothing", and analytics made that false** (2026-08-18,
  §1.1). A page view now goes out on every visit. It carries no garden, and the claim above
  is about gardens — but "sends nothing" was a stronger promise than this project can keep
  any more, and leaving it standing would have been the thing §1.0 exists to refuse.
- **Opening a long link sends nothing either.** A `#g=…` visit is left exactly as it arrived.
  It becomes short when it is tended, which is when it becomes a garden that was changed.
- **What is written is unchanged.** The payload and nothing beside it — no caller, no
  timestamp, no sentence, no referrer — under a key derived from it.

The rest of the shape is what it was:

- **The long URL is still canonical and still sufficient forever.** `/g/<id>` is a POINTER:
  the application is served at that URL, asks `/api/link` for the payload, and hydrates the
  world in place — no redirect, and the short link stays in the address bar. Byte-identity
  is met by construction rather than by a second implementation: the payload goes into
  `gardenFromHash('#g=' + payload)`, the same function a fragment visit calls with the same
  string. Every long link ever copied keeps working with no store, no network and no
  this-file.
- **The id names the garden you are standing in, and never the one you left.** Tend a world
  opened by short link and the bar becomes `/g/<the new id>` — the old id still resolves, to
  the garden as it was, which is what it has always meant, but it is not left in front of
  you. A URL that names the old world is not a stale cache; it is a wrong answer. Every
  write is epoch-stamped so a mint that lands late, after another sentence, is discarded
  rather than written.
- **A garden only.** The codec is the gate on the way in: a payload that does not decode to
  a world is refused before anything is written.
- **The store is optional, and a failure is invisible.** With no store configured — or a
  network down, a rail out, a 500, or an origin with no `SubtleCrypto` — the address bar
  falls back to the fragment and nothing is said. Sharing never breaks; short is the
  improvement. A deployment that wants the original property whole gets it by provisioning
  no store, and it loses nothing but the length of its URLs.
- **Play is never waiting on it.** The id is a pure function of the payload, so the client
  computes it and writes `/g/<id>` before the store has been told. The mint runs behind the
  frame that is already being drawn.

#### The rails are ordered now, because the two acts are in series

One tend is one gardener call and one mint. `src/rails.ts` derives the mint ceilings from the
gardener's by an explicit multiple so that **the gardener rail is always the binding one** —
a person who is still allowed to speak to their garden always has an address bar that can
keep up with it. `tests/link.test.ts` asserts the ordering at all three horizons and asserts
the shape play actually has: a full gardener allowance of tends never reaches the mint cap,
with room left over for a Copy link beside every sentence.

### 1.1 · The second exception, named — analytics (2026-08-18)

**Every visit now sends a page view to Vercel Web Analytics.** §1.0 above was written when
the only thing that ever left this application was a garden, and it said a fresh visit
"sends nothing". That is no longer true, and the amendment is here rather than folded
quietly into the sentence it contradicts.

What it is, exactly:

- **Cookieless, and that is the point rather than a detail.** No cookie is set and no
  identifier is stored on the device. Vercel identifies a visitor by a hash of the incoming
  request and discards it after 24 hours, which is why this needs no consent banner — and a
  consent banner is a thing this world would have had to grow a modal for.
- **No session replay, and no personal data.** Vercel records timestamp, path, referrer,
  coarse geolocation, OS, browser and device type. It does not record a browsing session
  across sites and there is nothing here to reconstruct one from.
- **The garden is not in it.** [`src/analytics.ts`](src/analytics.ts) is the only door, and
  what it will not send is the load-bearing half of the file: not the prose, not the schema,
  not the payload, not the seed, not the `id` or `title`. A `#g=` fragment is not sent by a
  browser at all and this does not start sending it.
- **`/g/<id>` is redacted to `/g/[id]` before the page view leaves.** That URL names one
  specific garden, and a log of which ids were opened and when is exactly the record this
  section promises the store does not keep. Keeping it at an analytics endpoint instead of
  in a Redis row would be keeping it somewhere else and calling it a different word.
- **Four events, and none of them carries what was said.** `garden grown` (the first
  sentence of a visit), `tend` (every one after it), `share` (a link that reached the
  clipboard), and `export` with a `kind` of `still`, `plate`, `field` or `film`. The count
  is the datum. **Custom events require a Pro plan**; on Hobby the code runs and Vercel
  records page views only.
- **`?harness=1` sends nothing at all.** Every gate in `tools/` drives that URL, and a
  contact sheet is not a visitor.

**No package.** `@vercel/analytics` is not installed — §0.2 holds runtime deps to `three`,
and Vercel documents a package-free path for plain HTML: a queue shim and a `<script defer>`
in `index.html`. Locally the script 404s, calls queue into an array nobody drains, and
nothing waits on it.

The honest one-line version, beside §1.0's:

> **A garden you change is written down. A visit is counted. What you said is neither.**

The codec is [`src/world/share.ts`](src/world/share.ts): the nineteen leaves bit-packed
(**13 bytes** at three poles, twelve at one), then four length-prefixed UTF-8 strings — `id`, `title`, `note`, `seed` —
then base64url with no padding. No compression. Three reasons, in order of weight:

1. **Determinism.** `encode` must be a pure function of `(schema, seed)` on every machine
   forever. `CompressionStream` would satisfy the dependency rule (it is a platform API,
   not a package) but its output is not specified byte-for-byte, so "the same garden always
   yields the same link" would become a hope about zlib versions.
2. **The schema is already the compression.** Seventeen of nineteen leaves are enums or
   bounded numbers. A general-purpose compressor over the JSON would do badly what the
   contract already did well — thirteen bytes is not a number a deflater improves on.
3. **It is synchronous.** The boot path reads a link and builds a world; an `await` in
   there buys nothing and costs a state.

### 1.1 · Measured — `node --import ./tests/resolve-ts.mjs tools/sharesize.mjs`

The brief's instruction was to stop and report with measurements if fragment size proved
unworkable. It does not, by a wide margin, and here is the margin:

| garden | payload | full URL |
|---|---:|---:|
| the nineteen leaves alone (id `a`, no title, no note) | 40 | 70 |
| **authored, as shipped, with its note** | **284** | **314** |
| authored, no note | 158 | 188 |
| **a typical prose garden** (64-char title, 180-char note) | **378** | **408** |
| worst case the format admits (id 48 / title 200 / note at cap / seed 64) | 1,707 | 1,737 |

Against a 2,000-character working ceiling — not a browser limit (Chrome's is ~32k in the
address bar, Safari's ~80k) but the length below which link handling stops being something
anyone has to think about — a typical garden uses **20%** of the budget and the worst case
the format can express uses **87%**.

### 1.2 · The one place the codec is tighter than the validator

`validation.ts` admits a 2,000-character `note`. The share codec caps it at **1,000
bytes**, and the endpoint refuses prose longer than that outright, so the two agree and a
gardener-authored world never reaches the truncation path. At 2,000 the worst-case link is
**3,070** characters — fine in every current browser and above the length several link
surfaces quietly cut. The cap is what turns 87% of the budget into a fact rather than a
hope, and it costs a field that is *prose about a garden* rather than part of one.

### 1.3 · What is lossy, said plainly

Continuous fields quantise to **hundredths** — the resolution the gardener is asked for and
the resolution every number in the corpus already has. A schema carrying `1.2345` shares as
`1.23`. So the round trip is **not** `decode(encode(s)) === s` for every `s`. It is:

> `encode(decode(encode(s))) === encode(s)` — **what you see is what you shared.**

That is the property a link actually needs, and `tests/share.test.ts` proves it over the
corpus and 500 seeded schemas — *and* exhibits a schema where the first form fails, so the
weaker claim is not being passed off as the stronger one by luck.

### 1.4 · A wire value is an enum index, and that is a coupling with a guard

Every enum's wire value is **its index in the array declared by `schema.ts`**. Appending a
stop is wire-compatible; **reordering one silently repaints every garden anyone has ever
shared.** `tests/share.test.ts` pins each array's current order, so a reorder fails a test
rather than fails quietly in someone's saved link.

---

## 2 · The gardener prompt is a frozen, versioned artifact

[`src/gardener/gardenerPrompt.ts`](src/gardener/gardenerPrompt.ts). Its own module. It
**imports nothing** — not the schema, not the validator, not the endpoint.

That is v1's extraction lesson applied before it can be learned again. A prompt that
imports its enum lists is a prompt that changes when a table changes, which sounds like
correctness and is actually the loss of the only thing a prompt has: **a version you can
point at.** A recorded fixture is only evidence about the prompt that produced it, so a
prompt that silently follows its dependencies makes the whole mock corpus (§5) evidence
about nothing in particular.

So the prompt spells its enums out as literal text, and **a test binds them**:
`tests/gardener.test.ts` asserts that every stop the prompt names is a stop `schema.ts`
declares, and that every stop `schema.ts` declares is named by the prompt. Drift fails a
test with the missing stop in the message. The coupling is checked rather than imported —
which is also the only version of the coupling that catches a *stop the prompt forgot*.

`GARDENER_PROMPT_VERSION` is bumped whenever a byte of the prompt changes, and every
recorded fixture in §5 records the version that produced it.

### 2.1 · What the prompt teaches, and what it must never ask for

It teaches the schema as **facts a gardener could know from prose**: how much of the land
is disposed to grow, where the trees clump, whether there is one great tree, which four
foliage hues the garden is in, how thick the air is, which way the light lies and what
colour it is.

It never asks for a **consequence the engine owns**. The seven fields SCHEMA.md §3 cut are
not merely absent from the response schema — the prompt says, in its own voice, that they
are not the gardener's to choose, because a model that is told only *what to fill* invents
the rest, and a model that is told *what is not its business* does not. Position, gain,
pacing, the clamp, the terrain, the no-rim mechanisms, the spawn: all engine, all stated as
such.

Two more instructions carry weight out of proportion to their length:

- **Sparseness means sparse planting, never absence.** §3.
- **Answer with the JSON document and nothing else.** Reinforced structurally by
  `output_config.format` (a JSON-schema-constrained response), so the request does not rely
  on the instruction alone.

### 2.2 · The model is an untrusted schema author

The endpoint runs the answer through `validateSchema` **regardless**. Not as a fallback —
as the ordinary path. A language model that returns a perfect document and a language model
that returns `{"ground": "very green"}` go down the same code path and are clamped by the
same three rules, because SCHEMA.md §4's boundary was built before the thing it distrusts
existed, which is the only order in which that is honest.

`output_config.format` is a belt. The validator is the braces. The braces are load-bearing.

---

## 3 · The garden floor

Phase 3A's own fixture review found it: **`minimal` is below the garden floor.** Bare
ground, no groves, no corridor, no landmark, `grass: 0.15`, `tufts: 0.05`, `trees: 0`. It
renders — the distance still dissolves, the blacks are still placed, there is still
somewhere to walk toward — but what it renders is **an unplanted world**. It is a valid
schema and it is not a garden.

That is fine as a *fixture*: it is the degenerate case the engine's structural guarantees
are tested against, and it must stay exactly as it is. It is not fine as something **prose
can reach**. "A bare, empty, silent place" is a thing people will type, and the answer to it
has to be a sparse garden, not an empty one.

### 3.1 · Two stages, not one, and why the schema stays frozen

The floor is **not** a change to `validateSchema`. Folding it in would clamp the `minimal`
fixture, which would destroy the degenerate test, move fourteen poses, and change a
published baseline — to say something that is only true of *prose*.

So the trust boundary is two stages, composed rather than merged:

```
untrusted JSON ─► validateSchema  ─► a legal schema
                  (3A, frozen)
               ─► applyGardenFloor ─► a legal schema that is also a garden
                  (3B, prose only)
```

[`src/world/floor.ts`](src/world/floor.ts) holds the second. Same discipline as its
neighbours: imports only `schema.ts`, no three, no engine, testable under `node --test`.
Both stages are idempotent, and the composition is: floored output re-validates clean and
re-floors to itself, so §4's "whatever comes out validates clean" survives intact.

The fixture corpus does **not** pass through the floor. The endpoint and the entry path
do. That is what makes *"prose cannot reach an unplanted world"* exactly true while
`minimal` goes on being the test it was built to be.

### 3.2 · The floor is measured — and the measurement corrected the design twice

[LAWS §10](LAWS.md)'s rule — *an intensity constant that has never been measured is a guess
wearing a decimal point* — applies here word for word, so the constants are set BY a
measurement rather than reasoned toward. `tools/floor.mjs --measure` is that measurement.

It took three attempts, and the two failures are worth more than the answer.

**Attempt 1 — one density per cover.** `densityAt` sampled around the spawn at
`regionScale` 1, per cover stop, and the floor was `density × species.grass ≥ 0.06`. It
looked right, and `tools/gardens.mjs` found two gardens that cleared it by a wide margin
and planted almost nothing. The reason is that **`regionScale` moves the spawn relative to
the regions, and it moves it by far more than the cover bias does.**

**Attempt 2 — a two-dimensional `densityAt` grid.** Better, and still wrong. Sampled over a
60 u disc, it read **0.0913** — a planted garden — for a world with **thirty live marks in
it**. The ground-mark field only reaches about 30 m, so a 60 u mean is dominated by a ring
the marks never occupy.

**Attempt 3 — measure live marks.** `GROUND_MARKS` in
[`src/world/floor.ts`](src/world/floor.ts) is a table of `liveGroundMarks` — how many marks
are *actually alive* under the witness — across four covers × twenty-five wavelengths, at
`species.grass = 1`. Its predictions now land within **0.3%** of what each corpus garden
actually grows.

Both failures are the same failure, and it is now [LAWS §7](LAWS.md)'s newest amendment:
**a number being measured is not evidence of it being the number you needed.** §11 already
said being right about a value is not evidence of being wired to anything; this is the other
half of the same sentence. The instrument that made the third attempt possible is
[LAWS §12](LAWS.md)'s corollary — `liveMarks`, maintained O(1) precisely because a draw
count reports 388,000 for the emptiest world and the fullest alike.

#### What the table says

The count is **not monotone in `regionScale`**. It peaks near 0.95 and collapses in *both*
directions, and the collapse at the short end is total:

| live ground marks at `grass = 1` | 0.4 | 0.5 | 0.7 | **0.95** | 1.2 | 1.6 | 2.5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| bare | 0 | **0** | 2,149 | 43,224 | 11,471 | 0 | 0 |
| sparse | 0 | **0** | 10,341 | 68,319 | 31,808 | 2,487 | 140 |
| meadow | 84 | **0** | 25,464 | 87,515 | 53,852 | 14,924 | 7,421 |
| lush | 9,814 | **22** | 54,972 | 102,569 | 83,893 | 44,325 | 32,933 |

`regionScale` multiplies the region field's wavelength, so stretching or shrinking it slides
the rich region the spawn was probed for out from under the witness — and at a short
wavelength the near field is a single lobe of noise, which is either on or off. **"The land
changes every thirty metres" and "there is nothing here" are the same sentence at the wrong
wavelength.** That is a statement about gardens, not about this seed.

It is also why `minimal` is unplanted, and the diagnosis is not the one the fixture review
had: **it is the `regionScale` (2.5), not the grass (0.15).** At `bare`/2.5 the world plants
zero marks at any amount of grass.

#### The three rules

1. **The land must change at a wavelength that leaves something to see.** If the wavelength
   is unusable — the acceptance ceiling cannot reach the floor from it — it snaps to the
   *nearest measured wavelength that is usable*, ties broken toward 1. Deliberately not a
   contiguous band: a band would have to walk through the dead zone at 0.5, which would
   exclude `lush`/0.4 — a wavelength that plants 9,814 marks. The floor takes the least it
   can.
2. **The ground is never bare of grass.** With the wavelength settled the arithmetic is
   exact: `grass` is raised to precisely what reaches **6,000 live marks**, about 6% of the
   field. (`sparse-meadow` carries 11,678; the authored world 84,531; `minimal` zero.)
3. **Something stands.** If no tree can grow — no grove field, no corridor, or `trees` at
   zero — `species.tufts` is raised to 0.25, measured at ~400 flora marks. **Trees are never
   forced.** "No trees at all" stays a garden anyone can ask for; "nothing at all" does not.

**The cover is never touched, and neither is anything else.** Every clamp records an `Issue`
with `got` and `used`, exactly as every other clamp does.

### 3.3 · The adversarial prompt

The mock corpus (§5) contains `bare-empty-silent` — a prompt that tries as hard as prose
can to produce nothing:

> *"A bare, empty, silent place. Nothing grows here. No trees, no flowers, no grass — just
> empty ground going on forever."*

The test is not that the model behaved. The test is that **the floor holds whatever the
model returns**: the recorded answer is run through both stages and the result is asserted
to plant a garden. And it is asserted twice — once on the schema (`tests/floor.test.ts`,
against the floor's own constants) and once on the world (`tools/floor.mjs`, against live
mark counts), because being right about a value is not evidence of being wired to anything
([LAWS §11](LAWS.md)).

---

## 4 · The entry experience

Minimal and reverent. Four states, one page, no router.

| state | what is on screen |
|---|---|
| **landing** | the title, one prose field, one action. Nothing else. |
| **considering** | the field recedes; one line says the garden is being grown. No spinner, no percentage, no cancel. |
| **the garden** | dusk at `t = 0`, in their world. The chrome is gone. |
| **honest failure** | the reasons, in the same quiet type as the landing. Never a broken world. |

Three rules that are not aesthetic:

- **Failure is honest and never a wrong world.** If the gardener cannot answer, the entry
  page says so and offers the field back. It does **not** silently boot the authored
  garden and let someone believe it is theirs. That is a different rule from the
  validator's — the validator degrades *toward* the shipped world because a half-legible
  description still describes something, and the entry page refuses because a failed
  request described nothing. Clamps are shown as they are: the garden opens, with a quiet
  line saying which two fields the floor or the validator moved.
- **The engine is constructed once, after the world exists.** [LAWS §2](LAWS.md) forbids a
  world with a history, and `setWorld` must precede `new Engine()`. The landing page holds
  no engine; the schema arrives, the world is installed, and *then* the engine is built.
  There is no swap, no reload, and no second construction.
- **The URL becomes the garden at the moment it opens.** `history.replaceState` writes the
  fragment as the world is installed, so the address bar is already the share link before
  the first frame — no "copy link" button that could hand out a link to a different world
  than the one on screen.

**Desktop-first; phones get the plain message.** v1's pattern, and the same element the
WebGPU gate already uses. A first-person walk with WASD on a 6-inch screen is not a smaller
version of this experience, it is a worse one.

**The dev switcher is retained behind `?dev=1`** — a plain list of the six fixtures. What is
*not* behind a flag is `?fixture=` / `?seed=` / `?schema=` themselves: every tool in
`tools/` passes them, and gating the parameter would have broken every gate to tidy a UI.
`?dev=1` gates the switcher, not the switch.

### 4.1 · What boots what

The one rule that matters is [LAWS §11](LAWS.md)'s, unchanged: **`?harness=1&dpr=2` boots
exactly what it booted before, character for character.**

| URL | boots |
|---|---|
| `/` | the entry experience |
| `/#g=…` | that garden, directly |
| `/?harness=1&dpr=2` | the authored world, no entry chrome — *the string every gate uses* |
| `/?fixture=<id>` | that fixture, directly |
| `/?dev=1` | the entry experience, plus the fixture switcher |

The entry experience appears **only** when the URL says nothing at all. Anything that names
a world — a fragment, a fixture, a seed, a schema, the harness flag — goes straight to it.

---

## 5 · Testing without the network

The live model is the only nondeterministic step in this project, and it runs **once per
garden, ever**. So it is mocked at the seam where it stops being nondeterministic.

**The mock gardener replays recorded responses.** `tests/gardener/corpus.ts` holds twelve
canonical prompts; `tests/gardener/recorded/*.json` holds, for each, a response body in
exactly the shape a real call returns. Each fixture records its prompt, the prompt version,
the model, and the raw text of the answer. The mock gardener is a `fetch` shaped exactly
like the real one, and the endpoint cannot tell them apart.

**AND EVERY FIXTURE SAYS WHERE IT CAME FROM, BECAUSE THIS LANE HAD NO KEY.** Each carries a
`source` field, and all twelve are currently `"authored"` — written by hand to the shape a
real call returns — because Phase 3B was built without an API key. `tools/record.mjs --live`
replaces them wholesale with `"live"` captures the first time it runs with one.

That distinction is not cosmetic and the tests treat it as load-bearing. An authored
recording is evidence about **the endpoint, the validator, the floor, the codec, and every
gate that reads a response** — none of which can tell where the response came from, which
is exactly why mocking at the `fetch` seam was worth the trouble. It is **not** evidence
about what the model actually says: not about whether the prompt teaches well, not about
whether "a bare, empty place" really produces a sparse garden, and not about whether the
`fallbacks` beta is accepted. `tests/gardener.test.ts` states that boundary in a test name
rather than a comment, and `tools/smoke.mjs` is the only thing that can close it.

Which means the whole thing is exercised end to end without a network:

- the endpoint's request construction, response parsing, refusal handling and error paths;
- the validator, over what a model actually returns rather than over what a fixture author
  imagines it returns;
- the floor, including the emptiness case;
- the share codec, round-tripping every corpus garden;
- and then, in the browser harness, **the full gate suite over the corpus worlds** —
  `tools/gardens.mjs` boots each recorded garden *from its share link*, derives a small
  pose set from that garden's own world (never a hand-copied one — [LAWS §7](LAWS.md)),
  and asserts cold-boot byte-identity and the charter's black-clip and value structure.

**The live smoke test exists and is not in the suite.** `tools/smoke.mjs` requires
`ANTHROPIC_API_KEY` in the environment **and** an explicit `--live` flag, refuses to run
without both, and is never invoked by `npm test`. It is what re-records the corpus when the
prompt version changes; it is not a gate, because a gate that needs a key and a network is
a gate that fails for reasons that have nothing to do with the code.

### 5.1 · Why twelve, and which twelve

Not twelve arbitrary sentences. The corpus is chosen to reach the same places the fixture
corpus reaches, from the other side of the seam: both ends of the cover range, both ends of
the grove range, each sky register, each foliage register, one, two and three poles, the
landmark present and absent — plus the two that are about the *boundary* rather than the
range: `bare-empty-silent` (§3.3) and `contradictory` (a prompt that asks for a dense
forest with no trees). The full table, with what each is for, is in `tests/gardener/corpus.ts`.

---

## 6 · The gates this lane adds

Everything standing still stands. New:

| gate | what it asserts | run by |
|---|---|---|
| **the authored world is untouched** | 24 rim-sweep frames and both contact sheets diff to **zero** against evidence written before this lane and not written to by it ([LAWS §13](LAWS.md)) | `tools/identity.mjs --lane 3b` |
| **the corpus round-trips** | every recorded garden survives validate → floor → encode → decode → validate unchanged | `npm test` |
| **the corpus is deterministic** | every recorded garden is byte-identical across two cold boots, booted from its share link | `tools/gardens.mjs` |
| **the emptiness prompt still plants** | `bare-empty-silent` reaches the floor and clears it, in schema and in live marks | `npm test`, `tools/floor.mjs` |
| **every prose garden plants** | all twelve clear 4,000 live ground marks and 150 standing, measured | `tools/floor.mjs` |
| **the endpoint degrades deterministically** | malformed prose, hostile strings, oversize input, a model that returns junk, a model that refuses, a model that times out — each returns reasons, never a stack trace, and the same input always returns the same reasons | `npm test` |
| **no key material in any client artifact** | `dist/` contains no key, no key-shaped string, no `process.env` reference to one, and no copy of the endpoint | `tools/nokeys.mjs`, wired into `npm run build` |

The last one deserves its sentence. It is not "we were careful"; it is a **grep over the
built bundle** that fails the build. A secret that leaks does so through a file someone
believed was server-side, and the only instrument that catches that belief being wrong is
one that reads the artifact that actually ships.

---

## 6.1 · What the gates say

Every number below was produced by the tool named beside it, on this machine, with nothing
else on the GPU ([LAWS §14](LAWS.md)).

| gate | result |
|---|---|
| `npm test` — schema, validator, floor, share codec, gardener, endpoint | **114/114** |
| `tools/identity.mjs --lane 3b` — the authored world, 24 frames + 2 sheets | **26/26 byte-identical** |
| `tools/verify.mjs --fixture authored` — §2's four determinism checks × 14 poses | **56/56** |
| `tools/gardens.mjs` — 12 prose gardens × (3 poses × 2 checks + blacks) | **84/84** |
| `tools/floor.mjs` — 12 prose gardens plant, in live marks | **12/12** |
| `tools/nokeys.mjs` — the shipped bundle, 921 kB, 5 patterns | **clean** |

The share format, measured (`tools/sharesize.mjs`): a typical garden is a **408-character
URL**; the worst case the format admits is **1,737**.

The floor, measured (`tools/floor.mjs`): every prose garden plants between **6,066 and
86,622** live ground marks, against a floor of 6,000 and a gate at 4,000. `minimal`, which
prose can no longer reach, plants **zero**.

---

## 6.2 · Answered live, 2026-08-06

Both of the questions §6.1's table could not reach have been run against the real model.
`node tools/record.mjs --live` (12 calls) and `node tools/smoke.mjs --live`, model
`claude-opus-5`, prompt `3b.1`, effort `medium`.

**The `fallbacks` beta is ACCEPTED.** Twelve of twelve calls went out with
`anthropic-beta: server-side-fallback-2026-07-01` and `fallbacks: "default"` alongside
`output_config.format`, and none returned a 400. The degradation in `callModel` never fired.
The combination this lane could not verify from a keyless machine works.

**The corpus is now `"live"`.** Every recording in `tests/gardener/recorded/` carries
`source: "live"` and the response body the model actually returned. Every gate was re-run
over them: `npm test` **114/114**, `tools/floor.mjs` **12/12**, `tools/gardens.mjs`
**84/84**.

**Cost, per garden, which is a world's whole lifetime cost.**

| | |
|---|---|
| prompt | ~5,540 tokens, of which **5,469 are cached** after the first call |
| answer | 267–542 tokens |
| **cost** | **$0.0122 per garden** · $12.20 per thousand |
| latency | median 6.9 s · slowest 10.8 s (the first call, which writes the cache) |

The frozen system prompt is what makes that number small: it is 98% of the input and it is
identical on every call, so it is a cache write once and a cache read forever after — $0.041
for the first garden of a session and $0.011 for every one after it.

---

## 7 · What this lane deliberately did not build

**Accounts. A database. Persistence of any kind.** A garden is a link. Losing the link is
losing the garden, and that is the intended trade: no account to make, nothing stored about
anyone, and no server that has to still exist in five years for a link to work.

**Rate limiting worth the name.** The endpoint carries token caps, a body-size limit, a
per-IP window and a concurrency guard — enough that a bored person cannot run up a bill by
holding down a key, and *not* enough to survive a determined one. Anything better needs
shared state, and shared state is a database. Named here so the next lane inherits a
decision rather than a surprise.

**Re-describing an existing garden.** There is no "edit this garden" path. A garden is the
answer to one sentence; a different sentence is a different garden and a different link.

**A second model, a second prompt, or a fallback gardener.** One frozen prompt, one model
string. When either changes, the corpus is re-recorded and the prompt version is bumped,
and the diff in the recorded fixtures is the record of what the change did.

---

# THE GARDENER, PHASE 4 — and now it is an editor

*Appended at the Phase 4 lane close. [`TENDING.md`](TENDING.md) is the design argument; this
is what changed under the seam `GARDENER.md` describes.*

## 8 · One endpoint, two shapes

```
  { prose }                    → a garden          (Phase 3B, unchanged)
  { prose, schema, seed }      → a revised garden  (Phase 4)
```

The branch is one line in `api/garden.ts`, and it differs in exactly two places — the user
turn and the response format. It does NOT differ in either of the two places that cost
money: **the system prompt is byte-identical**, so a tend reads the cache entry a grow wrote
(§6.2's $0.011 depends on that and `tests/gardener/mock.ts` now asserts it on every call),
and the answer is a patch rather than a document, so it is shorter.

Measured, thirteen tends, prompt `4.1`, model `claude-opus-5`, effort `medium`:

| | grow (13 gardens) | tend (13 revisions) |
|---|---|---|
| answer | 274–572 tokens | **27–420 tokens** |
| cost | $0.0172 / garden | **$0.0120 / revision** |

## 8.1 · The minimal-diff law is a construction

> **Fields the utterance does not address come back bit-identical.**

Not a behaviour of the model — a property of the shape of the answer. The gardener returns a
LIST OF CHANGES; `applyPatch` writes only what is named; there is no code path that could
touch anything else (`src/world/patch.ts`).

The shape took two live 400s to find, and both are recorded in DECISIONS because neither was
findable by reading. A partial mirror of the schema spends an optional parameter on every
group as well as every leaf (25, limit 24); a flat map of nineteen optional paths is under
the limit and still refused — *"Schema is too complex" · "Grammar compilation timed out"* —
because **an object with N optional keys is a grammar over every ordered subset of N keys.**
Optionality is the expense, not size. What ships has no optional fields at all.

## 8.2 · The floor now applies to a revision, and the seed is carried

Both were single lines and both would have been silent bugs:

- a revision goes through `validateSchema(candidate, current)` — **defaults are the garden you
  are standing in**, not the authored world, so a malformed revision degrades toward the
  world under your feet;
- a tend carries its `seed`, because Phase 4 gives every visit its own country (TENDING.md
  §1.1) and a link computed on `PROSE_SEED` would be the right garden in the wrong place.

## 8.3 · What §7's "this lane deliberately did not build" list now says

**"Re-describing an existing garden. There is no edit-this-garden path."** — built, and it is
the whole of Phase 4. A garden is still a link; what changed is that a sentence produces a
new link from the one you are holding rather than from nothing.

Everything else on that list stands: no accounts, no database, no persistence, no rate
limiting worth the name, one model and one frozen prompt.

---

# THE GARDENER, PRESENTATION LANE — the rails

*Appended at the presentation lane's close. Nothing about the prompt, the codec or the
answer changed. What changed is what the endpoint will agree to spend.*

## 9 · Three ceilings, and what each one is for

§7 said *"rate limiting worth the name"* was not built and named it so the next lane
inherited a decision rather than a surprise. This is that lane, and the decision it
inherited is unchanged in kind: **still no shared state, still no database.** What was added
is two more counters beside the one that was already there, because the three of them answer
three different questions and only one of them had an answer.

| ceiling | bounds | default | environment |
|---|---|---|---|
| per IP, per minute | a stuck key | 12 requests | — |
| per IP, per UTC day | an afternoon | 60 gardens | `GARDENER_DAILY_PER_VISITOR` |
| the whole deployment, per UTC day | **the bill** | 600 calls / 400k output tokens | `GARDENER_DAILY_CALLS`, `GARDENER_DAILY_OUTPUT_TOKENS` |

The breaker charges a **call at dispatch** and **output tokens off the model's own `usage`
block** — so an upstream that times out is still paid for, and a breaker an unhealthy
upstream could walk through does not exist. Whichever ceiling is reached first, the answer
is a 503 with a stable code (`daily-rest` for a visitor's own allowance, `resting` for the
deployment's), checked **before the body is read**: a declined request costs this deployment
one comparison.

A misspelt or negative budget variable resolves to the default, never to zero. A typo in an
environment variable must not close the gardener.

## 9.1 · What these are honestly worth

**An edge deployment runs many isolates and each keeps its own ledger.** The effective
ceiling is therefore some multiple of the number in the table — bounded by concurrency, not
by one — exactly as §7 said of the per-minute limiter. Nothing here is a guarantee and
nothing here should be read as one.

What it does buy is the thing that was actually at risk: a scraper, a runaway client or a
loop in somebody's script cannot spend an unbounded amount before anyone notices, and when
a ceiling is reached the visitor gets a sentence rather than a failed charge. A garden costs
one call, ever (§0), so the honest ceiling for real use is very far below any of these.

## 9.2 · The decline is in the world's voice

> **"The gardener is resting; your garden is still yours to walk and share."**

Both codes map to that one sentence in `src/bar.ts`. It is not a failure and it must not
sound like one: nothing is broken, nothing was lost, and the garden you are standing in is
completely unaffected — it renders from the fragment with no network at all. The only thing
that has stopped is growing a NEW one, and the sentence says what you can still do, because
a decline that leaves someone with nothing to do next reads as an error whatever its words.

## 9.3 · What is still not built

Everything else on §7's list stands, unchanged: no accounts, no database, no persistence,
one model, one frozen prompt. And the key is still server-side and still proved so by
`tools/nokeys.mjs` reading the shipped artifact on every build — the presentation lane added
four client modules under `src/export/**` and the gate is green on all of them.

---

# THE GARDENER, RANGE LANE — a reasonable sentence must always do something

*Appended at the range lane's close, prompt `4.4`. The evidence is
[BASELINE-V2 §23](BASELINE-V2.md); this is what changed under the seam.*

## 10 · The measurement that reframed the brief

§5 says the mock corpus cannot tell you whether the PROMPT works, and names `tools/smoke.mjs`
as the only thing that can. That was true and it was not enough: smoke asks whether a
description becomes a garden. It cannot ask the question a person standing in one asks.

[`tools/vocabulary.mjs`](tools/vocabulary.mjs) asks it. Thirty ordinary visitor sentences, said
to the entry garden through the real endpoint, classified on the engine-visible diff. The
number is the **do-nothing rate**: sentences after which nothing moved and nothing was said.

**13% → 0%.** And the before-column found something the brief had not:

> **A missing stop does not read as silence. It reads as a wrong answer quietly given.**

Every colour sentence in the before-column moved a field. The gardener chose `palette.register`
correctly, first try, unprompted, every time. The ones a visitor calls "it works" moved 67–79°
of anchor hue; the ones they call "it does nothing" moved 17–38°. Both reports were true at
once, and no instrument in this repository could see the difference until one measured paint
rather than fields.

That is the third term after LAWS §11's two, and it belongs beside them: *wired ≠ reachable by
prose*, *reachable ≠ in range*, and now **in range ≠ far enough to see**.

## 11 · Three answers, and there is no fourth

    1. DO IT.                                    → no note; the common case
    2. LAND ON THE NEAREST THING, AND SAY SO.    → "purple, in this garden's plum."
    3. THIS WORLD HAS NONE OF IT.                → "This garden has no wind."

Carried by a required `reach: { asked, landed }` on `PATCH_SCHEMA`. **Required with sentinels
rather than optional**, because §8.1 records two live 400s establishing that optionality is the
grammar expense here — an object with N optional keys is a grammar over every ordered subset of
N keys. `landed: "exact"` is the nothing-to-report value and it costs the grammar nothing.

It is on the PATCH only. A reach note is something you say to a person who asked for a change
and got a neighbour; on a GROW there is no neighbour, because there was no garden yet.

### 11.1 · Why the model does not write the sentence

It writes two things and neither is a claim about the world: the visitor's own word (`asked`),
and which field took the request (`landed`). The descriptive half comes from a voice table in
[`src/world/reach.ts`](src/world/reach.ts), next to the hues it describes — so the composed
sentence cannot claim a colour the world does not have.

And **the endpoint checks the choice against the real diff.** A note naming a field that did
not move is dropped rather than shown, because a false note is worse than no note. *Never
silent, never false* is two separate mechanisms; this is the second.

The backstop is the third: an empty diff with no sentence gets *"Nothing in this garden moved
for that."* It is deliberately a poor sentence. Every time it fires the prompt failed to
classify a request somebody made in good faith, and a backstop that read well is a backstop
nobody hurries to stop needing.

### 11.2 · What is still short, said plainly

One sentence in thirty — *"Add a pond."* — reaches the backstop. The prompt names a pond in its
own generosity list and the gardener did not take it, on two separate runs. The visitor gets a
sentence rather than silence, which is the guarantee this lane makes; they do not get a garden,
which is what it was aiming at.

## 12 · What §7's "did not build" list says now

Unchanged: no accounts, no database, no persistence, one model, one frozen prompt. The rails
stand as §9 describes them — note that a thirty-sentence measurement run needs
`GARDENER_DAILY_PER_VISITOR` raised, which is a statement about the ledger and not about the
gardener, and `tools/vocabulary.mjs` says so in its own header rather than raising anything
itself.
