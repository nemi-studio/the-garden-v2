// floor.mjs — WHERE IS THE GARDEN FLOOR, AND DOES PROSE STAY ABOVE IT?
//
// Usage:
//   node tools/floor.mjs --measure    print the density table and the live-mark sweep
//   node tools/floor.mjs              GATE: assert every corpus garden clears the floor
//   node tools/floor.mjs --dpr 1
//
// ── Why this tool exists ─────────────────────────────────────────────────────
// Phase 3A's own fixture review found that `minimal` renders an UNPLANTED WORLD. It is a
// legal schema and it is not a garden. GARDENER.md §3 makes that a boundary prose cannot
// cross; this is the instrument the boundary's constants are set BY.
//
// [LAWS §10](../LAWS.md) is the rule being obeyed: *an intensity constant that has never
// been measured is a guess wearing a decimal point.* So `FLOOR_GROUND` and `FLOOR_TUFTS`
// in `src/world/floor.ts` are not reasoned toward — they are read off the sweep below,
// which reports how many marks are actually ALIVE in each candidate world.
//
// ── AND A COUNT IS THE ONLY HONEST MEASURE HERE ──────────────────────────────
// [LAWS §12](../LAWS.md)'s corollary is the whole reason this is measurable at all: once a
// retired mark is a degenerate rather than an absent one, `stats.groundMarks` reports
// 388,000 for the emptiest world and the fullest alike. `liveGroundMarks` is maintained
// O(1) in set/hide precisely so a question like "is anything actually growing here?" has
// an answer. Without it this tool would have to take a screenshot and squint.
//
// ── THE SECOND ASSERTION, AND WHY THERE ARE TWO ──────────────────────────────
// `tests/floor.test.ts` asserts the floor against the floor's own constants — fast, no
// browser, and *entirely capable of being satisfied by a floor wired to nothing*. That is
// [LAWS §11](../LAWS.md)'s amendment, which cost `mood.air` a whole phase: being right
// about a value is not evidence of being wired to anything. So the floor is asserted a
// second time HERE, in live marks, where the only way to pass is for something to grow.

import { launch, openWorldPage, applyPose, applyTime, warmup, ensureServer, DEFAULTS, BASE_URL } from './boot.mjs'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const RECORDED = resolve(__dirname, '..', 'tests', 'gardener', 'recorded')

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--measure') args.measure = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

const COVER = ['bare', 'sparse', 'meadow', 'lush']

/**
 * WHERE THE WITNESS CAN SEE, and not the field's global mean.
 *
 * A 60 u disc around the authored spawn, sampled every 3 u. That radius is chosen to be
 * what the first frame contains: the ground-mark field fades out at ~30 m and the near
 * field is where a mark is more than a pixel. A mean over the WHOLE field would say
 * something true about the garden and nothing about the place someone actually stands in —
 * and the two differ by three to four times, because Phase 2 probed for a spawn in a rich
 * region.
 */
const SPAWN_R = 60
const SPAWN_STEP = 3

/** The `regionScale` values the floor's table is measured at. Fine enough that the
 *  conservative between-points rule (see `floor.ts`) is tight rather than a guess. */
const RS_GRID = [
  0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25,
  1.3, 1.35, 1.4, 1.6, 1.8, 2.0, 2.5,
]

async function open(browser, opts, schema, seed) {
  const { ctx, page } = await openWorldPage(browser, opts)
  const qs = schema ? `&schema=${encodeURIComponent(JSON.stringify(schema))}` : ''
  const sq = seed ? `&seed=${encodeURIComponent(seed)}` : ''
  await page.goto(`${BASE_URL}/?harness=1&dpr=${opts.dpr}${qs}${sq}`, {
    waitUntil: 'domcontentloaded',
    timeout: 45_000,
  })
  await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
  await page.evaluate(() => window.__garden.ready)
  return { ctx, page }
}

/** The mean of `densityAt` within `SPAWN_R` of the spawn — THE function the marks read,
 *  asked through the debug API rather than re-implemented here (LAWS §4's corollary: a
 *  second copy of the same field is two sources of truth wearing one name). */
async function spawnDensity(page) {
  return page.evaluate(
    ({ r, step, spawn }) => {
      let sum = 0
      let n = 0
      for (let dx = -r; dx <= r; dx += step) {
        for (let dz = -r; dz <= r; dz += step) {
          if (dx * dx + dz * dz > r * r) continue
          sum += window.__garden.densityAt(spawn[0] + dx, spawn[1] + dz)
          n++
        }
      }
      return sum / n
    },
    { r: SPAWN_R, step: SPAWN_STEP, spawn: SPAWN },
  )
}

/** Live marks after settling the world at the spawn, at dusk. The pose matters — the
 *  ground and flora fields are camera-relative tilings — so it is the same pose every
 *  time and it is the one the witness actually wakes at. */
async function liveMarks(page, spawn) {
  const [x, z] = spawn
  const y = await page.evaluate(([px, pz]) => window.__garden.heightFor(px, pz) + 1.68, [x, z])
  await applyPose(page, { position: [x, y, z], target: [x, y, z - 60], fov: 60 })
  await applyTime(page, 0)
  await warmup(page, DEFAULTS.warmupFrames)
  return page.evaluate(() => {
    const s = window.__garden.info().stats
    return {
      ground: s.liveGroundMarks,
      flora: s.liveFloraMarks,
      trunks: s.liveTrunks,
    }
  })
}

const BASE = {
  schemaVersion: 1,
  id: 'floor-probe',
  title: 'floor probe',
  ground: { cover: 'meadow', regionScale: 1 },
  species: { grass: 1, tufts: 1, trees: 1, blooms: 1 },
  groves: { character: 'scattered', scale: 1, corridor: true },
  grandTree: { present: false, stature: 'towering' },
  palette: { register: 'deep-green', accent: 'gold-rose', blooms: 'occasional' },
  mood: { air: 'settled', sky: 'dusk-teal' },
  poles: [{ bearing: 'n', temperature: 'warm-gold' }],
}

const SPAWN = [-200, 148]

async function measure(browser, opts) {
  console.log('the garden floor · measured\n')

  // ── 1 · THE TABLE THE FLOOR IS MADE OF ──
  //
  // LIVE GROUND MARKS, not a density and not a proxy for one. This is the third version of
  // this measurement and the first that measures the quantity the floor is about; the two
  // that came before are recorded in `src/world/floor.ts`'s header, because both failed in
  // the same way — measuring something NEAR the quantity of interest because it was easier
  // to measure than the quantity itself.
  //
  // The count is not monotone in `regionScale`. It peaks near 0.95 and collapses in both
  // directions, and at the short end the collapse is total: at 0.5, three covers plant
  // nothing at all. `regionScale` multiplies the region field's wavelength, so at a short
  // one the near field is a single lobe of noise — which is either on or off.
  console.log(`  LIVE ground marks at the authored spawn, dusk, species.grass = 1`)
  console.log(`  (of a field of ~105,000 slots; the authored world is the meadow / 1 cell)\n`)
  console.log(`    ${'rs'.padEnd(7)}${COVER.map((c) => c.padStart(9)).join('')}`)
  const grid = {}
  for (const rs of RS_GRID) {
    const row = []
    for (const cover of COVER) {
      const { ctx, page } = await open(browser, opts, { ...BASE, ground: { cover, regionScale: rs } })
      try {
        const m = await liveMarks(page, SPAWN)
        grid[`${cover}:${rs}`] = m.ground
        row.push(String(m.ground).padStart(9))
      } finally {
        await ctx.close()
      }
    }
    console.log(`    ${String(rs).padEnd(7)}${row.join('')}`)
  }
  console.log('\n  as a literal for src/world/floor.ts:\n')
  console.log('  export const GROUND_MARKS: Readonly<Record<Cover, readonly number[]>> = {')
  for (const cover of COVER) {
    console.log(`    ${cover.padEnd(7)}: [${RS_GRID.map((rs) => grid[`${cover}:${rs}`]).join(', ')}],`)
  }
  console.log('  }')
  console.log(`  export const RS_GRID = [${RS_GRID.join(', ')}] as const\n`)

  // ── 2 · IS THE SCALING IN `grass` LINEAR? ──
  //
  // The floor multiplies the table above by `species.grass`, which is only sound if the
  // count scales linearly. It should: a mark is kept when `accept < densityAt × grass`, so
  // the expectation is linear until the product saturates at 1. This is the check that it
  // does, and that saturation happens far above the floor rather than near it.
  console.log('\n  live GROUND marks at the spawn, dusk — cover × species.grass, at regionScale 1')
  const grasses = [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.75, 1]
  console.log(`    ${'grass'.padEnd(7)}${COVER.map((c) => c.padStart(10)).join('')}`)
  const table = {}
  for (const grass of grasses) {
    const row = []
    for (const cover of COVER) {
      const { ctx, page } = await open(browser, opts, {
        ...BASE,
        ground: { ...BASE.ground, cover },
        species: { ...BASE.species, grass },
      })
      try {
        const m = await liveMarks(page, SPAWN)
        table[`${cover}:${grass}`] = m.ground
        row.push(String(m.ground).padStart(10))
      } finally {
        await ctx.close()
      }
    }
    console.log(`    ${String(grass).padEnd(7)}${row.join('')}`)
  }

  // ── 3 · what stands? tufts, with no grove field and no corridor ──
  console.log('\n  live FLORA marks with no grove field and no corridor — species.tufts alone')
  for (const tufts of [0, 0.05, 0.15, 0.25, 0.35, 0.5, 1]) {
    const { ctx, page } = await open(browser, opts, {
      ...BASE,
      ground: { ...BASE.ground, cover: 'sparse' },
      species: { ...BASE.species, tufts, trees: 0 },
      groves: { character: 'none', scale: 1, corridor: false },
    })
    try {
      const m = await liveMarks(page, SPAWN)
      console.log(`    tufts ${String(tufts).padEnd(6)} flora ${String(m.flora).padStart(7)}   trunks ${String(m.trunks).padStart(5)}`)
    } finally {
      await ctx.close()
    }
  }

  // ── 4 · the fixture that started this ──
  console.log('\n  for comparison — the corpus, at its own spawn')
  const fixtures = [
    ['minimal', 'minimal'],
    ['sparse-meadow', 'sparse-meadow'],
    ['authored', 'authored'],
  ]
  for (const [label, fixture] of fixtures) {
    const { ctx, page } = await openWorldPage(browser, opts)
    try {
      await page.goto(`${BASE_URL}/?harness=1&dpr=${opts.dpr}&fixture=${fixture}`, {
        waitUntil: 'domcontentloaded',
        timeout: 45_000,
      })
      await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
      await page.evaluate(() => window.__garden.ready)
      const spawn = await page.evaluate(() => window.__garden.resolved().spawn)
      const m = await liveMarks(page, spawn)
      console.log(
        `    ${label.padEnd(15)} ground ${String(m.ground).padStart(7)}   flora ${String(m.flora).padStart(7)}   trunks ${String(m.trunks).padStart(5)}`,
      )
    } finally {
      await ctx.close()
    }
  }
  console.log('\n  Set FLOOR_GROUND and FLOOR_TUFTS in src/world/floor.ts from this sweep,')
  console.log('  then run `node tools/floor.mjs` (no flag) to gate the corpus against it.\n')
}

/**
 * Every recorded corpus garden, put through the endpoint's own boundary — validate then
 * floor. Derived here rather than stored in the fixture, so there is one place a garden
 * becomes a world and a stale bake cannot exist.
 */
async function corpusGardens() {
  const { validateSchema } = await import(resolve(__dirname, '..', 'src', 'world', 'validation.ts'))
  const { applyGardenFloor } = await import(resolve(__dirname, '..', 'src', 'world', 'floor.ts'))
  let names
  try {
    names = (await readdir(RECORDED)).filter((f) => f.endsWith('.json')).sort()
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error(`no recorded corpus at ${RECORDED} — see GARDENER.md §5`)
    throw e
  }
  const out = []
  for (const n of names) {
    const doc = JSON.parse(await readFile(join(RECORDED, n), 'utf8'))
    const text = doc.response.content.find((b) => b.type === 'text')?.text
    const v = validateSchema({ ...JSON.parse(text), schemaVersion: 1 })
    out.push({ id: doc.id, prompt: doc.prompt, schema: applyGardenFloor(v.schema).schema })
  }
  return out
}

async function gate(browser, opts) {
  // The floor's own constants, asked of the module rather than restated here — the number
  // in this file would be a second source of truth the moment either moved.
  const { FLOOR_LIVE_GROUND_MARKS, FLOOR_LIVE_MARKS, FLOOR_LIVE_STANDING, expectedGroundMarks } = await import(
    resolve(__dirname, '..', 'src', 'world', 'floor.ts')
  )

  const gardens = await corpusGardens()
  console.log(`the garden floor · GATE over ${gardens.length} recorded gardens\n`)
  console.log(`  Every prose garden must PLANT: ${FLOOR_LIVE_GROUND_MARKS.toLocaleString()}+ live ground marks under the`)
  console.log(`  witness, and ${FLOOR_LIVE_STANDING}+ marks of something standing. The floor AIMS at`)
  console.log(`  ${FLOOR_LIVE_MARKS.toLocaleString()}; this gate sits below that on purpose — it is here to catch a floor`)
  console.log('  wired to nothing, not to be the table\'s own test (LAWS §11).\n')


  const failures = []
  for (const g of gardens) {
    const { ctx, page } = await open(browser, opts, g.schema)
    try {
      const m = await liveMarks(page, SPAWN)
      const standing = m.flora + m.trunks
      const okGround = m.ground >= FLOOR_LIVE_GROUND_MARKS
      const okStanding = standing >= FLOOR_LIVE_STANDING
      const ok = okGround && okStanding
      // What the floor PREDICTED, beside what the world actually grew. The gate is on the
      // second column; the first is here because a prediction that drifts from reality is
      // the table going stale, and the day it does you want to see it rather than infer it.
      const predicted = Math.round(expectedGroundMarks(g.schema))
      console.log(
        `  ${ok ? '✓' : '✗'} ${g.id.padEnd(22)} ground ${String(m.ground).padStart(7)} (predicted ${String(predicted).padStart(6)})` +
          `   standing ${String(standing).padStart(7)}` +
          (ok ? '' : `   ← ${!okGround ? `ground < ${FLOOR_LIVE_GROUND_MARKS}` : ''}${!okStanding ? ` standing < ${FLOOR_LIVE_STANDING}` : ''}`),
      )
      if (!ok) failures.push(g.id)
    } finally {
      await ctx.close()
    }
  }

  if (failures.length) {
    console.log(`\n✗ ${failures.length} garden(s) below the floor: ${failures.join(', ')}`)
    console.log('  Prose reached an unplanted world. See GARDENER.md §3 — either the floor')
    console.log('  constants are wrong or `applyGardenFloor` is not being applied.')
    process.exit(1)
  }
  console.log(`\n✓ ${gardens.length}/${gardens.length} prose gardens plant a garden.`)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const opts = { dpr: args.dpr != null ? Number(args.dpr) : 1 }
  await ensureServer()
  const browser = await launch()
  try {
    if (args.measure) await measure(browser, opts)
    else await gate(browser, opts)
  } finally {
    await browser.close()
  }
}

await main()
