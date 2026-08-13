// seeds.mjs — DOES A FRESH COUNTRY STILL PLANT A GARDEN?
//
// Usage:
//   node tools/seeds.mjs            32 seeds, the default schema, live marks at the spawn
//   node tools/seeds.mjs --n 64
//
// ── The question this exists to answer, and why it had to be measured ────────
// Phase 4 gives every visit its own seed (TENDING.md §1.1). Phase 3B's floor is a table of
// LIVE MARKS measured at the authored spawn ON THE SHIPPED SEED, and BASELINE-V2 §7 named
// the limit out loud:
//
//     "`GROUND_MARKS` is measured at the authored spawn on the shipped seed... a `?seed=`
//      garden is outside it."
//
// A fresh seed per visit makes EVERY visit a `?seed=` garden. So the floor's guarantee does
// not cover the thing a stranger will actually see, and the only honest response is to
// measure the distribution before shipping an opinion about it.
//
// The three outcomes were written down before the run (TENDING.md §1.1): clears everywhere
// → the fresh seed costs nothing; a short tail → build `probeSpawn`; a tail at zero → stop
// and report, because that is somebody arriving at an unplanted world.
//
// ── THE ANSWER MOVED, SO THE MEASUREMENT HAD TO ───────────────────────────────
// It was the middle outcome, and `probeSpawn` was built. The entry lane then retired the
// probe (DECISIONS, 2026-08-13): the waking place is now an authored COMPOSITION and cannot
// be walked away from to find grass, so the floor is met by DRAWING A SEED that plants one
// there instead (`drawSeed`).
//
// That changes what this tool has to generate, and the change is the point rather than an
// adjustment to keep a gate green. Its own comment below already said what it is for — *the
// seeds measured are seeds a visit can actually draw* — and a visit can no longer draw a seed
// that leaves the waking place bare. Generating raw seeds would now measure a population that
// does not exist, and would keep reporting a tail this lane removed. So it draws seeds the
// way `firstGarden()` draws them, and it prints the REJECTION RATE beside the distribution,
// because the cost of the new answer is how often a visit has to draw twice.

import { launch, openWorldPage, ensureServer, BASE_URL } from './boot.mjs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const { ENTRY_SCHEMA } = await import(join(ROOT, 'src', 'world', 'schema.ts'))
const { drawSeed, liveGroundMarksAt } = await import(join(ROOT, 'src', 'world', 'spawn.ts'))
const { FLOOR_LIVE_MARKS, FLOOR_LIVE_GROUND_MARKS, FLOOR_LIVE_STANDING } = await import(
  join(ROOT, 'src', 'world', 'floor.ts'),
)

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[++i]
  return args
}

/** The same generator the boot path uses, so the seeds measured are seeds a visit can
 *  actually draw — and seeded here so the RUN is reproducible even though a visit is not. */
function makeDraw() {
  let s = 0x9e3779b9
  return () => {
    let text = ''
    for (let k = 0; k < 5; k++) {
      s = (s * 1664525 + 1013904223) >>> 0
      text += ((s >>> 24) & 0xff).toString(32).padStart(2, '0')
    }
    return text
  }
}

/**
 * `n` VISITS, not `n` raw seeds — each one run through `drawSeed`, exactly as `firstGarden()`
 * runs it. `drawn` counts every seed the visits looked at, which is what makes the rejection
 * rate a measurement rather than a claim.
 */
function visitsFor(n) {
  const draw = makeDraw()
  let drawn = 0
  const counted = () => {
    drawn++
    return draw()
  }
  const seeds = []
  for (let i = 0; i < n; i++) seeds.push(drawSeed(ENTRY_SCHEMA, counted))
  return { seeds, drawn }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const n = Number(args.n ?? 32)
  await ensureServer()
  const browser = await launch()
  const { seeds, drawn } = visitsFor(n)

  console.log(`the first garden of a visit, on ${n} visits · live marks where the witness wakes\n`)
  console.log(`  floor ${FLOOR_LIVE_MARKS.toLocaleString()} · gate ${FLOOR_LIVE_GROUND_MARKS.toLocaleString()} ground, ${FLOOR_LIVE_STANDING} standing\n`)

  const rows = []
  for (const seed of seeds) {
    const url =
      `${BASE_URL}/?harness=1&dpr=1&seed=${encodeURIComponent(seed)}` +
      `&schema=${encodeURIComponent(JSON.stringify(ENTRY_SCHEMA))}`
    const { ctx, page } = await openWorldPage(browser, { dpr: 1 })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
    await page.evaluate(() => window.__garden.ready)
    const r = await page.evaluate(() => {
      const G = window.__garden
      const w = G.resolved()
      const [sx, sz] = w.spawn
      const p = w.poles[0].position
      G.setPose({ position: [sx, G.heightFor(sx, sz) + 1.6, sz], target: [p[0], 12, p[2]], fov: 50 })
      G.setTime(0)
      G.step(4)
      const s = G.info().stats
      return { ground: s.liveGroundMarks, flora: s.liveFloraMarks, trunks: s.liveTrunks, spawn: w.spawn }
    })
    await ctx.close()

    /**
     * THE ACCEPTANCE TEST'S PREDICTION AGAINST WHAT THE ENGINE ACTUALLY GREW.
     *
     * `drawSeed` runs the ground-mark field's own loop on the CPU to decide which seed to
     * keep. That is a SECOND READER of one law, and a second reader drifts unless something
     * binds it — so the number it predicted is asserted against `liveGroundMarks` here, on
     * every seed, exactly as `tools/floor.mjs` binds the floor's table. Being right about a
     * value is not evidence of being wired to anything (LAWS §11).
     *
     * The binding matters MORE now, not less. When the probe was wrong it moved the witness
     * a few metres to the wrong patch; when this is wrong it keeps a seed that does not plant
     * anything and there is no second chance at it, because the pose can no longer walk.
     */
    const predicted = liveGroundMarksAt(ENTRY_SCHEMA, seed, r.spawn[0], r.spawn[1])
    const bound = predicted === r.ground
    rows.push({ seed, ...r, predicted, bound })
    const ok = r.ground >= FLOOR_LIVE_GROUND_MARKS && r.flora + r.trunks >= FLOOR_LIVE_STANDING
    console.log(
      `  ${ok && bound ? '✓' : '✗'} ${seed.padEnd(12)} ground ${String(r.ground).padStart(7)}` +
        `   flora ${String(r.flora).padStart(7)}   trunks ${String(r.trunks).padStart(4)}` +
        `   wakes ${r.spawn.map((v) => v.toFixed(1)).join(', ')}` +
        (bound ? '' : `   ✗ PREDICTED ${predicted}, GREW ${r.ground}`),
    )
  }
  await browser.close()

  const ground = rows.map((r) => r.ground).sort((a, b) => a - b)
  const q = (p) => ground[Math.min(ground.length - 1, Math.floor(p * ground.length))]
  const short = rows.filter((r) => r.ground < FLOOR_LIVE_GROUND_MARKS)
  const empty = rows.filter((r) => r.ground === 0)

  console.log('\n  ── the distribution ──')
  console.log(`     min ${ground[0].toLocaleString()} · p10 ${q(0.1).toLocaleString()} · median ${q(0.5).toLocaleString()} · p90 ${q(0.9).toLocaleString()} · max ${ground[ground.length - 1].toLocaleString()}`)
  const unbound = rows.filter((r) => !r.bound)
  const wakes = new Set(rows.map((r) => r.spawn.join(',')))
  console.log(`     below the gate: ${short.length}/${rows.length}   ·   empty: ${empty.length}/${rows.length}`)
  console.log(
    `     seeds drawn: ${drawn} for ${rows.length} visits (mean ${(drawn / rows.length).toFixed(2)}) · ` +
      `rejected ${drawn - rows.length}`,
  )
  console.log(`     waking places: ${wakes.size} — ${[...wakes].join('  |  ')}`)
  console.log(`     prediction bound to the engine: ${rows.length - unbound.length}/${rows.length}`)
  console.log('')
  if (unbound.length) {
    console.log('  ✗ THE ACCEPTANCE TEST AND THE ENGINE DISAGREE about how many marks are alive.')
    console.log('    That is a second source of truth for where the garden grows (LAWS §4), and it')
    console.log('    is the harder failure: which seed a visit keeps is now being decided by a')
    console.log('    number the world does not honour, and the pose cannot walk away from it.')
    for (const r of unbound) console.log(`    ${r.seed}: predicted ${r.predicted}, grew ${r.ground}`)
    process.exit(1)
  }
  if (wakes.size !== 1) {
    console.log('  ✗ A VISIT DOES NOT ALWAYS WAKE IN THE SAME PLACE. The entry frame is a composition')
    console.log('    (`ENTRY_XZ`), and a waking place that moves is a first frame that is not it.')
    process.exit(1)
  }
  if (empty.length) {
    console.log('  ✗ A VISIT CAN ARRIVE AT AN UNPLANTED WORLD. Stop and report — this is the thing')
    console.log('    GARDENER.md §3 exists to prevent, reached through the seed rather than the prose.')
    process.exit(1)
  }
  if (short.length) {
    console.log('  ⚠ A TAIL LANDS SHORT, and `drawSeed` is what was supposed to have removed it. A')
    console.log('    visit rejecting a seed and still waking on bare ground means the acceptance')
    console.log('    test is measuring somewhere other than where the witness stands — check that')
    console.log('    `ENTRY_XZ` is the same point in both.')
    process.exit(1)
  }
  console.log('  ✓ Every visit plants a garden where the witness wakes, and wakes in the same place.')
}

await main()
