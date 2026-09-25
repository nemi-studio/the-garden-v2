# DECISIONS — the v2 build

## EXPORT REWORK — the export is the image (2026-08-13)

Calvin's pre-launch review. One rule across all three prints, and it retired a document this
project liked: every export left on a SHEET — the sentence set large at the top, a colophon in
small mono at the bottom, margins of paper around the picture. It was a good document and it
is the wrong object. **Furniture baked into a picture is furniture nobody can take off**, and
what a person wants out of this is the picture.

`sheet.ts`'s layout is deleted rather than left unreferenced — `sheetFor`, `drawFurniture` and
the wrapping that fed them. A layout nothing draws is a layout that is wrong the first time
anybody reads it again. What survives is the two sentences a print can carry and the filename.

### The timestamp bar, and the one property that makes it free

Off by default, all three prints. On: a black bar in JetBrains Mono **appended beneath the
frame, never over it**. That distinction is the whole of it — an overlay costs pixels of the
picture and cannot be removed afterwards; a bar below costs nothing you wanted and crops off
in one gesture.

Measured: the still is 6400×4000 without it and 6400×4166 with it, and the **frame's bytes
are identical** across the pair. So the checkbox is a free choice rather than two different
pictures.

**The bar is monospace for two reasons and the second one earned its keep.** The first is that
it is the instrument voice. The second is that a monospace line's width is a multiplication —
so `stampFor` fits the line with arithmetic and no `TextMetrics`, which is why it is testable
without a browser and why it fits identically on a canvas still and an SVG field. The first
version had no fit at all and ran its line off the right edge of a 2,400-unit print; that is
now `tests/export.test.ts`'s longest test.

### The field leaves as SVG, at full fidelity — the numbers say it is workable

It was a PNG, which is a picture of a halftone rather than a halftone. The dots are the only
thing in the print and they are circles with known centres and radii; nothing here ever
needed rasterising.

Measured on the shipped garden at 1600×1000, dpr 2:

| ruling | dots | objects | file |
|---|---|---|---|
| fine (pitch 4) | 261,435 | 261,438 | **11.10 MB** |
| medium (pitch 6) | 116,290 | 116,293 | **4.94 MB** |
| coarse (pitch 10) | 42,175 | 42,178 | **1.79 MB** |

**Nothing is degraded to get there.** One `<circle>` per dot, because "edit it as vectors"
means the dots are objects — selectable one at a time. Every cheaper encoding gives that up: a
single `<path>` of arcs is one object with a hundred thousand subpaths, `<use>` against a unit
circle halves the bytes and puts every dot behind a symbol reference, a `<pattern>` is not a
drawing of this garden at all. Coordinates are rounded to two decimals — a hundredth of a
print pixel, below any plotter or eye, and worth about a fifth of the file.

The honest caveat is that **fine is large**: a quarter-million objects is past where Illustrator
stays comfortable, though well inside what it will open. Medium is the one to reach for, and
after the ruling change below it is what fine used to be.

### The rulings moved down one step

They were `6 / 10 / 16`, and Calvin's reading was that only the finest held detail. Fair: a
16-unit cell is 150 dots across the whole picture. The instruction fixes the middle exactly —
**the medium is today's finest** — so `4 / 6 / 10`. The new fine is 600 dots across, which is
where the near grass starts to resolve as grass; the new coarse is the old medium.

### The plate keeps its scale bar and loses its label

"The graphic and nothing else" would take the `1 m` off, and a measured orthographic study
with no scale on it has stopped being measured — the whole reason it is not a photograph is
that two trees of the same height are the same height on the sheet. So the bar with its serifs
stays (it is a graphic, and it is the one every measured drawing carries) and the words come
off. What it is worth goes into `<desc>` alongside the colophon and the study line: metadata
an editor and a screen reader can both read, and no ink.

### The instrument, and a guard that only knew about PNGs

`tools/prints.mjs` pulls every print from a real page, writes it, and asserts the rule:
**no `<text>` in a print that should carry none, and exactly one line in the bar.** The export
path had no instrument at all before this — the only way anyone had looked at an export was to
press the button and open the file.

Writing the first non-raster into a lane found a latent bug in the write-guard:
`destination()` tested `root.endsWith('.png')` to decide whether it had been handed a file or a
directory, so a `.svg` destination was created AS a directory and the write failed `EISDIR`.
The distinction was never about PNGs; it is `extname(root) === ''`.

---

## VIDEO — SCOPED, NOT BUILT (2026-08-13)

Calvin asked for the shape before the build. This is the report; nothing below is implemented.

### The capture path is already here, and it is the gate suite's

Nothing needs inventing. `?harness=1` boots paused with the rAF driver detached, and
`window.__garden` already exposes every door a recorder needs: `setPose`, `setInput` (the
synthetic-movement door the profiler drives), `setTime`, `step(n)` at a fixed 1/60 s, and
`capture()` which awaits GPU completion before reading the canvas.

So a video is **the existing `capture.mjs` loop with a camera path instead of a pose**, and it
inherits the property that matters: it is offline and deterministic, not a screen recording.
The frame rate is decided by how many `step`s are between captures, never by how fast the
machine is, so the same command produces the same film on any machine — and a 33 ms frame at
1080p costs 140 ms to render without dropping one.

`ffmpeg` is **not on this machine and is not a dependency this project has** (GARDENER §0.2
holds runtime deps to `three`). The frames land as PNGs and the encode is a separate step; my
recommendation is that the tool writes the frames and prints the exact `ffmpeg` command rather
than shelling out to something that may not exist.

### What it costs, measured

Real numbers from this machine, walking forward, `capture()` per frame:

| | ms/frame | mean PNG | 20 s at 30 fps |
|---|---|---|---|
| 1920×1080 (dpr 1) | **64 ms** | 3.79 MB | **~0.6 min · 2.2 GB** |
| 3840×2160 (dpr 2) | **140 ms** | 9.15 MB | **~1.4 min · 5.4 GB** |

The render is cheap; the PNGs are not. Frames are intermediate and deleted after the encode,
so the GB figure is peak disk rather than a deliverable — an H.264 of that at a sane bitrate is
tens of megabytes.

**Quality trade-off: none in the picture.** It is the same renderer at the same DPR the stills
use. The one real trade is TIME, and it is the good direction — the long dusk is 780 virtual
seconds and a film of it is `setTime` stepping through them at whatever rate reads best, so 13
minutes of world can be 20 seconds of film without speeding anything up or dropping a frame.

### Recommended shape, for the greenlight

- **20 seconds, 30 fps, 1080p** (600 frames, ~40 s to render). Long enough for the dusk to
  visibly go, short enough to autoplay on a landing page and to sit in a post.
- **The camera walks the entry pose's own sightline.** Start at `ENTRY_XZ` facing
  `ENTRY_FACING` — the frame this lane just built, the grand tree small on the skyline with
  the destination off its shoulder — and move slowly toward the tree, ending under it. That is
  the one journey the world is composed around (LOOK §3: a destination you walk toward, a
  landmark you walk under), and it means the film opens on exactly the frame a visitor opens on.
- **Time runs the whole dusk**, `t` 0 → 780 across the 20 s, so the film is also the thing
  the still can never show: the light going.
- **No cuts, no text, no music.** Same rule as the prints.

Two smaller calls I would want confirmed with the greenlight: whether it should **loop**
(which needs the last frame to meet the first, so the walk would have to be a slow arc back
rather than a straight approach), and whether you want a **silent 4K master** as well as the
1080p — it is the same run at 140 ms/frame and 5.4 GB of scratch.

---

## THE ADDRESS BAR IS ALWAYS SHORT (2026-08-13)

Calvin's call: the bar should hold `/g/<id>` at all times, not only when somebody presses
Copy link. The old arrangement was right about WHAT to say and wrong about how to say it —
three hundred characters in front of a picture for the whole of a visit, and the tidy version
arriving only after a button press, by which time it is too late to be the thing you were
looking at.

### The id is a pure function of the payload, so nothing waits for a server

This is the hinge, and it is why the change costs nothing. `shortIdFor` is SHA-256 of the
payload — the client already knows what a garden is called before anyone has been told. So
the bar holds the FINAL address off a hash, and the mint runs behind the frame that is
already being drawn. Two things fall out that a naive version would have paid for:

- **The fragment never lingers**, because it is not written and then replaced a round trip
  later. The short address is the first thing written. The live check asserts this off a log
  of *every* `replaceState`, not off the end state — a fragment that appeared for a moment
  would pass an end-state assertion and is exactly what was being removed.
- **Play is never gated on a mint.** Measured live: the bar goes short with **0 rows in the
  store**, and the rows land afterwards.

`shortIdFor` therefore moved from `api/link.ts` to `src/world/share.ts`. Two implementations
of one hash would be two answers to what a garden is called (LAWS §4); it belongs in the file
that already owns what a payload is, and the endpoint imports it.

### Every write is epoch-stamped, because a late mint is a wrong answer

Tend twice quickly and the first garden's mint lands second. Writing it would put the world
you were in a moment ago into the bar — not a stale cache, a wrong answer, and one that the
Copy link button ten pixels away would hand out. So each write carries an epoch and a late
one is discarded. `tests/link.test.ts` drives exactly that race, including the nastiest
version of it: the stale mint FAILS, which is the path that would otherwise rewrite the bar
to the old garden's fragment.

### Failure is a longer URL, and nothing is said about it

No network, a store that is down, a rail that is out, a 500, an origin with no
`SubtleCrypto` — all of them converge on the fragment, which has needed nothing from a server
since the day it was designed. **Sharing never breaks** is the property; short is the
improvement.

### A fresh visit stays bare, and that is a NARROWER privacy door than before

`/` is `garden.nemi.studio` until the first change. Nothing is written and nothing is stored
for a visit that arrives, looks, and leaves. Opening a long `#g=` link sends nothing either —
it is left exactly as it arrived, and becomes short when it is tended.

So the line moved from *sharing* to *changing*, and it moved in both directions at once:
wider (every tend mints, where only a button used to) and narrower (a visit that changes
nothing now sends nothing, where growing used to write the fragment). GARDENER.md §1.0 says
it in the form it is now true in:

> **A garden you change is a garden that has been written down. A garden you only look at is
> not.**

Copy link stopped minting and stopped preferring: it copies what the bar holds, after letting
any in-flight mint settle. It was the one place two answers to "which garden is this" could
disagree, and now there is only one of them. Its one remaining job is the fresh-visit case —
the payload comes from the WORLD rather than from the URL, because a bare bar is not this
garden's address.

### The rails are in series now, so they are ordered

One tend is one gardener call and one mint. `src/rails.ts` is a new file holding the
gardener's ceilings and deriving the mint's from them by an explicit multiple (**4×**), so
**the gardener rail is always the binding one** — a person who is still allowed to speak to
their garden always has an address bar that can keep up with it. Per-minute went 20 → 48,
against a gardener rail of 12.

A relationship cannot be kept true by two files each holding half of it and a comment asking
them to agree, so it is asserted: `tests/link.test.ts` checks the ordering at all three
horizons, and checks the shape play actually has — a full gardener allowance of tends never
reaches the mint cap, with room left over for a Copy link beside every sentence.

### The live check, and what it fakes

`tools/address.mjs` drives a real browser through the real client and the real `/api/link`.
**15/15**: bare on arrival, short from the first change, a different short id on the second,
no fragment in any of the writes, both rows in the store under the ids the bar was showing,
and every link handed out still opening *on the garden it names* — the two ids and a long
`#g=`.

It fakes the MODEL and only the model, from a recording in `tests/gardener/recorded/`. A
check that spends money to prove a URL is short would not be run, and a gate nobody runs is
not a gate; the gardener's own path keeps its live smoke. The store is a Map behind an
Upstash-dialect server the tool starts, for the same reason. What this adds over
`tests/link.test.ts` is the part a unit test cannot reach: a browser, a real address bar, and
a page that navigates.

The "still opens" check asserts the garden's own NAME, not that a world came up.
`terrainTris` is the same number in every garden this engine can build, so the first version
of that check would have passed on the wrong world.

---

## THE ENTRY POSE — a visit opens on a composition (2026-08-13)

Calvin's brief: *first entry should frame the grand tree from the hill with the destination
behind it*, matched to a reference frame, and **the same pose on every fresh visit**.

### The framing is solved, not chosen

The reference was measured rather than eyeballed into place, and three numbers off it fix the
camera completely:

| measured off the reference | value | what it fixes |
|---|---|---|
| the grand tree's height, of frame height | 12.9 % | the RANGE — 275 u |
| the trunk, across the frame | 0.435 | the YAW |
| the destination, across the frame | 0.365 | the BEARING to stand on |

The last two are one constraint: the destination sits **5.80° left of the trunk**, and with
the tree at 275 u and the pole at 1,300 u exactly one bearing around the tree opens that
angle. So `ENTRY_XZ = [-238.66, 313.91]` and `ENTRY_FACING = −0.288498 rad` are a solution,
and `tools/entry.mjs` re-measures all three off a rendered frame — measured 0.435 / 12.9 % /
0.365 on every seed tried, which is the reference to three decimal places.

**What makes a fixed pose able to promise a picture at all** is that the composition is built
on two landmarks whose x/z NO SEED CAN MOVE: `GRAND_TREE_XZ` is authored and `POLE_PLACEMENT`
is a table. What a seed still owns is the ground — over ten accepted seeds the eye's altitude
ranged −4.4 to 8.5 and the tree's foot landed between v 0.470 and 0.552. That is a fact about
the world and no camera can hold it still; it is reported by the tool rather than hidden.

### The ring walk is retired, and the floor is met from the other end

`probeSpawn` moved the witness up to fifty-six metres to find grass. A pose that is a
COMPOSITION cannot be moved and still be that composition, so the two were in direct conflict
and only one of them is about something a visitor sees from where they wake.

Measured, 96 fresh seeds, live ground marks at a FIXED waking place:

| | below the 4,000 gate | on literally bare ground |
|---|---|---|
| the old authored spawn | 17/96 (17.7 %) | 4/96 |
| the entry pose | 12/96 (12.5 %) | 2/96 |

So a fixed pose costs the floor on about one visit in eight, and that is not a cost worth
paying. **The seed is drawn until it plants something where the witness wakes** (`drawSeed`),
which is the same counting loop asking the same question from the other end. It stays inside
LAWS §1 for `freshSeed`'s own reason: nothing seeded reads a random source, world code reads
*the seed*, and which seed the boot path hands it was always this layer's business.

It is free. Over 400 visits: **mean 1.15 draws, worst 4, 1.44 ms a visit.** `tools/seeds.mjs`
now draws the way `firstGarden()` draws and reports the rejection rate beside the
distribution — 24 visits, 28 seeds drawn, 4 rejected, 0 short, one waking place.

### A named fixture has a recorded spawn; a description is a visit

`?schema=` used to inherit the base fixture's recorded spawn. That was a convenience with no
argument behind it — a hand-supplied description is the same thing a sentence or a share link
hands over — and it is what let `tools/gardens.mjs` compare a garden against its own link
while the two woke **facing different ways**. `raw ? undefined : base.spawn` draws the line
where the URL already draws it.

Every named fixture on `WORLD_SEED` still returns its recorded spawn with no facing.
**`tools/identity.mjs`: 24/24 byte-identical against epoch `form2`.** Nothing in `shots/`
moved.

### HANDED OVER · the frame depends on the orientation the rig was CONSTRUCTED with

Not on where the camera has been since — this is narrower than "a world with a history" and
the narrowness is the useful part:

| the experiment | the result |
|---|---|
| walk away and back, then pose | **byte-identical** |
| turn in place, settle, then pose | **byte-identical** |
| same world, same pose, rig CONSTRUCTED facing elsewhere | **126,318 px, 3.08 % of frame, meanΔ 1.9** |

Read as a picture it is the near-field cosmic layer — motes and their glows — and every live
count (`liveGroundMarks`, `liveFloraMarks`, `liveTrunks`, `liveUnion`) is identical across the
pair. The size scales with the angle: gardens whose primary pole lies near the entry facing
differ by zero, and the two that fail worst are the two whose pole 0 is *south* while the
entry faces north.

It is pre-existing and it is in `src/world/**`, so it is written down and left alone
(CLAUDE.md, lane footprint). It is **not** BASELINE §7.4 — that one is a one-pixel horizon
line at 0.17 %, survives `?cosmic=0`, and does not survive `?crown=form`. This is two orders
larger and lives in the layer §7.4 rules out. The bisect above is the hour it would otherwise
cost the owner.

Nothing ships depending on it: the two doors that exposed it now construct alike, and
`tools/gardens.mjs` is 91/91.

### HANDED OVER · `identity.mjs` could not run at all

`epochPaths` dereferenced `e.sheets.dusk`, and `form2` is declared with `sheets: null` — so
the current epoch could not be listed *or* diffed against. `node tools/epoch.mjs --list` died
the same way. Found while checking that this lane moved no sealed frame, which is the check
that tool exists for.

A sheet is a composite of the frames beside it, so an epoch without one has less evidence,
not broken evidence. It is optional now, `identity.mjs` skips a comparison it has no file for
rather than building a sheet and diffing it against itself, and the closing line counts what
was actually compared instead of naming artifacts the run never reached.

### The instrument, and why it is not `capture.mjs`

`tools/entry.mjs` boots and shoots. Every other capture tool APPLIES a pose from a manifest;
for this question that is the instrument supplying the value it is measuring (LAWS §7). With
no `--probe` it photographs what the rig chose, which is what a visitor sees before they touch
the mouse — and it measures the two landmarks' angles beside the frame, because a picture
alone cannot be checked against a reference taken on another seed.

---

## PRESENTATION LANE — the chrome, the prints, and the bill (2026-08-11)

Four items, in the brief's order. All four moved; the fifth, video, was scoped out and is
below. Nothing under `src/world/**` was touched.

### The bar is a component, and it left `index.html`

The design system's rule (DESIGN.md) sorts additions by what they are allowed to look like: a
**surface** composes components and adds layout only, and a **component** is a thing with a
fill, a radius and a shadow of its own. The bar is unambiguously the second — it is a pill —
so it is `src/ui/components/bar.ts` and `src/bar.ts` shrank to the product's vocabulary: the
ten sentences someone might say to a garden, the gardener's failure codes, and one call to
mount it.

That moved forty lines of CSS and a block of markup out of `index.html`. The head chrome is
there for one reason — it must exist before a module has loaded — and the bar stopped
qualifying the moment it stopped being the first thing on screen. The world is; the bar is
offered after the engine is built. What stayed inline is the gate, the notes line, the HUD
and the dev switcher, which genuinely do precede the bundle.

The pointer-lock discipline survived the move intact and grew one clause: **opening the menu
releases the lock too.** The mark that opens it is inside the bar, the menu takes the
keyboard exactly as the field does, and a menu that took it while the pointer was still
captured would be the same bug in a new place.

### New garden is a navigation, and that is LAWS §2 rather than laziness

`location.reload()` with the fragment dropped. The obvious alternative — build a fresh world
and swap it in — is the thing [LAWS §2](LAWS.md) forbids: capacities, seeds, the anchor table
and the sky endpoints are read at construction, and a world that can be replaced in flight is
a world with a history. `boot()` already grows a fresh garden for a URL that says nothing, so
dropping the fragment reaches that path exactly, and a first visit and a new garden are the
same code with nothing special about either.

**The old garden's link keeps working forever, and this function does not have to keep that
promise.** Nothing is deleted because nothing was ever stored: a garden IS its link, schema
and seed in the fragment, rendered with no network at all (GARDENER.md §0). The property
belongs to the codec.

Copy link is `location.href` and nothing else. `writeFragment` has put the garden in the
address bar since before the first frame, so the button and the address bar cannot disagree —
the button reads the address bar. That is the whole reason it was safe to add after
[`entry.ts`](src/entry.ts) argued there should be no such button.

### The three prints

**A print is a document, not a file format.** One sentence at the top, a picture, one line of
small type at the bottom. `sheet.ts` describes it once in units of the picture's own width,
so a still at 2x and a plate at plotter scale are recognisably the same object.

**Prose-as-title means the prose.** Not the schema's `title` — that is the gardener's name for
the world, which is a different and lesser thing to put at the top of a print. The gardener's
name goes in the colophon beside the seed. A garden that arrived by LINK has no sentence
(nobody typed anything), so there the name is promoted to the title and the colophon drops
it: no print ever says the same words twice.

**STILL** is the frame, larger, on a dark surround. The surround is a decision: a white border
around a night frame inverts figure and ground, and the eye takes the paper for the subject
and the picture for a hole cut in it.

**FIELD** is a halftone, and two things about it were got wrong first and are worth keeping:

- *The dots are the light.* Ink-for-dark is the usual polarity and it draws the wrong
  picture here — this frame is about a pole, a horizon and a sky brightest where the light
  is, so ink-for-light draws the light and the paper does the work of the night.
- *The screen is set to the image.* A fixed response curve produced a flat blue field at
  about 60% coverage everywhere with the trees invisible in it. The instinct behind it was
  backwards: a night garden LOOKS dark and is not — its dusk sky sits near 40% luminance, a
  midtone — so a curve chosen to "open up the darks" pushed the whole picture into the top
  half of the range. The exponent is now derived per frame from that frame's median cell, so
  a deep-night garden and an ember one both come off the press readable, which no constant
  can do. That is what setting a screen IS: a platemaker measures the negative.

**PLATE** is the only export that is not a photograph. Three things decided it:

- *Read the meshes; do not re-derive them.* Calling `treeArmature` again with a reconstructed
  stream would compile and would be a second implementation of the tiling, drifting from the
  first and drawing a tree the frame does not contain. `harvest.ts` walks instance matrices
  instead. The shadow proxies (`crownShadow`, `limbShadow`) turned out to be a ready-made
  wireframe of every tree in the world — they exist because the real clouds could not go in
  the shadow pass, and the shape of that fix left this lane its geometry. **No world change
  was needed for any of it.**
- *The landmark's nine query lobes are not the landmark.* `grand.lobes` is `A.query`, one
  ball per level-2 subtree, the surface `canopyOver` asks. Drawing it is reporting the
  intention rather than the object — [LAWS §7](LAWS.md)'s standing mistake — and on a plate
  it is worse than wrong: nine filled balls the size of a crown erase the whole 121-tube
  armature standing behind them. The first grand plate came out a lollipop. The landmark is
  now drawn from its armature and its real tufts, and the query lobes are spent only at
  framings where it is one tree among many and a coarse mass is the right detail.
- *Occlusion is painter's order and a paper fill.* Far to near, each mass filled with the
  paper colour before it is stroked, so a nearer mass erases what is behind it — which is
  what a pen does when the paper is opaque. `construction` deliberately does not fill: a
  construction line you cannot see through is not one.

Budgets are stated rather than silent, and *how* a budget is spent turned out to matter as
much as the number. Masses drop the far ones; a stipple keeps every nth across the whole set.
Dropping the far tufts of a crown does not thin the crown, it shaves the back off it, and the
landmark came out with foliage on the near twigs and bare wood behind them.

### A WebGPU canvas cannot be `drawImage`d, and it fails silently

The first frame grab used `ctx.drawImage(engine.canvas, …)`. It compiles, throws nothing, and
produces a black rectangle. Measured, mean channel value over the frame:

| read | result |
|---|---|
| `ctx.drawImage(canvas)` | **0** |
| `createImageBitmap(canvas)` | **0** |
| `canvas.toDataURL()` | 46.78 |
| `canvas.toBlob()` -> `ImageBitmap` | 46.78 |

The two that work are the *serialisation* hook; the two that fail are the *image-source*
hook, which Chromium does not implement for a WebGPU canvas. `__garden.capture()` has always
used `toDataURL`, which is why every tool in `tools/` has been fine and why this was a new
discovery. The export uses `toBlob` — same hook, without spending 33% on base64.

It is recorded at this length because of *how* it fails: a print made that way is a correctly
laid out sheet with a correctly set title and a hole where the garden was, and nothing
anywhere says so.

### A component that cannot be imported alone is not a component

`select()` returns a `.gd-field` and did not import `input.css`, which is where `.gd-field` is
described. Nothing noticed for a whole lane, because the gallery imports the barrel and the
barrel pulls `input.ts` in first — every select anyone had ever *looked at* was borrowing a
stylesheet it had not asked for. This lane imported `select` on its own and got a bare `<div>`
with the label beside the control. CSS imports are idempotent and the bundler dedupes, so the
cost of being right is zero and the cost of being wrong is invisible until somebody imports
the file the way the docs say to.

### A `backdrop-filter` inside a `backdrop-filter` is silently nothing

The bar's menu rendered visibly more transparent than the pill it opens from. A computed-style
diff of the two said they were **identical in every property** — fill, border, blur, shadow,
colour, padding — so the first answer was "there is nothing to fix." The screenshot said
otherwise, and the screenshot was right.

An element with `backdrop-filter` becomes a **backdrop root**. A descendant's own
`backdrop-filter` then samples only what is painted inside that root — for a popover nested in
the pill, nothing at all. The blur is a no-op. It does not warn, it does not fail, and
`getComputedStyle` cheerfully reports `blur(16px)` for a filter that is doing nothing.

Measured, over grass, mean pixel-to-pixel gradient inside each surface with its own contents
blanked so only the backdrop is in the frame:

| | before the fix | after |
|---|---|---|
| pill backdrop | 0.04 | 0.04 |
| menu backdrop | ~2.4 (the world, crisp) | **0.05** |
| menu with its blur force-disabled | no change | 3.25 — the blur now does real work |

The fix is structural: the panel is hoisted out of the pill into a `.gd-bar__frame` that
carries no filter of its own, so its backdrop root is the document and what it samples is the
garden. Positioning improved as a side effect — the menu now aligns to the pill's outer edge
rather than to the leaf inset inside it.

**Two lessons, and the second one is the expensive one.**

*A computed style is a claim about intent; only pixels are a claim about the render.* Every
property matched and the surfaces still did not match. When the complaint is visual, the
instrument has to be visual.

*And the instrument has to be validated before it is believed.* The first two pixel probes
gave confident wrong answers — one cropped a region containing the menu's own text (text edges
dominate a gradient metric and do not move when a backdrop changes), and one compared the two
surfaces over different patches of world. Both were fixed by the same discipline the rest of
this repository already uses: an A/B against the thing itself (blur on vs blur force-disabled,
same rectangle, same frame) plus a **control whose answer is already known** — do the same to
the pill, whose blur was never in doubt, and check that the number moves.

### The rails: three ceilings, and honesty about all three

Full argument in [GARDENER.md §9](GARDENER.md). The decision worth recording here is that
[§7](GARDENER.md)'s posture did **not** change: still no shared state, still no database. Two
counters were added beside the per-minute limiter because the three answer three different
questions — a stuck key, an afternoon, and the bill — and only the first had an answer.

Two details are load-bearing. **A call is charged at dispatch, not on success**, so an
upstream that times out is still paid for and an unhealthy upstream cannot walk the breaker.
And **a misspelt budget variable resolves to the default, never to zero**: a typo in an
environment variable must not close the gardener. Both are tested.

The decline is one sentence in the world's voice — *"the gardener is resting; your garden is
still yours to walk and share"* — and it says what you can still do, because a decline that
leaves someone with nothing to do next reads as an error whatever its words. It is also true:
the garden you are standing in renders from the fragment with no network at all.

### Video was scoped out, deliberately

The brief made it conditional and it did not fit. What it needs is not small: an orbit-preset
table, a scripted camera path that is a pure function of its own parameter (LAWS §2 applies to
a recorded walk exactly as it applies to a captured frame), `MediaRecorder` wiring, codec
negotiation, a twenty-second real-time capture at a pixel ratio the device may refuse, and
progress reporting inside a modal that cannot raise a toast. Every one of those is a decision
someone should make on purpose rather than at the end of a lane that had already answered
eight others.

What is left ready for it: `section()` in the export panel takes a legend, an icon, fields and
a producer, so a fourth print is an entry rather than a layout; `options.ts` is where its
choices go; `grabFrame` already holds the pause/render/restore discipline; and the `video` and
`play` icons are drawn.

## FORM II CLOSE-OUT — the landmark, the ceiling, the promise a grid can keep (2026-08-10)

Six items, in the order the brief set them. Five moved; the sixth found a red gate and stopped
there. The measurements are [`BASELINE-V2.md`](BASELINE-V2.md) §7–§8; this is why.

### The grand tree: a recipe is not a target

[V1-FORM §4.3](V1-FORM.md) had the recipe measured out of v1's live scene since the day the
instrument was fixed, and v2 went on carrying seven lobes on a fibonacci shell. Porting it was
mostly transcription. Two things in it were decisions, and both are the same decision from
opposite ends:

**The height is an output, not an input.** Only the leader's length comes from the stature dial;
after that every length is a decay of its parent's and every direction a lean off its parent's
axis, exactly as v1 does it. The tree therefore comes out at 29.7 m from a 26 m dial, and its
crown-width-to-height lands at 1.06 against v1's 1.13 — a number nothing in the code sets. The
temptation was to scale the result back to 26 and call the dial honest. That would have been
fitting the recipe to the label: v1's proportions are what they are BECAUSE the height is a
consequence, and a tree whose height is imposed after the fact has proportions that are a
coincidence.

**The droop is an endpoint, not a curve.** v1 droops every path point of a swept tube by
`0.04·L·frac²`; v2's limbs are instanced cylinders bent in the vertex stage by one expression
with no gravity term. Rather than add one, the droop is applied to the TIP and the tube is
pointed at the drooped tip — the endpoint reproduces exactly, the curve approximates, and it
still compounds down the levels because each child leaves from its parent's drooped tip along
its parent's drooped axis. Adding a gravity term to the shared bow shader would have been a
change to every trunk in the world to get one tree right.

One thing genuinely improved on the port: the bow's azimuth. v1 picks a random perpendicular
axis in 3D; v2's shader bends an instance by a world-space (x, z) offset, so on a limb that is
itself nearly horizontal a freely-drawn azimuth is partly ALONG the axis, which is a wobble in
length rather than a bend. Half of 121 tubes are more horizontal than vertical — a case the
ordinary trees' two branches never present. So the azimuth is perpendicular to the limb's own
bearing and the draw is spent on the sign.

### The dial that had stopped working

Calvin's steer was *solid mass, not sparse stipple*, and the first move was the obvious one:
raise `CROWN_DAB_COVER`. The sweep answered 1.45 · 2.0 · 2.6 · 3.4, and the top two frames were
nearly identical.

The instinct at that point is to read the flat top as the dial having found its ceiling — the
picture saturating, more marks buying nothing. It was the opposite: both were clamped to the
same 9,000 by `TREE_CROWN_MARKS[1]`, a per-tree cap set when a crown asked for hundreds, kept
while the median crown grew to asking for 10,400. Every crown at or above the median got the
same number of dabs regardless of size, which inverted the size hierarchy at the top — the
biggest trees, over three times the area, carried the same mass and were therefore the sparsest
objects in the garden.

**LAWS §11's amendment has a mirror image and this is it.** The law's version is that a knob a
tool drops does not fail, it agrees with you. The mirror is that a knob something downstream is
clamping does not fail either — it *reports diminishing returns*, which is the most plausible
possible answer and the one nobody investigates. What made it findable was the sweep having a
step small enough to notice that two different inputs gave one output; a two-point A/B would
have shown a large gain and stopped.

Raising the cap cost nothing — it bounds a look, not an allocation — and doubled the crown
density of the shipped world at unchanged capacity, unchanged draw calls and unchanged frame
cost.

### And then the allocation, which is a cliff

The same session then tried to buy MORE by raising `CROWN_MARKS_PER_TILE`, which is a per-tile
slot range and therefore the crown cloud's capacity. It priced out immediately and steeply:
1.07 M capacity is 1.60 ms of CPU, 1.32 M is 5.00 ms with hitches, 1.72 M is 12.10 ms with 92 of
them. §1 of this lane's baseline had said the world was no longer bounded by upload bandwidth
and would next be bounded by rebuild spikes and raster. It is bounded by ALLOCATION, because the
one attribute §1 could not make conditional — the instance matrix — still uploads all of it
every tick.

Worth stating as a rule rather than as a number: **in this engine, capacity is a running cost.**
A cloud sized for a worst case that never happens is not free headroom, it is a per-frame bill
for slots nobody ever writes.

### A fade radius is a promise, and it was describing the box

*No pop-in anywhere* was the part of the steer that turned out to be a real defect rather than a
matter of degree. Every tiled field took its fade radius to be half the grid's extent. The grid
re-centres on the camera's own CELL, and at the instant of crossing, the camera stands on that
cell's near edge — so the radius the grid actually holds is `((n−1)/2) · tile`, one whole cell
less. For the flora field: holds 52 m, promised 65.

The mechanism is worth keeping because the arithmetic is so nearly right. Half the extent is the
correct answer to "how big is this grid"; it is the wrong answer to "how far can this grid
promise", and the two questions have the same units and the same constants. The fix is to derive
the radius from the grid rather than type it beside it, so the promise cannot drift from what
backs it.

It was confirmed before it was fixed and by the live world rather than by the pixels:
`__garden.trees()` at four centimetres either side of a boundary reports a tree arriving at
55.0 m — inside the fade, at half its mark scale, in one frame. Pixels would have shown it too,
but a 4 cm camera move changes every foreground blade, so the diff is 33% of the frame either
way and a popped-in tree is invisible inside it. **When an instrument's noise floor is above the
effect, ask the world instead of the picture.**

### Sizing the shadows: the number that decided it removed pixels

The shadow addendum shipped at intensity 0.88 → 0.96, radius 3.4 → 2.0, and did not ground
anything. Tone statistics said nothing — shadows on and off differ by 0.1 in midtone mass, which
is how a whole extra render pass can be invisible to a histogram. `imagediff` against
`?shadows=0` says what a histogram cannot: how much of the frame the shadow reaches, and how
deeply.

Intensity had almost nowhere left to go (0.88 → 1.00 buys 20% more depth and then the ceiling).
The radius is what moved the picture, and it moved it by making the shadow SMALLER: a 1.8-texel
kernel reaches 1.4% less of the frame and darkens what it reaches 28% more. A wide kernel spends
the whole budget on penumbra, and a penumbra over an eighth of the frame with no part of it dark
enough to read as contact is a wash, not a shadow. **Grounding is an edge question at least as
much as a depth one**, which is not what "trees look like they float" sounds like it is asking
for.

### The gate that was red: a second copy of a buffer, met from the other side

`verify.mjs` on the five fixtures beyond `authored` failed on three, and `?shadows=0` passed on
the same build. The full ruled-out list is [BASELINE-V2 §7.1](BASELINE-V2.md) and it is long,
because every row of it cost a gate run. Three things in how it was chased are worth keeping.

**The first fix was rejected for moving the failure rather than removing it.** An early theory
was a task boundary — `step(n)` runs n ticks and n renders inside one JavaScript task — so a
frame was drawn inside `setPose` to put a boundary at the jump. The gate went from failing on
`under-canopy` and `orbit-high` to failing on `pole-wide` and `south-rumour-wide`. That is not a
half-fix; it is a perturbation, and shipping it would have left the next session bisecting a
symptom that moves when it is looked at. **A change that relocates a determinism failure has not
understood it.**

**The instrument overwrote its own evidence, once, and said "identical".** `__garden.shadow()`
was added to read the light's transform and the shadow camera's matrices back — and its first
version called `shadow.updateMatrices(light)` before reading them, which recomputes exactly the
thing it exists to inspect. It reported SAME for two frames that were not the same, and it did so
convincingly enough to send the search elsewhere for a while. LAWS §7's sentence is that what is
measured is what is claimed; the corollary this earned is that **an instrument that writes before
it reads is measuring itself.**

**What it turned out to be** is the object [BASELINE-V2 §1](BASELINE-V2.md) already named: above
the uniform-buffer limit three re-wraps `mesh.instanceMatrix` in an `InstancedInterleavedBuffer`
of its own and keeps the two in step from an `OnFrameUpdate` callback. §1 met that as an upload
that did not land and worked around it by uploading the matrix unconditionally. This is the same
second copy met from the shadow pass, where "unconditionally" is not a lever we hold — same
expression, same attributes, same camera, and a different depth map, worsening with the number
of poses visited.

**The fix is not a new idea, it is the one this codebase already had.** `CrownShadow` exists
because putting the real crowns in the shadow pass was not affordable; `LimbShadow` now exists
because putting the real trunk cloud in it was not reliable. Both sentences end the same way — a
plain instanced mesh, no node graph, an instance matrix nothing re-wraps. Two straight segments
per limb hinged at the bow's own peak keep the curve; the landmark still casts from its own cloud
because 242 slots written once are nowhere near the limit this is about. Four fixtures green that
were not, the shadow's measured reach unchanged to within a tenth of a percent of the frame, and
no change in frame cost.

**And the flag that found it did not exist.** `tools/README` had claimed since Phase 2.5 that
every tool takes `--look`; `verify.mjs` silently ignored it, so `--look crown=form` and no flag
at all returned the same 170,084 px. That is LAWS §11's amendment from the inside — a dropped
override does not fail, it agrees with you — and it agreed about the wrong build until the pixel
count's refusal to move gave it away. Every row of the ruled-out table needed that flag.

### The bounded bisect, and closing over a red gate

`sparse-meadow` got one time-boxed pass along the only lead left — the crown system where it
touches the horizon. Eleven gate runs: `cover`, `trees`, `grand`, `cosmic`, `post`, `grain`,
`grass`, `shadows`, both fade-radius derivations, and the idle near-crown mesh removed from the
scene. **The core four shots fail under every one of them**, and the pixel counts barely move.

So the bisect returned a real answer, just not the one it was looking for: **the crown system is
not the door**, and `?crown=form` passing — the one flag that goes green — is best read as that
flag moving every tree's height, crown and position, so whatever sits at the boundary sits
somewhere else. A flag that changes the world's contents is not a flag that isolates a mechanism.
The failure also lives in the four shots with the camera LOW, not in the wides, which is not
where "a line on the horizon" first pointed.

Then the lane closed over it, and the argument for that is the alternative. There are two ways to
make a gate green: fix the fault, or widen the gate. The fault did not fall inside the box, and
**the gate was not widened by a single pixel** — no tolerance, no skipped shot, no fixture quietly
dropped from the loop. So it is CARRIED: `verify.mjs --fixture sparse-meadow` still fails, still
at 15/56, and the epoch's own `EPOCH.md` records the full signature beside the frames, because
those frames ARE the build with the fault in it and a later lane diffing against them will
reproduce it.

**A red gate everyone can see is a debt. A green gate bought by moving the line is a lie about
the build**, and it is the thing this project's laws are most consistently written against.

The epoch was hand-written for a second reason worth recording: its predecessor's frames were
deleted, so there was nothing to diff against and `epoch.mjs --declare` — whose whole job is that
diff — could not run. The tool was deliberately NOT patched to tolerate a missing predecessor. A
tool that can declare an epoch without a comparison will one day do it by accident; a hand-written
directory and a paragraph in `EPOCH.md` are the honest form of a one-off.

### And the fault itself, left located rather than guessed at

`sparse-meadow` survives the fix at 15/56, and it is a different fault by two and a half orders
of magnitude: **0.17% of the frame at meanΔ 1.3, on a one-pixel line along the horizon**, in the
world with the least in front of it. The signature is stable to the byte across interleaved runs
— two runs settling into two fixed states rather than noise — and it is written into
[`shots/epochs/form2/EPOCH.md`](shots/epochs/form2/EPOCH.md) beside the frames it is visible in.

No epoch was declared, and that is [LAWS §17](LAWS.md) working rather than being obeyed
reluctantly: an epoch declares that the shipped picture IS the picture, and on one fixture it
still depends on where the camera has been — by a line of pixels rather than by a tree, but §2
does not have a tolerance.

---

## CAPTURE PREFLIGHT — the adapter is asserted, not assumed (2026-08-09)

`GPU_ARGS` has always ASKED for the real GPU. Nothing checked that it got one, and the gap
between asking and getting is exactly where a silent software run lives.
[`src/engine/gpu.ts`](src/engine/gpu.ts) opens an adapter and confirms that *an* adapter
opened; it never asks which. So SwiftShader passes the gate, renders a different picture,
and writes it under the same filename as a frame drawn on Metal — a bad frame that looks
exactly like a good one, which is the only kind this harness cannot survive.

Found by accident. A design-system lane ran ad-hoc headless checks with hand-written flags
and reported `popErrorScope` errors that the capture path has never produced. The flags were
the cause, and the finding is that nothing would have said so.

### Measured, this machine, three flag sets

Same page, same 6-second window of continuous rendering.

| launch flags | adapter | frames in 6 s | errors |
|---|---|---|---|
| `GPU_ARGS` (the harness) | **`apple` / `metal-3`** | 687 (~115 fps) | **0** |
| `--enable-unsafe-webgpu --enable-features=Vulkan` | **`google` / `swiftshader`** | 9 (~1.5 fps) | device lost |
| *(no GPU flags)* | no adapter at all | — | gate fires |

The middle row is the whole point: it is one dropped flag from the first — `--use-angle=metal`
is what keeps this machine off SwiftShader — and it produced a picture nothing would have
questioned.

### The `popErrorScope` spam is real, and it is not ours

It is **not** Chromium noise. On SwiftShader the sequence is a genuine device-loss cascade,
in order:

```
GPUValidationError: [Invalid Texture] is invalid due to a previous error
GPUValidationError: [Invalid TextureView] …
GPUValidationError: [Invalid CommandBuffer from CommandEncoder "renderContext…"] …
THREE.WebGPURenderer: WebGPU Device Lost: A valid external Instance reference no longer exists.
pageerror: Instance dropped in popErrorScope
```

The device dies mid-run and `Instance dropped in popErrorScope` is the tail of it, not the
cause. It appears **only** on the software adapter: the harness path renders 687 consecutive
frames with a clean console. So the answer to "noise or device loss?" is device loss — on an
adapter no capture should ever have been on. That is an argument FOR the preflight rather
than a defect behind it: a software adapter is both wrong and unstable.

### Where the check lives, and why not where you would expect

In [`launch()`](tools/boot.mjs), not `bootWorld`. `bootWorld` looked like the chokepoint —
it is where the fixture, the paint label and the gate are already asserted — but **six tools
launch a browser and never call it**: `floor`, `gardens`, `seeds`, `transition`, `v1form`,
and `boot` itself. Every tool in the directory comes through `launch()`, so that is the only
place one check covers the harness.

Reading the adapter costs a stub page Playwright fulfils itself: same origin as `BASE_URL`,
so `http://localhost` makes it a secure context, and no request reaches the dev server.
`about:blank` is not usable — it has no `navigator.gpu` at all, so a check written there
would have reported "no API" on a perfectly good machine and been switched off within a day.
The stub costs **12 ms**, against 213 ms for a round trip to a 404 on the real server and an
engine boot for anything else. Total `launch()` overhead measured at 122 ms including
browser start.

It requests a fresh adapter rather than reading the renderer's, because three's
`WebGPUBackend` keeps only the device — there is no adapter on it to read. Same
`powerPreference` the engine asks for, so it is the same choice made moments earlier. That
is a proxy, and the code says so.

**There is no flag to relax it and there will not be one.** Moving to a machine that is not
this one is a change to `REQUIRED_ADAPTER`, in a reviewable diff, with a line here — the same
doctrine LAWS §13 applies to unsealing evidence, and for the same reason: the easiest thing
to type must not be the thing that admits a bad frame.

### It is now law

Written up as **[`LAWS.md` §19 · THE ADAPTER IS PART OF THE IDENTITY](LAWS.md)**, with the
working-discipline form in [`CLAUDE.md`](CLAUDE.md) §4. The framing that earned it a section
rather than a paragraph: §16 already accepts that identity is a property of the *compiled*
shader, and a shader is compiled FOR an adapter — so the adapter was always part of the
identity. It had also been a silent premise of a shipped guarantee since captures went
headless the day before, because what that measurement showed was that headless and headed
agree **on this adapter**. The law does not add a condition; it asserts one that was already
being relied on.

Verified: `launch()` passes on Metal and names what it verified; a browser forced onto
SwiftShader is refused by name; a GPU-less browser is refused; the refused browser is closed,
so no Chromium leaks. `node tools/verify.mjs` passes 8/8 through the new path, unchanged.

## THE FORM LANE — rebuilding the species to v1's standard (2026-08-08)

The verdict: **v2's atmosphere surpasses v1's; v2's element GEOMETRY is worse than v1's.**
Measured before anything moved, in [`V1-FORM.md`](V1-FORM.md), out of the live v1 scene.
The result and its cost are in [`BASELINE-V2.md`](BASELINE-V2.md) §1–§2.

- **The benchmark is a MEASUREMENT of v1, not a reading of it.**
  [`tools/v1form.mjs`](tools/v1form.mjs) drives v1's own harness from this repo and walks its
  scene graph. v1 is read-only reference and nothing in it changed. Reading v1's constants
  would have given the numbers its code intends; this gives the numbers its frames are made
  of, and the two are not the same claim (LAWS §7).

- **World units do not cross between the two engines, so two things do.** v1 is a diorama in
  a ±80 world with ~4-unit trees; v2 is a witness at 1.62 m among 5.5–13 m trees. The lane is
  therefore judged on **MARKS ACROSS a crown** (dimensionless) and on **on-screen pixels at a
  matched framing** (998 px of crown, measured off v1). A table putting v1's `0.028` beside
  v2's `0.117` would have been comparing two rulers.

- **The STANCE is deliberately not matched.** v1 is framed from v1's orbit camera and v2 from
  its witness at eye height. Asking v2 to stand where v1's camera stood would judge v2 against
  the one view [`LOOK.md`](LOOK.md) puts on the *not carried over* list.

- **v1's shipped tree has no branches either**, and finding that out changed the brief. v1's
  `buildCanopy` sweeps ONE tube; its recursive armature (`spikeSkeleton.ts`) is wired only to
  a kind its own comments call a PROBE and which never shipped. So v1 reads as a tree on crown
  CLUMPING and GRAIN alone — which splits the lane in two. Matching v1 is a job about grain
  and clumping and is most of the visible gap; the branch armature is the one axis on which v2
  can go PAST the reference, using maths v1 wrote down and never shipped.

- **The crown's lobes sit on the branch ENDPOINTS, not on a shell.** v1 puts 8–14 blobs on a
  Fibonacci shell around the trunk top. Endpoints are strictly better because a shell is a
  decoration applied to a trunk and this is a CONSEQUENCE of the tree: the silhouette and the
  armature cannot disagree, and no limb can end in open air — which is v1's own TERMINATION
  LAW, arrived at from the other side.

- **A branch's LENGTH is solved from its REACH, never drawn.** The limb's job is to carry a
  lobe to a place in the crown, so a shallow limb comes out long and a steep one short. Drawing
  length and lean independently gives a diagram of a tree.

- **Who forks is a THRESHOLD ON HEIGHT, not a free draw.** A grove where every tree forks is
  exactly as uniform as one where none does. The architecture is a consequence of the size
  hierarchy Phase 2.6 already built rather than a second lottery laid over it.

- **The crown is drawn TWICE, at two grains, and each fades where the other takes over.**
  v1's near grain wants ~2,800 dabs per crown; across the 450 tree slots of a 130 m field that
  is 1.3 M marks, against a measured ceiling near 600,000 (BASELINE-V2 §2). It is also not
  wanted: a tree at 40 m is 200 px tall and 2,800 dabs there is ten marks per pixel. The old
  build spent 261,000 marks uniformly, which is exactly why the tree you stood next to got 477.

- **The handover is `√t` and `√(1−t)`, not a ramp.** Both fades multiply the mark's SCALE and
  a stipple's coverage goes as scale², so a linear cross-fade would put every crown at half its
  mass in the middle of the band — the most legible possible LOD tell. `C·(1−t) + C·t = C`.

- **The boundary is where the two fields already agree.** At 19.5 m a FAR dab subtends 14.3 px
  at DPR 2, and v1's measured near-field mark is 14.5 px. What is cross-faded is two renderings
  that already agree about how fine the tree looks.

- **The near field is a GRID, not a pool of the nearest N trees.** A pool would be an
  ALLOCATOR: which tree got which slot would depend on the order they were met, which is a
  history, which is what LAWS §2 forbids and §12 refuses to let a description buy. A grid
  addressed by position has no such freedom.

- **The near field READS the tree table; it does not replay the stream.** A second reader of a
  draw order is a second source of truth for it — LAWS §4's corollary one directory over — and
  §13 has already caught this project shipping exactly that mistake once.

- **The coarse crown's dabs moved onto a per-tree stream too.** Phase 2.6 drew them from the
  shared tile stream at fixed arity over 560 slots whether the tree existed or not: 18 × 560 × 9
  draws per tile, most discarded, and a crown count that could not change without re-rolling
  every bush and flower behind it. Keyed per tree, the arity obligation is discharged by the KEY
  — a stream with one customer has nothing downstream to shift — so a tree that does not exist
  draws nothing.

- **COVER falls 2.0 → 1.6, and that is a measurement of v1 rather than a saving.** v2 already
  carried MORE coverage than v1; it was never too thin, it was too COARSE. Holding 2.0 while
  tripling the fineness would have cost 9× the marks to buy a denser mass rather than a finer
  one. The brief says hold the READ and not the ratio; the read is v1's, so the ratio became
  v1's too.

- **A bush is FOLIAGE, and its hue is compressed like every other foliage layer's.** Bush marks
  drew from the full anchor table — ~16% bloom accents, which is fine at 26 marks and litter at
  300. This is LAWS §9's lesson met a third time from a third direction: a SHARE is a proportion
  and what the eye reads is a COUNT.

- **One flower grammar with seeded variety, not v1's six species.** Petal count, petal tilt,
  head radius, stem lean and height are all drawn per flower, so a bell, a cone and an open head
  are one grammar rather than three presets. The golden angle is v1's, for v1's reason: a spiral
  phyllotaxis never lines up with itself.

- **Surface treatment stays parked.** No `?paint=` lever ships and every one stays runnable.
  This lane changed what a mark IS PART OF, never how a mark is painted.

- **The before picture is ONE flag.** `?crown=phase26` carries the armature, the lobes and the
  dab law together, because "v2's old tree" has to be one string a person can paste into an
  address bar (LAWS §11's corollary).

---


## Phase 1 — the skeleton

Every non-obvious choice behind the empty world, with the reasoning. All dated
**2026-08-02** (the build session).

The through-line: this phase builds the *constructor arguments of a world*, not features.
Where a decision looks over-thought for a grey-box, it is because the thing being decided
is load-bearing for everything planted here later.

---

## Scope and stack

- **Runtime dependency: `three` only.** Vite, TypeScript, Playwright and sharp are
  dev-dependencies. No React, no r3f, no post-processing library, no controls addon — the
  orbit camera is ~50 lines written here rather than an import, because it has to be
  driven by `tick(dt)` and not by its own event loop (LAWS §2).
- **WebGPU only; WebGL2 fallback explicitly out of scope.** `three/webgpu` +
  `three/tsl` node materials throughout. When WebGPU is unavailable the world does not
  render at all: [`src/engine/gpu.ts`](src/engine/gpu.ts) probes the adapter and paints a
  plain message. This follows v1's GPU-check pattern — *probe the capability up front and
  report it in words, never let someone look at a broken picture and guess.* A silently
  degraded fallback would also make every measurement in `BASELINE-V2.md` ambiguous about
  which renderer produced it.
- **No quality tiers.** Ultra only, DPR 2. Tiers are a response to a measured problem and
  there is no measured problem yet (frame cost p50 is 0.6 ms of CPU).

---

## Determinism

- **The engine owns time; the harness borrows it.** `tick(dt)` is the definition, rAF is
  the default driver, `?harness=1` boots paused with the driver detached. Full argument in
  [LAWS §2](LAWS.md). The practical measure of the difference: v1's `boot.mjs` needed a
  virtual-clock `addInitScript`, a React DevTools hook stub and live-object mutation to get
  a reproducible frame; v2's needs `setPose`, `step` and `capture`.

- **`step(n)` is synchronous.** three r181+ makes `renderer.render()` synchronous after a
  one-time `await renderer.init()`, so stepping is an ordinary loop rather than an await
  chain. The one genuinely asynchronous seam is `engine.settle()` —
  `device.queue.onSubmittedWorkDone()` — which `capture()` awaits so a canvas snapshot
  cannot race the frame it is supposed to contain.

- **`warmupFrames = 12`, and it is slack, not convergence.** Nothing in this world is
  temporal: no film grain, no TAA, no bloom smoothing, no animation. Twelve frames is
  cheap insurance, and `verify.mjs` check C asserts that 60 frames give the identical
  bytes — so the moment something *does* become temporal, the warm-up budget stops being
  arbitrary and starts being a convergence window that has to be justified. Contrast v1,
  which needed 90 frames to pin a time-driven film grain it had inherited from a library.

- **Dither is a function of screen position, not of time.** Half an output LSB of noise
  breaks the 8-bit banding this world's smooth gradients would otherwise show — and
  because the noise is keyed to `screenCoordinate` rather than a frame counter, it costs
  exactly nothing in determinism. (v1 used its film grain as a dither and paid for it with
  a 90-frame pump.)

---

## Terrain

- **A camera-centred POLAR mesh, not a square clipmap.** Rings grow geometrically, so every
  triangle subtends roughly the same angle from the eye — automatic LOD with **one
  continuous surface**. Rejected alternatives:
  - *Nested square LOD rings.* The standard geoclipmap. Needs T-junction stitching between
    levels, and the levels only stay nested if they share a snap granularity, which either
    forces the finest level to drift off the player or forces an L-shaped filler ring. A
    lot of machinery to reintroduce the seams the polar grid never has.
  - *One uniform grid, GPU-displaced.* Fast, but it puts a second copy of the height field
    in a shader, which LAWS §4 forbids and for good reason.
  - *One uniform CPU grid, large enough to never move.* Either small enough to have a rim
    or large enough that re-generation is unaffordable.

  Cost: 21,761 vertices / 43,360 triangles, three radial zones (uniform 0.45 u out to 14 u,
  then geometric to 420 u, then coarse geometric to 3200 u).

- **The re-centre snap is 4 u and it is invisible.** The *surface* does not change when the
  mesh re-centres — heights are a pure function of (x, z) — only the tessellation slides,
  and the near field is sampled at 0.45 u against a finest terrain octave of 9.5 u. Snapping
  at 4 u rather than 2 u halved the re-centre rate (26 → 12 per 900 frames at sprint) for no
  visible cost.

- **Four octaves, amplitudes 9.2 / 3.6 / 1.15 / 0.34 over wavelengths 168 / 71 / 27 / 9.5.**
  Worst-case combined gradient ≈ 0.44 (≈ 24°): rolling, walkable, no cliffs — the refs'
  register. Measured relief across the walkable corridor is −9.3 to +4.0.

- **No shadow maps.** Grey-box. A directional key with no shadow still models the slopes
  (the whole point of a raking pole-lit landscape), and shadows on an empty rolling
  landscape would cost a 4096² map to render nothing. Revisit when there is something to
  cast one.

---

## Atmosphere, sky and the horizon

- **The haze colour IS the sky function.** `hazeColor(p) = skyColor(normalize(p − eye))`.
  Not "a fog colour matched to the sky" — the same expression, evaluated along the ray to
  the fragment. This is [LOOK.md §4](LOOK.md) made unbreakable: there is no expression
  anywhere in the pipeline capable of drawing a line at the horizon, because both sides of
  it are one continuous function of direction. It also gets the pole lighting the haze in
  front of it for free.

- **The sky is a unit shell riding the camera, drawn without depth.** Its radius is an
  angular convenience, not a distance, so nothing can ever be "outside the sky" and the far
  clip plane only has to clear the ground.

- **The optical-depth integral is exact, and it was wrong first.** The original used the
  density at the ray's *average* height — fine for the near-horizontal rays that dominate a
  first-person frame, badly wrong for anything steep. The rim sweep found it: looking
  straight down from 1200 u, the average height is 600 u, `exp(−600/H)` is effectively
  zero, and the entire atmosphere vanished — near-black ground with no air in front of it,
  even though that ray passes through every metre of dense air near the ground. The exact
  integral through an exponential atmosphere,

  > τ = D₀ · d · exp(−y₀/H) · (1 − e^(−a)) / a,  a = (y₁ − y₀)/H

  gives ~30% dissolution for the same ray and reduces to the old form for horizontal ones.
  This is what "the realism lives in the physics" is supposed to mean in practice: the
  behaviour is right because the integral is right, not because a constant was fitted to
  the shots that happened to be in the shot list.

- **Scale height 64 u.** Small enough that 14 u of terrain relief produces a legible
  crest-vs-valley difference (~24% further sight from the crest), large enough that the
  world does not become airless the moment the camera leaves the ground.

---

## The light pole

- **The pole is not an object.** It is a term inside `skyColor`, which makes it
  simultaneously a sky feature *and* a lit haze mass — the far ground in front of it glows
  because the air in front of it glows. What lives in [`pole.ts`](src/world/pole.ts) is its
  other half: the directional key light that comes *from* it, retargeted at the witness
  every tick so the world reorients as you cross the valley toward it.

- **It grows as you approach, and that growth is the whole legibility argument.** Core
  angular radius is `atan(R/d)` from the live camera position. Walking toward it is legible
  because the destination opens up, not because a fog value changes.

- **It was a sun, twice, and the fixes are the interesting part.**
  1. *A smoothstep disc* rendered a hard-rimmed solar disc. A rim reads as an object's
     edge; a Gaussian has none, so what is left is a place that happens to be very bright.
  2. *A circularly symmetric Gaussian still read as a sun* — a round bright blob low on the
     horizon reads as exactly one thing. The fix is **anisotropy**: stretch the glow
     vertically (1.9× for the core) and the same maths becomes a luminous column standing at
     the end of the world. Ref 02's doorway and ref 05's golden pole are both vertical, and
     neither is a sun. The halo gets its own, gentler stretch (1.25×): sharing the core's
     smeared the warm halo all the way to the top of the frame and turned the cool zenith
     orange — the exact sunset read the anisotropy exists to prevent.

  This is the thesis working as a filter: *REAL LIGHT, UNREAL GARDEN.* The physics stayed
  physical; the shape got authored.

- **The wash term is deliberately weak (0.055).** A broad warm term across the whole sky is
  the fastest way to flatten the cool zenith the palette depends on and turn every frame
  into a sunset.

---

## The one substance

- **One `Particulate` class, two instantiations.** Sky and ground differ by four
  constructor arguments (count, gain, size attenuation, hazing). That *is* [LOOK.md §5](LOOK.md):
  from grass fleck to star is a change of arguments, not a change of system.

- **Instanced `Sprite`, not `Points`.** WebGPU point primitives are one pixel and cannot
  carry a size; three's documented path for sized marks is `Sprite` +
  `PointsNodeMaterial` + instanced attributes. (The first pass used `pointUV`, which
  compiles to `gl_PointCoord` and does not exist for sprite quads — `uv()` is correct.)

- **Additive marks are ATTENUATED by haze, never mixed toward it.** `material.fog = false`
  and the colour is multiplied by `exp(−τ)` instead. Mixing an additive mark toward the
  haze colour *adds* haze light on top of the haze already in the pixel underneath it, and
  distant dust would brighten as it receded.

- **The sky shell sits at 4000 u — behind the terrain — and that cost a very pretty
  accident.** At radius 1 it was inside everything, so stars drew straight over the hills
  and the horizon looked seamless in exactly the way ref 05 is seamless. It was a
  compositing trick. A seam hidden by painting over it is still a seam, and the moment a
  tree exists it becomes stars shining through a trunk. The shell went out past the ground
  mesh and inside the far plane, the depth test does its job, and the substance now has to
  cross the horizon honestly: sky marks above, ground marks below, meeting inside the haze
  band.

- **Ground dust is tiled, keyed by integer tile coordinate, and rebuilt incrementally.** A
  tile's content is a pure function of its coordinate, so it is the same specks whether you
  walk onto it from the north or the south. Slots are addressed `tx mod N`, so a tile always
  lands in the same slot and crossing one boundary invalidates one row — 7 tiles regenerate,
  not 49. That is what took the worst CPU frame from 15.4 ms to 7.7 ms: a terrain re-centre
  and a full dust re-tile used to be able to land on the same frame.

- **The dust field fades before it stops.** A finite field with a hard boundary is a rim,
  just a smaller one. Marks fade to nothing over the outer 34% of the field's half-extent,
  well inside where the tiles actually run out — and the fade is measured from the *camera*,
  because the field follows the witness.

---

## Value structure

- **Highlight roll-off is a hyperbolic shoulder, not a filmic S-curve.** An S-curve pulls
  the mid-tones down, and the mid-tone mass this charter asks for is placed by the palette
  and the lighting. The output transform's job is to *keep* it, not to re-decide it. The
  shoulder is identity below the knee, C1-continuous with it, and asymptotes to exactly 1.

- **Contrast is multiplicative.** See [LAWS §6](LAWS.md) — the additive form crushes
  everything below sRGB byte 40 and hides the damage behind the black lift.

- **The palette is authored cool with one warm destination.** A deep teal-blue sky against a
  warm pole is what makes the pole read as a *destination* rather than as illumination; it
  is also the structure of refs 02, 03 and 05. The first pass was authored much brighter
  (horizon luma ~149) and measured p50 144 against the references' 77 — a washed-out
  daylight frame with a narrow bright pole. Deepening the palette *widened* the pole
  (spread 96 → 161) without touching the pole's own gain.

---

## Known gaps, carried forward deliberately

- **Four of ten shots miss `p50 ≥ 55`, and all four are shots aimed away from the pole.**
  In a world with exactly one luminous destination and no garden content, a pose that
  excludes it has no luminous elsewhere — that is a structural consequence of an *empty*
  world, not a grade failure. It is not fixable by lifting the palette without dragging the
  pole-facing frames away from the references' register, which is precisely the
  compensating move [LOOK.md §6](LOOK.md) criticises v1 for. What closes it is content:
  near-field luminous marks, and more than one pole. Measured in detail in
  [`BASELINE-V2.md`](BASELINE-V2.md).

- **Saturation sits at 0.394 mean against the references' 0.524.** Real progress from v1's
  0.326, still short. The references are paintings with painters' chroma; closing this is a
  taste pass on the palette, not an engine change.

- **"At any time of the cycle" is currently vacuous.** There is no day/night cycle: nothing
  in this world is temporal, by design (it is what makes step-count independence hold). The
  no-rim claim is therefore proved across *poses* only. When a cycle arrives, the rim sweep
  gains a time axis and `verify.mjs` check C becomes a real convergence test rather than a
  tautology.

- **No shadows, no near-field detail, no garden.** All Phase 2.


---
---

# Phase 2 — the garden arrives

Dated **2026-08-02/03**. Everything below extends Phase 1 without renegotiating a founding
assumption: bit-identity, no rim, no history, one sRGB transform and the p95 budget all
still hold, and `verify.mjs` grew a fourth check rather than losing one.

## Part A · the long dusk

- **Time is ONE SCALAR, and everything is a pure function of it.** `Timeline` holds `t`
  and derives four sky colours, the haze scale, every pole's gain, the sky substance's
  brightness AND population, the dust gain, three light intensities and the grain phase.
  The alternative — integrating per frame — is a history, and a history is exactly what
  LAWS §2 forbids. This is the whole reason Phase 2 could add a moving world without
  weakening a Phase 1 guarantee. Full argument in [LAWS §8](LAWS.md).

- **`smoothstep` easing over 13 minutes, not linear and not ease-out.** The brief asks for
  imperceptible per minute and unmistakable over ten. Over the first minute the phase moves
  1.8% — under the threshold of noticing. Over ten it moves 85%. An ease-OUT would spend
  the whole change in the first two minutes (a sunset, not a settling); a linear ramp would
  be perceptible as motion at every moment. What we want is a world that is never seen
  changing and is always found changed.

- **The night is bought by the SURROUND, not by the poles shouting.** From dusk to deep
  night the sky drains from `#41626f` to `#16232c` at the horizon and the three lights fall
  by 5× — while every pole's gain rises only 1.4×. That ratio is the difference between a
  night and a night-time photograph of a lamp, and it is what LOOK.md §6 means by darkness
  that earns its pole. Measured: pole-wide's bright-pole spread goes 168 → 193 while its
  p50 goes 65 → 49.

- **Star POPULATION grows, not just brightness.** Each mark carries a seeded reveal value
  from its own suffix stream; a uniform threshold sweeps from 0.22 to 1.0 across the drift.
  Reveal is anti-correlated with the power-law brightness, so the anchors are the stars you
  see at dusk and the dust fills in behind them — which is what a sky actually does as the
  light goes. Doing this as brightness alone would have been a fade, not a nightfall.

- **`setTime` freezes the clock.** Non-obvious and load-bearing: `step(n)` advances `t` by
  `n/60`, so an unfrozen pin would capture `t = 0.2` and call it `t = 0`. See LAWS §8.

## Part B · the marks

- **Solid low-poly geometry, not point sprites.** v1's marks were authored for a distant
  near-overhead camera, where a camera-facing sprite is indistinguishable from a solid. v2's
  primary view is a witness at 1.6 m, and at that distance a sprite is a flat disc with no
  lit side and no shadow side — a clump of them reads as GRAVEL, the exact failure the brief
  names. A solid takes the warm key on one face and the cool secondary on another, and that
  two-tone-per-mark is most of what makes a clump read as foliage.

- **Octahedron (8 tris), downgraded from icosahedron (20).** At the sizes these are seen —
  a 0.03 m blade at 2 m, a 0.3 m crown dab at 6 m — the two are indistinguishable, and the
  octahedron buys 2.5× the mark budget for that non-difference. The pointier silhouette is
  if anything better for a blade of grass. 109,000 marks at 8 triangles is a scene; at 20 it
  is a decision about whether to have a garden.

- **ONE cloud, one draw call, four things.** A blade, a bush mark, a crown dab and a bloom
  are the same instanced primitive with different arguments. Ground marks and flora are two
  clouds only because they need different tile sizes and fade radii, not because they are
  different kinds of thing.

- **The fixed-arity rule** (a corollary of the suffix-stream law). Every per-item loop draws
  the SAME number of values from its stream whether or not the item exists. The tempting
  version — draw a position, test it against the density field, draw the rest only if it
  passes — is deterministic but brittle: the stream offset of item k+1 then depends on the
  density field, so nudging a density constant silently re-rolls every mark in the world.
  Fixed arity costs a few wasted `rng()` calls and buys a garden whose marks stay put while
  you tune where they grow.

- **The region field tints the TERRAIN, not only the marks.** A finite mark field has an
  outer edge, and an edge is a rim. Because `densityAt` also drives the ground's albedo, the
  marks are texture on top of variation that continues to the horizon — when the marks fade
  out at ~22 m the meadow they described does not.

- **Marks fade by shrinking, not by alpha.** They are opaque solids; 109,000 depth-sorted
  transparent instances would be a far worse trade than shrinking a mark that is a few
  pixels across anyway.

### The FP mark read — six iterations, and what each one was wrong about

This was the lane's real look question and it took the whole predicted number of passes.
The discarded variants, in order:

1. **Menhirs.** First pass: 12,740 ground marks at radius 0.05–0.17 over an 84 m field
   (1.8/m²). At 1.6 m they read as scattered standing stones. Two separate errors —
   density an order of magnitude too low, and *the scale constant is a RADIUS on a unit
   solid*, so every mark was double the size I had authored.
2. **Candy.** The bloom discipline was inherited from v1 unscaled (`BLOOM_LIGHT_CEILING`
   0.82, `BLOOM_SAT_CEILING` 0.78) and the anchor share was 0.34. In v1 those were rare
   accents on a near-black field; here ~7% of every mark in the world was a bright
   saturated dot. Blooms came down to L ≤ 0.62 / S ≤ 0.55 and the shares to 0.5%/1.8%/12%.
3. **Confetti crowns.** 95 marks of radius 0.32 in a crown of radius 3.3 fills 19% of its
   volume — a swarm, not a mass. The fix is not more marks: filling that volume finely
   enough to read at 4 m needs ~5,600 marks per tree. **A stipple made of discrete solids
   cannot be both a mass and fine-grained at first-person range**, and the references
   resolve it the way painters do — the interior is a mass and only the SILHOUETTE is made
   of marks. So crown mark size now falls with radial position: big dabs in the core that
   overlap into a body you cannot see into, small ones at the rim that are the stipple you
   actually read. Uniform-in-volume placement already puts ~70% of marks in the outer
   third, so most of what is drawn is rim.
4. **Lollipops.** Trunks ran to full height and poked out of the foliage. Now they stop at
   0.8 × height, inside the crown.
5. **Inside the foliage.** Trees at 4–8 m put the crown centre at 3.3–6.4 m, and a witness
   at 1.62 m ends up standing IN the canopy rather than under it — the under-canopy shot
   rendered 1 m octahedra filling the frame. Trees went to 6.5–11.5 m: headroom to walk
   under, and trunks that tower the way refs 03 and 04's do.
6. **LEDs.** `mix(luminance(albedo), albedo, EMBER_SAT)` does not broadcast a float against
   a vec3 the way it reads, so the ember stayed fully saturated and every lit mark was a
   pure green dot. `vec3(luminance(...))` fixed it; `EMBER_SAT` then came down to 0.34.

Two smaller ones worth keeping: the spawn moved from Phase 1's `(0, 90)` to `(-200, 148)`
because a probe showed the original landed in a bare patch (region density 0.10) — the
witness would have woken up in the least interesting square metre of the garden. And the
near-field mid-tone target was originally measured on a frame with the primary pole in it,
where it passed comfortably and proved nothing; re-aimed off every pole it is a real test,
and it still passes at 39.5% / 40.5%.

## Part C · groves

- **The corridor grove is AUTHORED, and says so.** Grove weight is coarse seeded noise
  through a hard threshold (28.6% coverage — blobs you walk into and out of). But the
  charter's Phase 2 test is that a canopy closes overhead on a natural walking line, and
  leaving that to a seeded field means re-rolling the seed until it happens — a worse kind
  of authoring pretending to be emergence. So one grove centre is placed by hand on the
  spawn→primary line, ~105 u out, and blended in with `max`. Everything below the centre —
  its trees, their draws, their marks — is as seeded as every other grove's.

- **`canopyOver` / `bestCanopySpot` are engine API, not test helpers.** "Is there a canopy
  overhead here?" is the charter's question asked directly. The under-canopy shot's pose
  comes from `bestCanopySpot`, so if the grove field ever moves the shot follows it instead
  of quietly rendering empty sky.

## Part D · plural poles

- **One destination, two rumours, differentiated by COLOUR TEMPERATURE.** Three equal
  lights would be three suns and no destination — worse than one. The primary keeps its
  gain, radius and warm gold; the rumours are dimmer, smaller, further, and cold blue and
  dusky rose, both drawn from the flora anchors so they read as other places in the same
  garden rather than as competing exits.

- **A second directional key.** One raking light models slopes beautifully and leaves every
  mark facing away from it a silhouette. The secondary comes from a different bearing and a
  different colour temperature, so a mark caught between them has a warm side and a cool
  side — a large part of what makes a clump of octahedra read as foliage.

- **"Anti-pole" is retired as a category.** Phase 1's anti-pole-wide measured p50 47 /
  spread 41. The same bearing is now south-rumour-wide at p50 54 / spread 67 at dusk. The
  gap Phase 1 reported as structural was structural — and content is what closed it.

## Part E · grain

- **Deterministic before it was visible**, and placed before the black lift. See
  [LAWS §10](LAWS.md) for both the mechanism and the v1 history that made it a law.

## Two bugs the determinism gate caught, and what they were

Both were invisible from JavaScript and both would have shipped without the gate.

- **Stale GPU instance data.** `under-canopy` was byte-identical from a cold boot and
  differed by 1,384,788 pixels when reached via another pose — with the CPU-side arrays
  hashing IDENTICAL in both. The mark clouds committed their buffers only when a tile
  rebuilt, and after the mesh had already been drawn the upload did not happen; marks whose
  `aMarkCentre` was stale computed a distance fade of 0 and collapsed to a point, so the
  failure mode was *silent disappearance* rather than corruption. Bumping `needsUpdate` did
  not help, and moving from `instancedBufferAttribute()` to the geometry-attribute path did
  not help; the 450-instance trunk cloud was unaffected and only the 81,500-instance cloud
  lost data, which points at a size-dependent path in the backend rather than anything this
  codebase can assert about. **Resolution: commit unconditionally every tick.** ~7.5 MB per
  frame of unified-memory copy, measured at +0.1 ms on the frame's CPU cost. Correctness a
  gate can verify beats an optimisation the gate has already caught lying.

- **The ember broadcast** (see iteration 6 above) — caught by eye rather than by the gate,
  but in the same session and from the same habit of looking at what was actually rendered
  rather than at what the code said.

## Known gaps, carried forward deliberately

- **Four dusk wides sit 1–5 points under `p50 ≥ 55`** (east-rumour 53, south-rumour 54,
  dusk-band 51, grove-walk 50). 109,000 dark solids standing on the ground subtract more
  light than the region tint adds back; the foliage band was lifted once already
  (L 0.12–0.37 → 0.17–0.46) and lifting it further starts to cost the deep-green register
  the palette is for. This is a taste pass on the flora palette, not an engine gap.

- **Saturation 0.424 (dusk) vs the references' 0.524.** Better than Phase 1's 0.394 and
  than v1's 0.326, still short. Same taste pass.

- **Highlights clip at 0.01–0.03% at deep night**, up from 0.00 at dusk, where the pole
  cores sit inside the roll-off's shoulder. Under the reference corpus's own 0.00–0.01 for
  four of five, above it for ref 05. Not in the stated targets (only blacks are) and
  currently below the black-clip allowance by an order of magnitude, but it is the number
  to watch if pole gains rise again.

- **`star-field` and `sky-up` remain deep and pole-free by design** — the two shots that
  test what the sky does alone. At night they sit at midtone 0.6%/0.5% with spread 34/19.
  Ref 05 sits at 16% and 190, and the difference is that ref 05 has a golden pole IN the
  frame. These poses deliberately have none.

- **No shadows.** A 109,000-instance shadow pass is the obvious next perf question and the
  obvious next look upgrade — dappled light under a canopy is most of what makes a grove
  read as a place. Phase 3.

---

# Phase 2.5 — the look pass

Dated **2026-08-03**. A look-dev lane, not a feature lane: four workstreams driven by a
walk through the Phase 2 garden, every one of them judged on A/B contact sheets and
harness numbers rather than on recollection. Nothing below renegotiates a founding
assumption — bit-identity, no rim, no history, one sRGB transform and the p95 budget all
still hold, `verify.mjs` still reports 56/56, and the four things the walk confirmed
working (grove scale and spacing, the green register, overall dusk brightness and
contrast, ground-grass presence) are all measurably intact or better.

The lane added one law, [§11](LAWS.md), and amended four.

## The tools this lane needed first

A look decision taken one build at a time is taken against a memory of the previous build,
and a memory of a picture is not evidence. So:

- [`src/lookdev.ts`](src/lookdev.ts) — query-string overrides for every decision this lane
  makes, each defaulting to the shipped value (LAWS §11). Two builds of the same world
  differing in exactly one thing, through the same harness, at the same seed and `t`.
- [`tools/ab.mjs`](tools/ab.mjs) — capture N variants × M poses × K times, compose one
  side-by-side sheet per pose with `levels.mjs` statistics printed under each cell.
- [`tools/grain.mjs`](tools/grain.mjs) — differences a frame against the same frame with
  no grain and reports σ in output bytes, at capture AND at viewing scale.
- [`tools/easing.mjs`](tools/easing.mjs) — captures a pose at every simulated minute and
  reports what actually moved between them.
- [`tools/crop.mjs`](tools/crop.mjs) — a 1:1 window. Softness is a decision about pixels,
  and a 2560-wide frame shrunk to fit a screen has already thrown away the edges the
  decision is about.

## Part A · softness — four directions, one shipped

**The finding.** The marks read as hard geometric solids — "too sims" — against a charter
whose register is pointillism. The 1:1 crops made the diagnosis obvious and it was not the
one the brief's framing implied: **the solid was never the problem.** Three separable
RENDER decisions were, and a fourth thing was geometry:

1. **The flat facet normal.** `OctahedronGeometry(1, 0)` shades in eight discrete plateaus
   with hard creases between them. At a 0.5 m crown dab seen from 4 m that is not a leaf,
   it is a cut gem.
2. **The Lambert terminator.** `max(N·L, 0)` draws a hard curve across every mark, and
   109,000 hard curves read as 109,000 edges.
3. **A broad specular lobe on a flat facet.** At roughness 0.9 the GGX lobe on a plate is a
   FLASH — it is what made `grove-walk`'s crowns read as scattered glass chips. Pigment
   does not do that.
4. **The crown was not a mass.** 90–160 dabs at a 0.52 m core radius in a ~37 m³ crown do
   not overlap; they stand apart, and a 1 m flat plate against sky is the most conspicuous
   mark in the frame.

**The four directions, as built.** All four are still runnable (`?mark=…`); the sheets are
in [`shots/ab/softness-*.png`](shots/ab/).

| direction | what it is | verdict |
|---|---|---|
| `facet` | Phase 2's mark, unchanged. The control. | Crystalline. Facet creases legible at 1:1, specular flash on every crown dab. |
| `soft` (b) | Spherical normal + wrapped diffuse + no specular + post stack. | Kills the crystal read entirely. Silhouettes are still straight lines between two vertices. |
| `sprite` (a) | Camera-facing quad, sphere-impostor normal, feathered radial alpha, size-attenuated. The literal painter's dab. | **Right for crowns, wrong for the world.** A billboard has no orientation, so the vertically squashed ground marks became rounded PILLS — the grass stopped being blades. It also flattens the tuft and bloom silhouettes into one shape. |
| `hybrid` (c) | `soft`, plus a per-mark silhouette feather: narrow band on crown cores, wide band on rims, grass tips, tufts and blooms. | **SHIPPED.** Soft gradient shading with soft edges, and the blade keeps its taper. |

**What each fix is.**

- **The spherical normal** — `normalize(positionWorld − aMarkCentre)`, transformed to view
  space. The same eight triangles, shaded as the ball they are standing in for. One
  `normalize`, and it removes the single loudest tell. Getting the SPACE wrong here is
  silent: the world still renders, lit from a bearing that swings with the camera.
- **Wrapped diffuse, no specular** — a `PhongLightingModel` subclass with
  `(N·L + w)/(1 + w)`, `w = 0.55`. Normalised by `(1 + w)` rather than left unnormalised,
  so wrapping REDISTRIBUTES the mark's light around the terminator instead of adding light
  to the frame. That is what let the softness pass leave the endpoint grades where they
  were: a softer mark is not a brighter one. Extending three's lighting model rather than
  faking light in the material keeps ONE light rig — the alternative is re-implementing the
  long dusk in a second place, and the second place drifts.
- **The silhouette feather** — alpha ramps in from the mark's own silhouette over a band
  measured in facing ratio (`N·V`), delivered by **alpha-to-coverage** rather than
  transparency. That is the whole answer to the brief's overdraw warning: A2C turns alpha
  into MSAA coverage, which is order-independent, depth-correct, and stays in the opaque
  queue with depth write. 109,000 sorted transparent instances would have been the
  expensive version of a worse picture.
- **The crown re-balance** — 1.6× the dabs at 0.58× the core radius (150–260 at 0.30 m).
  Phase 2 explicitly refused this ("the fix is not more marks") and was right at the scale
  it was arguing about; at this scale the interior finally closes into the mass the
  argument always claimed it was. It costs ~320,000 triangles, priced in BASELINE-V2.

**Two mistakes worth keeping, because both looked correct in the diff.**

1. **The feather as a depth, not a width.** The obvious way to write a per-mark feather is
   `mix(1, smoothstep(0, F, facing), feather)` — lerp the opacity toward opaque. That makes
   a half-feathered mark a *translucent card with a crisp outline*, which is worse than not
   feathering it at all. The attribute has to interpolate the WIDTH of the band:
   `smoothstep(0, mix(MIN, MAX, feather), facing)`.
2. **Feather 0 on crown cores.** The first hybrid gave cores no feather at all, on the
   theory from Part B that the interior is a mass. A core dab seen against SKY rather than
   against its neighbours is the most conspicuous mark in the frame, and at feather 0 it is
   a hard-edged card — precisely the read the pass exists to remove. Cores get the narrow
   band (0.28 → 0.45 after the crown re-balance made them smaller), never zero.

**The post stack** (`?post=0` prices it out; sheet in [`shots/ab/post-grove-walk.png`](shots/ab/)):

- **Far-field defocus** — a Gaussian copy of the frame mixed in by view depth, ramping from
  a 0.16 floor to 0.72 between 26 m and 190 m. Not a bokeh DoF: there is no aperture in this
  world and no focus plane to justify, and the reference paintings do not defocus their
  distance so much as *stop resolving* it (ref 04's far trunks). It also does the one job
  MSAA cannot, which is stopping a field of 1–3 pixel marks crawling at the horizon.
- **Lens bloom**, named `LENS_BLOOM_*` and not `BLOOM_*` because in this world a *bloom* is
  a flower and that collision is the kind that survives a rename and lands in the wrong
  constant a year later. Fed the DEFOCUSED image deliberately: a bloom struck off the sharp
  frame re-sharpens the very edges the defocus just softened.
- Both run in **linear HDR before the tone transform**, which is now written into
  [LAWS §5](LAWS.md). Both are pure functions of the frame — no accumulation, no
  reprojection — so the determinism gate covers them for free, and TAA-class antialiasing
  is excluded on principle rather than on taste.
- **Bloom strength was priced, not picked.** At 0.42 the deep-night `crest` frame clipped
  0.32% of its pixels white, an order of magnitude over Phase 2's 0.03%. 0.30 costs nothing
  measurable (spread 187 either way, mid-tone 48.2 → 47.6) and brings it to 0.25%. Only
  blacks are gated, but a highlight statistic moving 10× is a decision the first time and
  an accident every time after.

## Part B · near-field cosmic

The walk's second finding: the cosmic register lived only in the wide landscape. From the
ground the sky was full of it and the garden had none.

- **Drifting motes** are a THIRD instantiation of `Particulate` — the same class as the
  stars and the ground dust, differing in four constructor arguments and one new one. That
  is the strongest statement of ONE SUBSTANCE the engine makes: from grass fleck to star to
  firefly, one implementation.
  **Their motion is closed form in `t`**, three sines about a seeded anchor with two
  incommensurable periods. Not a nicety: motes are the first thing in this world that moves
  on its own, and the obvious implementation — a velocity integrated per frame — is exactly
  the history LAWS §2 forbids. `verify.mjs` check C would have caught it (12 steps ≠ 60
  steps at a pinned `t`) and check D would have caught it twice.
  **Population is a function of the dusk**, sweeping 0.16 → 1.0 across the drift, the same
  device the star field already uses one field lower. A few motes greet you at entry and
  the air is full of them by deep night — the arc rewards staying.
- **Canopy dust** lives in `flora.ts` rather than `substance.ts`, for the same reason
  `canopyOver` does: the flora builder is the only thing that knows where a crown is, and a
  second place that thought it knew would be a second source of truth for tree positions.
  It extends the star-speck particulate into the crown volumes, so ONE SUBSTANCE now
  includes the vault instead of stopping at the ground and resuming at the sky.
- **The luminous few** are gated per OBJECT, not per mark, and that is the entire decision.
  `ANCHOR_SHARE_BLOOM` already lights 12% of the dabs in every bloom patch and 12% of a
  patch reads as glitter; one patch in seven where every dab is lit reads as *a light in
  the garden*, which is the thing the near field did not have. Same for crowns: ~5.5% of
  trees, and even those light only 40% of their own dabs, because v1's law still governs.
  The higher ceiling is a **second constant** (`EMBER_LUMA_CAP_LUMINOUS`, 0.66) carried
  per-mark rather than a raised version of the first — raising what a lit leaf may do and
  raising what a lit tree may do must not be the same edit.
- **Three new suffix streams** (`floraLumen`, `canopyDust`, `moteTile`/`moteDrift`), none of
  them appended to `floraTile` or `floraColor`. Those two decide where every tree, tuft and
  dab in the world stands; inserting a draw into either would have re-rolled the whole
  garden to add a glow to eight of its flowers. The `lumen` stream draws one value per
  species SLOT including the tufts, which do not use it — so adding luminous tufts later
  cannot re-roll which blooms glow.

## Part C · the grain audit (Part E of the Phase 2 brief, re-opened)

**What shipped in Phase 2: the mechanism, correctly, and an amplitude nobody had measured.**

The seeded virtual-clock grain did ship. `floor(t · GRAIN_HZ)`, discrete steps of the
virtual clock, placed before the black lift, deterministic from birth exactly as
[LAWS §10](LAWS.md) claims — and check C of the determinism gate has been silently proving
it every run since. Nothing about the mechanism was wrong.

**What was wrong is that it was invisible, and the law had no way to say so.** Measured
with `tools/grain.mjs` at the shipped configuration (DPR 2, `kneel-marks`, t = 0):

| preset | Phase 2 amplitude | σ @ capture | **σ @ viewing** |
|---|---|---|---|
| `LIVE` | 0.028 | 1.87 bytes | **0.91 bytes** |
| `STILL` | 0.062 | 4.11 bytes | **1.88 bytes** |

**0.91 bytes is below one step of the 8-bit output the grain is dithered into.** Phase 2
shipped a film grain that was, at the resolution it ships at, arithmetically incapable of
being perceived. Two independent causes, and both had to be fixed for the number to move:

1. **The amplitude was set by reading the shader.** `0.028` scaled by `c^(1/3)` in linear
   is a defensible-looking number and it was never differenced against an ungrained frame.
2. **The grain was authored in DEVICE pixels.** At DPR 2 its period was half a CSS pixel,
   so the display's own downsample averaged four independent samples and halved σ before
   anyone looked — the 1.87 → 0.91 column above is exactly that, measured both ways.

Phase 2.5 quantises the seed to a CSS pixel (`grainPixel`, driven by the renderer's pixel
ratio) so the constant means the same thing at DPR 1 and DPR 2, and re-sets both presets
against a measured target: **LIVE σ 2.2 bytes, STILL σ 4.8 bytes** at viewing scale.
LAWS §10 now carries the table, and the rule that an intensity constant which has never
been measured is a guess wearing a decimal point.

## Part D · the dusk easing

**The finding.** 0–40% of the drift is a near-dead zone; 40–100% is right. That is exactly
the shape of `3x²−2x³` seen from inside: `smoothstep` has zero derivative at 0, so the
first minute of a thirteen-minute arc moved the phase 1.8%.

**How the A/B was judged.** `tools/easing.mjs` captures one pose at every simulated minute
and reports the per-minute change. The headline metric is deliberately NOT Δp50 — a curve
can hold the median still while the whole upper half of the histogram moves, and the eye
reads that as change — but the total-variation distance between consecutive luma
histograms: *what fraction of the picture changed tone at all since last minute*. The
brief's target is a shape, so the summary is min, max and their ratio.

| curve | minute 1 | quietest | loudest | **max/min** | entry mid-tone (`east-rumour`) |
|---|---|---|---|---|---|
| `legacy` — Phase 2's `smoothstep` | 0.86% | 0.86% | 5.17% | **6.0×** | 32.8% |
| `reanchored` — same shape, entered at phase 0.27 | 2.73% | 0.92% | 3.68% | **4.0×** | **27.0%** ✗ |
| `perceptual` — paced by measured sensitivity | 3.39% | 3.12% | 4.21% | **1.3×** | 32.8% |

(Entry mid-tone is identical for `legacy` and `perceptual` because both start at phase 0 —
they differ only in pacing. `reanchored` starts at phase 0.27, which is the whole of its
cost and the whole of its benefit.)

**Shipped: `perceptual`.** It wins the brief's stated criterion outright — no minute is
near zero, no minute dominates — and it does it without the cost re-anchoring turned out to
carry.

**What re-anchoring actually cost, and why it is the A/B's loser rather than its winner.**
Re-anchoring buys movement in the first minutes by SKIPPING the first quarter of the drift.
The state it skips *to* is 6–10 points of mid-tone mass below the graded dusk, and the
brief's own gate says entry must still pass the dusk targets after re-anchoring. It does
not: a decomposition run (`shots/ab/decompose/`) isolated every Phase 2.5 change against
`east-rumour-wide` and `kneel-marks`:

| build | `east-rumour` mid-tone | `kneel-marks` mid-tone |
|---|---|---|
| Phase 2, reconstructed | 33.6% | 39.5% |
| + the crown re-balance | 33.0% | 40.0% |
| + soft marks and the feather | 32.4% | 36.6% |
| + the post stack | 32.8% | 36.7% |
| + the cosmic register | 32.8% | 36.7% |
| + the calibrated grain — **shipped** | **32.8%** | **36.4%** |
| ...and then re-anchored entry | **27.0%** ✗ | **26.5%** |

The entire Phase 2.5 render pass is worth **−0.8 and −3.1** points; re-anchoring alone is
worth **−5.8 and −9.9**, and takes `east-rumour-wide` under the 30% wide-shot target. It is
the only change in the lane that broke a gate.

That table is also the reason the reconstruction is trustworthy: the Phase 2 row measures
p50 45 / mid-tone 39.5 on `kneel-marks`, which is what BASELINE-V2 recorded for Phase 2
before any of this existed.

**How the perceptual curve is derived, and why that matters more than the curve.** Equal
steps of `phase` do not produce equal steps of measured change: the sky drains toward
black, so 0.05 of phase moves the histogram further at the dark end. `easing.mjs`'s sweep
of the legacy curve measures that sensitivity directly —

```
phase 0.04 → S 35.1 · 0.28 → 37.7 · 0.50 → 42.5 · 0.72 → 49.7 · 0.90 → 57.6
```

— a straight line `S(p) ≈ 34.0 + 26.2p`. The curve whose per-minute change is flat is the
one whose phase rate is `∝ 1/S(p)`, which integrates to a quadratic in `p` with one root in
range. The constants are the fit, not a taste, so the model is falsifiable: re-run the
sweep, re-fit, and if the fit has moved the curve moves with it.

**A guess that measured worse than the thing it replaced**, kept because it is the most
useful kind of A/B result: the first `perceptual` was a hand-picked ease-out exponent
(`k = 1.55`) applied on top of the re-anchoring. It fixed the front and made the last three
minutes worse than the dead zone it was fixing — **7.8×** spread, against the legacy
curve's 6.0×. Two errors compounded: a guessed exponent, and stacking two fixes for one
problem so neither could be judged.

## What Phase 2.5 did NOT do

- **No shadows.** Still the largest look gap and still Phase 3. The softness pass makes the
  case stronger, not weaker: a crown that now reads as a mass is a crown that would take a
  dappled light.
- **No change to grove scale, spacing, the green register, dusk brightness or ground-grass
  presence.** All four were confirmed working by the walk and all four are held or improved
  in the measurements (BASELINE-V2 §2).
- **The sprite direction was not deleted**, and neither was the re-anchored curve. Both are
  the A/B's losers, and LAWS §11 says a rejected direction stays runnable for as long as
  the document rejecting it is the current record.

---

# Phase 2.6 — refinement: curvature, fineness, hierarchy

The walk's verdict on 2.5 confirmed the canopy shape direction and named one shared
diagnosis under four symptoms: **too large, too straight.** Trunks were dead-straight where
v1's curved; crown dabs read as chips rather than stipple; every tree was the same size as
every other tree; and the ground layer read as "fragments of glass, not grass".

Four workstreams, one A/B each, all four shipped. What is NOT renegotiated, again: grove
scale and spacing, the green register, dusk brightness and contrast, the sprite rejection.

## Part A · trunk curvature — v1's belly-bow, ported as character

v1's trunks were swept tubes along a seven-point Catmull-Rom centreline
(`lib/spikeSkeleton.ts`, `lib/assemblies.ts`), and the curvature came from one expression:

```
bow(frac) = amp · ( sin(π·frac) + 0.6 · sin(2π·frac) )
```

The first term is a belly. The second is the **reverse curve**, and it is what makes the
shape read as *drawn* rather than as bent: it pushes the belly down toward the root and
turns the last fifth of the trunk back the other way, so a trunk has a direction of travel
and then a change of mind. Both terms are zero at both ends — v1's own note, at
`assemblies.ts:1813`, is that the sweep bends the trunk and never lifts it.

**The character ported; the implementation could not.** A swept tube is the right answer
when a tree is one mesh and the wrong one when 450 trunks share a single instanced draw. So
the expression moved into the vertex stage of that one draw, driven by a per-instance
`vec2` — the bow's peak displacement in world (x, z) — from a new suffix stream
(`STREAM.trunkBow`, LAWS §3). Cost: one attribute and about six instructions. The instance
count, the draw call, and `crowns[]` are all exactly where they were, and because the bow
is zero at the trunk's top the crown needed no re-derivation at all.

**Amplitude is a fraction of trunk height, gained by height.** `TRUNK_BOW_FRAC` 0.03–0.085,
times `TRUNK_BOW_HEIGHT_GAIN` 0.55–1.35 across the height distribution, so a sapling stands
up and an emergent leans out and comes back. Peak lateral displacement lands at 3–15% of
trunk height; v1's canopy trunks measured 8–14% on trunks a third as tall.

### The bug: a vertex-stage bend needs vertices to bend

The first build was correct in every part and displaced nothing. The attribute uploaded,
the shape function compiled, `imagediff` reported **0 of 4,096,000 pixels** changed between
`?trunk=bowed` and `?trunk=straight`.

Phase 2's trunk was `CylinderGeometry(0.55, 1, 1, 5, 1, true)` — **one height segment**. Its
only vertices are the two end rings, which is exactly where a belly-bow is zero by
construction. The bend was being evaluated at the two points where it is defined to be zero
and nowhere else.

Worth recording for how it was found, because it took four bisection steps and the first
three were wrong guesses about the upload path — the same suspicion the Phase 2 stale-GPU
bug had earned. What settled it was replacing the *whole* offset with a constant `vec3` and
watching 17% of pixels move: that proved `positionNode` was live, which left only the
shape, and `sin(π·axis)` is zero for every `axis` in `{0, 1}`.

Seven rings fixed it and **fourteen ships**, because at seven the bend is a legible polyline
at 1:1 — a kink at every ring on the trunks carrying the top of the amplitude range. 130
triangles on a mesh drawn 451 times: 59,000 in a scene of 3.3 million.

**The normal is not re-derived**, and that is an approximation rather than an oversight. The
bow is a shear; it tilts the surface by `atan(d·bow/d·y)`, under 9° at the steepest point of
a trunk, on a near-silhouette dark solid, under a wrapped diffuse that would not show it.

A/B: [`shots/ab/trunk-curvature-*.png`](shots/ab/), decided on the 1:1 crops in
[`shots/ab/crops/`](shots/ab/crops/) — at contact-sheet scale the two are nearly the same
picture, which is the same lesson the Phase 2.5 softness A/B recorded.

## Part B · dab size — fineness costs count, and the count is now derived

The rim shrinks most and the core least, because the rim is where fineness is read and the
core is where the mass lives: **0.09 → 0.055** (×0.61) and **0.30 → 0.24** (×0.80). Mean dab
area falls to 56% of Phase 2.5's.

**The count stopped being a draw.** Phase 2 and Phase 2.5 both drew crown mark count from a
flat range, independently of how big the crown was — which made *coverage*, the only thing a
stipple's read depends on, a random variable. At the Phase 2.5 ranges one 205-dab average
had to cover crowns varying 5× in silhouette area, so some crowns were solids and some were
mist. It is now solved for:

```
n = COVER · (crownR · crownH) / meanDabR²        meanDabR = core + (rim − core)·⅔
```

`⅔` is exact rather than fitted: uniform-in-volume placement makes `rad³ ~ U`, so
`E[rad^1.5] = E[√U] = ⅔` — the expected value of the exponent the size ramp already uses.
`crownNU`, which used to *be* the count, becomes its ±12% jitter: same stream, same arity.

**`COVER` is 2.0 and Phase 2.5 measured 1.52, and that is not a drift.** Holding coverage
constant while shrinking the dab does *not* hold the read constant. For random placement the
uncovered fraction is `exp(−coverage)` at any dab size — 22% either way — but with big dabs
those holes are few and large, which reads as mass with gaps, and with small dabs they are
many and small, which blurs to a uniform 78% grey, i.e. a translucent crown. Recovering the
mass at the finer grain is what the extra coverage buys, and it is why the mark count rises
**1.78× for the size change and 2.3× in total**.

That is the Phase 2 finding restated, and the brief predicted it: **fineness costs count.**

### What it cost in the grade, measured

Reverting one knob at a time on `grove-walk` at dusk (`--look`, one boot per variant):

| build | p50 | mid-tone | bright-spread |
|---|---|---|---|
| Phase 2.5 | 55 | 33.6% | 160 |
| 2.6 with `crown=phase25` | 54 | 32.2% | 151 |
| 2.6 with `trees=uniform` | 52 | 32.5% | 137 |
| 2.6 with `grand=0` | 52 | 33.1% | 121 |
| **2.6 shipped** | **52** | **31.8%** | **137** |

The crown refinement is the largest single cost — 3 points of p50 — and the mechanism is
not a lighting change: a denser canopy occludes more bright sky. Sweeping `COVER` from 1.7
to 2.0 moved p50 by less than one byte, which says the same thing from the other side. It is
structural, it is what the brief asked for, and `grove-walk` still clears the 30% wide-shot
gate with 1.8 points to spare — the tightest margin in the fourteen.

## Part C · size hierarchy, and the grand tree

### The distribution, not the range

Sizes were too uniform, and the cause was not the range. Height, crown radius and crown
height were **three independent uniform draws**: a flat distribution has no tail, so nothing
towered, and independence meant a short tree could carry a wide crown. A grove of that is
one tree drawn many times with jitter.

Both are fixed without touching a draw *order* — only what the mapping does with a value
already drawn, which LAWS §3 has nothing to say about:

- height is skewed, `lo + (hi−lo)·u^1.7` over **5.5–13.0 m** — median 7.8, a 2.4× spread
  **with a tail**, against Phase 2.5's 1.8× with none;
- crown and trunk are scaled **by** that height, allometrically: crown radius `^0.6`, crown
  height `^0.5`, trunk radius `^1.15`. A tall tree is proportionally slimmer in the crown
  and thicker in the trunk, which is the shape refs 03 and 04 draw.

**`TREE_HEIGHT_REF` is the distribution's median, not its range midpoint**, and the first
value was the midpoint. With a skewed distribution those are far apart, so "scale 1"
described a tree that barely existed and every ordinary tree carried a crown scaled *down*
from it. It is a correctness fix and the measurement says so: moving it changed
`grove-walk`'s p50 by less than a byte.

**The dab scales with the tree, at an exponent below the invariant.** `0.55` is the value at
which crown area and dab area scale together exactly, so mark count per tree comes out
constant — free hierarchy at a fixed budget, and it was tried first. It is also wrong, for a
reason only a frame shows: *"bigger trees are further away"* is true of a population and
false of the tree you are standing next to, and in `grove-walk` the tallest tree in frame is
also the nearest. At 0.55 its dabs came out **larger than Phase 2.5's**, in the middle of a
pass whose whole complaint was dab size. **0.4** ships.

### The grand tree

v1's taste anchor: one tree, markedly larger than anything else, on the spawn→primary-pole
sightline where the corridor grove already is. It is the third kind of landmark this world
has — the poles are a destination you never reach, a grove is a place you walk into, and
this is a thing you walk **under**.

26 m tall, a 12.7 × 12.3 m crown of **seven lobes** on a shell about the trunk top (v1's
canopy crown, at scale — one ellipsoid this size is a balloon; seven overlapping ones have
incident and shadow in the silhouette, which is what a canopy read from below actually is),
22,000 dabs, its own bowed trunk, and its own dust so the biggest crown in the world is not
the only one with no lit air in it.

**It is not a species and not a tile.** There is exactly one, at one authored position, so
it is built once at construction from its own stream and drawn always — the same status the
poles have, and for the same reason: a landmark that is a random draw is not a landmark. Its
own class rather than a special case in `buildTile`, for three reasons that all follow from
being singular: it never rebuilds (so path independence is trivial rather than maintained),
it is never retired (the flora tiles reach 65 u and this is meant to be seen from across the
garden), and 22,000 dabs inside a tile's capacity would be replicated across all 25 slots
with 24 copies empty.

`GRAND_CLEARING_R` suppresses ordinary trees within 5 m. Not realism: a landmark needs the
room that makes it read as one, and 18-per-tile grove density will otherwise stand a 6 m
tree in the middle of the shot.

**It stands 7 m off the sightline, not on it.** On it, at (−193, 44), it blocked the primary
pole in `grove-walk` — a landmark that eats the destination. Seven metres across puts it
about 15° off axis, where it frames the pole instead.

### The luminous share is not portable between layers

The grand crown was, briefly, a lamp with leaves painted on it. `LUMEN_CROWN_MARK_SHARE`
(0.4) was set for a crown of ~300 dabs, where it lights about 120. Applied unchanged to a
crown of 12,000 it lit 4,800.

This is **exactly** the failure LAWS §9 already records for the ground layer — "the same gate
that reads as sparks up a tree reads as fairy lights in the grass" — met a second time, from
the other direction. The fix is the same shape: its own constant,
`GRAND_LUMEN_MARK_SHARE = 0.012`, lighting ~145 marks, which is the same *absolute* presence
a luminous ordinary crown has in a crown forty times the size. §9 is amended to say the rule
out loud, because twice is a pattern.

The lumen draw stays in the stream even though the grand tree is now always one of the
luminous few. A stream's draw order is law whether or not today's code reads the value.

### The vault, and a shot that had stopped testing anything

The `under-canopy` pose aimed along a hand-picked offset — `(−1, +26, −7)` from wherever
`bestCanopySpot` landed. That was fine while the canopy was a uniform field of 3 m crowns:
any bearing found one. With a 13 m crown overhead it stopped being fine — the offset pointed
at the sky *beside* the vault, and the shot went on rendering perfectly while testing
nothing. It now asks `canopyOver` which crown is over this spot and aims into it, which is
the same move `bestCanopySpot` already was (LAWS §7): derive the pose, do not type it.

`Flora.canopyOver` and `bestCanopySpot` see the grand tree's lobes as well as the tiled
crowns — a landmark the query could not see would be a landmark the shot list quietly
stopped aiming at.

## Part D · the grass — "fragments of glass, not grass"

The diagnosis was four things, and the three directions differ in how many they fix:

1. **the shape** — a vertically squashed octahedron is widest at its *middle* and points at
   both ends. That is a crystal. A blade is widest where it leaves the ground.
2. **the straightness** — every blade a rigid spear.
3. **the hard tip** — as opaque as the root, so it ends in an edge.
4. **the flat value** — one colour root to tip, so it never touches the ground it grows out
   of. It hovers.

| direction | fixes | verdict |
|---|---|---|
| `phase25` | none | the control |
| `fine` | 2, 3, 4, and attacks 1 by thinning at higher density | **lost** |
| `blade` | all four | **ships** |

`fine` is the brief's proposal on the existing primitive: half the width, 1.7× the density,
a seeded curve, alpha falling to the tip, a root→tip value ramp. At 1:1 it is unmistakably
better than the control and still reads as scattered *leaves* — the lozenge silhouette
survives everything done to it. That is the finding: **three of the four faults were
rendering and the fourth was the shape, and the shape is the one you cannot fix from the
shader.**

`blade` is a three-sided spike — `CylinderGeometry(0, 1, 1, 3, 2, true)`, radius at the root,
a point at the tip. Three sides rather than a flat quad on purpose: a flat blade is the most
faithful shape and it disappears edge-on, which in a field of 105,000 turns a fraction of
the meadow off at every camera bearing. A triangular prism always presents a face.

**Two height segments, not one** — the same lesson Part A learned, applied before it cost
anything. A blade with vertices only at root and tip cannot curve; it can only lean.

**The curve is read off draws the loop already made.** `tilt` is a signed lean over ±0.25 and
`rotY` is the azimuth it leans along; the bow takes both. A blade that curves the way it
leans is one gesture rather than two arguing, and it adds no draw to a stream that decides
where 105,000 marks stand. The shape is a **cantilever** (`frac^1.85`), not the trunk's
belly-bow: a trunk is pinned at both ends, a blade only at the root.

**The value ramp only ever darkens, and that is a law rather than a timidity.** LAWS §9 makes
`anchoredMarkColor` the one point where a seed becomes a colour; a ramp multiplying albedo
*above* 1 would be a second, later authority lifting marks past the lightness ceiling the
clamp exists to impose. Written as darkening it is not a colour decision at all — it is
contact shadow, the ground occluding the base of the thing standing in it — and "lighter tip
catching sky" is what the top of the ramp already is once the bottom is in shadow.

**It cost near-field value and was tuned back.** The first build ran `ROOT_SHADE` 0.40 and
`TIP_ALPHA` 0.20 and took `kneel-marks` from 36.4% mid-tone to 33.1%: a blade that is dark at
the bottom and dissolved at the top contributes less light than a solid shard. 0.70 and 0.34
ship, and the near-field gate clears at 33.1% and 36.2%.

A/B: [`shots/ab/grass-*.png`](shots/ab/) at kneeling distance, decided on the 1:1 crops.

## The performance episode, and what it says about the metric

The frame-cost gate passed throughout: **p95 9.0 ms** at 2.6× Phase 2.5's geometry. But two
things happened on the way there that are worth more than the number.

**A 2.7 ms per-frame cost, for 22,000 marks that cannot change.** The grand tree was
committing every tick, because `MarkCloud.commit`'s rule is to re-upload unconditionally —
which is not laziness, it is what the determinism gate forced after a tile rebuild landed on
the GPU only sometimes, invisibly. The precondition of *that* bug is a cloud whose contents
change after it has been drawn, and the grand tree has no such precondition: it is written
once, before its meshes are ever added to the scene, on the same build-once path
`Particulate` has used since Phase 1. It measured **2.7 of the frame's 3.8 ms of CPU** — more
than the other 366,000 marks in the world cost put together. Removing it took CPU p50 from
3.80 to 1.00 ms, and check B of the determinism gate is what makes that safe to *claim*
rather than merely plausible: it renders every shot after visiting thirteen others, and a
first upload that failed to land would show as a missing tree.

**A false bisection, recorded because the reasoning was the failure and not the tools.** Late
in the pass the profiler began reporting p50 **33.3 ms** — exactly 1/30 s, with CPU at
1.9 ms. Running the Phase 2.5 configuration through `--look` returned 8.3 ms, which looked
like proof that the regression was ours; bisecting pointed at `TRUNK_SEGMENTS` 7 → 14, a
change of 31,570 triangles in 3.3 million. That conclusion was **wrong**. Repeating both
configurations three times each, interleaved, put them at the same 8.3 ms: the machine had
been in a transient state, and the control had simply run after it cleared. A 1% geometry
change appearing to quadruple frame time should have been read as *implausible* before it
was read as a bisection result.

It leaves a real finding about the instrument. On a ProMotion display the frame-delta metric
is **bistable**: it reads 8.3 ms while the GPU makes the deadline and 33.3 ms when it misses,
and nothing in between. LAWS §7 already said rAF deltas cannot show headroom; the sharper
version is that they cannot show *margin* either, so "p95 9.0 ms" means "under 8.33 ms of
GPU, by an unknown amount" and not "half the budget spare". `__garden.cpuMs()` covers the CPU
side; the GPU side has no instrument in this harness, and that is now a named gap.

**`--look` never worked in the profiler.** `tools/README` has claimed since Phase 2.5 that
any tool accepts it. `profile.mjs` silently ignored it, so every attempt to price a look-dev
knob profiled the shipped build and reported a plausible number. Three identical answers in
a row is what exposed it. Fixed, and it is what made the per-knob cost table in Part B
possible.

## What Phase 2.6 did NOT do

- **No shadows.** Still the largest look gap, still Phase 3, and the case is stronger again:
  a canopy that now closes overhead is a canopy that would throw a dappled floor.
- **No distance-graded fineness.** The brief offered it as the escape hatch if fineness
  threatened the frame budget. It was not needed — and it is not free, either: a tile's
  content is a pure function of its coordinate, so grading it by distance from the camera
  would make content depend on where the camera was when the tile was built, which is
  exactly the history LAWS §2 forbids. It would need the tile grid to rebuild on ring
  change. Written down here so the next lane knows the escape hatch has a lock on it.
- **No GPU-time instrument**, so the frame budget's real margin is still unmeasured.
- **The losers stay runnable**: `grass=fine`, `grass=phase25`, `crown=phase25`,
  `crown=phase2`, `trees=uniform`, `trunk=straight`, `grand=0`.

---

# Phase 3A — the schema: world-from-description

The lane that builds everything except the LLM. A garden DESCRIPTION, a deterministic world
built from it, validation as the trust boundary, and six canonical gardens as the standing
corpus. The design argument is [`SCHEMA.md`](SCHEMA.md), written before any of it existed;
what follows is what changed, what was cut, and the three things that were only findable by
building it.

## The finding the lane turned on

Phase 2's fixed-arity rule was written as a determinism precaution: every per-item loop draws
the same number of values from its stream whether or not the item ends up existing, so that
nudging a density constant cannot re-roll the world. Building a schema on top of it revealed
that it is also **the thing that makes a garden describable at all**, and it is now
[LAWS §12](LAWS.md):

> **THE ARITY IS ENGINE-OWNED. THE ACCEPTANCE IS PROSE-ADDRESSABLE.**

Every "how much of this grows" field is a multiplier on an **acceptance test**, applied after
the draws that decide where a thing would be. None is a count. Three things follow, and the
first is the one that would otherwise have quietly broken the suffix-stream law:

- `species.trees` and `species.blooms` are drawn from the SAME `floraTile` stream, in order —
  18 trees, then 7 tufts, then 5 bloom patches. A field that changed how many trees were
  *drawn* would shift every tuft and every bloom in the world: a schema field for one species
  silently re-rolling two others. Because the multiplier scales only whether an
  already-placed tree is KEPT, turning the trees down leaves every bloom exactly where it was.
- A capacity is `slots × per-tile arity`, both engine constants, so **no description can
  allocate a buffer**. §4 below prices what that costs.
- "Denser than the field can express" arrives as a clamp with a reason instead of as an
  out-of-memory.

## What was cut, and why

The brief's instruction was that a field which cannot be honoured without violating a charter
law **is the wrong field**. Seven were cut. Each had been drafted.

| cut | why |
|---|---|
| `species.*PerTile` — counts | The finding above. A count changes stream arity and lets prose allocate. |
| `poles[].brightness` | LOOK §3 hierarchy. A schema that can say "two bright lights" can say "no destination". Rank owns gain; prose owns count, bearing and colour. |
| `mood.duskLength` / `.pacing` / `.entryPhase` | LAWS §8. The arc's pacing was set by MEASUREMENT — a fitted sensitivity model in `tools/easing.mjs` — and `DUSK_ENTRY_PHASE = 0.27` is on record as the A/B loser that broke a gate. A prose field for it would be a text box wired to the one knob already known to break the charter. |
| `palette.saturation` / `.lightness` / floors and ceilings | LAWS §9. The clamp is a contract applied at the one point where a seed becomes a colour, precisely so no path exists by which an out-of-palette value reaches a buffer. A schema field for the ceiling IS that path. |
| `terrain.*` | LAWS §4 and §7. `heightFor` is the single source of truth and the whole shot list is derived from it. The schema describes what grows; the seed describes the country. |
| `noRim.*`, fade radii, ground radius | LOOK §4 is charter level. `mood.air` is the only dissolution control and it is a DENSITY, never a distance, so it cannot reach a boundary. |
| `grandTree.position` | It is a landmark because of where it stands relative to the walk line and the destination. A coordinate in a description is a landmark that happened. |

## Byte-identity is bought by construction, not by tuning

The corpus contains the Phase 2.6 world expressed as a schema, and it renders byte-identical.
That is not a tolerance that was hit — there is no floating-point argument to make:

- every continuous field is a **multiplier or a bias whose authored value is exactly 1 or 0**,
  and `x * 1 === x` / `x + 0 === x` are exact in IEEE-754 for every finite x;
- every allometric exponent is written `Math.pow(h / H_AUTHORED, k)`, and `Math.pow(1, k)` is
  exactly 1 — which is why `STATURE_HEIGHT.towering` must equal `GRAND_TREE_HEIGHT`, asserted
  in `tests/authored.test.ts` rather than assumed;
- every discrete field is an **enum whose authored stop IS the shipped literal**. The anchor
  weights for `occasional` are the array from `palette.ts`; the placement for `{rank 0, n}` is
  `[-120, 34, -980]`.

That last one is why pole placement is a 24-entry table rather than `radius · (sin θ, cos θ)`.
The exact placement of the destination is a COMPOSITION decision — 1.8° above the eye at
spawn, so it reads as a place at the end of the world rather than as a sun — and a trig
identity would have re-derived it into something merely correct.

**The rule this produced, worth stating for the next schema field:** if a field cannot be
expressed as a multiplier at 1, a bias at 0, or an enum whose authored stop is the shipped
literal, it is the wrong shape, and `tests/authored.test.ts` is where that gets discovered at
the cost of one test run rather than one screenshot campaign.

## Three things that were only findable by building it

### 1. A default that was not the default it was defaulting FROM

`validateSchema(input, defaults)` exists so a fixture can be validated against ITSELF — so
`?fixture=minimal&schema={…one field…}` means "minimal, but". Every field honoured that
except `poles`, which reached past `defaults` to the AUTHORED three. A one-pole garden with a
malformed pole array would silently have been handed two extra destinations nobody described.

The corpus test caught it on its first run. It is a small bug with a general shape: a
fallback that is *usually* correct because the default usually IS the authored value, and
that only becomes visible when the two are deliberately different.

### 2. Bloom membership was a search over hue degrees

`isBloomHue` tested membership in a list of numbers. That is correct exactly while no two
palette registers share a degree — and the moment a warm foliage register and a pale accent
both wanted 108°, a leaf would have silently received the bloom floors and lightness ceiling.
The anchor table is ordered (four foliage, then three bloom), so membership is now an INDEX
and cannot be ambiguous. No collision exists in the shipped tables, so the authored world is
unchanged; the point is that the old form was one authored hue away from being wrong.

### 3. A spawn probe that answered the wrong question, twice

`tools/probe.mjs` re-derives "the densest open point with the primary pole ahead of it" — the
sentence Phase 2 used when it chose `[-200, 148]` by hand. Its first version swept ±320 u and
found genuinely better ground three hundred metres away: density 1.0, dead level, pole ahead.
It was the wrong answer, because `CORRIDOR_GROVE` is authored at (-193, 44) to sit on the walk
line **from the authored spawn**. A spawn 300 u away is a spawn with no grove on its walk
line, which silently retires the charter's vault test — `grove-walk` and `under-canopy` would
render perfectly, aimed at a stand of trees the witness has no reason to walk toward. That is
exactly the failure `makeshots.mjs` exists to prevent, arriving through the back door. The
search is now a neighbourhood of the corridor's foot.

Its second wrong answer was `minimal`. The score is a PRODUCT — dense × open × level × far —
so a candidate that fails any term fails outright, which is right, and in a world where
`cover: 'bare'` puts `densityAt` at zero everywhere it means every candidate scores zero and
the search "wins" with whichever corner it visited first: 85 u off the corridor, on the
steepest ground in the box. It now degrades to the corridor's foot and says so. When the
criterion has nothing to distinguish, the tie-break is the composition.

Confirmation worth recording: constrained to the corridor, the probe independently proposes
`[-210, 144]` for the authored world — eleven metres from the value Phase 2 chose by hand. It
is not taken, because moving it would move all fourteen poses of the one fixture whose job is
to be byte-identical.

## The corpus predicted itself wrong, which is the most useful thing it did

`SCHEMA.md` §7 was written before the six gardens were rendered and predicted that
`sparse-meadow` and `minimal` would MISS the dusk value targets, on the reasoning that an
emptier garden has less to catch the light.

Measured, `sparse-meadow` clears `p50 ≥ 55` in 7 of 14 frames against the authored world's 4,
and carries the corpus's widest bright-spread. `minimal` manages 5/14 and holds 32.5% mid-tone
mass. The mechanism is the one BASELINE-V2 has recorded since Phase 2.6 — *foliage occludes
sky, and sky is where the p50 lives* — arriving from the other direction. Phase 2.6 watched the
number fall from 7/14 to 4/14 while adding a canopy and a 26 m tree, and reported it rather
than tuning around it; the corpus ran that experiment backwards and got the number back.

So `p50 ≥ 55` is not a measure of whether a garden is graded. It is a measure of how much sky
is in frame. The prediction is left standing in `SCHEMA.md` above its correction, because a
guess that measured backwards is the most useful kind of result — it is the second time this
project has recorded one (the first was Phase 2.5's hand-picked easing exponent).

## The bug: a schema field that resolved, reported, and reached nothing

`mood.air` was inert for most of this lane.

`worldFor` computed `HAZE_DENSITY × AIR_SCALE[air]` correctly. `__garden.resolved()` reported
it. `tests/authored.test.ts` asserted it under `Object.is`. The fixtures declared it —
`maximal` misted at ×1.9, `minimal` clear at ×0.7. `atmosphere.ts` went on reading the constant
from `config.ts`. Six gardens rendered at one extinction; a tone table was computed from them
and a no-rim sweep published calling itself *"the thickest air a description can ask for"*.

It is [LAWS §11](LAWS.md)'s Phase 2.6 amendment one level up. That amendment: an override a
measuring tool silently drops **does not fail, it agrees with you** — found only because three
consecutive A/Bs returned the same number. A schema field wired to nothing is the same failure
with a longer chain and a better disguise, because unlike a dropped `--look` it is visible and
correct at every point you would think to check. **Being right about a value is not evidence of
being connected to anything.**

The check therefore cannot be *is the value right*; it has to be *does changing it change the
picture*, which is the only question that cannot be accidentally satisfied. `tools/reach.mjs`
moves one field across its full legal range and diffs the frame. All 19 fields now reach.

### And then the instrument lied about three of them

`groves.character` and `groves.scale` reported INERT at `grove-walk`, which stands at the mouth
of the AUTHORED corridor grove — blended in with `max`, so turning the seeded field off changes
nothing there. 170 u further out the same change takes trunks from 451 to 1. `species.blooms`
reported INERT everywhere: across its whole range it moves **61 marks of 0.03–0.07 m** through a
130 m field, and no single frame holds them.

The first was a framing mistake. The second is a real limit of a pixel instrument, and hunting
for a pose where the field happened to show would have been fitting the instrument to the
answer. So the tool reports three states — pixels moved, world moved but not this frame
(against `liveMarks`), neither — and only the third fails. **A negative result is only evidence
if the instrument could have produced a positive one**, which is this file's own rule applied
to a tool written to enforce it.

## The determinism gate needs an idle machine

One sweep of the six was run alongside a CPU-heavy image job and reported two failures:
`A/valley-floor` at **8 pixels, maxΔ 1**, and `D/crest` at 13. Re-run alone, both fixtures
passed 56/56 twice each.

Recorded rather than quietly re-run, because it qualifies a claim standing since Phase 1. The
failure signature matters: **an engine bug does not look like eight pixels at maxΔ 1.** Both
real ones this gate has caught were structural — a canopy that vanished, an ember that
broadcast — because history changes what is DRAWN. The honest form of the guarantee is that
byte-identity holds on a machine not sharing its GPU, and that the gate is an instrument with a
precondition, exactly as the frame-cost metric is.

## The heap measurement v1 was owed

`usedJSHeapSize` is GROSS: it counts everything allocated since the last collection, so a run
that churns 10 MB of scratch and frees all of it reports the same growth as one that leaks
10 MB. Phase 2.6 reported *"the heap grows ~10 MB across a run"*, named the flora tile build
as the suspect, and could not distinguish the two with the instrument it had.

`profile.mjs` now forces a collection either side of the window and reports both. Nine runs
across three fixtures: **retained growth is +0.4 MB in every one**, while gross ranges +2.1 to
+9.9 MB *within the same fixture*. The Phase 2.6 growth is a garbage RATE, not a leak — and
gross was never evidence of anything, because it varies 5× run to run on identical work.

The flags (`--js-flags=--expose-gc`, `--enable-precise-memory-info`) are taken by this tool
alone rather than added to `GPU_ARGS`, so the flag list that renders a gated frame is the same
list every time.

## What Phase 3A did NOT do

**The LLM.** No network, no prompt, no model, and the schema is deliberately the seam rather
than the world: when a model arrives it fills this contract and nothing downstream of the
validator learns that anything changed.

**A new look.** No light, no palette floor, no grade constant and no post-stack value was
touched. The two new sky registers and the three new foliage registers are additions to a
table, not changes to the authored one, and the authored world is byte-identical.

**Terrain from description.** Cut, deliberately (see above). The seed is the world.

**Any way for a description to make the world cheaper.** Arity is engine-owned, which is what
makes the schema safe, and it means `minimal` pays `maximal`'s bill. If a future lane wants a
description to buy back frame budget, that is a capacity decision and it needs a rule, not a
schema field.

---

# Phase 4 — the tending lane: the world changes around you

The design argument is [`TENDING.md`](TENDING.md), written before the code. This is what
building it found, in the order it was found, including the two things that stopped the
lane and the one that is still open.

## The correction the lane turns on

Phase 3B shipped a lobby. Phase 4 deletes it: **you enter the garden first, and tend it from
inside by speaking to it.** Everything else in the lane is downstream of that sentence, and
so is the hardest engineering in it — because a garden you are standing in is a garden that
has to CHANGE AROUND YOU, and Phase 3A had written, in as many words, that it could not:

> There is deliberately no `setSchema`: capacities, seeds, the anchor table and the sky
> endpoints are all read at construction, so a world that could be replaced in flight would
> be a world with a history (LAWS §2).

Every clause of that is still true. What this lane adds is not a way to REPLACE a world; it
is a second world ALONGSIDE the first, with a start time, and a set of pure functions of all
three: `world = f(t, schemaA, schemaB, tStart)`. The engine is still constructed once.

## The finding that made the transition affordable

Stated in TENDING.md §4.2 as a proposal and confirmed by building it:

> **Two gardens on one seed share every mark position.**

LAWS §1 split the seed from the schema — *the seed is the WORLD, the schema is the GARDEN
that grows on it* — so `heightFor` is seed-only, every mark's `(x, z)` comes from a seeded
stream, and every per-mark size and rotation comes from an engine constant. **Nothing a
description can say moves a mark.** It can only decide whether the mark exists and what
colour it is.

So slot *k* is THE SAME MARK in both gardens, the union of two gardens fits inside one
garden's buffers, and a transition cannot cost more instances than the densest garden it is
between. The brief's stated perf risk — *two partial worlds alive* — is real for exactly one
object in this world, the grand tree, whose stature genuinely moves its lobes; it gets
double capacity in the same cloud and no mesh is added to a live scene.

A law written for determinism in Phase 1 turned out, three phases later, to be what makes
the world revisable. That is the third time this has happened (§12 was the second).

## Two live 400s, and what they taught about constrained decoding

The minimal-diff law was to be a CONSTRUCTION rather than a behaviour: ask the model for a
PATCH, so fields it does not mention are untouched by a code path that does not exist. The
shape of that patch took two refusals from the live API to find, and neither was findable by
reading.

**A partial mirror of the schema, every group and leaf optional** — 25 optional parameters:

> *"Schemas contains too many optional parameters (25), which would make grammar compilation
> inefficient. (limit: 24)"*

**Flat, nineteen optional paths** — under the limit, and still refused:

> *"Schema is too complex." · "Grammar compilation timed out."*

Which is the actual lesson, and the limit was only its shadow: **an object with N optional
keys is a grammar over every ordered subset of N keys.** Optionality is what is expensive,
not size.

The shape that ships has NO optional fields at all — one required array of one required pair,
a nineteen-stop enum and a string:

```json
{ "changes": [ { "field": "species.blooms", "value": "1.1" } ] }
```

And it is better than either shape it replaced: a patch is now literally *the list of field
paths that moved*, which is exactly the vocabulary `diffFields` reports in and exactly the
vocabulary the tend corpus asserts in. One noun, three places. `tests/tend.test.ts` asserts
the format has no optional fields anywhere, so the shape cannot be walked back into.

## The prompt was wrong about the world, and the floor was being congratulated for it

Phase 3B's live run: **the floor rescued 42% of gardens — five of twelve — always at an
extreme.** That is not a floor working. It is a prompt describing a world slightly wider
than the one that exists.

v2 teaches the measured world: `regionScale` is a WAVELENGTH, the count of things growing is
**not monotone** in it, it peaks near 1.0 and collapses at both ends, and how far it can go
before it collapses depends on `cover`. The bands are transcribed into the prompt and
`tests/tend.test.ts` binds the transcription against `GROUND_MARKS` in both directions — a
band edge that does not plant fails a test rather than a garden.

Measured against prompt `4.1`, thirteen gardens: **`regionScale` rescues 5 → 0.**

And then the first v2 run found the half that was still missing. Bands taught, wavelengths
legal, and two of thirteen gardens still needed the floor to raise `species.grass` — the
model kept the wavelength legal and asked for less grass than that wavelength can carry. The
floor is `(cover, regionScale, grass)` JOINTLY, so teaching two thirds of it leaves exactly
that residue. The grass rule is the third third:

```
within 0.85–1.15   grass ≥ 0.4
anywhere else      grass ≥ 0.9
```

which is *exactly* sufficient at every measured wavelength inside every band — asserted over
the whole grid, not at the edges, because "nearly enough" is what a rule reasoned toward
looks like and the measurement was right there. **Rescues: 2 → 0.**

## Two tests stopped testing anything, and the prompt getting better is what exposed them

Both were written to be robust and both fired correctly.

`THE EMPTINESS PROMPT STILL PLANTS A GARDEN` carried a vacuity guard: the recorded answer
had to break the floor somewhere, or the test passed by asserting nothing. Against v2 the
live answer to *"nothing grows here"* is `bare`/1.1 with `grass: 0.4` — a legally sparse
garden — and the floor has nothing to do. The guard did not get deleted; it MOVED, off the
corpus and onto an answer written to be as empty as the response schema allows. The floor's
teeth are now proven by something no prompt improvement can take away.

The endpoint's floor-report test had the mirror-image history: Phase 3B pinned the exact set
of moved fields (a property of an authored fixture), Phase 4 made the fields stop moving. It
now sends a deliberately empty document through a mock and asserts the ENDPOINT's behaviour,
which is what it was always trying to say.

**An authored corpus lets you over-assert; a live one lets you under-assert.** Phase 3B found
the first. This is the second, and the fix is the same: assert the invariant, never the
answer.

## The coverage gap closed, and a second one closed itself

`palette.blooms: "frequent"` was Phase 3B's declared `KNOWN_COVERAGE_GAP`. The thirteenth
prompt (`the-cottage-border`) reaches it, and prompt v2 separates `frequent` from `abundant`
in words so there is a register to reach. `KNOWN_COVERAGE_GAPS` is now **empty** — and the
coverage claim itself got stronger, because it is now computed over every garden the gardener
has said, grown or tended: `light-behind` and `one-light` are the only two things in either
corpus that deliberately move a bearing.

## The transition, and the one line that broke byte-identity

A blade that shrinks toward its centre sinks into the ground as it goes; a blade that shrinks
toward its ROOT withdraws into it, which is what a plant that is not there yet looks like.
The obvious form is a second scaling about the root:

```
placed = root + (placed − root) · presence         ← WRONG
```

At `presence = 1` that is `root + (p − root)`, which is NOT exactly `p`. Subtract a large
number and add it back and the low bits of a small one are gone — so every mark in the world
moved by an ulp, and the identity gate reported **3,535 changed pixels** on the far-out
poses, where the coordinates are biggest and the cancellation worst.

The form that ships does the same thing in two exact pieces: `presence` folds into the
distance fade, which already scales about the centre (`fade · 1 === fade`), and the root
offset becomes a sink of `(1 − presence) · half-height`, which is exactly 0 when nothing is
being tended (`x − 0 === x`).

## And it was not enough — the authored world moved anyway

Recorded in full, because it is the lane's stop-and-report finding and the diagnosis is most
of its value.

`tools/identity.mjs --lane 4` reports **17 of 26 comparisons STRUCTURAL or UNCLASSIFIED**
against the immutable Phase 3A evidence: 55 to 3,535 pixels (0.00%–0.09% of a frame) at
maxΔ 2–30. The distribution of WHICH frames is the whole diagnosis:

| pose | signature |
|---|---|
| plan-down 400, plan-down 1200, orbit-max-alt, long-lens-horizon, high-anti-pole | CONTENTION only — ≤ 27 px at maxΔ 1 |
| eye-just-below-horizon, eye-exactly-horizon, far-out-north, far-out-east, cardinal ×2, deepest-bowl | STRUCTURAL |

Every failing pose is a low, long look ACROSS the ground; every passing pose is looking down
at it or past it. So it is the mark layer at grazing angles, where thousands of sub-pixel
marks alias against each other.

Three candidates were reverted independently and re-run, and none of them is the cause:

| suspect | reverted | result |
|---|---|---|
| the terrain's paired region tint | `--lane 4d` | 17 unchanged |
| `geometry.deleteAttribute('uv')` | `--lane 4e` | 17 unchanged |
| haze density and pole colours as uniforms rather than literals | `--lane 4c` | 17 unchanged |

The haze/pole revert is worth keeping anyway and it stayed: a TSL constant is emitted into
the shader source as a literal and a uniform arrives as a float32 upload, and the two are not
the same number in the last bits. Both now carry a **delta from the authored literal**, which
is exactly 0 when nothing is being tended. It was not the cause here; it would have been one.

What remains is the mark cloud's own material — the instance-buffer packing and the two
`mix`es that make a mark belong to two gardens. Which is to say: **the transition changed the
compiled shader, and a changed shader does not render the previous shader's pixels to the
bit, even where the arithmetic is provably identical.**

That is a real trade and it is Calvin's to see rather than to discover shipped. It is written
up in BASELINE-V2 §1 with the numbers, the bisection, and the two ways out.

## The completion pass, and the three bugs a picture found that a number could not

The lane's own gates were green when it stopped. Four of the items that finished it came from
looking at pictures, and three of them were bugs no counter would ever have reported.

**`great-tree` showed three identical frames.** The revision that ADDS AN OBJECT — the only
one in the corpus — transitioned into nothing visible. Underneath were three separate faults:

1. **A pose that had stopped testing what it claimed.** The triptych framed every revision on
   the destination, and the landmark stands at a FIXED authored position on the AUTHORED
   pole's sightline; in a garden whose light lies elsewhere it arrives behind the camera. This
   is precisely the failure `makeshots.mjs` was written to prevent, arriving through a tool
   nobody had thought of as a manifest.
2. **The wave never reached it.** The landmark is 105 u from the waking place, the wave's
   reach sizes a 4.83 s window, and its unclamped delay was 5.2 s — so it was scheduled for
   after the transition ended and never grew. **Anything beyond the wave's reach was
   unreachable**, and the only object in this world that far out is the one the corpus was
   built to test. Delays are now clamped to the window: the wave catches up at the far edge.
3. **And every transition would have silently reverted.** Found while fixing (2). When the
   window closed, `τ` dropped to idle — and `mix(a0, a1, 0)` is `a0`, the world you just
   LEFT. Going idle is now something the WORLD does when it is ready: `(B, B)` is installed
   everywhere, the tiles rebuild at the bounded rate, and only when the last one is
   single-world does the transition end. Invisible by construction, because at `τ ≥ duration`
   both representations render B.

The lane's gates all passed while (3) was live, and they passed honestly: every one of them
captures at a `τ` inside the window or asserts a schema. **A gate that never looks after the
end never sees a world that reverts after the end.** The triptych looked, because a person
looks at a triptych.

## The epoch, and why the answer was a protocol rather than a number

BASELINE §1 stopped the lane on `identity.mjs`. The resolution is [LAWS §17](LAWS.md), and the
shape of it is the argument: **a threshold would decide by arithmetic exactly the thing that
has to be decided by looking.** So `tools/epoch.mjs --judge` composes the three worst frames
as triptychs with a 1:1 crop of the window holding most of the difference — because 0.237% of
a frame at maxΔ 46 is invisible at thumbnail scale, and *invisible* is the entire question —
and a person says. Only then is an epoch declared, beside the old evidence and never over it.

Building the tool also corrected the lane's own report: BASELINE had said "maxΔ 2–30" from a
hand-parsed log, and the truth is a worst of 46 and a median of 4. A number read out of a log
by eye is a number nobody measured.

## `probeSpawn`, and the split that made it right

Phase 2 argued a spawn should not be found at boot, and that argument was correct — for the
six fixtures, whose manifests are derived from theirs. It does not cover a country with no
manifest. So: **a fixture's spawn is written down; a fresh country's spawn is probed.** On the
shipped seed the probe returns the recorded value unchanged, so nothing derived from it moves.

It counts marks rather than sampling a field, because the floor's two failures were both
"measure something near the quantity of interest". And its prediction is BOUND to the engine's
`liveGroundMarks` on every seed `tools/seeds.mjs` visits — 24 of 24 exact — because a second
reader of one law drifts unless something checks it.

## The share guarantee, restated where it lives

Phase 3B wrote *"the same garden, bit for bit, on every machine, forever."* Phase 4 measured
that the second half was an overreach: the WORLD is invariant forever and the PIXELS are
invariant within a deployed build. The correction is in GARDENER §0, LAWS §1 and the README —
at the claim, not in a footnote about the claim.

---

# Paint proofing — five levers auditioned, none adopted

*A look-dev lane. Nothing in it ships: every lever lives behind `?paint=` and defaults to
OFF, and OFF is not a lever at zero — it is **no shader node emitted at all**. The product,
the six-fixture corpus, every gate and the recorded identity evidence are exactly what they
were, and `node tools/identity.mjs --lane paint` is what says so. No epoch was declared and
none was owed.*

## The gate this lane is built around

LAWS §16 says identity is a property of the COMPILED SHADER rather than of the arithmetic in
it. That single sentence decided the architecture. The obvious way to add an optional lever
is a uniform the lever multiplies by, zero when off — and it would have changed the shader
source of every mark material in the world, which means an undeclared structural diff, which
means this lane owed an epoch for five directions nobody has agreed to.

So every lever is gated in JAVASCRIPT, at graph-build time:

```ts
if (PAINT.pigment.on) markColor = <the painted expression>
material.colorNode = opts.blade && axis ? markColor.mul(...) : markColor
```

With no `?paint=` in the URL, `markColor` is the same node object `albedo` always was, the
branch is not taken, and the graph that compiles is the graph that compiled before this file
existed. **26/26 byte-identical against epoch `tending`** — twenty-four adversarial rim-sweep
frames at both endpoints plus both contact sheets, at tolerance 0. The safety claim is a
construction, not a hope, and it is the same move Phase 4 used to keep `presence` exact.

## The stage is a test card, and deliberately not a seventh fixture

`?stage=swatch` is a world name that is NOT a garden ([`src/world/swatch.ts`](src/world/swatch.ts)).
Putting it in `FIXTURES` would have made it a seventh thing every gate, every corpus sheet and
every BASELINE claim had to have an opinion about, in a lane whose entire premise is that the
gates do not move. It gets its own door in the precedence block instead, above `?fixture=` and
the fragment, and no tool that predates this lane can reach it.

What the stage does is REMOVE, never add: no seeded groves, no landmark, no bushes, a thin
tree acceptance. There is no swatch mark-builder and no hand-placed geometry, because **a
lever judged on a rig the shipped renderer never draws is a lever judged on the rig.** The
palette, the air, the sky register and both lights are the shipped ones verbatim, so a mark
in the swatch is caught between the same key and the same cross-light as a mark in the
product.

`t = 390` — mid-dusk, not either authored endpoint. At t = 0 the sky is bright enough to
flatten a ramp's shadow steps against it; at `T_SETTLE` there is so little direct light left
that two quantisation steps and four are the same picture. Mid-dusk is the one moment in the
drift where a mark has a genuinely lit side and a genuinely dark one, which is the condition
all five levers are about.

## Two derived-pose failures, both worth keeping

The four poses are derived from the live stage (LAWS §7), and the crown-fill crop got it
wrong twice before it got it right. Both mistakes are the same species: **a pose derived from
a measured quantity is still a typed constant if the multiplier is typed.**

*First:* stand back `2.1 × r`. With `r = 3.15` that is 6.6 u — inside the crown — and the
window came back as a black tangle with the pole blown out behind it. Fixed by solving the
distance against the CROP's own angle rather than choosing a multiple:
`d = r / tan(fill · cropFov / 2)`.

*Second:* solving it for `fill = 0.76` put the whole crown neatly inside the window at 58 u,
and made every dab fourteen pixels across — a picture of a tree, and useless for four levers
that are all about what happens inside a mark and at its edge. `fill = 2.2` lands at 20 u and
a dab at ~84 px. The lesson is that "frame the subject" was the wrong requirement; the
requirement was *an interior a pigment field can be seen in*, plus enough silhouette to judge
an edge lever, and those are two different statements about the window.

*And a third, smaller one:* the aim was first lifted by `0.75 r` and put the crown out of the
bottom of frame, because `canopyOver` reports a crown's HORIZONTAL radius and these crowns are
flattened domes. It is expressed against the window's own half-height now — *put the crown's
centre 0.6 of a half-window below the axis* — which holds for a crown of any proportion.

The camera also stands PERPENDICULAR to the pole's bearing rather than beyond the crown from
it. That is not composition: `ramp` needs a light response to quantise, `edges` is explicitly
light-aware, and `pigment`'s temperature variance is invisible on a silhouette. A back-lit
crown would have shown three of the five levers doing nothing, and the sheet would have been
read as an answer.

## (a) `ramp` — dither first, quantise second

Three moves, and the order of the first two is the whole thing. The seeded noise is added to
the light term BEFORE the floor, not blended into the result after it — which is the
difference between a broken step boundary and a clean one with grain sprinkled over it. It is
scaled by `1/steps` so `dither` means the same thing at two plateaus and at four.

The plateaus are pinned at both ends (`floor(w·n)` clamped to `n−1`, divided by `n−1`), so
turning the lever up redistributes the mark's response instead of dimming it. Without the pin,
comparing two stops compares exposure as well as structure.

It acts on the DIRECT term only. The hemisphere fill carries the shadow side of every mark in
this world, and quantising that too would plateau the ambient bed — which is not a light
response, it is the floor of the histogram (LOOK §6).

**What the sheet says:** the weakest of the five on this stage. Legible on grass, where it
flattens blade shading and separates warm from cool; nearly invisible on crowns at any stop.
`strong` (two plateaus) reads as a loss of form rather than as authored steps. The dither is
working — there are no clean posterise edges anywhere on the sheet — which is the one thing
the implementation had to get right and did.

## (b) `pigment` — two noise samples, not one

Value and temperature are decorrelated on purpose. A single field would make every dark part
of a dab cool and every light part warm, which is a ramp arriving a second time under a
different name. Streaking compresses the sampling coordinate along the brush axis rather than
stretching the output — one dot product instead of a second noise evaluation. Rim raggedness
is a VALUE break-up, never an opacity one, because dissolving the rim is lever (c) and if both
did it the combination sheet could not say which was carrying the read.

The whole thing is a MULTIPLIER on the authored albedo. LAWS §9 is untouched:
`anchoredMarkColor` is still the one point where a seed becomes a colour, and this varies a
mark AROUND the colour it drew without being able to choose one. What it can do — and what
`strong` does — is push a clamped colour past the value floors the clamp exists to hold.

**What the sheet says:** a real read at 1:1 and almost nothing at walking distance. The
honest summary is that it buys its cost at crop scale and does not obviously buy it in the
wide, which is a finding about where it would have to be judged rather than a verdict.

## (c) `edges` — the half that cannot be an attribute

Phase 2.5 gave every mark ONE feather band chosen by the builder — a decision about WHICH
MARKS are soft. This is a decision about which PART of a mark is, and it is two multiplies on
the band that already exists: a per-side hash on a coarse lattice of the mark's own unit
sphere, and a light-aware term reading `paintKeyDir`.

The light-aware half is the reason this could not have been a per-mark attribute: the key is
re-measured from the witness every tick, so a lit edge has to become a shadow edge as you walk
around a tree. That is also why there is a uniform in `paint.ts` at all, and why `World.tick`
writes it only when this lever is on.

The band is clamped below 0.95. `smoothstep(0, band, facing)` never reaches 1 once `band`
passes unity, so an unclamped `strong` at 2.8× would have made every mark in the world a
translucent card on its shadow side — the exact failure Phase 2.5 identified and fixed by
widening the band rather than lowering the alpha.

**What the sheet says:** understated at every stop. The crown's polygon rims genuinely soften
and the blade tips dissolve, and at `strong` it is still tasteful — which means the stop table
is mis-centred for this lever, not that the lever is weak. If it goes further it should get a
wider range rather than a different implementation.

## (d) `stroke` — a redistribution, not a growth

The perpendicular component is divided by √(1+e), so a mark elongated 60% is 1.6× along the
brush and 0.79× across it and its silhouette area is close to unchanged. Without that, the
`stroke` column would also be a density column and the sheet would be comparing two things.
The taper is symmetric about the mark's centre — running the perpendicular scale from (1+t) to
(1−t) rather than shrinking toward one end — because a one-ended taper moves every mark in the
world half a radius along the flow field, and the whole picture slides.

`stroke` and `pigment` read the SAME flow field with the same parameters
([`FLOW`](src/world/marks.ts)), because two flow fields that disagreed would put a mark's
pigment across its own elongation, which is the one thing no painter does. Crowns get a short
wavelength and a real upward lean (growth direction); the ground gets a 26 u wavelength and
only a slight rise, so a patch of grass leans together the way grass on a slope does.

**What the sheet says:** by a distance the loudest lever, and the only one that survives the
wide. At `mid` the crown reads as directional brushwork; at `strong` it is a wind-blown streak
field and the mark language is gone. Highest payoff and highest risk, and the one that would
need the most careful stop if anything here were adopted.

## (e) `air` — the lever that fails, and says so clearly

Two halves. The sky variance is added UPSTREAM of the poles, which is the design: `skyColor`
is also `hazeColor`, so it lands in the sky and in the haze by the same expression along the
same ray, and there is still no expression in the pipeline capable of drawing a line at the
horizon. **LOOK §4 holds on every cell of the sheet** — that was the thing most at risk in
this lane and it is the thing the `sky-band` pose exists to catch. The poles are added after it
and deliberately not modulated: a light with a painterly mottle on it is a light with a fault
in it.

The haze half quantises the fog MIX and leaves `opticalDepth` exactly as it is, so the exact
integral, the height-awareness and the near-horizontal degradation are untouched. `round`
rather than `floor`, so both ends are pinned and the nearest plane is genuinely no air.
`transmittance` is deliberately NOT quantised — it is additive light surviving a trip, and
stepping it would band the stars and the ground dust into rings while the ground behind them
stayed smooth.

**What the sheet says: it does not work.** The planes do not read as a scene-painter's
distance planes; they read as POOLS — hard-edged blobs lying on the terrain like standing
water — and they do it at `mid`, at `strong`, and visibly even at `subtle` with twelve planes.
The diagnosis is in the construction: optical depth is a function of distance AND of height,
so a surface of constant τ over rolling ground is a contour of the terrain, not a plane
perpendicular to the view. A painter's distance planes are perpendicular to the view. Making
this lever work would mean quantising something else — most likely the horizontal distance
term alone — and that is a different lever, not a different constant.

The near-field rows are unaffected at every stop, which is the sanity check that the lever is
acting where it claims to.

## What the combination sheet found

- **`ramp:mid,pigment:mid`** — the two partly cancel. The pigment's value noise re-smooths the
  plateaus the ramp just cut, and the crown cell sits closer to OFF than either lever alone
  does. The headline pairing is the one that most needs re-tuning as a pair rather than as two
  levers that happen to be on.
- **`pigment:mid,stroke:mid`** — one gesture, not two. The shared flow field pays for itself
  here and this is the most convincing cell on the sheet.
- **`edges:mid,stroke:mid`** — two silhouette levers at once, and the mark language goes mushy.
  Predicted, and confirmed.
- **all five at `mid`** — the air pools dominate and hide the mark work entirely, which is what
  a broken lever does to a sheet.
- **all five at `subtle`** — the honest shipping candidate, and it reads as a slightly softer,
  slightly more varied version of the world we already have. Whether that is worth five levers
  is the question this lane exists to hand over, not to answer.

## Cost, and the one number that has to be read carefully

Measured INTERLEAVED and REPEATED (LAWS §7): the five levers at `strong` are indistinguishable
from OFF. On the swatch at t = 390, frame p95 34.2 / 34.2 ms off-vs-strong and CPU p95
11.9 → 11.5 and 10.6 → 10.7; on the authored world's `grove-walk` at the same t, 34.1 / 34.1
and CPU 11.3 → 11.6 with an off-repeat at 12.5. Every difference is inside the spread between
two runs of the same configuration.

The absolute number needs the §7 caveat and then some. The metric is bistable, and this
session's later runs sat in the 33.3 ms bucket for EVERY configuration including the shipped
world with every flag off — where an earlier run of the same swatch pose read 8.3 ms. That
bucket shift reproduces with paint off, so it is not this lane's and this lane does not
diagnose it; what the interleaving licenses is the comparison, and the comparison is flat.

## What this lane deliberately did not build

- **No adoption.** Not one lever is on by default, no stop was promoted, and `LOOK.md` and
  `LAWS.md` are untouched — there is nothing here for a law to be about yet.
- **No epoch.** The picture did not move, so §17's procedure was not entered.
- **No trunk paint.** Trunks opt out of all five levers the way they already opt out of the
  spherical normal and the feather. `stroke` in particular would shear a 9 m cylinder along a
  flow field and call it paint.
- **No sprite-build coverage.** `edges` and `stroke` reach the non-sprite path only. `?mark=sprite`
  is a rejected Phase 2.5 direction kept runnable by LAWS §11, and auditioning paint on it
  would be auditioning paint on a build nobody is choosing between.
- **No corpus sweep.** The levers were never rendered across the six fixtures. The swatch is
  the right instrument for a lever and the wrong one for a garden, and the corpus question only
  becomes worth asking about a lever somebody has decided to keep.

---

# Captures render headless — 2026-08-08

The harness opened a Chromium window on the machine it ran on, and that window took focus and
sat over whatever was underneath it. Two candidate fixes were tested in one session, against
one evidence set. One failed, one succeeded, and the failure is the more useful record.

## `--window-position` cannot move a window off-screen on macOS

The obvious fix is to launch the window at negative coordinates. It does not work here, and it
does not *nearly* work — macOS clamps every out-of-bounds value back onto the display:

| `--window-position` | where the window actually lands |
|---|---|
| `-9000,-9000`, `-4000,-4000`, `-2400,-2400`, `0,-2000` | **(0, 33)** — top-left, fully visible |
| `5000,5000`, `3456,2234`, `1728,1117`, `2000,100` | **(528, 77)** — fully visible |
| *(no flag)* | (22, 55) |

AppKit constrains the window frame to the screen and Chromium does not override it. So the flag
would have moved the window to a *more* predictable place over Calvin's work while reading, in
the diff, as a fix. **It was not adopted, and `GPU_ARGS` is unchanged** — a flag that does
nothing is still a flag in the list that renders every frame, and that list earns its
reproducibility by not moving.

## Headless is byte-identical, so the window is gone rather than hidden

Headless Chromium with the same `GPU_ARGS` reports the same adapter as headed — `apple` /
`metal-3`, no SwiftShader fallback — so the comparison is between two paths to the same GPU
rather than between two renderers. Four comparisons, all at tolerance 0, all on the 24
adversarial rim-sweep poses across both endpoints of the long dusk:

| comparison | result |
|---|---|
| headless vs epoch `form` (recorded headed) | **26/26** — 24 frames **and both contact sheets** |
| headless vs a headed control run, same session, same rig | **24/24** |
| headless vs a second headless run | **24/24** |
| headless vs epoch `tending` (superseded) | 4/24 — worst 39.4% at maxΔ 232 |

The last row is not a failure, it is the control that proves the others are measuring
something: `tending` was superseded by `form` earlier the same day, and 39% of the frame at
maxΔ 232 is the form lane's intended picture change. **An instrument that could not have
produced a positive result is not evidence** — this one demonstrably can.

So headless became the default in `launch()`, and every capture tool dropped its explicit
`headless: false`. The window does not need to be positioned, hidden or apologised for,
because it no longer exists.

## The one tool that stays headed, and why the claim stops there

`profile.mjs` still launches headed, and the reason is that **the evidence above is about
pixels.** Twenty-four frames byte-identical at tolerance 0 says nothing about frame cost or
retained heap against a real compositor and a real present path, which is the only thing that
tool measures. Adopting headless there would be extending a claim past what was tested, which
is the failure mode LAWS §7 exists to prevent. If somebody wants headless profiling, the way in
is to measure it, not to notice that the other nineteen tools switched.

## What would reopen this

A headed run disagreeing with a headless one, at any tolerance. That is a change of render
environment, which is epoch-class under LAWS §17 — not a flag to flip and move on. Both paths
stay runnable for exactly that reason: `identity.mjs --headed` re-runs the comparison rather
than working around it.

The lane directories are not kept. Five sweeps were rendered to reach this result and every
frame in them was byte-identical to evidence already on disk; 500 MB of duplicates is not a
record of anything, and the record is this section.

---

# The glass shipped without its blur, and a dev server could never have shown it

**2026-08-11, during the deploy of the design system lane to garden.nemi.studio.**

Every glass surface in `src/ui/` — the bar pill, the panel, the menu popover, the toast, the
select list, the dialog scrim — reached production as a flat translucent fill. No blur. The
stylesheets were correct, the tokens resolved, the computed style in a dev server said
`blur(16px)`, and the production computed style said `none`.

## What it was

`vite 8` minifies CSS with **lightningcss**, and lightningcss treats `backdrop-filter` and
`-webkit-backdrop-filter` as **duplicate declarations**. It keeps whichever is written last
and deletes the other. `src/ui/` wrote the standard property first and the prefix second —
the conventional order, the one every style guide teaches — so the property that survived
was `-webkit-backdrop-filter`, which **current Chromium does not implement**
(`CSS.supports('-webkit-backdrop-filter', 'blur(16px)')` → `false`).

Seven declarations, five files, one shipped design silently disabled.

It is not target-dependent. It happens at `esnext` and at every browser target tried; the
deduplication is unconditional.

## Why nothing caught it

**A dev server does not minify.** Every local check — the dev server, every gate in
`tools/`, every computed style anyone inspected by hand — ran against unminified CSS where
both declarations were present and the standard one applied. The fault existed only in the
built artifact, and only the built artifact ships. The determinism gates render the WORLD,
which is WebGL and untouched by any of this; nothing in the suite reads the chrome.

The general shape is worth keeping: **a gate that runs against the dev server is not a gate
on what ships.** This one was found by asserting a computed style on the live production
domain, which is the only place the two had ever differed.

## The fix, and why it is one line and not seven

`build.cssTarget: ['chrome111', 'safari15.4', 'firefox121']` in `vite.config.ts`, and the
seven hand-written `-webkit-backdrop-filter` declarations deleted from `src/ui/`.

The JS `target` stays `esnext` — it is a WebGL2 world and has no interest in older engines —
but the CSS target is a different question wearing the same word. It is not about what syntax
the browser can parse; it is the list lightningcss reads to decide which prefixes to WRITE.
`esnext` means "prefix nothing", which is why the hand-written prefixes were there in the
first place and why deleting them without naming a target would have been a second bug.

The build now emits both, prefix first and standard second — so even a future minifier that
deduplicates keeps the standard property. Output went from 7 declarations to 14.

**Prefixes are build output, not source.** A hand-written vendor prefix is a guess about a
browser, frozen at the moment it was typed, and it cannot be re-evaluated when the floor
moves. `cssTarget` can. Safari 15.4 is the floor because that is where `dialog` and `:has()`
land, both of which `src/ui/` uses; anything older cannot render this interface at all.

## What would reopen this

A glass surface computing to `backdrop-filter: none` on the live domain. The check now lives
in the live verification script rather than in a gate, because the thing it has to read is a
minified artifact served over the network — which is exactly what no local gate looks at.

---

## 2026-08-14 · THE CANOPY LANE — why the tree is full, why the flower is v1's, and why it shipped twice

Epochs `canopy-ship` and `flowers`. Numbers in [BASELINE-V2 §20](BASELINE-V2.md).

### A TREE IS FULL OR IT ISN'T PLANTED

Calvin's rule, and the reason `shareCrown` was replaced rather than tuned. Sharing was already
the second answer — the first was first-come, which gave the last trees in a crowded tile a
floor's worth of specks, and sharing made them thin *together*, which reads as density rather
than damage. What sharing cannot do is **stop**. There is no share so small that it refuses one,
so a tile wanting five times its budget rendered five times its budget's worth of trees at a
fifth of their coverage: 97.1% of the garden below the line its own coverage sweep had named as
the difference between a stipple and a mass.

`plantWhatFits` drops candidates until every survivor clears `CROWN_COVER_FLOOR`. The floor is
not a new number — it is 1.45, the bottom of the sweep `CROWN_DAB_COVER` was chosen from, looked
at once by a person and named as the thing that is not a mass. **The only threshold in this file
that was judged before it was needed.**

Which candidate goes is its own acceptance draw, most marginal first. Slot order was rejected
because a slot IS a lattice cell now and would print a 26 m grid across the garden;
cheapest-first was rejected on measurement, having moved the realised median height from 6.0 m
to 8.8 m by deleting the understory wherever ground was crowded.

### SPACING IS A FLOOR, NOT AN AVERAGE

Dart-throwing against a tile's own accepted trees does not work at these densities: 57% of a
tile's area is within a separation of an edge, and a tile cannot see its neighbour's trees
without becoming a second reader of its stream ([LAWS §4](LAWS.md)'s corollary). So the
separation is in the PLACEMENT — one candidate per cell of a lattice defined in WORLD space, so
two candidates in adjacent cells are far enough apart whether or not they share a tile, and
nothing has to be looked up to know it. Same two draws per candidate; only their meaning changed.

### THE FLOWERS WERE MINED, NOT DESIGNED — AFTER THREE REJECTIONS

The first flower pass was a dial pass: more of them, taller, a lantern. Calvin rejected it
against v1 running beside it — *"not even remotely close"* — and he was right for a reason no
dial could have reached. **Every part of the v2 flower was an order of magnitude too small and
one part was missing entirely.** v1's stem is 4× longer, its head 4× wider, its petal more than
10× longer, and it has a HEAD at all, which v2's did not.

So it was mined the way the landmark was mined, out of v1's `buildFlower`, and the four things
that mattered were about SHAPE rather than size: the stem is a swept curve; the head sits on the
CURVED TIP offset up the tangent, so a bent stem cannot detach the bloom; petals hinge by their
INNER END on a ring floated past the head's surface at its shoulder, pitched up into a cup — v2
placed petal CENTRES on a circle, which is exactly why they read as cards; and the jitter is per
petal.

**Three of the four errors after that were found by rendering and looking, not by arithmetic.**
v1's base coordinates ported as world metres (a bloom stood as tall as the trees; the missing
factor was `KIND_SCALE[seed] = 0.5`). Petal length made proportional to head radius when v1's is
absolute (the thistle grew a metre-long petal). The petal's cross-section twice too thick and
near twice too wide (fourteen of them fused into one slab). Each was invisible in the numbers and
obvious in the frame.

**Colour was one hue per bloom, and one thing more.** v2 drew a hue seed per PETAL, and the
anchor is picked from that seed, so a single bloom held gold, rose and pale-green petals at once.
v1 computes `petalColor` once per flower and hands it to the whole corolla; variety is per
FLOWER. And v1's petal is never the accent — it is `mixHex(stemColor, accent, petalMix)`, the
stem's colour pulled part-way toward the bloom, which is what "dusty" is made of. v2 cannot mix
two anchored colours without leaving the clamp ([LAWS §9](LAWS.md)), so `mutedBloomColor` reaches
the same place inside it: bloom hue, foliage saturation band, bloom lightness.

A petal is TWO marks, because `OctahedronGeometry(1, 0)` is pointed at both ends and feathering
cannot help — `BLOOM_FEATHER` was already 1.0. This world buys shape with marks, as the stem
already does for its arc and the thistle head for its dome.

### WHY IT SHIPPED TWICE

`canopy-ship` is the lane minus the flowers. When the flowers were rejected, the tree, spacing,
dusk and entry work was already approved and already measured — and holding approved work
hostage to a rejected species would have been a decision about neither. So the flower constants
were reverted on a ship branch, an epoch was declared for what actually goes live, and the
rebuild continued in-lane. **An epoch records a build, so the build that ships needs one of its
own.**

### WIRED IS NOT REACHABLE BY PROSE

`palette.bloomColour` was wired, reach-proven at 21.31% of pixels by `reach.mjs`, and in the
patch schema — and the live endpoint still answered *"dusty pink flowers everywhere"* with
`mixed`, reaching for `accent: rose` instead, which moves the whole palette's warm end and
repaints the light along with the flowers.

Nothing was broken. The model had never been told the field exists: absent from the GROW
response schema and from the prompt's field guide. **`reach.mjs` structurally cannot catch
this** — it sets the field itself and asks whether pixels move, which answers "is it wired" and
not "can prose get to it". Only asking the live endpoint, in the words a visitor would use,
finds the gap.

This is [LAWS §11](LAWS.md)'s amendment one level further out than [§7](LAWS.md) took it. §7
says measure the quantity the claim is stated in; §11 says being right about a value is not
evidence of being wired to anything. The third one, now: **being wired is not evidence of being
reachable by the only interface a visitor has.** A field the gardener cannot name is a field
that does not exist, however green its gate.

### Two things this lane leaves runnable-adjacent, and one it does not

`?pop=scatter` boots the old tree PLACEMENT. It does not boot the old crown-sharing rule, which
was a rejected DIRECTION and which [LAWS §11](LAWS.md)'s corollary says should stay bootable for
as long as the document rejecting it stands. It is not, and that is a gap rather than a decision.

---

## 2026-08-15 · THE FOOTPRINT HAZARD FIRES IN BOTH DIRECTIONS

[CLAUDE.md](CLAUDE.md)'s LANE FOOTPRINT OWNERSHIP describes one failure: a passing session
edits, bisects or "fixes" a file inside a running lane's footprint, and overwrites an
experiment that was about to identify something. That is the direction it was written for,
because that is the direction it had already failed in — two bisections landing in one
`commit()` in `marks.ts`.

It fires the other way too, and did, during the pre-public safety audit.

A documentation commit (`e9938f1`) swept up two files it did not author and had not read:
200 lines of in-flight `tests/link.test.ts` and 67 lines of `tools/address.mjs`, both mid-edit
in another session's audit. `95bc28b` then backed out only the first of them — so the tests
vanished from the working tree while the harness they verify stayed committed, and the two
halves of one change were separated by a commit whose message was about neither.

**Nothing was lost, and that is luck rather than a property of the process.** The owning
session still had its edits in context and re-applied them. A session that had ended, or a
context that had rolled, would have left `tools/address.mjs` in the tree asserting behaviour
whose tests no longer existed — green, because nothing ran them, and wrong.

### What the ownership rule actually asks of the passer-by

Not only *do not edit*. Also **do not commit**. A file you did not write is a file you cannot
judge the completeness of, and `git add -A` does not know which lane an edit belongs to.

**Stage by explicit path.** Every file named on the command line, never `-A`, never `-u`, never
a bare `git commit -a`. It costs a few characters and it is the only mechanism that keeps a
commit's contents equal to its message. This is the rule; it is recorded here rather than
inferred from the incident, and it is not yet mirrored into CLAUDE.md's working discipline —
that is a gap, not a decision.

### And a red gate is still not the tell

A swept file does not fail anything. `e9938f1` was green: it carried working tests and a
working harness, just not its own. The instrument that catches this is reading `git status`
before staging and recognising which files are yours, which is a habit rather than a gate —
so the rule has to be cheap enough to keep without one.

---

## 2026-08-18 · REACHABLE IS NOT IN RANGE — the `golden` register, and the landmark's luck

Two reports from Calvin tending the live garden. One was a real hole and the other was a real
mechanism wearing a false report, and telling them apart took an instrument this project did
not have a name for: **asking the deployed endpoint in a visitor's own words.**

### The lesson, first, because it generalises past both

[LAWS §11](LAWS.md) says a value being right is not evidence of it being wired to anything, and
`tools/reach.mjs` exists to answer that. It has a term after it now.

> A field can be **wired and inert**. It can be wired, live, and **not reachable by prose**. Or
> it can be all of those and still not answer, because **the value the sentence wants is not in
> the table.**

`reach.mjs` cannot see the third case, and not by oversight — it sets a field and asks whether
the picture moved, so it has no way to ask whether the stop a sentence *wants* exists. It had
been passing `palette.register` continuously since Phase 3A while a visitor asking for gold
leaves got green. The only instrument that finds this is a sentence somebody would actually
type, put through the live endpoint, and read for what it did NOT reach.

### Why a stop, and not a new field

The obvious shape was a `palette.foliageColour` family enum with `mixed` = today, parallel to
`bloomColour`. It is the wrong shape here and the live evidence is what says so: asked for
golden trees, autumn, and copper leaves, prompt 4.1 answered `palette.register` **every time,
unaided.** The gardener's instinct was already correct and already on the existing field. A
second field answering the same question would have given it two doors to the same room, cost
3 bits in the codec against 1, and left `register` as the one it reaches by habit and the new
one as the one that works.

So: one stop appended. `golden`, `[50, 38, 62, 26]` — gold, amber, an ochre that has not quite
turned, a russet. A family rather than a number, for the reason `BLOOM_COLOUR`'s stops are
families: a canopy that is exactly one hue reads as printed, and the spread is what makes it
*turning* rather than *painted*.

### Three things about it that are limits rather than choices

**It is dark ochre and bronze, not poster gold.** The foliage clamp is untouched
([LAWS §9](LAWS.md)) — sat 0.16–0.42, light 0.17–0.46 — so the brightest leaf is `#a79644` and
the darkest `#323024`. Same shape of caveat `white` carries one table down: there is no
unpigmented colour in this garden and there is no bright one either. The alternative was
widening the clamp for one stop, which is the clamp not being a contract.

**It colours the ground with the crowns.** `GMARK_HUE_COMPRESS` puts ground marks in the
foliage end of the anchor table, so a `golden` garden's grass is straw. That is the right
reading of the prose this stop exists for — nobody asking for autumn wanted green grass under
gold trees — but the general fact is worth stating plainly: **`register` is the world's foliage
register, not a per-species field**, exactly as `sage-warm` always was. A visitor who wants gold
crowns over green grass cannot have it, and the field that would give it to them is a much
larger change than this one.

**Its anchors overlap the bloom accent, and that is safe by construction.** `gold`'s bloom
triple is `[108, 42, 28]` against these four at 50/38/62/26. This is exactly the collision the
anchor table was made index-split to survive — membership is by POSITION, so a leaf at 38° takes
the foliage floors and a petal at 42° takes the bloom floors, and the two separate by VALUE
rather than by hue. Phase 3A's comment anticipated "a warm foliage register" by name; this is
the first one.

### The wire

`palette.register` went from 2 bits to 3. The stop is APPENDED, so every saved index is
unchanged and only the width moved — and `SHARE_VERSION` stays 1 for the reason it did when
`bloomColour` made the same move in `56ed6f1`: nothing has been handed out that this build has
to keep decoding. **The first link that outlives a layout change is the one that bumps it.**
The aligned payload does not grow: 100 bits → 101, both 13 bytes.

### The landmark, and why the report was false and the fix was still right

*"Remove all trees leaves the grand tree"* does not reproduce. Nothing in the code holds the
landmark — the floor never forces `grandTree.present`, `composesTheEntry` short-circuits without
one, `film.ts` falls back to an orbit, two fixtures already run `present: false` — and live on
4.1, **eight removal sentences out of eight took it with them**, with the picture following
(flora 905,651 → 9,878, trunks 469 → 0). The settle takes about four seconds, which is the most
likely thing a report of *"it stayed"* was looking at.

**The mechanism underneath was still worth closing.** `species.trees` does not reach the
landmark at all: `garden.ts` resolves `grand.present` from `grandTree.present` and nothing else.
So an answer that empties the trees without naming that one field leaves one enormous tree in a
bare meadow — and 8/8 was the model's own reading of a prompt that never asked for it. An 8/8
resting on nothing is a 7/8 on a Tuesday, so `## grandTree` now says it.

**Taught with its exception in the same breath**, because a rule that only fires one way
overfires. The control is live and it holds: *"take away the small trees but leave the old
one"* → `species.trees: 0`, `groves: none`, and **`grandTree` untouched.** Likewise on the
colour side: *"warmer — this should feel like coming home"* still answers `sage-warm`, not gold,
because the guide line says `golden` is for prose about the COLOUR OF LEAVES and not about
warmth.

### What was NOT built, and why it would have been a lie

The original brief for the second finding was: keep the landmark permanent, and have the
gardener's reply acknowledge that the old tree stays. There is no such acknowledgement to write.
The tree does not stay, so a garden that said it did would be a UI stating something false about
its own world — which is a worse failure than the one it was covering. The evidence went in
[BASELINE-V2 §21](BASELINE-V2.md) instead, and the prompt got the line that makes 8/8 a taught
rule rather than a lucky one.

The channel exists if a future lane wants it: `showNotes` / the `#notes` line already speaks to
a visitor after a tend, for nine seconds, and currently says only *"the gardener's X was
adjusted to fit this world."*

---

## 2026-08-18 · THE PLATE DRAWS THE TREE — a chord is not a limb

Calvin, v1's Figma plate beside v2's shipped SVG: **v2 draws a diagram.** Circle-per-lobe with a
crosshair, ellipse outlines, straight trunk lines. v1 draws curved swept branches, a canopy of
thousands of small dots, a trunk in ringed segments that show the bend.

The verdict was about the picture and the cause was two modules down, which is the part worth
keeping.

### A bow that lives in a vertex attribute is a bow the exporter cannot see

Nothing in this world is straight. Every limb is bowed, and the bow is applied **in the vertex
stage** from a per-instance attribute — `marks.ts` adds `vec3(bow.x, 0, bow.y) · bellyAt(axis)`
to the already-instanced position. The instance MATRIX therefore describes the chord, and
`harvest.ts` read the matrix and nothing else.

So the plate was drawing, faithfully and from the real numbers, **the one line a limb never
occupies except at its two endpoints.** Measured: over a metre off, on the landmark's own bole.

And it was reading them from the wrong mesh besides. `limbShadow` is the shadow proxy and it
reduces each limb to two straight segments hinged at its own bow — a fine silhouette at shadow
scale and a drawing of a hinge. `flora.trunks` is the cloud that is actually on screen, one
instance per limb, and it carries the attribute. Same discipline as the file has always had
(*read, never re-derive*), one mesh over.

**The general shape: a renderer that computes geometry on the GPU has geometry the CPU never
holds.** Every "read what is drawn" exporter has this hazard, and it does not announce itself —
the numbers are all real, the drawing is self-consistent, and it is a picture of something that
is not there. It took a person comparing two sheets to see it.

### Where the arithmetic went, and why it moved

`src/export/bow.ts`, which imports nothing — the same rule `schema.ts`, `validation.ts`,
`share.ts` and `floor.ts` follow. `harvest.ts` reads instanced meshes through `three/webgpu` and
`plate.ts` writes SVG, so neither can be reached by `node --test`; the geometry deciding what
shape a branch is would have had no test at all. It has six now, and the one that matters says
**the centreline is not the chord.**

The expression exists in three places — a TSL graph, a world-builder, an SVG writer — and there
is no home all three could import. What is NOT duplicated is the constant: `TRUNK_BOW_S_OCTAVE`
is a parameter, defined once in `config.ts`.

### The crown is its marks, and the lobes were the intention

A crown is a stipple of dabs placed inside a lobe envelope. The envelope is the SCAFFOLD, and
drawing it is reporting the intention rather than the object — [LAWS §7](LAWS.md)'s standing
complaint, which `harvest.ts` already made in writing about `grandLobes` and which the plate
then went and did anyway at every framing. Masses survive only at `whole`, where thirty-four
thousand marks a tile is a grey rectangle and a draughtsman drawing a distant wood draws its
shape.

**The crosshairs are gone.** The argument for them was that a construction drawing shows what
the mass was built around. The argument against is better: a crosshair is a registration mark,
it is the most diagram-like thing a sheet can carry, and it was being drawn on top of the very
scaffold this lane stopped drawing. Nothing replaces them — the working this drawing shows is
now the armature, which is a real object.

### Two things the sheet taught back

**Ring pitch is per-diameter, not per-sheet.** Fixed in sheet units, the same close bands land
on a two-metre bole and a twig, and the twigs read as caterpillars.

**A limb's base cap is not stroked, because a base is not an end.** It is where wood leaves its
parent, and a line across it is a bar laid over the trunk. Two passes shipped that and every
fork read as a tube stuck on rather than a limb grown out. It costs a second element per limb —
a paper-filled occluder carrying no ink, and the open stroke — and that is the right two: a
region and a stroke are different jobs, a plotter runs them with different pens, and an editor
selecting "the branch outline" should get an outline rather than a filled blob.

### No grain on one tree, and the number that decided it

A full-grain landmark is 46,893 objects and 4.64 MB. The FIELD print's `medium` — the one this
document already tells you to reach for — is 116,290 objects and 4.94 MB. So the plate is under
medium's bytes at a fifth of its object count, and subsampling a single tree would have been
degrading a drawing to solve a problem it did not have.

The grain stays for framings that reach past one tree (`grove` draws 38,231 of 114,691 at
1-in-3), it is an EVEN stride rather than a near-half truncation, and it is stated in the
sheet's `<desc>` and on the returned `Print`. **A drawing that quietly left two thirds of a tree
out is a drawing lying about what it measured**, and this export's whole claim is that it is
measured.

### The comparison sheet was scoped and then not built (2026-08-18)

The plate lane was to end with v1's plate beside the new v2's, same framing, and Calvin's eye as
the gate. The sheet was never composed: v1's plate is a Figma export that does not live in this
repo, and by the time that was established the judgement had been made — directly, against his
own file, which is the comparison that opened the lane in the first place.

Recorded rather than quietly dropped, because a deliverable that disappears without a line is a
deliverable somebody re-derives later. **The gate was always the eye, and the sheet was a
convenience for it.** What stands as evidence is the before/after pair of v2 against itself, the
four-ceiling weight table, and a plate pulled live off the deployed bundle
([BASELINE-V2 §22](BASELINE-V2.md)).

Approved as delivered: **the grain-1 filled crown is the default, and there are no variants.**
No subject-dependent grain, no "draft" contour, no toggle. If a framing needs a coarser grain it
takes one because it reached past one tree and says so in its own `<desc>`, which is the only
place that decision has ever been allowed to live.

---

## 2026-08-19 · IN RANGE IS NOT ANSWERABLE — "behind me", and the question that was never asked

The bar has shipped *"Put the light behind me"* as one of ten rotating suggestions since
Phase 4 ([`src/bar.ts`](src/bar.ts)). `tests/gardener/tends.ts` has carried `light-behind` for
just as long, asserting `poles[0].bearing` moves. It moved. The gate was green throughout.

**Nothing anywhere asked what it moved TO, and nothing could.** The request carried a garden, a
sentence and a seed. It did not carry which way the person speaking was facing, so the gardener
was being asked a question whose answer was not in the room. It answered anyway — that is what a
model does — and a minimal-diff gate reported a field moving.

### The third form of §11's failure

[LAWS §11](LAWS.md) has now been met three times from three directions:

| | the instrument said | the visitor got |
|---|---|---|
| Phase 3A | `palette.register` is WIRED | a field that prose could not reach |
| 2026-08-18 | `palette.register` is REACHABLE | green, when they asked for gold — the stop was not in the table |
| **today** | `poles[0].bearing` is **in range** | a bearing chosen without the fact that decides it |

*Wired ≠ reachable. Reachable ≠ in range.* And now: **in range ≠ answerable.** The field
existed, all eight stops existed, and the information that picks between them did not travel.
Every gate this project owns was looking at the schema; the missing thing was in the request.

### Measured, and the measurement is a subtraction

`tools/compass.mjs`, eight sentences × four facings × two arms, 64 live calls, prompt 4.3,
$0.66. The two arms differ in exactly one thing — whether `facing` is in the body — so it is
one decision compared two ways ([LAWS §11](LAWS.md)).

| arm | HIT — the bearing the sentence means | blind — the bearing that ignores the facing |
|---|---:|---:|
| **before** (no facing sent) | **25%** | 38% |
| **after** (facing sent) | **100%** (31/31) | 13% |

**The blind column is what makes the first column mean anything.** Told only that the light is
at `n`, a gardener asked for it to go "behind me" answers `s` — the far side of the garden —
whichever way the visitor is looking. That is not a wrong reading, it is the only reading
available, and at one facing in eight it is also the right one. So a single-facing test cannot
tell a gardener that read the block from one that inverted a bearing. Four facings separate
them completely: the correct answer moves with the visitor and the inversion does not move at
all.

The `after` arm's residual 13% is not noise and was predicted before the run: with facings
{n, e, sw, se} against a destination at `n`, there are exactly **four** rows where the correct
answer and the blind answer coincide — the three "behind" sentences at facing `n`, and
`on-my-right` at facing `e`. 4/31. The arithmetic closes.

One call in 64 returned `upstream-timeout` and is counted as unanswered rather than as a miss.

### What was built, and the line it is on the permitted side of

[LAWS §20](LAWS.md) was written first, and deliberately before the thing it governs:

> **A description may say where the LAND is disposed. It may never say where a THING stands.**

Its corollary is what licenses this change: **knowing where a visitor stands is not the same as
writing it down.** A facing is CONTEXT to an endpoint, it lands in a field that already existed,
and it reaches the schema, the codec, the link and the world in exactly no places. That is a
test rather than a claim — `tests/tend.test.ts` runs two identical tends, one with a facing and
one without, and asserts the returned `share` string is byte-identical.

### Three things deliberately not done

- **No position.** The rig has an (x, z) and it would have cost one more number. There is no
  field in the schema a position could land in, so sending one would invite an answer this
  world cannot hold. The side effect is a real property: the endpoint learns which way somebody
  was looking and never where they were standing.
- **No bounded local marks.** Option B from the HERE report — an anchor carried in the codec —
  is held, and §20 exists so that if it is ever built it arrives against a rule instead of
  writing one. The trigger stated in advance: *if the ordinary-language corpus leaves "more
  trees here" unanswered.*
- **The tend corpus stays facing-less.** `tools/record.mjs` sends no facing, so
  `tests/gardener/tends.ts` goes on testing the minimal-diff law against the no-block reading —
  which the prompt now teaches explicitly, because every tool in `tools/` and every client
  before today is in exactly that position. The bearing is `compass.mjs`'s question, not the
  tend corpus's.

### A gap noticed and handed over, not fixed

`BINDINGS` in `tests/gardener.test.ts` binds ten enums between the prompt and `schema.ts`.
**`BLOOM_COLOUR` is not among them** — so a stop added to that table is not required to appear
in the prompt, and would ship unreachable by prose with every gate green. That is the 2026-08-18
finding's own shape and this is only a note: it belongs to whoever owns that table next.

---

## 2026-08-19 · THE RANGE LANE — a missing stop is a wrong answer, not a silence

Calvin, tending: *"cherry blossom works but white blossom does nothing; golden trees works but
purple trees does nothing. The gardener is too literal — anything off its exact vocabulary
fails SILENTLY."* And separately: *the great tree does not take the colour change.*

Three reports, four causes, and the word in the brief that turned out to be wrong is
**silently**.

### The before-column disagreed with the diagnosis, and it was right to

Thirty ordinary visitor sentences through the real endpoint (`tools/vocabulary.mjs`, new). Four
in thirty moved nothing and said nothing — and **not one of them was a colour.** They were
`wind`, `a bench`, `birds`, `a pond`: objects and motion this world does not have.

Every colour sentence moved a field. The gardener found `palette.register` every time, first
try, unprompted. What separated the ones Calvin calls "works" from the ones he calls "does
nothing" was not whether a field moved; it was **how far the paint moved**:

    "Blue trees."                  → blue-green   17°   ← "does nothing"
    "Purple trees."                → blue-green   28°   ← "does nothing"
    "Silver leaves."               → blue-green   38°   ← "does nothing"
    "Golden trees."                → golden       67°   ← "works"
    "Everything copper and rust."  → golden       73°   ← "works"

Both reports were true simultaneously: the schema was answering and the picture was not. The
general form, and it is the one worth keeping:

> **A missing stop does not read as silence. It reads as a wrong answer quietly given.**

It is invisible to every instrument this project had. `reach.mjs` asks whether a field moves the
picture — green. The gates ask whether the answer is legal — green. The tend corpus asks whether
the right field moved — green. Only a measurement in DEGREES OF PAINT, made in a visitor's own
words, can see it. LAWS §11 gets a third term beside its two: *wired ≠ reachable*, *reachable ≠
in range*, and now **in range ≠ far enough to see**.

### Eight stops, and the field is now full

`copper`, `plum`, `dusk-blue`, and `plum` again in the bloom table. Appended, so no saved index
moves; three bits already held eight and now use all eight, so `SHARE_VERSION` stays 1 and the
layout is unchanged rather than merely compatible. A ninth is a fourth bit, and
`tests/share.test.ts` pins the count so whoever tries finds out there.

`copper` is the one that needs defending, because `golden` already answers "copper and rust" at
73°. It earns its slot on the SECOND sentence: a visitor who says "gold" and then *"no — more
copper"* had nowhere to go, and being asked twice with nothing to move is exactly the repeat
failure TENDING §6 names, pointed at the colour table instead of at the wavelength.

### The analytic number was frightening and the frame number was not

Plum foliage is **24% below** `deep-green` in mean mark albedo. That is physics — only green
carries luminance in quantity — and it is unfixable, because giving a register its own lightness
band is precisely what LAWS §9 forbids. The lane wrote that down as a probable blocker.

Measured on the FRAME (`tools/registerstrip.mjs`, new), it is **0.6 of a point** of mid-tone
mass, and every stop clears the charter's dusk targets. The frame's tonal mass is carried by the
sky, the haze and the light, none of which a foliage register touches.

**An analytic swing in albedo is not a swing in the picture**, and the lane's own written worry
is corrected in place rather than deleted. What is real and stated: the three new stops sit
exactly ON the `p50 ≥ 55` target at `grove-walk`, where the older five have a point in hand.

That tool also had to learn the difference between coverage and magnitude. `changed` at
tolerance 0 counts every pixel that moved by one unit, so it put `blue-green` (16.1%) beside
`golden` (21.7%) — two stops a visitor calls "nothing" and "works". Mean delta separates them:
6.6 against 11.3. A new stop has to clear the second column, not the first.

### White blossom was never a colour stop, and the scoped one was not built

The brief proposed `blossom-white` as a register. A register colours the GROUND as well as the
crowns, so a pale register is a pale field — straw under straw — and nobody who says "white
blossom" is picturing that.

A tree in blossom is a crown carrying pale BLOOM-anchored dabs, and the share of a crown that
carries them is `palette.blooms`: about 6% at `occasional`, about a third at `abundant`. Both
fields already existed and the prompt taught neither of them as being about crowns — it
described blooms only as "small patches of flowers". **One paragraph of prompt, no schema
change.** `cherry-blossom` worked all along only because the model reached `blooms: frequent`
unaided, which is an 8/8 resting on nothing in the sense the `golden` lane meant it.

### Never silent, never false — two mechanisms, not one

Three answers and no fourth: do it, land on the nearest thing and say so, or say this world has
none of it. A required `reach: { asked, landed }` on the patch — required with sentinels, because
§8.1's two live 400s establish that optionality is the grammar expense.

The model never writes the sentence. It supplies the visitor's own word and the field; the
description comes from a voice table beside the hues it describes. And the endpoint checks the
field against the REAL DIFF before anything is shown — a note about a field that did not move is
dropped, because a false note is worse than no note.

**The voice table's first draft was true and unreadable**, which is its own kind of not
answering: entries carrying articles composed into *"sacred, in this garden's a softened
distance."* Four of those went out in the first live run. They are bare noun phrases now and a
test pins it, but the real check is saying the sentence out loud rather than reading the cell.

### What is still short

*"Add a pond."* reaches the backstop on two separate runs, and the prompt names a pond in its own
generosity list. The visitor gets a sentence rather than silence — which is the guarantee — and
not a garden, which was the ambition. Recorded rather than rounded away: the do-nothing rate is
0/30 and the backstop fired once, and those are two different facts.

### Two holes closed in passing, and they are the same hole

`gardens.mjs` booted the GROWN gardens only. Every stop this lane adds is reached by a TEND —
because a colour finding comes from somebody standing in a garden asking it to change — so three
registers and a bloom colour would have shipped with the charter checks run on none of them.
That is 2026-08-18's *a stop no end-to-end gate boots is a stop nobody will notice breaking*,
with the word "grown" quietly in front of it. 91 checks → **224**.

And `BLOOM_COLOUR` had no coverage row, so a stop added to it was never required to be REACHED
by a recording. The facing lane closed the other half the day before by requiring it to be
NAMED by the prompt. Named and reached are different claims, and a table needs both.

### The landmark, shipped separately as `bedd931`

Two defects in one method, one cause: **half 0 was treated as a cache of a world that had moved
on**. A palette revision never reached the great tree, and a stature revision arrived over four
seconds and then went away again at the settle. A cold boot was always right, which is why no
gate had it — and no gate could, because nothing in `tools/` drove a tend. `tools/landmark.mjs`
does. All four revisions now arrive byte-identical to a cold boot.

### And the lane stopped in the middle, on purpose

It opened while the facing lane was live in the same working tree, and the first schema edit
red-gated that lane's stop-coverage test within minutes. Backed out, written up, and held until
`73f41be` landed — CLAUDE.md's footprint rule doing exactly what the `marks.ts` collision was
written to prevent. The measurement taken during that window is labelled in
`shots/lanes/range/FINDINGS.md` as having run against an in-flight prompt and was re-run against
production afterwards; the numbers in BASELINE-V2 §23 are the second run.

## THE MARK AND THE PREVIEW — the name is the ink (2026-08-25)

The favicon pair arrived named `favicon-light.svg` and `favicon-dark.svg`, and the names
describe **the ink, not the scheme**: `-light` is `#EBEBEB` and `-dark` is `#101010`. So the
wiring in `index.html` is crossed on purpose — `-dark` to `prefers-color-scheme: light`,
`-light` to `dark` — and there is a comment at the site saying so, because the intuitive
wiring is the broken one and it breaks *silently*. A white mark on a white tab bar is not a
wrong colour, it is an absence, and an absence is what a missing favicon also looks like.
Nobody files that bug; they assume the icon was never wired.

Verified on the deployed path rather than reasoned about: under an emulated light scheme the
matching links are `favicon.png, favicon-dark.svg`, and under dark they are
`favicon.png, favicon-light.svg`. Both marks were then rendered from the LIVE URLs at 16 and
32 px onto real tab-bar greys and read as the sprout in both.

### Two things the fallback cannot do, stated rather than left to be discovered

`favicon.png` carries the **dark-mode** ink — white, on transparent. It leads the list so that
a browser understanding neither SVG icons nor `media` has something to take, but what it takes
is right in dark mode and invisible in light. Safari is the case that matters: it ignores
`media` on icon links. The fix is not a third file — it is one SVG carrying its own internal
`@media (prefers-color-scheme: dark)`, which needs no `media` attribute and so cannot be
ignored. Left undone because the asset is the designer's to cut, not this lane's.

Second, the artwork's bounding box is 443×240 inside a 512 square — the mark fills 47 % of the
height and is centred in it. At a 16 px tab that is roughly 16×7 effective pixels, which is
legible but quiet. Trimming the viewBox to the mark's bounds would roughly double its presence
in the tab and costs nothing anywhere else.

### The preview, and the one thing that would have made it blank

Absolute URLs throughout. A scraper has no document base to resolve against, so a root-relative
`/og.jpg` in `og:image` is a preview with no image on every platform that reads it — the single
most common way this tag is shipped broken. `og.jpg` was already 1200×630, the 1.91:1 that
Facebook, LinkedIn, Slack, Discord and X all crop to natively, so the frame that ships is the
frame that shows.

Six crawler user-agents were run against production — `facebookexternalhit`, `Twitterbot`,
`Slackbot`, `LinkedInBot`, `Discordbot`, `WhatsApp` — and all six get `200` on both the HTML
and the image. Worth having checked rather than assumed: this project sits behind Vercel, and
bot mitigation that serves a challenge to a scraper is invisible from a browser.

`/g/<id>` inherits all of it through the existing rewrite, which is the URL that actually gets
shared. Its `og:url` reports the root — deliberate, since the fragment carrying the garden is
never sent to a server and there is nothing per-garden for a scraper to have read anyway.
A per-garden preview would need the short-link store rendering real meta server-side, and that
is a lane, not a tag.

## THE MARK, CLOSED OUT — a query nothing can decline (2026-08-25)

Three follow-ups from the entry above, all of them things that entry had flagged and left.

### One file, and why it is last

`public/favicon.svg` carries both inks and switches between them with a
`prefers-color-scheme` query inside the image. The distinction that makes it worth a fourth
declaration: a `media` attribute on a `<link rel="icon">` is a hint to the browser's icon
picker, and a picker may decline to read it. A query inside the file is CSS resolved when the
image is painted — there is no picker involved and nothing to decline.

Verified in all three engines rather than argued from support tables. Chromium, Gecko and
WebKit each render `#101010` under an emulated light scheme and `#EBEBEB` under a dark one,
and the check was re-run against the DEPLOYED bytes fetched from
`garden.nemi.studio/favicon.svg`, not the local file. WebKit passing is the whole point: it is
Safari's engine and Safari's indifference to `media` is what opened this.

**It is declared last, and the ordering is load-bearing.** A browser that ignores `media` sees
four candidates and takes the final one. With the pair last, such a browser lands on a fixed
ink and shows a blank tab in one scheme — the original bug, reintroduced by a tidy-looking
reorder. Measured: Firefox skips the media pair outright and requests `favicon.png` and
`favicon.svg`. Chromium and WebKit paint no tab bar when headless and so request no icon at
all, which is why the claim above rests on the render test and not on this one.

What is NOT proven: that Safari's favicon pipeline resolves the query against the browser
chrome's theme. What is proven is that WebKit's SVG renderer evaluates `prefers-color-scheme`
in an SVG-as-image, which is the mechanism the favicon depends on. Driving a real Safari tab
is outside anything this repo's harness can reach.

### The trim, and a correction to the entry above

All three SVGs now share one viewBox trimmed to the mark's bounds — `35.8 136.1 441.4 239.8`,
from `getBBox()` at 441.34 × 239.62 rather than read off the path data by eye. The artwork is
untouched; this crops padding.

**The entry above said trimming would "roughly double its presence in the tab". That was
wrong.** The mark's width already filled 86 % of the old 512 square, so the gain is 16 % per
axis — 13.8 × 7.5 px becomes 16 × 8.7 at a 16 px tab, about a third more area. Rendered at 16
and 32 px on both tab greys through a real browser paint: the gain is obvious at 32 px and
marginal at 16, where the mark's interior counters collapse whatever the viewBox says. That is
the artwork meeting the pixel grid, and no viewBox fixes it.

The mark is 1.84:1. It cannot fill a square without being stretched into a different mark, so
"fills the tab square" is not available at any viewBox and the vertical gaps stay.

### `.vercelignore`

`shots/` only. The git integration never saw it — `.gitignore` already held it out of the repo
— but the CLI walks the working DIRECTORY, and a `vercel --prod` from this tree began pushing
**924 MB** before it was killed. Two doors, one of which had no lock.

Measured after: a CLI preview deploy uploads **242.1 KB**. The gate is `.vercelignore`, and the
reason it is a file rather than a habit is the same reason §13's write-guard is a tool rather
than a rule — the command was correct in every character a person types.

---

## 2026-09-06–07 · Painterly depth, two local auditions and no selected default

`crownGrouping=branch` groups the existing ordinary-crown satellites around their armature;
`depthSeparation=near` reduces the foreground defocus floor from 0.16 to 0.04. Both default
off, keep the schema and codec intact, and are checked against the engine's reported look
by the capture boot guard. No new stream draws or GPU-only geometry are introduced.

The [review and reproduction notes](PAINTERLY-DEPTH.md) record 504 six-fixture comparison
frames, the midpoint and rim captures, and the population tradeoff: 215 → 219 distinct
trees over the five authored canopy stations as the existing coverage allocator responds
to changed envelopes. The default build is 26/26 byte-identical to epoch `flowers`.

**The full determinism gate remains red in sparse-meadow.** Both auditions fail there,
and today's unmodified control also fails the same grove path/step pattern. The other
five fixtures pass 56/56 for each audition. This is recorded, not waived or repaired by
a look-dev lane. Build and 233 unit tests pass. No production push, default change, or
epoch declaration is made.

The capture work also exposed two existing CLI failures: `ab.mjs` discarded destination
flags, and `rimsweep.mjs` put its sheet outside its pinned destination. Both now use strict
arguments and honour their destination; the rim guard's refusal was the guard working.
The guard and old evidence are unchanged.

---

## 2026-09-07 · Painted garden integration, original UI and drawing machine

`?vision=painted` applies the painted study's canopy bodies, surface dabs and rooted grass
movement to the existing world engine. It keeps the original tiled composition, schema,
codec, tending path, named streams and CPU geometry records. The finite study remains at
`/prototype/painted/`; no changed default or epoch is declared. [PAINTED-GARDEN.md](PAINTED-GARDEN.md)
records the integration and its limits.

Take a walk lives in the original welcome and menu; one icon in the original bottom bar
starts, pauses or resumes it. **Pause holds only the guided camera**, per Calvin's explicit
choice. Breeze, dusk and tending continue. The route is analytic in virtual time and uses
the canonical terrain height; it does not introduce another world driver.

Still, Field, Plate and Film retain their original interface and options. Harvest reads
paired presence and the painted bodies, and grove plates now include the landmark's crown
with its branches. Capture restores a visible canvas and film restores the original clock
and guided camera. Export producers cannot compete for that camera. Saved links retain
the painted flag and discard stale query fixture names so the revised schema reopens.

Build and 237 unit tests pass. The final integration check passes 44/44 with a stubbed
valid chat response and real export producers. The lane-end visual review covers 312
frames and 24 sheets. The original renderer is still 26/26 identical to epoch `flowers`.
Five painted fixtures pass 56/56 each; **sparse-meadow remains red, 50/56**, with the
existing grove fault reproduced in a fresh original-renderer control. This is not waived.
Film smoke checks produced all shots but recorded late frames; performance and sustained
recording are not certified. No production push is made.

### Painted feedback — restore the study's planting and movement (2026-09-07)

Calvin supplied seven study/integration screenshots in `refs/painted-feedback/` and asked
for hanging leaves, less circular tree shapes, balanced tree sizes, swaying grass, airborne
petals and the small pink blossom tree as standard entrance planting. The original glass
UI, walk-only pause, chat and drawing machine remain the product surface.

The opt-in painted recipe now writes twelve anisotropic lobes and thirteen bowed wood
records per tree. The CPU table retains each lobe's height, depth and orientation; a
shared envelope places its body, surface marks and loose hanging sprays. The landmark
uses that grammar too. Three substantial trees and one small blossom occupy existing
entrance candidate cells. Their arrangement is relative to immutable spawn/facing;
revision resolution now preserves both, so a colour edit cannot rotate that planting.

Blossom colour and abundance use the existing palette fields. More blossom means more
accepted seeded candidates, never a new capacity or individual object schema. Virtual
time drives stronger rooted grass sway and a fixed CPU petal field, whose live positions
are also harvested by exports. A final drawing review corrected grand portraits that
included neighbouring wood without its foliage; harvest now retains the landmark's own
wood, with a complete grove fallback when it is absent.

Build/key gate and 241 unit tests pass. All six painted fixtures pass 56/56 determinism
checks (336/336); the original renderer is 26/26 identical to epoch `flowers`. The
original sparse-meadow control still fails 9/56, including the established 6,552-pixel,
max-delta-38 grove difference. The painted pass does not claim to fix that original fault.
There are 63 passing interaction/producer checks and six further passing portrait/fallback
checks, plus 312 final visual frames and 24 inspected sheets. Evidence and limits are in
[PAINTED-GARDEN.md](PAINTED-GARDEN.md#screenshot-feedback-revision-2026-09-07).
The live model was not called; UI tests supply valid endpoint responses. Film endurance
remains open. No default, epoch, schema or deployment change is made.


## 2026-09-07 · The painted garden is the product

Calvin approved shipping the feedback revision and explicitly chose one garden at
`garden.nemi.studio`, with no alternate or preview. `src/vision.ts` is therefore a shared
constant, including in CPU tooling; a URL cannot select the previous renderer. The existing
look-development harness remains diagnostic. Production prototype URLs redirect to `/`,
and saved links drop the obsolete `vision` parameter alongside stale world query names.
The two studies remain source history and are not production build entries.

The canopy-capacity regression test now checks the actual painted grammar and ten-float
lobe rows; its previous eleven-lobe arithmetic belonged to the old grammar. All 241 tests
pass. The release default passes all 63 interaction/export checks, and 24/24 rim frames
match the previously reviewed painted feedback revision byte for byte. That intentionally
new picture is epoch `painted-garden`; the `flowers` evidence remains untouched. This is
an authorised visual replacement, not a claim of byte-identity to the old garden.

No schema/codec, dependency or backend-route change. Short walking profiles are recorded
in BASELINE-V2.md, with their limits; film endurance is still open. The release record is
[RELEASE-NOTES.md](RELEASE-NOTES.md). Git `main` remains the production deployment path.

## 2026-09-07 · Census the finished painted population

The user corrected the refinement order: census first as a baseline, then do all visual and
placement work, then census the finished world as acceptance. The painted release's fixed
entrance crowns made every baseline entry breach the old width limit. Its seed predicate
also still used pre-painted sizes and presence. `paintedPlanting.ts` now owns the painted
position/kind/size/presence calculation for both renderer and predicate; the latter reads
the same pure recipe's measured crown envelope. Historical stream arity, lattice capacity,
schema and codec do not change. Tree shoulders and the blossom sightline are composed inside
the existing draw distance, rather than enlarging the tile field.

The foliage clamp was present, but illumination followed by the display grade amplified its
green. The correction stays local to canopy pigment and its post-lighting chroma response.
Middle-distance foliage borrows more of the canonical air; the additional response tapers
away by 180 m, preserving the far landmark's established dissolution. Bark gains value,
subtle ring variation and less regular root flares. No UI, global sky/ground grade or export
producer changes are required.

The final census is 0/48 breaks on the exact baseline seeds, 0/48 on the new repeatable
population, and 0/200 on fresh local browser visits. `--gate` now makes a broken census fail
its process, and the tool checks distinct seeds. Charter/corpus checks explicitly pass
224/224, with the directional grade shortfalls still reported. Film endurance closes the
earlier open check: seven real UI downloads, 10/20/30 seconds, all camera modes, maximal
fixture and an in-progress tend, all requested frames decoded and state restored. Occasional
late frames are reported by the existing UI; there is no headroom refusal in this producer.

See [PAINTED-REFINEMENT.md](PAINTED-REFINEMENT.md) for the measured limits and complete
evidence. This candidate is local; no deployment or identity-epoch declaration is made.

### Release approval

Calvin's subsequent instruction, “go ahead and deploy please”, approves the reviewed
refinement including its disclosed directional grade limits. Declare `painted-refinement`
from the preserved final authored rim evidence under LAWS §§13/16/17 and publish the same
runtime source through Git `main`. Record production checks separately from local acceptance.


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

## 2026-09-09 · one paper edition; launch imagery and orbit judgement

User instruction replaces per-format inks with the five named stocks in PAPER-STOCKS.md.
All three printers share the viewer's stock. Cream is #F0EEE5; dark ink is the existing
#1b2430; the three dark stocks use Cream ink. Solid pairs must exceed 4.5:1 measured
contrast, including timestamp/colophon and the unlabelled scale bar. The build owns this
gate and its 1:1 negative control fails. Field dot geometry and one-element-per-dot encoding
are retained. Still becomes continuous paper/ink tone from its unchanged capture path;
Film stays in colour. Metadata and filenames identify the edition. A stock is an export
choice, not a schema leaf or part of share identity. The live drawing anchors keep their
exact old values; final world identity remains 26/26 byte-identical to drawn-night-paper-v3.

Print byte accounting now measures the Blob (UTF-8), correcting a character-count report;
no drawing budget was enlarged. Stock-contract checks pass 261/261. The extra full-raster
repeat comparison remains strictly red: initial Sand 3px/maxΔ1 at (780,1423)–(796,1438),
final Terracotta 1px/maxΔ1 at (2846,1070), authored entry t=0, 5120×3200, scale 2. Evidence is
in night-paper-release/stocks-01 and stocks-final. No cause is asserted and no further
renderer tuning or re-running to obtain agreement follows these observations.

Actual Orbit — here, 20s, confirms the wash pattern is visible at the existing six-metre
height. Recommend broader, irregular wash regions with quieter gaps; keep the current
camera for this release. This is a proposal for the next visual edit, not a silent change.
The new OG image and launch bundle come from actual night captures. Historical imagery
and references are retained as evidence; external case-study files were not available here.

The existing short-link store responds on 9 September. Under Upstash's current minimum
30-day inactivity policy, that activity places inactivity archival beyond the 17th.
Verify another real mint/resolve on production. No billing upgrade is needed to bridge
that interval. A future archival would break existing short links and short minting;
long self-contained URLs and the client's long-URL fallback remain available. See BASELINE
for the source, qualification and restore requirements.

### Production completion, 9 September

Deployed source `0e21dd7` through the existing GitHub main → Vercel project route;
`garden.nemi.studio` serves the tested bundle and new night OG. The live checks pass
27/27, including exactly one real tend, stored and old share round-trips, three shared-stock
print downloads and a decoded 300-frame/9.970333s Film. BASELINE records the exact evidence,
partial probe timing corrections and the still-carried reds. Redis accepted a real write
and read on 9 September; its published 30-day free-tier inactivity interval extends beyond
the 17 September launch. No billing or runtime architecture change was needed.

## 2026-09-09 — export becomes two small pages

The desktop export surface is capped and centred. An initial static/motion choice replaces
four simultaneous makers; the static formats are labelled Still, Line drawing and Dot print
with their existing icons. Producer IDs, data paths and edition metadata keep their existing
names. Controls precede the preview and changing a static option requests a new real output.
A single renderer owner coalesces pending options, preventing both dropped changes and
concurrent camera captures. Download saves that object's bytes from the fixed footer.
Record is explicit on the separate motion page. Back returns to the choice page and retains
settings. Decorative copy and duplicate actions are removed; errors and measured device
limitations remain. Zoom/drag belongs to the preview and never changes the exported file.

The circular bar transport is visible only while a guided walk exists. Pause is a pressed
state of that control, with Resume available on the same circle; manual movement removes
it. Take a walk remains in onboarding and the garden menu. The blue edge was the browser's
native canvas focus rectangle, measured before fixing it. Suppress it only on the garden
canvas, leaving the paper controls' focus treatment intact.

No renderer, producer, schema, codec, garden/terrain or entry-predicate edit belongs to this
lane. No identity epoch or wider tolerance is introduced. Final UI gates pass, but the
strict 24-frame/two-sheet comparison records one maxΔ1 pixel in authored far-out-east at
t=3600; BASELINE gives its exact signature and retained evidence. The tool's contention
label is not a proven cause. Carry that observation alongside the previously documented
faults, with no repeat-until-green attempt. The changes remain a local candidate.

### UI cleanup release — 10 September

Deployment is now explicitly authorised following the report of the tested local candidate
and its one-pixel strict-identity exception. Release the tested UI through the existing
GitHub main → Vercel project. Keep the unchanged gate and the failure evidence; no retry,
new identity epoch, renderer alteration or threshold relaxation accompanies publication.

The UI release is complete: **3c9b971**, live at **garden.nemi.studio**, verified **48/48**
through the deployed product. The domain serves the exact tested JavaScript and CSS. Live
Film, preview/download consistency, navigation, zoom/drag, walk-only pause and removal of
the native canvas border all pass. See BASELINE for production evidence and carried limits.

### Sky wash, overhang, sway and file encoding — 10 September, proposed

The user's new direction permits subtle gradients around the sky sources only. Keep the
drawn pole, palette and paper tooth. Add a small pole-coloured sky wash at the resolution
seam, excluded from the drawn haze target and material lighting; do not restore bloom or
the old atmospheric renderer. A development-only audition query isolates sky, foliage and
baseline for eye review. Production ignores that query and has one candidate look.

More overhang uses longer existing pendant sprays, preserving their six-leaf groups,
random draws, tree anchors and fixed budgets. A slow spatial wind field moves crown skins
and leaf marks together using the garden's absolute time, in both colour and shadow
position nodes. It does not depend on camera, frame count, accumulated displacement or
LOD fade. Trunks and branches stay rooted. Include the bounded motion and spray extension
in the CPU query envelope; keep the entry predicate and its thresholds exactly as written.

File encoding belongs after native production. Keep editable SVG as-is and rasterise its
whole artboard for PNG/JPG; Still offers PNG/JPG only. Use maximum JPEG quality to preserve
small coloured dots. Stock metadata accompanies both raster formats. Cache one native
edition within the viewer visit so a file-type change does not recapture time or contend
for the renderer. Invalidate that cache on navigation/close; keep the single-owner queue.

This is an eye-review candidate, explicitly **not deployed**. BASELINE records the scoped
checks and unchanged standards. User approval of the visual test precedes the remaining
release sweep and intentional new picture epoch. No prior carried red is declared fixed,
no gate is widened, and no production/share routing changes belong to this proposal.

### Sky / overhang / formats publication — 10 September

The user approved the visual review and requested publication. Declare
**drawn-night-sky-sway-v3** at t=0/3600; preserve the old epoch. Publish the reviewed source
through the existing GitHub main → Vercel route and update the Open Graph capture/cache key
to this picture. No change to the drawn-night-1 standard, schema/share version, gardener,
terrain, random streams, entry predicate or its thresholds accompanies the release.

The full suite is deliberately not labelled green: corpus 223/224, determinism 333/336,
new-epoch repeat 24/26, fresh-entry 198/200. All functional print/UI/integration checks and
all seven offered-duration Film cases pass; the approved fixed entry cohort remains48/48.
Both newly observed obstructed seeds also fail the live predecessor's width gate; the new
envelope increases obstruction and one additionally crosses visibility. Record their
before/after numbers as further entry-predicate limitations, without changing the world
population to force the census green.

The new repeat's authored far-out-east at t=0 is 21px/maxΔ11 in bounds
(1332,457)–(1397,547), pose `[2400,-2.0213121420453413,0]` toward
`[3400,-2.0213121420453413,0]`, fov55, seed `the-garden-v2`, 2560×1600. It is an open,
unclassified fault; the derived sheet differs by 10px/maxΔ1. Three maximal repeat checks
and one corpus repeat have 1–3px/maxΔ1 signatures. BASELINE and the retained release
directory record all exact signatures. No repeat-until-green attempt or gate widening.
The older maximal fault (t=3600,30px,maxΔ24; predecessor t=780,104px,maxΔ14 cleared only on
isolated repeat) and t=3600 far-out-east one-pixel observation remain open historical facts.

Publication verified: **463f434**, live domain assets/OG byte-identical; **6/6** real
entry/tend/short-link checks and **67/67** live viewer checks including Film. The gate
exceptions remain recorded, without reclassification or relaxed limits.

On Calvin's subsequent explicit request, remove redundant media from both v2/v3 `shots`
folders after release. Preserve every epoch, all reports/logs, compact visual summaries,
current approved preview/live proof, representative Film captures and open-fault pairs.
This is a deliberate exception to retaining entire old lane capture directories, not to
the immutable epoch rule. A reviewed inventory precedes deletion; every retained regular
file is hashed before and after. Result: **4,958 files, 23.55 GB removed**, about **2.06 GB**
remaining across the two folders. See SCREENSHOT-CLEANUP.md and the complete local manifest.

### 2026-09-10 — Film runs in seconds, camera speed is a separate choice

Calvin reported accelerated foliage, grass and petals in Walk exports, requested three
walking speeds, automatic motion downloads, level orbits, and +20% sky gradients, with
direct deployment after validation. The old Walk was still an evening time-lapse:
`WALK_T=[0,T_SETTLE]` compressed 480 virtual seconds into any offered duration. Its WebM
timestamps were normal. Orbits pinned t=90 and followed terrain height every frame.

Use the visitor's current time plus `frame/30` for all Film ambience. Precompute camera
poses separately: guided forward pace .432m/s, walking 3.4m/s, sprint 6.1m/s. Retain live
walking eye smoothing. Survey an orbit's sampled ground once and hold its highest point
plus6m; keep the target fixed. This removes vertical bob without changing terrain or the
world population. The camera circle remains continuous, while naturally running ambience
means the complete movie is no longer advertised as a seamless loop.

Hold only the garden's revision transition during capture, through an export-only World
override, so an active tend can be restored without freezing ambient motion. Always release
capture tracks and restore the full visitor state, including engine clock, on failures and
cancellation. Do not catch up late frames by speeding time. Retain late-frame reporting.

Motion has settings, progress and Record; success automatically downloads exactly once.
Back/Close abort, and a closed panel cannot start a recording. The compact panel exposed
the shared dialog's coordinate-only backdrop handler: an overflowing dropdown option could
close its own dialog. Ignore descendant presses in backdrop detection, and hide closed
native dialogs even though the shared panel has display:flex. Keep the fix in the shared
component and its existing tokens. Final viewer72 and queue19 checks pass.

Sky-only wash gain changes .032→.0384, under the user's explicit no-preview authorisation.
Epoch **drawn-night-film-realtime-v3** records this intentional difference. The night grade,
schema, codec and strict tolerances do not change. 336 determinism and26 epoch comparisons
pass; corpus222/224 carries a single-pixel cold/link repeat at cottage-border wake t=0,
(1718,500), maxΔ1. BASELINE and `film-real-time/strict-exceptions.json` record its full
signature. This observation is unclassified; neither these passing sweeps nor a new epoch
repair the historical maximal/far-out-east faults. No repeat-until-green run or wider gate.

Production verification of **2727356**: served JS/CSS match the final build, viewer72/72,
actual automatic Walk/Here-orbit/Grand-orbit downloads, and real entry/tend/share6/6.
Both orbit movies retain the measured altitude and ambient cadence and decode within
the existing budget. Retain the known strict-pixel exceptions. After verification remove
977MB of duplicate lane captures under the requested retention policy; reports, fault
pairs, representative movies, live proof and all canonical epochs remain.

### 2026-09-10 — Original-colour Still and a closed portfolio orbit

Calvin requested the screen-colour capture alongside the five paper editions, with the
papers remaining primary, and an “Orbit — 360” preset suitable for looping, at an automatic
medium pace. Direct deployment is authorised after checks.

Add **None** as the last Still-only paper choice. Cream remains the initial selection.
None bypasses ink conversion and the extra print grain; the existing frame capture,
resolution controls and PNG/JPG encoders remain the source. Record `none` in filenames
and metadata. An optional timestamp is appended on the existing cream caption strip,
without changing picture pixels. None is not a sixth ink/paper pair or a waiver of the
contrast gate. The other prints keep the last actual paper choice; choosing any real
paper synchronises all three prints again.

**Orbit — 360** makes one twenty-second circle around the grand tree, falling back to the
current place when that tree is absent. Keep the radius choice, with no speed or length
control for this preset. Use the existing fixed-altitude survey. Ease the first and last
tenth of the turn and return to the exact first pose, including fov and target. To close
the entire moving image, this preset alone samples a cosine ambient breath: forward and
back over the same short interval, never faster than live time. It starts and ends at the
visitor's exact t, with zero time velocity at the seam. This treatment was stated before
validation. Standard Walk and orbit shots continue sampling one second per video second.
No crossfade, duplicate scene, shader-clock override, or world change is introduced.

This is an export-only addition. Retain **drawn-night-film-realtime-v3**: no renderer,
schema, codec, seed stream, population, terrain, entry predicate or grade target changes.
The source loop's actual first/last 2560×1600 frames are byte-identical (maxΔ0). Encoded
VP9 is lossy, so decoded-image fidelity is reported separately from that strict result.
BASELINE records the complete checks and the production verification.

Production **5a98495** verified with matching served assets, a real600-frame20.038s loop,
and live tend/share6/6. The first live Still check is15/16: an optional timestamp redraw
comparison fails, with insufficient pixel instrumentation to quantify the initial result.
One evidence-instrumented diagnostic passes16/16 at maxΔ0. Carry the first observation as
unclassified; the repeat is not a fix. Keep both reports, the diagnostic source/stamp pair,
and explicit future pixel/view recording; do not alter rendering or widen a gate.
BASELINE records this limitation and the removal of852MB of redundant lane media.


### 2026-09-11 — Test encoder headroom before changing the drawing's texture

The grainy WebM report has two distinct sources: deliberate paper tooth in the garden
and detail loss from the fixed 12 Mbps recording budget at Retina canvas sizes. Calvin
approved comparing a 40 Mbps recording while holding resolution, frame rate, camera,
animation and grain fixed. Add a test-only bitrate override to `film-check.mjs`, with
explicit requested/effective/measured reporting; no user-facing quality switch or
runtime change is introduced by this audition.

The 2560×1600, twenty-second 360 comparison preserves all 600 camera/time samples exactly,
passes existing Film functional/timing checks, and visibly retains more stippling and
ground detail. The file grows 24.1→72.0 MB; measured bitrate grows 9.63→28.72 Mbps.
Recommend 40 Mbps on this evidence, and retain the drawing's existing paper grain.
Leave production at 12 Mbps for review of the delivered test movie. BASELINE records
the limited scope and first-frame quality measurement; no broad-device performance,
lossless encoding, new epoch or full gate-suite claim follows from this single test.


### 2026-09-11 — Prefer resolution before promising 60 fps

The approved larger-frame and faster-frame-rate comparisons are local auditions.
Extend `film-check.mjs` with explicit DPR 2/3 and 30/60 fps test flags. Preserve defaults
and all existing tolerances. The 60 fps override is a hashed local Vite response
substitution, restricted to 360 shots; it does not change source files or reach the UI.

The larger 3840×2400 recording gives visibly clearer fine drawing detail and meets
the existing 30 fps recorder budget (598/600 frames, 20.134s). The native-size 60 fps
attempt averages 55.85 fps and takes 21.470s, despite requesting 1200 frames over 20s.
The old 10% duration allowance admits this file, but that allowance cannot be used
to advertise sustained 60 fps. Record the missed target, without retiming the movie
or repeating until it agrees. It is evidence about the current recorder, not a
fundamental browser/GPU limit; the path still renders/settles twice per output frame.

Recommend larger 30 fps for portfolio detail and native 30 fps /40 Mbps for smaller
downloads. Keep both test videos for Calvin's review; production remains unchanged.
A future 60 fps implementation needs rate-aware recording and Walk integration, a
truthful frame-rate status, and its own timing acceptance before becoming an option.
No visual standard or world identity changes in this experiment.


### 2026-09-11 — Ship the approved larger 30 fps Film

Calvin selected the larger-frame recommendation and authorised deployment. Every Film
shot now requests a 90 Mbps WebM at 30 fps, fitting the current view into a 3840×2400
landscape envelope (swapped for portrait), without cropping or stretching. The tested
16:10 view is 3840×2400; 16:9 is 3840×2160. Respect the existing adapter texture limit
and report the actual output dimensions after download. There is one recording quality,
with no additional UI controls. The 60 fps experiment remains test-only and is not shipped.

Resize the existing renderer only while Film owns it, preserving the CSS-authored paper
grain scale. Restore the exact prior pixel ratio and the current display size on every
exit, alongside the existing pose, clock, walk and tending state. Await a browser-frame
boundary after resize so the first frame uses the new render-target dimensions; release
that wait on hiding or cancellation. If the window changes size during capture, stop
with an explicit message and restore instead of encoding a movie with changing dimensions.
Reuse the Still producer's device-limit query; its behaviour and data path are unchanged.

Keep the existing Film camera and ambient sampling at 30 fps, including the closed 360
ambient breath. No schema, share codec, world population, seed stream, terrain, palette,
UI design token or entry predicate changes. Retain epoch drawn-night-film-realtime-v3
and all existing thresholds. BASELINE records acceptance and live verification separately.


The final larger-Film suite carries one additional unclassified Still comparison:
authored t=73.25, pixel (1931,34), green 131→130, maxΔ1. The later timestamped frame
is exact; one pre-deploy production control passes 16/16. Neither result classifies
the initial observation or proves this exact signature pre-existing. Preserve the
source/download pair and full signature. Apply Calvin's earlier carried-red direction
to this strict-redraw observation, state the exception before deployment, and retain
all thresholds. Film 11/11, recovery 18/18, units 263/263, viewer 72/72, queue 19/19,
determinism 336/336, identity 26/26 and night grades 11/11 pass. BASELINE has the evidence.


Production **b347240** verified with matching assets, actual 3840×2400 Walk/360
downloads at the 90 Mbps encoder setting, live viewer 72/72 and real entry/tend/share 6/6.
Preserve the carried one-pixel Still observation. After verification, remove 2.55 GB
of redundant release media and 2.42 GB of passing temporary sweep frames under the
requested storage policy; retain both live recordings, compact visual evidence, all
reports, and every failure/control pair. BASELINE names the complete retention manifests.


### 2026-09-14 — Prose must reach the drawn world

The warm/cold requests reach the real gardener and return valid schema changes, but sky retuning kept its old target and signed pole-colour changes used a clamping subtraction. Repair those existing revision channels rather than changing the prompt, schema or palette. Derive pole and ground-light endpoints from `fromWorld`/`world`, not a sampled animation frame, so settlement and time jumps cannot restore an old light position.

The drawn paper wash also needs to expose the existing sky and air registers. Derive a bounded, zero-luminance chromatic offset from the existing night-sky anchors relative to dusk-teal; leave the default offset zero. Resolve clear/settled/hazy/misted as 1.5/4.5/24/42% maximum wash coverage. This intentionally distinguishes requested mood without changing the default settled 4.5% coverage, time progression, foliage clamps, terrain, population or drawing vocabulary. It is a shader change and expects a judged epoch, proposed `drawn-night-prompt-reach-v3`; do not overwrite the standing epoch to clear a comparison.

Suggestions are promises about available changes. Replace the already-satisfied “one great tree” and unsupported “further off” cue with a blossom-colour request and “Just one light”. Read current schema/facing on each rotation and skip fulfilled/capped suggestions. The generic bar receives a callback and retains no world dependency; the gardener remains the interpreter of the prose. The final blossom wording is “Make the blossom purple”. White's existing hue anchors read yellow-green in the drawn foliage clamp; preserve that diagnostic and do not advertise white while leaving its appearance unchanged.

Ten final suggestions have visible effects with real recorded gardener responses replayed through the product input, plus repeated warming/cooling and the resting prompt. This is evidence for these responses and states, not a guarantee that a language model can never answer differently or that an off-screen edit will appear in the current view. The one-light check deliberately turns around.

Carry the final strict reds plainly: determinism **328/336**, recorded corpus **222/224**, predecessor identity **22/26**. Every failed determinism/corpus comparison is one pixel/maxΔ1; three tending-versus-cold comparisons retain 3px/maxΔ1. Earlier candidate greens are not substitutes. No retries for agreement, tolerance/grade widening, speculative shader fixes or unsupported causal classification. BASELINE names the full signatures and retained pairs. Unit/build/rotation/night grades and two measured Film recordings pass. This is a local candidate, not a deployment or an all-green claim.


### 2026-09-14 — Prompt-reach release authorised

Calvin requested deployment after the local comparison and explicit carried-red report. Source and build hashes match the tested candidate exactly. Declare **drawn-night-prompt-reach-v3** from a single new 24-frame recording at t=0/3600, under `shots/lanes/prompt-reach-release/`. Three predecessor frames retain one-pixel/maxΔ1 differences (dusk05, dusk08, night03); inspect their 1:1 judgement sheets and preserve them. This new recording does not supersede any failed determinism/corpus check or classify its cause. The exact epoch summary and consent are in `shots/epochs/drawn-night-prompt-reach-v3/EPOCH.md`.

Publish with the stated exceptions: strict determinism **328/336**, corpus **222/224**, prior identity **22/26**, three tiny mist-target diagnostics and the standing entry/Still limitations. No thresholds were changed. Build/types/stock-contrast/key-leak, **272 units**, **10/10 suggestions**, **6/6 rotation**, **11/11 night grades** and two measured Film cases pass. Production verification is recorded separately after deployment.


### 2026-09-15 — Prompt-reach production verification

**b468000** is live at **garden.nemi.studio**. Served **index-T3FO71Bn.js** and **index-SxnyUCqO.css** match the tested build byte-for-byte. The night Open Graph image is still referenced by the HTML and its served bytes match the local asset. Evidence: `shots/lanes/prompt-reach-release/live-complete/report.json`.

Production checks pass **20/20**: fresh night entry, a normal welcome-button click, real **Make it warmer** and **Make it colder** requests, visible fixed-time colour changes, original seed retention, all three static previews, and Share through **https://garden.nemi.studio/g/3etkxa0dcm** into a fresh context with identical complete schema and seed **2a476t446g**. Warm/cool each change 759,699 pixels of the 1280×800 fixed-pose/time view (74.19%, maxΔ38). This is a real-model production interaction, not replayed replies.

The first live attempt timed out while waiting for the welcome button to become stable, before any tend. Its original report is retained in `live/`. The complete run pauses the engine before the welcome screenshot/click, following the existing deterministic UI test procedure; the button is visible and enabled and is clicked normally. No production code changed to make the check pass. This does not classify why the first automation attempt timed out.

A real production **Walk** Film downloads **74,989,846 bytes**, VP9 at 3840×2400, **299 frames /10.063 seconds** (29.71 fps). It passes the existing functional/timing budget and restores camera, clocks, walking and display state. The UI reports **38/300 frames ran long**, so there is no claim of sustained perfect 30 fps. Movie, sample traces and compact frame sheet remain in `live-film/`.

The release preserves all carried strict-redraw/corpus/entry/Still findings. No gate was widened or relabelled green. Epoch **drawn-night-prompt-reach-v3** records the approved picture and does not close those faults. Remove **27 duplicate release images /140,584,120 bytes** only after verifying the immutable epoch copies; retain both welcome-attempt reports, the live colour frames, export viewer, Film and the three epoch judgement sheets. The exact retention manifest is in the release lane.

### 2026-09-15 — Woodland variety is stable tree identity

Add silver birch, weeping willow, English oak and copper beech as visual profiles of the
existing tree system. Shape, size, bark, leaf footprint and sway distinguish them. Keep the
original tree and pink blossom. The new kinds use private seeded identity/structure
streams, fixed 13-limb/12-lobe recipes and the existing tree/mark budgets. Profile selection
must not consume a historical placement, acceptance, blossom or palette draw.

The same recipe supplies rendered limbs, crown bounds and harvest queries. A side array
carries profile identity without changing the tree table; tree centre attributes use a
fourth component rather than spending another GPU vertex buffer. Ordinary clouds retain
three-component centres. Browser checks cover slot reuse, paired colour and bow offsets.
Birch and beech bark are flat authored pigments with ink texture; leaf colours retain the
existing saturation/lightness clamp and respond to both sides of a palette tend.

The entrance's original four anchors remain. An early oak crown was too wide for the
existing entry unit gate; narrow/shorten that entrance specimen instead of changing the
predicate. Field oaks keep their broader proportion. Baseline census first, paired census
and new fresh visits after: all three 30-visit sets pass. Night grades remain 11/11 under the
existing standard. No new schema field or gardener rail is introduced, so this is an
automatic woodland mix, **not a claim that named-species chat commands now work**.

Record **336/336 strict fixture checks** and **223/224 corpus checks** accurately. The
remaining corpus mismatch is overgrown-ruin/kneel, seed the-garden-v2, t=0, one pixel
(1385,766), maxΔ1, RGB 69/91/66 → 69/91/65, on Apple/Metal. It is unclassified and retained
with its full pair, exact camera and hashes. Do not infer its cause from the harness's
generic GPU wording, rerun it until green, or treat the fixture pass as a repair of older
maximal-canopy faults. No gate was widened. Stocks 45/45 and Film 11/11 pass; Film reports
some late frames at the largest size.

Propose epoch **drawn-night-woodland-v3** after the visual comparison. Keep the approved
index intact until Calvin sees and accepts the candidate. The review explicitly labels
its four-profile development substitution; final gates and the ordinary garden are not
substituted. Implementation and evidence are in [WOODLAND-STYLES.md](WOODLAND-STYLES.md).
This is a local candidate, not a production release.

### 2026-09-16 — Publish the approved woodland picture

Calvin authorised deployment after the local review and explicit corpus exception. Seal
**drawn-night-woodland-v3** from the already-reviewed, hash-verified frames and publish
through the existing GitHub main/Vercel production route. The release build is identical
to the tested candidate. Keep the corpus single-pixel failure and historical faults in the
record; identity approval does not make those checks green. No implementation changes were
made in the deployment turn. Verify the served build, fresh night entry, real tend, share
round-trip, export viewer and Film on garden.nemi.studio.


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

## 2026-09-24 — a separate ambient build, same world (local)

The marketing hero gets `vite.ambient.config.ts` and `dist-ambient/`, with its own
bootstrap and no imports of the interactive Engine/Rig/UI entry. The existing production
build, routes and WebGPU gate stay intact. This target deliberately selects Three's WebGL2
backend for broader embedding support; it does not add fallback behavior to the Garden.

The static camera makes a stable draw subset possible: retain every potentially visible
mark in original order, discard empty/off-camera records, and retain off-camera shadow
casters. Original stream arity, schema and generated positions are unchanged. The fixed
shadow map can be cached; its texture is 1024² here. Three decorative dust layers are
omitted, while stars, motes, petals and plant sway remain. `buildOutput` gains optional
grain/dither flags with unchanged defaults. Its ordinary output passes the full 26-frame
identity check against `drawn-night-woodland-v3` at zero tolerance.

The decision ledger, measurements and limits are in `AMBIENT.md`. In particular, peak CPU
generation is not reduced by draw compaction, a phone-shaped viewport is not a phone,
and the first observed 1.611s startup is not erased by faster subsequent samples. The
actual live Vimeo clip was located, but its seed/camera differ from the retained authored
master. Exact-source matching and physical mid-range acceptance remain open. No production
deployment or full-Garden identity-epoch change is made in this lane.

## 2026-09-24 — ambient fidelity takes priority over conservative pixel caps

The ambient shot now uses native device DPR with a minimum of 2 and no fixed backing
dimension or total-area cap. Output grain and dither belong in the renderer, so the host
preview and integration guidance no longer add a grain overlay. Ground dust and both
canopy-dust layers return: all measured means stay below the requested 8 ms limit
(4K at DPR 2: 2.33 ms, 17 draws on this M5 Pro). Cached 1024² shadows, stable compaction,
WebGL2, locked framing, 30 fps ceiling and visibility/reduced-motion behavior stay as before.

A larger canvas alone is insufficient: Three's point material sizes its marks using
renderer DPR. The first paired comparison exposed undersized stars/dust; ambient now
sets real renderer DPR as well as matching the full Garden's grain scale. The final
contact sheet asserts identical world, pose, time and dimensions and includes 1:1 crops.
It intentionally excludes the unrelated Vimeo frame from the earlier sheet. Evidence:
`shots/lanes/ambient-fidelity-v1/matched-comparison/` and `final-check/`; earlier diagnostic
frames are retained, not overwritten.

The measurement does not prove mid-range/mobile battery or Internet cold-load budgets.
Native DPR increases render-target memory; this is an explicit fidelity tradeoff. The
interactive build/source/routes remain byte-for-byte unchanged in this correction; no
production deployment or world identity epoch is introduced. See `AMBIENT.md`.

## 2026-09-24 — ambient star fidelity requires first-draw GPU state, not CPU DPR

Three-way isolation puts the pronounced star delta between full/WebGL2 and ambient/WebGL2,
not between full renderer backends. Actual star arrays, shaders and blend state are equal.
The initial ambient shader uniform is DPR 1 while the CPU renderer reports DPR 2; a redraw
at the same time corrects it. A reduced-motion visitor would otherwise keep the wrong frame.

Use an ambient-local Three r185 setup workaround: initialize screenDPR's new uniform with
its renderer's ratio, leaving normal subsequent updates intact. No added warm-up render or
star multiplier. It is imported only by ambient; no installed-library/shared-material edit.
Upgrade regression: compare the uploaded uniform and actual first-frame sky against full
WebGL2. The corrected 230,400-pixel crop is byte-identical, and 4K mean is 2.20ms (<8ms).
`AMBIENT-STARS.md` records evidence, limitations and the retained diagnostic attempts.

Separate open issue **FULL-RENDERER-FALLBACK-01**: the product gate rejects unavailable
WebGPU, but Three's default fallback still admits WebGL2 if renderer initialization fails
after that preflight. A forced device-creation failure proves the path on the unmodified
full build; the production public bundle carries the same configuration. This conflicts
with the gate's no-fallback wording. Decide and test the policy in a full-build lane.
Existing analytics cannot measure its session share: no renderer/backend or failure-stage
event exists. No percentage is inferred from browser mix and no telemetry is added here.

## 2026-09-24 — ambient deployment preparation without deployment

**Decision:** prepare a self-contained Webflow block and physical-device diagnostic;
do not deploy, push, link a project, alter DNS or modify the interactive Garden.
The new Vercel project's intended Root Directory is `ambient`, with outside-root source
access enabled and dashboard-only build/install/output overrides. A locally tested build
command copies the existing `dist-ambient` artifact into `ambient/dist` for static hosting.
This avoids inheriting the Garden's explicit root `vercel.json` build/API/route settings.
No hosting configuration file is added or changed.

The production embed admits only initial viewport >=768 CSS px, normal motion, no explicit
saveData, and successful WebGL2. It waits for visibility before allocating the throwaway
probe or requesting the iframe, then releases that probe. Failed admission requests only
the high-priority Webflow AVIF. The fixed 16:9 poster remains as the base layer. Visibility
uses the existing child's source/origin-checked handshake, avoiding premature messages to
about:blank. A later disallowed policy removes the frame; a refused visit remains poster-only
until reload, so rotating a refused portrait phone does not start a download unexpectedly.

The independent measurement page intentionally bypasses the production width gate to
measure otherwise excluded phones. It saves operator/model/network/cache provenance,
first frame, CPU+GPU mean, transfer totals, actual backend, frame rate and admission
assessment; reduced-motion results have no mean. It records interruptions/failures and stops
after sampling. It does not infer battery use from short render timings.

**Evidence:** 53/53 checks and local M5 Pro 481.2ms / 2.1607ms / 17 draws in
`shots/lanes/ambient-embed-v1/check-2/`; 142 protected files unchanged in `verification/`.
The earlier check was blocked by the browser's local-network policy, not counted as a
passing run. No renderer settings, picture identity, gate thresholds or fallback changes.

**Still open:** hostname not live, actual Webflow AVIF URL, physical Android/iPhone runs,
hosted framing headers and thermal observations. Retain 768px provisionally, without
claiming an evidence-based phone threshold. Width is not device class: landscape phones
may be admitted. Protocol and final copy-paste block are linked from `AMBIENT-EMBED.md`.

## 2026-09-25 — give garden-ambient its own deployment root

**Decision:** `ambient/` is the Vercel Root Directory for garden-ambient, with its own
private package entry and `vercel.json`. The existing shared `src/` remains in place;
Vercel outside-root source access stays enabled. A small `ambient/build.mjs` calls the
unchanged root `build:ambient`, checks ambient entry and visibility protocol, and stages
`dist-ambient` byte-for-byte into `ambient/dist`. The root Garden config/build/output is
untouched. A nested deployment configuration is specifically authorized by this wiring lane.

**Cause confirmed:** the new ambient project had an empty Root Directory, Vite/`dist`,
a production `npm run build` override and old `main` commit `b7b9ff2`, so it built the
interactive Garden. Merely changing the domain could not select local ambient code.

**Release:** source upload explicitly targeted garden-ambient from temporary isolated
staging, without re-linking the existing Garden or triggering Git-linked deployments.
Vercel built the wrapper successfully and aliased `dpl_GBypLEppuEbwk8eBziESkGZbLDZC`
to ambient.nemi.studio. Production identity and actual cross-origin checks pass (21/21);
local runtime 41/41, embed 53/53, ambient unit 5/5, types/build/key-leak pass. Protected-file
hashes cover 290 files across both repositories. The interactive deployment ID, public
bundle, configuration and embed code did not change. No rendering/epoch/fallback work.

These additions remain local; future Git-based ambient releases must include this source.
The existing interactive project was not pushed or redeployed. Full recipe and evidence
are in `ambient/DEPLOYMENT.md` and `shots/lanes/ambient-wiring-v1/`.
