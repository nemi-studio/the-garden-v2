# the garden — v2

**REAL LIGHT, UNREAL GARDEN.** Physically-grounded behaviour (atmosphere, distance, light
on slopes); authored, mark-based substance. The realism lives in the physics, never in the
materials.

**Phase 2 is done: the garden arrives.** Marks, three species, groves that close overhead,
three light poles, and a thirteen-minute drift from dusk to deep night that is a pure
function of virtual time. Built on Phase 1's empty world, whose founding assumptions —
bit-identity, no rim, no history, one sRGB transform, the frame budget — all still hold.

**Phase 2.5 is done: the look pass.** The marks are dabs now, not solids — spherical
normals, wrapped diffuse, no specular, and a feathered silhouette delivered by
alpha-to-coverage rather than by transparency. The cosmic register came down out of the sky
into the near field, and the film grain, which measured **0.91 sRGB bytes** at viewing scale
and was therefore invisible, now measures 2.2.

**Phase 2.6 is done: refinement.** One diagnosis under four symptoms — *too large, too
straight*. The trunks curve now, carrying v1's belly-bow into the vertex stage of a single
instanced draw. The crown dabs are smaller and there are 2.3× as many of them, and their
count is no longer drawn at all — it is solved for from a coverage target. The trees are no
longer all the same tree: a skewed height distribution with a tail, and every other
dimension scaled by it. There is **one grand tree**, 26 m with a seven-lobed crown, standing
just off the sightline you walk toward the pole — the first thing in this garden you walk
*under* rather than *toward*. And the ground layer, which the walk called *fragments of
glass, not grass*, is grass: three-sided blades that taper from the root, curve where they
lean, dissolve at the tip and sit in their own contact shadow.

**Phase 3A is done: the schema.** The world is no longer a file of constants — it is a
**description**. [`SCHEMA.md`](SCHEMA.md) is the contract a language model will fill from
prose: eighteen fields a gardener could speak, none of which can reach a charter law. A
validator stands between the two as the trust boundary, and six canonical gardens — including
the world we already shipped, described — are the standing corpus. There is no LLM in this
lane by design; fixtures stand in for the gardener, and the seam is built before the thing
that will use it.

**Phase 3B is done: the gardener.** You describe a garden in a sentence and walk into it.
One model call fills the schema; the answer is encoded into the URL fragment and the network
is never needed again — **a garden is a link**, 408 characters for a typical one, and
opening one calls no server at all. The only server surface in the project is that one
prose→schema endpoint, which holds the key and validates whatever comes back through Phase
3A's boundary, because a language model is an untrusted schema author like any other. A
second stage, the **garden floor**, is new: prose can ask for a bare place and cannot reach
an unplanted one. And the twelve-prompt mock corpus means the whole seam is exercised —
endpoint, validator, floor, codec, determinism, charter grades — without a network.

```bash
npm install
npx playwright install chromium   # for the harness only
npm test                          # 114 checks, no browser and no network
npm run dev                       # → http://localhost:5173

# to grow a garden from prose you need a key; without one the field says so
ANTHROPIC_API_KEY=… npm run dev
```

Open `/` and you are in a garden — your own country, from the first frame. Say something to
the bar at the bottom and it changes around you. Or open a link somebody sent you — `/#g=…`
needs no key, no server and no account, and renders the same world on every machine: the same
marks in the same places, bit for bit within a deployed build and visually identical across
builds (GARDENER.md §0, LAWS §16).

Try another garden: `?fixture=maximal`, `?fixture=minimal`, `?fixture=sparse-meadow`,
`?fixture=dense-wooded`, `?fixture=bloom-heavy` (or `?dev=1` for the switcher). Or another
world under the same garden: `?seed=somewhere-else`. Every one of them defaults to the
shipped one, and `?harness=1&dpr=2` — the string every gate has used since Phase 1 — still
boots exactly what it booted before.

WASD to walk · click to look around · Shift for a gentle sprint · `O` for the debug orbit
camera. Entry is always dusk; stay about thirteen minutes and it will be deep night. It
never brightens, and reloading starts the evening over. Watch the motes: they are the only
thing in the world that moves on its own, and even they move as a function of the clock
rather than of the frame.

**WebGPU only.** There is no WebGL2 fallback by design; without WebGPU the world shows a
plain message instead of a degraded picture.

## The documents

| | |
|---|---|
| [`LOOK.md`](LOOK.md) | **The charter.** Six principles extracted from the reference corpus, with measured signatures. What the picture must be. |
| [`SCHEMA.md`](SCHEMA.md) | **The contract.** What a garden description may ask for, what it may not, and why seven drafted fields were cut. The design note for Phase 3A. |
| [`GARDENER.md`](GARDENER.md) | **Prose to world.** The design note for Phase 3B: why viewing a garden needs no server, the share format with its measurements, the prompt as a frozen artifact, the garden floor and the two measurements that were wrong before it. |
| [`SIGNATURES.md`](SIGNATURES.md) | The five references, measured — the histogram gap v2 is aimed at. |
| [`LAWS.md`](LAWS.md) | **The constitution.** Twelve invariants that make the charter checkable. Break one and a guarantee elsewhere goes silently false. |
| [`DECISIONS.md`](DECISIONS.md) | Every non-obvious choice, with the reasoning — the six iterations the first-person mark read took, the two bugs the determinism gate caught, the four softness directions and why three of them lost, and the grain audit. |
| [`BASELINE-V2.md`](BASELINE-V2.md) | **What the harness says.** Determinism, value structure at both ends of the dusk vs refs vs v1, the no-rim audit, the instance and draw budget, and the named gaps — now over six gardens rather than one. Every earlier phase kept in full as an appendix. |
| [`tools/README.md`](tools/README.md) | The verification harness. |

## Deploying — push to `main`

The painted garden is the sole production experience from the 2026-09-07 release.
No `vision` parameter is needed. Old prototype URLs redirect to `/`; prototype sources
remain local development studies. See [the release record](RELEASE-NOTES.md).

**`main` is production.** A push to it builds on Vercel and, if the build succeeds, replaces
what `garden.nemi.studio` serves. There is no separate release step and nothing to remember.

The build command is `npm run build`, which is `tsc --noEmit && vite build && node
tools/nokeys.mjs` — so **a type error or a leaked key fails the deploy rather than shipping
it.** `tools/nokeys.mjs` greps the built artifact for key material and for either server
surface's canary strings, and a non-zero exit there stops the deploy with production
untouched. What it cannot see is anything that only exists in a working tree: the build runs
from the commit, so an uncommitted fix is not a deployed fix.

Two server surfaces come with it, both on the default Node runtime:

| | |
|---|---|
| `/api/garden` | the gardener. Holds `ANTHROPIC_API_KEY`. |
| `/api/link` | short links. Holds the Upstash store credentials. |

Their environment variables live on the Vercel project, never in the repository — see
[`.env.example`](.env.example) for the names and for which of them are optional.

### The commit author has to be a real GitHub identity

A push only deploys if the commit's **author email belongs to a GitHub account with access to
the repository.** Vercel resolves the author before it builds, and a commit written under an
address that matches no account is refused with nothing built — which reads, unhelpfully, like
the integration is broken rather than like the commit is unsigned for.

So `user.email` is set per-repository rather than inherited:

```sh
git config user.email hello@nemi.studio    # must be verified on the GitHub account
git config user.name  nemi-studio
```

It is worth checking with `git log -1 --format='%an <%ae>'` before wondering why a push went
nowhere. Existing history is left alone — the rule applies to the commit being deployed, not
to its ancestors.

**`vercel --prod` still works** and is deliberately left enabled, as the way back when Git or
the integration is down. It uploads a working tree rather than a commit, which is exactly why
it is the exception and not the habit: a deploy nobody can `git log` is a deploy nobody can
roll back to.

## Where things are

```
api/
  garden.ts              THE ONE SERVER SURFACE — prose → schema. Holds the key.
src/
  main.ts                boot: name the world → GPU gate → engine → debug API → driver
  entry.ts               the entry experience: a field, a considering moment, a garden
  gardener/
    gardenerPrompt.ts    THE PROMPT — frozen, versioned, and importing nothing
  lookdev.ts             the A/B switch — every knob defaults to shipped (LAWS §11)
  engine.ts              tick(dt) · render() · step(n) · the rAF driver
  debug.ts               window.__garden — the harness's only door in
  engine/
    rng.ts               rngFor + latticeHash — the seeded core (LAWS §1, §3)
    clock.ts             the virtual clock (LAWS §2)
    gpu.ts               the WebGPU gate
    noise.ts             ONE value-noise implementation, with its analytic gradient
  world/
    schema.ts            THE CONTRACT — the garden description and its authored tables
    validation.ts        the trust boundary: parse, clamp, reject with reasons
    floor.ts             the second stage, prose only: a garden always has something growing
    share.ts             a garden as a link — the URL-fragment codec (LAWS §1, deterministic)
    garden.ts            worldFor(schema, seed) — the resolution every system reads
    fixtures.ts          the six canonical gardens + the dev switcher
    config.ts            every number the look depends on
    palette.ts           authored in sRGB, lives in linear (LAWS §5) + the anchor clamp (§9)
    time.ts              the long dusk: one scalar, everything derived (LAWS §8)
    terrain.ts           heightFor(x,z) — THE height function (LAWS §4) + the polar mesh
    field.ts             densityAt / bloomBiasAt / groveAt — where the land is what
    atmosphere.ts        skyColor / haze — one function, so the horizon cannot be a line
    sky.ts               the sky as a volume riding the camera
    substance.ts         ONE particulate system: sky, ground, and drifting motes
    marks.ts             THE MARK — one instanced primitive, everything that grows,
                         and (2.6) the vertex-stage bow that bends trunks and blades
    flora.ts             ground marks, three species, groves, canopy dust, the lit few,
                         and THE GRAND TREE — the one authored landmark in this layer
    poles.ts             one destination, two rumours, and the lights they cast
    world.ts             the assembly
  view/rig.ts            the witness: first person, debug orbit, and posed
  render/
    grade.ts           the post stack + the ONE output transform (§5, §6, §10)
    marklight.ts       the mark's own BRDF: wrapped diffuse, no specular
tests/                   the schema, the validator, the floor, the codec, the prompt and
                         the endpoint, at property-test volume (no browser, no network)
  gardener/              twelve canonical prompts + their recorded answers + the mock fetch
tools/                   the verification harness — every tool takes --fixture
shots/                   dusk/ and night/ (14 poses each) + contact sheets + rim audits
  <fixture>/             the other five gardens, same shape
  ab/                    the look-dev A/Bs: softness, post, easing, grass, dab size,
                         trunk curvature, hierarchy, before/after
    crops/               the 1:1 crops the decisions were actually taken on
```

## Phase 3B, in a few numbers

| | |
|---|---|
| a typical garden as a URL | **408 characters** — worst case the format admits, 1,737 |
| the eighteen leaves, bit-packed | **11 bytes** |
| model calls per garden, ever | **one** |
| the authored world vs the evidence recorded before this lane | **26/26 byte-identical** |
| determinism over the twelve prose gardens | **84/84** |
| prose gardens that plant a garden | **12/12** — 6,066 to 86,622 live ground marks |
| `minimal`, which prose can no longer reach | **0 live marks** |
| key material in the 921 kB shipped bundle | **none**, asserted on every build |
| runtime dependencies | **still one** |

## The state of it, in a few numbers

| | v1 baseline | v2 skeleton | 2.0 dusk | 2.5 dusk | **2.6 — dusk** | **— night** | v2 references |
|---|---|---|---|---|---|---|---|
| mid-tone mass | 2.1% | 41.2% | 34.3% | 35.4% | **34.9%** | **14.9%** | 44.8% (ref 05: 16.0) |
| bright-pole spread (`pole-wide`) | 42 | 163 | 168 | 179 | **178** | **198** | 149 (ref 05: 190) |
| p50 luma | 21 | 58 | 52 | 55 | **54** | **36** | 77 (ref 05: 18) |
| blacks clipped | 0.01% | 0.00% | 0.00% | 0.00% | **0.00%** | **0.00%** | 0.79% |
| marks drawn | — | — | 110k | 153.5k | **388k** | — | — |
| grain, σ at viewing scale | — | — | 0.91 bytes | 2.2 bytes | **2.2 bytes** | — | — |

Phase 3A changed none of those — the authored garden is byte-identical — and added five more
worlds beside it. Phase 3B changed none of them either, and re-proved it under the
append-only evidence protocol ([LAWS §13](LAWS.md)): the authored world's 24 adversarial
frames and both contact sheets diff to zero against evidence this lane rendered *beside*
rather than *over*. Across the whole corpus, at dusk:

| fixture | mid-tone | spread (`pole-wide`) | p50 | blacks clipped |
|---|---|---|---|---|
| **authored** | 34.9% | 178 | 54 | **0.00%** |
| sparse-meadow | 34.1% | 180 | 55 | **0.00%** |
| dense-wooded | 35.8% | 180 | 55 | **0.00%** |
| bloom-heavy | 37.6% | 177 | 56 | **0.00%** |
| minimal | 32.5% | 181 | 51 | **0.00%** |
| maximal | 36.5% | 177 | 55 | **0.00%** |

Six gardens, 168 stills, and not one of them clips black. At night every fixture's `pole-wide`
reaches a spread of 196–199 — the [ref-05 conditional](LOOK.md) met by a garden whose entire
content is bare ground and one light, as well as by the fullest one the schema can describe.

Determinism: **336/336** — six gardens × 56 checks, bit-identical across process, path and
step count at a pinned time, reproducible at both ends of the dusk, and visibly different
between them. A world description does not get to buy its way out of byte-identity.

The authored fixture is **byte-identical** to the pre-schema build: 24 full-resolution
rim-sweep frames and both contact sheets diff to zero against files written before
`schema.ts` existed. The schema can describe what we already shipped.

Frame cost: **p95 9.0 ms** at DPR 2 walking through the densest grove at the worst moment of
the drift, with the post stack on — 3,315,500 triangles, 388,000 marks, 12 draw calls, CPU
p95 1.6 ms, 0–2 frames over 16.7 ms in 1,800. That is 2.5× Phase 2.5's geometry for +0.7 ms
of CPU. The frame figure is a pass and **not** a margin — see [`LAWS §7`](LAWS.md) for why
this metric cannot report one.

Heap: gross growth +2.1 to +9.9 MB across a run; **retained growth +0.4 MB, in all nine runs.**
Phase 2.6's "the heap grows ~10 MB" is a garbage rate, not a leak — the instrument that can
tell the difference is new in this lane.

No world edge in any of the 168 stills or in the 24 adversarial poses swept over the fullest
garden the schema can describe.

The night row is meant to sit where reference 05 sits, and does. Full detail — including
what this does *not* close — in [`BASELINE-V2.md`](BASELINE-V2.md).
