// landmark.mjs — DOES A COLOUR REVISION REACH THE GREAT TREE?
//
// Usage:
//   node tools/landmark.mjs --lane range                   the three colour sentences
//   node tools/landmark.mjs --lane range --register golden one of them
//   node tools/landmark.mjs --lane range --keep            leave the frames on disk
//
// ── WHY `reach.mjs` CANNOT ANSWER THIS ───────────────────────────────────────
//
// `tools/reach.mjs` boots a world, boots a second world with one field changed, and diffs
// the pixels. On `palette.register` it is green, correctly, and has been since Phase 3A —
// because a COLD BOOT of a golden world paints the landmark gold. `GrandTree.build` calls
// the same `anchoredMarkColor` every other crown calls.
//
// The defect this tool exists for is not on that path. It is on the TEND path, which no
// gate in this project drives: a garden that is REVISED from green to gold while somebody
// is standing in it. Two worlds are alive at once there, every mark carries a colour for
// each of them, and the landmark is the one crown in the file whose builder writes only one.
//
// So the question has to be asked in the shape it actually fails in:
//
//     Stand in a garden. Change its colour. Does the great tree change with it?
//
// ── THE THREE FRAMES, AND WHAT EACH PAIR MEANS ───────────────────────────────
//
//   A · the garden as it was, cold.
//   B · the same garden TENDED to the new register, stepped past the settle.
//   C · the new register COLD-BOOTED — what the tend is trying to arrive at.
//
//   A vs B   did the picture move at all? On the landmark's crown, this is the finding:
//            zero here with the meadow moving is a frozen landmark.
//   B vs C   did it arrive? This is the honest one, and it is not expected to be zero —
//            a tended world and a cold-booted one are not promised byte-identity by
//            anything (LAWS §16 is about a LINK, and a link cold-boots). What it is
//            expected to be is SMALL and of the same order as the meadow's own B vs C.
//
// ── THE POSE IS A PROBE, NOT A SHOT ──────────────────────────────────────────
//
// None of the fourteen framed shots fills a frame with the landmark's crown — they are a
// LOOK set and this is an instrument, which LAWS §7 keeps apart. The pose is composed here
// from `__garden.grand()`'s own measured base and crown extent, so it frames the crown this
// build actually grew rather than the one a hand-copied coordinate remembers.

import { mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  applyPose,
  applyTime,
  bootWorld,
  capturePng,
  ensureServer,
  launch,
  loadShots,
  openWorldPage,
  timesOf,
  warmup,
  DEFAULTS,
} from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { LANES, reportAndExit, strictArgs } from './evidence.mjs'
import { AUTHORED_SCHEMA } from '../src/world/schema.ts'

const args = strictArgs(process.argv.slice(2), {
  tool: 'landmark.mjs',
  flags: ['lane', 'register', 'dpr'],
  booleans: ['keep'],
  allowPositional: false,
})

const DIR = resolve(LANES, args.lane ?? 'scratch', 'landmark')
const DPR = Number(args.dpr ?? DEFAULTS.dpr)

/**
 * The revisions to try, and every one of them is a PALETTE-ONLY revision on purpose.
 *
 * `revisionReach` reports `{ colour: true, grand: false }` for these, which is the exact
 * combination the landmark is skipped by. A revision that also moved the stature would
 * rebuild the tree for another reason entirely and would report a pass this tool has no
 * business claiming.
 */
const REVISIONS = [
  { id: 'golden', to: { palette: { register: 'golden' } }, says: '"Golden trees."' },
  { id: 'teal-cool', to: { palette: { register: 'teal-cool' } }, says: '"Colder leaves."' },
  { id: 'blossom', to: { palette: { bloomColour: 'white', blooms: 'abundant' } }, says: '"White blossom."' },
  /**
   * NOT A COLOUR REVISION, AND HERE ON PURPOSE — the control from the other side.
   *
   * A stature change is the one revision `GrandTree.retune` has always handled: it reports
   * `{ grand: true }`, the tree is rebuilt, and two of them are alive at once. If this row
   * is short too then the defect is not about colour and the diagnosis is wrong; if it
   * arrives, the colour path is the only one missing and the fix belongs exactly there.
   */
  { id: 'stature', to: { grandTree: { stature: 'immense' } }, says: '"Make the old tree bigger."' },
]

/** Enough ticks to clear `TEND_DURATION` (4.83 s) with room, then the settle sweep. */
const TRANSITION_FRAMES = 320
const SETTLE_CAP = 40

async function stepPastSettle(page) {
  await page.evaluate((n) => window.__garden.step(n), TRANSITION_FRAMES)
  // The settle is the tiles rebuilding at a bounded rate, so it takes as many ticks as it
  // takes. Polled rather than guessed: a fixed number would be a number that is right on
  // this machine today.
  for (let i = 0; i < SETTLE_CAP; i++) {
    const s = await page.evaluate(() => window.__garden.tending())
    if (s.phase === 'idle') return { settled: true, sweeps: i, behind: s.behind }
    await page.evaluate(() => window.__garden.step(30))
  }
  const s = await page.evaluate(() => window.__garden.tending())
  return { settled: s.phase === 'idle', sweeps: SETTLE_CAP, behind: s.behind }
}

/**
 * A pose that fills the frame with the landmark's crown, and a second that contains none of
 * it — the control. Without the control a frozen landmark and a tool pointed at the sky are
 * the same reading, which is the mistake `reach.mjs`'s own first run made with `grove-walk`.
 */
function posesFor(grand) {
  const { x, y, z, height } = grand.base
  const crownY = y + height * 0.72
  // Far enough back that the whole crown is in frame, on the walk-line side so nothing of
  // the corridor grove stands between the witness and the tree.
  const d = height * 1.5
  return {
    crown: {
      name: 'landmark-crown(probe)',
      camera: { position: [x + d * 0.35, crownY * 0.55, z + d], target: [x, crownY, z], fov: 50 },
    },
    meadow: {
      name: 'meadow-control(probe)',
      // Same height and lens, pointed away from the landmark: whatever this reports is what
      // an ordinary crown does under the same revision, and the landmark is judged against it.
      camera: { position: [x + 220, crownY * 0.55, z + 240], target: [x + 420, 12, z + 470], fov: 50 },
    },
  }
}

/**
 * THE CLOCK IS PINNED FOR EVERY FRAME, AND THE FIRST RUN OF THIS TOOL DID NOT DO IT.
 *
 * It reported 100.00% changed for every pair including B against C — two worlds that differ
 * by nothing at all. The dusk drifts, `step(n)` advances it by n/60 s, and the tend needs
 * three hundred and twenty of them: B was captured six seconds later in the evening than A,
 * and the whole frame had moved because the light had.
 *
 * A negative result from an instrument is only evidence if the instrument could have
 * produced a positive one (`reach.mjs`'s header, and it applies to a saturated positive
 * exactly as well). Pinned to the manifest's own dusk endpoint, the same `t` every gate in
 * this project measures at.
 */
async function shoot(page, pose, path, t) {
  await applyTime(page, t)
  // `setPose` takes the CAMERA, not the shot around it — the manifest's `{name, camera}`
  // wrapper is the sheet's, not the rig's.
  await applyPose(page, pose.camera)
  // AND THEN RENDER IT. `capture()` reads the frame the last `step()` drew, so posing
  // without stepping captures the previous pose — which is how the second run of this tool
  // reported 99.9989% changed for every pair including two poses of the same world: nothing
  // it captured was ever the picture it had just asked for. The clock is pinned above, so
  // these twelve ticks advance the frame and not the evening.
  await warmup(page)
  await capturePng(page, path, { tool: 'landmark.mjs' })
}

async function main() {
  await ensureServer()
  await mkdir(DIR, { recursive: true })
  const wanted = args.register ? REVISIONS.filter((r) => r.id === args.register) : REVISIONS

  console.log(`\nlandmark · does a colour revision reach the great tree?`)
  console.log(`  ${wanted.length} revision(s) × 3 frames × 2 poses — about ${8 * wanted.length} s, GPU uncontended.\n`)

  // The manifest's own dusk endpoint, imported rather than transcribed — the same `t` the
  // determinism triple and every contact sheet in this project are measured at.
  const [{ t: DUSK }] = timesOf(await loadShots())

  const browser = await launch()
  const rows = []
  try {
    const { page } = await openWorldPage(browser, { dpr: DPR })
    await bootWorld(page, { fixture: 'authored', dpr: DPR })
    await warmup(page)
    const grand = await page.evaluate(() => window.__garden.grand())
    const poses = posesFor(grand)
    console.log(
      `  landmark base (${grand.base.x}, ${grand.base.z}) · height ${grand.base.height} · crown ${grand.crownBase.toFixed(1)}–${grand.crownTop.toFixed(1)} m\n`,
    )

    for (const rev of wanted) {
      const to = { ...AUTHORED_SCHEMA }
      for (const [group, leaves] of Object.entries(rev.to)) to[group] = { ...AUTHORED_SCHEMA[group], ...leaves }
      const p = (tag, pose) => resolve(DIR, `${rev.id}__${tag}__${pose}.png`)

      // ── A · as it was ──
      await bootWorld(page, { fixture: 'authored', dpr: DPR })
      await warmup(page)
      for (const [k, pose] of Object.entries(poses)) await shoot(page, pose, p('a-before', k), DUSK)

      // ── B · tended ──
      // The pin is HANDED BACK first: the transition is driven by `timeline.t`, so a frozen
      // clock is a tend that never advances and never settles. Pinned again for the frame.
      await page.evaluate(() => window.__garden.thawTime())
      const changed = await page.evaluate((s) => window.__garden.tend(s), to)
      const settle = await stepPastSettle(page)
      for (const [k, pose] of Object.entries(poses)) await shoot(page, pose, p('b-tended', k), DUSK)

      // ── C · the same world, cold ──
      await bootWorld(page, { fixture: 'authored', dpr: DPR, schema: to })
      await warmup(page)
      for (const [k, pose] of Object.entries(poses)) await shoot(page, pose, p('c-cold', k), DUSK)

      const out = {}
      for (const k of Object.keys(poses)) {
        out[k] = {
          ab: await imagediff(p('a-before', k), p('b-tended', k)),
          bc: await imagediff(p('b-tended', k), p('c-cold', k)),
          ac: await imagediff(p('a-before', k), p('c-cold', k)),
        }
      }
      rows.push({ rev, changed: changed.changed, settle, out })

      const pct = (d) => `${((100 * d.changed) / d.total).toFixed(2)}%`
      console.log(`  ${rev.says}  →  ${changed.changed.filter((f) => f !== 'note' && f !== 'title').join(', ')}`)
      console.log(`     settled ${settle.settled ? 'yes' : 'NO'} after ${settle.sweeps} sweep(s), ${settle.behind} frame(s) behind`)
      for (const k of Object.keys(poses)) {
        const o = out[k]
        console.log(
          `     ${k.padEnd(7)}  cold A→C ${pct(o.ac).padStart(7)}   tend A→B ${pct(o.ab).padStart(7)}   arrived B→C ${pct(o.bc).padStart(7)}`,
        )
      }
      console.log('')
    }
  } finally {
    await browser.close()
  }

  // ── THE VERDICT ────────────────────────────────────────────────────────────
  //
  // It rests on B→C — *did the tended world arrive at the world it was tending to* — and it
  // is a COMPARISON against the meadow, not a threshold. That matters, and the first draft
  // of this function got it wrong: it asked whether the crown pose moved as much as a cold
  // boot moves it, which it never will, because that pose frames a landmark standing in a
  // meadow and the meadow around it moves correctly either way.
  //
  // The meadow control arrives at **exactly zero** — a tended garden is byte-identical to a
  // cold-booted one, which is a real and rather strong property of `tend.ts` and is what
  // makes this test possible at all. So there is no constant to choose. Anything above zero
  // in the crown pose is a part of the picture the transition did not deliver, and the only
  // thing in that pose the meadow pose does not also contain is the great tree.
  console.log('  ── verdict · B→C, did the tended world ARRIVE? ──')
  let bad = 0
  for (const { rev, out } of rows) {
    const crown = out.crown.bc.changed
    const meadow = out.meadow.bc.changed
    const short = crown > meadow
    if (short) bad++
    const pct = (n) => `${((100 * n) / out.crown.bc.total).toFixed(2)}%`
    console.log(
      `  ${short ? '✗' : '✓'} ${rev.id.padEnd(10)} ` +
        `meadow arrives at ${pct(meadow)} · the landmark's frame is still ${pct(crown)} short` +
        (short ? '  ← THE LANDMARK DID NOT FOLLOW' : ''),
    )
  }
  console.log('')
  if (!args.keep) {
    // The frames are the working, not the evidence. `--keep` when the working is the point.
    await rm(DIR, { recursive: true, force: true })
  } else {
    console.log(`  frames → ${DIR}\n`)
  }
  args.done()
  if (bad) process.exit(1)
}

try {
  await main()
} catch (e) {
  reportAndExit(e)
}
