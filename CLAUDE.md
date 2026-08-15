# CLAUDE.md — how to work in this repository

The canonical documents come first and this file does not override them:
[`LOOK.md`](LOOK.md) is the charter (what the picture must be), [`LAWS.md`](LAWS.md) is the
constitution (the invariants that make the charter checkable), [`SCHEMA.md`](SCHEMA.md) is
the prose→world contract, [`BASELINE-V2.md`](BASELINE-V2.md) is the evidence, and
[`DECISIONS.md`](DECISIONS.md) is why things are the way they are.

This file holds working discipline: rules about *how a lane is run*, not about what the
world looks like. Anything here that constrains a guarantee is mirrored into `LAWS.md` and
the law is the authority.

---

## LANE FOOTPRINT OWNERSHIP

Applies whenever lanes run in parallel.

**A running lane OWNS its declared footprint.** Not "is working in" — owns.

| lane | footprint |
|---|---|
| **FORM II** | `src/world/**` and its own lane directories |
| design system | `src/ui/**` |
| tooling lanes | `tools/` |

While a lane runs, other sessions **do not edit, bisect, or "fix" files inside it.**

### A red gate inside someone's footprint is not a discovered emergency

It is the owner's **in-flight state**. A lane mid-bisection has deliberately broken code in
its own files — that is what a bisection IS — and a second session that arrives, sees a
failing gate, and starts helping is not catching a bug. It is overwriting the experiment that
was about to identify one. Two sessions bisecting the same file cannot both hold a variable
fixed, so neither result means anything, and the file ends up in a state neither of them
chose.

This is not hypothetical. `marks.ts` had two independent bisections land in the same
`commit()` within minutes: one holding the range path off to keep the determinism gate green,
one splitting the attributes to find the cause. Each invalidated the other's reading, and the
gate result that came back belonged to nobody.

### Findings are handed over in writing, and then left alone

If you find something in another lane's footprint, write it down where the owner will hit it —
a comment block at the site, or that lane's entry in [`DECISIONS.md`](DECISIONS.md) — and stop
there. **A bisection is worth handing over; a fix is not yours to make.** Include what you
ruled out, not only what you suspect: "not the landmark, identical pixel count with a per-tick
commit added" saves the owner the same hour it cost you.

Then leave it. The owner reads it when they get there.

### A file you did not write is a file you do not stage

The rule above is about editing. This one is about committing, and it is the same rule facing
the other way: **stage by explicit path — every file named on the command line, never `git add
-A`, never `-u`, never a bare `commit -a`.**

`git add -A` does not know which lane an edit belongs to. A documentation commit swept up 200
lines of another session's in-flight tests and 67 lines of its harness, and the back-out
returned only the tests — leaving the harness committed and asserting behaviour whose tests no
longer existed. Nothing failed, because a swept file fails nothing: the commit was green, just
green about somebody else's work.

That it cost nothing was luck. The owning session still had the edits in context and re-applied
them; one that had ended would have left the tree green and wrong. See
[`DECISIONS.md`](DECISIONS.md), 2026-08-15.

### What this does not license

It does not license shipping a red gate. It licenses a lane being red *while it runs*, and it
puts the responsibility for the colour on the lane that owns the file — not on whoever passed
by. If a footprint's gate is still red when its lane reports, that is the owner's finding to
declare ([LAWS §2](LAWS.md), [§14](LAWS.md)), stated plainly and not quietly left for the next
session to trip over.

---

## EVIDENCE WRITE-GUARD

**Recorded evidence cannot be overwritten by any tool in this repository.** Not "should not" —
cannot. [`LAWS.md` §13](LAWS.md)'s enforcement clause is the authority and
[`tools/evidence.mjs`](tools/evidence.mjs) is the mechanism; this section is what it means for
how you type a command.

This exists because the discipline failed once, in the form lane, and cost 168 frames of a
previous epoch's build. The command was correct in every character a person types — it was the
TOOL that dropped `--out`. So the rule is no longer a thing to remember.

### What it changes about running a capture

- **Render into `shots/lanes/<lane>/`, and pass `--lane <name>`.** That is now the DEFAULT for
  every capture tool; an unnamed run lands in `shots/lanes/scratch/`. The old defaults —
  `shots/dusk`, `shots/rimsweep-<label>`, `shots/ab`, `shots/grain`, `shots/easing`,
  `shots/swatch` — were the shipped, standing-evidence paths, which meant the easiest thing to
  type was the thing that overwrote the record.

- **A sealed path is refused, and no flag unseals it.** `shots/EVIDENCE.json` is the register.
  If a tool refuses, it prints the path, the register entry's reason, and the law. Do not look
  for a way around it: **new evidence becomes evidence by being NAMED in `BASELINE-V2.md`**
  (§13 rule 4), never by landing on top of the old. The one exemption is
  `epoch.mjs --declare`, which writes a NEW epoch directory beside the old ones.

- **`--force-dest` unlocks clause 2 only** — writing inside `shots/` but outside
  `shots/lanes/`. It does not, and will never, unlock a sealed path.

- **A flag you pass and the tool never reads aborts the run.** So does an unknown flag. If a
  tool refuses a flag you expected it to have, that is the tool telling you the truth about
  itself; wire the flag through rather than dropping it.

- **Reading sealed evidence is unrestricted.** `identity.mjs` diffs against it, `sheet.mjs`
  composes from it. The law is about writes.

### When you add a capture tool

Write frames through `capturePng` in [`tools/boot.mjs`](tools/boot.mjs) — the guard lives at
that chokepoint, so a tool that goes through it is safe whether or not its author remembered.
If it writes images by another route (a `sharp().toFile()`, say), wrap the path in
`guardWrite(path, { tool })`. Resolve the output root once with `destination({ requested,
fallback, tool, forceDest })` before anything renders, and parse arguments with `strictArgs`.

### When a directory genuinely stops being evidence

Remove it from `shots/EVIDENCE.json` in a deliberate, reviewable edit, and say why in
`BASELINE-V2.md`. That is the only door, and it is meant to be a decision rather than a flag.

---

## CAPTURE DISCIPLINE

Four standing rules govern every capture run: **scope** (how much), **courtesy** (whose
machine it is), **headless** (whether the window has to exist at all), and **the adapter**
(which GPU drew it). They apply to every session without being restated.

### 1. Scope — full sweeps are rare, mid-lane captures are scoped

**Full evidence sweeps run at exactly three moments:**

1. **lane end** — the mandatory sweep the report's claims rest on;
2. **epoch re-record** — [`LAWS.md` §17](LAWS.md) judging and declaration;
3. **diagnosing a failing gate that needs the full picture** — [`LAWS.md` §14](LAWS.md)
   says a failing gate is read before it is obeyed, and reading it sometimes takes
   everything.

A full sweep means all poses, both endpoints of the long dusk, all fixtures, rim sweeps.
**Never as routine per-step verification.**

**Mid-lane, capture the SCOPED subset only** — the poses and fixture(s) the change can
plausibly reach:

| the change | what to capture |
|---|---|
| shader / material edit | 3–4 representative poses on **one** fixture |
| a species change | the poses that contain it |
| tooling-only change | **zero** captures |

If a capture tool lacks a scoping flag (`--shots a,b,c` / `--fixture X`), **add one before
using it** — it pays for itself within the lane. What exists today:

- [`tools/shotset.mjs`](tools/shotset.mjs) — `--only a,b` and `--fixture <id>` ✓
- [`tools/capture.mjs`](tools/capture.mjs) — one shot by name, `--fixture <id>` ✓
- [`tools/verify.mjs`](tools/verify.mjs) — `--only name1,name2` and `--fixture <id>` ✓
- [`tools/rimsweep.mjs`](tools/rimsweep.mjs) — `--fixture <id>` only; **no pose scoping yet**
- [`tools/identity.mjs`](tools/identity.mjs) — whole-lane by design; **no pose scoping yet**

**[`tools/verify.mjs`](tools/verify.mjs) is exempt.** The determinism triple gate is cheap
and may be run freely, at any point, as often as is useful.

**What this rule does and does not change.** It changes *when evidence is gathered*. It does
not change *how much evidence a finished lane presents* — the lane-end full sweep is
mandatory and unscoped, and [`LAWS.md` §7](LAWS.md) still decides what a claim about the
picture is allowed to rest on.

### 2. Don't steal the machine

A capture run is a guest on a machine someone is working on. It **must never take focus or
put a window over Calvin's work.**

- **Headless, so there is no window at all.** Settled and measured — see §3. `launch()` in
  [`tools/boot.mjs`](tools/boot.mjs) defaults to headless, and a tool that passes
  `headless: false` is asserting it needs a window and owes the reader a reason.
  [`tools/profile.mjs`](tools/profile.mjs) is the only one that does.
- **Never foreground anything.** No `bringToFront()`, no focus calls, no step that raises a
  window — including in the one headed tool.
- **One browser session per batch.** Open once, shoot every pose, close once. Never
  open/close per shot — each launch is another chance to steal focus, and the churn is the
  slowest part of a sweep anyway.
- **Announce full sweeps before starting them.** Before any lane-end or epoch sweep, print
  a one-line notice with the expected duration so Calvin can time it. A full identity sweep
  is 24 frames, two contact sheets and **about 10 seconds** — and it needs the GPU
  uncontended (the contention signature in [`LAWS.md` §14](LAWS.md)), so it should coincide
  with him *not* hammering the machine regardless.

**`--window-position` is not the fix, and it was tried.** macOS clamps every out-of-bounds
value back onto the display — negative to (0, 33), positive to (528, 77) — so it would move
the capture window to a *more* predictable place over Calvin's work while reading, in the
diff, as a fix. Do not add it to `GPU_ARGS`; see DECISIONS, 2026-08-08.

### 3. Headless — answered 2026-08-08, and how it gets reopened

Headless Chromium renders this world **byte-identically** to headed: 24 adversarial poses at
both endpoints of the long dusk plus both contact sheets, at tolerance 0, against epoch
`form`, against a headed control run in the same session, and against a second headless run.
Same adapter either way — `apple` / `metal-3`, no SwiftShader fallback. **Headless is the
default.** The full table and the reasoning are in DECISIONS.

What that claim covers is **pixels**. It does not cover frame cost or retained heap, which is
why [`tools/profile.mjs`](tools/profile.mjs) stays headed. Extending the claim there would be
asserting something nobody measured.

**If a headed run ever disagrees with a headless one, at any tolerance:** that is a change of
render environment, it is epoch-class ([`LAWS.md` §17](LAWS.md)), and it is a hard stop — not
a flag to flip past. `node tools/identity.mjs --lane <x> --headed` re-runs the comparison,
which is why both paths stay runnable.

### 4. The adapter is part of the identity

**No frame is captured before the hardware adapter is asserted.**
[`LAWS.md` §19](LAWS.md) is the authority and
[`launch()` in `tools/boot.mjs`](tools/boot.mjs) is the mechanism; this is what it means for
how you run a tool.

Read §3 again and notice what it rests on: *same adapter either way — `apple` / `metal-3`*.
That was always a premise of the headless claim and nothing checked it. `GPU_ARGS` **asks**
for the real GPU; `src/engine/gpu.ts` confirms that *an* adapter opened and never asks which.
A software rasteriser passed straight through and would have written a different picture
under the same filename.

- **Nothing to type, and nothing to remember.** Every tool gets its browser from `launch()`,
  which asserts `apple` / `metal-*` before it hands one back and closes the browser if it
  cannot. The check reads the adapter off a stub page Playwright fulfils itself — no dev
  server, no engine boot, 12 ms.

- **A refusal names the adapter.** `google / swiftshader ← a SOFTWARE rasteriser` means the
  fault is in the flags reaching Chromium, not in your code. `--use-angle=metal` is the flag
  that keeps this machine off SwiftShader; `--enable-features=Vulkan` without it is the known
  way onto it. If you are launching Chromium by hand for a side check, you are outside this
  guard — use `launch()`, or expect a software adapter and do not treat what it renders as
  evidence.

- **There is no relaxation flag and do not add one.** Moving to another machine is a reviewed
  edit to `REQUIRED_ADAPTER` plus a line in `BASELINE-V2.md`/`DECISIONS.md` — the same door
  §13 uses for unsealing evidence, and deliberately not a keystroke.

- **An unexpected adapter is a hard stop, not a constant to widen.** It is a change of render
  environment and epoch-class, exactly as a headed/headless disagreement is (§3 above,
  [`LAWS.md` §17](LAWS.md)).
