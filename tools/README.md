# tools/ — the v2 verification harness

Reproducible screenshots, a four-way determinism gate, tone statistics, an adversarial
no-rim audit, contact sheets, and a frame-time profiler.

Unlike v1's harness, this one **modifies nothing and reaches into nothing**. Every
determinism control it needs is a method on `window.__garden`, which is ordinary engine
API rather than test scaffolding — see [LAWS §2](../LAWS.md). The consequence worth
stating: **if a capture is not bit-identical, that is an engine bug, not a harness bug.**

## Prerequisite

A dev server at `http://localhost:5173` (`npm run dev`). Override with `GARDEN_BASE_URL`.

Dev-deps: `playwright` (+ `npx playwright install chromium`) and `sharp`. Runs **headless**
on a real GPU — v2 is WebGPU-only, and a SwiftShader fallback would silently measure a
different renderer. The boot guard fails loudly if the GPU gate is showing.

Headless is a measured default, not a preference: it reports the same adapter as headed
(`apple` / `metal-3`) and renders the identity sweep byte-identically to it, so no capture
needs to open a window on the machine it runs on (2026-08-08, DECISIONS). `profile.mjs` is
the one exception and stays headed — its numbers are frame cost and retained heap, which
that evidence does not cover.

## The files

| file | what it does | run |
|---|---|---|
| `boot.mjs` | Shared launch / boot-guard / pose / step / capture plumbing over `window.__garden`. Every tool imports it. Owns the fixture list and the per-fixture manifest path. | *(library)* |
| `shots.json` | The authored world's fourteen shots. GENERATED — do not hand-edit. | *(data)* |
| `shots/<id>.json` | The other five fixtures' manifests. Also generated. | *(data)* |
| `makeshots.mjs` | Regenerates a manifest from the LIVE world: eye heights from `heightFor`, crest/valley by search, the under-canopy pose from `bestCanopySpot` AND the crown it aims into from `canopyOver`, the poles and the spawn from `__garden.resolved()`. | `node tools/makeshots.mjs [--fixture <id>] [--corpus]` |
| `reach.mjs` | **Does every schema field reach the picture?** Boots the authored world, boots it again with one field moved across its range, diffs. Exists because `mood.air` did not. | `node tools/reach.mjs [--dpr 2]` |
| `probe.mjs` | **Where the witness should wake in THIS garden.** Prints a spawn to paste into `src/world/fixtures.ts`. Searches the corridor's neighbourhood, not the world — see the file header for why. | `node tools/probe.mjs [--fixture <id>] [--corpus]` |
| `capture.mjs` | Screenshot one named shot, bit-identically. The reference capture. | `node tools/capture.mjs <shot> [--out f.png] [--fixture <id>]` |
| `shotset.mjs` | All fourteen in one browser pass. `--both` captures at BOTH ends of the long dusk (the 28-still deliverable). | `node tools/shotset.mjs [--both] [--fixture <id>] [--only a,b] [--reuse]` |
| `verify.mjs` | **The determinism gate.** Four independent checks × fourteen shots, per fixture. Non-zero exit if any byte moves. | `node tools/verify.mjs [--fixture <id>] [--only a,b] [--keep]` |
| `rimsweep.mjs` | **The no-rim audit.** Twelve adversarial poses chosen to FIND a world edge. Run at both endpoints. | `node tools/rimsweep.mjs [--fixture <id>] [--t 780]` |
| `imagediff.mjs` | Per-pixel gate between two captures; non-zero exit if any pixel moved. | `node tools/imagediff.mjs <a.png> <b.png> [--out diff.png]` |
| `levels.mjs` | Tone stats for one image — luma histogram, clip %, p1/p50/p99, region medians, saturation, mid-tone mass, bright-pole spread. | `node tools/levels.mjs <img> [--json]` |
| `levels-image.mjs` | The same over a directory, as a markdown table + aggregate. Decodes any format, so refs and renders share one yardstick. | `node tools/levels-image.mjs <dir> --label NAME` |
| `sheet.mjs` | Compose captures into one labelled contact sheet. **Per-fixture mode** resolves the paths from an id; `--corpus` builds all six, which is the deliverable. | `node tools/sheet.mjs --corpus [--label night]` |
| `profile.mjs` | Frame-time distribution at real DPR on a real GPU clock. **Walks by default.** Reports heap growth both GROSS and RETAINED (after a forced GC). | `node tools/profile.mjs [--shot grove-walk] [--frames 1800] [--fixture <id>] [--static] [--t 780] [--look ...]` |
| `ab.mjs` | **The look-dev A/B.** N variants × M poses × K times, one side-by-side sheet per pose with tone stats under each cell. | `node tools/ab.mjs --name softness --poses grove-walk --variants "facet:mark=facet,hybrid:mark=hybrid"` |
| `grain.mjs` | **The grain audit.** Differences a frame against the same frame with no grain; reports σ in output bytes at capture AND at viewing scale. | `node tools/grain.mjs [--shot kneel-marks] [--dpr 2]` |
| `easing.mjs` | **The dusk-curve judge.** A pose at every simulated minute, per-minute change reported as histogram distance. | `node tools/easing.mjs [--shot pole-wide] [--curves legacy,reanchored,perceptual]` |
| `crop.mjs` | A 1:1 window into a capture. Softness is a decision about pixels. | `node tools/crop.mjs <src> <out> <l> <t> <w> <h> [scale]` |
| `identity.mjs` | **Is the authored world still the authored world?** Renders the rim sweep into `shots/lanes/<lane>/` and diffs it to zero against the evidence recorded before the lane — never over it ([LAWS §13](../LAWS.md)). Classifies any difference as contention, structural or unclassified ([§14](../LAWS.md)). | `node tools/identity.mjs --lane 3b` |
| `gardens.mjs` | **The gate suite over the gardens prose made.** Twelve recorded gardens: cold-boot byte-identity, *the link renders the same world as the schema*, blacks placed, value structure reported. | `node tools/gardens.mjs [--only <id,id>]` |
| `floor.mjs` | **Where is the garden floor, and does prose stay above it?** `--measure` prints the live-mark table the floor's constants are set BY; with no flag it gates every prose garden on live marks. | `node tools/floor.mjs [--measure]` |
| `sharesize.mjs` | **How long is a garden's link?** The measurement the no-server architecture rests on. | `npm run sharesize` |
| `nokeys.mjs` | **Is there key material in what ships?** Greps `dist/` for keys, the key's env var, the upstream URL and the endpoint itself. Wired into `npm run build`. | `npm run gate:keys` |
| `record.mjs` | **Capture the mock corpus from the live gardener.** The only tool that needs a key. Refuses without `--live` AND `ANTHROPIC_API_KEY`. Never a gate, never in CI. | `ANTHROPIC_API_KEY=… node tools/record.mjs --live` |
| `smoke.mjs` | **Does the live gardener actually work?** Three prompts through the real endpoint. The only instrument that can say whether the PROMPT teaches — everything else says the machinery around it does. | `node tools/smoke.mjs --live` |
| `swatch.mjs` | **The paint-proofing harness (look-dev only).** Five painterly levers behind `?paint=`, every one defaulting to OFF, auditioned on the `?stage=swatch` test card. Derives its own four poses, builds one sheet per lever plus a combination sheet, and asserts swatch determinism. Nothing it touches can ship — see [DECISIONS](../DECISIONS.md#paint-proofing--five-levers-auditioned-none-adopted). | `node tools/swatch.mjs --all` · `--lever ramp` · `--verify` · `--urls` |
| `shots/swatch.json` | The swatch stage's four derived poses. GENERATED, and NOT part of the six-fixture corpus. | *(data)* |

### The paint switchboard

`?paint=` is a second look-dev namespace beside `?mark=` / `?grass=` / `?crown=`, and it is
governed by the same law from the other end: those knobs keep a decision already TAKEN
reproducible, these keep five decisions NOT YET TAKEN lookable-at. Five levers — `ramp`,
`pigment`, `edges`, `stroke`, `air` — three stops each (`subtle` / `mid` / `strong`), all
defaulting to `off`.

**`off` is not a lever at zero — it is no shader node emitted at all**, gated in JavaScript at
graph-build time, so the compiled shader with no `?paint=` is the shader that compiled before
the lane existed (LAWS §16). `node tools/identity.mjs --lane paint` is the assertion.

```sh
node tools/swatch.mjs --makeshots                # derive the four poses from the live stage
node tools/swatch.mjs --all                      # five lever sheets + the combination sheet
node tools/swatch.mjs --lever stroke             # one lever, 4 poses × OFF + 3 stops
node tools/swatch.mjs --paint ramp:mid --shots crown-fill   # SCOPED, mid-lane
node tools/swatch.mjs --verify                   # swatch determinism, two cold boots, tolerance 0
node tools/swatch.mjs --urls                     # every setting as a live-walk URL

# price the strongest combo — interleave and repeat, or it is not evidence (LAWS §7)
node tools/profile.mjs --stage swatch --shot swatch-wide --paint ramp:strong,pigment:strong,edges:strong,stroke:strong,air:strong
```

Every sheet cell is captioned with the canonical flag string the ENGINE reported, and
`shots/swatch/README.md` turns each one back into a URL — stills first, feet second.

`imagediff.mjs`, `levels.mjs`, `levels-image.mjs` and `sheet.mjs` are ported from v1
unchanged — they operate on PNG bytes and had no engine coupling to break. That is also
what makes the SIGNATURES comparison in [`BASELINE-V2.md`](../BASELINE-V2.md) legitimate:
the v1 baseline, the reference paintings and both endpoints of the v2 garden are measured
by the identical code.

## The prose corpus (Phase 3B)

Twelve prompts in `tests/gardener/corpus.ts`, with their recorded answers in
`tests/gardener/recorded/`. `gardens.mjs` and `floor.mjs` both read them and both derive the
schema through the real boundary — validate, then floor — so what the gates see is the world
somebody would actually be handed.

The recordings are currently `"authored"` rather than `"live"`: this lane was built without a
key. That bounds what they are evidence about, and `tests/gardener.test.ts` says so in a test
name. `record.mjs --live` closes it.

## The corpus (Phase 3A)

Six canonical garden descriptions live in [`src/world/fixtures.ts`](../src/world/fixtures.ts):
`authored`, `sparse-meadow`, `dense-wooded`, `bloom-heavy`, `minimal`, `maximal`. Every tool
here takes `--fixture <id>` and **defaults to `authored`**, so every invocation that predates
this lane boots and measures exactly the world it did before — the same discipline
[LAWS §11](../LAWS.md) already applies to the look-dev knobs, one level up.

`authored` keeps the paths the documents link to (`shots/dusk`, `shots/dusk-sheet.png`,
`tools/shots.json`); the other five nest under their own id (`shots/maximal/dusk`,
`tools/shots/maximal.json`).

**The boot guard verifies the fixture it got.** `bootWorld` compares
`__garden.info().garden.fixture` against what was asked for and throws on a mismatch. That
check exists because of `profile.mjs` silently dropping `--look` for a whole phase: a knob a
tool does not read does not fail, it *agrees with you*, and a fixture the harness asked for
and did not get would render perfectly while measuring a different garden.

## Typical loops

Painterly-depth auditions (2026-09-06): `ab.mjs` now honours `--lane` / `--out`, rejects
unknown flags before boot, accepts `--fixture <id>`, and expands `--poses all` from that
fixture's manifest. `rimsweep.mjs` accepts `--look` and rejects unknown flags too. The
shared boot guard verifies `crownGrouping` and `depthSeparation` against the engine's
reported look. Both experiments default off; see [the local review](../PAINTERLY-DEPTH.md).

```sh
node tools/ab.mjs --lane painterly-followup --name authored --fixture authored \
  --poses grove-walk,under-canopy,ground-detail,pole-wide --t 0,240,480 \
  --variants 'baseline:,crowns:crownGrouping=branch,depth:depthSeparation=near'
```

Re-shoot and re-sheet the whole deliverable (28 stills, both endpoints):

```bash
node tools/makeshots.mjs                 # only after the terrain/spawn/groves move
node tools/shotset.mjs --both
node tools/sheet.mjs --dir shots/dusk  --out shots/dusk-sheet.png  --cols 2 --cell 640
node tools/sheet.mjs --dir shots/night --out shots/night-sheet.png --cols 2 --cell 640
node tools/levels-image.mjs shots/dusk  --label dusk
node tools/levels-image.mjs shots/night --label night
```

The whole corpus — six gardens, 168 stills, twelve sheets:

```bash
node tools/probe.mjs --corpus            # only if a fixture's schema moved
node tools/makeshots.mjs --corpus        # one derived manifest per fixture
node tools/reach.mjs                      # every schema field must move the picture
for f in authored sparse-meadow dense-wooded bloom-heavy minimal maximal; do
  node tools/shotset.mjs --both --fixture $f
  node tools/verify.mjs --fixture $f     # determinism is a LAW: every fixture, no exceptions
done
node tools/sheet.mjs --corpus --label dusk
node tools/sheet.mjs --corpus --label night
```

Gate a render change:

```bash
node tools/capture.mjs pole-wide --out /tmp/after.png
node tools/imagediff.mjs shots/dusk/pole-wide.png /tmp/after.png --out /tmp/diff.png
```

Prove determinism still holds after touching the engine:

```bash
node tools/verify.mjs
```

## The look-dev switch

`ab.mjs`, `grain.mjs`, `easing.mjs`, `capture.mjs` and `profile.mjs` all work by passing a
`--look` query fragment through `boot.mjs` into [`src/lookdev.ts`](../src/lookdev.ts):
`mark=facet`, `post=0`, `ease=legacy`, `cosmic=0`, `grain=0`, `bloom=0.7`, and — the form
knobs — `crown=phase2|phase25`, `trees=uniform`, `grass=phase25|fine`, `grand=0`,
`trunk=straight`.

**`profile.mjs` did not read `--look` until Phase 2.6**, while this file said it did. It
silently profiled the shipped build and reported a plausible number, so pricing a look-dev
decision returned the same answer whatever was asked. It now prints the look on any run that
is not the shipped one, which is the check that would have caught it (LAWS §11).

**Every knob defaults to the shipped value**, which is [LAWS §11](../LAWS.md) and is what
makes the rest of this directory trustworthy: `?harness=1&dpr=2` — the string `verify.mjs`,
`rimsweep.mjs` and `profile.mjs` all use — boots the world that ships. A gate that measured
a flag someone left on is not a gate.

```bash
# The four Phase 2.6 decisions, re-run from scratch:
node tools/ab.mjs --name grass --poses kneel-marks,ground-detail,grove-walk \
  --variants "phase25:grass=phase25,fine:grass=fine,blade:"
node tools/ab.mjs --name dab-size --poses grove-walk,under-canopy,pole-wide \
  --variants "phase25:crown=phase25,phase26:"
node tools/ab.mjs --name trunk-curvature --poses grove-walk,under-canopy \
  --variants "straight:trunk=straight,bowed:"
node tools/ab.mjs --name hierarchy --poses grove-walk,pole-wide \
  --variants "uniform:trees=uniform&grand=0,graded:"

# ...then look at them at 1:1, which is where three of the four were actually decided:
node tools/crop.mjs shots/ab/grass/blade/kneel-marks@t0.png /tmp/blade.png 700 500 900 600

# The Phase 2.5 softness decision, re-run from scratch:
node tools/ab.mjs --name softness --poses grove-walk,kneel-marks,under-canopy,pole-wide \
  --variants "facet:mark=facet,soft:mark=soft,sprite:mark=sprite,hybrid:mark=hybrid"

# Before and after, faithfully — `crown=phase2` is the one softness decision that was
# geometry rather than rendering, so it needs its own knob or "before" is a memory:
node tools/ab.mjs --name before-after --t 0,780 --poses pole-wide,grove-walk,kneel-marks \
  --variants "phase2:mark=facet&post=0&cosmic=0&grain=0&ease=legacy&crown=phase2,phase25:"
```

## Seven things that are easy to get wrong

**The profiler walks, and it walks through the grove.** A frozen pose never triggers a
ground re-centre or a mark re-tile — the most expensive things the engine does — so a
static profile measures a lie. `--static` exists only to price the difference, and
`grove-walk` is the route because it is the densest content the engine carries.

**`shots.json` is generated.** Hand-editing it is how a shot list stops testing what it
claims: the under-canopy pose comes from `bestCanopySpot`, so if the grove field moves the
shot follows it instead of quietly rendering empty sky. Edit `makeshots.mjs` and re-run.
Phase 2.6 found the sharper version of this: the pose was derived and its TARGET was not, so
once a 13 m crown existed the shot aimed at the sky beside the vault and went on rendering
perfectly while testing nothing. Both ends of a pose have to be derived.

**rAF deltas are vsync-bound.** On a 120 Hz display the floor is 8.3 ms, which is not the
cost of anything. `__garden.cpuMs()` reports the real engine cost per frame, and the
profiler prints both.

**A contact sheet is not a softness test.** A 2560-wide capture shrunk into a sheet cell has
already thrown away the edges the decision is about — `facet` and `hybrid` are nearly
indistinguishable at sheet scale and unmistakable at 1:1. `crop.mjs` exists for that, and
the Phase 2.5 softness decision was taken on crops, not on sheets. So were all four of Phase
2.6's: `trunk=straight` and `trunk=bowed` are nearly one picture at sheet scale, and the
trunk bow's segment count is a decision that exists only at 1:1.

**A schema field that resolves is not a schema field that reaches.** `mood.air` computed
correctly, reported correctly through `__garden.resolved()`, was asserted by a unit test, and
was read by nothing — so six gardens rendered at one extinction and a no-rim sweep described
itself as thick air it did not have. `reach.mjs` asks the only question that cannot be
accidentally satisfied: does changing the field change the picture. Run it after adding one.

**The determinism gate needs the machine to itself.** Run alongside a CPU-heavy image job it
reported two failures at **8 pixels, maxΔ 1** and 13 pixels; alone, the same two fixtures
passed 56/56 twice each. An engine bug does not look like that — both real ones this gate has
caught were structural, because history changes what is DRAWN. Do not share the GPU with a
verify run, and read the pixel count before believing an exit code.

**A frame-cost comparison needs both configurations interleaved and repeated.** The metric is
vsync-bound and, on a variable-refresh display, BISTABLE: 8.3 ms when the GPU makes the
deadline and 33.3 ms when it misses. A transient machine state therefore looks exactly like a
regression, and Phase 2.6 spent an afternoon bisecting one. Run A, B, A, B, A, B — never A
then B (LAWS §7).

## Determinism in one paragraph

The world reads no clock: `tick(dt)` is the definition of time, and `requestAnimationFrame`
is merely its default driver. `?harness=1` boots the engine **paused with the driver
detached**, so zero frames render before a pose is set; `__garden.step(n)` then runs
exactly n ticks of exactly 1/60 s each. The world *does* move now — but every time-varying
value is `f(t)` for one scalar `t`, never `f(path)`, so pinning `t` with
`__garden.setTime()` pins the picture. `verify.mjs` asserts this four ways — across
process, across path, across step count at a pinned `t`, and across time itself (the same
`t` reproduces, a different `t` differs): **56/56 at tolerance 0**.

Phase 2.5 put that to work. The drifting motes are the first thing in this world with
motion of its own, and their position is closed-form in `t` precisely so that check C
(12 steps = 60 steps at a pinned `t`) still passes. An integrated velocity would have
failed it, and would have looked completely correct in the running world.

If a capture is not bit-identical, that is an engine bug. It has been twice, and both times
the bug was invisible from JavaScript — see [`../DECISIONS.md`](../DECISIONS.md).

## Painted garden integration

`painted-garden.mjs` reviews the shipped painted garden, with no preview flag. It supports fixture,
shot and time scoping, optional rim views, and `--entrance` to add entry/blossom close views. It checks the renderer and shipped-look status and writes
to a fresh guarded destination. `painted-check.mjs` checks walk-only pause, tending,
shared revisions and all four export producers through the original UI/engine. Its chat
reply is stubbed with valid colour, blossom-amount and removal revisions; no paid model call is made.
It also isolates the grass shader clock, rewinds CPU petals, and checks entrance planting
across two named seeds and a real fresh visit. Both tools run headlessly
and assert the hardware adapter. See [the integration report](../PAINTED-GARDEN.md).

```sh
# Mid-lane: only the affected views.
node --import ./tests/resolve-ts.mjs tools/painted-garden.mjs --out shots/lanes/painted-garden/<fresh> --only pole-wide,under-canopy,grove-walk --times 0
# Interaction and producer checks, including actual SVG/PNG/WebM files.
node --import ./tests/resolve-ts.mjs tools/painted-check.mjs --out shots/lanes/painted-garden/<fresh-check>
# Lane end only: all six gardens, named and rim views, both ends of the current dusk.
node --import ./tests/resolve-ts.mjs tools/painted-garden.mjs --out shots/lanes/painted-garden/<fresh-full> --fixtures authored,sparse-meadow,dense-wooded,bloom-heavy,minimal,maximal --times 0,480 --rims
```

Existing output names and unknown flags are refused. The full determinism gate remains
red in sparse-meadow; these integration tools do not replace `verify.mjs` or declare an epoch.
